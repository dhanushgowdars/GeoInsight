import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import { Drawer } from '@base-ui/react/drawer';
import { ArrowsOutSimple, CaretDown, Check, Command as CommandIcon, Compass, DownloadSimple, FileArrowUp, FolderOpen, MagnifyingGlass, Minus, Mountains, Plus, SidebarSimple, StackSimple, WarningCircle, X } from '@phosphor-icons/react';
import { EXPORTS, SAMPLES } from '../../v4-measure/shared/data';
import { compact, fixed, num, unitOf } from '../../v4-measure/shared/geo';
import { SurveyMap } from '../shared/SurveyMap';
import { ATTRIBUTION, ATTRIBUTION_SHORT } from '../shared/ground';
import { CommandMenu, Differing, Outline, Tip, Tips } from '../shared/parts';
import { TOOLS } from '../shared/tools';
import { useCalm, useDrop, useMedia, usePhone, useResize, useShortcuts } from '../shared/hooks';
import { useWorkspace } from '../shared/useWorkspace';
import { SAMPLE_SHAPES } from '../shared/sampleShapes';
import { COLOURS, RAMP, theme } from './theme';
import { Details } from './Details';
import { Mark } from './Logo';
import { Strip } from './Strip';

const START_LOOK = { ground: 'natural', solid: true, names: false };
const mix = (a, b, t) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join(' ')})`;
const rampAt = (percent, worst) => { const t = Math.min(Math.abs(percent) / worst, 1); return t < 0.5 ? mix(RAMP[0], RAMP[1], t * 2) : mix(RAMP[1], RAMP[2], t * 2 - 1); };

function Choice({ label, value, options, onChange }) {
  return <div className="choice" role="radiogroup" aria-label={label}>{options.map(([key, text]) => <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(key)}>{text}</button>)}</div>;
}

function Row({ on, onClick, children }) { return <button type="button" className="toggle-row" role="switch" aria-checked={on} onClick={onClick}>{children}<span className="switch" aria-hidden="true" /></button>; }

export function App() {
  const work = useWorkspace(), { dataset, items, layers, rows, busy, selected, select, hoveredId, hover, hidden } = work;
  const phone = usePhone(), narrow = useMedia('(max-width: 1600px)'), calm = useCalm(), map = useRef(null), instant = useRef(false), input = useRef(null);
  const [command, setCommand] = useState(false), [details, setDetails] = useState(false), [method, setMethod] = useState('flat'), [colourBy, setColourBy] = useState('layer');
  const [look, setLook] = useState({ ground: 'natural', solid: true, names: true }), [pointer, setPointer] = useState(null), [bearing, setBearing] = useState(0);
  const panel = useResize('geoinsight:v4-relief:panel', { initial: 392, min: 320, max: 620, side: -1, collapseBelow: 220, onCollapse: () => setDetails(false) });
  const choose = useCallback(() => input.current?.click(), []), over = useDrop(work.upload);
  const worst = useMemo(() => Math.max(...items.map(item => Math.abs(item.percent ?? 0)), 1e-9), [items]);
  const eastward = useMemo(() => rows.filter(item => item.centre).sort((a, b) => a.centre[0] - b.centre[0]), [rows]);
  const step = useCallback(by => { if (!eastward.length) return; const at = eastward.findIndex(item => item.id === selected?.id); instant.current = false; select(eastward[at < 0 ? (by > 0 ? 0 : eastward.length - 1) : (at + by + eastward.length) % eastward.length].id); }, [eastward, selected, select]);
  // While the visitor scrubs, the camera waits for the pointer to settle.
  const settle = useRef(0), pick = useCallback((item, soon) => { if (!item) return; hover(item.id); clearTimeout(settle.current); settle.current = setTimeout(() => select(item.id), soon ? 90 : 0); }, [hover, select]);
  const colourOf = item => colourBy === 'difference' && item.percent != null ? rampAt(item.percent, worst) : COLOURS[item.layer] || '#fff6e6';
  const fit = useCallback(() => select(null), [select]);
  const shortcuts = useMemo(() => ({ 'mod+k': () => setCommand(open => !open), '/': () => setCommand(true), arrowleft: () => step(-1), arrowright: () => step(1), escape: () => { select(null); work.setError(''); }, i: () => dataset && setDetails(open => !open), f: () => setMethod(now => now === 'flat' ? 'curved' : 'flat'), d: () => setColourBy(now => now === 'layer' ? 'difference' : 'layer') }), [step, select, work, dataset]);
  useShortcuts(shortcuts);

  // A slow drift over the landscape, only while no file is open.
  const resting = !dataset && !calm;
  const ready = useCallback(instance => { instance.on('rotate', () => setBearing(instance.getBearing())); setBearing(instance.getBearing()); }, []);
  useEffect(() => {
    if (!resting) return undefined;
    let frame, last = performance.now();
    const drift = now => { const m = map.current; if (m?.loaded() && !m.isMoving() && !document.hidden) m.setBearing(m.getBearing() + (now - last) * 0.0009); last = now; frame = requestAnimationFrame(drift); };
    frame = requestAnimationFrame(drift);
    return () => cancelAnimationFrame(frame);
  }, [resting]);

  // Imagery steps back when the colours carry the numbers.
  const shownLook = useMemo(() => !dataset ? START_LOOK : colourBy === 'difference' ? { ...look, ground: 'quiet' } : look, [dataset, look, colourBy]);
  const open = Boolean(dataset), panelOpen = open && details && !phone;
  const padding = phone ? { top: 84, bottom: 330, left: 36, right: 36 } : { top: 90, bottom: panelOpen && selected ? 190 : 330, left: 80, right: (panelOpen ? panel.size : 0) + 90 };
  const counts = dataset?.summary.counts, hovered = items.find(item => item.id === hoveredId), failed = items.filter(item => item.status === 'FAILED');
  const groups = [
    { heading: 'Features', short: 5, items: items.map(item => ({ id: item.id, label: item.name, detail: item.planar != null ? compact(item.planar, item.unit) : item.layer, icon: <Outline item={item} width={26} height={26} pad={2} />, run: () => { if (hidden.has(item.layer)) work.toggleLayer(item.layer); select(item.id); } })) },
    { heading: 'View', items: open ? [
      { id: 'fit', label: 'Show everything', icon: <ArrowsOutSimple />, keys: 'Esc', run: fit },
      { id: 'details', label: details ? 'Hide details' : 'Show details', icon: <SidebarSimple mirrored />, keys: 'I', run: () => setDetails(!details) },
      { id: 'colour', label: colourBy === 'layer' ? 'Colour by difference' : 'Colour by layer', icon: <StackSimple />, keys: 'D', run: () => setColourBy(colourBy === 'layer' ? 'difference' : 'layer') },
      { id: 'terrain', label: look.solid ? 'Lay the map flat' : 'Raise the terrain', icon: <Mountains />, run: () => setLook({ ...look, solid: !look.solid }) },
    ] : [] },
    { heading: 'File', items: [{ id: 'open', label: 'Open a file', icon: <FileArrowUp />, run: choose }, ...SAMPLES.map(item => ({ id: item.key, label: `Open ${item.title}`, detail: item.detail, icon: <FolderOpen />, run: () => work.sample(item.key) })), ...(open ? EXPORTS.map(item => ({ id: `save-${item.key}`, label: `Download ${item.label.toLowerCase()}`, detail: item.format, icon: <DownloadSimple />, run: () => work.download(item.key) })) : [])] },
  ];
  const detail = open && <Details work={work} method={method} setMethod={setMethod} onClose={() => setDetails(false)} phone={phone} colourOf={colourOf} />;

  return <Tips><div className="app" data-open={open || undefined} data-panel={panelOpen || undefined} style={{ '--panel': `${panel.size}px` }}>
    <input ref={input} type="file" hidden aria-label="Choose a geographic file" accept=".kml,.kmz,.zip,.geojson" onChange={event => { work.upload(event.target.files[0]); event.target.value = ''; }} />
    <SurveyMap theme={theme} items={items} fileId={dataset?.metadata.id} selected={selected} hoveredId={hoveredId} hidden={hidden} colourBy={colourBy} padding={padding} calm={calm} instant={instant} look={shownLook} mapRef={map} onReady={ready}
      onSelect={id => { if (open) select(id); }} onHover={(id, point) => { hover(id); setPointer(id && point ? point : null); }} label="Terrain map of the survey" />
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
      <button type="button" className="search" onClick={() => setCommand(true)} aria-label="Search and commands"><MagnifyingGlass weight="bold" /><span>{open ? 'Find a feature' : 'Search'}</span><kbd><CommandIcon />K</kbd></button>
      {open && <Menu.Root>
        <Menu.Trigger className="solid"><DownloadSimple weight="bold" /><span>Export</span></Menu.Trigger>
        <Menu.Portal><Menu.Positioner sideOffset={8} align="end" className="over"><Menu.Popup className="pop exports">{EXPORTS.map(item => <Menu.Item key={item.key} className="export" onClick={() => work.download(item.key)}><span><b>{item.label}</b><small>{item.detail}</small></span><em>{item.format}</em></Menu.Item>)}</Menu.Popup></Menu.Positioner></Menu.Portal>
      </Menu.Root>}
    </header>

    {open && <nav className="controls" aria-label="Map controls">
      <Popover.Root>
        <Tip label="Layers and view" side="left"><Popover.Trigger className="round"><StackSimple /></Popover.Trigger></Tip>
        <Popover.Portal><Popover.Positioner side="left" align="start" sideOffset={10} collisionPadding={12} className="over"><Popover.Popup className="pop layers">
          <Choice label="Colour by" value={colourBy} onChange={setColourBy} options={[['layer', 'By layer'], ['difference', 'By difference']]} />
          {colourBy === 'difference' && <div className="ramp"><i style={{ background: `linear-gradient(90deg, ${RAMP.join(',')})` }} /><span>0%</span><span>{fixed(-worst, 4).replace('-', '−')}%</span></div>}
          {layers.map(layer => <Row key={layer.name} on={!hidden.has(layer.name)} onClick={() => work.toggleLayer(layer.name)}>{colourBy === 'layer' && <i className="swatch" data-kind={layer.kind} style={{ '--c': COLOURS[layer.name] || '#fff6e6' }} />}<span>{layer.name}</span><small>{layer.items.length}</small></Row>)}
          <hr className="rule" />
          <Row on={look.solid} onClick={() => setLook({ ...look, solid: !look.solid })}><span>Raised terrain, 1.7 times height</span></Row>
          {colourBy === 'layer' && <Row on={look.ground === 'quiet'} onClick={() => setLook({ ...look, ground: look.ground === 'quiet' ? 'natural' : 'quiet' })}><span>Dim the imagery</span></Row>}
          <Row on={look.names} onClick={() => setLook({ ...look, names: !look.names })}><span>Place names</span></Row>
        </Popover.Popup></Popover.Positioner></Popover.Portal>
      </Popover.Root>
      <Tip label="Face north" side="left"><button type="button" className="round" onClick={() => map.current?.easeTo({ bearing: 0, duration: calm ? 0 : 500 })}><Compass style={{ rotate: `${-45 - bearing + 45}deg` }} /></button></Tip>
      <Tip label="Show everything" keys="Esc" side="left"><button type="button" className="round" onClick={() => { if (selected) fit(); else theme.move(map.current, { items, padding, instant: calm }); }}><ArrowsOutSimple /></button></Tip>
      <span className="pair"><Tip label="Zoom in" side="left"><button type="button" onClick={() => map.current?.zoomIn()}><Plus /></button></Tip><Tip label="Zoom out" side="left"><button type="button" onClick={() => map.current?.zoomOut()}><Minus /></button></Tip></span>
    </nav>}

    {hovered && pointer && !phone && hovered.id !== selected?.id && <div className="hover-label" style={{ translate: `${pointer.x}px ${pointer.y}px` }}><b>{hovered.name}</b>{hovered.planar != null && <span>{compact(hovered.planar, hovered.unit)}</span>}</div>}

    <main className="stage">
      {!open ? <section className="caption start">
        <h1>Measure land from the files you already have.</h1>
        <p>Open a KML, KMZ, GeoJSON or zipped Shapefile. Every area and length is measured twice, on the flat map grid and on the curved earth, so you can see where they part.</p>
        {busy ? <div className="working" role="status"><span className="bar" /><b>{busy.filename}</b><span>{busy.stage}</span><button type="button" className="text" onClick={work.cancel}>Cancel</button></div>
          : <div className="start-actions"><button type="button" className="solid big" onClick={choose}><FileArrowUp weight="bold" />Choose a file</button><span>{phone ? 'Up to 10 MB' : 'or drop one anywhere on the page, up to 10 MB'}</span></div>}
      </section> : selected ? !panelOpen && <section className="caption chosen" aria-live="polite">
        <h1>{selected.name}</h1>
        {selected.planar != null ? <>
          <p className="figure"><Differing value={method === 'flat' ? selected.planar : selected.geodesic} other={method === 'flat' ? selected.geodesic : selected.planar} /><span className="unit">{unitOf(selected.unit)}</span></p>
          <div className="compare"><Choice label="Method" value={method} onChange={setMethod} options={[['flat', 'On the flat grid'], ['curved', 'On the curved earth']]} /><p>{selected.difference === 0 ? 'Both methods agree.' : <>{method === 'flat' ? (selected.difference < 0 ? 'Smaller' : 'Larger') : (selected.difference < 0 ? 'Larger' : 'Smaller')} by <b>{num(Math.abs(selected.difference))} {unitOf(selected.unit)}</b>, or {fixed(Math.abs(selected.percent), 4)}%</>}</p></div>
        </> : selected.status === 'FAILED' ? <p className="note bad"><WarningCircle weight="fill" />Its outline crosses itself, so it has no reliable area. Fix the outline in the source file and open it again.</p> : <p className="note">This is a point. It marks a place and has no area or length.</p>}
        <button type="button" className="text more" onClick={() => setDetails(true)}>Full details</button>
      </section> : <section className="caption">
        <h1>{SAMPLES.find(item => item.key === dataset.key)?.title || dataset.metadata.filename.replace(/\.\w+$/, '')}</h1>
        <p>{items.length === 1 && counts.measured === 1 ? '1 feature measured' : `${num(counts.measured)} of ${num(items.length)} features measured`}{dataset.summary.totals.area_m2 > 0 && <>: <b>{compact(dataset.summary.totals.area_m2, 'm2')}</b> of area</>}{dataset.summary.totals.length_m > 0 && <> and <b>{compact(dataset.summary.totals.length_m, 'm')}</b> of lines</>}.</p>
        <div className="caption-actions">{failed.length > 0 && <button type="button" className="alert" onClick={() => select(failed[0].id)}><WarningCircle weight="fill" />{failed.length === 1 ? '1 feature could not be measured' : `${failed.length} features could not be measured`}</button>}
          {!panelOpen && <button type="button" className="text more" onClick={() => setDetails(true)}>Browse all features</button>}</div>
      </section>}
    </main>

    {open ? <Strip items={rows} selected={selected} hoveredId={hoveredId} onPick={pick} onHover={hover} onStep={step} colourOf={colourOf} /> : <section className="strip samples" aria-label="Samples">
      {SAMPLES.map(item => <button key={item.key} type="button" className="sample" disabled={Boolean(busy)} onClick={() => work.sample(item.key)}><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">{SAMPLE_SHAPES[item.key].map((path, index) => <path key={index} d={path.d} data-line={path.line || undefined} />)}</svg><span><b>{item.title}</b><small>{item.detail}</small></span></button>)}
    </section>}

    {panelOpen && <aside className="panel" data-dragging={panel.dragging || undefined}><div className="grip" aria-label="Resize details" {...panel.handle} />{detail}</aside>}
    {phone && <Drawer.Root open={open && details} onOpenChange={setDetails}><Drawer.Portal><Drawer.Backdrop className="sheet-back" /><Drawer.Viewport className="sheet-view"><Drawer.Popup className="sheet"><span className="sheet-bar" /><Drawer.Content className="sheet-body">{detail}</Drawer.Content></Drawer.Popup></Drawer.Viewport></Drawer.Portal></Drawer.Root>}

    <p className="credit">{open && !phone && <span>{work.live && dataset.live ? 'Live measurement. ' : 'Recorded result. '}</span>}{narrow ? ATTRIBUTION_SHORT : ATTRIBUTION}</p>
    {open && busy && <div className="toast working" role="status"><span className="bar" /><b>{busy.filename}</b><span>{busy.stage}</span><button type="button" className="text" onClick={work.cancel}>Cancel</button></div>}
    {work.error && <div className="toast bad" role="alert"><WarningCircle weight="fill" /><p>{work.error}</p><button type="button" className="icon" aria-label="Dismiss" onClick={() => work.setError('')}><X /></button></div>}
    {work.notice && <div className="toast" role="status"><Check weight="bold" /><p>{work.notice}</p></div>}
    {over && <div className="drop"><p>Drop to measure</p></div>}
    <CommandMenu open={command} onOpenChange={setCommand} groups={groups} placeholder={open ? 'Find a feature or run a command' : 'Open a sample or run a command'} />
  </div></Tips>;
}
