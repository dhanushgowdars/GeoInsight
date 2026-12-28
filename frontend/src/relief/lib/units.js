import { compact, fixed } from './geo';

// Display only. The API value is divided by a fixed factor and never recalculated.
const AREA = [
    ['km2', 'km²', 1e6],
    ['ha', 'ha', 1e4],
    ['m2', 'm²', 1],
  ],
  LENGTH = [
    ['km', 'km', 1000],
    ['m', 'm', 1],
  ];
export const unitsFor = unit => (unit === 'm2' ? AREA : LENGTH);
const pick = (value, unit, wanted) => {
  const list = unitsFor(unit);
  return list.find(entry => entry[0] === wanted) || list.find(entry => Math.abs(value) >= entry[2]) || list.at(-1);
};

/**
 * Both results in one readable unit, with just enough decimals to show that they differ.
 * `alike` is true when they still match at six decimals.
 */
export function pairIn(planar, geodesic, unit, wanted) {
  const [key, label, factor] = pick(planar, unit, wanted),
    other = geodesic ?? planar;
  let digits = 2;
  if (other !== planar) while (digits < 6 && fixed(planar / factor, digits) === fixed(other / factor, digits)) digits += 1;
  const a = fixed(planar / factor, digits),
    b = fixed(other / factor, digits);
  return { key, label, planar: a, geodesic: b, alike: a === b && other !== planar };
}

/** The API's own number, with every decimal it returned. */
export function exact(value) {
  if (value == null) return '';
  const [whole, part] = String(Math.abs(value)).split('.');
  if (/e/.test(whole + (part || ''))) return String(value).replace('-', '−');
  return `${value < 0 ? '−' : ''}${BigInt(whole).toLocaleString('en-IN')}${part ? `.${part}` : ''}`;
}
export const symbol = unit => (unit === 'm2' ? 'm²' : unit || '');
export const gap = (value, unit) => {
  const size = Math.abs(value);
  return size >= 1e4 || (unit === 'm' && size >= 1000) ? compact(size, unit) : `${fixed(size, size < 0.001 && size > 0 ? 6 : 3)} ${symbol(unit)}`;
};
export const share = percent => `${percent > 0 ? '+' : percent < 0 ? '−' : ''}${fixed(Math.abs(percent), Math.abs(percent) < 0.0001 && percent ? 6 : 4)}%`;
