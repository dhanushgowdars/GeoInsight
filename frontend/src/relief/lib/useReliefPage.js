import { useLayoutEffect } from 'react';

/**
 * Switches the document to the Relief styles while a Relief page is open. Menus and dialogs are
 * drawn outside the page's own element, so the class sits on <html>. Pages that have not moved to
 * Relief yet never see these styles.
 */
export function useReliefPage() {
  useLayoutEffect(() => {
    document.documentElement.classList.add('relief');
    return () => document.documentElement.classList.remove('relief');
  }, []);
}
