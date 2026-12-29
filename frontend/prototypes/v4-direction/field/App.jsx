import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import { CaretDown, CaretLeft, CaretRight, Check, DownloadSimple, FileArrowUp, FolderSimple, FrameCorners, List, MagnifyingGlass, MapTrifold, Minus, Plus, SidebarSimple, Warning, X } from '@phosphor-icons/react';
import { EXPORTS, SAMPLES } from '../../v4-measure/shared/data';
import { compact, num } from '../../v4-measure/shared/geo';
import { SurveyMap } from '../shared/SurveyMap';
import { ATTRIBUTION, ATTRIBUTION_SHORT, EMPTY, Marker, collection, feature } from '../shared/ground';
import { CommandMenu, Outline, Tip, Tips } from '../shared/parts';
import { TOOLS } from '../shared/tools';
import { useCalm, useDrop, useMedia, usePhone, useResize, useShortcuts } from '../shared/hooks';
import { useWorkspace } from '../shared/useWorkspace';
import { SAMPLE_SHAPES } from '../shared/sampleShapes';
import { CHOSEN, COLOURS, RAMP, theme } from './theme';
import { Detail } from './Detail';
import { Listing } from './Listing';
import { Mark } from './Logo';
import { Rail } from './Rail';
import { Spread } from './Spread';

