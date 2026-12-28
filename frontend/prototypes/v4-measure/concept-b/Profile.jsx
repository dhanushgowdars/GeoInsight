import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { centreOf, nameOf, signed, utmScale, utmZone } from '../shared/geo';
import { symbol } from './cartography';

/**
 * Planar minus geodesic, in percent. On a wide screen the horizontal axis is the map's own
 * longitude, so every mark sits directly below its feature and moves with the map.
 */
export default function Profile({ ref, ws, height = 148, aligned = true, dimmed }) {
  const box = useRef(null), pending = useRef(0), [view, setView] = useState(null), [width, setWidth] = useState(0);
  useImperativeHandle(ref, () => ({ follow: map => { cancelAnimationFrame(pending.current); pending.current = requestAnimationFrame(() => { const b = map.getBounds(); setView([b.getWest(), b.getEast()]); }); } }));
  useEffect(() => { const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width)); watch.observe(box.current); return () => { watch.disconnect(); cancelAnimationFrame(pending.current); }; }, []);
  const marks = useMemo(() => ws.items.filter(i => Number.isFinite(i.geodesic_measurement?.relative_difference_percent)).map(i => ({ item: i, at: centreOf(i), v: i.geodesic_measurement.relative_difference_percent, s: symbol(i), line: i.measurement.type === 'length' })), [ws.items]);
  const own = useMemo(() => { const x = marks.map(m => m.at[0]), a = Math.min(...x), b = Math.max(...x), pad = Math.max((b - a) * 0.08, 0.002); return [a - pad, b + pad]; }, [marks]);
  if (!marks.length) return <div className="profile" ref={box} />;

  const [west, east] = aligned ? view || own : own, x = lon => (lon - west) / (east - west) * width;
  const values = marks.map(m => m.v), low = Math.min(0, ...values), high = Math.max(0, ...values), span = high - low || 0.01;
  const top = 14, bottom = height - 14, min = low - span * 0.14, max = high + span * 0.16, y = v => top + (max - v) / (max - min) * (bottom - top);
  const step = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.5].find(s => span / s <= 4) || 1, ticks = [];
  for (let k = Math.ceil(min / step); k * step <= max; k += 1) ticks.push(k * step);
  const zone = utmZone(marks[0].item.measurement_crs), lat = marks[0].at[1], curve = power => { const n = 60, points = Array.from({ length: n + 1 }, (_, i) => { const lon = west + (east - west) * i / n; return `${x(lon).toFixed(1)} ${y((utmScale(lon, lat, zone) ** power - 1) * 100).toFixed(1)}`; }); return `M${points.join('L')}`; };
  const reference = zone && width > 0 && [[2, 'Areas'], [1, 'Lengths']].filter(([p]) => marks.some(m => m.line === (p === 1))).map(([p, name]) => {
    // Put each label on its curve, at the first place that is clear of marks and axis text.
    for (let left = 120; left < width - 120; left += 24) {
      const at = i => y((utmScale(west + (east - west) * i / width, lat, zone) ** p - 1) * 100), ly = at(left + 50) + (p === 1 ? -9 : 20);
      const clear = ly > 14 && ly < height - 5 && !marks.some(m => { const mx = x(m.at[0]), my = y(m.v); return mx > left - 12 && mx < left + 112 && my > ly - 18 && my < ly + 8; });
      if (clear) return { p, name, left, ly };
    }
    return { p, name };
  });
  const active = marks.find(m => m.item.id === (ws.hoveredId || ws.selected?.id));
  return <div className="profile" ref={box}>
    <svg width={width} height={height} role="img" aria-label={`Difference between the two methods for ${marks.length} features, from ${signed(Math.min(...values), 4)} to ${signed(Math.max(...values), 4)} percent. The feature table lists every value.`}>
      <defs><clipPath id="profile-clip"><rect width={width} height={height} /></clipPath></defs>
      {ticks.map(v => <g key={v} className={Math.abs(v) < 1e-9 ? 'zero' : 'tick'}><line x1="0" x2={width} y1={y(v)} y2={y(v)} /><text x="14" y={y(v) - 4}>{Math.abs(v) < 1e-9 ? '0, methods agree' : `${signed(v, step < 0.01 ? 3 : 2)}%`}</text></g>)}
      <g clipPath="url(#profile-clip)">
        {reference && reference.map(r => <path key={r.p} d={curve(r.p)} className="reference" />)}
        {active && <line className="drop-line" x1={x(active.at[0])} x2={x(active.at[0])} y1="0" y2={y(active.v)} />}
        {marks.map(m => { const cx = x(m.at[0]), cy = y(m.v), on = ws.selected?.id === m.item.id, faded = dimmed && !dimmed.has(m.item.id), common = { fill: on ? '#f5a400' : m.s.color, stroke: on ? '#6b4300' : '#fff', strokeWidth: on ? 2 : 1.2, opacity: ws.hidden.has(m.item.properties?.kind) ? 0.12 : faded ? 0.2 : 0.92 }, size = on || ws.hoveredId === m.item.id ? 6.5 : 4.8;
          return <g key={m.item.id} className="mark-dot" onClick={() => ws.select(m.item.id)} onMouseEnter={() => ws.hover(m.item.id)} onMouseLeave={() => ws.hover(null)}><circle cx={cx} cy={cy} r="11" fill="transparent" /><title>{`${nameOf(m.item)}: ${signed(m.v, 4)}%`}</title>{m.line ? <path d={`M${cx} ${cy - size - 1}l${size + 1} ${size + 1}-${size + 1} ${size + 1}-${size + 1}-${size + 1}Z`} {...common} /> : <circle cx={cx} cy={cy} r={size} {...common} />}</g>; })}
        {reference && reference.map(r => r.left && <text key={r.p} className="reference-label" x={r.left} y={r.ly} >{r.name}, expected</text>)}
      </g>
    </svg>
  </div>;
}
