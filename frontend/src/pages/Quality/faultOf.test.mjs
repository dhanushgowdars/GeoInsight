import assert from 'node:assert/strict';
import test from 'node:test';
import { faultOf } from '../../relief/lib/explain.js';

test('reason and position are taken from a server message without changing the numbers', () => {
  assert.deepEqual(faultOf('Invalid geometry: Self-intersection[76.5335 12.023]'), { reason: 'Self-intersection', x: '76.5335', y: '12.023' });
  assert.deepEqual(faultOf('Self-intersection[-8.500 1.2e-7]'), { reason: 'Self-intersection', x: '-8.500', y: '1.2e-7' });
});

test('every other message is left for the page to show as it is', () => {
  for (const message of ['Geometry is empty', 'Too few points in geometry component', 'Self-intersection[1 2] and more', '', null, undefined])
    assert.equal(faultOf(message), null);
});
