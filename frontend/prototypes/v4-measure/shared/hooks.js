import { useCallback, useEffect, useRef, useState } from 'react';

export const PAGES = [['measure', 'Measure'], ['quality', 'Quality'], ['compare', 'Compare'], ['topology', 'Topology'], ['routes', 'Routes'], ['guide', 'Guide']];

export function useFileDrop(onFile) {
  const [over, setOver] = useState(false);
  const handler = useRef(onFile);
  useEffect(() => { handler.current = onFile; });
  useEffect(() => {
    let depth = 0;
    const files = event => event.dataTransfer?.types?.includes('Files');
    const enter = event => { if (files(event)) { event.preventDefault(); depth += 1; setOver(true); } };
    const leave = event => { if (files(event)) { depth -= 1; if (depth <= 0) { depth = 0; setOver(false); } } };
    const drag = event => files(event) && event.preventDefault();
    const drop = event => { if (files(event)) { event.preventDefault(); depth = 0; setOver(false); handler.current(event.dataTransfer.files[0]); } };
    const list = { dragenter: enter, dragleave: leave, dragover: drag, drop };
    Object.entries(list).forEach(([name, fn]) => window.addEventListener(name, fn));
    return () => Object.entries(list).forEach(([name, fn]) => window.removeEventListener(name, fn));
  }, []);
  return over;
}

export function useNarrow(query = '(max-width: 820px)') {
  const [narrow, setNarrow] = useState(() => matchMedia(query).matches);
  useEffect(() => { const list = matchMedia(query), fn = () => setNarrow(list.matches); list.addEventListener('change', fn); return () => list.removeEventListener('change', fn); }, [query]);
  return narrow;
}

/** Back to the top when the content changes kind, but not when stepping from one feature to the next. */
export function useScrollReset(key) {
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollTop = 0; }, [key]);
  return box;
}

/** Arrow keys move through table rows; the row stays in view. */
export function useRowKeys(step, select) {
  return useCallback(event => {
    if (event.key === 'ArrowDown') step(1); else if (event.key === 'ArrowUp') step(-1); else if (event.key === 'Escape') select(null); else return;
    event.preventDefault();
  }, [step, select]);
}
export function useScrollIntoView(id, container) {
  useEffect(() => { if (id) container.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [id, container]);
}
