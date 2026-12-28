import { Collapsible } from '@base-ui/react/collapsible';
import { ArrowLeft, CaretDown, CaretLeft, CaretRight, Warning, X } from '@phosphor-icons/react';
import { compact, dms, fixed, num } from '../../v4-measure/shared/geo';
import { Tip } from '../shared/parts';
import { Copy } from './Copy';
import { explain, gridOf } from './explain';
import { exact, share, symbol } from './units';

function Fold({ title, count, children, open }) {
  return <Collapsible.Root className="fold" defaultOpen={open}><Collapsible.Trigger><span>{title}{count != null && <small>{num(count)}</small>}</span><CaretDown weight="bold" /></Collapsible.Trigger><Collapsible.Panel className="fold-panel"><div>{children}</div></Collapsible.Panel></Collapsible.Root>;
}
const Facts = ({ rows }) => <dl className="facts">{rows.filter(row => row && row[1] != null && row[1] !== '').map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;
const place = point => point && <>{dms(point[1], 'N', 'S')}<br />{dms(point[0], 'E', 'W')}</>;
const words = text => { const plain = String(text).replaceAll('_', ' ').replace(/\bcrs\b/g, 'CRS').replace(/\bwgs84\b/g, 'WGS84'); return plain[0].toUpperCase() + plain.slice(1); };
const show = value => value == null || value === '' ? <span className="empty">Empty</span> : typeof value === 'object' ? JSON.stringify(value) : String(value);

function Feature({ item, peers }) {
  const { evidence } = item, unit = symbol(item.unit), grid = gridOf(item.measurement_crs), reason = item.status !== 'NOT_APPLICABLE' && item.planar == null && explain(item), attributes = Object.entries(item.properties || {});
  const alike = peers.filter(peer => peer.unit === item.unit), worst = Math.max(...alike.map(peer => Math.abs(peer.percent)), 1e-9), smaller = alike.filter(peer => Math.abs(peer.percent) < Math.abs(item.percent)).length, what = item.unit === 'm2' ? 'areas' : 'lines';
  return <>
    {reason && <section className="fault"><p><Warning weight="fill" /><b>{reason.what}</b></p><p>{reason.fix}</p>{reason.message && <p className="said">Server message: {reason.message}</p>}</section>}
    {item.notes.length > 0 && !reason && <section className="fault warn">{item.notes.map(note => <p key={note}><Warning weight="fill" /><b>{note}</b></p>)}<p>The value is still the server’s result. Check it before you rely on it.</p></section>}
    {item.planar != null && <section className="pairing">
      <div><h3>Planar</h3><b>{exact(item.planar)} {unit}<Copy value={item.planar} label="Copy planar value" /></b><p>Drawn flat on a map grid, then measured. It matches plans and most GIS tools that use the same grid.</p></div>
      {item.geodesic != null ? <><div><h3>Geodesic</h3><b>{exact(item.geodesic)} {unit}<Copy value={item.geodesic} label="Copy geodesic value" /></b><p>Measured along the curved surface of the earth (WGS84), so no map grid stretches it.</p></div>
        <div><h3>Planar minus geodesic</h3><b>{exact(item.difference)} {unit}</b><p>{share(item.percent)} of the geodesic value. This is the effect of the map grid, not a surveying error.</p></div></> : <div><h3>Geodesic</h3><p>Not available for this feature.</p></div>}
    </section>}
    {item.percent != null && alike.length > 2 && <section className="among"><p>{smaller === alike.length - 1 ? `The largest gap among the ${what} in this file.` : smaller === 0 ? `The smallest gap among the ${what} in this file.` : `A larger gap than ${num(smaller)} of the other ${num(alike.length - 1)} ${what} in this file.`}</p>
      <svg className="ticks" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><path d={alike.map(peer => `M${(Math.abs(peer.percent) / worst * 99 + 0.5).toFixed(2)} 12V26`).join('')} /><path className="own" d={`M${(Math.abs(item.percent) / worst * 99 + 0.5).toFixed(2)} 0V26`} /></svg><div className="ticks-foot" aria-hidden="true"><span>No gap</span><span>{fixed(worst, 4)}%</span></div></section>}
    <Fold title="Attributes from the file" count={attributes.length} open>{attributes.length ? <dl className="facts">{attributes.map(([key, value]) => <div key={key}><dt data-raw>{key}</dt><dd>{show(value)}</dd></div>)}</dl> : <p className="soft">The file holds no attributes for this feature.</p>}</Fold>
    {evidence && <Fold title="Measurement evidence" open={item.planar != null}><Facts rows={[
      evidence.perimeter_m != null && ['Perimeter, planar', `${exact(evidence.perimeter_m)} m`], item.geodesic_measurement?.perimeter_m != null && ['Perimeter, geodesic', `${exact(item.geodesic_measurement.perimeter_m)} m`],
      ['Separate parts', evidence.polygon_parts ?? evidence.line_parts], ['Segments', evidence.segments != null ? num(evidence.segments) : null], ['Points', evidence.point_count != null ? num(evidence.point_count) : null],
      evidence.part_details?.length === 1 && ['Starts at', place(evidence.part_details[0].start_wgs84)], evidence.part_details?.length === 1 && ['Ends at', place(evidence.part_details[0].end_wgs84)],
      item.measurement_method && ['Planar method', words(item.measurement_method)], item.geodesic_measurement?.method && ['Geodesic method', words(item.geodesic_measurement.method)], evidence.centroid_method && ['Centre method', words(evidence.centroid_method)], ['Status', words(item.status.toLowerCase())]]} /></Fold>}
    <Fold title="Coordinate systems"><Facts rows={[['In the file', item.crs || 'Not stated'], item.measurement_crs && ['Planar grid', <span key="g">{grid.name === item.measurement_crs ? grid.name : <>{grid.name[0].toUpperCase() + grid.name.slice(1)}<br /><span className="soft">{grid.code}</span></>}{grid.detail && <><br /><span className="soft">{grid.detail}</span></>}</span>], item.geodesic != null && ['Geodesic surface', 'WGS84 ellipsoid'], ['On the map', 'Longitude and latitude, WGS84']]} /></Fold>
    {(item.centre || evidence) && <Fold title="Position"><Facts rows={[[item.geometry ? 'Centre' : 'Fault at', place(item.centre)], evidence?.bbox_wgs84 && ['South-west corner', place(evidence.bbox_wgs84.slice(0, 2))], evidence?.bbox_wgs84 && ['North-east corner', place(evidence.bbox_wgs84.slice(2))]]} /></Fold>}
    <p className="ident">Feature {num(item.index + 1)} in the file. ID {item.id}</p>
  </>;
}

function File({ work }) {
  const { dataset, items, flagged, select } = work, { metadata: meta, summary } = dataset, { counts, totals, geodesic_totals: curved } = summary, grids = new Map();
  items.forEach(item => { if (item.measurement_crs) { const { name } = gridOf(item.measurement_crs); grids.set(name, (grids.get(name) || 0) + 1); } });
  return <>
    <Fold title="What was measured" open><Facts rows={[['Features', num(meta.feature_count)], ['Measured', num(counts.measured)], counts.not_applicable > 0 && ['Points', num(counts.not_applicable)], counts.failed > 0 && ['Failed', num(counts.failed)], counts.unsupported > 0 && ['No measurement', num(counts.unsupported)]]} />{flagged.length > 0 && <button type="button" className="text" onClick={() => select(flagged[0].index)}>Go to the first problem</button>}</Fold>
    <Fold title="Totals" open><Facts rows={[totals.area_m2 > 0 && ['Area, planar', <>{compact(totals.area_m2, 'm2')}<br /><span className="soft">{exact(totals.area_m2)} m²</span></>], totals.area_m2 > 0 && curved?.area_m2 != null && ['Area, geodesic', <>{compact(curved.area_m2, 'm2')}<br /><span className="soft">{exact(curved.area_m2)} m²</span></>], totals.length_m > 0 && ['Length, planar', <>{compact(totals.length_m, 'm')}<br /><span className="soft">{exact(totals.length_m)} m</span></>], totals.length_m > 0 && curved?.length_m != null && ['Length, geodesic', <>{compact(curved.length_m, 'm')}<br /><span className="soft">{exact(curved.length_m)} m</span></>]]} /><p className="soft">Totals add the features one by one, so overlapping areas count twice.</p></Fold>
    <Fold title="Coordinate systems"><Facts rows={[['In the file', meta.crs || 'Not stated'], ...[...grids].slice(0, 6).map(([name, count]) => [name[0].toUpperCase() + name.slice(1), `${num(count)} measured`])]} /></Fold>
    <Fold title="File"><Facts rows={[['Name', meta.filename], ['Size', meta.size_bytes >= 1048576 ? `${num(meta.size_bytes / 1048576, 1)} MB` : `${num(meta.size_bytes / 1024, 1)} KB`], ['SHA-256', <span key="h" className="hash">{meta.sha256}</span>]]} /></Fold>
  </>;
}

/** Everything the API returned for the chosen feature, or for the file when nothing is chosen. */
export function Details({ work, onClose, phone, step }) {
  const { items, selected, select, dataset } = work, peers = items.filter(item => item.percent != null);
  return <div className="details">
    <header className="details-head">{selected ? <button type="button" className="text back" onClick={() => select(null)}><ArrowLeft weight="bold" />About the file</button> : <b className="details-name">About the file</b>}<span className="gap" />
      {selected && <><Tip label="Previous feature" keys="←"><button type="button" className="icon" onClick={() => step(-1)}><CaretLeft /></button></Tip><Tip label="Next feature" keys="→"><button type="button" className="icon" onClick={() => step(1)}><CaretRight /></button></Tip></>}
      <Tip label="Hide details" keys={phone ? undefined : 'I'}><button type="button" className="icon" onClick={onClose}><X /></button></Tip></header>
    <div className="details-body" key={selected?.index ?? 'file'}><div className="details-title"><h2>{selected ? selected.name : dataset.metadata.filename}</h2>{selected && <p>{selected.layer}{selected.layer !== selected.form && `, ${selected.geometry_type}`}</p>}</div>{selected ? <Feature item={selected} peers={peers} /> : <File work={work} />}</div>
  </div>;
}
