import { centreOf, compact, fixed, nameOf, unitOf } from '../shared/geo';
import { layerOf } from '../shared/useWorkspace';

const percent = v => `${fixed(Math.abs(v), Math.abs(v) < 0.01 ? 4 : 3)}%`;

/** Plain statements about values the API returned. Nothing is estimated or invented. */
export function readFindings(dataset) {
  const items = dataset.measurements.measurements, s = dataset.summary, list = [];
  const measured = items.filter(i => i.status === 'MEASURED'), compared = measured.filter(i => Number.isFinite(i.geodesic_measurement?.relative_difference_percent));
  const gap = i => i.geodesic_measurement.relative_difference_percent;
  const failed = items.filter(i => i.status === 'FAILED');
  if (failed.length) list.push({ key: 'failed', tone: 'warn', title: failed.length === 1 ? `${nameOf(failed[0])} could not be measured` : `${failed.length} features could not be measured`, body: 'Its outline is not valid. The other results are not affected.'.replace('Its outline is', failed.length === 1 ? 'Its outline is' : 'Their outlines are'), ids: failed.map(i => i.id), open: failed.length === 1 && failed[0].id });

  if (compared.length > 1) {
    const sorted = [...compared].sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a))), most = sorted[0], least = sorted.at(-1);
    const below = compared.filter(i => gap(i) < 0).length, where = below === compared.length ? 'Planar is slightly lower for every feature' : below === 0 ? 'Planar is slightly higher for every feature' : `Planar is lower for ${below} of ${compared.length} features`;
    const x = compared.map(i => centreOf(i)[0]), y = compared.map(gap), mean = v => v.reduce((a, b) => a + b) / v.length, ax = mean(x), ay = mean(y);
    const r = x.reduce((t, v, i) => t + (v - ax) * (y[i] - ay), 0) / Math.sqrt(x.reduce((t, v) => t + (v - ax) ** 2, 0) * y.reduce((t, v) => t + (v - ay) ** 2, 0));
    const shrinksEast = r > 0.7 && below === compared.length;
    list.push({ key: 'gap', title: where, body: `The gap is at most ${percent(gap(most))}, at ${nameOf(most)}, and at least ${percent(gap(least))}, at ${nameOf(least)}.${shrinksEast ? ' It narrows from west to east, as the chart under the map shows.' : ''}`, ids: [most.id, least.id] });
  } else if (compared.length === 1) {
    const i = compared[0];
    list.push({ key: 'gap', title: `The two methods differ by ${percent(gap(i))}`, body: `Planar gives ${fixed(i.measurement.value)} ${unitOf(i.measurement.unit)}. Geodesic gives ${fixed(i.geodesic_measurement.value)} ${unitOf(i.measurement.unit)}.`, ids: [i.id], open: i.id });
  }
  const top = unit => measured.filter(i => i.measurement.unit === unit).sort((a, b) => b.measurement.value - a.measurement.value);
  const areas = top('m2'), lengths = top('m');
  if (areas.length > 1) list.push({ key: 'area', title: `${nameOf(areas[0])} is ${Math.round(areas[0].measurement.value / s.totals.area_m2 * 100)}% of the summed area`, body: `${compact(areas[0].measurement.value, 'm2')} of ${compact(s.totals.area_m2, 'm2')}.`, ids: [areas[0].id], open: areas[0].id });
  if (lengths.length > 1) list.push({ key: 'length', title: `${nameOf(lengths[0])} is the longest line`, body: `${compact(lengths[0].measurement.value, 'm')} of ${compact(s.totals.length_m, 'm')} in total.`, ids: [lengths[0].id], open: lengths[0].id });
  const points = items.filter(i => i.status === 'NOT_APPLICABLE');
  if (points.length) list.push({ key: 'points', title: points.length === 1 ? `${nameOf(points[0])} is a point` : `${points.length} features are points`, body: 'Points have a position but nothing to measure.', ids: points.map(i => i.id) });
  const warned = items.filter(i => i.warnings?.length);
  if (warned.length) list.unshift({ key: 'warnings', tone: 'warn', title: `${warned.length} feature${warned.length === 1 ? ' has' : 's have'} a warning`, body: warned[0].warnings[0], ids: warned.map(i => i.id) });
  return list;
}

/** Share of the summed area or length held by each layer. */
export function composition(items, unit) {
  const groups = new Map();
  items.filter(i => i.measurement?.unit === unit).forEach(i => { const k = layerOf(i), g = groups.get(k) || { name: k, value: 0, count: 0, geometry: unit === 'm2' ? 'polygon' : 'line' }; g.value += i.measurement.value; g.count += 1; groups.set(k, g); });
  const list = [...groups.values()].sort((a, b) => b.value - a.value), total = list.reduce((t, g) => t + g.value, 0);
  return list.map(g => ({ ...g, share: g.value / total }));
}
