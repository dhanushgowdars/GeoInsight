import { fixed, nameOf, signed } from '../shared/geo';

/** Percent difference on one scale, with every other feature in the file marked for context. */
export default function Deviation({ item, items, onSelect }) {
  const own = item?.geodesic_measurement?.relative_difference_percent;
  const all = items.filter(i => Number.isFinite(i.geodesic_measurement?.relative_difference_percent));
  const known = Number.isFinite(own);
  if (!all.length || (item && !known)) return null;
  const values = all.map(i => i.geodesic_measurement.relative_difference_percent), low = Math.min(0, ...values), high = Math.max(0, ...values);
  const step = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.5, 1].find(s => (high - low) / s <= 5) || 5;
  const a = Math.floor(low / step - 0.001) * step, b = high > 0 ? Math.ceil(high / step) * step : 0;
  const W = 296, L = 10, R = 10, x = v => L + (v - a) / (b - a) * (W - L - R), ticks = Math.round((b - a) / step);
  const digits = step < 0.01 ? 3 : 2;
  return <figure className="deviation">
    <svg viewBox={known ? `0 0 ${W} 62` : `0 20 ${W} 42`} role="img" aria-label={`${known ? `This feature differs by ${signed(own, 4)} percent. ` : ''}The file ranges from ${fixed(Math.min(...values), 4)} to ${fixed(Math.max(...values), 4)} percent.`}>
      <line x1={L} x2={W - R} y1="37.5" y2="37.5" className="axis" />
      {Array.from({ length: ticks * 5 + 1 }, (_, i) => <line key={i} x1={x(a + i * step / 5)} x2={x(a + i * step / 5)} y1="37" y2={i % 5 ? 41 : 45} className="axis" />)}
      {Array.from({ length: ticks + 1 }, (_, i) => { const v = a + i * step; return <text key={i} x={x(v)} y="57" textAnchor={i === 0 ? 'start' : i === ticks ? 'end' : 'middle'} dx={i === 0 ? -4 : i === ticks ? 4 : 0}>{Math.abs(v) < 1e-9 ? '0' : signed(v, digits)}</text>; })}
      {all.length > 1 && all.map(i => <line key={i.id} x1={x(i.geodesic_measurement.relative_difference_percent)} x2={x(i.geodesic_measurement.relative_difference_percent)} y1="25" y2="36" className="other" />)}
      {all.map(i => <rect key={i.id} x={x(i.geodesic_measurement.relative_difference_percent) - 2.5} y="18" width="5" height="22" fill="transparent" onClick={() => onSelect(i.id)}><title>{nameOf(i)}</title></rect>)}
      {known && <><path d={`M${x(own)} 36V15`} className="needle" /><path d={`M${x(own) - 5} 8h10l-5 9Z`} className="needle-head" /></>}
    </svg>
    <figcaption>{known ? 'Percent difference' : 'Planar minus geodesic, percent. One mark for each measured feature.'}{known && all.length > 1 ? `, against the other ${all.length - 1} measured features` : ''}</figcaption>
  </figure>;
}
