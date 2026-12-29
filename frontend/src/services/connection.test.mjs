import test from 'node:test';
import assert from 'node:assert/strict';
import { createConnection } from './connection.mjs';

const answer = (status, headers = {}) => ({ ok: status < 400, status, headers: new Headers(headers) });
/** A server that gives these answers in turn. `pause` moves the clock, so nothing really waits. */
function setup(answers, more = {}) {
  const calls = [],
    states = [];
  let now = 0;
  const connection = createConnection({
    base: 'https://api.example',
    clock: () => now,
    online: () => true,
    sleep: async ms => {
      now += ms;
    },
    fetcher: async (url, options) => {
      calls.push(url.replace('https://api.example', ''));
      const next = typeof answers === 'function' ? answers(url, options) : answers.shift();
      if (next instanceof Error) throw next;
      return next;
    },
    ...more,
  });
  connection.subscribe(() => states.push(connection.state()));
  return { connection, calls, states, pass: ms => (now += ms), time: () => now };
}
const lost = () => new TypeError('Failed to fetch');

test('on one address a request is sent once, without a health check', async () => {
  const { connection, calls } = setup([answer(503, { 'Retry-After': '1' }), lost()], { base: '' });
  assert.equal((await connection.request('/api/files/')).status, 503);
  await assert.rejects(connection.request('/api/files/'), /could not be reached/);
  connection.wake();
  assert.deepEqual(calls, ['/api/files/', '/api/files/']);
});
test('a sleeping server is woken before the file is sent', async () => {
  const { connection, calls, time } = setup([lost(), answer(503), answer(200), answer(201)]);
  assert.equal((await connection.request('/api/files/', { method: 'POST' })).status, 201);
  assert.deepEqual(calls, ['/health', '/health', '/health', '/api/files/']);
  assert.equal(time(), 8000);
});
test('several requests share one start, and it is asked again only after ten quiet minutes', async () => {
  const { connection, calls, pass } = setup(() => answer(200));
  await Promise.all([connection.request('/a'), connection.request('/b')]);
  await connection.request('/c');
  assert.deepEqual(calls, ['/health', '/a', '/b', '/c']);
  pass(11 * 60_000);
  await connection.request('/d');
  assert.deepEqual(calls.slice(4), ['/health', '/d']);
});
test('a server that never starts gives up, says so, and is not asked for ever', async () => {
  const { connection, calls } = setup(() => lost());
  await assert.rejects(connection.request('/a'), error => /did not start/.test(error.message) && error.retry);
  assert.ok(calls.length < 40 && calls.every(url => url === '/health'));
});
test('a connection lost in between is tried once more after a new start', async () => {
  const { connection, calls } = setup([answer(200), lost(), answer(200), answer(200)]);
  assert.equal((await connection.request('/a')).status, 200);
  assert.deepEqual(calls, ['/health', '/a', '/health', '/a']);
  const twice = setup([answer(200), lost(), answer(200), lost()]);
  await assert.rejects(twice.connection.request('/a'), /could not be reached/);
});
test('a busy server is waited for, up to a limit', async () => {
  const busy = () => answer(503, { 'Retry-After': '1' });
  const { connection, states } = setup([answer(200), busy(), busy(), answer(201)]);
  assert.equal((await connection.request('/a')).status, 201);
  assert.deepEqual(states, ['queue', '', 'queue', '']);
  const always = setup(url => (url.endsWith('/health') ? answer(200) : busy()));
  assert.equal((await always.connection.request('/a')).status, 503);
  assert.ok(always.time() <= 75_000);
});
test('refusals and a limit on uploads are passed on, not repeated', async () => {
  for (const status of [404, 413, 422, 429, 500]) {
    const { connection, calls } = setup([answer(200), answer(status, { 'Retry-After': '9' })]);
    assert.equal((await connection.request('/a')).status, status);
    assert.equal(calls.length, 2);
  }
});
test('cancelling stops the wait at once', async () => {
  const controller = new AbortController();
  const { connection, calls } = setup(() => new Promise(() => {}));
  const waiting = connection.request('/a', { signal: controller.signal });
  controller.abort();
  await assert.rejects(waiting, { name: 'AbortError' });
  assert.deepEqual(calls, ['/health']);
});
test('a request that takes too long ends with a sentence', async () => {
  const hang = (_, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const keep = setTimeout(() => {}, 5000);
  const { connection } = setup(hang, { base: '' });
  await assert.rejects(connection.request('/a', {}, 20), error => /too long/.test(error.message) && error.retry);
  clearTimeout(keep);
});
test('without a network nothing is sent', async () => {
  const { connection, calls } = setup([], { online: () => false });
  await assert.rejects(connection.request('/a'), /could not be reached/);
  assert.deepEqual(calls, []);
});
