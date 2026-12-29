import { REMOTE, server } from './server';

/**
 * A result worked out earlier by the same server code, so that an example opens while the server sleeps.
 * Returns null where the API is always there, or when the file cannot be read: then the example is calculated.
 * The files are made by tools/make_saved_results.py, and aereo_tests/test_saved_results.py calculates them again.
 */
export async function savedResult(name, signal) {
  if (!REMOTE) return null;
  // Someone who opens an example is likely to want a calculation next.
  server.wake();
  try {
    const response = await fetch(`/saved/${name}.json`, { signal });
    return response.ok ? await response.json() : null;
  } catch (exception) {
    if (exception?.name === 'AbortError') throw exception;
    return null;
  }
}
