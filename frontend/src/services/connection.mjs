/**
 * Requests to the GeoInsight API.
 *
 * Without `base` the pages and the API share one address, and a request is sent once.
 * With `base` the API runs on another server that may be asleep: it is woken when someone needs it, a busy answer
 * is waited out, and a lost connection is tried a second time. Nothing here keeps the server awake.
 */
const AWAKE_FOR = 10 * 60_000, // it sleeps after 15 minutes without a visitor
  START_LIMIT = 150_000,
  START_PAUSE = 4_000,
  SHOW_AFTER = 1_200,
  QUEUE_LIMIT = 60_000;

const failure = (text, more) => Object.assign(new Error(text), { retry: true, ...more });
const LOST = 'The measurement server could not be reached. Check your connection, then try again.',
  SLOW = 'The server took too long to answer. Try again, or use a smaller file.',
  ASLEEP = 'The server did not start. The examples still work. Try again in a minute.';

/** Turns what the browser reports into a sentence. A request that the visitor cancelled stays an AbortError. */
export function explain(exception) {
  if (exception?.name === 'AbortError' || exception?.retry) return exception;
  if (exception?.name === 'TimeoutError') return failure(SLOW);
  return exception instanceof TypeError ? failure(LOST) : exception;
}

const pause = (ms, signal) =>
  new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener('abort', stop, { once: true });
  });

export function createConnection({ base = '', fetcher = (...args) => fetch(...args), sleep = pause, clock = Date.now, online = () => navigator.onLine !== false } = {}) {
  let awakeAt = -Infinity,
    starting = null,
    state = '';
  const listeners = new Set(),
    tell = next => {
      if (state === next) return;
      state = next;
      listeners.forEach(listener => listener());
    };

  /** One attempt with a time limit. The limit covers reading the answer too. */
  async function attempt(url, options, timeout) {
    const controller = new AbortController(),
      { signal } = options,
      pass = () => controller.abort(signal.reason);
    if (signal?.aborted) pass();
    else signal?.addEventListener('abort', pass, { once: true });
    const timer = setTimeout(() => controller.abort(new DOMException('Too slow', 'TimeoutError')), timeout);
    timer.unref?.();
    return fetcher(url, { ...options, signal: controller.signal });
  }

  async function start() {
    const end = clock() + START_LIMIT,
      shown = setTimeout(() => tell('starting'), SHOW_AFTER);
    try {
      for (;;) {
        try {
          const { ok } = await attempt(`${base}/health`, { cache: 'no-store' }, Math.max(1, end - clock()));
          if (ok) {
            awakeAt = clock();
            return;
          }
        } catch {
          /* While it starts, the host answers with a page that a script may not read. */
        }
        if (clock() + START_PAUSE >= end) throw failure(ASLEEP);
        await sleep(START_PAUSE);
      }
    } finally {
      clearTimeout(shown);
      starting = null;
      tell('');
    }
  }
  /** Resolves when the server is awake. Everyone who waits shares one start. */
  async function ready(signal) {
    if (!base || clock() - awakeAt < AWAKE_FOR) return;
    signal?.throwIfAborted();
    starting ||= start();
    starting.catch(() => {});
    if (!signal) return starting;
    let stop;
    const cancelled = new Promise((_, reject) => {
      stop = () => reject(signal.reason);
      signal.addEventListener('abort', stop, { once: true });
    });
    try {
      await Promise.race([starting, cancelled]);
    } finally {
      signal.removeEventListener('abort', stop);
    }
  }

  async function request(path, options = {}, timeout = 120_000) {
    const { signal } = options;
    let again = Boolean(base),
      waited = 0,
      delay = 2_000;
    for (;;) {
      if (base && !online()) throw failure(LOST);
      await ready(signal);
      let response;
      try {
        response = await attempt(`${base}${path}`, options, timeout);
      } catch (exception) {
        const known = explain(exception);
        if (!again || known.name === 'AbortError' || exception.name === 'TimeoutError') throw known;
        response = null;
      }
      const wait = Number(response?.headers?.get?.('Retry-After'));
      // No answer, or one from the host and not from GeoInsight: the server may have gone to sleep.
      if (again && (!response || response.status === 502 || response.status === 504 || (response.status === 503 && !wait))) {
        again = false;
        awakeAt = -Infinity;
        continue;
      }
      if (response) awakeAt = clock();
      if (base && response.status === 503 && wait && waited < QUEUE_LIMIT) {
        tell('queue');
        try {
          await sleep(delay, signal);
        } finally {
          tell('');
        }
        waited += delay;
        delay = Math.min(delay * 1.5, 10_000);
        continue;
      }
      return response;
    }
  }

  return {
    request,
    /** Starts a sleeping server ahead of time. Whoever needs it later reports the failure. */
    wake: () => {
      if (base) ready().catch(() => {});
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    state: () => state,
  };
}
