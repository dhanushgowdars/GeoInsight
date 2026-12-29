import { useState } from 'react';
import { usePhone } from './hooks';
import { recall, remember } from './storage';

const STEP = 32,
  SHUT = 58;
/**
 * A panel the visitor can resize and fold away. On a phone every panel is a sheet at the bottom, so there it changes in height.
 * `share` is the part of the window an upright panel takes at first, `initial` the width of a panel at the side.
 * `rise` names the CSS variable for the height, for pages with more than one such panel. The size is remembered. A folded panel is not, because the next visit should start with the result in view.
 */
export function usePanel(name, { side = 1, initial = 420, min = 330, max = 620, low = 170, share, phoneShare = 0.52, rise = '--rise' } = {}) {
  const phone = usePhone(),
    upright = phone || share != null,
    property = upright ? rise : '--side',
    key = `panel:${name}:${phone ? 'phone' : 'desk'}`,
    part = phone ? phoneShare : share;
  const [sizes, setSizes] = useState({}),
    [shut, setShut] = useState(false);
  const saved = sizes[key] ?? (Number(recall(key)) || null),
    first = upright ? Math.round(part * innerHeight) : initial,
    size = saved ?? first;
  const range = () => (upright ? [low, innerHeight - (phone ? 120 : 190)] : [min, Math.max(min, Math.min(max, innerWidth * 0.55))]);
  const keep = value => {
    const [low, high] = range(),
      next = Math.round(Math.min(Math.max(value, low), high));
    remember(key, String(next));
    setSizes(now => ({ ...now, [key]: next }));
  };
  const handle = {
    role: 'separator',
    tabIndex: 0,
    'data-upright': upright || undefined,
    'aria-orientation': upright ? 'horizontal' : 'vertical',
    'aria-valuenow': size,
    'aria-valuemin': range()[0],
    'aria-valuemax': Math.round(range()[1]),
    onPointerDown: event => {
      if (event.button) return;
      event.preventDefault();
      const grip = event.currentTarget,
        app = grip.closest('.app'),
        box = grip.parentElement.getBoundingClientRect(),
        // Starting from the height it has, not the height it may have, so the edge stays under the pointer.
        from = upright ? box.height : box.width,
        start = upright ? event.clientY : event.clientX,
        [low, high] = range();
      let now = from,
        moved = false;
      grip.setPointerCapture(event.pointerId);
      grip.dataset.dragging = true;
      const move = next => {
        const by = upright ? start - next.clientY : (next.clientX - start) * side;
        if (Math.abs(by) > 3) moved = true;
        now = from + by;
        // Written straight to the page. Drawing the whole list again for every pixel would lag behind the hand.
        app.style.setProperty(property, `${Math.min(Math.max(now, low), high)}px`);
      };
      const stop = () => {
        delete grip.dataset.dragging;
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', stop);
        grip.removeEventListener('pointercancel', stop);
        if (!moved) return;
        if (now < low - 70) {
          app.style.setProperty(property, `${size}px`);
          setShut(true);
        } else keep(now);
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', stop);
      grip.addEventListener('pointercancel', stop);
    },
    onDoubleClick: () => keep(first),
    onKeyDown: event => {
      const by = (upright ? { ArrowUp: STEP, ArrowDown: -STEP } : { ArrowRight: STEP * side, ArrowLeft: -STEP * side })[event.key];
      if (!by) return;
      event.preventDefault();
      keep(size + by);
    },
  };
  return {
    phone,
    upright,
    shut,
    size: shut ? (upright ? SHUT : -12) : size,
    toggle: () => setShut(now => !now),
    open: () => setShut(false),
    handle,
    // Until it is changed by hand, an upright panel follows the height of the window.
    style: { [property]: shut ? (upright ? `${SHUT}px` : '-12px') : saved || !upright ? `${size}px` : `${part * 100}dvh` },
  };
}
