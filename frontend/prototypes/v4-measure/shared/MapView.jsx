import { useEffect, useImperativeHandle, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Basemap, basemapFor, gridFor } from './basemap';
import { boundsOf, nameOf, shapeOf, toUtm, utmZone } from './geo';
import { layerOf } from './useWorkspace';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOME = [[11.93, 76.42], [12.09, 76.62]];

/**
 * Shared map. Each concept supplies its cartography (`theme`), feature symbols (`symbol`)
 * and how much of the map its panels cover (`inset`: [top, right, bottom, left]).
 */
export default function MapView({ ref, theme, symbol, items, hidden, dimmed, selected, hoveredId, show, grid, inset, motion = 'jump', onSelect, onHover, onView, onCursor, callout, label }) {
  const host = useRef(null), map = useRef(null), base = useRef(null), names = useRef(null), auto = useRef(true), group = useRef(null), shapes = useRef(new Map());
  const latest = useRef({});
  useEffect(() => { latest.current = { onSelect, onHover, onView, onCursor, inset, motion, selected, items }; });

  const pads = () => { const [t, r, b, l] = latest.current.inset || [0, 0, 0, 0]; return { paddingTopLeft: [l + 18, t + 18], paddingBottomRight: [r + 18, b + 18] }; };
  const fit = (list, options = {}) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    list.forEach(item => shapeOf(item) && boundsOf(shapeOf(item), box));
    if (!Number.isFinite(box[0])) return;
    auto.current = list === latest.current.items;
    const target = [[box[1], box[0]], [box[3], box[2]]], settings = { ...pads(), maxZoom: options.maxZoom ?? 17 };
    if (options.animate && !calm()) map.current.flyToBounds(target, { ...settings, duration: 0.6 });
    else map.current.fitBounds(target, { ...settings, animate: false });
    settle();
  };
  // A tall phone map can reach past the southern edge of the backdrop. Nudge it back.
  const settle = () => {
    const m = map.current, data = base.current?.data, bottom = latest.current.inset?.[2] || 0;
    if (!data || !auto.current || !bottom) return;
    const spare = -m.latLngToContainerPoint([data.bounds[3], data.bounds[0]]).y;
    const gap = Math.min(m.getSize().y - bottom + 20 - m.latLngToContainerPoint([data.bounds[1], data.bounds[0]]).y, spare + 36);
    if (gap > 0 && gap < 90) m.panBy([0, -gap], { animate: false });
  };
  useImperativeHandle(ref, () => ({
    fit, zoom: step => map.current.setZoom(map.current.getZoom() + step, { animate: !calm() }),
    point: (lon, lat) => map.current.latLngToContainerPoint([lat, lon]),
    get map() { return map.current; },
  }));

  useEffect(() => {
    const m = map.current = L.map(host.current, { zoomControl: false, attributionControl: false, zoomSnap: 0.25, zoomDelta: 1, minZoom: 10, maxZoom: 19, keyboard: false, wheelPxPerZoomLevel: 90 });
    m.fitBounds(HOME, { animate: false });
    base.current = new Basemap(theme).addTo(m);
    names.current = new Basemap(theme, true).addTo(m);
    group.current = L.layerGroup().addTo(m);
    const view = () => latest.current.onView?.(m);
    m.on('move zoom resize', view);
    m.on('mousemove', event => latest.current.onCursor?.(event.latlng, event.containerPoint));
    m.on('mouseout', () => latest.current.onCursor?.(null));
    m.on('click', () => latest.current.onSelect?.(null));
    // Panels change the map size after a file opens. Keep the whole survey in view until someone moves the map.
    const watcher = new ResizeObserver(() => { m.invalidateSize({ pan: false, animate: false }); if (auto.current && latest.current.items.length) fit(latest.current.items); });
    ['pointerdown', 'wheel'].forEach(type => host.current.addEventListener(type, () => { auto.current = false; }, { passive: true }));
    watcher.observe(host.current);
    document.fonts?.ready.then(() => { if (map.current) { base.current._update(); names.current._update(); } });
    view();
    return () => { watcher.disconnect(); m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  // Backdrop follows the data. An unknown location gets a plain sheet, never a wrong map.
  useEffect(() => {
    let alive = true;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    items.forEach(item => shapeOf(item) && boundsOf(shapeOf(item), box));
    const known = Number.isFinite(box[0]);
    basemapFor(known ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : [76.5, 12]).then(data => { if (alive) { base.current.set({ data }); names.current.set({ data }); settle(); } });
    auto.current = true;
    if (known) fit(items); else map.current.fitBounds(HOME, { animate: false });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const crs = items.find(item => item.measurement_crs)?.measurement_crs;
  useEffect(() => { base.current?.set({ show: show || {}, grid: grid ? gridFor(utmZone(crs || 'EPSG:32643'), toUtm) : null }); names.current?.set({ show: show || {} }); }, [show, grid, crs]);

  useEffect(() => {
    group.current.clearLayers(); shapes.current.clear();
    const order = { polygon: 0, line: 1, point: 2 };
    [...items].filter(item => shapeOf(item) && !hidden.has(layerOf(item)))
      .sort((a, b) => order[symbol(a).geometry] - order[symbol(b).geometry] || (b.measurement?.value || 0) - (a.measurement?.value || 0))
      .forEach(item => {
        const s = symbol(item);
        const layer = L.geoJSON(shapeOf(item), {
          style: () => ({ ...s.style, className: `feature ${s.className || ''}` }),
          pointToLayer: (_, at) => L.circleMarker(at, { ...s.style, radius: s.radius || 5, className: `feature ${s.className || ''}` }),
        });
        // A wide invisible line makes thin features easy to hit.
        const target = s.geometry === 'line' ? L.geoJSON(shapeOf(item), { style: { color: '#000', opacity: 0, weight: 16 } }) : layer;
        target.on('click', event => { L.DomEvent.stopPropagation(event); latest.current.onSelect?.(item.id); });
        target.on('mouseover', () => latest.current.onHover?.(item.id)).on('mouseout', () => latest.current.onHover?.(null));
        layer.bindTooltip(nameOf(item), { sticky: true, className: 'map-tip', direction: 'top', offset: [0, -6] });
        if (target !== layer) target.bindTooltip(nameOf(item), { sticky: true, className: 'map-tip', direction: 'top', offset: [0, -6] });
        group.current.addLayer(layer); if (target !== layer) group.current.addLayer(target);
        shapes.current.set(item.id, { layer, s });
      });
  }, [items, hidden, symbol]);

  useEffect(() => {
    shapes.current.forEach(({ layer, s }, id) => {
      const active = id === selected?.id, faded = dimmed ? !dimmed.has(id) : false;
      const state = active ? s.selected : id === hoveredId ? { ...s.style, ...s.hover } : faded ? { ...s.style, opacity: 0.25, fillOpacity: (s.style.fillOpacity ?? 0.2) * 0.25 } : s.style;
      layer.setStyle(state);
      if (active) layer.bringToFront();
    });
  }, [selected, hoveredId, dimmed, items, hidden, symbol]);

  useEffect(() => {
    if (!callout || !shapeOf(selected)) return undefined;
    const b = boundsOf(shapeOf(selected)), content = document.createElement('div'), [title, value] = callout(selected);
    content.append(Object.assign(document.createElement('strong'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: value }));
    const tip = L.tooltip({ permanent: true, direction: 'top', className: 'map-callout', offset: [0, -8], opacity: 1 }).setLatLng([b[3], (b[0] + b[2]) / 2]).setContent(content).addTo(map.current);
    return () => tip.remove();
  }, [selected, callout]);

  // Keep the map still unless the feature is out of view or too small to see.
  const previous = useRef(null);
  useEffect(() => {
    const key = shapeOf(selected) ? `${selected.id} ${inset?.[2] || 0}` : null; // a rising sheet can cover the feature
    if (!key || previous.current === key) { previous.current = key; return; }
    previous.current = key;
    const m = map.current, b = boundsOf(shapeOf(selected)), [t, r, bt, l] = latest.current.inset || [0, 0, 0, 0], size = m.getSize();
    const p = m.latLngToContainerPoint([b[3], b[0]]), q = m.latLngToContainerPoint([b[1], b[2]]);
    const inView = p.x > l + 12 && q.x < size.x - r - 12 && p.y > t + 12 && q.y < size.y - bt - 12;
    const extent = Math.max(q.x - p.x, q.y - p.y), isPoint = b[0] === b[2] && b[1] === b[3];
    if (inView && (isPoint || extent > 56)) return;
    fit([selected], { animate: latest.current.motion === 'fly', maxZoom: isPoint ? Math.max(m.getZoom(), 14) : 16.5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, inset]);

  return <div ref={host} className="map" role="application" aria-label={label || 'Map of the survey features. The table lists the same features.'} />;
}
