import { kindOf, shapeOf } from '../shared/geo';
import { layerOf } from '../shared/useWorkspace';

export const INK = '#17324a', PINK = '#b8145f', WATER = '#1f6fa8', RUST = '#a85200';

// A drafted sheet: pale stock, brown contours, thin linework. The survey carries the ink.
export const theme = {
  font: 'Barlow, "Noto Sans Kannada", sans-serif', outside: '#f1f4f3', paper: '#fafbf8', relief: 0.24,
  landcover: { forest: '#dfe9d9', wetland: '#dfe9d9', urban: '#eceae6' },
  park: '#7e9a78', contour: '#cbb08e', contourText: '#8f6c3f', water: '#cde2ec', shore: '#8bb3c8', stream: '#a5c8da',
  building: '#b4bfc5', buildingLine: '#93a1a9', road: '#b3bdc2', roadMain: '#7f8f99', roadCase: null, roadInk: '#9fadb5',
  grid: 'rgba(23,50,74,.2)', edge: '#8ea2ae', place: '#4a6172', placeWeight: 500, halo: 'rgba(250,251,248,.92)',
};

const select = { color: PINK, weight: 2.75, opacity: 1, fillOpacity: 1, fillColor: 'url(#hatch-selected)' };
const area = (color, pattern) => ({ geometry: 'polygon', style: { color, weight: 1.6, opacity: 1, fillColor: `url(#${pattern})`, fillOpacity: 1, dashArray: null }, hover: { weight: 2.75 }, selected: select });
const line = (color, weight, dashArray = null) => ({ geometry: 'line', style: { color, weight, opacity: 1, dashArray, fill: false }, hover: { weight: weight + 1.5 }, selected: { color: PINK, weight: weight + 1.8, opacity: 1, fill: false } });
const point = { geometry: 'point', radius: 4.5, style: { color: INK, weight: 1.6, opacity: 1, fillColor: '#fff', fillOpacity: 1 }, hover: { weight: 3 }, selected: { color: PINK, weight: 3, fillColor: '#fff', fillOpacity: 1, opacity: 1 } };

const KINDS = {
  Reservoir: area(WATER, 'hatch-water'), Tank: area(WATER, 'hatch-tank'), Canal: line(WATER, 2.4), River: line('#5b9cc4', 3.2),
  'Built-up area': area(INK, 'hatch-ink'), 'Village point': point, 'Not measured': { ...area(RUST, 'hatch-rust'), style: { ...area(RUST, 'hatch-rust').style, dashArray: '5 4' } },
};
const PLAIN = { polygon: area(INK, 'hatch-ink'), line: line(INK, 2.4), point, unsupported: point };
// A failed feature with no usable outline is marked at the position its message names.
const FAULT = { ...point, radius: 7, style: { color: RUST, weight: 2.5, opacity: 1, fillColor: '#fff', fillOpacity: 0.85, dashArray: '4 3' }, selected: { ...point.selected, dashArray: null } };
export const symbolFor = (kind, geometry) => kind === 'Not measured' && geometry !== 'polygon' && geometry !== 'line' ? FAULT : KINDS[kind] || PLAIN[geometry];
export const symbol = item => symbolFor(layerOf(item), kindOf(shapeOf(item)?.type || item.geometry_type));
