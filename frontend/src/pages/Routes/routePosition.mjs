// Finds where along a route each returned section lies, so sections can be drawn in order on a straight line.
// For drawing only. Every length that is shown comes from the server.

const METRES = 111320;
/** The route as straight segments in local metres, with the distance at which each one starts. */
function track(geometry) {
  const lines = geometry?.type === 'LineString' ? [geometry.coordinates] : geometry?.type === 'MultiLineString' ? geometry.coordinates : [],
    first = lines[0]?.[0];
  if (!first) return null;
  const squeeze = Math.cos((first[1] * Math.PI) / 180),
    flat = p => [(p[0] - first[0]) * METRES * squeeze, (p[1] - first[1]) * METRES],
    parts = [];
  let length = 0;
  lines.forEach(line => {
    const points = line.map(flat),
      from = length,
      marks = [length];
    for (let i = 1; i < points.length; i += 1) {
      length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      marks.push(length);
    }
    parts.push({ points, marks, from, to: length });
  });
  return { parts, length, flat };
}
function pointAt(part, distance) {
  const { points, marks } = part,
    at = Math.min(part.to, Math.max(part.from, distance));
  let low = 1,
    high = marks.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (marks[middle] < at) low = middle + 1;
    else high = middle;
  }
  const a = points[low - 1],
    b = points[low],
    t = marks[low] > marks[low - 1] ? (at - marks[low - 1]) / (marks[low] - marks[low - 1]) : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Start and end of one section as distances along the route. A route can pass one spot twice, so the end has to fit as well. */
function locate(route, line) {
  const points = line.map(route.flat),
    first = points[0],
    last = points.at(-1);
  let length = 0;
  for (let i = 1; i < points.length; i += 1) length += apart(points[i], points[i - 1]);
  const near = [];
  let closest = Infinity;
  route.parts.forEach(part => {
    for (let i = 1; i < part.points.length; i += 1) {
      const a = part.points[i - 1],
        b = part.points[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        size = dx * dx + dy * dy,
        t = size ? Math.min(1, Math.max(0, ((first[0] - a[0]) * dx + (first[1] - a[1]) * dy) / size)) : 0,
        away = Math.hypot(first[0] - a[0] - dx * t, first[1] - a[1] - dy * t);
      near.push([away, part, part.marks[i - 1] + (part.marks[i] - part.marks[i - 1]) * t]);
      closest = Math.min(closest, away);
    }
  });
  const slack = closest + Math.max(1, length * 0.01);
  let best = null;
  near.forEach(([away, part, at]) => {
    if (away > slack) return;
    [1, -1].forEach(way => {
      const end = at + way * length,
        beyond = Math.max(0, end - part.to, part.from - end),
        miss = away + beyond + apart(pointAt(part, end), last);
      if (!best || miss < best.miss) best = { miss, from: Math.max(part.from, Math.min(at, end)), to: Math.min(part.to, Math.max(at, end)) };
    });
  });
  return best;
}

/**
 * Sections of one route as shares of its length: [{ index, from, to }] with values from 0 to 1.
 * `sections` is [{ geometry, length }] and `total` the server's length of the route. Returns null when the drawn
 * share of any section differs from the server's by more than 2% of the route, so a wrong picture is never shown.
 */
export function sectionsAlong(geometry, sections, total) {
  const route = track(geometry);
  if (!route || !(route.length > 0) || !(total > 0)) return null;
  const found = [];
  for (let index = 0; index < sections.length; index += 1) {
    const { geometry: shape, length } = sections[index],
      lines = shape?.type === 'LineString' ? [shape.coordinates] : shape?.type === 'MultiLineString' ? shape.coordinates : [],
      pieces = lines.filter(line => line.length > 1).map(line => locate(route, line));
    if (!pieces.length || pieces.some(piece => !piece)) return null;
    const drawn = pieces.reduce((sum, piece) => sum + piece.to - piece.from, 0) / route.length;
    if (Math.abs(drawn - length / total) > 0.02) return null;
    pieces.sort((a, b) => a.from - b.from).forEach(piece => found.push({ index, from: piece.from / route.length, to: piece.to / route.length }));
  }
  return found;
}

/** Puts sections that lie on each other into separate rows. Pieces that only touch share a row. */
export function rowsOf(pieces) {
  const ends = [];
  return [...pieces]
    .sort((a, b) => a.from - b.from || b.to - a.to)
    .map(piece => {
      let row = ends.findIndex(end => piece.from >= end - 1e-6);
      if (row < 0) row = ends.length;
      ends[row] = piece.to;
      return { ...piece, row };
    });
}
