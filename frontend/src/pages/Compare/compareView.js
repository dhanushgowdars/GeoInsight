import { compact, num } from '../../relief/lib/geo';

/** Below this many square metres a difference is rounding, not change. The tested change brief uses the same limit. */
export const ROUNDING = 0.0001;
export const CHANGE = {
  removed: { name: 'Removed area', colour: '#ff9176', mark: 'hatch', where: 'Inside the earlier outlines only' },
  unchanged_overlap: { name: 'Unchanged area', colour: '#86b4f8', mark: 'plain', where: 'Inside the outlines of both surveys' },
  added: { name: 'Added area', colour: '#5fe3a4', mark: 'cross', where: 'Inside the later outlines only' },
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
    unchanged: ['The footprint did not change', 'Both surveys outline the same area, within the precision of the calculation.'],
    redistributed: ['Same total area, different outlines', 'The added and removed areas are the same size, so the totals match. The outlines still differ.'],
    expanded: [`The footprint grew by ${net}`, 'The later outlines include everything in the earlier ones, and more.'],
    contracted: [`The footprint shrank by ${net}`, 'The later outlines lie inside the earlier ones, and nothing was added.'],
    mixed: [
      `The footprint ${more ? 'grew' : 'shrank'} by ${net} overall`,
      'Some areas were added and others removed. The overall figure alone does not show both.',
    ],
  }[interpretation.category];
}
