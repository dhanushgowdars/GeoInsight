import { useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { signed } from '../../v4-measure/shared/geo';
import { Tip } from '../shared/parts';
import { useSize } from './useSize';
import { COLOURS } from './theme';

/** Every feature in west to east order. The stem shows how far the flat result falls from the curved one. */
export function Strip({ items, selected, hoveredId, onPick, onHover, onStep, colourOf }) {
  const [holder, width] = useSize(), svg = useRef(null), [scrubbing, setScrubbing] = useState(false);
  const height = 74, base = 16, inset = 14;
  const placed = useMemo(() => {
    const list = items.filter(item => item.centre), xs = list.map(item => item.centre[0]), low = Math.min(...xs), high = Math.max(...xs), worst = Math.max(...list.map(item => Math.abs(item.percent ?? 0)), 1e-9);
    return list.map(item => ({ item, x: list.length < 2 || high === low ? width / 2 : inset + (item.centre[0] - low) / (high - low) * (width - inset * 2), drop: item.percent == null ? 0 : 8 + Math.abs(item.percent) / worst * 42 })).sort((a, b) => a.x - b.x);
  }, [items, width]);
  const near = event => { const x = event.clientX - svg.current.getBoundingClientRect().left; return placed.reduce((best, entry) => Math.abs(entry.x - x) < Math.abs(best.x - x) ? entry : best, placed[0])?.item; };
  const active = placed.find(entry => entry.item.id === selected?.id), hovered = placed.find(entry => entry.item.id === hoveredId && entry !== active);
  const shown = hovered || active;
  return <section className="strip" aria-label="Features from west to east">
    <Tip label="Previous, going west" keys="←" side="top"><button type="button" className="strip-step" onClick={() => onStep(-1)}><CaretLeft /></button></Tip>
    <div className="strip-body" ref={holder}>
      <svg ref={svg} width={width} height={height} data-scrubbing={scrubbing || undefined} role="slider" tabIndex={0} aria-label="Move from west to east" aria-valuemin={1} aria-valuemax={placed.length} aria-valuenow={active ? placed.indexOf(active) + 1 : 1} aria-valuetext={active ? active.item.name : 'Nothing selected'}
        onKeyDown={event => { const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]; if (by) { event.preventDefault(); onStep(by); } }}
        onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); setScrubbing(true); onPick(near(event), true); }}
        onPointerMove={event => { if (scrubbing) onPick(near(event), true); else if (event.pointerType === 'mouse') onHover(near(event)?.id ?? null); }}
        onPointerUp={() => setScrubbing(false)} onPointerCancel={() => setScrubbing(false)} onPointerLeave={() => onHover(null)}>
        <line className="strip-zero" x1="0" x2={width} y1={base} y2={base} />
        {placed.map(({ item, x, drop }) => {
          const colour = item.status === 'FAILED' ? COLOURS['Not measured'] : colourOf(item), on = item.id === selected?.id;
          return <g key={item.id} className="stem" data-on={on || undefined} data-over={item.id === hoveredId || undefined} style={{ '--c': colour }}>
            {drop > 0 && <line x1={x} x2={x} y1={base} y2={base + drop} />}
            {item.status === 'FAILED' ? <path d={`M${x - 4} ${base - 4}l8 8m0 -8l-8 8`} /> : <circle cx={x} cy={base + drop} r={on ? 5.5 : drop ? 3.4 : 2} />}
          </g>;
        })}
        {active && <path className="playhead" d={`M${active.x - 5} 0h10l-5 7z`} />}
      </svg>
      <div className="strip-foot"><span>West</span><span className="strip-now" aria-hidden="true">{shown ? <><b>{shown.item.name}</b>{shown.item.percent != null ? `${signed(shown.item.percent, 4)}%` : shown.item.status === 'FAILED' ? 'Not measured' : 'A point, nothing to measure'}</> : 'Longer stems mean a larger gap'}</span><span>East</span></div>
    </div>
    <Tip label="Next, going east" keys="→" side="top"><button type="button" className="strip-step" onClick={() => onStep(1)}><CaretRight /></button></Tip>
  </section>;
}
