import { heightSource, imageSources, vectorSources } from '../shared/ground';
import { HEIGHT_TILES, STREET_TILES, extentOf, graticule } from './base';

export const COLOURS = { Reservoir: '#8fdcf5', Tank: '#5fd0dc', Canal: '#b7dcff', River: '#6fa8ff', 'Built-up area': '#ffb48f', 'Village point': '#fff6e6', Areas: '#ffb48f', Lines: '#b7dcff', Points: '#fff6e6', 'Not measured': '#ff6a52' };
export const RAMP = ['#e9dcc0', '#ffb37c', '#ff6a3d'];
// Categories from someone else's file take these in turn. Later categories share the last, neutral one.
const SPARE = ['#8fdcf5', '#ffb48f', '#b9e08d', '#f3d271', '#d9b8f5', '#f7a0bb', '#7fd9bb'], NEUTRAL = '#fff6e6';
export function coloursFor(layers) {
  let next = 0;
  const spare = SPARE.filter(colour => !layers.some(({ name }) => COLOURS[name] === colour));
  return Object.fromEntries(layers.map(({ name }) => [name, COLOURS[name] || spare[next++] || NEUTRAL]));
}
const byLayer = colours => { const pairs = Object.entries(colours); return pairs.length ? ['match', ['get', 'layer'], ...pairs.flat(), NEUTRAL] : NEUTRAL; };
const byDifference = worst => ['case', ['get', 'compared'], ['interpolate', ['linear'], ['abs', ['get', 'percent']], 0, RAMP[0], worst / 2, RAMP[1], worst, RAMP[2]], '#8b8d88'];
const isPolygon = ['==', ['get', 'kind'], 'polygon'], isLine = ['==', ['get', 'kind'], 'line'], isPoint = ['==', ['get', 'kind'], 'point'];
const hovered = ['boolean', ['feature-state', 'hover'], false];
const zoomed = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];

const SKY = { 'sky-color': '#5f7f92', 'horizon-color': '#d6cdb4', 'fog-color': '#c3bfa6', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.9, 'fog-ground-blend': 0.42, 'atmosphere-blend': 0 };

