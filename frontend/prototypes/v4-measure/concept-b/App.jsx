import { useCallback, useMemo, useRef, useState } from 'react';
import MapView from '../shared/MapView';
import { layerOf, useWorkspace } from '../shared/useWorkspace';
import { EXPORTS, SAMPLES } from '../shared/data';
import { ATTRIBUTION } from '../shared/basemap';
import { compact, dms, fixed, kindOf, nameOf, num, shapeOf, signed, thumbnail, unitOf, utmZone } from '../shared/geo';
import { FileButton, Icon, Menu, Sheet } from '../shared/ui';
import { PAGES, useFileDrop, useNarrow, useRowKeys, useScrollIntoView, useScrollReset } from '../shared/hooks';
import { symbol, symbolFor, theme } from './cartography';
import { composition, readFindings } from './findings';
import Profile from './Profile';

const TABS = [['findings', 'Findings'], ['features', 'Features'], ['evidence', 'Evidence']];
const BACKDROP = [['relief', 'Relief'], ['landcover', 'Land cover'], ['water', 'Water'], ['roads', 'Roads'], ['buildings', 'Buildings'], ['places', 'Place names']];

const Mark = ({ size = 34 }) => <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true"><path d="M4 24c5-1 7-8 13-8s8 5 13 4" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" /><path d="M4 30c6-1 8-7 13-7s8 4 13 3.500" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" opacity=".5" /><circle cx="17" cy="7.500" r="4" fill="#f5a400" /></svg>;

function Shape({ item, width = 34, height = 30 }) {
  const s = symbol(item), t = s.geometry === 'point' ? null : thumbnail(item.geometry, width, height, 2);
  return <svg width={width} height={height} className="shape" aria-hidden="true">{t ? <path d={t.d} fill={s.geometry === 'line' ? 'none' : s.color} fillOpacity=".3" stroke={s.color} strokeWidth="1.400" strokeLinejoin="round" /> : <circle cx={width / 2} cy={height / 2} r="4" fill={s.color} />}</svg>;
}

function Start({ ws, over }) {
  return <div className="page start">
    <h1>Measure a survey file and see how far to trust it</h1>
    <p className="lede">Areas and lengths come back by two methods, on the map, with the differences explained.</p>
    <div className="drop" data-over={over}><FileButton onFile={ws.upload} className="button primary large"><Icon name="upload" />Choose a file</FileButton><p>{over ? 'Drop it anywhere' : 'or drop it anywhere on this page'}</p></div>
    <p className="hint">KML, KMZ, GeoJSON or zipped Shapefile, up to 10 MiB.</p>
    <h2>Or explore a sample</h2>
    <ul className="choices">{SAMPLES.map(s => <li key={s.key}><button type="button" onClick={() => ws.sample(s.key)}><span><strong>{s.title}</strong>{s.detail}</span><Icon name="right" /></button></li>)}</ul>
    {ws.recent.length > 0 && <><h2>Recent</h2><ul className="choices">{ws.recent.slice(0, 3).map(r => <li key={r.id}><button type="button" onClick={() => ws.openRecent(r)}><span><strong>{r.filename}</strong>{r.features} feature{r.features === 1 ? '' : 's'}</span><Icon name="right" /></button></li>)}</ul></>}
  </div>;
}

function Composition({ title, total, parts, ws }) {
  return <div className="composition"><div className="composition-head"><h3>{title}</h3><strong>{total}</strong></div>
    <div className="stack">{parts.map(p => <button type="button" key={p.name} style={{ flexGrow: Math.max(p.share, 0.012), background: symbolFor(p.name, p.geometry).color }} aria-label={`${p.name}, ${Math.round(p.share * 100)} percent`} onMouseEnter={() => ws.focus(p.name)} onMouseLeave={() => ws.focus(null)} onClick={() => ws.showLayer(p.name)} />)}</div>
    <ul>{parts.map(p => <li key={p.name}><i style={{ background: symbolFor(p.name, p.geometry).color }} />{p.name}<b>{Math.round(p.share * 100)}%</b></li>)}</ul>
  </div>;
}

