import { useEffect, useRef, useState } from 'react';
import { EMPTY, collection, createMap, feature, siteAt, surveyData } from './ground';

/**
 * Draws a dataset on the ground map. `theme` supplies the style, the survey layers and the camera.
 * The parent can hold the map itself through `mapRef`.
 */
export function SurveyMap({ theme, items, fileId, selected, hoveredId, hidden, colourBy, padding, calm, onSelect, onHover, onReady, mapRef, instant, look, label }) {
  const holder = useRef(null), own = useRef(null), latest = useRef({});
  const [ready, setReady] = useState(null), [failed, setFailed] = useState(false);
  const site = siteAt(items.find(item => item.centre)?.centre) || (items.length ? null : 'nugu'), key = site || 'plain';
  useEffect(() => { latest.current = { onSelect, onHover, onReady, items, padding, calm, instant }; });

  useEffect(() => {
    let alive = true, map;
    (async () => {
      const style = await theme.style(site);
      if (!alive) return;
      try { map = createMap(holder.current, { style, ...theme.camera(site), interactive: true }); } catch { setFailed(true); return; }
      own.current = map; if (mapRef) mapRef.current = map;
      map.on('idle', () => { if (holder.current) holder.current.dataset.idle = Number(holder.current.dataset.idle || 0) + 1; });
      map.once('style.load', () => {
        if (!alive) return;
        map.addSource('survey', { type: 'geojson', data: EMPTY });
        map.addSource('chosen', { type: 'geojson', data: EMPTY });
        map.addSource('extra', { type: 'geojson', data: EMPTY });
        theme.layers.forEach(layer => map.addLayer(layer, map.getLayer('labels-start') ? 'labels-start' : undefined));
        setReady({ map, key }); latest.current.onReady?.(map);
      });
      const hit = event => {
        const r = event.originalEvent?.pointerType === 'touch' || matchMedia('(pointer: coarse)').matches ? 14 : 5, p = event.point, layers = theme.targets.filter(id => map.getLayer(id));
        if (!layers.length) return null;
        const found = map.queryRenderedFeatures([[p.x - r, p.y - r], [p.x + r, p.y + r]], { layers });
        const order = { point: 0, line: 1, polygon: 2 };
        return found.sort((a, b) => order[a.properties.kind] - order[b.properties.kind])[0];
      };
      const idOf = found => found ? latest.current.items.find(item => item.index === found.properties.index)?.id ?? null : null;
      map.on('mousemove', event => { const found = hit(event); map.getCanvas().style.cursor = found ? 'pointer' : ''; latest.current.onHover(idOf(found), event.point); });
      map.on('mouseout', () => latest.current.onHover(null));
      map.on('click', event => latest.current.onSelect(idOf(hit(event))));
    })();
    return () => { alive = false; map?.remove(); own.current = null; if (mapRef) mapRef.current = null; };
  }, [theme, site, key, mapRef]);

  const map = ready?.key === key ? ready.map : null;

  useEffect(() => { map?.getSource('survey')?.setData(surveyData(items)); }, [map, items]);
  useEffect(() => { if (map) theme.look?.(map, look); }, [map, look, theme]);
  useEffect(() => { if (map) theme.paint(map, { colourBy, hidden: [...hidden], dim: Boolean(selected), worst: Math.max(...items.map(item => Math.abs(item.percent ?? 0)), 1e-9) }); }, [map, items, colourBy, hidden, selected, theme]);
  useEffect(() => { map?.getSource('chosen')?.setData(selected?.shape ? collection([feature(selected.shape, { kind: selected.kind, layer: selected.layer })]) : EMPTY); }, [map, selected]);
  useEffect(() => {
    if (!map) return undefined;
    const index = items.find(item => item.id === hoveredId)?.index;
    if (index == null) return undefined;
    map.setFeatureState({ source: 'survey', id: index }, { hover: true });
    return () => { if (own.current === map) map.setFeatureState({ source: 'survey', id: index }, { hover: false }); };
  }, [map, items, hoveredId]);
  // The whole file comes into view when it opens; a chosen feature comes into view when it is chosen.
  const paddingKey = JSON.stringify(padding);
  useEffect(() => { if (map) theme.move(map, { items, selected, padding: latest.current.padding, instant: latest.current.calm || latest.current.instant?.current }); if (latest.current.instant) latest.current.instant.current = false; }, [map, items, fileId, selected, theme, paddingKey]);

  return <div className="map" role="application" aria-label={label || 'Map'} aria-busy={!map && !failed}>
    <div ref={holder} className="map-canvas" />
    {failed && <p className="map-failed">This browser cannot draw the map, because WebGL is turned off. The feature list still works.</p>}
  </div>;
}
