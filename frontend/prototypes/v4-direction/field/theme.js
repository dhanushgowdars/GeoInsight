import { heightSource, imageSources, vectorSources } from '../shared/ground';
import { boundsOf } from '../../v4-measure/shared/geo';

export const COLOURS = { Reservoir: '#147f9e', Tank: '#1f9d94', Canal: '#1556a8', River: '#4a94d4', 'Built-up area': '#c4502f', 'Village point': '#26302b', Areas: '#c4502f', Lines: '#1556a8', Points: '#26302b', 'Not measured': '#c91f37' };
export const RAMP = ['#f3d9e4', '#d95f97', '#7a1050'];
export const CHOSEN = '#ffc02e';
const byLayer = ['match', ['get', 'layer'], ...Object.entries(COLOURS).flat(), '#26302b'];
const byDifference = worst => ['case', ['get', 'compared'], ['interpolate', ['linear'], ['abs', ['get', 'percent']], 0, RAMP[0], worst / 2, RAMP[1], worst, RAMP[2]], '#9aa39e'];
const isPolygon = ['==', ['get', 'kind'], 'polygon'], isLine = ['==', ['get', 'kind'], 'line'], isPoint = ['==', ['get', 'kind'], 'point'];
const hovered = ['boolean', ['feature-state', 'hover'], false];
const zoomed = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const round = { 'line-cap': 'round', 'line-join': 'round' };

