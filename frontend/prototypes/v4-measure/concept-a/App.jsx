import { useMemo, useRef, useState } from 'react';
import MapView from '../shared/MapView';
import { useWorkspace } from '../shared/useWorkspace';
import { EXPORTS, SAMPLES } from '../shared/data';
import { ATTRIBUTION } from '../shared/basemap';
import { dms, fixed, kindOf, nameOf, num, shapeOf, signed, toUtm, unitOf, utmZone } from '../shared/geo';
import { FileButton, Icon, Menu, Sheet } from '../shared/ui';
import { PAGES, useFileDrop, useNarrow, useRowKeys, useScrollIntoView } from '../shared/hooks';
import { layerOf } from '../shared/useWorkspace';
import { symbol, symbolFor, theme } from './cartography';
import Deviation from './Deviation';
import Frame from './Frame';

const BACKDROP = [['relief', 'Relief'], ['contours', 'Contours, 10 m'], ['landcover', 'Land cover'], ['water', 'Water'], ['roads', 'Roads'], ['buildings', 'Buildings'], ['places', 'Place names']];

const Mark = () => <svg className="mark" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M1 1h24v24H1z" fill="none" stroke="currentColor" strokeWidth="1.500" /><path d="M1 13h12V1M13 25V13h12" fill="none" stroke="currentColor" strokeWidth="1.500" /><path d="M1 1h12v12H1zM13 13h12v12H13z" fill="currentColor" /></svg>;

function Swatch({ layer }) {
  const s = symbolFor(layer.name, layer.geometry), common = { stroke: s.style.color, strokeWidth: Math.min(s.style.weight, 2.4), strokeDasharray: s.style.dashArray ? '3 2' : undefined };
  return <svg width="26" height="16" viewBox="0 0 26 16" aria-hidden="true">
    {s.geometry === 'polygon' ? <rect x="2" y="2" width="22" height="12" fill={s.style.fillColor} {...common} /> : s.geometry === 'line' ? <path d="M1 12 9 5l7 5 9-6" fill="none" {...common} /> : <circle cx="13" cy="8" r={layer.name === 'Not measured' ? 5.5 : 4.2} fill="#fff" {...common} />}
  </svg>;
}

function Toggle({ on, onChange, label, children, ...rest }) {
  return <button type="button" className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={onChange} {...rest}><span className="box">{on && <Icon name="check" size={13} />}</span>{children}</button>;
}

function Layers({ ws, show, setShow, fit }) {
  return <div className="layers">
    <h2>Survey layers</h2>
    {ws.layers.length ? <ul>{ws.layers.map(layer => <li key={layer.name}>
      <Toggle on={!ws.hidden.has(layer.name)} onChange={() => ws.toggleLayer(layer.name)} label={`Show ${layer.name}`}><Swatch layer={layer} /><span className="grow">{layer.name}</span></Toggle>
      <span className="count">{layer.count}</span>
      <button type="button" className="icon-button" aria-label={`Zoom to ${layer.name}`} title={`Zoom to ${layer.name}`} onClick={() => fit(ws.items.filter(item => layerOf(item) === layer.name))}><Icon name="fit" size={15} /></button>
    </li>)}</ul> : <p className="quiet">Layers appear here when a file is open.</p>}
    <h2>Base map</h2>
    <ul>{BACKDROP.map(([key, label]) => <li key={key}><Toggle on={show[key] !== false} onChange={() => setShow({ ...show, [key]: show[key] === false })}><span className="grow">{label}</span></Toggle></li>)}</ul>
  </div>;
}

function OpenPanel({ ws, over }) {
  return <div className="open-panel">
    <h1>Measure a survey file</h1>
    <p>Get areas and lengths by two methods, with the coordinate systems used and a record you can check.</p>
    <div className="drop" data-over={over}>
      <Icon name="upload" size={22} />
      <strong>{over ? 'Drop to measure' : 'Drop a file on the sheet'}</strong>
      <FileButton onFile={ws.upload} className="button primary">Choose file</FileButton>
      <span>KML, KMZ, GeoJSON or zipped Shapefile, up to 10 MiB</span>
    </div>
    <h2>Sample files</h2>
    <ul className="samples">{SAMPLES.map(sample => <li key={sample.key}><button type="button" onClick={() => ws.sample(sample.key)}><strong>{sample.title}</strong><span>{sample.detail}</span></button></li>)}</ul>
    {ws.recent.length > 0 && <><h2>Recent</h2><ul className="samples">{ws.recent.slice(0, 3).map(entry => <li key={`${entry.id}`}><button type="button" onClick={() => ws.openRecent(entry)}><strong>{entry.filename}</strong><span>{entry.features} feature{entry.features === 1 ? '' : 's'}</span></button></li>)}</ul></>}
  </div>;
}

