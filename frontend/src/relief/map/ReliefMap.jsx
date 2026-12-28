import { useEffect, useMemo, useRef, useState } from 'react';
import { EMPTY, collection, feature } from '../lib/geojson';
import { extentOf, unwrap, wraps } from './base';
import { Sketch } from './Sketch';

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

/**
 * The survey on its ground. Without WebGL the same shapes are drawn as a plain picture instead.
 * `focus` is what the camera frames when it is not simply the selected item. A map with `follow` never moves by itself.
 */
export function ReliefMap({
  ground,
  start,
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
  label = 'Map of the survey',
  style,
}) {
  const holder = useRef(null),
    own = useRef(null),
    latest = useRef({}),
    [ready, setReady] = useState(null),
    [failed, setFailed] = useState(null);
  const { key } = ground,
    id = `${key}|${start}|${light}`,
    sketch = noGl || failed === id,
    wrapped = useMemo(() => wraps(extentOf(items)), [items]);
  useEffect(() => {
    latest.current = { onSelect, onHover, onReady, onSlow, padding, calm, ground };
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
        style = await theme.style(now);
      } catch {
        if (alive) setFailed(id);
        return;
      }
      if (!alive) return;
      try {
        map = createMap(holder.current, {
          style,
          ...theme.camera(now, start),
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
      map.on('idle', () => {
        if (holder.current) holder.current.dataset.idle = Number(holder.current.dataset.idle || 0) + 1;
      });
      map.once('style.load', () => {
        if (!alive) return;
        ['survey', 'chosen'].forEach(id => map.addSource(id, { type: 'geojson', data: EMPTY }));
        theme.prepare(map);
        theme.layers.forEach(layer => map.addLayer(layer, map.getLayer('labels-start') ? 'labels-start' : undefined));
        setReady({ map, id, theme });
        latest.current.onReady?.(map);
      });
      // A flight that draws under 12 frames a second is reported once, so the page can offer a lighter map.
      let frames = 0,
        from = 0;
      map.on('movestart', () => {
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
          layers = theme.targets.filter(id => map.getLayer(id));
        if (!layers.length) return null;
        const order = { point: 0, line: 1, polygon: 2 };
        return (
          map
            .queryRenderedFeatures(
              [
                [p.x - r, p.y - r],
                [p.x + r, p.y + r],
              ],
              { layers },
            )
            .sort((a, b) => order[a.properties.kind] - order[b.properties.kind])[0]?.properties.index ?? null
        );
      };
      map.on('mousemove', event => {
        const found = hit(event);
        map.getCanvas().style.cursor = found == null ? '' : 'pointer';
        latest.current.onHover(found, event.point);
      });
      map.on('mouseout', () => latest.current.onHover(null));
      map.on('click', event => latest.current.onSelect(hit(event)));
    })();
    return () => {
      alive = false;
      map?.remove();
      own.current = null;
      if (mapRef) mapRef.current = null;
    };
  }, [id, key, start, light, sketch, mapRef]);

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
    if (map) theme.paint(map, { colourBy, colours, marks, hidden: [...hidden], dim: Boolean(selected), worst });
  }, [map, colourBy, colours, marks, hidden, selected, worst, theme]);
  useEffect(() => {
    map?.getSource('chosen')?.setData(selected?.shape ? collection(parts(selected, wrapped).map(([geometry, kind]) => feature(geometry, { kind }))) : EMPTY);
  }, [map, selected, wrapped]);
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
    move.current = { items, selected, focus, closest, loose };
  });
  useEffect(() => {
    if (map && !start && !follow) theme.move(map, { ...move.current, padding: latest.current.padding, instant: latest.current.calm });
  }, [map, start, follow, fileId, chosen, paddingKey, look.solid, theme]);

  // “Fit features” shows the whole file and keeps the selection.
  useEffect(() => {
    if (map && refit && !follow)
      theme.move(map, { ...move.current, selected: null, focus: null, padding: latest.current.padding, instant: latest.current.calm });
  }, [map, refit, follow, theme]);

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
        onSelect={onSelect}
        onHover={onHover}
        hoveredIndex={hoveredIndex}
      />
    );
  return (
    <div className="map" role="application" aria-label={label} style={style} aria-busy={!map} data-ground={ground.base} data-drawn={ground.drawn || undefined}>
      <div ref={holder} className="map-canvas" />
    </div>
  );
}
