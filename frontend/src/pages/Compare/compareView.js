import { compact, num } from '../../relief/lib/geo';

/** Below this many square metres a difference is rounding, not change. The tested change brief uses the same limit. */
export const ROUNDING = 0.0001;
export const CHANGE = {
  removed: { name: 'Removed area', colour: '#ff6b5e', mark: 'hatch', where: 'Ground covered in the earlier survey only' },
  unchanged_overlap: { name: 'Unchanged area', colour: '#1b8dff', mark: 'plain', where: 'Ground covered in both surveys' },
  added: { name: 'Added area', colour: '#26e4b0', mark: 'cross', where: 'Ground covered in the later survey only' },
};
export const SURVEYS = {
  baseline: { name: 'Earlier survey', colour: '#ffe2b8', mark: 'outline-dash' },
  current: { name: 'Later survey', colour: '#ffffff', mark: 'outline' },
};
/** Percentages keep enough decimals that a small share is never shown as nothing. */
export const part = value => {
  const size = Math.abs(value);
  if (size > 0 && size < 0.0001) return 'less than 0.0001%';
  // 99.99% is not everything, so it is not shown as 100%.
  return `${num(size, size === 0 || size === 100 || (size >= 1 && size < 99.95) ? 1 : size >= 0.01 && size < 99.995 ? 2 : 4)}%`;
};

/** An area in a readable unit. A very small one keeps the decimals that show it is not nothing. */
export const ground = value => (value > 0 && value < 0.01 ? `${num(value, 6)} m²` : compact(value, 'm2'));

/** The outcome in one sentence. The kind of change is decided by the tested change brief. */
export function outcome({ interpretation, metrics }) {
  const net = ground(Math.abs(metrics.net_change_m2)),
    more = metrics.net_change_m2 > 0;
  return {
    unchanged: ['The footprint did not change', 'Both surveys cover the same ground, within the precision of the calculation.'],
    redistributed: ['Same total area, different ground', 'As much ground was added as was removed, so the totals match. The boundaries still moved.'],
    expanded: [`The footprint grew by ${net}`, 'The later survey covers extra ground, and none was removed.'],
    contracted: [`The footprint shrank by ${net}`, 'Part of the earlier survey is no longer covered, and nothing was added.'],
    mixed: [
      `The footprint ${more ? 'grew' : 'shrank'} by ${net} overall`,
      'Ground was both added and removed. The overall figure alone does not show how much moved.',
    ],
  }[interpretation.category];
}
