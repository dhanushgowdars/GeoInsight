import { useEffect, useMemo, useRef, useState } from 'react';
import { EMPTY, collection, feature } from '../lib/geojson';
import { extentOf, unwrap, wraps } from './base';
import { Sketch } from './Sketch';
import { PaperScene } from '../start/PaperScene';

const KIND = { Polygon: 'polygon', MultiPolygon: 'polygon', LineString: 'line', MultiLineString: 'line', Point: 'point', MultiPoint: 'point' };
/** One map feature per drawable part, so a mixed collection is still shown. */
const parts = (item, wrapped) => {
  const shape = unwrap(item.shape, wrapped),
    list = shape.geometries || [shape];
  return list.filter(part => KIND[part.type]).map(part => [part, KIND[part.type]]);
};
const surveyData = (items, wrapped) =>
  collection(
    items
      .filter(item => item.shape)
      .flatMap(item =>
        parts(item, wrapped).map(([geometry, kind]) => ({
          type: 'Feature',
          id: item.index,
          geometry,
          properties: { index: item.index, layer: item.layer, kind, bad: item.state === 'bad', percent: item.percent ?? 0, compared: item.percent != null },
        })),
      ),
  );

/** Where the findings of a plan are signed: at the position the server names, or else at the middle of the shape. */
const signsOf = (items, wrapped) =>
  items
    .filter(item => item.sign || item.state === 'bad')
    .flatMap(item => {
      const at = item.shape?.type === 'Point' ? item.shape.coordinates : item.centre;
      if (!at) return [];
      return [feature(unwrap({ type: 'Point', coordinates: at }, wrapped), { index: item.index, sign: item.sign || 'ERROR', label: item.signText || '' })];
    });

/**
 * The survey on its ground. Without WebGL the same shapes are drawn as a plain picture instead.
 * `scene` is the picture of a start page, drawn while no file is open.
 * `focus` is what the camera frames when it is not simply the selected item. A map with `follow` never moves by itself.
 */
