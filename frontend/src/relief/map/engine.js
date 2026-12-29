// Everything that needs MapLibre. This file is loaded on demand, so a page works before the map does.
import * as maplibre from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { collection, feature } from '../lib/geojson';
import { AREAS } from './areas';

maplibre.setWorkerUrl(new URL(workerUrl, location.href).href);
/* Heights are stored as one picture. The map asks for small tiles, so they are cut here. */
const heightCache = new Map();
const heightPixels = site => {
  if (!heightCache.has(site))
    heightCache.set(
      site,
      (async () => {
        const bitmap = await createImageBitmap(await (await fetch(AREAS[site].heights.url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height),
          context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(bitmap, 0, 0);
        const picture = context.getImageData(0, 0, bitmap.width, bitmap.height);
        let sum = 0,
          count = 0;
        for (let at = 0; at < picture.data.length; at += 4 * 97, count += 1) sum += picture.data[at] * 256 + picture.data[at + 1];
        picture.middle = sum / count;
        return picture;
      })(),
    );
  return heightCache.get(site);
};
maplibre.addProtocol('heights', async ({ url }) => {
  const [, site, z, x, y] = /heights:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)/.exec(url),
    meta = AREAS[site].heights,
    source = await heightPixels(site);
  const step = 2 ** (meta.z - z),
    tile = new ImageData(256, 256),
    clamp = (v, max) => Math.min(Math.max(Math.round(v), 0), max);
  for (let row = 0; row < 256; row += 1)
    for (let column = 0; column < 256; column += 1) {
      const down = (y * step - meta.y) * 256 + (row + 0.5) * step - 0.5,
        across = (x * step - meta.x) * 256 + (column + 0.5) * step - 0.5,
        near = clamp(down, source.height - 1),
        side = clamp(across, source.width - 1),
        from = (near * source.width + side) * 4,
        to = (row * 256 + column) * 4,
        // Past the saved heights the land levels out. Repeating the last row instead would draw long streaks.
        away = Math.min(Math.hypot(Math.abs(down - near) - 0.5, Math.abs(across - side) - 0.5) / 20, 1),
        beyond = Math.abs(down - near) > 1 || Math.abs(across - side) > 1;
      let height = source.data[from] * 256 + source.data[from + 1];
      if (beyond) height = Math.round(height + (source.middle - height) * away * away * (3 - 2 * away));
      tile.data[to] = height >> 8;
      tile.data[to + 1] = height & 255;
      tile.data[to + 3] = 255;
    }
  const canvas = new OffscreenCanvas(256, 256);
  canvas.getContext('2d').putImageData(tile, 0, 0);
  return { data: await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer() };
});

export const heightSource = site => ({
  type: 'raster-dem',
  tiles: [`heights://${site}/{z}/{x}/{y}`],
  tileSize: 256,
  minzoom: 7,
  maxzoom: AREAS[site].heights.z,
  encoding: 'custom',
  redFactor: 128,
  greenFactor: 0.5,
  blueFactor: 0,
  baseShift: 0,
});
export const imageSources = site =>
  Object.fromEntries(
    AREAS[site].images.map(([url, [w, s, e, n]], index) => [
      `image-${index}`,
      {
        type: 'image',
        url: new URL(url, location.href).href,
        coordinates: [
          [w, n],
          [e, n],
          [e, s],
          [w, s],
        ],
      },
    ]),
  );

// Roads and names are extra context. The map is still useful without them.
const NO_STREETS = { origin: [0, 0], landcover: [], water: [], park: [], streams: [], roads: [], buildings: [], places: [] };
/** Unpacks the delta-coded extract into GeoJSON sources. */
export async function vectorSources(site) {
  const raw = await fetch(AREAS[site].streets)
      .then(response => response.json())
      .catch(() => NO_STREETS),
    [ox, oy] = raw.origin;
  const path = flat => {
    const out = [];
    let x = 0,
      y = 0;
    for (let i = 0; i < flat.length; i += 2) {
      x += flat[i];
      y += flat[i + 1];
      out.push([ox + x / 1e5, oy + y / 1e5]);
    }
    return out;
  };
  const ring = flat => {
    const points = path(flat);
    if (String(points[0]) !== String(points.at(-1))) points.push(points[0]);
    return points;
  };
  const polygons = list => ({ type: 'MultiPolygon', coordinates: list.map(rings => rings.map(ring)) });
  const data = {
    cover: raw.landcover.map(([kind, list]) => feature(polygons(list), { kind })),
    water: raw.water.map(([name, list]) => feature(polygons(list), { name })),
    park: raw.park.map(([name, list]) => feature(polygons(list), { name })),
    streams: raw.streams.map(([kind, name, line]) => feature({ type: 'LineString', coordinates: path(line) }, { kind, name })),
    roads: raw.roads.map(([kind, line]) => feature({ type: 'LineString', coordinates: path(line) }, { kind })),
    buildings: raw.buildings.map(flat => feature({ type: 'Polygon', coordinates: [ring(flat)] })),
    places: raw.places
      .filter(([name]) => /^[\p{Script=Latin}\s().-]+$/u.test(name))
      .map(([name, x, y], index) => feature({ type: 'Point', coordinates: [x, y] }, { name, rank: index })),
  };
  return Object.fromEntries(Object.entries(data).map(([key, features]) => [key, { type: 'geojson', data: collection(features) }]));
}

export function createMap(container, options) {
  const map = new maplibre.Map({
    container,
    attributionControl: false,
    fadeDuration: 180,
    pitchWithRotate: true,
    maxPitch: 78,
    canvasContextAttributes: { antialias: true },
    ...options,
  });
  map.touchZoomRotate.enable();
  return map;
}

/** Fixes a piece of the page to a place on the map. It has no size of its own, so its content decides where it stands. */
export const mark = (map, element, at) =>
  new maplibre.Marker({ element, anchor: 'center', opacityWhenCovered: '1', subpixelPositioning: true }).setLngLat(at).addTo(map);
