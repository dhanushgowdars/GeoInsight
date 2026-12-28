// The map engine both directions share. Each direction supplies its own style.
import * as maplibre from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import ground from '../fixtures/ground.json';
import nuguWide from '../fixtures/nugu-wide.webp';
import nuguCore from '../fixtures/nugu-core.webp';
import nuguHeights from '../fixtures/nugu-heights.png';
import squareImage from '../fixtures/square.webp';
import squareHeights from '../fixtures/square-heights.png';

maplibre.setWorkerUrl(new URL(workerUrl, location.href).href);
export const Marker = maplibre.Marker;

const FILES = { 'nugu-wide': nuguWide, 'nugu-core': nuguCore, square: squareImage };
const HEIGHTS = { nugu: nuguHeights, square: squareHeights };
const VECTORS = { nugu: () => import('../../v4-measure/fixtures/basemap-nugu.json'), square: () => import('../../v4-measure/fixtures/basemap-paivalike.json') };
export const ATTRIBUTION = 'Contains modified Copernicus Sentinel data 2025. Map data © OpenStreetMap contributors, Overture Maps Foundation. Heights: AWS Terrain Tiles.';
/** The same credit in fewer words, so that a phone can show all of it. */
export const ATTRIBUTION_SHORT = '© OpenStreetMap, Overture, AWS. Modified Copernicus Sentinel data 2025';
export const siteAt = centre => !centre ? null : Math.hypot(centre[0] - 76.5, centre[1] - 12) < 0.45 ? 'nugu' : Math.hypot(centre[0] - 75, centre[1] - 12.66) < 0.08 ? 'square' : null;

/* Heights are stored as one picture. The map asks for small tiles, so they are cut here. */
const heightCache = new Map();
const heightPixels = site => {
  if (!heightCache.has(site)) heightCache.set(site, (async () => {
    const bitmap = await createImageBitmap(await (await fetch(HEIGHTS[site])).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height);
  })());
  return heightCache.get(site);
};
maplibre.addProtocol('heights', async ({ url }) => {
  const [, site, z, x, y] = /heights:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)/.exec(url), meta = ground[site].heights, source = await heightPixels(site);
  const step = 2 ** (meta.z - z), tile = new ImageData(256, 256), clamp = (v, max) => Math.min(Math.max(Math.round(v), 0), max);
  for (let row = 0; row < 256; row += 1) for (let column = 0; column < 256; column += 1) {
    const from = (clamp((y * step - meta.y) * 256 + (row + 0.5) * step - 0.5, source.height - 1) * source.width + clamp((x * step - meta.x) * 256 + (column + 0.5) * step - 0.5, source.width - 1)) * 4, to = (row * 256 + column) * 4;
    tile.data[to] = source.data[from]; tile.data[to + 1] = source.data[from + 1]; tile.data[to + 3] = 255;
  }
  const canvas = new OffscreenCanvas(256, 256);
  canvas.getContext('2d').putImageData(tile, 0, 0);
  return { data: await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer() };
});

export const heightSource = site => ({ type: 'raster-dem', tiles: [`heights://${site}/{z}/{x}/{y}`], tileSize: 256, minzoom: 7, maxzoom: ground[site].heights.z, encoding: 'custom', redFactor: 128, greenFactor: 0.5, blueFactor: 0, baseShift: 0 });
export const imageSources = site => Object.fromEntries(ground[site].images.map(([name, [w, s, e, n]]) => [name, { type: 'image', url: new URL(FILES[name], location.href).href, coordinates: [[w, n], [e, n], [e, s], [w, s]] }]));

const collection = features => ({ type: 'FeatureCollection', features });
const feature = (geometry, properties = {}) => ({ type: 'Feature', geometry, properties });

/** Unpacks the delta-coded extract into GeoJSON sources. */
export async function vectorSources(site) {
  const raw = (await VECTORS[site]()).default, [ox, oy] = raw.origin;
  const path = flat => { const out = []; let x = 0, y = 0; for (let i = 0; i < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; out.push([ox + x / 1e5, oy + y / 1e5]); } return out; };
  const ring = flat => { const points = path(flat); if (String(points[0]) !== String(points.at(-1))) points.push(points[0]); return points; };
  const polygons = list => ({ type: 'MultiPolygon', coordinates: list.map(rings => rings.map(ring)) });
  const data = {
    cover: raw.landcover.map(([kind, list]) => feature(polygons(list), { kind })),
    water: raw.water.map(([name, list]) => feature(polygons(list), { name })),
    park: raw.park.map(([name, list]) => feature(polygons(list), { name })),
    streams: raw.streams.map(([kind, name, line]) => feature({ type: 'LineString', coordinates: path(line) }, { kind, name })),
    roads: raw.roads.map(([kind, line]) => feature({ type: 'LineString', coordinates: path(line) }, { kind })),
    buildings: raw.buildings.map(flat => feature({ type: 'Polygon', coordinates: [ring(flat)] })),
    contours: raw.contours.map(([level, line]) => feature({ type: 'LineString', coordinates: path(line) }, { level })),
    places: raw.places.filter(([name]) => /^[\p{Script=Latin}\s().-]+$/u.test(name)).map(([name, x, y], index) => feature({ type: 'Point', coordinates: [x, y] }, { name, rank: index })),
  };
  // The extract leaves out water that is part of the sample survey, so it is added back here.
  if (site === 'nugu') (await import('../../v4-measure/fixtures/recorded-survey.json')).default.measurements.measurements.forEach(item => { if (/Reservoir|Tank/.test(item.properties.kind)) data.water.push(feature(item.geometry, { name: item.properties.kind === 'Reservoir' ? item.properties.name : null })); });
  return Object.fromEntries(Object.entries(data).map(([key, features]) => [key, { type: 'geojson', data: collection(features) }]));
}

export const surveyData = items => collection(items.filter(item => item.shape).map(item => ({ type: 'Feature', id: item.index, geometry: item.shape, properties: { index: item.index, layer: item.layer, kind: item.kind, percent: item.percent ?? 0, compared: item.percent != null, status: item.status, name: item.name } })));

export function createMap(container, options) {
  const map = new maplibre.Map({ container, attributionControl: false, fadeDuration: 180, pitchWithRotate: true, maxPitch: 78, canvasContextAttributes: { antialias: true }, ...options });
  map.touchZoomRotate.enable();
  return map;
}
export const EMPTY = collection([]);
export { collection, feature };
