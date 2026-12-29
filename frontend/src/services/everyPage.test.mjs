import test from 'node:test';
import assert from 'node:assert/strict';
import { everyPage } from './everyPage.mjs';

/** The asset API: refuses more than 100 at once, and says how many there are in all. */
const server = count => {
  const all = Array.from({ length: count }, (_, index) => ({ id: count - index, name: `Asset ${count - index}` })),
    calls = [];
  return {
    all,
    calls,
    read: async ({ limit, offset }) => {
      assert.ok(limit >= 1 && limit <= 100, 'the API allows at most 100 assets in one request');
      calls.push(offset);
      return { total: all.length, limit, offset, items: all.slice(offset, offset + limit) };
    },
  };
};

test('all assets load when there are more than the first 10', async () => {
  const { all, calls, read } = server(23);
  assert.deepEqual(await everyPage(read), all);
  assert.deepEqual(calls, [0]);
});

test('assets beyond the largest page are read page by page, in order', async () => {
  const { all, calls, read } = server(257);
  assert.deepEqual(await everyPage(read), all);
  assert.deepEqual(calls, [0, 100, 200]);
});

test('an exact number of pages needs no extra request, and an empty list needs one', async () => {
  const full = server(200),
    none = server(0);
  assert.equal((await everyPage(full.read)).length, 200);
  assert.deepEqual(full.calls, [0, 100]);
  assert.deepEqual(await everyPage(none.read), []);
  assert.deepEqual(none.calls, [0]);
});

test('an asset added while the list loads does not appear twice or keep it loading', async () => {
  const { all, read } = server(150);
  let first = true;
  const list = await everyPage(async page => {
    const reply = await read(page);
    if (first) all.unshift({ id: 999, name: 'New' });
    first = false;
    return reply;
  });
  assert.equal(new Set(list.map(asset => asset.id)).size, list.length);
  assert.equal(list.length, 150);
});

test('an error on a later page is reported instead of a short list', async () => {
  const { read } = server(150);
  await assert.rejects(everyPage(page => (page.offset ? Promise.reject(new Error('Network Error')) : read(page))), /Network Error/);
});