export const theme = {
  async style({ base, site, extent, range }) {
    const faint = { 'text-color': 'rgba(226,228,218,.62)', 'text-halo-color': 'rgba(18,21,18,.8)', 'text-halo-width': 1.2 };
    if (base === 'plain') {
      await document.fonts.load('500 16px "Mona Sans"');
      return { version: 8, sources: { grid: { type: 'geojson', data: graticule(extent), tolerance: 0 } }, layers: [
        { id: 'ground', type: 'background', paint: { 'background-color': '#1c211d' } },
        { id: 'grid', type: 'line', source: 'grid', paint: { 'line-color': '#4b554d', 'line-width': 0.8 } },
        { id: 'grid-labels', type: 'symbol', source: 'grid', layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['get', 'label'], 'text-font': ['Mona Sans'], 'text-size': 11, 'text-offset': [0, -0.8] }, paint: faint },
      ] };
    }
    if (base === 'streets') return { version: 8, sources: { streets: { type: 'raster', tiles: [STREET_TILES], tileSize: 256, maxzoom: 19 } }, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#2a2f2b' } }, { id: 'streets', type: 'raster', source: 'streets', paint: { 'raster-saturation': -0.65, 'raster-brightness-max': 0.62, 'raster-contrast': 0.1 } }] };
    if (base === 'relief') {
      const heights = site ? heightSource(site) : { type: 'raster-dem', tiles: [HEIGHT_TILES], tileSize: 256, maxzoom: 13, encoding: 'terrarium' }, [low, high] = range || [0, 1500], span = Math.max(high - low, 60), at = part => low + span * part;
      return { version: 8, sources: { heights, shading: heights }, sky: SKY, layers: [
        { id: 'ground', type: 'background', paint: { 'background-color': '#2b332c' } },
        { id: 'tint', type: 'color-relief', source: 'shading', paint: { 'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...(low > 0 ? [] : [Math.min(at(0), 0) - 200, '#16272d', -0.5, '#20393f']), ...[[0.02, '#2f4234'], [0.3, '#4d5b3f'], [0.6, '#7b7350'], [0.85, '#a08f6c'], [1.25, '#cfc4a8']].flatMap(([part, colour]) => [Math.max(at(part), 0) + part, colour])] } },
        { id: 'shading', type: 'hillshade', source: 'shading', paint: { 'hillshade-exaggeration': 0.5, 'hillshade-shadow-color': '#0c1512', 'hillshade-highlight-color': '#f7ecd2', 'hillshade-accent-color': '#1a221b', 'hillshade-illumination-direction': 300 } },
      ] };
    }
    const [vectors] = await Promise.all([vectorSources(site), document.fonts.load('500 16px "Mona Sans"')]), images = imageSources(site);
    const label = { 'text-font': ['Mona Sans'], 'text-letter-spacing': 0.01, 'text-padding': 30 }, halo = { 'text-color': 'rgba(248,245,236,.88)', 'text-halo-color': 'rgba(16,20,16,.72)', 'text-halo-width': 1.3, 'text-halo-blur': 0.6 };
    return {
      version: 8,
      sources: { ...images, heights: heightSource(site), shading: heightSource(site), roads: vectors.roads, buildings: vectors.buildings, places: vectors.places },
      sky: SKY,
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
  camera({ base, site, extent }, start) {
    const phone = innerWidth <= 760, limits = site === 'nugu' && base !== 'plain' && base !== 'streets' ? { maxBounds: [[75.9, 11.4], [77.05, 12.5]], minZoom: phone ? 9.2 : 9.6 } : {};
    if (start) return phone ? { center: [76.44, 11.915], zoom: 11.75, pitch: 34, bearing: -10, maxZoom: 18, ...limits } : { center: [76.428, 11.936], zoom: 12.6, pitch: 62, bearing: -14, maxZoom: 18, ...limits };
    return { center: extent ? [(extent[0] + extent[2]) / 2, (extent[1] + extent[3]) / 2] : [0, 20], zoom: 9, maxZoom: base === 'relief' ? 17 : 19, ...limits };
  },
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
  paint(map, { colourBy, colours, hidden, dim, worst = 0.02 }) {
    const colour = colourBy === 'difference' ? byDifference(worst) : byLayer(colours), shown = ['!', ['in', ['get', 'layer'], ['literal', hidden]]], fade = dim ? 0.5 : 1;
    [['areas', 'fill-color', isPolygon], ['edges', 'line-color', isPolygon], ['lines', 'line-color', isLine], ['points', 'circle-color', isPoint], ['line-shadow', null, isLine]].forEach(([id, property, kind]) => { map.setFilter(id, ['all', kind, shown]); if (property) map.setPaintProperty(id, property, colour); });
    map.setPaintProperty('areas', 'fill-opacity', ['case', hovered, 0.55, colourBy === 'difference' ? 0.6 * fade : 0.32 * fade]);
    ['edges', 'lines'].forEach(id => map.setPaintProperty(id, 'line-opacity', ['case', hovered, 1, fade]));
    map.setPaintProperty('points', 'circle-opacity', fade);
  },
  look(map, { ground, solid, names, height = 1.7 }) {
    const quiet = ground === 'quiet';
    ['nugu-wide', 'nugu-core', 'square'].filter(id => map.getLayer(id)).forEach(id => {
      map.setPaintProperty(id, 'raster-saturation', quiet ? -0.72 : ['interpolate', ['linear'], ['zoom'], 14, -0.02, 16, -0.45]); map.setPaintProperty(id, 'raster-brightness-max', quiet ? 0.46 : ['interpolate', ['linear'], ['zoom'], 14, 1, 16, 0.66]); map.setPaintProperty(id, 'raster-contrast', quiet ? 0 : 0.12);
    });
    if (map.getSource('heights')) map.setTerrain(solid ? { source: 'heights', exaggeration: height } : null);
    if (map.getLayer('tint')) map.setPaintProperty('tint', 'color-relief-opacity', quiet ? 0.45 : 1);
    ['labels-start', 'grid-labels'].filter(id => map.getLayer(id)).forEach(id => map.setLayoutProperty(id, 'visibility', names ? 'visible' : 'none'));
  },
  move(map, { items, selected, padding, instant }) {
    const box = extentOf(selected ? [selected] : items);
    if (!box) return;
    // On a small window the padding must leave some map to fit into.
    const { clientWidth: across, clientHeight: down } = map.getContainer(), room = { ...padding };
    if (room.left + room.right > across - 120) { room.left = 30; room.right = 30; } if (room.top + room.bottom > down - 120) { room.top = Math.min(room.top, 70); room.bottom = Math.max(0, down - room.top - 120); }
    const phone = innerWidth <= 760, flat = !map.getTerrain(), wide = box[2] - box[0] > 0.1, target = map.cameraForBounds([[box[0], box[1]], [box[2], box[3]]], { padding: room, maxZoom: selected?.kind === 'point' ? 14 : 16.4, bearing: flat ? 0 : selected ? 18 : 4 });
    if (!target) return;
    const level = flat || target.zoom < 7, camera = { ...target, pitch: level ? 0 : phone ? (selected && !wide ? 44 : 24) : selected ? 56 : 42, zoom: target.zoom + (level ? 0 : wide ? (phone ? 0.3 : 0.86) : phone ? 0.12 : 0.5) };
    if (instant) map.jumpTo(camera); else map.flyTo({ ...camera, duration: Math.min(2200, 900 + Math.abs(map.getZoom() - camera.zoom) * 260), curve: 1.25, essential: true });
  },
};
