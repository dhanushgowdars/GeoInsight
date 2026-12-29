import { useLayoutEffect } from 'react';

/**
 * Switches the document to the Relief styles while a Relief page is open. Menus and dialogs are
 * drawn outside the page's own element, so the class sits on <html>. GeoAsset Tracker never sees
 * these styles. `kind` is a second class, for a page that scrolls as a whole.
 */
export function useReliefPage(kind) {
  useLayoutEffect(() => {
    const names = ['relief', kind].filter(Boolean);
    document.documentElement.classList.add(...names);
    return () => document.documentElement.classList.remove(...names);
  }, [kind]);
}
