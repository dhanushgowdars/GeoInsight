import { useEffect } from 'react';
import { CaretDown, CaretUp, Warning } from '@phosphor-icons/react';
import { fixed } from '../../relief/lib/geo';
import { explain } from '../../relief/lib/explain';
import { Thumb } from '../../relief/ui/Thumb';
import { share, symbol } from '../../relief/lib/units';
import { useWindow } from '../../relief/lib/useWindow';

const COLUMNS = [
  ['name', 'Name'],
  ['category', 'Category'],
  ['size', 'Planar', true],
  ['geodesic', 'Geodesic', true],
  ['gap', 'Difference', true],
  ['percent', 'Difference, %', true],
  ['state', 'Status'],
];
const status = item =>
  item.state === 'bad' ? explain(item).short : item.state === 'warning' ? 'Warning' : item.status === 'NOT_APPLICABLE' ? 'Position only' : 'Measured';

/** Every feature with every result. Values are the API's own, in its own units, to three decimals. */
export function Table({ work, colourOf, colours, marks }) {
  const { rows, selected, hoveredIndex, hover, select, order, sortBy } = work,
    head = 34,
    tall = 40,
    { attach, first, last, show } = useWindow(rows.length, tall, false, head),
    at = rows.indexOf(selected);
  useEffect(() => {
    show(at, false);
  }, [at, show]);
  const seen = rows.slice(first, last);
  return (
    <div ref={attach} className="table" role="table" aria-label="All features" aria-rowcount={rows.length + 1} tabIndex={0}>
      <div className="table-head" role="row" aria-rowindex={1}>
        <span role="columnheader" aria-label="Shape" />
        {COLUMNS.map(([key, text, right]) => (
          <span
            key={key}
            role="columnheader"
            data-right={right || undefined}
            aria-sort={order.key === key ? (order.back !== Boolean(right) ? 'descending' : 'ascending') : 'none'}
          >
            <button type="button" onClick={() => sortBy(key)}>
              {text}
              {order.key === key && (order.back !== Boolean(right) ? <CaretDown weight="bold" /> : <CaretUp weight="bold" />)}
            </button>
          </span>
        ))}
      </div>
      <div className="table-run" style={{ height: rows.length * tall }}>
        {seen.map((item, i) => (
          <div
            key={item.index}
            role="row"
            aria-rowindex={first + i + 2}
            aria-selected={item === selected}
            className="table-row"
            data-over={hoveredIndex === item.index || undefined}
            data-state={item.state}
            style={{ top: (first + i) * tall, '--c': item.state === 'bad' ? '#ff9a85' : colourOf(item) }}
            onClick={() => select(item.index)}
            onPointerEnter={event => event.pointerType === 'mouse' && hover(item.index)}
            onPointerLeave={() => hover(null)}
          >
            <span role="cell">
              <Thumb item={item} mark={marks[item.layer]} width={34} height={34} pad={3} />
            </span>
            <span role="cell">
              <button type="button" dir="auto" title={item.name}>
                {item.name}
              </button>
            </span>
            <span role="cell" className="table-kind">
              <i className="swatch" data-kind={item.kind} data-mark={marks[item.layer]} style={{ '--c': colours[item.layer] }} />
              {item.layer}
            </span>
            {item.planar != null ? (
              <>
                <span role="cell" data-right>
                  {fixed(item.planar)} {symbol(item.unit)}
                </span>
                <span role="cell" data-right>
                  {item.geodesic != null ? `${fixed(item.geodesic)} ${symbol(item.unit)}` : 'Not available'}
                </span>
                <span role="cell" data-right>
                  {item.difference != null &&
                    `${item.difference < 0 ? '−' : item.difference > 0 ? '+' : ''}${fixed(Math.abs(item.difference))} ${symbol(item.unit)}`}
                </span>
                <span role="cell" data-right>
                  {item.percent != null && share(item.percent)}
                </span>
              </>
            ) : (
              <>
                <span role="cell" />
                <span role="cell" />
                <span role="cell" />
                <span role="cell" />
              </>
            )}
            <span role="cell" className="table-state">
              {item.state !== 'ok' && <Warning weight="fill" />}
              {status(item)}
            </span>
          </div>
        ))}
      </div>
      {!rows.length && (
        <p className="rail-none">
          No feature matches.{' '}
          <button type="button" className="text" onClick={work.showAll}>
            Show all features
          </button>
        </p>
      )}
    </div>
  );
}
