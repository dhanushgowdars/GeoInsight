import { kindOf, shapeOf } from '../shared/geo';
import { layerOf } from '../shared/useWorkspace';

export const PETROL = '#0d3b44', MARIGOLD = '#f5a400';

// Terrain carries this map: relief and land cover in quiet greens, the survey in solid colour on top.
export const theme = {
  font: 'Commissioner, "Noto Sans Kannada", sans-serif', outside: '#e6ebdc', paper: '#eef1e4', relief: 0.46,
  landcover: { crop: '#eceee0', grass: '#e2e9d3', shrub: '#dbe6cb', forest: '#a9c9a4', wetland: '#bcd6cd', urban: '#e3ddd4' },
  park: null, contour: null, contourText: null, water: '#8dbcc6', shore: null, stream: '#96c0c8',
  building: '#c0b6a8', buildingLine: '#a99d8c', road: '#ffffff', roadMain: '#ffffff', roadCase: 'rgba(92,98,84,.42)',
  grid: null, edge: null, place: '#3d4b45', placeWeight: 520, halo: 'rgba(246,248,241,.85)',
};

const picked = { color: '#6b4300', weight: 2, opacity: 1, fillColor: MARIGOLD, fillOpacity: 0.86 };
const area = (color, fillOpacity = 0.55) => ({ geometry: 'polygon', color, style: { color, weight: 1.5, opacity: 1, fillColor: color, fillOpacity }, hover: { weight: 3, fillOpacity: Math.min(1, fillOpacity + 0.2) }, selected: picked });
const line = (color, weight) => ({ geometry: 'line', color, style: { color, weight, opacity: 1, fill: false }, hover: { weight: weight + 2 }, selected: { color: MARIGOLD, weight: weight + 3, opacity: 1, fill: false }, className: 'cased' });
const point = { geometry: 'point', color: '#14282c', radius: 5, style: { color: '#fff', weight: 1.8, opacity: 1, fillColor: '#14282c', fillOpacity: 1 }, hover: { weight: 3.5 }, selected: { color: '#6b4300', weight: 2.5, fillColor: MARIGOLD, fillOpacity: 1, opacity: 1 } };

const KINDS = {
  Reservoir: area('#0f6b80', 0.72), Tank: area('#2f93a8', 0.72), Canal: line('#0f5f8c', 3), River: line('#4d9fc0', 3.6),
  'Built-up area': area('#a4552c', 0.5), 'Village point': point, 'Not measured': area('#7d2150', 0.4),
};
const PLAIN = { polygon: area('#0f6b80'), line: line('#0f5f8c', 3), point, unsupported: point };
// A failed feature with no usable outline is marked at the position its message names.
const FAULT = { ...point, color: '#7d2150', radius: 7, style: { color: '#fff', weight: 2, opacity: 1, fillColor: '#7d2150', fillOpacity: 1 } };
export const symbolFor = (kind, geometry) => kind === 'Not measured' && geometry !== 'polygon' && geometry !== 'line' ? FAULT : KINDS[kind] || PLAIN[geometry];
export const symbol = item => symbolFor(layerOf(item), kindOf(shapeOf(item)?.type || item.geometry_type));
