import { useEffect, useRef } from 'react';
import { Menu } from '@base-ui/react/menu';
import { CaretDown, CaretLeft, CaretRight, CaretUp, ChartScatter, Check, FunnelSimple, MagnifyingGlass, Rows, Shapes, Table as TableIcon, Warning, X } from '@phosphor-icons/react';
import { num } from '../../v4-measure/shared/geo';
import { Tip } from '../shared/parts';
import { explain } from './explain';
import { Profile } from './Profile';
import { Table } from './Table';
import { Thumb } from './Thumb';
import { pairIn, share } from './units';
import { useWindow } from './useWindow';
import { BY_SHAPE, ORDERS } from './useWorkspace';

const label = text => text.replaceAll('_', ' ');

/** One feature: its real outline, its name, and what the API measured. */
function Tile({ item, left, on, over, colour, units, onPick, onOver }) {
  const size = item.planar != null && pairIn(item.planar, item.geodesic, item.unit, units[item.unit]);
  return <div id={`tile-${item.index}`} role="option" aria-selected={on} className="tile" data-over={over || undefined} data-state={item.state} style={{ left, '--c': item.state === 'bad' ? '#ff9a85' : colour }} onClick={() => onPick(item)} onPointerEnter={event => event.pointerType === 'mouse' && onOver(item.index)} onPointerLeave={() => onOver(null)}>
    <Thumb item={item} width={50} height={50} />
    <span className="tile-text"><b>{item.name}</b>
      {size ? <span className="tile-size">{size.planar} {size.label}{item.percent != null && ' '}{item.percent != null && <small>{share(item.percent)}</small>}</span> : <span className="tile-size">{item.state === 'bad' ? explain(item).short : item.status === 'NOT_APPLICABLE' ? 'Position only' : 'No measurement'}</span>}
      <span className="tile-kind">{item.state === 'warning' && <Warning weight="fill" aria-label="Has a warning" />}{item.layer}</span>
    </span>
  </div>;
}

function Rail({ work, colourOf, units, step, calm, onOpen, phone }) {
  const { rows, selected, hoveredIndex, hover, select } = work, wide = phone ? 226 : 218, { attach, first, last, show, more } = useWindow(rows.length, wide, true), at = rows.indexOf(selected), quick = useRef(false);
  // Arrow keys jump straight to the feature. A click on the map slides the row along.
  useEffect(() => { show(at, !quick.current && !calm); quick.current = false; }, [at, show, calm]);
  const seen = []; for (let i = first; i < last; i += 1) seen.push(i);
  if (at >= 0 && (at < first || at >= last)) seen.push(at);
  return <div className="rail">
    <Tip label="Previous feature" keys="←" side="top"><button type="button" className="rail-step" disabled={!rows.length} onClick={() => step(-1)}><CaretLeft /></button></Tip>
    {rows.length ? <div ref={attach} className="rail-list" role="listbox" aria-label="Features" aria-orientation="horizontal" tabIndex={0} aria-activedescendant={at >= 0 ? `tile-${selected.index}` : undefined} data-before={more.before || undefined} data-after={more.after || undefined}
      onKeyDown={event => { if (event.key.startsWith('Arrow')) quick.current = true; const to = { Home: 0, End: rows.length - 1 }[event.key]; if (to != null) { event.preventDefault(); quick.current = true; select(rows[to].index); } if (event.key === 'Enter' && selected) { event.preventDefault(); onOpen(); } }}>
      <div className="rail-run" style={{ width: rows.length * wide }}>{seen.map(i => <Tile key={rows[i].index} item={rows[i]} left={i * wide} on={rows[i] === selected} over={hoveredIndex === rows[i].index} colour={colourOf(rows[i])} units={units} onPick={item => item === selected ? onOpen() : select(item.index)} onOver={hover} />)}</div>
    </div> : <p className="rail-none">{work.filtering ? 'No feature matches.' : 'Every layer is hidden.'} <button type="button" className="text" onClick={work.showAll}>Show all features</button></p>}
    <Tip label="Next feature" keys="→" side="top"><button type="button" className="rail-step" disabled={!rows.length} onClick={() => step(1)}><CaretRight /></button></Tip>
  </div>;
}

const VIEWS = [['shapes', 'Shapes', Shapes], ['profile', 'West to east', ChartScatter], ['table', 'Table', TableIcon]];

