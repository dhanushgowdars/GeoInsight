import { memo, useMemo } from 'react';
import { num } from '../../relief/lib/geo';
import { barFor } from '../../relief/lib/scale';
import { extentOf } from '../../relief/map/base';
import { LOOKS } from './relations';

const rings = shape =>
  shape.type === 'Polygon' ? shape.coordinates : shape.type === 'MultiPolygon' ? shape.coordinates.flat() : (shape.geometries || []).flatMap(rings);
const EDGE = 111195;

/** A view of real outlines: north is up, and both directions have the same scale. `size` is the ground width in degrees of latitude. */
function viewOf(box, squeeze, width, height, room, wanted) {
  const size = wanted || Math.max((box[2] - box[0]) * squeeze, ((box[3] - box[1]) * width) / height, 1e-7) * room,
    scale = width / size,
    cx = (box[0] + box[2]) / 2,
    cy = (box[1] + box[3]) / 2;
  const at = p => [(p[0] - cx) * squeeze * scale + width / 2, (cy - p[1]) * scale + height / 2];
  const path = shape =>
    rings(shape)
      .map(ring => {
        let px = 1e9,
          py = 1e9,
          out = '';
        ring.forEach((p, i) => {
          const [x, y] = at(p).map(value => Math.min(9999, Math.max(-9999, value)));
          if (i && i < ring.length - 1 && Math.abs(x - px) + Math.abs(y - py) < 0.5) return;
          out += `${out ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
          px = x;
          py = y;
        });
        return `${out}Z`;
      })
      .join('');
  return { size, scale, at, path };
}
const insideRings = (point, list) =>
  list.reduce((inside, ring) => {
    let now = inside;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1)
      if (
        ring[i][1] > point[1] !== ring[j][1] > point[1] &&
        point[0] < ((ring[j][0] - ring[i][0]) * (point[1] - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]
      )
        now = !now;
    return now;
  }, false);
const off = (p, a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};
/** A place for a parcel's letter: inside its own outline, outside the other one, and as far from every edge as a coarse grid finds. */
function spot(view, own, other, width, height, taken) {
  const mine = rings(own).map(ring => ring.map(view.at)),
    theirs = rings(other).map(ring => ring.map(view.at)),
    edges = [...mine, ...theirs].flatMap(ring => ring.slice(1).map((p, i) => [ring[i], p]));
  let best = null,
    far = 11;
  for (let x = 16; x <= width - 16; x += 8)
    for (let y = 16; y <= height - 16; y += 8) {
      const p = [x, y];
      if (!insideRings(p, mine) || insideRings(p, theirs) || (taken && x > taken[0] && y < taken[1])) continue;
      const clear = Math.min(
        // The picture's own edge matters less than the outlines do.
        ...[x, width - x, y, height - y].map(value => value * 1.6),
        ...edges.map(([a, b]) => off(p, a, b)),
      );
      if (clear > far) {
        far = clear;
        best = p;
      }
    }
  return best;
}

/** Where a narrow shape is widest, judged at the middle of each side, and roughly how wide it is there. In degrees of latitude. */
function widest(shape, squeeze) {
  let best = { across: 0, at: null };
  rings(shape).forEach(ring => {
    const points = ring.map(p => [p[0] * squeeze, p[1]]),
      sides = points.slice(1).map((p, i) => [points[i], p]);
    if (sides.length > 400) return;
    sides.forEach(([a, b], i) => {
      const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        reach = Math.min(...sides.filter((_, j) => j !== i).map(([c, d]) => off(middle, c, d)));
      if (Number.isFinite(reach) && reach > best.across) best = { across: reach, at: [middle[0] / squeeze, middle[1]] };
    });
  });
  return best;
}

/**
 * A plan of one overlap, drawn from the outlines in the file and the shared area the server returned.
 * When the shared area would be too thin to see, the plan moves closer and a small locator shows the whole of both parcels.
 * With `detail` it also carries letters, a scale and north.
 */
export const PairPicture = memo(function PairPicture({ item, width, height, detail = false }) {
  const drawn = useMemo(() => {
    if (!item.shape) return null;
    const whole = extentOf([...(item.pair || []), item]),
      part = extentOf([item]),
      squeeze = Math.max(Math.cos(((whole[1] + whole[3]) / 360) * Math.PI), 0.05),
      // The scale has its own strip at the bottom of a detailed plan.
      room = detail ? height - 30 : height,
      all = viewOf(whole, squeeze, width, room, 1.12),
      near = viewOf(part, squeeze, width, room, 2.6),
      neck = widest(item.shape, squeeze),
      thin = neck.across * all.scale < 5,
      tight = detail && thin && neck.at && viewOf([...neck.at, ...neck.at], squeeze, width, room, 1, Math.min(neck.across * 9, near.size)),
      close = Boolean(tight) || all.size / near.size > 2.2,
      view = tight || (close ? near : all),
      here = tight ? neck.at : [(part[0] + part[2]) / 2, (part[1] + part[3]) / 2],
      pair = item.pair || [];
    const small = [Math.round(width * 0.26), Math.round(height * 0.34)],
      locator = close && detail && pair.length ? viewOf(whole, squeeze, ...small, 1.2) : null,
      middle = locator?.at(here),
      corner = locator && [width - small[0] - 24, small[1] + 24];
    return {
      pair: pair.map(parcel => view.path(parcel.shape)),
      shared: view.path(item.shape),
      letters:
        detail && pair.length === 2
          ? [spot(view, pair[0].shape, pair[1].shape, width, room, corner), spot(view, pair[1].shape, pair[0].shape, width, room, corner)]
          : [],
      bar: detail ? barFor(EDGE / view.scale, 74) : null,
      locator: locator && {
        pair: pair.map(parcel => locator.path(parcel.shape)),
        at: middle,
        half: Math.max(((view.size / 2) * small[0]) / locator.size, 3.5),
        size: small,
      },
      close,
      thin: thin && !tight,
    };
  }, [item, width, height, detail]);
  if (!drawn) return <span className="pair-none">No outline returned</span>;
  const { pair, shared, letters, bar, locator, close, thin } = drawn;
  const plan = (
    <svg className="pair-picture" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {pair.map((path, i) => (
        <path key={i} className="pair-area" d={path} fillRule="evenodd" style={{ '--c': LOOKS[i ? 'second' : 'first'].colour }} />
      ))}
      <path className="shared" d={shared} fillRule="evenodd" style={{ '--c': LOOKS.overlap.colour }} />
      {pair.map((path, i) => (
        <path key={`edge-${i}`} className="pair-edge" d={path} style={{ '--c': LOOKS[i ? 'second' : 'first'].colour }} />
      ))}
      {thin && <path className="shared-line" d={shared} style={{ '--c': LOOKS.overlap.colour }} />}
      {letters.map(
        (at, i) =>
          at && (
            <g key={`letter-${i}`} className="pair-letter" transform={`translate(${at[0]} ${at[1]})`} style={{ '--c': LOOKS[i ? 'second' : 'first'].colour }}>
              <circle r="10.5" />
              <text textAnchor="middle" dy="4.5">
                {i ? 'B' : 'A'}
              </text>
            </g>
          ),
      )}
      {locator && (
        <g className="pair-locator" transform={`translate(${width - locator.size[0] - 8} 8)`}>
          <rect width={locator.size[0]} height={locator.size[1]} rx="5" />
          {locator.pair.map((path, i) => (
            <path key={i} d={path} style={{ '--c': LOOKS[i ? 'second' : 'first'].colour }} />
          ))}
          <rect className="here" x={locator.at[0] - locator.half} y={locator.at[1] - locator.half} width={locator.half * 2} height={locator.half * 2} />
        </g>
      )}
      {bar && (
        <g className="pair-bar" transform={`translate(12 ${height - 12})`}>
          <path d={`M0 -5V0H${bar.width.toFixed(1)}V-5`} />
          <text x={bar.width + 7} y="1">
            {bar.metres >= 1000 ? `${num(bar.metres / 1000)} km` : `${num(bar.metres)} m`}, north up
          </text>
        </g>
      )}
    </svg>
  );
  if (!detail) return plan;
  return (
    <figure className="pair-plan">
      {plan}
      {close && locator && <figcaption>Close-up. The small plan shows both parcels, with a box where this is.</figcaption>}
    </figure>
  );
});