export const theme = {
  async style(site) {
    if (!site) return { version: 8, sources: {}, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#e9ede4' } }] };
    const [vectors] = await Promise.all([vectorSources(site), document.fonts.load('400 16px "Newsreader Water"'), document.fonts.load('500 16px "Newsreader Place"')]), images = imageSources(site);
    return {
      version: 8,
      sources: { ...images, shading: heightSource(site), ...vectors },
      layers: [
        { id: 'ground', type: 'background', paint: { 'background-color': '#f1f2e4' } },
        ...Object.keys(images).map(name => ({ id: name, type: 'raster', source: name, paint: { 'raster-fade-duration': 0 } })),
        { id: 'cover', type: 'fill', source: 'cover', paint: { 'fill-color': ['match', ['get', 'kind'], 'forest', '#c3dcb4', 'shrub', '#dbe8c8', 'grass', '#e6efd5', 'urban', '#f1ded2', '#f9f8ef'], 'fill-opacity': 0, 'fill-antialias': false } },
        { id: 'shading', type: 'hillshade', source: 'shading', paint: { 'hillshade-exaggeration': 0.32, 'hillshade-shadow-color': '#6b8570', 'hillshade-highlight-color': '#ffffff', 'hillshade-accent-color': '#8ea394', 'hillshade-illumination-direction': 315 } },
        { id: 'contours', type: 'line', source: 'contours', minzoom: 12.4, paint: { 'line-color': '#8a7a58', 'line-opacity': 0.22, 'line-width': 0.7 } },
        { id: 'water', type: 'fill', source: 'water', paint: { 'fill-color': '#9fd6ea' } },
        { id: 'streams', type: 'line', source: 'streams', layout: round, paint: { 'line-color': '#86c6de', 'line-width': ['match', ['get', 'kind'], 'river', 1.6, 0.8] } },
        { id: 'buildings', type: 'fill', source: 'buildings', minzoom: 13.6, paint: { 'fill-color': '#b89a88', 'fill-opacity': zoomed(13.6, 0, 15, 0.7) } },
        { id: 'road-edge', type: 'line', source: 'roads', layout: round, filter: ['in', ['get', 'kind'], ['literal', ['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential']]], paint: { 'line-color': '#c4bda4', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 10, ['match', ['get', 'kind'], ['trunk', 'primary'], 3, 'secondary', 2, 0.9], 14, ['match', ['get', 'kind'], ['trunk', 'primary'], 6, 'secondary', 4.6, 2.8], 17, 10], 'line-opacity': 0.7 } },
        { id: 'roads', type: 'line', source: 'roads', layout: round, paint: { 'line-color': '#ffffff', 'line-opacity': ['match', ['get', 'kind'], ['trunk', 'primary'], 1, 'secondary', 0.85, 0.55], 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 10, ['match', ['get', 'kind'], ['trunk', 'primary'], 1.8, 'secondary', 1.1, 0.5], 14, ['match', ['get', 'kind'], ['trunk', 'primary'], 4, 'secondary', 3, 1.6], 17, 8] } },
        { id: 'labels-start', type: 'symbol', source: 'water', filter: ['!=', ['get', 'name'], null], layout: { 'text-font': ['Newsreader Water'], 'text-field': ['get', 'name'], 'text-size': 14, 'text-max-width': 7, 'text-padding': 12 }, paint: { 'text-color': '#0b4c66', 'text-halo-color': 'rgba(214,240,250,.75)', 'text-halo-width': 1 } },
        { id: 'places', type: 'symbol', source: 'places', minzoom: 10, layout: { 'text-font': ['Newsreader Place'], 'text-field': ['get', 'name'], 'text-size': zoomed(10, 13, 15, 18), 'symbol-sort-key': ['get', 'rank'], 'text-padding': 22 }, paint: { 'text-color': '#39443d', 'text-halo-color': 'rgba(255,255,255,.85)', 'text-halo-width': 1.5 } },
      ],
    };
  },
  camera: site => ({ ...(site === 'square' ? { center: [75, 12.6646], zoom: 13 } : innerWidth <= 760 ? { center: [76.442, 12.016], zoom: 10.8 } : { center: [76.387, 11.972], zoom: 12.05 }), pitchWithRotate: false, dragRotate: false, touchPitch: false, maxPitch: 0, maxBounds: site === 'nugu' ? [[75.8, 11.4], [77.1, 12.5]] : site === 'square' ? [[74.9, 12.57], [75.1, 12.75]] : undefined, minZoom: 9.2, maxZoom: 20.5 }),
  targets: ['points', 'lines', 'areas'],
  layers: [
    { id: 'areas', type: 'fill', source: 'survey', filter: isPolygon, paint: {} },
    { id: 'edges', type: 'line', source: 'survey', filter: isPolygon, layout: { 'line-join': 'round' }, paint: { 'line-width': ['case', hovered, 2.6, 1.3] } },
    { id: 'line-edge', type: 'line', source: 'survey', filter: isLine, layout: round, paint: { 'line-color': '#fff', 'line-width': 5, 'line-opacity': 0.8 } },
    { id: 'lines', type: 'line', source: 'survey', filter: isLine, layout: round, paint: { 'line-width': ['case', hovered, 4, 2.2] } },
    { id: 'chosen-area', type: 'fill', source: 'chosen', filter: isPolygon, paint: { 'fill-color': CHOSEN, 'fill-opacity': 0.86 } },
    { id: 'chosen-edge', type: 'line', source: 'chosen', filter: ['!', isPoint], layout: round, paint: { 'line-color': '#17211c', 'line-width': ['match', ['get', 'kind'], 'line', 7, 2] } },
    { id: 'chosen-line', type: 'line', source: 'chosen', filter: isLine, layout: round, paint: { 'line-color': CHOSEN, 'line-width': 4 } },
    { id: 'points', type: 'circle', source: 'survey', filter: isPoint, paint: { 'circle-radius': ['case', hovered, 6.5, 4.2], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.8 } },
    { id: 'chosen-point', type: 'circle', source: 'chosen', filter: isPoint, paint: { 'circle-radius': 8, 'circle-color': CHOSEN, 'circle-stroke-color': '#17211c', 'circle-stroke-width': 2.4 } },
    { id: 'patch-grid', type: 'line', source: 'extra', filter: ['==', ['get', 'kind'], 'grid'], paint: { 'line-color': '#17211c', 'line-opacity': 0.22, 'line-width': 1 } },
    { id: 'patch', type: 'fill', source: 'extra', filter: isPolygon, paint: { 'fill-color': '#d6246e', 'fill-opacity': 0.92 } },
    { id: 'patch-line', type: 'line', source: 'extra', filter: isLine, layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#d6246e', 'line-width': 7 } },
  ],
  paint(map, { colourBy, hidden, dim, worst = 0.02 }) {
    const colour = colourBy === 'difference' ? byDifference(worst) : byLayer, shown = ['!', ['in', ['get', 'layer'], ['literal', hidden]]], fade = dim ? 0.55 : 1;
    [['areas', 'fill-color', isPolygon], ['edges', 'line-color', isPolygon], ['lines', 'line-color', isLine], ['points', 'circle-color', isPoint], ['line-edge', null, isLine]].forEach(([id, property, kind]) => { map.setFilter(id, ['all', kind, shown]); if (property) map.setPaintProperty(id, property, colour); });
    map.setPaintProperty('areas', 'fill-opacity', ['case', hovered, 0.8, colourBy === 'difference' ? 0.9 * fade : 0.5 * fade]);
    ['edges', 'lines'].forEach(id => map.setPaintProperty(id, 'line-opacity', ['case', hovered, 1, fade]));
  },
  look(map, { ground, names }) {
    const photo = ground === 'photo', drawn = ground === 'drawn', washed = !photo && !drawn;
    ['nugu-wide', 'nugu-core', 'square'].filter(id => map.getLayer(id)).forEach(id => {
      map.setPaintProperty(id, 'raster-saturation', washed ? 0.1 : 0.05); map.setPaintProperty(id, 'raster-brightness-min', washed ? 0.7 : 0.05); map.setPaintProperty(id, 'raster-contrast', washed ? 0 : 0.05); map.setPaintProperty(id, 'raster-opacity', drawn ? 0 : 1);
    });
    if (!map.getLayer('water')) return;
    map.setPaintProperty('cover', 'fill-opacity', drawn ? 1 : 0);
    map.setPaintProperty('water', 'fill-opacity', photo ? 0 : drawn ? 1 : 0.72); map.setPaintProperty('shading', 'hillshade-exaggeration', photo ? 0.12 : drawn ? 0.3 : 0.16);
    ['labels-start', 'places'].forEach(id => map.setLayoutProperty(id, 'visibility', names ? 'visible' : 'none'));
  },
  move(map, { items, selected, padding, instant }) {
    if (!items.length) return;
    const box = boundsOf(null);
    (selected ? [selected] : items).forEach(item => { if (item.shape) boundsOf(item.shape, box); });
    if (!Number.isFinite(box[0])) return;
    map.fitBounds([[box[0], box[1]], [box[2], box[3]]], { padding, maxZoom: selected?.kind === 'point' ? 14 : 17, duration: instant ? 0 : 900, essential: true });
  },
};