export function ReliefMap({
  ground,
  start,
  scene,
  items,
  shown,
  fileId,
  selected,
  hoveredIndex,
  hidden,
  colourBy,
  colours,
  marks,
  padding,
  calm,
  light,
  noGl,
  look,
  refit,
  onSelect,
  onHover,
  onReady,
  onSlow,
  mapRef,
  focus = null,
  closest,
  loose = false,
  follow = false,
  plan = false,
  onGroup,
  label = 'Map of the survey',
  style,
}) {
  const holder = useRef(null),
    own = useRef(null),
    // True once the visitor has moved the map since it last framed something.
    touched = useRef(false),
    framed = useRef(''),
    latest = useRef({}),
    [ready, setReady] = useState(null),
    [failed, setFailed] = useState(null),
    // The map whose ground has been drawn at least once. Until then it is an empty surface, and the page says why.
    [drawn, setDrawn] = useState(null);
  const { key } = ground,
    id = `${key}|${start}|${light}`,
    sketch = noGl || failed === id,
    wrapped = useMemo(() => wraps(extentOf(items)), [items]);
  useEffect(() => {
    latest.current = { onSelect, onHover, onReady, onSlow, onGroup, padding, calm, ground, scene, look };
  });

  useEffect(() => {
    if (sketch || key === 'checking') return undefined;
    let alive = true,
      map;
    (async () => {
      let createMap, theme, style;
      const now = latest.current.ground;
      // Without the map code, or without its ground, the survey is still drawn as a picture.
      try {
        [{ createMap }, { theme }] = await Promise.all([import('./engine'), import('./theme')]);
        [style] = await Promise.all([theme.style(now), plan && document.fonts.load('500 16px "Mona Sans"')]);
      } catch {
        if (alive) setFailed(id);
        return;
      }
      if (!alive) return;
      try {
        map = createMap(holder.current, {
          style,
          ...theme.camera(now, start, plan),
          renderWorldCopies: true,
          ...(light ? { pixelRatio: 1, fadeDuration: 0, canvasContextAttributes: { antialias: false } } : { pixelRatio: Math.min(devicePixelRatio, 2) }),
        });
      } catch {
        setFailed(id);
        return;
      }
      own.current = map;
      if (mapRef) mapRef.current = map;
      map.on('error', () => {
        /* A missing tile leaves a gap in the ground; the survey is still drawn. */
      });
      const look = () => {
        if (!alive || !map.areTilesLoaded()) return;
        map.off('render', look);
        setDrawn(id);
      };
      map.on('render', look);
      map.on('idle', () => {
        if (!holder.current) return;
        holder.current.dataset.idle = Number(holder.current.dataset.idle || 0) + 1;
        // For the browser checks: where the map is looking.
        const { lng, lat } = map.getCenter();
        holder.current.dataset.view = [lng, lat, map.getZoom(), map.getBearing()].map(value => value.toFixed(5)).join();
      });
      map.once('style.load', () => {
        if (!alive) return;
        ['survey', 'chosen'].forEach(id => map.addSource(id, { type: 'geojson', data: EMPTY }));
        theme.prepare(map);
        theme.layers.forEach(layer => map.addLayer(layer, map.getLayer('labels-start') ? 'labels-start' : undefined));
        if (plan) theme.plan(map, EMPTY);
        setReady({ map, id, theme });
        latest.current.onReady?.(map);
        if (start && latest.current.scene) {
          theme.look(map, latest.current.look);
          // The page is complete without its picture.
          import('../start/stage')
            .then(({ play }) =>
              play(map, latest.current.scene, { app: holder.current.closest('.app'), calm: latest.current.calm, light, alive: () => alive }),
            )
            .catch(() => {});
        }
      });
      // A flight that draws under 12 frames a second is reported once, so the page can offer a lighter map.
      let frames = 0,
        from = 0;
      map.on('movestart', event => {
        if (event.originalEvent) touched.current = true;
        frames = 0;
        from = performance.now();
      });
      map.on('render', () => {
        frames += 1;
      });
      map.on('moveend', () => {
        const time = performance.now() - from;
        if (time > 800 && frames / time < 0.012 && !document.hidden) latest.current.onSlow?.();
      });
      const hit = event => {
        const r = matchMedia('(pointer: coarse)').matches ? 14 : 5,
          p = event.point,
          layers = [...(plan ? ['signs', 'groups'] : []), ...theme.targets].filter(id => map.getLayer(id));
        if (!layers.length) return null;
        // A sign lies on top of the shape it belongs to.
        const order = { undefined: -1, point: 0, line: 1, polygon: 2 };
        return (
          map
            .queryRenderedFeatures(
              [
                [p.x - r, p.y - r],
                [p.x + r, p.y + r],
              ],
              { layers },
            )
            .sort((a, b) => order[a.properties.kind] - order[b.properties.kind])[0]?.properties ?? null
        );
      };
      map.on('mousemove', event => {
        const found = hit(event);
        map.getCanvas().style.cursor = found ? 'pointer' : '';
        latest.current.onHover(found?.index ?? null, event.point);
      });
      map.on('mouseout', () => latest.current.onHover(null));
      map.on('click', async event => {
        const found = hit(event);
        if (!found?.cluster) {
          latest.current.onSelect(found?.index ?? null);
          return;
        }
        const source = map.getSource('signs'),
          members = await source.getClusterLeaves(found.cluster_id, found.point_count, 0).catch(() => []);
        if (!alive || !members.length) return;
        if (latest.current.onGroup) latest.current.onGroup(members.map(member => member.properties.index));
        else {
          const box = extentOf(members.map(member => ({ shape: member.geometry })));
          map.fitBounds(box, { padding: latest.current.padding, maxZoom: 17, duration: latest.current.calm ? 0 : 500 });
        }
      });
    })();
    return () => {
      alive = false;
      map?.remove();
      own.current = null;
      if (mapRef) mapRef.current = null;
    };
  }, [id, key, start, light, sketch, plan, mapRef]);

  const map = ready?.id === id && !sketch ? ready.map : null,
    theme = ready?.theme;
  const worst = useMemo(() => Math.max(...items.map(item => Math.abs(item.percent ?? 0)), 1e-9), [items]);
  useEffect(() => {
    map?.getSource('survey')?.setData(surveyData(shown, wrapped));
  }, [map, shown, wrapped]);
  useEffect(() => {
    if (map) theme.look(map, look);
  }, [map, theme, look]);
  useEffect(() => {
    if (map) theme.paint(map, { colourBy, colours, marks, hidden: [...hidden], dim: Boolean(selected), worst, plan });
  }, [map, colourBy, colours, marks, hidden, selected, worst, plan, theme]);
  useEffect(() => {
    if (plan)
      map?.getSource('signs')?.setData(
        collection(
          signsOf(
            shown.filter(item => !hidden.has(item.layer) && item.index !== selected?.index),
            wrapped,
          ),
        ),
      );
  }, [map, shown, hidden, wrapped, plan, selected]);
  useEffect(() => {
    map
      ?.getSource('chosen')
      ?.setData(
        selected?.shape
          ? collection([...parts(selected, wrapped).map(([geometry, kind]) => feature(geometry, { kind })), ...(plan ? signsOf([selected], wrapped) : [])])
          : EMPTY,
      );
  }, [map, selected, wrapped, plan]);
  useEffect(() => {
    if (!map || hoveredIndex == null) return undefined;
    const target = { source: 'survey', id: hoveredIndex };
    map.setFeatureState(target, { hover: true });
    return () => {
      if (own.current === map) map.setFeatureState(target, { hover: false });
    };
  }, [map, hoveredIndex]);
  // The whole file comes into view when it opens; a chosen feature comes into view when it is chosen.
  const paddingKey = JSON.stringify(padding),
    chosen = focus ? focus.map(item => item.index).join() : selected?.index;
  const move = useRef(null);
  useEffect(() => {
    move.current = { items, selected, focus, closest, loose, plan };
  });
  useEffect(() => {
    if (!map || start || follow) return;
    // Resizing or folding a panel frames the shapes again, but never takes away a view the visitor chose.
    const what = `${id}|${fileId}|${chosen}|${look.solid}`;
    if (framed.current === what && touched.current) return;
    framed.current = what;
    touched.current = false;
    theme.move(map, { ...move.current, padding: latest.current.padding, instant: latest.current.calm });
  }, [map, id, start, follow, fileId, chosen, paddingKey, look.solid, theme]);

  // “Fit features” shows the whole file and keeps the selection.
  useEffect(() => {
    if (map && refit && !follow) {
      touched.current = false;
      theme.move(map, { ...move.current, selected: null, focus: null, padding: latest.current.padding, instant: latest.current.calm });
    }
  }, [map, refit, follow, theme]);

  if (sketch && start && scene) return <PaperScene scene={scene} />;
  if (sketch)
    return (
      <Sketch
        items={shown}
        all={items}
        selected={selected}
        focus={focus}
        closest={closest}
        label={label}
        style={style}
        hidden={hidden}
        colours={colours}
        marks={marks}
        wrapped={wrapped}
        padding={padding}
        plan={plan}
        onGroup={onGroup}
        onSelect={onSelect}
        onHover={onHover}
        hoveredIndex={hoveredIndex}
      />
    );
  return (
    <div className="map" role="application" aria-label={label} style={style} aria-busy={!map} data-ground={ground.base} data-drawn={ground.drawn || undefined}>
      <div ref={holder} className="map-canvas" />
      {!start && drawn !== id && (
        <p className="map-wait" role="status" style={{ left: `calc(50% + ${((padding?.left || 0) - (padding?.right || 0)) / 2}px)` }}>
          Drawing the map…
        </p>
      )}
    </div>
  );
}
