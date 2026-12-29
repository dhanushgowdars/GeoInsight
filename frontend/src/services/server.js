import { useSyncExternalStore } from 'react';
import { createConnection } from './connection.mjs';

/** Address of the API when it is not the address of the pages. Set VITE_API_BASE_URL when building. */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
/** The pages and the API run apart, on a server that sleeps and deletes results. */
export const REMOTE = Boolean(API_BASE);
export const API_DOCS_URL = `${API_BASE}/docs`;

export const server = createConnection({ base: API_BASE });
/** '' | 'starting' | 'queue' */
export const useServer = () => useSyncExternalStore(server.subscribe, server.state);
