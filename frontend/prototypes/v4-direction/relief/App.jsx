import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import { Drawer } from '@base-ui/react/drawer';
import { ArrowsOutSimple, CaretDown, Check, Command as CommandIcon, Compass, DownloadSimple, FileArrowUp, FolderOpen, MagnifyingGlass, Minus, Mountains, Plus, Rows, SidebarSimple, StackSimple, Table, Warning, WarningCircle, X } from '@phosphor-icons/react';
import { EXPORTS, SAMPLES } from '../../v4-measure/shared/data';
import { compact, fixed, num } from '../../v4-measure/shared/geo';
import { ATTRIBUTION, ATTRIBUTION_SHORT } from '../shared/ground';
import { CommandMenu, Tip, Tips } from '../shared/parts';
import { TOOLS } from '../shared/tools';
import { useCalm, useDrop, useMedia, usePhone, useResize, useShortcuts } from '../shared/hooks';
import { SAMPLE_SHAPES } from '../shared/sampleShapes';
import { useBase } from './base';
import { Caption } from './Caption';
import { Details } from './Details';
import { Explorer } from './Explorer';
import { gridOf } from './explain';
import { List } from './List';
import { Mark } from './Logo';
import { ReliefMap } from './ReliefMap';
import { coloursFor, marksFor } from './marks';
import { MarkDefs } from './MarkDefs';
import { RAMP } from './theme';
import { Thumb } from './Thumb';
import { useWorkspace } from './useWorkspace';