function Findings({ ws, focusIds, fit, narrow }) {
  const s = ws.dataset.summary, list = useMemo(() => readFindings(ws.dataset), [ws.dataset]);
  const areas = useMemo(() => composition(ws.items, 'm2'), [ws.items]), lengths = useMemo(() => composition(ws.items, 'm'), [ws.items]);
  return <div className="page">
    <h1>{s.counts.measured === s.feature_count ? s.feature_count === 1 ? 'The feature was measured' : `All ${s.feature_count} features were measured` : `${s.counts.measured} feature${s.counts.measured === 1 ? '' : 's'} measured${s.counts.failed ? `, ${s.counts.failed} could not be` : ''}`}</h1>
    {areas.length > 0 && <Composition title="Summed area" total={compact(s.totals.area_m2, 'm2')} parts={areas} ws={ws} />}
    {lengths.length > 0 && <Composition title="Summed length" total={compact(s.totals.length_m, 'm')} parts={lengths} ws={ws} />}
    <p className="hint">Planar values. Overlapping areas count twice.</p>
    {narrow && ws.items.length > 1 && <figure className="inline-profile"><h2>Difference by position, west to east</h2><Profile ws={ws} aligned={false} height={170} /></figure>}
    <h2>What stands out</h2>
    <ul className="findings">{list.map(f => <li key={f.key} data-tone={f.tone}><button type="button" onMouseEnter={() => focusIds(f.ids)} onMouseLeave={() => focusIds(null)} onFocus={() => focusIds(f.ids)} onBlur={() => focusIds(null)} onClick={() => f.open ? ws.pick(f.open) : fit(ws.items.filter(i => f.ids.includes(i.id)))}>
      {f.tone && <Icon name="warn" />}<span><strong>{f.title}</strong>{f.body}</span></button></li>)}</ul>
  </div>;
}

