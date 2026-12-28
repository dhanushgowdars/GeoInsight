import { useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ArrowLeft, CaretDown, CaretUp, CheckCircle, MagnifyingGlass, X } from '@phosphor-icons/react';
import { compact, dms, fixed, num, signed, unitOf, utmZone } from '../../v4-measure/shared/geo';
import { Differing, Outline, Tip } from '../shared/parts';

function Fold({ title, children, open }) {
  return <Collapsible.Root className="fold" defaultOpen={open}><Collapsible.Trigger><span>{title}</span><CaretDown weight="bold" /></Collapsible.Trigger><Collapsible.Panel className="fold-panel"><div>{children}</div></Collapsible.Panel></Collapsible.Root>;
}
const Facts = ({ rows }) => <dl className="facts">{rows.filter(row => row[1] != null && row[1] !== '').map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;

function Feature({ item, dataset, peers }) {
  const evidence = item.evidence, zone = utmZone(item.measurement_crs), unit = unitOf(item.unit), isArea = item.unit === 'm2';
  const worst = Math.max(...peers.map(peer => Math.abs(peer.percent)), 1e-9), smaller = peers.filter(peer => Math.abs(peer.percent) < Math.abs(item.percent)).length;
  const own = Object.entries(item.properties || {}).filter(([key]) => !['name', 'kind'].includes(key.toLowerCase()));
  return <>
    {item.planar != null && <section className="pairing">
      <div><span>On the flat grid</span><b><Differing value={item.planar} other={item.geodesic} /> {unit}</b></div>
      <div><span>On the curved earth</span><b><Differing value={item.geodesic} other={item.planar} /> {unit}</b></div>
      <div className="gap-row"><span>Flat minus curved</span><b>{signed(item.difference)} {unit}</b></div>
    </section>}
    {item.percent != null && peers.length > 1 && <section className="among"><p>{smaller === peers.length - 1 ? 'The largest gap in this file.' : smaller === 0 ? 'The smallest gap in this file.' : `A larger gap than ${num(smaller)} of the other ${num(peers.length - 1)} measured features.`}</p>
      <div className="ticks" aria-hidden="true">{peers.map(peer => <i key={peer.id} data-on={peer.id === item.id || undefined} style={{ left: `${Math.abs(peer.percent) / worst * 100}%` }} />)}</div><div className="ticks-foot" aria-hidden="true"><span>0%</span><span>−{fixed(worst, 4)}%</span></div></section>}
    {item.status === 'FAILED' && <Fold title="What the check found" open><p className="mono-ish">{item.error}</p></Fold>}
    {isArea && evidence && <Fold title="Outline" open><Facts rows={[['Perimeter, flat', `${fixed(evidence.perimeter_m)} m`], ['Perimeter, curved', `${fixed(item.geodesic_measurement.perimeter_m)} m`], ['Separate parts', num(evidence.polygon_parts)]]} /></Fold>}
    <Fold title="Position"><Facts rows={[['Centre', item.centre && <>{dms(item.centre[1], 'N', 'S')}<br />{dms(item.centre[0], 'E', 'W')}</>], ['Stored in', item.crs], ['Measured in', item.measurement_crs && `${item.measurement_crs}${zone ? `, UTM zone ${zone.label}` : ''}`]]} /></Fold>
    {item.planar != null && <Fold title="Method"><Facts rows={[['Flat', 'Planar geometry in the projected grid'], ['Curved', 'Geodesic on the WGS84 ellipsoid'], ['Warnings', item.warnings?.length ? item.warnings.join(' ') : 'None']]} /></Fold>}
    {own.length > 0 && <Fold title="From the file"><Facts rows={own.map(([key, value]) => [key.replaceAll('_', ' '), String(value)])} /></Fold>}
    {dataset && <p className="ident">{item.id}</p>}
  </>;
}

export function Details({ work, onClose, phone, colourOf }) {
  const { dataset, items, layers, rows, selected, select, hover, hoveredId, query, setQuery, hidden } = work, [folded, setFolded] = useState(() => new Set());
  const peers = items.filter(item => item.percent != null), at = rows.indexOf(selected), step = by => select(rows[(at + by + rows.length) % rows.length].id);
  const toggle = name => setFolded(set => { const next = new Set(set); if (!next.delete(name)) next.add(name); return next; });
  if (selected) return <div className="details">
    <header className="details-head"><button type="button" className="text back" onClick={() => select(null)}><ArrowLeft weight="bold" />All features</button><span className="gap" />{!phone && <><Tip label="Previous in list"><button type="button" className="icon" onClick={() => step(-1)}><CaretUp /></button></Tip><Tip label="Next in list"><button type="button" className="icon" onClick={() => step(1)}><CaretDown /></button></Tip></>}<Tip label="Hide details" keys="I"><button type="button" className="icon" onClick={onClose}><X /></button></Tip></header>
    <div className="details-body"><div className="details-title"><h2>{selected.name}</h2><p>{{ Areas: 'Area', Lines: 'Line', Points: 'Point' }[selected.layer] || selected.layer}</p></div><Feature item={selected} dataset={dataset} peers={peers} /></div>
  </div>;
  const meta = dataset.metadata;
  return <div className="details">
    <header className="details-head"><label className="find"><MagnifyingGlass weight="bold" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Find by name" aria-label="Find by name" /></label><Tip label="Hide details" keys="I"><button type="button" className="icon" onClick={onClose}><X /></button></Tip></header>
    <div className="details-body list">
      {layers.filter(layer => !hidden.has(layer.name)).map(layer => { const list = rows.filter(item => item.layer === layer.name), shut = folded.has(layer.name); if (!list.length) return null;
        return <section key={layer.name} className="cluster"><h3><button type="button" aria-expanded={!shut} onClick={() => toggle(layer.name)}><span>{layer.name}</span><small>{list.length}</small><CaretDown weight="bold" /></button></h3>
          {!shut && <ul>{list.map(item => <li key={item.id}><button type="button" className="entry" data-over={hoveredId === item.id || undefined} style={{ '--c': colourOf(item) }} onClick={() => select(item.id)} onPointerEnter={event => event.pointerType === 'mouse' && hover(item.id)} onPointerLeave={() => hover(null)}><Outline item={item} width={40} height={40} pad={3} /><span className="entry-name">{item.name}</span><span className="entry-size">{item.planar != null ? compact(item.planar, item.unit) : item.status === 'FAILED' ? 'Not measured' : ''}</span></button></li>)}</ul>}</section>; })}
      {!rows.length && <div className="none"><p>{query ? <>Nothing here is called “{query}”.</> : 'Every layer is hidden.'}</p><button type="button" className="text" onClick={() => { setQuery(''); work.showAll(); }}>Show all features</button></div>}
      {!query && <div className="about"><Fold title="About this file"><Facts rows={[['File', meta.filename], ['Size', `${num(meta.size_bytes / 1024, 1)} KB`], ['Stored in', meta.crs], ['Fingerprint', <span key="h" className="hash">{meta.sha256}</span>]]} /></Fold><p className="sum-note"><CheckCircle weight="fill" />Totals add the features one by one, so overlapping areas count twice.</p></div>}
    </div>
  </div>;
}
