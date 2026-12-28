import { useEffect, useImperativeHandle, useRef } from 'react';
import { toUtm, utmZone } from '../shared/geo';
import { gridFor } from '../shared/basemap';
import { INK, PINK } from './cartography';

const BAND = 24;

/** The neatline: a coordinate scale round the map that follows every pan and zoom. */
export default function Frame({ ref, mode, crs }) {
  const canvas = useRef(null), last = useRef({ map: null, cursor: null }), config = useRef({ mode, crs });

  const draw = () => {
    const { map, cursor } = last.current, el = canvas.current;
    if (!map || !el) return;
    const w = el.clientWidth, h = el.clientHeight, dpr = devicePixelRatio || 1;
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
    const ctx = el.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const iw = w - BAND * 2, ih = h - BAND * 2;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(BAND, BAND, iw, ih); ctx.fill('evenodd');
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(BAND - .5, BAND - .5, iw + 1, ih + 1);
    ctx.strokeRect(BAND - 5.5, BAND - 5.5, iw + 11, ih + 11);

    const zone = utmZone(config.current.crs || 'EPSG:32643'), utm = config.current.mode === 'utm' && zone;
    const grid = gridFor(zone || utmZone('EPSG:32643'), toUtm), zoom = map.getZoom();
    const step = utm ? grid.step(zoom) : [0.1, 0.05, 1 / 30, 1 / 60, 1 / 120, 1 / 360, 1 / 720, 1 / 1800, 1 / 3600][Math.max(0, Math.min(8, Math.round(zoom - 10.4)))];
    const at = (x, y) => { const p = map.containerPointToLatLng([x, y]); return utm ? toUtm(p.lng, p.lat, zone) : [p.lng, p.lat]; };
    const text = (v, axis) => {
      if (utm) return `${Math.round(v).toLocaleString('en-US').replaceAll(',', '\u2009')} ${axis ? 'N' : 'E'}`;
      const s = Math.round(Math.abs(v) * 3600), rest = s % 60;
      return `${Math.floor(s / 3600)}°${String(Math.floor(s / 60) % 60).padStart(2, '0')}'${step < 1 / 60 || rest ? `${String(rest).padStart(2, '0')}"` : ''}${axis ? 'N' : 'E'}`;
    };
    ctx.font = '500 11.5px "Barlow Semi Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const edge = (length, sample, axis, paint) => {
      const parts = 24, marks = []; let a = sample(0);
      for (let i = 1; i <= parts; i += 1) {
        const b = sample(length * i / parts), lo = Math.min(a, b), hi = Math.max(a, b);
        for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi; k += 1) marks.push([k, length * (i - 1 + (k * step - a) / (b - a)) / parts]);
        a = b;
      }
      const unique = marks.filter((m, i) => !i || Math.abs(m[0] - marks[i - 1][0]) > .5).sort((p, q) => p[1] - q[1]);
      paint(unique, length, axis);
    };
    const bars = (marks, length, bar) => {
      const stops = [0, ...marks.map(m => m[1]), length];
      ctx.fillStyle = INK;
      stops.slice(0, -1).forEach((p, i) => { const k = i ? marks[i - 1][0] : (marks[0]?.[0] ?? 0) - 1; if (Math.abs(k) % 2) bar(p, stops[i + 1] - p); });
    };
    const room = (p, length) => p > 34 && p < length - 34;
    [[0, BAND], [ih, h - BAND]].forEach(([y, top]) => edge(iw, x => at(x, y)[0], 0, (marks, length) => {
      bars(marks, length, (p, size) => ctx.fillRect(BAND + p, y ? top + 1 : top - 5, size, 4));
      marks.forEach(([k, p]) => { if (room(p, length)) ctx.fillText(text(k * step, 0), BAND + p, y ? h - 8.5 : 9.5); });
    }));
    [[0, BAND], [iw, w - BAND]].forEach(([x, left]) => edge(ih, y => at(x, y)[1], 1, (marks, length) => {
      bars(marks, length, (p, size) => ctx.fillRect(x ? left + 1 : BAND - 5, BAND + p, 4, size));
      marks.forEach(([k, p]) => { if (!room(p, length)) return; ctx.save(); ctx.translate(x ? w - 8.5 : 9.5, BAND + p); ctx.rotate(-Math.PI / 2); ctx.fillText(text(k * step, 1), 0, 0); ctx.restore(); });
    }));
    if (cursor) {
      ctx.fillStyle = PINK;
      ctx.fillRect(BAND + cursor.x - 1, BAND - 9, 2, 9); ctx.fillRect(BAND + cursor.x - 1, h - BAND, 2, 9);
      ctx.fillRect(BAND - 9, BAND + cursor.y - 1, 9, 2); ctx.fillRect(w - BAND, BAND + cursor.y - 1, 9, 2);
    }
  };
  useImperativeHandle(ref, () => ({ view: map => { last.current.map = map; draw(); }, cursor: point => { last.current.cursor = point; draw(); } }));
  useEffect(() => { config.current = { mode, crs }; draw(); });
  useEffect(() => { document.fonts?.load('500 11.5px "Barlow Semi Condensed"').then(draw); });
  return <canvas ref={canvas} className="frame" aria-hidden="true" />;
}