/** The survey as a row of its own shapes. It folds to one line, and opens to a full table. */
export function Explorer({ work, view, setView, open, setOpen, colourOf, colours, units, step, calm, phone, profile, searchRef, onOpen }) {
  const { rows, items, selected, query, setQuery, category, setCategory, attention, setAttention, flagged, layers, order } = work;
  const at = rows.indexOf(selected), now = view === 'profile' && !profile ? 'shapes' : view, count = work.filtering || rows.length < items.length ? `${num(rows.length)} of ${num(items.length)}` : num(items.length);
  if (!open) return <section className="explorer shut" aria-label="Feature Explorer">
    <Tip label="Previous feature" keys="←" side="top"><button type="button" className="icon" disabled={!rows.length} onClick={() => step(-1)}><CaretLeft /></button></Tip>
    <Tip label="Next feature" keys="→" side="top"><button type="button" className="icon" disabled={!rows.length} onClick={() => step(1)}><CaretRight /></button></Tip>
    <p className="shut-now">{selected ? <><b>{selected.name}</b><span>{at >= 0 ? `${num(at + 1)} of ${num(rows.length)}` : 'Hidden by the filter'}</span></> : <span>{count} features</span>}</p>
    <button type="button" className="text shut-open" aria-expanded="false" onClick={() => setOpen(true)}><span>{phone ? 'Show' : 'Show Feature Explorer'}</span><CaretUp weight="bold" /></button>
  </section>;
  const views = VIEWS.filter(([key]) => (key !== 'profile' || profile) && (key !== 'table' || !phone));
  return <section className="explorer" data-view={now} aria-label="Feature Explorer">
    <header className="explorer-head">
      <label className="find"><MagnifyingGlass weight="bold" /><input ref={searchRef} type="search" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); if (query) setQuery(''); else event.currentTarget.blur(); } if (event.key === 'Enter' && rows.length) { work.select(rows[0].index); event.currentTarget.blur(); } }} placeholder={phone ? 'Search' : `Search ${num(items.length)} features`} aria-label="Search features" /></label>
      <div className="cats" role="group" aria-label="Filter by category" onWheel={event => { if (!event.deltaX) event.currentTarget.scrollLeft += event.deltaY; }}>
        <button type="button" className="cat" aria-pressed={!category && !attention} onClick={() => { setCategory(null); setAttention(false); }}>All<small>{num(items.length)}</small></button>
        {flagged.length > 0 && <button type="button" className="cat" data-bad aria-pressed={attention} onClick={() => { setAttention(!attention); setCategory(null); }}><Warning weight="fill" />Needs attention<small>{num(flagged.length)}</small></button>}
        {layers.length > 1 && layers.map(layer => <button key={layer.name} type="button" className="cat" aria-pressed={category === layer.name} onClick={() => { setCategory(category === layer.name ? null : layer.name); setAttention(false); }}><i className="swatch" data-kind={layer.kind} style={{ '--c': colours[layer.name] }} />{layer.name}<small>{num(layer.count)}</small></button>)}
      </div>
      <span className="visually-hidden" role="status">{count} features shown</span>
      <Menu.Root>
        <Tip label="Order and categories" side="top"><Menu.Trigger className="order"><FunnelSimple /><span>{ORDERS.find(([key]) => key === order.key)?.[1] || 'Table order'}</span></Menu.Trigger></Tip>
        <Menu.Portal><Menu.Positioner side="top" align="end" sideOffset={10} collisionPadding={10} className="over"><Menu.Popup className="pop orders">
          <Menu.RadioGroup value={order.key} onValueChange={key => work.setOrder({ key, back: false })}><Menu.GroupLabel className="pop-head">Order</Menu.GroupLabel>{ORDERS.map(([key, text]) => <Menu.RadioItem closeOnClick key={key} value={key} className="line"><span>{text}</span><Menu.RadioItemIndicator><Check weight="bold" /></Menu.RadioItemIndicator></Menu.RadioItem>)}</Menu.RadioGroup>
          {phone && profile && <><Menu.Separator className="rule" /><Menu.Item className="line" onClick={() => setView(now === 'profile' ? 'shapes' : 'profile')}><span>{now === 'profile' ? 'Show the shapes' : 'Chart: difference by longitude'}</span></Menu.Item></>}
          {work.fields.length > 0 && <><Menu.Separator className="rule" /><Menu.RadioGroup value={work.groupedBy} onValueChange={work.group}><Menu.GroupLabel className="pop-head">Categories from</Menu.GroupLabel>{[...work.fields.slice(0, 6), BY_SHAPE].map(key => <Menu.RadioItem closeOnClick key={key} value={key} className="line"><span>{key === BY_SHAPE ? 'Type of shape' : `“${label(key)}” in the file`}</span><Menu.RadioItemIndicator><Check weight="bold" /></Menu.RadioItemIndicator></Menu.RadioItem>)}</Menu.RadioGroup></>}
        </Menu.Popup></Menu.Positioner></Menu.Portal>
      </Menu.Root>
      {views.length > 1 && <div className="views" role="radiogroup" aria-label="View">{views.map(([key, text, Icon]) => <Tip key={key} label={{ shapes: 'Shapes', profile: 'Difference from west to east', table: 'Full feature table' }[key]} keys={key === 'table' ? 'T' : undefined} side="top"><button type="button" role="radio" aria-checked={now === key} aria-label={text} onClick={() => setView(key)}><Icon /><span>{text}</span></button></Tip>)}</div>}
      {phone && <button type="button" className="icon" aria-label="Full feature list" onClick={() => setView('table')}><Rows /></button>}
      <Tip label="Hide Feature Explorer" keys="E" side="top"><button type="button" className="icon" aria-expanded="true" onClick={() => setOpen(false)}>{now === 'table' ? <X /> : <CaretDown />}</button></Tip>
    </header>
    {now === 'profile' ? <Profile work={work} profile={profile} colourOf={colourOf} step={step} /> : now === 'table' && !phone ? <Table work={work} colourOf={colourOf} /> : <Rail work={work} colourOf={colourOf} units={units} step={step} calm={calm} onOpen={onOpen} phone={phone} />}
  </section>;
}
