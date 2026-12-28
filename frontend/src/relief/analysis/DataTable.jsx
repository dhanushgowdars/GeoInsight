import { useContext, useEffect, useMemo, useState } from 'react';
import { CaretDown, CaretUp, X } from '@phosphor-icons/react';
import { num } from '../lib/geo';
import { useWindow } from '../lib/useWindow';
import { Grip } from '../ui/Panel';
import { Thumb } from '../ui/Thumb';
import { TablePanel } from './choose';

// Rows without a value stay at the end in both directions.
const compare = (a, b, back) =>
  a == null || b == null
    ? (a == null) - (b == null)
    : (back ? -1 : 1) * (typeof a === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true }));

/** Every shape on the map in one sortable table. `columns` is [{ key, label, width, right, value(item), show(item) }]. */
export function DataTable({ items, columns, colours, marks, selected, hoveredIndex, onSelect, onHover, onClose, empty = 'Nothing matches.' }) {
  const [order, setOrder] = useState(null);
  const rows = useMemo(() => {
    const column = columns.find(entry => entry.key === order?.key);
    return column ? [...items].sort((a, b) => compare(column.value(a), column.value(b), order.back) || a.index - b.index) : items;
  }, [items, columns, order]);
  const panel = useContext(TablePanel);
  const head = 34,
    tall = 40,
    { attach, first, last, show } = useWindow(rows.length, tall, false, head),
    at = rows.findIndex(item => item.index === selected?.index),
    grid = { gridTemplateColumns: `44px ${columns.map(column => column.width || 'minmax(130px, 1fr)').join(' ')}` };
  useEffect(() => {
    show(at, false);
  }, [at, show]);
  return (
    <section className="data-table" aria-label="Data table">
      <Grip panel={panel} label="Resize the table" />
      <header>
        <h2>Data table</h2>
        <small>
          {num(rows.length)} {rows.length === 1 ? 'row' : 'rows'}
        </small>
        <button type="button" className="icon" aria-label="Close the data table" onClick={onClose}>
          <X />
        </button>
      </header>
      <div ref={attach} className="table" role="table" aria-label="Every shape on the map" aria-rowcount={rows.length + 1} tabIndex={0}>
        <div className="table-head" role="row" aria-rowindex={1} style={grid}>
          <span role="columnheader" aria-label="Shape" />
          {columns.map(({ key, label, right }) => {
            const on = order?.key === key;
            return (
              <span key={key} role="columnheader" data-right={right || undefined} aria-sort={on ? (order.back ? 'descending' : 'ascending') : 'none'}>
                <button
                  type="button"
                  onClick={() => setOrder(on ? (order.back === Boolean(right) ? { key, back: !right } : null) : { key, back: Boolean(right) })}
                >
                  {label}
                  {on && (order.back ? <CaretDown weight="bold" /> : <CaretUp weight="bold" />)}
                </button>
              </span>
            );
          })}
        </div>
        <div className="table-run" style={{ height: rows.length * tall }}>
          {rows.slice(first, last).map((item, i) => (
            <div
              key={item.index}
              role="row"
              aria-rowindex={first + i + 2}
              aria-selected={item.index === selected?.index}
              className="table-row"
              data-over={hoveredIndex === item.index || undefined}
              data-state={item.state}
              style={{ ...grid, top: (first + i) * tall, '--c': colours[item.layer] }}
              onClick={() => onSelect(item.index)}
              onPointerEnter={event => event.pointerType === 'mouse' && onHover(item.index)}
              onPointerLeave={() => onHover(null)}
            >
              <span role="cell">
                <Thumb item={item} mark={marks[item.layer]} width={34} height={34} pad={3} />
              </span>
              {columns.map((column, place) => (
                <span key={column.key} role="cell" data-right={column.right || undefined}>
                  {place === 0 ? (
                    <button type="button" dir="auto" title={String(column.value(item))}>
                      {(column.show || column.value)(item)}
                    </button>
                  ) : (
                    ((column.show || column.value)(item) ?? '')
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
        {!rows.length && <p className="none">{empty}</p>}
      </div>
    </section>
  );
}
