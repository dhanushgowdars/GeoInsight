import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

export function useMedia(query) {
  return useSyncExternalStore(
    callback => {
      const list = matchMedia(query);
      list.addEventListener('change', callback);
      return () => list.removeEventListener('change', callback);
    },
    () => matchMedia(query).matches,
  );
}
export const usePhone = () => useMedia('(max-width: 760px)');
export const useCalm = () => useMedia('(prefers-reduced-motion: reduce)');

/** A panel width the visitor drags or changes with the arrow keys. It is remembered. */
export function useResize(key, { initial, min, max, side = 1, collapseBelow = 0, onCollapse }) {
  const [size, setSize] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || initial;
    } catch {
      return initial;
    }
  });
  const [dragging, setDragging] = useState(false);
  const clamp = useCallback(value => Math.min(Math.max(value, min), max), [min, max]);
  useEffect(() => {
    try {
      localStorage.setItem(key, String(Math.round(size)));
    } catch {
      /* storage can be disabled */
    }
  }, [key, size]);
  const handle = {
    role: 'separator',
    tabIndex: 0,
    'aria-orientation': 'vertical',
    'aria-valuenow': Math.round(size),
    'aria-valuemin': min,
    'aria-valuemax': max,
    'data-dragging': dragging || undefined,
    onPointerDown: event => {
      if (event.button) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      const start = event.clientX,
        from = size,
        target = event.currentTarget;
      const move = next => {
        const wanted = from + (next.clientX - start) * side;
        if (wanted < collapseBelow) {
          stop();
          onCollapse?.();
        } else setSize(clamp(wanted));
      };
      const stop = () => {
        setDragging(false);
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', stop);
        target.removeEventListener('pointercancel', stop);
      };
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', stop);
      target.addEventListener('pointercancel', stop);
    },
    onDoubleClick: () => setSize(initial),
    onKeyDown: event => {
      const by = { ArrowLeft: -24, ArrowRight: 24 }[event.key];
      if (by) {
        event.preventDefault();
        setSize(value => clamp(value + by * side));
      }
    },
  };
  return { size, dragging, handle };
}

/** Accepts a file dropped anywhere on the page. */
export function useDrop(onFile) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    let depth = 0;
    const files = event => event.dataTransfer?.types?.includes('Files');
    const enter = event => {
      if (files(event)) {
        event.preventDefault();
        depth += 1;
        setOver(true);
      }
    };
    const leave = event => {
      if (files(event)) {
        depth -= 1;
        if (depth <= 0) {
          depth = 0;
          setOver(false);
        }
      }
    };
    const hover = event => {
      if (files(event)) event.preventDefault();
    };
    const drop = event => {
      if (files(event)) {
        event.preventDefault();
        depth = 0;
        setOver(false);
        onFile(event.dataTransfer.files[0], event);
      }
    };
    const list = [
      ['dragenter', enter],
      ['dragleave', leave],
      ['dragover', hover],
      ['drop', drop],
    ];
    list.forEach(([name, handler]) => window.addEventListener(name, handler));
    return () => list.forEach(([name, handler]) => window.removeEventListener(name, handler));
  }, [onFile]);
  return over;
}

/** Shortcuts outside text fields. `mod+k` works everywhere. */
export function useShortcuts(map) {
  useEffect(() => {
    const down = event => {
      const mod = event.metaKey || event.ctrlKey,
        key = event.key.toLowerCase();
      if (mod && key === 'k') {
        event.preventDefault();
        map['mod+k']?.();
        return;
      }
      if (
        mod ||
        event.altKey ||
        event.defaultPrevented ||
        event.target.closest?.('input, textarea, select, [role=menu], [role=dialog]') ||
        (key.startsWith('arrow') && event.target.closest?.('[role=slider], [role=separator]'))
      )
        return;
      const action = map[key];
      if (action) {
        event.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [map]);
}
