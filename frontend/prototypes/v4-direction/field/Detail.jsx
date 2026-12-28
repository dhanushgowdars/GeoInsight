import { useEffect, useRef } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ArrowLeft, CaretDown, CaretUp, Crosshair, Warning } from '@phosphor-icons/react';
import { dms, fixed, num, signed, unitOf, utmZone } from '../../v4-measure/shared/geo';
import { Differing, Tip } from '../shared/parts';
import { Patch } from './Patch';

const Facts = ({ rows }) => <dl className="facts">{rows.filter(row => row[1] != null && row[1] !== '').map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;

export function Detail({ item, items, onBack, onStep, onPatch, patchOn, phone, onClose }) {
  const body = useRef(null), unit = unitOf(item.unit), isArea = item.unit === 'm2', evidence = item.evidence, zone = utmZone(item.measurement_crs), measured = item.planar != null;
  useEffect(() => { body.current?.scrollTo(0, 0); }, [item.id]);
  const peers = items.filter(peer => peer.percent != null), above = peers.filter(peer => Math.abs(peer.percent) > Math.abs(item.percent ?? 0)).length;
  const own = Object.entries(item.properties || {}).filter(([key]) => !['name', 'kind'].includes(key.toLowerCase()));
  return <div className="detail">
    <nav><button type="button" className="link back" onClick={phone ? onClose : onBack}><ArrowLeft weight="bold" />{phone ? 'Map' : 'All features'}</button><span className="gap" /><Tip label="Previous" keys="↑"><button type="button" className="icon" onClick={() => onStep(-1)}><CaretUp weight="bold" /></button></Tip><Tip label="Next" keys="↓"><button type="button" className="icon" onClick={() => onStep(1)}><CaretDown weight="bold" /></button></Tip></nav>
    <div className="detail-body" ref={body}>
      <h1>{item.name}</h1><p className="kind">{{ Areas: 'Area', Lines: 'Line', Points: 'Point' }[item.layer] || item.layer}</p>
      {measured && <>
        <section className="two">
          <div><span>On a flat map</span><b><Differing value={item.planar} other={item.geodesic} /> <i>{unit}</i></b></div>
          <div><span>On the curved earth</span><b><Differing value={item.geodesic} other={item.planar} /> <i>{unit}</i></b></div>
        </section>
        {item.difference !== 0 && <section className="gap-section"><h2>{isArea ? `The flat map ${item.difference < 0 ? 'misses' : 'adds'} this much ground` : `The flat map is ${item.difference < 0 ? 'short' : 'long'} by this much`}</h2>
          <Patch difference={item.difference} isArea={isArea} />
          <p><b>{num(Math.abs(item.difference))} {unit}</b>, or {fixed(Math.abs(item.percent), 4)}% of the {isArea ? 'area' : 'length'}.{peers.length > 1 && (above === 0 ? ' The largest share in this file.' : above === peers.length - 1 ? ' The smallest share in this file.' : ` ${num(above)} of ${num(peers.length)} features differ by more.`)}</p>
          <button type="button" className="button quiet" aria-pressed={patchOn} onClick={onPatch}><Crosshair weight="bold" />{patchOn ? 'Back to the whole feature' : 'Show it on the map'}</button></section>}
      </>}
      {item.status === 'FAILED' && <section className="repair"><Warning weight="fill" /><div><h2>The outline crosses itself</h2><p>A shape like this has no reliable area, so it was left out of the totals. Correct it in the source file and open the file again. The marker shows where the lines cross.</p></div></section>}
      {item.status === 'NOT_APPLICABLE' && <p className="plain">A point marks a place. It has no area or length to measure.</p>}
      <Collapsible.Root className="fold"><Collapsible.Trigger>Technical details<CaretDown weight="bold" /></Collapsible.Trigger><Collapsible.Panel className="fold-panel"><div>
        <Facts rows={[
          ['Perimeter, flat', isArea && evidence && `${fixed(evidence.perimeter_m)} m`], ['Perimeter, curved', isArea && item.geodesic_measurement && `${fixed(item.geodesic_measurement.perimeter_m)} m`], ['Flat minus curved', measured && `${signed(item.difference)} ${unit}`],
          ['Centre', item.centre && <>{dms(item.centre[1], 'N', 'S')}<br />{dms(item.centre[0], 'E', 'W')}</>], ['Stored in', item.crs], ['Flat grid', item.measurement_crs && `${item.measurement_crs}${zone ? `, UTM zone ${zone.label}` : ''}`], ['Curved model', measured && 'WGS84 ellipsoid'],
          ['Checker message', item.error], ['Feature ID', item.id], ...own.map(([key, value]) => [key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase()), String(value)]),
        ].map(([key, value]) => [key, value === false ? null : value])} />
      </div></Collapsible.Panel></Collapsible.Root>
    </div>
  </div>;
}
