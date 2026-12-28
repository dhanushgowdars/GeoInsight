import { memo, useMemo } from 'react';
import { extentOf } from '../../relief/map/base';
import { LOOKS } from './relations';

const rings = shape =>
  shape.type === 'Polygon' ? shape.coordinates : shape.type === 'MultiPolygon' ? shape.coordinates.flat() : (shape.geometries || []).flatMap(rings);

/**
 * Both parcels and the ground they share, drawn from their real outlines.
 * When the shared ground would be too small to see, the picture moves closer to it and says how much.
 */
export const PairPicture = memo(function PairPicture({ item, width, height }) {
  const drawn = useMemo(() => {
    if (!item.shape) return null;
    const whole = extentOf([...(item.pair || []), item]),
      part = extentOf([item]),
      squeeze = Math.max(Math.cos(((whole[1] + whole[3]) / 360) * Math.PI), 0.05),
      span = box => Math.max((box[2] - box[0]) * squeeze, ((box[3] - box[1]) * width) / height),
      full = span(whole),
      size = Math.min(full, Math.max(span(part) * 5, 1e-7)),
      close = full / size > 1.6,
      middle = close ? part : whole,
      scale = (width - 14) / size,
      cx = (middle[0] + middle[2]) / 2,
      cy = (middle[1] + middle[3]) / 2;
    const path = shape =>
      rings(shape)
        .map(ring => {
          let px = 1e9,
            py = 1e9,
            out = '';
          ring.forEach((p, i) => {
            const x = Math.min(9999, Math.max(-9999, (p[0] - cx) * squeeze * scale + width / 2)),
              y = Math.min(9999, Math.max(-9999, (cy - p[1]) * scale + height / 2));
            if (i && i < ring.length - 1 && Math.abs(x - px) + Math.abs(y - py) < 0.7) return;
            out += `${out ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
            px = x;
            py = y;
          });
          return `${out}Z`;
        })
        .join('');
    return { pair: (item.pair || []).map(parcel => path(parcel.shape)), shared: path(item.shape), close };
  }, [item, width, height]);
  if (!drawn) return <span className="pair-none">No outline returned</span>;
  return (
    <svg className="pair-picture" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {drawn.pair.map((path, i) => (
        <path key={i} d={path} fillRule="evenodd" style={{ '--c': LOOKS[i ? 'second' : 'first'].colour }} />
      ))}
      <path className="shared" d={drawn.shared} fillRule="evenodd" style={{ '--c': LOOKS.overlap.colour }} />
      <path className="shared-mark" d={drawn.shared} fillRule="evenodd" mask="url(#m-cross)" style={{ '--c': LOOKS.overlap.colour }} />
      {drawn.close && (
        <text x={width - 7} y={height - 8} textAnchor="end">
          Close-up
        </text>
      )}
    </svg>
  );
});
