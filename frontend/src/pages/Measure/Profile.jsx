import { useMemo, useRef } from 'react';
import { fixed } from '../../relief/lib/geo';
import { nice } from '../../relief/lib/scale';
import { share } from '../../relief/lib/units';
import { useSize } from '../../relief/lib/useSize';

/** Difference against longitude. One dot is one measured feature, joined to the zero line. */
export function Profile({ work, profile, colourOf, step }) {
  const { rows, selected, hoveredIndex, hover, select } = work,
    [holder, width] = useSize(),
    svg = useRef(null),
    height = 128,
    left = 66,
    right = 18,
    top = 10,
    floor = height - 24;
  const plot = useMemo(() => {
    const list = rows.filter(item => item.percent != null && item.centre),
      xs = list.map(item => item.centre[0]),
      ys = list.map(item => item.percent);
    let w = Math.min(...xs),
      e = Math.max(...xs),
      low = Math.min(0, ...ys),
      high = Math.max(0, ...ys);
    if (!list.length) {
      w = 0;
      e = 1;
    }
    if (e - w < 1e-6) {
      w -= 0.001;
      e += 0.001;
    }
    if (high === low) high = 1e-6;
    const room = (high - low) * 0.08;
    if (low < 0) low -= room;
    if (high > 0) high += room;
    const x = v => left + ((v - w) / (e - w)) * (width - left - right),
      y = v => top + ((high - v) / (high - low)) * (floor - top);
    return {
      dots: list.map(item => ({ item, x: x(item.centre[0]), y: y(item.percent) })),
      x,
      y,
      zero: y(0),
      across: nice(w, e, width < 500 ? 2 : 5),
      up: nice(low, high, 3),
    };
  }, [rows, width, floor]);
  const groups = new Map();
  plot.dots.forEach(dot => {
    const colour = colourOf(dot.item);
    if (!groups.has(colour)) groups.set(colour, []);
    groups.get(colour).push(dot);
  });
  const near = event => {
    const box = svg.current.getBoundingClientRect(),
      px = event.clientX - box.left,
      py = event.clientY - box.top;
    return plot.dots.reduce(
      (best, dot) => {
        const away = (dot.x - px) ** 2 + ((dot.y - py) * 0.35) ** 2;
        return away < best.away ? { dot, away } : best;
      },
      { away: Infinity },
    ).dot?.item;
  };
  const active = plot.dots.find(dot => dot.item === selected),
    over = plot.dots.find(dot => dot.item.index === hoveredIndex),
    shown = over || active;
  return (
    <div className="profile">
      <div className="profile-note">
        <h2>Does the gap change across the survey?</h2>
        <p>
          Each mark is a measured feature: round for areas, square for lines. The further from 0%, the more its planar result differs from its geodesic one.{' '}
          {profile.zone
            ? `A slope is normal: the scale of ${profile.zone} changes from its middle to its edges.`
            : 'These features do not share one map grid, so compare them with care.'}
        </p>
      </div>
      <div className="profile-plot" ref={holder}>
        <svg
          ref={svg}
          width={width}
          height={height}
          role="slider"
          tabIndex={0}
          aria-label="Difference between planar and geodesic, by longitude"
          aria-valuemin={1}
          aria-valuemax={Math.max(plot.dots.length, 1)}
          aria-valuenow={active ? plot.dots.indexOf(active) + 1 : 1}
          aria-valuetext={active ? `${active.item.name}, ${share(active.item.percent)}` : 'Nothing selected'}
          onKeyDown={event => {
            const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!by) return;
            event.preventDefault();
            const order = [...plot.dots].sort((a, b) => a.x - b.x),
              at = order.indexOf(active);
            if (order.length) select(order[at < 0 ? 0 : (at + by + order.length) % order.length].item.index);
            else step(by);
          }}
          onPointerMove={event => event.pointerType === 'mouse' && hover(near(event)?.index ?? null)}
          onPointerLeave={() => hover(null)}
          onClick={event => {
            const item = near(event);
            if (item) select(item.index);
          }}
        >
          {plot.up.out.map(v => (
            <g key={v}>
              <line className={Math.abs(v) < 1e-12 ? 'axis' : 'gridline'} x1={left} x2={width - right} y1={plot.y(v)} y2={plot.y(v)} />
              <text x={left - 8} y={plot.y(v) + 4} textAnchor="end">
                {Math.abs(v) < 1e-12 ? '0%' : `${v < 0 ? '−' : '+'}${fixed(Math.abs(v), Math.min(plot.up.digits, 6))}%`}
              </text>
            </g>
          ))}
          {plot.across.out.map(v => (
            <g key={v}>
              <line className="tick" x1={plot.x(v)} x2={plot.x(v)} y1={floor} y2={floor + 4} />
              <text x={plot.x(v)} y={height - 5} textAnchor="middle">
                {fixed(Math.abs(v), Math.min(plot.across.digits, 6))}° {v < 0 ? 'W' : 'E'}
              </text>
            </g>
          ))}
          {[...groups].map(([colour, dots]) => (
            <g key={colour} style={{ stroke: colour }}>
              <path className="stems" d={dots.map(dot => `M${dot.x.toFixed(1)} ${plot.zero.toFixed(1)}V${dot.y.toFixed(1)}`).join('')} />
              {['polygon', 'line'].map(kind => (
                <path
                  key={kind}
                  className="dots"
                  data-kind={kind}
                  d={dots
                    .filter(dot => (dot.item.kind === 'line') === (kind === 'line'))
                    .map(dot => `M${dot.x.toFixed(1)} ${dot.y.toFixed(1)}h0`)
                    .join('')}
                />
              ))}
            </g>
          ))}
          {[active, over].filter(Boolean).map((dot, i) => (
            <g key={i} className="picked">
              <line x1={dot.x} x2={dot.x} y1={plot.zero} y2={dot.y} />
              <circle cx={dot.x} cy={dot.y} r="5" />
            </g>
          ))}
        </svg>
        <p className="profile-now" aria-hidden="true">
          {shown ? (
            <>
              <b>{shown.item.name}</b> {share(shown.item.percent)}
            </>
          ) : (
            'Planar minus geodesic, as a share of the geodesic value, by longitude of the centre'
          )}
        </p>
      </div>
    </div>
  );
}
