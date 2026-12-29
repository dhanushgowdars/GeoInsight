import data from '../data/measure.json?url';
import { middleOf, only, round } from '../parts';

const BLUE = '#1b8dff',
  MINT = '#26e4b0',
  YELLOW = '#ffec3a';
const NAMED = [
  ['Nugu Reservoir', [70, -40], BLUE],
  ['Tank near Venkatachalapura', [30, -30], MINT],
];

/** Land in relief with the outlines that were measured on it, each with its area or length. */
export const measure = {
  data,
  about: 'The Nugu reservoir in relief, with its measured outline and area, and the tanks and canals around it.',
  note: 'Shown: the Nugu example.',
  look: { ground: 'natural', solid: true, names: false },
  view: { box: [76.426, 11.908, 76.51, 11.99], pitch: 56, bearing: -14, zoom: 0.5, phone: { box: [76.428, 11.909, 76.46, 11.988], pitch: 40, zoom: 0.2 } },
  sway: 5,
  dress() {},
  layers: [
    { id: 'reservoir', type: 'fill', filter: only('Reservoir'), paint: { 'fill-color': BLUE, 'fill-opacity': 0.25 } },
    { id: 'tanks', type: 'fill', filter: only('Tank'), paint: { 'fill-pattern': `weave:dots:${MINT}` } },
    {
      id: 'outlines',
      type: 'line',
      filter: only('Reservoir', 'Tank'),
      layout: round,
      paint: { 'line-color': ['match', ['get', 'layer'], 'Tank', MINT, BLUE], 'line-width': 2.6 },
    },
    { id: 'canals', type: 'line', filter: only('Canal'), paint: { 'line-color': YELLOW, 'line-width': 2.6 } },
  ],
  labels: features =>
    NAMED.map(([name, reach, colour]) => {
      const found = features.find(({ properties }) => properties.name === name);
      return { ...found.properties, at: middleOf(found), reach, colour };
    }),
  paper: { Reservoir: { colour: BLUE, mark: 'plain' }, Tank: { colour: MINT, mark: 'dots' }, Canal: { colour: YELLOW, mark: 'dash' } },
};
