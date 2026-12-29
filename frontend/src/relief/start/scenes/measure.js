import data from '../data/measure.json?url';
import { only, round } from '../parts';

const BLUE = '#1b8dff',
  MINT = '#26e4b0',
  YELLOW = '#ffec3a',
  LAVENDER = '#c3a2fc',
  NIGHT = '#0a100d';
// What is named, the place on it that the line points to, and where the text stands.
const NAMED = [
  { name: 'Nugu Reservoir', colour: BLUE, at: [76.4447, 11.934], reach: [-90, -100], phone: { name: '', reach: [-46, -36] } },
  { name: 'Nugu High Level Canal', colour: YELLOW, at: [76.4794, 11.9699], reach: [-16, 84], phone: { name: '', at: [76.4609, 11.9837], reach: [10, -36] } },
  { name: 'Tank near Venkatachalapura', colour: MINT, at: [76.4985, 11.9225], reach: [-26, -18], phone: false },
];
// Lines are finer where the map is smaller.
const wide = (small, large) => ['interpolate', ['linear'], ['zoom'], 11, small, 12.3, large];

/** Land in relief with the outlines that were measured on it, each with its area or length. */
export const measure = {
  data,
  about: 'The Nugu reservoir in relief with its measured shoreline and area, the canal that leaves it with its length, and the tanks and villages around it.',
  note: 'Shown: the Nugu example.',
  look: { ground: 'natural', solid: true, names: false },
  // From the south-east: the reservoir lies across the window and the canal comes towards the viewer. On a phone it lies almost level,
  // and the map stands still because there is no room to move beside the headline.
  view: {
    box: [76.4285, 11.909, 76.488, 11.9877],
    pitch: 46,
    bearing: -38,
    zoom: 0.18,
    phone: { box: [76.4285, 11.909, 76.459, 11.9977], pitch: 40, bearing: -82, zoom: 0.42, sway: 0 },
  },
  sway: 4,
  dress(map) {
    // Roads would compete with the measured lines.
    map.setPaintProperty('roads', 'line-opacity', 0.12);
  },
  layers: [
    { id: 'reservoir', type: 'fill', filter: only('Reservoir'), paint: { 'fill-color': BLUE, 'fill-opacity': 0.14 } },
    {
      id: 'small-areas',
      type: 'fill',
      filter: only('Tank', 'Built-up area'),
      minzoom: 11.3,
      paint: { 'fill-color': ['match', ['get', 'layer'], 'Tank', MINT, LAVENDER], 'fill-opacity': 0.2 },
    },
    {
      id: 'built-up',
      type: 'line',
      filter: only('Built-up area'),
      minzoom: 11.3,
      layout: round,
      paint: { 'line-color': LAVENDER, 'line-width': 1.2, 'line-opacity': 0.75 },
    },
    {
      id: 'casing',
      type: 'line',
      filter: only('Reservoir', 'Canal'),
      layout: round,
      paint: { 'line-color': NIGHT, 'line-width': wide(4.6, 6.6), 'line-opacity': 0.6 },
    },
    { id: 'tanks', type: 'line', filter: only('Tank'), minzoom: 11.3, layout: round, paint: { 'line-color': MINT, 'line-width': 2.2 } },
    { id: 'canals', type: 'line', filter: only('Canal'), layout: round, paint: { 'line-color': YELLOW, 'line-width': wide(2, 2.8) } },
    { id: 'shoreline', type: 'line', filter: only('Reservoir'), layout: round, paint: { 'line-color': BLUE, 'line-width': wide(2.4, 3.6) } },
  ],
  labels: features => NAMED.map(label => ({ ...features.find(({ properties }) => properties.name === label.name).properties, ...label })),
  paper: { Reservoir: { colour: BLUE, mark: 'plain' }, Tank: { colour: MINT, mark: 'dots' }, Canal: { colour: YELLOW, mark: 'dash' } },
};
