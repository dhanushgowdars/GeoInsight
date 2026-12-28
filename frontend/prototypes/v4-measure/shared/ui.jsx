import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useScrollReset } from './hooks';

const PATHS = {
  open: 'M3 6.5V18a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V8.5A1.5 1.5 0 0 0 19.500 7H12L9.700 5H4.500A1.500 1.500 0 0 0 3 6.500Z',
  upload: 'M12 15.500V4M7.500 8.500 12 4l4.500 4.500M4 15.500V19a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-3.500',
  download: 'M12 4v11.500M7.500 11l4.500 4.500 4.500-4.500M4 15.500V19a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-3.500',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600Z',
  hide: 'M4 4l16 16M9.900 5.700A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-3 3.700M6.300 7.200A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4.500-1.200',
  close: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  fit: 'M4 9V4.500h4.500M20 9V4.500h-4.500M4 15v4.500h4.500M20 15v4.500h-4.500',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l4.500 4.500',
  left: 'M14.500 6 8.500 12l6 6', right: 'M9.500 6l6 6-6 6', up: 'M6 14.500l6-6 6 6', down: 'M6 9.500l6 6 6-6',
  layers: 'M12 4 3 8.800l9 4.700 9-4.700L12 4ZM4 13l8 4.200L20 13', table: 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 10v9',
  warn: 'M12 4 2.800 19.500h18.400L12 4ZM12 10v4.500M12 17v.100', check: 'M5 12.500 10 17.500 19.500 7',
  measure: 'M3.500 15.500 15.500 3.500l5 5-12 12-5-5ZM7 12l2 2M10 9l2 2M13 6l2 2', quality: 'M12 3.500 5 6v5.500c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6l-7-2.500ZM9 12l2.200 2.200L15.500 10',
  compare: 'M4 8h15M15.500 4.500 19 8l-3.500 3.500M20 16H5M8.500 12.500 5 16l3.500 3.500', topology: 'M5 5h9v9H5zM14 9.500h5.500V19H9.500v-5', routes: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 18h6.500a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6H16', guide: 'M12 6.500C10 5 7 4.500 4 5v13.500c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.500-6 0-8 1.500ZM12 6.500V20',
  menu: 'M4 7h16M4 12h16M4 17h16', target: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM12 2.500V7M12 17v4.500M2.500 12H7M17 12h4.500',
};
export const Icon = ({ name, size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;

/** Button with a popover. Escape and outside clicks close it; focus returns to the button. */
export function Menu({ label, className = '', children, align = 'end', ...rest }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null), id = useId();
  useEffect(() => {
    if (!open) return undefined;
    const outside = event => !root.current.contains(event.target) && setOpen(false);
    const key = event => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); root.current.querySelector('button').focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key, true); };
  }, [open]);
  return <div className="menu" ref={root}>
    <button type="button" className={className} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} {...rest}>{label}</button>
    <div id={id} className={`popover ${align}`} data-open={open} inert={!open}>{children(() => setOpen(false))}</div>
  </div>;
}

/** File input button. Shares its handler with the page-wide drop target. */
export function FileButton({ onFile, className, children }) {
  const input = useRef(null);
  return <><button type="button" className={className} onClick={() => input.current.click()}>{children}</button>
    <input ref={input} type="file" hidden accept=".kml,.kmz,.zip,.geojson" onChange={event => { onFile(event.target.files[0]); event.target.value = ''; }} /></>;
}

/** Bottom sheet with three heights. Drag the header, or use its button. */
export function Sheet({ level, setLevel, header, resetKey, children }) {
  const el = useRef(null), drag = useRef(null), body = useScrollReset(resetKey);
  const heights = useCallback(() => { const h = el.current.parentElement.clientHeight; return [150, Math.round(h * 0.5), h - 64]; }, []);
  const place = useCallback((visible, moving) => { el.current.style.transition = moving ? 'none' : ''; el.current.style.transform = `translateY(calc(100% - ${visible}px))`; }, []);
  // The part of the sheet below the screen is padded out once it settles, so its content can scroll to the end.
  const pad = useCallback(value => { el.current.style.paddingBottom = `${value}px`; }, []);
  useEffect(() => {
    const apply = () => { const all = heights(), rest = all[2] - all[level]; el.current.style.height = `${all[2]}px`; place(all[level]); pad(Math.min(rest, parseFloat(el.current.style.paddingBottom) || 0)); return rest; };
    const rest = apply(), timer = setTimeout(() => pad(rest), 430), resize = () => pad(apply());
    addEventListener('resize', resize);
    return () => { clearTimeout(timer); removeEventListener('resize', resize); };
  }, [level, heights, place, pad]);
  const down = event => { if (event.target.closest('button,a,input,select')) return; event.currentTarget.setPointerCapture(event.pointerId); pad(0); drag.current = { y: event.clientY, at: heights()[level], last: event.clientY, time: event.timeStamp, speed: 0 }; };
  const move = event => {
    const d = drag.current; if (!d) return;
    const top = heights()[2]; let next = d.at + d.y - event.clientY;
    if (next > top) next = top + (next - top) * 0.2; // resistance past the end
    d.speed = (d.last - event.clientY) / Math.max(1, event.timeStamp - d.time); d.last = event.clientY; d.time = event.timeStamp; d.now = next;
    place(Math.max(90, next), true);
  };
  const up = () => {
    const d = drag.current; drag.current = null; if (!d) return;
    if (d.now == null) { setLevel(level === 2 ? 0 : level + 1); return; }
    const aim = d.now + d.speed * 160, all = heights();
    const next = all.reduce((best, h, i) => Math.abs(h - aim) < Math.abs(all[best] - aim) ? i : best, 0);
    if (next === level) { place(all[level]); setTimeout(() => el.current && !drag.current && pad(all[2] - all[level]), 430); } else setLevel(next);
  };
  return <section ref={el} className="sheet" data-level={level} aria-label="Details">
    <div className="sheet-head" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <span className="sheet-grip" />
      <div className="sheet-title">{header}</div>
      <button type="button" className="sheet-size" onClick={() => setLevel(level === 2 ? 0 : level + 1)} aria-label={level === 2 ? 'Collapse panel' : 'Expand panel'}><Icon name={level === 2 ? 'down' : 'up'} /></button>
    </div>
    <div className="sheet-body" ref={body} inert={level === 0}>{children}</div>
  </section>;
}