function Row({ label, children }) { return <div><dt>{label}</dt><dd>{children}</dd></div>; }

function Inspector({ ws }) {
  const item = ws.selected;
  if (!item) {
    const s = ws.dataset.summary, t = s.totals, g = s.geodesic_totals;
    return <div className="inspector">
      <header><h2>All features</h2><p>Select a feature on the map or in the table to inspect it.</p></header>
      <table className="methods"><thead><tr><th /><th scope="col">Planar</th><th scope="col">Geodesic</th></tr></thead><tbody>
        {s.counts.polygons_measured > 0 && <tr><th scope="row">Area, m²</th><td>{fixed(t.area_m2, 1)}</td><td>{g.area_m2 == null ? 'n/a' : fixed(g.area_m2, 1)}</td></tr>}
        {s.counts.lines_measured > 0 && <tr><th scope="row">Length, m</th><td>{fixed(t.length_m, 1)}</td><td>{g.length_m == null ? 'n/a' : fixed(g.length_m, 1)}</td></tr>}
      </tbody></table>
      <p className="note">Totals add up single features. Overlapping areas count twice.</p>
      {ws.items.length > 1 && <><h3>Difference between the methods</h3><Deviation items={ws.items} onSelect={ws.select} /></>}
      <h3>How to read the two methods</h3>
      <p className="note"><b>Planar</b> is measured on the flat {s.source_crs && ws.items.find(i => i.measurement_crs)?.measurement_crs} projection. <b>Geodesic</b> follows the curved WGS84 ellipsoid. A small gap between them is normal and depends on distance from the central line of the projection.</p>
    </div>;
  }
  const m = item.measurement, g = item.geodesic_measurement, unit = unitOf(m?.unit), centre = item.evidence?.centroid_wgs84 || (kindOf(item.geometry_type) === 'point' && item.geometry?.coordinates);
  const attributes = Object.entries(item.properties || {}).filter(([key]) => !key.startsWith('_') && key.toLowerCase() !== 'name');
  return <div className="inspector">
    <header>
      <div className="stepper"><button type="button" className="icon-button" onClick={() => ws.step(-1)} aria-label="Previous feature"><Icon name="up" size={16} /></button><button type="button" className="icon-button" onClick={() => ws.step(1)} aria-label="Next feature"><Icon name="down" size={16} /></button><button type="button" className="icon-button" onClick={() => ws.select(null)} aria-label="Clear selection"><Icon name="close" size={16} /></button></div>
      <h2>{nameOf(item)}</h2>
      <p>{item.id}, {item.geometry_type}</p>
    </header>
    {m && <>
      <table className="methods"><thead><tr><th /><th scope="col">Planar</th><th scope="col">Geodesic</th></tr></thead><tbody>
        <tr className="lead"><th scope="row">{m.type === 'area' ? 'Area' : 'Length'}, {unit}</th><td>{fixed(m.value)}</td><td>{g ? fixed(g.value) : 'n/a'}</td></tr>
        {item.evidence?.perimeter_m != null && <tr><th scope="row">Perimeter, m</th><td>{fixed(item.evidence.perimeter_m)}</td><td>{g?.perimeter_m != null ? fixed(g.perimeter_m) : 'n/a'}</td></tr>}
      </tbody></table>
      {g && <><p className="difference"><span>Planar minus geodesic</span><strong>{signed(g.difference)} {unit}</strong><strong>{signed(g.relative_difference_percent, 4)}%</strong></p><Deviation item={item} items={ws.items} onSelect={ws.select} /></>}
    </>}
    {item.status === 'FAILED' && <div className="alert"><Icon name="warn" /><div><strong>Could not be measured</strong><p>{item.error}</p>{shapeOf(item) && !item.geometry && <p>The map marks this position.</p>}<p>Correct the outline in the source file, then open it again. The other features are not affected.</p></div></div>}
    {item.status === 'NOT_APPLICABLE' && <p className="note plain">Points have a position but no area or length.</p>}
    {item.warnings?.map(warning => <div className="alert" key={warning}><Icon name="warn" /><p>{warning}</p></div>)}
    <h3>Coordinates</h3>
    <dl><Row label="Source CRS">{item.crs || 'Not given'}</Row>{item.measurement_crs && <Row label="Measured in">{item.measurement_crs}{utmZone(item.measurement_crs) && `, UTM ${utmZone(item.measurement_crs).label}`}</Row>}
      {centre && <Row label={kindOf(item.geometry_type) === 'point' ? 'Position' : 'Centre'}>{dms(centre[1], 'N', 'S')}<br />{dms(centre[0], 'E', 'W')}</Row>}</dl>
    {attributes.length > 0 && <><h3>Source attributes</h3><dl>{attributes.map(([key, value]) => <Row key={key} label={key}>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</Row>)}</dl></>}
  </div>;
}

