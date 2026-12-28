import { useCallback, useRef, useState } from 'react';

/** Height of a panel at the bottom of the page, so the map can keep its shapes above it. */
export function useDock() {
  const watch = useRef(null),
    [height, setHeight] = useState(200);
  const ref = useCallback(element => {
    watch.current?.disconnect();
    if (!element) return;
    watch.current = new ResizeObserver(() => setHeight(Math.round(element.getBoundingClientRect().height)));
    watch.current.observe(element);
  }, []);
  return [ref, height];
}
