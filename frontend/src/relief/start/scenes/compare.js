import data from '../data/compare.json?url';
import { dim, only, round } from '../parts';

const EARLIER = '#ffc46b',
  LATER = '#ffffff',
  REMOVED = '#ff9176',
  ADDED = '#26e4b0',
  UNCHANGED = '#86b4f8';
// Where each label points: a removed bay, the added bay, the outer line and the inner line.
const NAMED = {
  removed: { name: 'Removed', colour: REMOVED, at: [76.4336, 11.93178], reach: [-34, -34], phone: { at: [76.45655, 11.9489], reach: [44, -23] } },
  added: { name: 'Added', colour: ADDED, at: [76.43727, 11.96151], reach: [-66, -20], phone: { reach: [40, -18] } },
  earlier: { name: 'Earlier', colour: EARLIER, at: [76.4589, 11.949], reach: [26, -26], phone: false },
  later: { name: 'Later', colour: LATER, at: [76.43627, 11.94648], reach: [34, 8], phone: false },
};
const byZoom = (far, near) => ['interpolate', ['linear'], ['zoom'], 11.8, far, 13, near];
const solid = (id, colour, opacity) => ({ id: `${id}-ground`, type: 'fill', filter: only(id), paint: { 'fill-color': colour, 'fill-opacity': opacity } });
const woven = (id, colour, weave) => ({ id, type: 'fill', filter: only(id), paint: { 'fill-pattern': `weave:${weave}:${colour}` } });

/** One place at two times: both outlines, and what lies between them. */
export const compare = {
  data,
  about: 'The Nugu reservoir from above with an earlier and a later outline. The area removed, added and unchanged between them is marked.',
  note: 'Shown: the example. The later outline is invented.',
  look: { ground: 'quiet', solid: false, names: false },
  view: { box: [76.4284, 11.909, 76.459, 11.9876], bearing: -32, zoom: 0.3, phone: { box: [76.4274, 11.909, 76.458, 11.9876], bearing: -90, zoom: 0.22 } },
  dress(map) {
    dim(map, { brightness: 0.4, saturation: -1, contrast: 0.2 });
    map.setPaintProperty('roads', 'line-opacity', 0.16);
    map.setPaintProperty('shading', 'hillshade-highlight-color', '#c9cfca');
    map.setPaintProperty('shading', 'hillshade-exaggeration', 0.14);
  },
  layers: [
    // An even ground under the whole subject, so that the photograph does not change its colours.
    solid('earlier', '#141a1c', 1),
    solid('later', '#141a1c', 1),
    solid('unchanged_overlap', UNCHANGED, 0.16),
    solid('removed', REMOVED, 0.55),
    woven('removed', REMOVED, 'hatch'),
    solid('added', ADDED, 0.45),
    woven('added', ADDED, 'cross'),
    { id: 'later', type: 'line', filter: only('later'), layout: round, paint: { 'line-color': LATER, 'line-width': byZoom(1.5, 2.4) } },
    { id: 'earlier', type: 'line', filter: only('earlier'), paint: { 'line-color': EARLIER, 'line-width': byZoom(1.4, 2.2), 'line-dasharray': [2.6, 1.6] } },
  ],
  labels: features => Object.entries(NAMED).map(([layer, look]) => ({ ...features.find(({ properties }) => properties.layer === layer).properties, ...look })),
  paper: {
    unchanged_overlap: { colour: UNCHANGED, mark: 'plain' },
    removed: { colour: REMOVED, mark: 'hatch' },
    added: { colour: ADDED, mark: 'cross' },
    later: { colour: LATER, mark: 'outline' },
    earlier: { colour: EARLIER, mark: 'outline-dash' },
  },
};
