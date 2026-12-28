import test from 'node:test';
import assert from 'node:assert/strict';
import { geodesicSummary } from './geodesic.mjs';

const item = (overrides) => ({
  geodesic_measurement: {
    value: 10008.004802, unit: 'm2', difference: -8.004802,
    relative_difference_percent: -0.079984, ...overrides,
  },
});

test('shows the geodesic value with a signed planar-minus-geodesic difference', () => {
  assert.deepEqual(geodesicSummary(item()), {
    value: '10,008.005 m²', difference: '−8.005 m² (−0.08%)',
  });
  assert.equal(geodesicSummary(item({ unit: 'm', difference: 2, relative_difference_percent: 0.02 })).difference,
    '+2 m (+0.02%)');
});

test('omits the percentage when the geodesic value gives none', () => {
  assert.equal(geodesicSummary(item({ difference: 0, relative_difference_percent: null })).difference, '0 m²');
});

test('returns nothing for older records, points and malformed values', () => {
  assert.equal(geodesicSummary({}), null);
  assert.equal(geodesicSummary({ geodesic_measurement: null }), null);
  assert.equal(geodesicSummary(item({ value: 'n/a' })), null);
});
