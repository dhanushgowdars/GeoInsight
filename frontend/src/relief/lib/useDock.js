import { useCallback, useRef, useState } from 'react';

/** Height of a panel at the bottom of the page, so the map can keep its shapes and its credit above it. */
export function useDock() {
  const watch = useRef(null),
    wait = useRef(0),
    [height, setHeight] = useState(200);
  const ref = useCallback(element => {
    watch.current?.disconnect();
    clearTimeout(wait.current);
    if (!element) return;
    const app = element.closest('.app');
    let first = true;
    watch.current = new ResizeObserver(() => {
      const next = Math.round(element.getBoundingClientRect().height);
      // The credit follows at once. The map moves when the panel has come to rest.
      app.style.setProperty('--dock', `${next}px`);
      clearTimeout(wait.current);
      if (first) setHeight(next);
      else wait.current = setTimeout(() => setHeight(next), 140);
      first = false;
    });
    watch.current.observe(element);
  }, []);
  return [ref, height];
}
