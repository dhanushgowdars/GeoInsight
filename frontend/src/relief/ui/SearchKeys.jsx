import { Command } from '@phosphor-icons/react';

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

/** The keys that open the search: ⌘K on a Mac, Ctrl K elsewhere. */
export const SearchKeys = () => <kbd>{isMac ? <Command /> : 'Ctrl '}K</kbd>;
