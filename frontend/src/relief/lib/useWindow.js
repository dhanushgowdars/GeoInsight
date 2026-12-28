import { useCallback, useEffect, useRef, useState } from 'react';

/** Draws only the entries near the visible part of a long list, along either axis. `lead` is fixed space before the first entry. */
export function useWindow(count, size, across, lead = 0) {
  const [node, setNode] = useState(null),
    [at, setAt] = useState({ offset: 0, room: 900 }),
    frame = useRef(0);
  useEffect(() => {
    if (!node) return undefined;
    const read = () => {
      frame.current = 0;
      setAt({ offset: across ? node.scrollLeft : node.scrollTop, room: across ? node.clientWidth : node.clientHeight });
    };
    const later = () => {
        frame.current ||= requestAnimationFrame(read);
      },
      watch = new ResizeObserver(later);
    // A plain mouse wheel moves a sideways list too.
    const wheel = event => {
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX) && !event.ctrlKey) {
        event.preventDefault();
        node.scrollLeft += event.deltaY;
      }
    };
    node.addEventListener('scroll', later, { passive: true });
    watch.observe(node);
    if (across) node.addEventListener('wheel', wheel, { passive: false });
    return () => {
      node.removeEventListener('scroll', later);
      node.removeEventListener('wheel', wheel);
      watch.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [node, across]);
  const first = Math.max(0, Math.floor((at.offset - lead) / size) - 3),
    last = Math.min(count, Math.ceil((at.offset - lead + at.room) / size) + 3);
  const show = useCallback(
    (index, smooth) => {
      if (!node || index < 0) return;
      const room = across ? node.clientWidth : node.clientHeight,
        now = across ? node.scrollLeft : node.scrollTop,
        start = lead + index * size;
      if (start >= now + (across ? 0 : lead) && start + size <= now + room) return;
      const goal = Math.max(0, start - (room - size) / 2);
      node.scrollTo({ [across ? 'left' : 'top']: goal, behavior: smooth && Math.abs(goal - now) < room * 3 ? 'smooth' : 'instant' });
    },
    [node, across, size, lead],
  );
  return { attach: setNode, first, last, show, more: { before: at.offset > 4, after: at.offset + at.room < lead + count * size - 4 } };
}
