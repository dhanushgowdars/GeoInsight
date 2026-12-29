import { useMemo, useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { CaretDown } from '@phosphor-icons/react';
import { fixed, num } from '../../relief/lib/geo';
import { Copy } from '../../relief/ui/Copy';
import { nice } from '../../relief/lib/scale';
import { exact, share, symbol } from '../../relief/lib/units';
import { useSize } from '../../relief/lib/useSize';

const digits = value => (Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2);
/** The API's percentage, said for one square kilometre or one kilometre. */
function everyday(percent, unit) {
  const size = Math.abs(percent) / 100;
  if (unit === 'm2') {
    const value = size * 1e6;
    return value >= 0.01 ? `about ${num(value, digits(value))} m² in every square kilometre` : null;
  }
  const value = size * 1000;
  return value >= 1
    ? `about ${num(value, digits(value))} m in every kilometre`
    : value >= 0.001
      ? `about ${num(value * 100, digits(value * 100))} cm in every kilometre`
      : null;
}

/** Where this feature's difference sits among features of the same kind. One dot is one feature. */
function Range({ item, alike, colour, onSelect }) {
  const [holder, width] = useSize(),
    [near, setNear] = useState(null),
    what = item.unit === 'm2' ? 'areas' : 'lines',
    edge = 14,
    floor = 86,
    height = 108;
  const plot = useMemo(() => {
    const values = alike.map(peer => peer.percent);
    let low = Math.min(0, ...values),
      high = Math.max(0, ...values);
    if (high === low) high = low + 1e-6;
    const x = value => edge + ((value - low) / (high - low)) * (width - edge * 2),
      columns = new Map();
    const dots = [...alike]
      .sort((a, b) => (b === item) - (a === item) || a.index - b.index)
      .map(peer => {
        const at = Math.round(x(peer.percent) / 8),
          row = columns.get(at) || 0;
        columns.set(at, row + 1);
        return { peer, x: x(peer.percent), row };
      });
    const rise = Math.min(8, 50 / Math.max(...columns.values(), 1));
    dots.forEach(dot => {
      dot.y = floor - 6 - dot.row * rise;
    });
    const sorted = [...alike].sort((a, b) => a.percent - b.percent);
    return { dots, x, ticks: nice(low, high, width < 340 ? 2 : 3), least: sorted[0], most: sorted.at(-1) };
  }, [alike, item, width]);
  const own = plot.dots[0],
    smaller = alike.filter(peer => Math.abs(peer.percent) < Math.abs(item.percent)).length,
    others = alike.length - 1;
  const find = event => {
    const box = event.currentTarget.getBoundingClientRect(),
      px = event.clientX - box.left,
      py = event.clientY - box.top,
      found = plot.dots.reduce(
        (best, dot) => {
          const away = Math.hypot(dot.x - px, dot.y - py);
          return away < best.away ? { dot, away } : best;
        },
        { away: 18 },
      );
    return found.dot || null;
  };
  const rank =
    smaller === others
      ? `the largest difference of the ${num(alike.length)} measured ${what}`
      : smaller === 0
        ? `the smallest difference of the ${num(alike.length)} measured ${what}`
        : `a larger difference than ${num(smaller)} of the other ${num(others)} measured ${what}`;
  const shown = near && near.peer !== item ? near : null,
    tag = shown || own,
    side = tag.x < 90 ? 'start' : tag.x > width - 90 ? 'end' : 'middle';
  return (
    <section className="range">
      <h3>Compared with other {what} in this file</h3>
      <p>It has {rank}.</p>
      <div ref={holder}>
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Difference in percent for ${num(alike.length)} ${what}. This feature: ${share(item.percent)}. Lowest: ${share(plot.least.percent)}. Highest: ${share(plot.most.percent)}.`}
          onPointerMove={event => event.pointerType === 'mouse' && setNear(find(event))}
          onPointerLeave={() => setNear(null)}
          onClick={event => {
            const dot = find(event);
            if (dot && dot.peer !== item) onSelect(dot.peer.index);
          }}
          style={{ cursor: shown ? 'pointer' : undefined }}
        >
          <line className="axis" x1={edge} x2={width - edge} y1={floor} y2={floor} />
          {plot.ticks.out.map(v => {
            const zero = Math.abs(v) < 1e-12,
              at = plot.x(v);
            return (
              <g key={v}>
                <line className="axis" x1={at} x2={at} y1={zero ? floor - 8 : floor} y2={floor + 5} />
                <text x={at} y={height - 5} textAnchor={at < 36 ? 'start' : at > width - 36 ? 'end' : 'middle'}>
                  {zero ? '0%, equal' : `${v < 0 ? '−' : '+'}${fixed(Math.abs(v), Math.min(plot.ticks.digits, 6))}%`}
                </text>
              </g>
            );
          })}
          <path
            className="peers"
            d={plot.dots
              .slice(1)
              .map(dot => `M${dot.x.toFixed(1)} ${dot.y.toFixed(1)}h0`)
              .join('')}
          />
          <circle className="own" cx={own.x} cy={own.y} r="6.5" style={{ fill: colour }} />
          {shown && <circle className="near" cx={shown.x} cy={shown.y} r="5" />}
          <text className="tag" x={side === 'start' ? 2 : side === 'end' ? width - 2 : tag.x} y="13" textAnchor={side}>
            {shown
              ? `${shown.peer.name.slice(0, 34)}${shown.peer.name.length > 34 ? '…' : ''}, ${share(shown.peer.percent)}`
              : `This feature, ${share(item.percent)}`}
          </text>
          <line className="lead" x1={tag.x} x2={tag.x} y1="19" y2={Math.max(19, tag.y - 9)} />
        </svg>
      </div>
      <dl className="ends">
        {[
          ['Lowest', plot.least],
          ['Highest', plot.most],
        ].map(([name, peer]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{share(peer.percent)}</dd>
            <dd>
              {peer === item ? (
                'This feature'
              ) : (
                <button type="button" className="text" dir="auto" onClick={() => onSelect(peer.index)}>
                  {peer.name}
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Both results, what separates them, and how usual that is. Every number comes from the API. */
export function Compare({ item, peers, colour, onSelect }) {
  const unit = symbol(item.unit),
    what = item.unit === 'm2' ? 'area' : 'length',
    alike = useMemo(() => peers.filter(peer => peer.unit === item.unit), [peers, item.unit]),
    plain = item.percent != null && everyday(item.percent, item.unit);
  return (
    <section className="results">
      <dl className="result-rows">
        <div>
          <dt>Planar</dt>
          <dd>
            {exact(item.planar)} {unit}
            <Copy value={item.planar} label="Copy planar value" />
          </dd>
        </div>
        <div>
          <dt>Geodesic</dt>
          <dd>
            {item.geodesic != null ? (
              <>
                {exact(item.geodesic)} {unit}
                <Copy value={item.geodesic} label="Copy geodesic value" />
              </>
            ) : (
              'Not available'
            )}
          </dd>
        </div>
        {item.difference != null && (
          <div className="gap-row">
            <dt>Difference</dt>
            <dd>
              {exact(item.difference)} {unit}
              <Copy value={item.difference} label="Copy difference" />
            </dd>
          </div>
        )}
        {item.percent != null && (
          <div>
            <dt>Difference, %</dt>
            <dd title={`${exact(item.percent)}%`}>
              {share(item.percent)}
              <Copy value={item.percent} label="Copy exact percentage" />
            </dd>
          </div>
        )}
      </dl>
      {item.percent != null && (
        <p className="meaning">
          {item.difference === 0 ? (
            'Both methods give the same value.'
          ) : (
            <>
              The flat map grid makes this {what} {fixed(Math.abs(item.percent), Math.abs(item.percent) < 0.0001 ? 6 : 4)}%{' '}
              {item.percent < 0 ? 'smaller' : 'larger'} than it is on the curved earth{plain && `, ${plain}`}. This is normal for a map grid, not a surveying
              error.
            </>
          )}
        </p>
      )}
      {item.percent != null &&
        (alike.length > 2 ? (
          <Range item={item} alike={alike} colour={colour} onSelect={onSelect} />
        ) : (
          <p className="soft">This file has too few measured {what === 'area' ? 'areas' : 'lines'} to compare this one with.</p>
        ))}
      <Collapsible.Root className="terms">
        <Collapsible.Trigger className="text">
          What planar and geodesic mean
          <CaretDown weight="bold" />
        </Collapsible.Trigger>
        <Collapsible.Panel className="fold-panel">
          <div>
            <p>
              <b>Planar</b> is drawn flat on a map grid, then measured. It matches plans and most GIS tools that use the same grid.
            </p>
            <p>
              <b>Geodesic</b> is measured along the curved surface of the earth (WGS84), so no map grid stretches it.
            </p>
            <p>
              <b>Difference</b> is planar minus geodesic. The percentage is its share of the geodesic value.
            </p>
          </div>
        </Collapsible.Panel>
      </Collapsible.Root>
    </section>
  );
}
