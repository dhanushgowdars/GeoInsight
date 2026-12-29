import data from '../data/compare.json?url';
import { dim, middleOf, only, round } from '../parts';

const LOOK = { removed: ['#ff9176', 'hatch', 'Removed'], added: ['#26e4b0', 'cross', 'Added'], unchanged_overlap: ['#86b4f8', 'plain', 'Unchanged'] };

/** One place at two times: both outlines, and what lies between them. */
export const compare = {
  data,
  about: 'The Nugu reservoir from above with an earlier and a later outline. The area removed, added and unchanged between them is marked.',
  note: 'Shown: the example. The later outline is invented.',
  look: { ground: 'quiet', solid: false, names: false },
  view: { box: [76.4284, 11.909, 76.459, 11.9876], bearing: 0 },
  dress: map => dim(map, { brightness: 0.4 }),
  layers: [
    ...Object.entries(LOOK).map(([layer, [colour, weave]]) => ({
      id: layer,
      type: 'fill',
      filter: only(layer),
      paint: { 'fill-pattern': `weave:${weave}:${colour}` },
    })),
    { id: 'later', type: 'line', filter: only('later'), layout: round, paint: { 'line-color': '#ffffff', 'line-width': 2 } },
    { id: 'earlier', type: 'line', filter: only('earlier'), paint: { 'line-color': '#ffc46b', 'line-width': 1.8, 'line-dasharray': [3, 1.6] } },
  ],
  labels: features =>
    features
      .filter(({ properties }) => LOOK[properties.layer])
      .map(found => ({ ...found.properties, at: middleOf(found), name: LOOK[found.properties.layer][2], colour: LOOK[found.properties.layer][0] })),
  paper: {
    ...Object.fromEntries(Object.entries(LOOK).map(([layer, [colour, mark]]) => [layer, { colour, mark }])),
    earlier: { colour: '#ffc46b', mark: 'outline-dash' },
  },
};