const mix = (a, b, t) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join(' ')})`;
const rampAt = (percent, worst) => { const t = Math.min(Math.abs(percent) / worst, 1); return t < 0.5 ? mix(RAMP[0], RAMP[1], t * 2) : mix(RAMP[1], RAMP[2], t * 2 - 1); };
const titleOf = dataset => SAMPLES.find(item => item.key === dataset.key)?.title || dataset.metadata.filename.replace(/\.\w+$/, '').replaceAll(/[-_]/g, ' ');

/** A square or a line of the difference's real size, centred on the feature. */
function patchFor(item) {
  if (!item?.difference || !item.centre) return null;
  const isArea = item.unit === 'm2', size = isArea ? Math.sqrt(Math.abs(item.difference)) : Math.abs(item.difference), at = isArea ? item.centre : item.shape.type === 'LineString' ? item.shape.coordinates[Math.floor(item.shape.coordinates.length / 2)] : item.centre;
  const x = size / 2 / (111320 * Math.cos(at[1] * Math.PI / 180)), y = size / 2 / 110600, [w, s, e, n] = [at[0] - x, at[1] - y, at[0] + x, at[1] + y];
  const every = size > 25 ? 10 : size > 3 ? 5 : 1, dx = every / (111320 * Math.cos(at[1] * Math.PI / 180)), dy = every / 110600, far = 60;
  const grid = Array.from({ length: far * 2 + 1 }, (_, i) => i - far).flatMap(i => [[[w + i * dx, s - far * dy], [w + i * dx, s + far * dy]], [[w - far * dx, s + i * dy], [w + far * dx, s + i * dy]]]);
  return { size, at, every, grid: feature({ type: 'MultiLineString', coordinates: grid }, { kind: 'grid' }), box: [[w, s], [e, n]], shape: isArea ? feature({ type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] }, { kind: 'polygon' }) : feature({ type: 'LineString', coordinates: [[w, at[1]], [e, at[1]]] }, { kind: 'line' }) };
}

function Row({ on, onClick, children }) { return <button type="button" className="option" role="menuitemcheckbox" aria-checked={on} onClick={onClick}><span className="box" aria-hidden="true">{on && <Check weight="bold" />}</span>{children}</button>; }

export function App() {
  const work = useWorkspace(), { dataset, items, layers, rows, busy, selected, select, hoveredId, hover, hidden } = work;
  const phone = usePhone(), narrow = useMedia('(max-width: 1600px)'), calm = useCalm(), map = useRef(null), input = useRef(null), [ready, setReady] = useState(null);
  const [command, setCommand] = useState(false), [closed, setClosed] = useState(false), [page, setPage] = useState('map'), [colourBy, setColourBy] = useState('layer'), [look, setLook] = useState({ ground: 'drawn', names: true }), [pointer, setPointer] = useState(null), [patch, setPatch] = useState(null);
  const column = useResize('geoinsight:v4-field:column', { initial: 404, min: 336, max: 600, collapseBelow: 230, onCollapse: () => setClosed(true) });
  const choose = useCallback(() => input.current?.click(), []), over = useDrop(work.upload), open = Boolean(dataset);
  const worst = useMemo(() => Math.max(...items.map(item => Math.abs(item.percent ?? 0)), 1e-9), [items]);
  const colourOf = item => colourBy === 'difference' && item.percent != null ? rampAt(item.percent, worst) : COLOURS[item.layer] || '#26302b';
  const step = useCallback(by => { if (!rows.length) return; const at = rows.findIndex(item => item.id === selected?.id); select(rows[at < 0 ? (by > 0 ? 0 : rows.length - 1) : (at + by + rows.length) % rows.length].id); }, [rows, selected, select]);
  const left = phone ? 0 : closed && open ? 0 : column.size, padding = phone ? { top: 130, bottom: 230, left: 34, right: 34 } : { top: 90, bottom: 90, left: left + 90, right: 100 };
  const refit = () => theme.move(map.current, { items, selected, padding, instant: calm });
  const shownPatch = patch && patch === selected?.id ? patchFor(selected) : null;
  const showPatch = () => { if (shownPatch) { setPatch(null); refit(); } else { setPatch(selected.id); setPage('map'); map.current?.fitBounds(patchFor(selected).box, { padding: phone ? { top: 260, bottom: 340, left: 110, right: 110 } : { top: 270, bottom: 270, left: left + 200, right: 220 }, maxZoom: 20.2, duration: calm ? 0 : 1100, essential: true }); } };
  const shortcuts = useMemo(() => ({ 'mod+k': () => setCommand(now => !now), '/': () => setCommand(true), arrowup: () => step(-1), arrowdown: () => step(1), k: () => step(-1), j: () => step(1), escape: () => { if (patch) setPatch(null); else select(null); work.setError(''); }, '[': () => setClosed(now => !now), d: () => setColourBy(now => now === 'layer' ? 'difference' : 'layer') }), [step, select, work, patch]);
  useShortcuts(shortcuts);

  // The patch and its label belong to the map, so they move with it.
  useEffect(() => {
    const target = map.current;
    if (!ready || target !== ready) return undefined;
    ready.getSource('extra')?.setData(shownPatch ? collection([shownPatch.grid, shownPatch.shape]) : EMPTY);
    ready.setPaintProperty('chosen-area', 'fill-opacity', shownPatch ? 1 : 0.86); ready.setPaintProperty('chosen-area', 'fill-color', shownPatch ? '#ffe7ad' : CHOSEN);
    if (!shownPatch) return undefined;
    const tag = document.createElement('div'); tag.className = 'patch-tag';
    tag.textContent = `${num(shownPatch.size, shownPatch.size < 1 ? 2 : 1)} m ${selected.unit === 'm2' ? 'along each side' : 'long'}`;
    const scale = document.createElement('small'); scale.textContent = `Lines are ${shownPatch.every} m apart`; tag.append(scale);
    const marker = new Marker({ element: tag, anchor: 'bottom', offset: [0, -10] }).setLngLat([shownPatch.at[0], shownPatch.box[1][1]]).addTo(ready);
    return () => { marker.remove(); };
  }, [ready, shownPatch?.at[0], shownPatch?.size]); // eslint-disable-line

  const groups = [
    { heading: 'Features', short: 5, items: items.map(item => ({ id: item.id, label: item.name, detail: item.planar != null ? compact(item.planar, item.unit) : item.layer, icon: <Outline item={item} width={28} height={28} pad={2} />, run: () => { if (hidden.has(item.layer)) work.toggleLayer(item.layer); select(item.id); } })) },
    { heading: 'View', items: open ? [
      { id: 'fit', label: 'Show the whole file', icon: <FrameCorners />, keys: 'Esc', run: () => { setPatch(null); select(null); } },
      { id: 'colour', label: colourBy === 'layer' ? 'Colour the map by difference' : 'Colour the map by layer', icon: <MapTrifold />, keys: 'D', run: () => setColourBy(colourBy === 'layer' ? 'difference' : 'layer') },
      { id: 'list', label: closed ? 'Show the list' : 'Hide the list', icon: <SidebarSimple />, keys: '[', run: () => setClosed(!closed) },
    ] : [] },
    { heading: 'File', items: [{ id: 'open', label: 'Open a file', icon: <FileArrowUp />, run: choose }, ...SAMPLES.map(item => ({ id: item.key, label: `Open ${item.title}`, detail: item.detail, icon: <FolderSimple />, run: () => work.sample(item.key) })), ...(open ? EXPORTS.map(item => ({ id: `save-${item.key}`, label: `Download ${item.label.toLowerCase()}`, detail: item.format, icon: <DownloadSimple />, run: () => work.download(item.key) })) : [])] },
  ];

  const tools = <Menu.Root><Menu.Trigger className="brand"><Mark /><span>GeoInsight</span><CaretDown weight="bold" className="caret" /></Menu.Trigger><Menu.Portal><Menu.Positioner sideOffset={8} align="start" className="over"><Menu.Popup className="pop">{TOOLS.map(({ key, label, detail, icon: Icon }) => <Menu.Item key={key} disabled={key !== 'measure'} className="tool"><Icon /><span><b>{label}</b><small>{detail}</small></span>{key === 'measure' && <Check weight="bold" />}</Menu.Item>)}<p className="pop-note">This prototype covers Measure only.</p></Menu.Popup></Menu.Positioner></Menu.Portal></Menu.Root>;
  const files = (trigger, side) => <Menu.Root>{trigger}<Menu.Portal><Menu.Positioner sideOffset={8} align={side || 'start'} collisionPadding={12} className="over"><Menu.Popup className="pop"><Menu.Item className="line" onClick={choose}><FileArrowUp /><span>Open another file</span></Menu.Item><Menu.Separator className="rule" />{SAMPLES.map(item => <Menu.Item key={item.key} className="line" onClick={() => { setPage('map'); work.sample(item.key); }}><FolderSimple /><span>{item.title}</span>{dataset?.key === item.key && <Check weight="bold" />}</Menu.Item>)}<Menu.Separator className="rule" /><Menu.Item className="line" onClick={() => { setPatch(null); setPage('map'); work.close(); }}><X /><span>Close this file</span></Menu.Item></Menu.Popup></Menu.Positioner></Menu.Portal></Menu.Root>;
  const exporter = <Menu.Root><Menu.Trigger className="button"><DownloadSimple weight="bold" />Export</Menu.Trigger><Menu.Portal><Menu.Positioner sideOffset={8} align="end" side={phone ? 'bottom' : 'top'} collisionPadding={12} className="over"><Menu.Popup className="pop">{EXPORTS.map(item => <Menu.Item key={item.key} className="tool export" onClick={() => work.download(item.key)}><span><b>{item.label}</b><small>{item.detail}</small></span><em>{item.format}</em></Menu.Item>)}</Menu.Popup></Menu.Positioner></Menu.Portal></Menu.Root>;
  const working = busy && <div className="working" role="status"><div><b>{busy.filename}</b><span>{busy.stage}</span></div><i /><button type="button" className="link" onClick={work.cancel}>Cancel</button></div>;
  const problem = work.error && <div className="problem" role="alert"><Warning weight="fill" /><p>{work.error}</p><button type="button" className="icon" aria-label="Dismiss" onClick={() => work.setError('')}><X /></button></div>;
  const options = <Popover.Root><Tip label="Map options" side="left"><Popover.Trigger className="round"><MapTrifold /></Popover.Trigger></Tip><Popover.Portal><Popover.Positioner side={phone ? 'bottom' : 'left'} align={phone ? 'end' : 'start'} sideOffset={10} collisionPadding={12} className="over"><Popover.Popup className="pop options">
    <div className="grounds" role="radiogroup" aria-label="Map style">{[['drawn', 'Drawn'], ['washed', 'Pale photo'], ['photo', 'Photo']].map(([key, text]) => <button key={key} type="button" role="radio" aria-checked={look.ground === key} onClick={() => setLook({ ...look, ground: key })}><i data-ground={key} />{text}</button>)}</div>
    {open && <><h4>Show</h4>{layers.map(layer => <Row key={layer.name} on={!hidden.has(layer.name)} onClick={() => work.toggleLayer(layer.name)}><span>{layer.name}</span>{colourBy === 'layer' && <i className="swatch" data-kind={layer.kind} style={{ '--c': COLOURS[layer.name] || '#26302b' }} />}</Row>)}<div className="rule" /></>}
    <Row on={look.names} onClick={() => setLook({ ...look, names: !look.names })}><span>Place names</span></Row>
  </Popover.Popup></Popover.Positioner></Popover.Portal></Popover.Root>;
  const detail = selected && <Detail item={selected} items={items} colour={colourOf(selected)} onBack={() => { setPatch(null); select(null); }} onStep={step} onPatch={showPatch} patchOn={Boolean(shownPatch)} phone={phone} onClose={() => setPage('map')} />;
  const listing = open && <Listing work={work} colourOf={colourOf} onPick={id => { select(id); setPage('map'); }} />;
  const hovered = items.find(item => item.id === hoveredId), counts = dataset?.summary.counts, failed = items.find(item => item.status === 'FAILED');
  const summary = open && <p className="summary">{items.length === 1 && counts.measured === 1 ? '1 feature measured' : `${num(counts.measured)} of ${num(items.length)} features measured`}{dataset.summary.totals.area_m2 > 0 && <>, with {compact(dataset.summary.totals.area_m2, 'm2')} of area</>}{dataset.summary.totals.length_m > 0 && <> and {compact(dataset.summary.totals.length_m, 'm')} of lines</>}.{failed && <> <button type="button" className="link bad" onClick={() => { select(failed.id); setPage('map'); }}>{num(counts.failed)} {counts.failed === 1 ? 'needs' : 'need'} repair</button></>}</p>;

  return <Tips><div className="app" data-open={open || undefined} data-closed={open && closed || undefined} data-key={colourBy === 'difference' || undefined} data-resizing={column.dragging || undefined} style={{ '--column': `${column.size}px` }}>
    <input ref={input} type="file" hidden aria-label="Choose a geographic file" accept=".kml,.kmz,.zip,.geojson" onChange={event => { work.upload(event.target.files[0]); event.target.value = ''; }} />
    <SurveyMap theme={theme} items={items} fileId={dataset?.metadata.id} selected={selected} hoveredId={hoveredId} hidden={hidden} colourBy={colourBy} padding={padding} calm={calm} look={open ? look : { ground: look.ground, names: true }} mapRef={map} onReady={setReady} onSelect={id => { if (open) { setPatch(null); select(id); } }} onHover={(id, point) => { hover(id); setPointer(id && point ? point : null); }} label="Map of the survey" />
    <div className="frame" aria-hidden="true" />

    {!open ? <section className="welcome">
      <header>{tools}</header>
      <div className="welcome-body">
        <h1>See how much land is really there.</h1>
        <p>Open a map file. GeoInsight measures each area and length twice, on a flat map and on the curved earth, then shows the difference at its real size.</p>
        {problem}
        {working || <button type="button" className="tray" onClick={choose}><FileArrowUp /><span><b>Choose a file, or drop one here</b><small>KML, KMZ, GeoJSON or zipped Shapefile, up to 10 MB</small></span></button>}
        <h2>Or try a sample</h2>
        <ul className="samples">{SAMPLES.map(item => <li key={item.key}><button type="button" disabled={Boolean(busy)} onClick={() => work.sample(item.key)}><svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">{SAMPLE_SHAPES[item.key].map((path, index) => <path key={index} d={path.d} data-line={path.line || undefined} />)}</svg><span><b>{item.title}</b><small>{item.detail}</small></span><CaretRight weight="bold" /></button></li>)}</ul>
      </div>
    </section> : !phone ? <aside className="column" inert={closed || undefined}>
      <header>{tools}<span className="gap" /><Tip label="Search" keys="⌘K"><button type="button" className="icon" onClick={() => setCommand(true)}><MagnifyingGlass weight="bold" /></button></Tip><Tip label="Hide the list" keys="["><button type="button" className="icon" onClick={() => setClosed(true)}><SidebarSimple /></button></Tip></header>
      {selected ? detail : <div className="overview"><div className="overview-head">{files(<Menu.Trigger className="title"><h1>{titleOf(dataset)}</h1><CaretDown weight="bold" /></Menu.Trigger>)}{summary}</div>{listing}</div>}
      <footer><span className="source">{dataset.live ? 'Measured just now' : 'Recorded result'}</span><span className="gap" />{exporter}</footer>
      <div className="grip" aria-label="Resize the list" {...column.handle} />
    </aside> : null}

    {open && !phone && closed && <div className="reopen"><Tip label="Show the list" keys="["><button type="button" className="round" onClick={() => setClosed(false)}><SidebarSimple /></button></Tip><span>{selected?.name || titleOf(dataset)}</span></div>}
    {!phone && <nav className="controls" aria-label="Map controls">{options}{open && <Tip label="Show the whole file" keys="Esc" side="left"><button type="button" className="round" onClick={() => { setPatch(null); if (selected) select(null); else refit(); }}><FrameCorners /></button></Tip>}<span className="pair"><Tip label="Zoom in" side="left"><button type="button" onClick={() => map.current?.zoomIn()}><Plus /></button></Tip><Tip label="Zoom out" side="left"><button type="button" onClick={() => map.current?.zoomOut()}><Minus /></button></Tip></span></nav>}
    {open && !phone && <Spread items={items} worst={worst} colourBy={colourBy} setColourBy={setColourBy} selected={selected} hoveredId={hoveredId} onHover={hover} onPick={select} colourOf={item => rampAt(item.percent, worst)} />}
    {hovered && pointer && !phone && hovered.id !== selected?.id && <div className="hover-label" style={{ translate: `${pointer.x}px ${pointer.y}px` }}><b>{hovered.name}</b><span>{hovered.planar != null ? compact(hovered.planar, hovered.unit) : hovered.status === 'FAILED' ? 'Needs repair' : hovered.layer}</span></div>}

    {phone && open && page === 'map' && <>
      <header className="phone-top">{files(<Menu.Trigger className="phone-title"><Mark size={24} /><b>{titleOf(dataset)}</b><CaretDown weight="bold" /></Menu.Trigger>)}<button type="button" className="round" aria-label="Search" onClick={() => setCommand(true)}><MagnifyingGlass weight="bold" /></button></header>
      <nav className="phone-controls" aria-label="Map controls">{options}<button type="button" className="round" aria-label="Show the whole file" onClick={() => { setPatch(null); if (selected) select(null); else refit(); }}><FrameCorners /></button></nav>
      <Rail rows={rows} selected={selected} onPick={select} onOpen={id => { select(id); setPage('detail'); }} colourOf={colourOf} onList={() => { select(null); setPage('list'); }} total={rows.length} listIcon={<List weight="bold" />} patch={shownPatch && { label: `${num(Math.abs(selected.difference))} ${selected.unit === 'm2' ? 'm²' : 'm'}`, close: showPatch }} />
    </>}
    {phone && open && page === 'list' && <section className="phone-page"><header><button type="button" className="icon" aria-label="Back to the map" onClick={() => setPage('map')}><CaretLeft weight="bold" /></button><span className="gap" />{exporter}</header><h1>{titleOf(dataset)}</h1>{summary}{listing}</section>}
    {phone && open && page === 'detail' && selected && <section className="phone-page">{detail}</section>}

    <p className="credit">{narrow ? ATTRIBUTION_SHORT : ATTRIBUTION}</p>
    {open && (busy || work.error) && <div className="toast">{working || problem}</div>}
    {work.notice && <div className="toast note" role="status"><Check weight="bold" />{work.notice}</div>}
    {over && <div className="drop"><p>Drop it here to measure</p></div>}
    <CommandMenu open={command} onOpenChange={setCommand} groups={groups} placeholder={open ? 'Find a place or a command' : 'Open a sample'} />
  </div></Tips>;
}