function TitleBlock({ ws }) {
  const m = ws.dataset.metadata, c = ws.dataset.summary.counts, crs = [...new Set(ws.items.map(i => i.measurement_crs).filter(Boolean))];
  return <section className="title-block" aria-label="File record">
    <div className="tb-name"><span>File</span><strong title={m.filename}>{m.filename}</strong></div>
    <div><span>Source CRS</span><strong>{m.crs || 'Unknown'}</strong></div>
    <div><span>Measured in</span><strong>{crs.length > 1 ? `${crs.length} systems` : crs[0] || 'None'}</strong></div>
    <div><span>Features</span><strong>{m.feature_count}</strong></div>
    <div><span>Measured</span><strong>{c.measured}</strong></div>
    <div data-bad={c.failed > 0}><span>Failed</span><strong>{c.failed}</strong></div>
    <div><span>Processed</span><strong>{new Date(m.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</strong></div>
    <div className="tb-hash"><span>SHA-256 fingerprint</span><code>{m.sha256.match(/.{8}/g).map((part, i) => <span key={i}>{part}</span>)}</code></div>
    <button type="button" onClick={() => ws.download('pdf')}><Icon name="download" size={15} />Survey PDF</button>
    <button type="button" onClick={() => ws.download('verification')}><Icon name="download" size={15} />Verification JSON</button>
  </section>;
}

const COLUMNS = [['id', 'ID'], ['name', 'Feature'], ['layer', 'Layer'], ['planar', 'Planar', 1], ['geodesic', 'Geodesic', 1], ['difference', 'Difference', 1], ['percent', '%', 1]];

function DataTable({ ws }) {
  const box = useRef(null), keys = useRowKeys(ws.step, ws.select);
  useScrollIntoView(ws.selected?.id, box);
  return <>
    <div className="table-bar">
      <h2>Features</h2>
      <label className="search"><Icon name="search" size={15} /><span className="sr">Search features</span><input type="search" placeholder="Search name, ID or attribute" value={ws.query} onChange={event => ws.setQuery(event.target.value)} /></label>
      <label className="select"><span className="sr">Layer</span><select value={ws.filter} onChange={event => ws.setFilter(event.target.value)}><option value="all">All layers</option>{ws.layers.map(layer => <option key={layer.name}>{layer.name}</option>)}</select></label>
      <span className="shown">{ws.rows.length === ws.items.length ? `${ws.items.length} row${ws.items.length === 1 ? '' : 's'}` : `${ws.rows.length} of ${ws.items.length} rows`}</span>
    </div>
    <div className="table-box" ref={box} tabIndex={0} onKeyDown={keys} aria-label="Feature table. Use the arrow keys to move between rows.">
      <table className="data"><thead><tr>{COLUMNS.map(([key, label, right]) => <th key={key} scope="col" className={right ? 'n' : ''} aria-sort={ws.sort.key === key ? ws.sort.dir > 0 ? 'ascending' : 'descending' : 'none'}><button type="button" onClick={() => ws.sortBy(key)}>{label}{ws.sort.key === key && <Icon name={ws.sort.dir > 0 ? 'up' : 'down'} size={12} />}</button></th>)}</tr></thead>
        <tbody>{ws.rows.map(item => {
          const m = item.measurement, g = item.geodesic_measurement, unit = unitOf(m?.unit);
          return <tr key={item.id} aria-selected={ws.selected?.id === item.id} data-hover={ws.hoveredId === item.id} data-bad={item.status === 'FAILED'} onClick={() => ws.select(item.id)} onMouseEnter={() => ws.hover(item.id)} onMouseLeave={() => ws.hover(null)}>
            <td>{item.id}</td><td className="name" title={nameOf(item)}>{nameOf(item)}</td><td>{layerOf(item)}</td>
            {m ? <><td className="n">{fixed(m.value)} <i>{unit}</i></td><td className="n">{g ? <>{fixed(g.value)} <i>{unit}</i></> : 'n/a'}</td><td className="n">{g ? signed(g.difference) : ''}</td><td className="n">{g ? signed(g.relative_difference_percent, 4) : ''}</td></>
              : <td colSpan="4" className="none">{item.status === 'FAILED' ? 'Not measured: invalid outline' : 'Point, nothing to measure'}</td>}
          </tr>;
        })}</tbody></table>
      {!ws.rows.length && <div className="no-rows"><p>No features match.</p><button type="button" className="button" onClick={() => { ws.setQuery(''); ws.setFilter('all'); ws.layers.forEach(l => ws.hidden.has(l.name) && ws.toggleLayer(l.name)); }}>Clear filters</button></div>}
    </div>
  </>;
}

function Readout({ innerRef, mode, setMode }) {
  return <div className="readout">
    <span ref={innerRef} className="coords">Move over the map for coordinates</span>
    <span className="scale" data-scale />
    <div className="segmented" role="group" aria-label="Grid"><button type="button" aria-pressed={mode === 'utm'} onClick={() => setMode('utm')}>UTM</button><button type="button" aria-pressed={mode === 'degrees'} onClick={() => setMode('degrees')}>Degrees</button></div>
  </div>;
}

export default function App() {
  const ws = useWorkspace(), narrow = useNarrow(), map = useRef(null), frame = useRef(null), coords = useRef(null), stage = useRef(null);
  const [show, setShow] = useState({ relief: true }), [grid, setGrid] = useState('utm'), [tab, setTab] = useState('inspect'), [level, setLevel] = useState(0), [tableOpen, setTableOpen] = useState(true);
  const over = useFileDrop(ws.upload), crs = ws.items.find(i => i.measurement_crs)?.measurement_crs, zone = utmZone(crs || 'EPSG:32643');
  const fit = list => map.current?.fit(list);
  const inset = useMemo(() => narrow ? [46, 0, level === 0 ? 150 : Math.round((innerHeight - 52) / 2), 0] : [0, 0, 0, 0], [narrow, level]);
  const mapGrid = grid === 'utm' && !narrow;

  const onView = m => {
    frame.current?.view(m);
    const bar = stage.current?.querySelector('.bar'); if (!bar) return;
    const y = m.getSize().y / 2, metres = m.distance(m.containerPointToLatLng([0, y]), m.containerPointToLatLng([100, y])) / 100;
    const length = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(v => v / metres < 150).pop() || 5;
    bar.style.width = `${length / metres}px`; bar.dataset.mid = length >= 2000 ? length / 2000 : length / 2; bar.dataset.end = length >= 1000 ? `${length / 1000} km` : `${length} m`; if (length >= 2000) bar.dataset.mid = `${length / 2000}`; else if (length >= 1000) bar.dataset.mid = '0.5';
    const scale = stage.current.parentElement.querySelector('[data-scale]'); if (scale) { const ratio = metres * 3779.5, unit = 10 ** Math.floor(Math.log10(ratio) - 1); scale.textContent = `1:${(Math.round(ratio / unit) * unit).toLocaleString('en-US')}`; }
  };
  const onCursor = (at, point) => {
    frame.current?.cursor(point || null);
    if (!coords.current) return;
    if (!at) { coords.current.textContent = 'Move over the map for coordinates'; return; }
    const [e, n] = toUtm(at.lng, at.lat, zone);
    coords.current.textContent = `${dms(at.lat, 'N', 'S')}  ${dms(at.lng, 'E', 'W')}    UTM ${zone.label}  ${num(Math.round(e))} E  ${num(Math.round(n))} N`.replaceAll('  ', '\u2002');
  };
  const pick = id => { ws.select(id); if (narrow && id) { setTab('inspect'); if (level === 2) setLevel(1); } };

  const mapStage = <div className="stage" ref={stage}>
    <div className="map-well"><MapView ref={map} theme={theme} symbol={symbol} items={ws.items} hidden={ws.hidden} selected={ws.selected} hoveredId={ws.hoveredId} show={show} grid={mapGrid} inset={inset} onSelect={pick} onHover={ws.hover} onView={onView} onCursor={onCursor} />
      <svg className="north" width="26" height="38" viewBox="0 0 26 38" aria-label="North is up"><path d="M13 13v24M13 13l-5 9M13 13l5 9" fill="none" stroke="currentColor" strokeWidth="1.500" /><text x="13" y="10" textAnchor="middle">N</text></svg>
      <div className="map-tools"><button type="button" onClick={() => map.current.zoom(1)} aria-label="Zoom in"><Icon name="plus" /></button><button type="button" onClick={() => map.current.zoom(-1)} aria-label="Zoom out"><Icon name="minus" /></button><button type="button" onClick={() => fit(ws.selected ? [ws.selected] : ws.items)} disabled={!ws.items.length} aria-label={ws.selected ? 'Zoom to selected feature' : 'Show all features'} title={ws.selected ? 'Zoom to selected feature' : 'Show all features'}><Icon name="fit" /></button></div>
      <div className="bar" aria-hidden="true"><i /><i /><i /><i /></div>
      <small className="credit">{ATTRIBUTION}</small>
    </div>
    {!narrow && <Frame ref={frame} mode={grid} crs={crs} />}
    {ws.busy && <div className="busy" role="status"><span className="run" />{ws.busy}</div>}
    {over && <div className="drop-veil">Drop to measure this file</div>}
  </div>;

  const exportMenu = <Menu label={<><Icon name="download" size={16} />Export</>} className="button" disabled={!ws.dataset}>{close => <ul className="menu-list">{EXPORTS.map(item => <li key={item.key}><button type="button" onClick={() => { ws.download(item.key); close(); }}><strong>{item.label}<em>{item.format}</em></strong><span>{item.detail}</span></button></li>)}</ul>}</Menu>;
  const source = ws.live === null ? null : <span className="source" data-live={ws.live} title={ws.live ? 'Files are measured by the GeoInsight API' : 'Showing responses recorded from the GeoInsight API'}>{ws.live ? 'Live API' : 'Recorded API results'}</span>;
  const other = label => () => ws.setNotice(`${label} is not part of this prototype`);
  const messages = <><div className="toast" data-open={Boolean(ws.notice)} role="status">{ws.notice}</div>{ws.error && <div className="error" role="alert"><Icon name="warn" /><p>{ws.error}</p><button type="button" className="icon-button" onClick={() => ws.setError('')} aria-label="Dismiss message"><Icon name="close" size={16} /></button></div>}</>;
  const hatch = <svg width="0" height="0" className="defs" aria-hidden="true"><defs>
    {[['ink', '#17324a', 6, 45, .5], ['rust', '#a85200', 5, -45, .7], ['selected', '#b8145f', 5, 45, .8]].map(([id, color, gap, angle, o]) => <pattern key={id} id={`hatch-${id}`} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}><rect width={gap} height={gap} fill={color} fillOpacity=".08" /><path d={`M0 0V${gap}`} stroke={color} strokeWidth="1.300" strokeOpacity={o} /></pattern>)}
    <pattern id="hatch-water" width="12" height="5" patternUnits="userSpaceOnUse"><rect width="12" height="5" fill="#1f6fa8" fillOpacity=".2" /><path d="M0 2.500h12" stroke="#1f6fa8" strokeWidth=".9" strokeOpacity=".6" /></pattern>
    <pattern id="hatch-tank" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#1f6fa8" fillOpacity=".42" /></pattern>
  </defs></svg>;

  if (narrow) return <div className="app phone">{hatch}
    <header className="top"><Menu align="start" className="icon-button" aria-label="Pages" label={<Icon name="menu" size={20} />}>{close => <ul className="menu-list pages">{PAGES.map(([key, label]) => <li key={key}><button type="button" aria-current={key === 'measure' ? 'page' : undefined} onClick={() => { close(); if (key !== 'measure') other(label)(); }}><strong>{label}</strong></button></li>)}</ul>}</Menu><span className="brand"><Mark />GeoInsight</span>{exportMenu}</header>
    <div className="phone-main">{mapStage}
      <Sheet resetKey={tab} level={ws.dataset ? level : 2} setLevel={setLevel} header={ws.dataset ? ws.selected ? <div className="peek"><strong>{nameOf(ws.selected)}</strong><span>{ws.selected.measurement ? <>{fixed(ws.selected.measurement.value)} {unitOf(ws.selected.measurement.unit)} planar</> : ws.selected.status === 'FAILED' ? 'Could not be measured' : 'Point'}</span></div> : <div className="peek"><strong>{ws.dataset.metadata.filename}</strong><span>{ws.dataset.summary.counts.measured} of {ws.items.length} features measured</span></div> : <div className="peek"><strong>Open a file</strong></div>}>
        {ws.dataset ? <><div className="tabs" role="tablist">{[['inspect', 'Inspect'], ['table', 'Table'], ['layers', 'Layers'], ['file', 'File']].map(([key, label]) => <button type="button" role="tab" aria-selected={tab === key} key={key} onClick={() => setTab(key)}>{label}</button>)}</div>
          {tab === 'inspect' && <Inspector ws={ws} />}{tab === 'table' && <div className="phone-table"><DataTable ws={{ ...ws, select: id => { ws.select(id); if (id) { setTab('inspect'); setLevel(1); } } }} /></div>}{tab === 'layers' && <Layers ws={ws} show={show} setShow={setShow} fit={list => { fit(list); setLevel(0); }} />}
          {tab === 'file' && <div className="phone-file"><TitleBlock ws={ws} />{source}<FileButton onFile={ws.upload} className="button primary">Open another file</FileButton><button type="button" className="button" onClick={ws.close}>Close file</button></div>}</> : <OpenPanel ws={ws} over={over} />}
      </Sheet>{messages}</div>
  </div>;

  return <div className="app" data-empty={!ws.dataset} data-table={tableOpen}>{hatch}
    <header className="top">
      <span className="brand"><Mark />GeoInsight</span>
      <nav aria-label="Main">{PAGES.map(([key, label]) => <button type="button" key={key} aria-current={key === 'measure' ? 'page' : undefined} onClick={key === 'measure' ? undefined : other(label)}>{label}</button>)}</nav>
      {source}
      <FileButton onFile={ws.upload} className="button"><Icon name="open" size={16} />Open file</FileButton>
      {exportMenu}
    </header>
    <aside className="left">{ws.dataset ? <Layers ws={ws} show={show} setShow={setShow} fit={fit} /> : <OpenPanel ws={ws} over={over} />}
      {ws.dataset && <button type="button" className="close-file" onClick={ws.close}>Close file</button>}</aside>
    <main className="centre">{mapStage}
      <Readout innerRef={coords} mode={grid} setMode={setGrid} />
      {ws.dataset && <section className="table-panel" aria-label="Feature table"><button type="button" className="table-toggle icon-button" onClick={() => setTableOpen(!tableOpen)} aria-expanded={tableOpen} aria-label={tableOpen ? 'Hide table' : 'Show table'} title={tableOpen ? 'Hide table' : 'Show table'}><Icon name={tableOpen ? 'down' : 'up'} size={16} /></button><DataTable ws={ws} /></section>}
      {messages}
    </main>
    {ws.dataset && <aside className="right"><Inspector ws={ws} /><TitleBlock ws={ws} /></aside>}
  </div>;
}
