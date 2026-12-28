import { compact } from '../../relief/lib/geo';
import { useSize } from '../../relief/lib/useSize';
import { LOOKS } from './crossings';

const ROW = 19;
/**
 * One route drawn as a straight line to scale, from its start in the file to its end. Thick parts lie inside a zone.
 * `picked` is the crossing that is open. If the order cannot be shown reliably, only the inside and outside shares are drawn and the lane says so.
 */
export function Lane({ lane, longest, hovered, picked, onSelect, onHover }) {
  const [ref, width] = useSize(),
    long = Math.max((lane.length_m / longest) * (width - 2), 6),
    rows = lane.pieces ? Math.max(1, ...lane.pieces.map(piece => piece.row + 1)) : 1,
    tall = rows * ROW + 7,
    base = tall - 4,
    share = lane.inside_any_zone_m / lane.length_m;
  return (
    <div ref={ref} className="lane">
      <svg
        width={width}
        height={tall}
        role="img"
        aria-label={`${lane.name}: ${compact(lane.inside_any_zone_m, 'm')} of ${compact(lane.length_m, 'm')} inside a zone`}
      >
        <path d={`M1 ${base}h${long}`} stroke={LOOKS.route.colour} strokeWidth="2.5" />
        <path d={`M1 ${base - 4}v8M${long + 1} ${base - 4}v8`} stroke={LOOKS.route.colour} strokeWidth="1.5" />
        {lane.pieces
          ? lane.pieces.map((piece, i) => {
              const x = 1 + piece.from * long,
                w = Math.max((piece.to - piece.from) * long, 3),
                y = base - 7 - piece.row * ROW,
                on = hovered === piece.section.index || picked === piece.section.index;
              return (
                <g
                  key={i}
                  className="piece"
                  data-over={on || undefined}
                  data-picked={picked === piece.section.index || undefined}
                  onClick={event => {
                    event.stopPropagation();
                    onSelect(piece.section.index);
                  }}
                  onPointerEnter={event => event.pointerType === 'mouse' && onHover(piece.section.index)}
                  onPointerLeave={() => onHover(null)}
                >
                  <title>{`${piece.section.zoneName}, ${compact(piece.section.planar, 'm')}`}</title>
                  <rect
                    x={x}
                    y={y - 9}
                    width={w}
                    height={16}
                    rx={Math.min(2, w / 2)}
                    fill={LOOKS.inside.colour}
                    stroke={on ? '#fff' : 'none'}
                    strokeWidth={picked === piece.section.index ? 2.5 : 1.5}
                  />
                  {w > piece.section.zoneName.length * 6.6 + 12 && (
                    <text x={x + 6} y={y + 3.5}>
                      {piece.section.zoneName}
                    </text>
                  )}
                </g>
              );
            })
          : share > 0 && <rect x={1} y={base - 16} width={Math.max(share * long, 3)} height={16} rx={2} fill={LOOKS.inside.colour} />}
      </svg>
      {!lane.pieces && <small>Shares only. The order along this route could not be drawn reliably.</small>}
    </div>
  );
}