/** The feature outline with its planar/geodesic difference drawn at the same scale. */
function ToScale({ item }) {
  const W = 372, H = 206, t = thumbnail(item.geometry, W, 172, 16), s = symbol(item), m = item.measurement, d = Math.abs(item.geodesic_measurement.difference), isArea = m.type === 'area';
  const metres = isArea ? Math.sqrt(d) : d, px = metres * t.pxPerMetre, size = Math.max(px, 2);
  const length = metres < 1 ? `${num(metres * 100, 1)} cm` : `${num(metres, metres < 10 ? 1 : 0)} m`, short = isArea ? `${length} square` : length;
  return <figure className="to-scale"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Outline of ${nameOf(item)} with the difference drawn to scale`}>
    <path d={t.d} fill={isArea ? s.color : 'none'} fillOpacity=".16" stroke={s.color} strokeWidth={isArea ? 1.4 : 2} strokeLinejoin="round" />
    <text x={W - 32 - Math.max(11, size * 0.75)} y={H - 19} textAnchor="end">{short}</text><circle cx={W - 26} cy={H - 23} r={Math.max(11, size * 0.75)} fill="#fff" stroke="#6b4300" />
    <rect x={W - 26 - size / 2} y={H - 23 - (isArea ? size / 2 : 1.5)} width={size} height={isArea ? size : 3} fill="#c47f00" />
    </svg>
    <figcaption>{isArea ? `The whole difference is an area ${length} on each side. ` : `The whole difference is ${length}. `}{px < 2 ? 'At this scale it would be smaller than the dot shown.' : 'It is drawn to the same scale as the outline.'}</figcaption></figure>;
}

function Detail({ ws }) {
  const item = ws.selected, m = item.measurement, g = item.geodesic_measurement, unit = unitOf(m?.unit), at = item.evidence?.centroid_wgs84 || (kindOf(item.geometry_type) === 'point' && item.geometry?.coordinates);
  const attributes = Object.entries(item.properties || {}).filter(([k]) => !k.startsWith('_') && k.toLowerCase() !== 'name'), place = ws.rows.indexOf(item) + 1;
  return <div className="page detail">
    <div className="crumbs"><button type="button" className="back" onClick={() => ws.select(null)}><Icon name="left" />Back</button><span>{place} of {ws.rows.length}</span><button type="button" className="round" aria-label="Previous feature" onClick={() => ws.step(-1)}><Icon name="up" /></button><button type="button" className="round" aria-label="Next feature" onClick={() => ws.step(1)}><Icon name="down" /></button></div>
    <h1>{nameOf(item)}</h1><p className="lede">{layerOf(item)}, {/^\d+$/.test(item.id) ? `feature ${item.id}` : item.id}</p>
    {m && <><dl className="pair"><div><dt>Planar {m.type}</dt><dd>{fixed(m.value)}<small>{unit}</small></dd></div>{g && <div><dt>Geodesic {m.type}</dt><dd>{fixed(g.value)}<small>{unit}</small></dd></div>}</dl>
      {g && <p className="verdict"><strong>{signed(g.difference)} {unit}</strong> planar minus geodesic, or <strong>{signed(g.relative_difference_percent, 4)}%</strong></p>}
      {g && item.geometry && <ToScale item={item} />}</>}
    {item.status === 'FAILED' && <div className="alert"><Icon name="warn" /><div><strong>This feature could not be measured</strong><p>{item.error}</p>{shapeOf(item) && !item.geometry && <p>The map marks this position.</p>}<p>Correct the outline in the source file, then open the file again.</p></div></div>}
    {item.status === 'NOT_APPLICABLE' && <p className="verdict">Points have a position but no area or length.</p>}
    {item.warnings?.map(w => <div className="alert" key={w}><Icon name="warn" /><p>{w}</p></div>)}
    <h2>Position and method</h2>
    <dl className="facts">{at && <div><dt>{kindOf(item.geometry_type) === 'point' ? 'Position' : 'Centre'}</dt><dd>{dms(at[1], 'N', 'S')}, {dms(at[0], 'E', 'W')}</dd></div>}{item.evidence?.perimeter_m != null && <div><dt>Perimeter</dt><dd>{fixed(item.evidence.perimeter_m)} m planar{g?.perimeter_m != null && <>, {fixed(g.perimeter_m)} m geodesic</>}</dd></div>}<div><dt>Source CRS</dt><dd>{item.crs || 'Not given'}</dd></div>{item.measurement_crs && <div><dt>Measured in</dt><dd>{item.measurement_crs}{utmZone(item.measurement_crs) && `, UTM ${utmZone(item.measurement_crs).label}`}</dd></div>}</dl>
    {attributes.length > 0 && <><h2>From the source file</h2><dl className="facts">{attributes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd></div>)}</dl></>}
  </div>;
}

function Features({ ws }) {
  const box = useRef(null), keys = useRowKeys(ws.step, ws.select), widest = Math.max(1e-9, ...ws.items.map(i => Math.abs(i.geodesic_measurement?.relative_difference_percent || 0)));
  useScrollIntoView(ws.selected?.id, box);
  const head = (key, label, right) => <th scope="col" className={right ? 'n' : ''} aria-sort={ws.sort.key === key ? ws.sort.dir > 0 ? 'ascending' : 'descending' : 'none'}><button type="button" onClick={() => ws.sortBy(key)}>{label}{ws.sort.key === key && <Icon name={ws.sort.dir > 0 ? 'up' : 'down'} size={13} />}</button></th>;
  return <div className="features">
    <div className="filters"><label className="search"><Icon name="search" size={17} /><span className="sr">Search features</span><input type="search" placeholder="Search features" value={ws.query} onChange={e => ws.setQuery(e.target.value)} /></label>
      <label><span className="sr">Layer</span><select value={ws.filter} onChange={e => ws.setFilter(e.target.value)}><option value="all">All layers</option>{ws.layers.map(l => <option key={l.name}>{l.name}</option>)}</select></label><span className="shown">{ws.rows.length === ws.items.length ? `${ws.items.length} features` : `${ws.rows.length} of ${ws.items.length}`}</span></div>
    <div className="table-box" ref={box} tabIndex={0} onKeyDown={keys} aria-label="Feature table. Use the arrow keys to move between rows."><table><thead><tr>{head('name', 'Feature')}{head('planar', 'Planar', 1)}{head('geodesic', 'Geodesic', 1)}{head('percent', 'Difference', 1)}</tr></thead>
      <tbody>{ws.rows.map(item => { const m = item.measurement, g = item.geodesic_measurement, unit = unitOf(m?.unit), p = g?.relative_difference_percent;
        return <tr key={item.id} aria-selected={ws.selected?.id === item.id} data-hover={ws.hoveredId === item.id} onClick={() => ws.select(item.id)} onMouseEnter={() => ws.hover(item.id)} onMouseLeave={() => ws.hover(null)}>
          <td><div className="who"><Shape item={item} /><div><strong title={nameOf(item)}>{nameOf(item)}</strong><span>{layerOf(item)}, {item.id}</span></div></div></td>
          {m ? <><td className="n">{fixed(m.value)} <i>{unit}</i></td><td className="n">{g ? <>{fixed(g.value)} <i>{unit}</i></> : 'n/a'}</td><td className="n diff">{g ? <><span>{signed(p, 4)}%</span><svg width="72" height="5" viewBox="0 0 72 5" preserveAspectRatio="none" aria-hidden="true"><rect width="72" height="5" rx="1" className="track" /><rect x={72 - Math.abs(p) / widest * 72} width={Math.abs(p) / widest * 72} height="5" rx="1" className="fill" /></svg></> : ''}</td></> : <td colSpan="3" className="none" data-bad={item.status === 'FAILED'}>{item.status === 'FAILED' ? 'Could not be measured' : 'Point, nothing to measure'}</td>}
        </tr>; })}</tbody></table>
      {!ws.rows.length && <div className="no-rows"><p>No features match.</p><button type="button" className="button" onClick={() => { ws.setQuery(''); ws.setFilter('all'); ws.showLayer(null); }}>Clear filters</button></div>}</div>
  </div>;
}

function Evidence({ ws }) {
  const m = ws.dataset.metadata, crs = [...new Set(ws.items.map(i => i.measurement_crs).filter(Boolean))], zone = utmZone(crs[0]);
  return <div className="page">
    <h1>How these numbers were made</h1>
    <ol className="chain"><li><strong>Read from {m.filename}</strong><p>{m.feature_count} feature{m.feature_count === 1 ? '' : 's'} in {m.crs || 'an unknown coordinate system'}.</p></li>
      <li><strong>Projected to {crs.length > 1 ? `${crs.length} coordinate systems` : crs[0] || 'no projection'}</strong><p>{zone ? `UTM zone ${zone.label}. ` : ''}Planar areas and lengths are measured on this flat grid.</p></li>
      <li><strong>Compared on the WGS84 ellipsoid</strong><p>Geodesic values follow the curved surface. The two methods answer slightly different questions, so a small gap is normal.</p></li></ol>
    <h2>File fingerprint</h2><p className="hint">SHA-256 of the original upload. The same file always gives the same value.</p><code>{m.sha256.match(/.{8}/g).map((part, i) => <span key={i}>{part}</span>)}</code>
    <h2>Downloads</h2><ul className="choices">{EXPORTS.map(e => <li key={e.key}><button type="button" onClick={() => ws.download(e.key)}><span><strong>{e.label}, {e.format}</strong>{e.detail}</span><Icon name="download" /></button></li>)}</ul>
    <p className="hint">This is a summary of stored results. It is not an independent survey certificate.</p>
  </div>;
}

function Legend({ ws, show, setShow, fit }) {
  return <div className="legend"><ul>{ws.layers.map(l => { const s = symbolFor(l.name, l.geometry), on = !ws.hidden.has(l.name); return <li key={l.name} onMouseEnter={() => on && ws.focus(l.name)} onMouseLeave={() => ws.focus(null)}>
      <button type="button" className="legend-row" role="switch" aria-checked={on} aria-label={`Show ${l.name}`} onClick={() => ws.toggleLayer(l.name)}><i data-shape={s.geometry} style={{ '--c': s.color }} /><span>{l.name}</span><b>{l.count}</b><Icon name={on ? 'eye' : 'hide'} size={16} /></button>
      <button type="button" className="legend-fit" aria-label={`Zoom to ${l.name}`} title={`Zoom to ${l.name}`} onClick={() => fit(ws.items.filter(i => layerOf(i) === l.name))}><Icon name="target" size={16} /></button></li>; })}</ul>
    <details><summary>Base map<Icon name="up" size={15} /></summary><div className="backdrop">{BACKDROP.map(([k, label]) => <label key={k}><input type="checkbox" checked={show[k] !== false} onChange={() => setShow({ ...show, [k]: show[k] === false })} />{label}</label>)}</div></details></div>;
}

export default function App() {
  const base = useWorkspace(), narrow = useNarrow(), map = useRef(null), profile = useRef(null);
  const [tab, setTab] = useState('findings'), [show, setShow] = useState({}), [focused, setFocused] = useState(null), [level, setLevel] = useState(0), [legends, setLegends] = useState({ map: true, table: false });
  const over = useFileDrop(base.upload);
  const fit = list => map.current?.fit(list, { animate: true });
  const focusIds = ids => setFocused(ids && new Set(ids));
  const select = id => { base.select(id); setFocused(null); if (narrow && id && level === 2) setLevel(1); };
  const ws = { ...base, pick: select, focus: name => focusIds(name && base.items.filter(i => layerOf(i) === name).map(i => i.id)), showLayer: name => { base.layers.forEach(l => { const hide = Boolean(name) && l.name !== name && !(base.hidden.size === base.layers.length - 1 && !base.hidden.has(name)); if (hide !== base.hidden.has(l.name)) base.toggleLayer(l.name); }); } };
  const callout = useCallback(item => [nameOf(item), item.measurement ? compact(item.measurement.value, item.measurement.unit) : item.status === 'FAILED' ? 'Not measured' : 'Point'], []);
  const wide = tab === 'features' && base.dataset && !narrow;
  const legendKey = wide ? 'table' : 'map', legend = legends[legendKey], setLegend = on => setLegends({ ...legends, [legendKey]: on });
  const inset = useMemo(() => narrow ? [level === 0 ? 40 : 100, 0, level === 0 ? 150 : Math.round((innerHeight - 54) / 2), 0] : [30, 20, 10, legend ? 236 : 20], [narrow, legend, level]);
  const other = label => () => ws.setNotice(`${label} is not part of this prototype`);

  const page = ws.selected && !wide ? 'detail' : `${tab}${legend}`, column = useScrollReset(page);
  const body = !ws.dataset ? <Start ws={ws} over={over} /> : ws.selected && !wide ? <Detail ws={ws} /> : tab === 'findings' ? <Findings key="f" ws={ws} focusIds={focusIds} fit={fit} narrow={narrow} /> : tab === 'features' ? <Features ws={narrow ? { ...ws, select: id => { select(id); setLevel(1); } } : ws} /> : <Evidence ws={ws} />;
  const tabs = <div className="tabs" role="tablist">{TABS.map(([k, label]) => <button type="button" role="tab" key={k} aria-selected={tab === k} onClick={() => { setTab(k); if (k !== 'features' || narrow) ws.select(null); setFocused(null); if (narrow && level === 0) setLevel(1); }}>{label}</button>)}</div>;
  const status = ws.live === null ? null : ws.live ? 'Live API' : 'Recorded API results';
  const exports = <Menu align="end" className="button" label={<><Icon name="download" size={17} />Export</>}>{close => <ul className="menu-list">{EXPORTS.map(e => <li key={e.key}><button type="button" onClick={() => { ws.download(e.key); close(); }}><strong>{e.label}, {e.format}</strong><span>{e.detail}</span></button></li>)}</ul>}</Menu>;
  const messages = <>
    <div className="toast" data-open={Boolean(ws.notice)} role="status">{ws.notice}</div>
    {ws.error && <div className="error" role="alert"><Icon name="warn" /><p>{ws.error}</p><button type="button" className="round" aria-label="Dismiss message" onClick={() => ws.setError('')}><Icon name="close" /></button></div>}
  </>;
  const stage = <div className="stage"><MapView ref={map} theme={theme} symbol={symbol} items={ws.items} hidden={ws.hidden} dimmed={focused} selected={ws.selected} hoveredId={ws.hoveredId} show={show} inset={inset} motion="fly" callout={callout} onSelect={select} onHover={ws.hover} onView={m => profile.current?.follow(m)} />
    <div className="map-tools"><button type="button" aria-label="Zoom in" onClick={() => map.current.zoom(1)}><Icon name="plus" /></button><button type="button" aria-label="Zoom out" onClick={() => map.current.zoom(-1)}><Icon name="minus" /></button><button type="button" aria-label="Show all features" title="Show all features" disabled={!ws.dataset} onClick={() => fit(ws.items)}><Icon name="fit" /></button><button type="button" aria-label="Layers" title="Layers" aria-pressed={Boolean(ws.dataset) && legend} disabled={!ws.dataset} onClick={() => setLegend(!legend)}><Icon name="layers" /></button></div>
    {ws.dataset && legend && !narrow && <Legend ws={ws} show={show} setShow={setShow} fit={fit} />}
    <small className="credit">{ATTRIBUTION}</small>
    {ws.busy && <div className="busy" role="status">{ws.busy}<span /></div>}{over && <div className="veil">Drop to measure this file</div>}
    {!narrow && messages}
  </div>;

  if (narrow) return <div className="app phone">
    <header className="phone-top"><Menu align="start" className="round" aria-label="Pages" label={<Icon name="menu" size={21} />}>{close => <ul className="menu-list">{PAGES.map(([k, label]) => <li key={k}><button type="button" aria-current={k === 'measure' ? 'page' : undefined} onClick={() => { close(); if (k !== 'measure') other(label)(); }}><strong>{label}</strong></button></li>)}</ul>}</Menu><Mark size={26} /><b>GeoInsight</b>{ws.dataset && exports}</header>
    <div className="phone-main">{stage}<Sheet resetKey={page} level={ws.dataset ? level : 2} setLevel={setLevel} header={ws.dataset ? ws.selected ? <div className="peek"><strong>{nameOf(ws.selected)}</strong><span>{ws.selected.measurement ? `${fixed(ws.selected.measurement.value)} ${unitOf(ws.selected.measurement.unit)} planar` : ws.selected.status === 'FAILED' ? 'Could not be measured' : 'Point'}</span></div> : <div className="peek"><strong>{ws.dataset.summary.counts.measured} of {ws.items.length} measured</strong><span>{ws.dataset.metadata.filename}</span></div> : <div className="peek"><strong>Open a file</strong></div>}>
      {ws.dataset && !ws.selected && tabs}{legend === false && ws.dataset && !ws.selected && tab === 'findings' ? <Legend ws={ws} show={show} setShow={setShow} fit={fit} /> : body}
      {ws.dataset && !ws.selected && tab === 'evidence' && <div className="phone-actions"><span className="status">{status}</span><FileButton onFile={ws.upload} className="button primary">Open another file</FileButton><button type="button" className="button" onClick={ws.close}>Close file</button></div>}
    </Sheet>{messages}</div></div>;

  return <div className="app" data-wide={Boolean(wide)}>
    <nav className="rail" aria-label="Main"><span className="logo" title="GeoInsight"><Mark /></span>{PAGES.map(([k, label]) => <button type="button" key={k} aria-current={k === 'measure' ? 'page' : undefined} onClick={k === 'measure' ? undefined : other(label)}><Icon name={k} size={21} />{label}</button>)}</nav>
    <section className="column" aria-label="Results">
      <header>{ws.dataset ? <><div className="file"><strong title={ws.dataset.metadata.filename}>{ws.dataset.metadata.filename}</strong><span>{status}</span></div><div className="actions"><FileButton onFile={ws.upload} className="button"><Icon name="open" size={17} />Open</FileButton><button type="button" className="round" aria-label="Close file" title="Close file" onClick={ws.close}><Icon name="close" size={17} /></button></div><div className="tab-row">{tabs}{exports}</div></> : <div className="file"><strong>GeoInsight</strong><span>{status}</span></div>}</header>
      <div className="column-body" ref={column}>{body}</div>
    </section>
    <main className="canvas">{stage}{ws.dataset && <section className="profile-panel" aria-label="Difference by position"><header><h2>Planar minus geodesic, below each feature</h2><p><i className="dot" />Area<i className="diamond" />Length<i className="dash" />Expected from the UTM grid</p></header><Profile ref={profile} ws={ws} dimmed={focused} /></section>}</main>
  </div>;
}
