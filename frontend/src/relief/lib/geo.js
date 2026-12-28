// Display helpers. Measurements come from the API and are never recalculated here.

export function kindOf(type = '') {
  const label = String(type).toLowerCase();
  if (label.includes('polygon')) return 'polygon';
  if (label.includes('line')) return 'line';
  if (label.includes('point')) return 'point';
  return 'unsupported';
}

export function nameOf(item) {
  const from = item?.properties || {};
  return String(from.name || from.Name || from.NAME || from.name_en || `Feature ${Number.isInteger(item?.index) ? item.index + 1 : (item?.id ?? '')}`);
}

export const num = (value, digits = 3) => Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits });
export const fixed = (value, digits = 3) => Number(value).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** A size in the unit people read most easily. */
export function compact(value, unit) {
  if (unit === 'm2') return value >= 1e6 ? `${num(value / 1e6, 2)} km²` : value >= 1e4 ? `${num(value / 1e4, 2)} ha` : `${num(value, 1)} m²`;
  return value >= 1000 ? `${num(value / 1000, 2)} km` : `${num(value, 1)} m`;
}

export function dms(value, positive, negative) {
  const total = Math.round(Math.abs(value) * 36000) / 10,
    d = Math.floor(total / 3600),
    m = Math.floor((total % 3600) / 60),
    s = total - d * 3600 - m * 60;
  return `${d}°${String(m).padStart(2, '0')}'${s.toFixed(1).padStart(4, '0')}"${value >= 0 ? positive : negative}`;
}

function boundsOf(geometry) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const walk = c => {
    if (typeof c[0] === 'number') {
      box[0] = Math.min(box[0], c[0]);
      box[1] = Math.min(box[1], c[1]);
      box[2] = Math.max(box[2], c[0]);
      box[3] = Math.max(box[3], c[1]);
    } else c.forEach(walk);
  };
  const visit = shape => {
    if (shape?.geometries) shape.geometries.forEach(visit);
    else if (shape?.coordinates) walk(shape.coordinates);
  };
  visit(geometry);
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
  const [w, s, e, n] = boundsOf(item.geometry);
  if (!Number.isFinite(w)) return null;
  // The middle of a shape that spans the 180° line is on that line, not on the far side of the earth.
  if (e - w > 180) {
    let west = Infinity,
      east = -Infinity;
    const walk = c => {
      if (typeof c[0] === 'number') {
        const x = c[0] < 0 ? c[0] + 360 : c[0];
        west = Math.min(west, x);
        east = Math.max(east, x);
      } else c.forEach(walk);
    };
    if (item.geometry.coordinates) walk(item.geometry.coordinates);
    if (east - west < e - w) {
      const middle = (west + east) / 2;
      return [middle > 180 ? middle - 360 : middle, (s + n) / 2];
    }
  }
  return [(w + e) / 2, (s + n) / 2];
}
