// Display helpers only. Measurements always come from the API and are never recalculated here.

const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F), EP2 = E2 / (1 - E2), K0 = 0.9996;
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

const arc = p => A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * p
  - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * p)
  + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * p)
  - (35 * E2 ** 3 / 3072) * Math.sin(6 * p));

export function utmZone(crs) {
  const match = /^EPSG:32([67])(\d\d)$/.exec(crs || '');
  if (!match) return null;
  return { zone: Number(match[2]), south: match[1] === '7', lon0: Number(match[2]) * 6 - 183, label: `${Number(match[2])}${match[1] === '7' ? 'S' : 'N'}` };
}

export function toUtm(lon, lat, { lon0, south }) {
  const p = rad(lat), n = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2), t = Math.tan(p) ** 2, c = EP2 * Math.cos(p) ** 2;
  const a = rad(lon - lon0) * Math.cos(p);
  const e = K0 * n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * EP2) * a ** 5 / 120) + 500000;
  const m = K0 * (arc(p) + n * Math.tan(p) * (a * a / 2 + (5 - t + 9 * c + 4 * c * c) * a ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * EP2) * a ** 6 / 720));
  return [e, m + (south ? 1e7 : 0)];
}

export function fromUtm(e, nIn, { lon0, south }) {
  const m = (nIn - (south ? 1e7 : 0)) / K0, mu = m / (A * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const c = EP2 * Math.cos(p) ** 2, t = Math.tan(p) ** 2, n = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2), r = A * (1 - E2) / (1 - E2 * Math.sin(p) ** 2) ** 1.5;
  const d = (e - 500000) / (n * K0);
  const lat = p - (n * Math.tan(p) / r) * (d * d / 2 - (5 + 3 * t + 10 * c - 4 * c * c - 9 * EP2) * d ** 4 / 24);
  const lon = (d - (1 + 2 * t + c) * d ** 3 / 6 + (5 - 2 * c + 28 * t - 3 * c * c + 8 * EP2 + 24 * t * t) * d ** 5 / 120) / Math.cos(p);
  return [lon0 + deg(lon), deg(lat)];
}

/** Published UTM point scale at a longitude, for the reference curve in Concept B. */
export function utmScale(lon, lat, { lon0 }) {
  const p = rad(lat), c = EP2 * Math.cos(p) ** 2, t = Math.tan(p) ** 2, a = rad(lon - lon0) * Math.cos(p);
  return K0 * (1 + (1 + c) * a * a / 2 + (5 - 4 * t + 42 * c + 13 * c * c - 28 * EP2) * a ** 4 / 24);
}

export function kindOf(type = '') {
  const label = String(type).toLowerCase();
  if (label.includes('polygon')) return 'polygon';
  if (label.includes('line')) return 'line';
  if (label.includes('point')) return 'point';
  return 'unsupported';
}

export const nameOf = item => String(item?.properties?.name || item?.properties?.Name || item?.properties?.NAME || `Feature ${Number.isInteger(item?.index) ? item.index + 1 : item?.id ?? ''}`);

// Same digit grouping as the current application.
export const num = (value, digits = 3) => Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits });
export const fixed = (value, digits = 3) => Number(value).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const signed = (value, digits = 3) => `${value > 0 ? '+' : value < 0 ? '\u2212' : ''}${fixed(Math.abs(value), digits)}`;
export const unitOf = unit => unit === 'm2' ? 'm²' : unit || '';

export function compact(value, unit) {
  if (unit === 'm2') return value >= 1e6 ? `${num(value / 1e6, 2)} km²` : value >= 1e4 ? `${num(value / 1e4, 2)} ha` : `${num(value, 1)} m²`;
  return value >= 1000 ? `${num(value / 1000, 2)} km` : `${num(value, 1)} m`;
}

export function dms(value, positive, negative) {
  const total = Math.round(Math.abs(value) * 36000) / 10, d = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total - d * 3600 - m * 60;
  return `${d}°${String(m).padStart(2, '0')}'${s.toFixed(1).padStart(4, '0')}"${value >= 0 ? positive : negative}`;
}

export function boundsOf(geometry, box = [Infinity, Infinity, -Infinity, -Infinity]) {
  const walk = c => {
    if (typeof c[0] === 'number') { box[0] = Math.min(box[0], c[0]); box[1] = Math.min(box[1], c[1]); box[2] = Math.max(box[2], c[0]); box[3] = Math.max(box[3], c[1]); } else c.forEach(walk);
  };
  if (geometry?.coordinates) walk(geometry.coordinates);
  return box;
}

/**
 * Geometry to draw. A failed feature comes back without geometry, but its message can name
 * the faulty position, e.g. "Self-intersection[76.5335 12.023]". That position gets a marker.
 */
export function shapeOf(item) {
  if (!item || item.geometry) return item?.geometry ?? null;
  const at = item.crs === 'EPSG:4326' && /\[(-?[\d.]+) (-?[\d.]+)\]/.exec(item.error || '');
  return at && Math.abs(at[1]) <= 180 && Math.abs(at[2]) <= 90 ? { type: 'Point', coordinates: [Number(at[1]), Number(at[2])] } : null;
}

export function centreOf(item) {
  const c = item?.evidence?.centroid_wgs84;
  if (Array.isArray(c)) return c;
  if (!item?.geometry) return null;
  const b = boundsOf(item.geometry);
  return Number.isFinite(b[0]) ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : null;
}

/** Outline scaled into a box. Returns SVG path data and pixels per metre. */
export function thumbnail(geometry, width, height, pad = 6) {
  if (!geometry) return null;
  const b = boundsOf(geometry), mid = (b[1] + b[3]) / 2, kx = Math.cos(rad(mid));
  const w = Math.max((b[2] - b[0]) * kx, 1e-9), h = Math.max(b[3] - b[1], 1e-9), s = Math.min((width - pad * 2) / w, (height - pad * 2) / h);
  const ox = (width - w * s) / 2, oy = (height - h * s) / 2;
  const pt = c => `${(ox + (c[0] - b[0]) * kx * s).toFixed(1)} ${(oy + (b[3] - c[1]) * s).toFixed(1)}`;
  const line = (c, close) => `M${c.map(pt).join('L')}${close ? 'Z' : ''}`;
  const g = geometry.coordinates;
  const d = { Polygon: () => g.map(r => line(r, true)), MultiPolygon: () => g.flat().map(r => line(r, true)), LineString: () => [line(g)], MultiLineString: () => g.map(r => line(r)) }[geometry.type]?.().join('') || '';
  return { d, pxPerMetre: s / 111195 };
}
