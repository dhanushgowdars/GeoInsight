import data from '../data/quality.json?url';
import { dim, only, round } from '../parts';

const CORAL = '#ff9176',
  PLAIN = '#c6d6e2';

/** A village as a plan of its buildings, with the damaged outlines signed. */
export const quality = {
  data,
  about: 'A plan of a village. Most building outlines are in order; those that cross themselves carry a sign.',
  note: 'Shown: the example. Some outlines were damaged on purpose.',
  look: { ground: 'quiet', solid: false, names: false },
  view: { box: [76.536, 11.9995, 76.5445, 12.0052], bearing: 0 },
  dress: map => dim(map, { opacity: 0 }),
  layers: [
    { id: 'survey-roads', type: 'line', filter: only('Road'), layout: round, paint: { 'line-color': PLAIN, 'line-width': 1.5 } },
    { id: 'survey-buildings', type: 'line', filter: only('Building'), paint: { 'line-color': PLAIN, 'line-width': 1.2 } },
    { id: 'invalid', type: 'line', filter: only('invalid'), paint: { 'line-color': CORAL, 'line-width': 2 } },
    { id: 'crossings', type: 'symbol', filter: only('crossing'), layout: { 'icon-image': 'sign:INVALID', 'icon-allow-overlap': true } },
  ],
  labels: () => [],
  paper: {
    Road: { colour: PLAIN, mark: 'plain' },
    Building: { colour: PLAIN, mark: 'faint' },
    invalid: { colour: CORAL, mark: 'plain' },
    crossing: { colour: CORAL, mark: 'plain', sign: 'INVALID' },
  },
};
