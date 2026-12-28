import { heightSource, imageSources, vectorSources } from '../shared/ground';
import { boundsOf } from '../../v4-measure/shared/geo';

export const COLOURS = { Reservoir: '#8fdcf5', Tank: '#5fd0dc', Canal: '#b7dcff', River: '#6fa8ff', 'Built-up area': '#ffb48f', 'Village point': '#fff6e6', Areas: '#ffb48f', Lines: '#b7dcff', Points: '#fff6e6', 'Not measured': '#ff6a52' };
export const RAMP = ['#e9dcc0', '#ffb37c', '#ff6a3d'];
const byLayer = ['match', ['get', 'layer'], ...Object.entries(COLOURS).flat(), '#fff6e6'];
const byDifference = worst => ['case', ['get', 'compared'], ['interpolate', ['linear'], ['abs', ['get', 'percent']], 0, RAMP[0], worst / 2, RAMP[1], worst, RAMP[2]], '#8b8d88'];
const isPolygon = ['==', ['get', 'kind'], 'polygon'], isLine = ['==', ['get', 'kind'], 'line'], isPoint = ['==', ['get', 'kind'], 'point'];
const hovered = ['boolean', ['feature-state', 'hover'], false];
const zoomed = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];

export const theme = {
  async style(site) {
    if (!site) return { version: 8, sources: {}, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#1a1d1a' } }] };
    const [vectors] = await Promise.all([vectorSources(site), document.fonts.load('500 16px "Mona Sans"')]), images = imageSources(site);
    const label = { 'text-font': ['Mona Sans'], 'text-letter-spacing': 0.01, 'text-padding': 30 }, halo = { 'text-color': 'rgba(248,245,236,.88)', 'text-halo-color': 'rgba(16,20,16,.72)', 'text-halo-width': 1.3, 'text-halo-blur': 0.6 };
    return {
      version: 8,
      sources: { ...images, heights: heightSource(site), shading: heightSource(site), roads: vectors.roads, buildings: vectors.buildings, places: vectors.places },
      terrain: { source: 'heights', exaggeration: 1.7 },
      sky: { 'sky-color': '#5f7f92', 'horizon-color': '#d6cdb4', 'fog-color': '#c3bfa6', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.9, 'fog-ground-blend': 0.42, 'atmosphere-blend': 0 },
      layers: [
        { id: 'ground', type: 'background', paint: { 'background-color': '#3a3f30' } },
        ...Object.keys(images).map(name => ({ id: name, type: 'raster', source: name, paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' } })),
        { id: 'shading', type: 'hillshade', source: 'shading', paint: { 'hillshade-exaggeration': 0.24, 'hillshade-shadow-color': '#0c1512', 'hillshade-highlight-color': '#ffe9c4', 'hillshade-accent-color': '#1a221b', 'hillshade-illumination-direction': 300 } },
        { id: 'buildings', type: 'fill', source: 'buildings', minzoom: 14, paint: { 'fill-color': '#f1dfc8', 'fill-opacity': zoomed(14, 0, 15.5, 0.5) } },
        { id: 'roads', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f3e7d3', 'line-opacity': ['match', ['get', 'kind'], ['trunk', 'primary'], 0.5, 'secondary', 0.36, 0.2], 'line-width': zoomed(10, 0.5, 14, 1.4, 17, 5) } },
        { id: 'labels-start', type: 'symbol', source: 'places', minzoom: 10.6, layout: { ...label, 'text-field': ['get', 'name'], 'text-size': zoomed(10, 11, 15, 15), 'symbol-sort-key': ['get', 'rank'], 'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.4 }, paint: halo },
      ],
    };
  },
  camera: site => site === 'square' ? { center: [75, 12.6646], zoom: 13, pitch: 50 } : innerWidth <= 760 ? { center: [76.44, 11.915], zoom: 11.75, pitch: 34, bearing: -10, maxBounds: [[75.9, 11.4], [77.05, 12.5]], minZoom: 9.2, maxZoom: 18 } : { center: [76.428, 11.936], zoom: 12.6, pitch: 62, bearing: -14, maxBounds: site ? [[75.9, 11.4], [77.05, 12.5]] : undefined, minZoom: 9.6, maxZoom: 18 },
  targets: ['points', 'lines', 'areas', 'hit'],
  layers: [
    { id: 'areas', type: 'fill', source: 'survey', filter: isPolygon, paint: { 'fill-opacity': 0.3 } },
    { id: 'edges', type: 'line', source: 'survey', filter: isPolygon, layout: { 'line-join': 'round' }, paint: { 'line-width': ['case', hovered, 3, 1.6] } },
    { id: 'line-shadow', type: 'line', source: 'survey', filter: isLine, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0d1512', 'line-opacity': 0.45, 'line-width': 6, 'line-blur': 3 } },
    { id: 'lines', type: 'line', source: 'survey', filter: isLine, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['case', hovered, 4.5, 2.4] } },
    { id: 'chosen-area', type: 'fill', source: 'chosen', filter: isPolygon, paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.2 } },
    { id: 'chosen-shadow', type: 'line', source: 'chosen', filter: ['!', isPoint], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0a100d', 'line-opacity': 0.55, 'line-width': 11, 'line-blur': 6 } },
    { id: 'chosen-line', type: 'line', source: 'chosen', filter: ['!', isPoint], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 3.2 } },
    { id: 'points', type: 'circle', source: 'survey', filter: isPoint, paint: { 'circle-radius': ['case', hovered, 7, 4], 'circle-stroke-color': '#141a16', 'circle-stroke-width': 1.6 } },
    { id: 'chosen-point', type: 'circle', source: 'chosen', filter: isPoint, paint: { 'circle-radius': 9, 'circle-color': '#ffffff', 'circle-stroke-color': 'rgba(255,255,255,.35)', 'circle-stroke-width': 7 } },
  ],
  paint(map, { colourBy, hidden, dim, worst = 0.02 }) {
    const colour = colourBy === 'difference' ? byDifference(worst) : byLayer, shown = ['!', ['in', ['get', 'layer'], ['literal', hidden]]], fade = dim ? 0.5 : 1;
    [['areas', 'fill-color', isPolygon], ['edges', 'line-color', isPolygon], ['lines', 'line-color', isLine], ['points', 'circle-color', isPoint], ['line-shadow', null, isLine]].forEach(([id, property, kind]) => { map.setFilter(id, ['all', kind, shown]); if (property) map.setPaintProperty(id, property, colour); });
    map.setPaintProperty('areas', 'fill-opacity', ['case', hovered, 0.55, colourBy === 'difference' ? 0.6 * fade : 0.32 * fade]);
    ['edges', 'lines'].forEach(id => map.setPaintProperty(id, 'line-opacity', ['case', hovered, 1, fade]));
    map.setPaintProperty('points', 'circle-opacity', fade);
  },
  look(map, { ground, solid, names }) {
    const quiet = ground === 'quiet';
    ['nugu-wide', 'nugu-core', 'square'].filter(id => map.getLayer(id)).forEach(id => {
      map.setPaintProperty(id, 'raster-saturation', quiet ? -0.72 : ['interpolate', ['linear'], ['zoom'], 14, -0.02, 16, -0.45]); map.setPaintProperty(id, 'raster-brightness-max', quiet ? 0.46 : ['interpolate', ['linear'], ['zoom'], 14, 1, 16, 0.66]); map.setPaintProperty(id, 'raster-contrast', quiet ? 0 : 0.12);
    });
    if (map.getSource('heights')) map.setTerrain(solid ? { source: 'heights', exaggeration: 1.7 } : null);
    if (map.getLayer('labels-start')) map.setLayoutProperty('labels-start', 'visibility', names ? 'visible' : 'none');
  },
  move(map, { items, selected, padding, instant }) {
    if (!items.length) return;
    const box = boundsOf(null), shown = selected ? [selected] : items;
    shown.forEach(item => { if (item.shape) boundsOf(item.shape, box); });
    if (!Number.isFinite(box[0])) return;
    const flat = !map.getTerrain(), wide = box[2] - box[0] > 0.1, target = map.cameraForBounds([[box[0], box[1]], [box[2], box[3]]], { padding, maxZoom: selected?.kind === 'point' ? 14 : 16.4, bearing: flat ? 0 : selected ? 18 : 4 });
    if (!target) return;
    const camera = { ...target, pitch: flat ? 0 : innerWidth <= 760 ? (selected && !wide ? 44 : 24) : selected ? 56 : 42, zoom: target.zoom + (flat ? 0 : wide ? (innerWidth <= 760 ? 0.3 : 0.86) : innerWidth <= 760 ? 0.12 : 0.5) };
    if (instant) map.jumpTo(camera); else map.flyTo({ ...camera, duration: Math.min(2200, 900 + Math.abs(map.getZoom() - camera.zoom) * 260), curve: 1.25, essential: true });
  },
};
