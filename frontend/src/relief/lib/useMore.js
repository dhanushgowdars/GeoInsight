import { useCallback, useRef, useState } from 'react';

/** How many rows of a scrolling list lie below its lower edge, so the page can say that there are more. `rows` is a selector. */
export function useMore(rows) {
  const node = useRef(null),
    clean = useRef(null),
    [more, setMore] = useState(0);
  const attach = useCallback(
    element => {
      clean.current?.();
      clean.current = null;
      node.current = element;
      if (!element) return;
      const read = () => {
        const { bottom } = element.getBoundingClientRect();
        setMore([...element.querySelectorAll(rows)].filter(row => row.getBoundingClientRect().bottom > bottom + 8).length);
      };
      const size = new ResizeObserver(read),
        list = new MutationObserver(read);
      size.observe(element);
      list.observe(element, { childList: true, subtree: true });
      element.addEventListener('scroll', read, { passive: true });
      clean.current = () => {
        size.disconnect();
        list.disconnect();
        element.removeEventListener('scroll', read);
      };
      read();
    },
    [rows],
  );
  const next = useCallback(calm => {
    const element = node.current;
    element?.scrollBy({ top: element.clientHeight * 0.7, behavior: calm ? 'instant' : 'smooth' });
  }, []);
  const show = useCallback(selector => node.current?.querySelector(selector)?.scrollIntoView({ block: 'nearest' }), []);
  return { attach, more, next, show };
}
