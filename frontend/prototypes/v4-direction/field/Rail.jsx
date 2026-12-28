import { useEffect, useRef } from 'react';
import { CaretUp, X } from '@phosphor-icons/react';
import { compact } from '../../v4-measure/shared/geo';
import { Outline } from '../shared/parts';

/** Phone: one card per feature. The card at the centre is the one on the map. */
export function Rail({ rows, selected, onPick, onOpen, colourOf, onList, listIcon, total, patch }) {
  const rail = useRef(null), byHand = useRef(false), timer = useRef(0);
  useEffect(() => {
    if (byHand.current) { byHand.current = false; return; }
    const card = selected && rail.current?.querySelector(`[data-id="${CSS.escape(selected.id)}"]`);
    if (card) rail.current.scrollTo({ left: card.offsetLeft - (rail.current.clientWidth - card.clientWidth) / 2, behavior: 'instant' });
  }, [selected]);
  const settle = () => { clearTimeout(timer.current); timer.current = setTimeout(() => {
    const box = rail.current; if (!box?.dataset.touched) return;
    const middle = box.scrollLeft + box.clientWidth / 2, card = [...box.children].reduce((best, next) => Math.abs(next.offsetLeft + next.clientWidth / 2 - middle) < Math.abs(best.offsetLeft + best.clientWidth / 2 - middle) ? next : best);
    delete box.dataset.touched;
    if (card.dataset.id && card.dataset.id !== selected?.id) { byHand.current = true; onPick(card.dataset.id); }
  }, 140); };
  if (patch) return <div className="rail-patch"><p><b>{patch.label}</b>The ground the flat map misses, at its real size</p><button type="button" className="round" aria-label="Back to the whole feature" onClick={patch.close}><X weight="bold" /></button></div>;
  return <div className="rail-wrap"><button type="button" className="list-button" onClick={onList}>{listIcon}All {total}</button>
    <div className="rail" ref={rail} onPointerDown={() => { rail.current.dataset.touched = '1'; }} onScroll={settle}>{rows.map(item => <button key={item.id} type="button" data-id={item.id} data-on={item.id === selected?.id || undefined} className="card" style={{ '--c': colourOf(item) }} onClick={() => item.id === selected?.id ? onOpen(item.id) : onPick(item.id)}><Outline item={item} width={62} height={62} pad={4} /><span><b>{item.name}</b><small>{item.planar != null ? compact(item.planar, item.unit) : item.status === 'FAILED' ? 'Needs repair' : item.layer}</small></span>{item.id === selected?.id && <CaretUp weight="bold" />}</button>)}</div></div>;
}
