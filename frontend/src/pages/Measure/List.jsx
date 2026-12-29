import { MagnifyingGlass, Warning, X } from '@phosphor-icons/react';
import { num } from '../../relief/lib/geo';
import { explain } from '../../relief/lib/explain';
import { Thumb } from '../../relief/ui/Thumb';
import { pairIn, share } from '../../relief/lib/units';
import { useWindow } from '../../relief/lib/useWindow';

/** The full table, laid out for a phone: two lines for each feature. */
export function List({ work, colourOf, marks, units, onClose }) {
  const { rows, items, query, setQuery, select, selected } = work,
    tall = 64,
    { attach, first, last } = useWindow(rows.length, tall, false);
  return (
    <div className="details">
      <header className="details-head">
        <label className="find">
          <MagnifyingGlass weight="bold" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={`Search ${num(items.length)} features`}
            aria-label="Search all features"
          />
        </label>
        <button type="button" className="icon" aria-label="Close list" onClick={onClose}>
          <X />
        </button>
      </header>
      <div className="details-body list" ref={attach}>
        <div className="list-run" style={{ height: rows.length * tall }}>
          {rows.slice(first, last).map((item, i) => {
            const size = item.planar != null && pairIn(item.planar, item.geodesic, item.unit, units[item.unit]);
            return (
              <button
                key={item.index}
                type="button"
                className="entry"
                aria-current={item === selected || undefined}
                style={{ top: (first + i) * tall, '--c': item.state === 'bad' ? '#ff9a85' : colourOf(item) }}
                onClick={() => {
                  select(item.index);
                  onClose();
                }}
              >
                <Thumb item={item} mark={marks[item.layer]} width={44} height={44} />
                <span className="entry-name">
                  <b dir="auto">{item.name}</b>
                  <small>{item.layer}</small>
                </span>
                <span className="entry-size">
                  {size ? (
                    <>
                      {size.planar} {size.label}
                      {item.percent != null && ' '}
                      {item.percent != null && <small>{share(item.percent)}</small>}
                    </>
                  ) : item.state === 'bad' ? (
                    <>
                      <Warning weight="fill" />
                      <small>{explain(item).short}</small>
                    </>
                  ) : (
                    <small>Position only</small>
                  )}
                </span>
              </button>
            );
          })}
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
    </div>
  );
}
