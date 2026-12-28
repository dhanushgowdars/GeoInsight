import { useEffect, useRef, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import {
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUp,
  ChartScatter,
  Eye,
  FunnelSimple,
  MagnifyingGlass,
  Rows,
  Shapes,
  SortAscending,
  Table as TableIcon,
  Warning,
} from '@phosphor-icons/react';
import { num } from '../../relief/lib/geo';
import { MenuButton, Pick } from '../../relief/ui/controls';
import { Tip } from '../../relief/ui/Tip';
import { explain } from '../../relief/lib/explain';
import { Profile } from './Profile';
import { Table } from './Table';
import { Thumb } from '../../relief/ui/Thumb';
import { pairIn, share } from '../../relief/lib/units';
import { useWindow } from '../../relief/lib/useWindow';
import { BY_SHAPE, KINDS, ORDERS } from './useMeasure';

const label = text => text.replaceAll('_', ' ');

/** One feature: its real outline, its name, and what the API measured. */
function Tile({ item, left, on, over, colour, mark, units, onPick, onOver }) {
  const size = item.planar != null && pairIn(item.planar, item.geodesic, item.unit, units[item.unit]);
  return (
    <div
      id={`tile-${item.index}`}
      role="option"
      aria-selected={on}
      className="tile"
      data-over={over || undefined}
      data-state={item.state}
      style={{ left, '--c': item.state === 'bad' ? '#ff9a85' : colour }}
      onClick={() => onPick(item)}
      onPointerEnter={event => event.pointerType === 'mouse' && onOver(item.index)}
      onPointerLeave={() => onOver(null)}
    >
      <Thumb item={item} mark={mark} width={50} height={50} />
      <span className="tile-text">
        <b dir="auto" title={item.name}>
          {item.name}
        </b>
        {size ? (
          <span className="tile-size">
            {size.planar} {size.label}
            {item.percent != null && ' '}
            {item.percent != null && <small>{share(item.percent)}</small>}
          </span>
        ) : (
          <span className="tile-size">
            {item.state === 'bad' ? explain(item).short : item.status === 'NOT_APPLICABLE' ? 'Position only' : 'No measurement'}
          </span>
        )}
        <span className="tile-kind" title={item.layer}>
          {item.state === 'warning' && <Warning weight="fill" aria-label="Has a warning" />}
          {item.layer}
        </span>
      </span>
    </div>
  );
}

function Rail({ work, colourOf, marks, units, step, calm, onOpen, phone }) {
  const { rows, selected, hoveredIndex, hover, select } = work,
    wide = phone ? 236 : 234,
    { attach, first, last, show, more } = useWindow(rows.length, wide, true),
    at = rows.indexOf(selected),
    quick = useRef(false);
  // Arrow keys jump straight to the feature. A click on the map slides the row along.
  useEffect(() => {
    show(at, !quick.current && !calm);
    quick.current = false;
  }, [at, show, calm]);
  const seen = [];
  for (let i = first; i < last; i += 1) seen.push(i);
  if (at >= 0 && (at < first || at >= last)) seen.push(at);
  return (
    <div className="rail">
      <Tip label="Previous feature" keys="←" side="top">
        <button type="button" className="rail-step" disabled={!rows.length} onClick={() => step(-1)}>
          <CaretLeft />
        </button>
      </Tip>
      {rows.length ? (
        <div
          ref={attach}
          className="rail-list"
          role="listbox"
          aria-label="Features"
          aria-orientation="horizontal"
          tabIndex={0}
          aria-activedescendant={at >= 0 ? `tile-${selected.index}` : undefined}
          data-before={more.before || undefined}
          data-after={more.after || undefined}
          onKeyDown={event => {
            if (event.key.startsWith('Arrow')) quick.current = true;
            const to = { Home: 0, End: rows.length - 1 }[event.key];
            if (to != null) {
              event.preventDefault();
              quick.current = true;
              select(rows[to].index);
            }
            if (event.key === 'Enter' && selected) {
              event.preventDefault();
              onOpen();
            }
          }}
        >
          <div className="rail-run" style={{ width: rows.length * wide }}>
            {seen.map(i => (
              <Tile
                key={rows[i].index}
                item={rows[i]}
                left={i * wide}
                on={rows[i] === selected}
                over={hoveredIndex === rows[i].index}
                colour={colourOf(rows[i])}
                mark={marks[rows[i].layer]}
                units={units}
                onPick={item => (item === selected ? onOpen() : select(item.index))}
                onOver={hover}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="rail-none">
          {work.filtering ? 'No feature matches.' : 'Every layer is hidden.'}{' '}
          <button type="button" className="text" onClick={work.showAll}>
            Show all features
          </button>
        </p>
      )}
      <Tip label="Next feature" keys="→" side="top">
        <button type="button" className="rail-step" disabled={!rows.length} onClick={() => step(1)}>
          <CaretRight />
        </button>
      </Tip>
    </div>
  );
}

const VIEWS = [
  ['shapes', 'Shapes', Shapes, 'Features as a row of shapes'],
  ['profile', 'Difference chart', ChartScatter, 'Planar and geodesic difference, from west to east'],
  ['table', 'Data table', TableIcon, 'Every feature with every result'],
];
const PICK = ' attention',
  EVERY = ' every';

/** Quick filters. Only those that fit are offered, so no name is ever cut; the Filter menu holds them all. */
function Quick({ children }) {
  const holder = useRef(null),
    [fits, setFits] = useState(99),
    count = children.length;
  useEffect(() => {
    const node = holder.current,
      read = () => {
        const list = [...node.children],
          top = list[0]?.offsetTop;
        const at = list.findIndex(child => child.offsetTop > top + 4);
        setFits(at < 0 ? 99 : at);
      };
    const watch = new ResizeObserver(read);
    watch.observe(node);
    read();
    return () => watch.disconnect();
  }, [count]);
  return (
    <div ref={holder} className="cats" role="group" aria-label="Quick filters">
      {children.map((child, i) => (
        <span key={child.key} inert={i >= fits}>
          {child}
        </span>
      ))}
    </div>
  );
}
/** The survey as a row of its own shapes. It folds to one line, and opens to a full table. */
export function Explorer({ work, view, setView, open, setOpen, colourOf, colours, marks, units, step, calm, phone, roomy, profile, searchRef, onOpen }) {
  const { rows, items, selected, query, setQuery, category, setCategory, attention, setAttention, flagged, layers, order, kind, setKind, kinds } = work;
  const at = rows.indexOf(selected),
    now = view === 'profile' && !profile ? 'shapes' : view,
    count = work.filtering || rows.length < items.length ? `${num(rows.length)} of ${num(items.length)}` : num(items.length);
  if (!open)
    return (
      <section className="explorer shut" aria-label="Feature Explorer">
        <Tip label="Previous feature" keys="←" side="top">
          <button type="button" className="icon" disabled={!rows.length} onClick={() => step(-1)}>
            <CaretLeft />
          </button>
        </Tip>
        <Tip label="Next feature" keys="→" side="top">
          <button type="button" className="icon" disabled={!rows.length} onClick={() => step(1)}>
            <CaretRight />
          </button>
        </Tip>
        <p className="shut-now">
          {selected ? (
            <>
              <b dir="auto">{selected.name}</b>
              <span>{at >= 0 ? `${num(at + 1)} of ${num(rows.length)}` : 'Hidden by the filter'}</span>
            </>
          ) : (
            <span>{count} features</span>
          )}
        </p>
        <button type="button" className="labelled" aria-expanded="false" aria-label="Show Feature Explorer" onClick={() => setOpen(true)}>
          <CaretUp weight="bold" />
          <span>{phone ? 'Show' : 'Show Feature Explorer'}</span>
        </button>
      </section>
    );
  const views = VIEWS.filter(([key]) => key !== 'profile' || profile),
    sorted = ORDERS.find(([key]) => key === order.key)?.[1] || 'Table order';
  const filter = key => {
      setAttention(key === PICK);
      setCategory(key === PICK || key === EVERY ? null : key);
    },
    chosen = attention ? PICK : (category ?? EVERY);
  const swatch = layer => <i className="swatch" data-kind={layer.kind} data-mark={marks[layer.name]} style={{ '--c': colours[layer.name] }} />;
  const list = [
    { key: EVERY, name: 'All', count: items.length },
    ...(flagged.length ? [{ key: PICK, name: 'Needs attention', count: flagged.length, mark: <Warning weight="fill" /> }] : []),
    ...(layers.length > 1 ? layers.map(layer => ({ key: layer.name, name: layer.name, count: layer.count, mark: swatch(layer) })) : []),
  ];
  return (
    <section className="explorer" data-view={now} aria-label="Feature Explorer">
      <header className="explorer-head">
        <h2>Feature Explorer</h2>
        <label className="find">
          <MagnifyingGlass weight="bold" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                if (query) setQuery('');
                else event.currentTarget.blur();
              }
              if (event.key === 'Enter' && rows.length) {
                work.select(rows[0].index);
                event.currentTarget.blur();
              }
            }}
            placeholder={phone ? 'Search' : `Search ${num(items.length)} features`}
            aria-label="Search features"
          />
        </label>
        <MenuButton
          icon={FunnelSimple}
          label={phone && (chosen !== EVERY || kind) ? 'Filtered' : 'Filter'}
          tip="Filter by category or type"
          on={chosen !== EVERY || kind !== null}
        >
          <Menu.RadioGroup value={chosen} onValueChange={filter}>
            <Menu.GroupLabel className="pop-head">Show</Menu.GroupLabel>
            {list.map(entry => (
              <Pick key={entry.key} value={entry.key}>
                <i className="line-mark" data-bad={entry.key === PICK || undefined}>
                  {entry.mark}
                </i>
                <span>{entry.key === EVERY ? 'All features' : entry.name}</span>
                <small>{num(entry.count)}</small>
              </Pick>
            ))}
          </Menu.RadioGroup>
          {kinds.length > 1 && work.groupedBy !== BY_SHAPE && (
            <>
              <Menu.Separator className="rule" />
              <Menu.RadioGroup value={kind ?? EVERY} onValueChange={key => setKind(key === EVERY ? null : key)}>
                <Menu.GroupLabel className="pop-head">Type of feature</Menu.GroupLabel>
                <Pick value={EVERY}>
                  <span>Every type</span>
                </Pick>
                {kinds.map(entry => (
                  <Pick key={entry.key} value={entry.key}>
                    <span>{KINDS[entry.key]}</span>
                    <small>{num(entry.count)}</small>
                  </Pick>
                ))}
              </Menu.RadioGroup>
            </>
          )}
          {work.fields.length > 0 && (
            <>
              <Menu.Separator className="rule" />
              <Menu.RadioGroup value={work.groupedBy} onValueChange={work.group}>
                <Menu.GroupLabel className="pop-head">Make categories from</Menu.GroupLabel>
                {[...work.fields.slice(0, 6), BY_SHAPE].map(key => (
                  <Pick key={key} value={key}>
                    <span>{key === BY_SHAPE ? 'Type of shape' : `“${label(key)}” in the file`}</span>
                  </Pick>
                ))}
              </Menu.RadioGroup>
            </>
          )}
        </MenuButton>
        {!phone && (
          <Quick>
            {list.slice(0, 14).map(entry => (
              <button
                key={entry.key}
                type="button"
                className="cat"
                data-bad={entry.key === PICK || undefined}
                aria-pressed={chosen === entry.key}
                onClick={() => filter(chosen === entry.key ? EVERY : entry.key)}
              >
                {entry.mark}
                {entry.name}
                <small>{num(entry.count)}</small>
              </button>
            ))}
          </Quick>
        )}
        <span className="visually-hidden" role="status">
          {count} features shown
        </span>
        <MenuButton icon={SortAscending} label={roomy ? `Sort: ${sorted}` : 'Sort'} tip={`Sort features. Now: ${sorted}`} on={phone && order.key !== 'file'}>
          <Menu.RadioGroup value={order.key} onValueChange={key => work.setOrder({ key, back: false })}>
            <Menu.GroupLabel className="pop-head">Sort by</Menu.GroupLabel>
            {ORDERS.map(([key, text]) => (
              <Pick key={key} value={key}>
                <span>{text}</span>
              </Pick>
            ))}
          </Menu.RadioGroup>
        </MenuButton>
        {phone ? (
          <MenuButton icon={Eye} label="View" tip="Change the view">
            <Menu.RadioGroup value={now} onValueChange={setView}>
              <Menu.GroupLabel className="pop-head">View as</Menu.GroupLabel>
              {views.map(([key, text, Icon]) => (
                <Pick key={key} value={key}>
                  {key === 'table' ? <Rows /> : <Icon />}
                  <span>{key === 'table' ? 'Full feature list' : text}</span>
                </Pick>
              ))}
            </Menu.RadioGroup>
          </MenuButton>
        ) : (
          <div className="views" role="radiogroup" aria-label="View">
            {views.map(([key, text, Icon, tip]) => (
              <Tip key={key} label={tip} keys={key === 'table' ? 'T' : undefined} side="top">
                <button type="button" role="radio" aria-checked={now === key} aria-label={text} onClick={() => setView(key)}>
                  <Icon />
                  <span>{text}</span>
                </button>
              </Tip>
            ))}
          </div>
        )}
        <Tip label="Hide Feature Explorer" keys="E" side="top">
          <button type="button" className="labelled" aria-expanded="true" onClick={() => setOpen(false)}>
            <CaretDown weight="bold" />
            <span>Hide</span>
          </button>
        </Tip>
      </header>
      {now === 'profile' ? (
        <Profile work={work} profile={profile} colourOf={colourOf} step={step} />
      ) : now === 'table' && !phone ? (
        <Table work={work} colourOf={colourOf} colours={colours} marks={marks} />
      ) : (
        <Rail work={work} colourOf={colourOf} marks={marks} units={units} step={step} calm={calm} onOpen={onOpen} phone={phone} />
      )}
    </section>
  );
}
