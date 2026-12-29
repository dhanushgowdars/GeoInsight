// What lies under the survey. Saved imagery exists for a few areas only; every other place uses live
// terrain, a street map, or no ground at all, so an uploaded file never depends on saved data.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AREAS, HOME, areaFor } from './areas';

export const HEIGHT_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const STREET_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const BASES = [
  { key: 'satellite', label: 'Satellite', detail: 'Prepared for the sample areas' },
  { key: 'relief', label: 'Terrain', detail: 'Shaded heights, anywhere' },
  { key: 'streets', label: 'Streets', detail: 'OpenStreetMap, 2D' },
  { key: 'plain', label: 'Shapes only', detail: 'No map service needed' },
];

/** West, south, east, north of the drawn shapes. A survey across the 180° line continues past 180. */
export function extentOf(items) {
  const walk = shift => {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const visit = c => {
      if (typeof c[0] === 'number') {
        const x = shift && c[0] < 0 ? c[0] + 360 : c[0];
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], c[1]);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], c[1]);
      } else c.forEach(visit);
    };
    const shape = geometry => {
      if (geometry?.geometries) geometry.geometries.forEach(shape);
      else if (geometry?.coordinates) visit(geometry.coordinates);
    };
    items.forEach(item => shape(item.shape));
    return box;
  };
  let box = walk(false);
  if (box[2] - box[0] > 180) {
    const wrapped = walk(true);
    if (wrapped[2] - wrapped[0] < box[2] - box[0]) box = wrapped;
  }
  return Number.isFinite(box[0]) ? box : null;
}
export const wraps = box => Boolean(box) && box[2] > 180;
/** Draws a survey that crosses the 180° line in one piece. Only the drawing moves, not the data. */
export function unwrap(geometry, on) {
  if (!on || !geometry) return geometry;
  if (geometry.geometries) return { ...geometry, geometries: geometry.geometries.map(part => unwrap(part, on)) };
  const shift = c => (typeof c[0] === 'number' ? [c[0] < 0 ? c[0] + 360 : c[0], c[1]] : c.map(shift));
  return { ...geometry, coordinates: shift(geometry.coordinates) };
}

const tileAt = (box, limit) => {
  const span = Math.max(box[2] - box[0], (box[3] - box[1]) * 1.4, 0.004),
    z = Math.max(0, Math.min(limit, Math.floor(Math.log2(360 / span)))),
    n = 2 ** z;
  const lat = (Math.max(-85, Math.min(85, (box[1] + box[3]) / 2)) * Math.PI) / 180,
    x = (((box[0] + box[2]) / 2 + 180) / 360) * n;
  return { z, x: Math.floor(((x % n) + n) % n), y: Math.floor(((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * n) };
};
const fill = (template, tile) => template.replace(/\{(\w)\}/g, (_, key) => tile[key]);

/** Asks for one tile, so a blocked or missing service is found before the map depends on it. */
async function probe(base, box, signal) {
  const url = fill(base === 'relief' ? HEIGHT_TILES : STREET_TILES, tileAt(box, 13)),
    { host } = new URL(url);
  // A page's own security rules refuse a request before it leaves the browser. That is not a network fault, so it is reported apart.
  let refused = false;
  const note = event => {
    if (event.blockedURI.includes(host)) refused = true;
  };
  document.addEventListener('securitypolicyviolation', note);
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  } catch (error) {
    await new Promise(done => {
      setTimeout(done, 30);
    });
    throw refused ? new Error('policy') : error;
  } finally {
    document.removeEventListener('securitypolicyviolation', note);
  }
  if (!response.ok) throw new Error(String(response.status));
  if (base !== 'relief') return null;
  const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
    canvas = new OffscreenCanvas(64, 64),
    context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(bitmap, 0, 0, 64, 64);
  const { data } = context.getImageData(0, 0, 64, 64),
    heights = [];
  for (let i = 0; i < data.length; i += 4) heights.push(data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768);
  heights.sort((a, b) => a - b);
  return [heights[80], heights[4000]];
}

/** Chooses the ground. `wanted` is the visitor's own choice, or null for the best one available. */
export function useBase(items, wanted, start) {
  const extent = useMemo(() => extentOf(items), [items]),
    site = start ? HOME.area : areaFor(extent),
    asked = wanted === 'satellite' && !site ? null : wanted;
  const target = start ? 'satellite' : asked || (site ? 'satellite' : extent ? 'relief' : 'plain'),
    needs = target === 'streets' || (target === 'relief' && !site),
    [found, setFound] = useState({}),
    [attempt, setAttempt] = useState(0),
    key = needs ? `${target}:${extent}:${attempt}` : target;
  const retry = useCallback(() => setAttempt(now => now + 1), []);
  useEffect(() => {
    if (!needs || !extent) return undefined;
    const stop = new AbortController();
    probe(target, extent, stop.signal).then(
      range => setFound({ key, range, ok: true }),
      error => {
        if (!stop.signal.aborted) setFound({ key, ok: false, why: error.message === 'policy' ? 'policy' : 'network' });
      },
    );
    return () => stop.abort();
  }, [needs, target, extent, key]);
  return useMemo(() => {
    const known = !needs || found.key === key,
      lost = needs && known && !found.ok;
    const drawn = lost && target === 'streets' && Boolean(site),
      base = lost && !drawn ? 'plain' : target;
    return {
      base,
      site,
      extent,
      checking: !known,
      drawn,
      lost: lost ? target : null,
      why: lost ? found.why : null,
      range: site && target === 'relief' ? AREAS[site].range : found.range,
      key: known ? `${base}${drawn ? '-drawn' : ''}:${site || extent}` : 'checking',
      options: BASES.filter(item => item.key !== 'satellite' || site),
      retry,
    };
  }, [needs, found, key, target, site, extent, retry]);
}

/** Degree lines around the survey, so shapes on an empty ground still have a sense of place. */
export function graticule(extent) {
  const [w, s, e, n] = extent || [-180, -80, 180, 80],
    span = Math.max(e - w, n - s, 0.0004),
    step = [30, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0005, 0.0002, 0.0001].find(size => span / size >= 3) || 0.0001;
  const digits = Math.max(0, Math.ceil(-Math.log10(step))),
    reach = 24,
    x0 = Math.floor((w + e) / 2 / step),
    y0 = Math.floor((s + n) / 2 / step),
    features = [];
  const lat = value => Math.max(-85, Math.min(85, value));
  for (let i = -reach; i <= reach; i += 1) {
    const x = (x0 + i) * step,
      y = (y0 + i) * step,
      wrapped = ((x + 540) % 360) - 180;
    const across = [(x0 - reach) * step, (x0 + reach) * step],
      up = [lat((y0 - reach) * step), lat((y0 + reach) * step)];
    if (Math.abs(across[0]) <= 540)
      features.push({
        type: 'Feature',
        properties: { label: `${Math.abs(wrapped).toFixed(digits)}° ${wrapped < 0 ? 'W' : 'E'}` },
        geometry: { type: 'LineString', coordinates: Array.from({ length: 25 }, (_, k) => [x, up[0] + ((up[1] - up[0]) * k) / 24]) },
      });
    if (Math.abs(y) <= 85)
      features.push({
        type: 'Feature',
        properties: { label: `${Math.abs(y).toFixed(digits)}° ${y < 0 ? 'S' : 'N'}` },
        geometry: { type: 'LineString', coordinates: Array.from({ length: 25 }, (_, k) => [across[0] + ((across[1] - across[0]) * k) / 24, y]) },
      });
  }
  return { type: 'FeatureCollection', features };
}