// ?graphics=full, light or none overrides the check, so each version can be tried on any machine.
const GRAPHICS = (() => {
  const asked = new URLSearchParams(location.search).get('graphics');
  if (['full', 'light', 'none'].includes(asked)) return asked;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'none';
    const name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name) || navigator.deviceMemory <= 2 ? 'light' : 'full';
  } catch { return 'light'; }
})();
const remember = (key, value) => { try { if (value == null) localStorage.removeItem(`geoinsight:v4-relief:${key}`); else localStorage.setItem(`geoinsight:v4-relief:${key}`, value); } catch { /* storage can be disabled */ } };
const recall = key => { try { return localStorage.getItem(`geoinsight:v4-relief:${key}`); } catch { return null; } };
const CREDITS = { relief: 'Heights: AWS Terrain Tiles, Mapzen (SRTM, GMTED2010, ETOPO1)', streets: '© OpenStreetMap contributors' };
// OpenStreetMap asks for a link beside its map.
const linked = text => text.split(/(© OpenStreetMap(?: contributors)?)/).map((part, i) => i % 2 ? <a key={i} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{part}</a> : part);
const START_LOOK = { ground: 'natural', solid: true, names: false };
const mix = (a, b, t) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join(' ')})`;
const rampAt = (percent, worst) => { const t = Math.min(Math.abs(percent) / worst, 1); return t < 0.5 ? mix(RAMP[0], RAMP[1], t * 2) : mix(RAMP[1], RAMP[2], t * 2 - 1); };

function Choice({ label, value, options, onChange }) {
  return <div className="choice" role="radiogroup" aria-label={label}>{options.map(([key, text]) => <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(key)}>{text}</button>)}</div>;
}

function Row({ on, onClick, children }) { return <button type="button" className="toggle-row" role="switch" aria-checked={on} onClick={onClick}>{children}<span className="switch" aria-hidden="true" /></button>; }

export function App() {
  const work = useWorkspace(), { dataset, items, layers, rows, busy, selected, select, hoveredIndex, hover, hidden, flagged } = work;
  const phone = usePhone(), narrow = useMedia('(max-width: 1600px)'), roomy = useMedia('(min-width: 1560px)'), short = useMedia('(max-height: 800px)'), calm = useCalm(), map = useRef(null), input = useRef(null), search = useRef(null);
  const [command, setCommand] = useState(false), [asked, setAsked] = useState(''), [details, setDetails] = useState(false), [method, setMethod] = useState('planar'), [colourBy, setColourBy] = useState('layer'), [units, setUnits] = useState({});
  const [view, setView] = useState('shapes'), [explorer, setExplorer] = useState(true), [wanted, setWanted] = useState(() => recall('ground')), [light, setLight] = useState(GRAPHICS === 'light'), [slow, setSlow] = useState(false);
  const [look, setLook] = useState({ ground: 'natural', solid: GRAPHICS === 'full', names: true }), [pointer, setPointer] = useState(null), [bearing, setBearing] = useState(0);
  const panel = useResize('geoinsight:v4-relief:panel', { initial: 392, min: 320, max: 620, side: -1, collapseBelow: 220, onCollapse: () => setDetails(false) });
  const open = Boolean(dataset), ground = useBase(items, wanted, !open), sketch = GRAPHICS === 'none';
  const choose = useCallback(() => input.current?.click(), []), over = useDrop(work.upload);
  const worst = useMemo(() => Math.max(...items.map(item => Math.abs(item.percent ?? 0)), 1e-9), [items]), colours = useMemo(() => coloursFor(layers), [layers]), marks = useMemo(() => marksFor(layers), [layers]);
  const step = useCallback(by => { if (!rows.length) return; const at = rows.indexOf(selected); select(rows[at < 0 ? (by > 0 ? 0 : rows.length - 1) : (at + by + rows.length) % rows.length].index); }, [rows, selected, select]);
  const colourOf = item => colourBy === 'difference' && item.percent != null ? rampAt(item.percent, worst) : colours[item.layer];
  // The west to east view needs a few measured features in different places.
  const profile = useMemo(() => { const list = items.filter(item => item.percent != null && item.centre); if (list.length < 3 || new Set(list.map(item => item.centre[0].toFixed(4))).size < 3) return null; const grids = new Set(list.map(item => item.measurement_crs)); return { zone: grids.size === 1 && /^EPSG:32[67]/.test([...grids][0]) ? gridOf([...grids][0]).name : null }; }, [items]);
  const fit = useCallback(() => select(null), [select]), find = useCallback(() => { setExplorer(true); requestAnimationFrame(() => search.current?.focus()); }, []);
  const chooseGround = key => { setWanted(key); remember('ground', key); };
  const shortcuts = useMemo(() => ({ 'mod+k': () => setCommand(now => !now), '/': () => dataset ? find() : setCommand(true), arrowleft: () => step(-1), arrowright: () => step(1), escape: () => { if (work.error) work.setError(''); else if (selected) select(null); else if (view === 'table') setView('shapes'); }, i: () => dataset && setDetails(now => !now), f: () => setMethod(now => now === 'planar' ? 'geodesic' : 'planar'), d: () => setColourBy(now => now === 'layer' ? 'difference' : 'layer'), e: () => setExplorer(now => !now), t: () => { if (dataset) { setExplorer(true); setView(now => now === 'table' ? 'shapes' : 'table'); } } }), [step, select, selected, view, work, dataset, find]);
  useShortcuts(shortcuts);

  // A slow drift over the landscape, only while no file is open.
  const resting = !dataset && !calm && !light;
  const ready = useCallback(instance => { instance.on('rotate', () => setBearing(instance.getBearing())); setBearing(instance.getBearing()); }, []);
  useEffect(() => {
    if (!resting) return undefined;
    let frame, last = performance.now();
    const drift = now => { const m = map.current; if (m?.loaded() && !m.isMoving() && !document.hidden) m.setBearing(m.getBearing() + (now - last) * 0.0009); last = now; frame = requestAnimationFrame(drift); };
    frame = requestAnimationFrame(drift);
    return () => cancelAnimationFrame(frame);
  }, [resting]);

  // Imagery steps back when the colours carry the numbers.
  const height = ground.base === 'relief' && ground.range && ground.range[1] - ground.range[0] > 700 ? 1.15 : 1.7;
  const shownLook = useMemo(() => !dataset ? START_LOOK : colourBy === 'difference' ? { ...look, height, ground: 'quiet' } : { ...look, height }, [dataset, look, colourBy, height]);
  const panelOpen = open && details && !phone, table = explorer && view === 'table' && !phone;
  const strip = !open ? (phone || short ? 118 : 126) : !explorer ? 52 : table ? Math.round(Math.min(innerHeight * 0.5, 520)) : view === 'profile' && profile ? (phone ? 260 : 206) : phone ? 136 : 140;
  const beside = table && !panelOpen, padding = phone ? { top: 124, bottom: strip + (selected ? (selected.name.length > 30 ? 285 : 260) : 200), left: 36, right: 36 } : { top: 90, bottom: strip + (beside || (panelOpen && selected) ? 40 : 210), left: beside ? 560 : 80, right: (panelOpen ? panel.size : 0) + 90 };
  const counts = dataset?.summary.counts, hovered = items.find(item => item.index === hoveredIndex);
  // The command menu holds a short list of matches, so a file with thousands of features opens it just as fast.
  const matches = useMemo(() => { const words = asked.trim().toLowerCase().split(/\s+/).filter(Boolean), found = []; for (const item of items) { if (words.every(word => item.text.includes(word))) found.push(item); if (found.length === 40) break; } return found; }, [items, asked]);
  const [noteSeen, setNoteSeen] = useState(null), [refit, setRefit] = useState(0), fitAll = () => { if (sketch) fit(); else setRefit(now => now + 1); };
  const groups = [
    { heading: 'Features', short: 5, items: matches.map(item => ({ id: `feature-${item.index}`, label: item.name, terms: asked, detail: item.planar != null ? compact(item.planar, item.unit) : item.layer, icon: <span style={{ '--c': colours[item.layer], display: 'grid' }}><Thumb item={item} mark={marks[item.layer]} width={26} height={26} pad={2} /></span>, run: () => work.reveal(item) })) },
    { heading: 'View', items: open ? [
      { id: 'fit', label: 'Fit all features', icon: <ArrowsOutSimple />, run: fitAll },
      selected && { id: 'clear', label: 'Clear the selection', icon: <X />, keys: 'Esc', run: fit },
      { id: 'details', label: details ? 'Hide details' : 'Show details', icon: <SidebarSimple mirrored />, keys: 'I', run: () => setDetails(!details) },
      { id: 'colour', label: colourBy === 'layer' ? 'Colour by difference' : 'Colour by category', icon: <StackSimple />, keys: 'D', run: () => setColourBy(colourBy === 'layer' ? 'difference' : 'layer') },
      { id: 'table', label: 'Open the data table', icon: <Table />, keys: 'T', run: () => { setExplorer(true); setView('table'); } },
      { id: 'explorer', label: explorer ? 'Hide the Feature Explorer' : 'Show the Feature Explorer', icon: <Rows />, keys: 'E', run: () => setExplorer(!explorer) },
      ...ground.options.filter(item => item.key !== ground.base && !sketch).map(item => ({ id: `ground-${item.key}`, label: `Map: ${item.label.toLowerCase()}`, detail: item.detail, icon: <StackSimple />, run: () => chooseGround(item.key) })),
      ['satellite', 'relief'].includes(ground.base) && !sketch && { id: 'terrain', label: look.solid ? 'Lay the map flat' : 'Raise the terrain', icon: <Mountains />, run: () => setLook({ ...look, solid: !look.solid }) },
    ].filter(Boolean) : [] },
    { heading: 'File', items: [{ id: 'open', label: 'Open a file', icon: <FileArrowUp />, run: choose }, ...SAMPLES.map(item => ({ id: item.key, label: `Open ${item.title}`, detail: item.detail, icon: <FolderOpen />, run: () => work.sample(item.key) })), ...(open ? EXPORTS.map(item => ({ id: `save-${item.key}`, label: `Download ${item.label.toLowerCase()}`, detail: item.format, icon: <DownloadSimple />, run: () => work.download(item.key) })) : [])] },
  ];
  const detail = open && <Details work={work} onClose={() => setDetails(false)} phone={phone} step={step} colourOf={colourOf} />;
  const credit = sketch ? '' : !open || ground.base === 'satellite' ? (narrow ? ATTRIBUTION_SHORT : ATTRIBUTION) : ground.drawn ? '© OpenStreetMap contributors, Overture Maps Foundation' : CREDITS[ground.base] || '';

  return <Tips><MarkDefs /><div className="app" data-open={open || undefined} data-panel={panelOpen || undefined} data-table={table || undefined} style={{ '--panel': `${panel.size}px`, '--strip': `${strip}px` }}>
    <input ref={input} type="file" hidden aria-label="Choose a geographic file" accept=".kml,.kmz,.zip,.geojson" onChange={event => { work.upload(event.target.files[0]); event.target.value = ''; }} />
    <ReliefMap ground={ground} start={!open} items={items} shown={work.filtering ? rows : items} fileId={dataset?.metadata.id} selected={selected} hoveredIndex={hoveredIndex} hidden={hidden} colourBy={colourBy} colours={colours} marks={marks} padding={padding} calm={calm} light={light} noGl={sketch} look={shownLook} refit={refit} mapRef={map} onReady={ready} onSlow={() => { if (!light && !recall('slow-seen')) setSlow(true); }}
      onSelect={index => { if (open) select(index); }} onHover={(index, point) => { hover(index); setPointer(index != null && point ? point : null); }} />
    <div className="scrim" aria-hidden="true" />

    <header className="top">
      <Menu.Root>
        <Menu.Trigger className="brand"><Mark /><span>GeoInsight</span><CaretDown weight="bold" className="caret" /></Menu.Trigger>
        <Menu.Portal><Menu.Positioner sideOffset={8} align="start" className="over"><Menu.Popup className="pop tools">
          {TOOLS.map(({ key, label, detail: text, icon: Icon }) => <Menu.Item key={key} disabled={key !== 'measure'} className="tool"><Icon /><span><b>{label}</b><small>{text}</small></span>{key === 'measure' && <Check weight="bold" />}</Menu.Item>)}
          <p className="pop-note">This prototype covers Measure only.</p>
        </Menu.Popup></Menu.Positioner></Menu.Portal>
      </Menu.Root>
      {open && <Menu.Root>
        <Menu.Trigger className="file"><span>{dataset.metadata.filename}</span><CaretDown weight="bold" className="caret" /></Menu.Trigger>
        <Menu.Portal><Menu.Positioner sideOffset={8} align="start" className="over"><Menu.Popup className="pop files">
          <Menu.Item className="line" onClick={choose}><FileArrowUp />Open another file</Menu.Item>
          <Menu.Separator className="rule" />
          <Menu.Group><Menu.GroupLabel className="pop-head">Samples</Menu.GroupLabel>{SAMPLES.map(item => <Menu.Item key={item.key} className="line" onClick={() => work.sample(item.key)}><FolderOpen /><span>{item.title}</span>{dataset.key === item.key && <Check weight="bold" />}</Menu.Item>)}</Menu.Group>
          <Menu.Separator className="rule" />
          <Menu.Item className="line" onClick={() => { setDetails(false); work.close(); }}><X />Close this file</Menu.Item>
        </Menu.Popup></Menu.Positioner></Menu.Portal>
      </Menu.Root>}
      <span className="gap" />
      <button type="button" className="search" onClick={() => setCommand(true)} aria-label="Search and commands"><MagnifyingGlass weight="bold" /><span>Search</span><kbd><CommandIcon />K</kbd></button>
      {open && <Menu.Root>
        <Menu.Trigger className="solid"><DownloadSimple weight="bold" /><span>Export</span></Menu.Trigger>
        <Menu.Portal><Menu.Positioner sideOffset={8} align="end" className="over"><Menu.Popup className="pop exports">{EXPORTS.map(item => <Menu.Item key={item.key} className="export" onClick={() => work.download(item.key)}><span><b>{item.label}</b><small>{item.detail}</small></span><em>{item.format}</em></Menu.Item>)}</Menu.Popup></Menu.Positioner></Menu.Portal>
      </Menu.Root>}
    </header>

    {open && <nav className="controls" aria-label="Map controls">
      <Popover.Root>
        <Popover.Trigger className="tool-button"><StackSimple /><span>Map layers</span></Popover.Trigger>
        <Popover.Portal><Popover.Positioner side="left" align="start" sideOffset={10} collisionPadding={12} className="over"><Popover.Popup className="pop layers">
          {!sketch && <><p className="pop-head">Background map</p><div className="grounds" role="radiogroup" aria-label="Map">{ground.options.map(item => <button key={item.key} type="button" role="radio" aria-checked={ground.base === item.key} onClick={() => chooseGround(item.key)}><b>{item.label}</b><small>{ground.lost === item.key ? (ground.drawn ? 'Saved copy of this area' : 'Not available here') : item.detail}</small></button>)}</div></>}
          <p className="pop-head">Colour features by</p>
          <Choice label="Colour features by" value={colourBy} onChange={setColourBy} options={[['layer', 'Category'], ['difference', 'Difference']]} />
          {colourBy === 'difference' && <div className="ramp"><i style={{ background: `linear-gradient(90deg, ${RAMP.join(',')})` }} /><span>0%</span><span>{fixed(-worst, 4).replace('-', '−')}%</span></div>}
          <p className="pop-head">Layers</p>
          <div className="layer-rows">{layers.map(layer => <Row key={layer.name} on={!hidden.has(layer.name)} onClick={() => work.toggleLayer(layer.name)}>{colourBy === 'layer' && <i className="swatch" data-kind={layer.kind} data-mark={marks[layer.name]} style={{ '--c': colours[layer.name] }} />}<span>{layer.name}</span><small>{num(layer.count)}</small></Row>)}</div>
          {!sketch && ground.base !== 'streets' && <hr className="rule" />}
          {!sketch && ['satellite', 'relief'].includes(ground.base) && <Row on={look.solid} onClick={() => setLook({ ...look, solid: !look.solid })}><span>Raised terrain, {height} times height</span></Row>}
          {colourBy === 'layer' && ground.base === 'satellite' && !sketch && <Row on={look.ground === 'quiet'} onClick={() => setLook({ ...look, ground: look.ground === 'quiet' ? 'natural' : 'quiet' })}><span>Dim the imagery</span></Row>}
          {!sketch && ['satellite', 'plain'].includes(ground.base) && <Row on={look.names} onClick={() => setLook({ ...look, names: !look.names })}><span>{ground.base === 'plain' ? 'Degree labels' : 'Place names'}</span></Row>}
          {!sketch && <Row on={light} onClick={() => { setLight(!light); setLook({ ...look, solid: light }); }}><span>Lighter map for slow devices</span></Row>}
        </Popover.Popup></Popover.Positioner></Popover.Portal>
      </Popover.Root>
      {!sketch && !phone && ['satellite', 'relief'].includes(ground.base) && <button type="button" className="tool-button" aria-pressed={look.solid} onClick={() => setLook({ ...look, solid: !look.solid })}><Mountains /><span>3D terrain</span></button>}
      {!sketch && !phone && <Tip label="Turn the map so north is at the top" side="left"><button type="button" className="tool-button" aria-label="North up" onClick={() => map.current?.easeTo({ bearing: 0, duration: calm ? 0 : 500 })}><Compass style={{ rotate: `${-bearing}deg` }} /><span>North up</span></button></Tip>}
      <Tip label="Bring every feature into view" side="left"><button type="button" className="tool-button" aria-label="Fit features" onClick={fitAll}><ArrowsOutSimple /><span>Fit features</span></button></Tip>
      {!sketch && !phone && <span className="pair"><Tip label="Zoom out"><button type="button" onClick={() => map.current?.zoomOut()}><Minus /></button></Tip><Tip label="Zoom in"><button type="button" onClick={() => map.current?.zoomIn()}><Plus /></button></Tip></span>}
    </nav>}

    {hovered && pointer && !phone && hovered !== selected && <div className="hover-label" style={{ translate: `${pointer.x}px ${pointer.y}px` }}><b dir="auto">{hovered.name}</b>{hovered.planar != null && <span>{compact(hovered.planar, hovered.unit)}</span>}</div>}

    <main className="stage">
      {!open ? <section className="caption start">
        <h1>Measure land from the files you already have.</h1>
        <p>Open a KML, KMZ, GeoJSON or zipped Shapefile. Every area and length is measured twice, planar on a flat map grid and geodesic on the curved earth, so you can see how far they differ.</p>
        {busy ? <div className="working" role="status"><span className="bar" /><b>{busy.filename}</b><span>{busy.stage}</span><button type="button" className="text" onClick={work.cancel}>Cancel</button></div>
          : <div className="start-actions"><button type="button" className="solid big" onClick={choose}><FileArrowUp weight="bold" />Choose a file</button><span>{phone ? 'Up to 10 MB' : 'or drop one anywhere on the page, up to 10 MB'}</span></div>}
      </section> : selected ? !panelOpen && <Caption item={selected} method={method} setMethod={setMethod} units={units} setUnit={(kind, key) => setUnits({ ...units, [kind]: key })} onDetails={() => setDetails(true)} /> : <section className="caption">
        <h1 dir="auto">{SAMPLES.find(item => item.key === dataset.key)?.title || dataset.metadata.filename.replace(/\.\w+$/, '')}</h1>
        <p>{items.length === 1 && counts.measured === 1 ? '1 feature measured' : `${num(counts.measured)} of ${num(items.length)} features measured`}{dataset.summary.totals.area_m2 > 0 && <>: <b>{compact(dataset.summary.totals.area_m2, 'm2')}</b> of area</>}{dataset.summary.totals.length_m > 0 && <> and <b>{compact(dataset.summary.totals.length_m, 'm')}</b> of lines</>}.</p>
        <div className="caption-actions">{flagged.length > 0 && <button type="button" className="alert" onClick={() => { work.setCategory(null); work.setAttention(flagged.length > 1); setExplorer(true); select(flagged[0].index); }}><Warning weight="fill" />{flagged.length === 1 ? '1 feature needs attention' : `${num(flagged.length)} features need attention`}</button>}
          {!panelOpen && <button type="button" className="text more" onClick={() => setDetails(true)}>About the file</button>}</div>
      </section>}
    </main>

    {open ? <Explorer work={work} view={view} setView={setView} open={explorer} setOpen={setExplorer} colourOf={colourOf} colours={colours} marks={marks} units={units} step={step} calm={calm} phone={phone} roomy={roomy} profile={profile} searchRef={search} onOpen={() => setDetails(true)} /> : <section className="strip samples" aria-label="Samples">
      {SAMPLES.map(item => <button key={item.key} type="button" className="sample" disabled={Boolean(busy)} onClick={() => work.sample(item.key)}><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">{SAMPLE_SHAPES[item.key].map((path, index) => <path key={index} d={path.d} data-line={path.line || undefined} />)}</svg><span><b>{item.title}</b><small>{item.detail}</small></span></button>)}
    </section>}

    {panelOpen && <aside className="panel" data-dragging={panel.dragging || undefined}><div className="grip" aria-label="Resize details" {...panel.handle} />{detail}</aside>}
    {phone && <Drawer.Root open={open && (details || view === 'table')} onOpenChange={next => { if (!next) { setDetails(false); setView('shapes'); } }}><Drawer.Portal><Drawer.Backdrop className="sheet-back" /><Drawer.Viewport className="sheet-view"><Drawer.Popup className="sheet"><span className="sheet-bar" /><Drawer.Content className="sheet-body">{details ? detail : open && <List work={work} colourOf={colourOf} marks={marks} units={units} onClose={() => setView('shapes')} />}</Drawer.Content></Drawer.Popup></Drawer.Viewport></Drawer.Portal></Drawer.Root>}

    <p className="credit">{open && !phone && <span>{work.live && dataset.live ? 'Live measurement. ' : 'Recorded result. '}</span>}{linked(credit)}</p>
    {open && busy && <div className="toast working" role="status"><span className="bar" /><b>{busy.filename}</b><span>{busy.stage}</span><button type="button" className="text" onClick={work.cancel}>Cancel</button></div>}
    {work.error && <div className="toast bad" role="alert"><WarningCircle weight="fill" /><p>{work.error}</p><button type="button" className="icon" aria-label="Dismiss" onClick={() => work.setError('')}><X /></button></div>}
    {work.notice && <div className="toast" role="status"><Check weight="bold" /><p>{work.notice}</p></div>}
    {ground.lost && open && !work.notice && noteSeen !== ground.key && <div className="ground-note" role="status"><p>{ground.why === 'policy' ? `This preview page is not allowed to contact ${ground.lost === 'relief' ? 'the terrain service' : 'OpenStreetMap'}` : `${ground.lost === 'relief' ? 'The terrain service' : 'OpenStreetMap'} could not be reached`}, so {ground.drawn ? 'this street map is drawn from OpenStreetMap data saved with the sample.' : 'the shapes are on a plain grid.'} Measurements are not affected.</p><button type="button" className="icon" aria-label="Dismiss note" onClick={() => setNoteSeen(ground.key)}><X /></button></div>}
    {slow && <div className="toast" role="status"><p>The map is drawing slowly on this device.</p><button type="button" className="text" onClick={() => { setLight(true); setLook({ ...look, solid: false }); setSlow(false); }}>Use a lighter map</button><button type="button" className="icon" aria-label="Keep the full map" onClick={() => { setSlow(false); remember('slow-seen', '1'); }}><X /></button></div>}
    {over && <div className="drop"><p>Drop to measure</p></div>}
    <CommandMenu open={command} onOpenChange={next => { setCommand(next); if (!next) setAsked(''); }} onQuery={setAsked} groups={groups} placeholder={open ? 'Find a feature or run a command' : 'Open a sample or run a command'} />
  </div></Tips>;
}
