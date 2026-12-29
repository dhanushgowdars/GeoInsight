import data from '../data/topology.json?url';
import { tile } from '../../lib/marks';
import { dim, middleOf, only, round } from '../parts';

const CORAL = '#ff8a66',
  YELLOW = '#f3c843',
  LAVENDER = '#c0a2ff',
  PARCEL = '#d3e2f0',
  GROUND = '#1c211d';

// The parcels of the three large overlaps, and the one that crosses the boundary.
const NAMED = ['F04', 'F05', 'F09', 'F10', 'F13', 'F14', 'F20'];

/** Only the land plan stays: no picture, relief, houses or place names, and roads just light enough to give a sense of place. */
function plain(map) {
  dim(map, { opacity: 0 });
  map.setPaintProperty('ground', 'background-color', GROUND);
  ['shading', 'buildings', 'labels-start'].filter(id => map.getLayer(id)).forEach(id => map.setLayoutProperty(id, 'visibility', 'none'));
  map.setPaintProperty('roads', 'line-color', '#b9c4b4');
  map.setPaintProperty('roads', 'line-opacity', 0.13);
  // The land outside the boundary is a narrow strip, so its dots stand closer than usual.
  map.addImage('close-dots', tile('dots', LAVENDER, true), { pixelRatio: 3 });
}
const fill = (id, colour, opacity) => ({ id, type: 'fill', filter: only(id.split('-')[0]), paint: { 'fill-color': colour, 'fill-opacity': opacity } });
const woven = (id, weave, colour) => ({ id, type: 'fill', filter: only(id.split('-')[0]), paint: { 'fill-pattern': `weave:${weave}:${colour}` } });
const edge = (id, colour, width, more) => ({
  id,
  type: 'line',
  filter: only(id.split('-')[0]),
  layout: round,
  paint: { 'line-color': colour, 'line-width': width, ...more },
});

// What each kind of result is called, where its label stands, and where it stands on a phone.
const LABELS = {
  overlap: { name: 'Largest overlap', colour: CORAL, reach: [22, -96], phone: { reach: [-26, -8] } },
  uncovered: { name: 'Not covered in total', colour: YELLOW, reach: [-62, -88], phone: false },
  outside: { name: 'Outside the boundary', colour: LAVENDER, at: [76.57585, 12.00611], reach: [-56, -2], phone: false },
};

/** Parcels of one site, with the places where their boundaries disagree. */
export const topology = {
  data,
  about: 'A plan of 25 parcels inside a site boundary, with overlaps, parts of the site in no parcel, and a parcel outside the boundary.',
  note: 'Shown: the example. The fields are invented, not land records.',
  look: { ground: 'quiet', solid: false, names: false },
  // Turned, so that the long side of the site runs down the tall free part beside the text.
  view: { box: [76.56, 12.0034, 76.5786, 12.0148], bearing: -50, zoom: 0.44, phone: { box: [76.5602, 12.0037, 76.5776, 12.0103], bearing: 0, zoom: 0 } },
  dress: plain,
  layers: [
    fill('parcel-fill', PARCEL, 0.075),
    edge('parcel-edge', PARCEL, 1.3, { 'line-opacity': 0.62 }),
    // The pattern is laid twice, which makes its lines stronger than its tint.
    fill('uncovered-ground', GROUND, 0.6),
    woven('uncovered-hatch', 'hatch', YELLOW),
    woven('uncovered-hatch-2', 'hatch', YELLOW),
    edge('uncovered-edge', YELLOW, 1.2),
    fill('outside-ground', '#5b4d7c', 1),
    { id: 'outside-dots', type: 'fill', filter: only('outside'), paint: { 'fill-pattern': 'close-dots' } },
    { id: 'outside-dots-2', type: 'fill', filter: only('outside'), paint: { 'fill-pattern': 'close-dots' } },
    edge('outside-edge', LAVENDER, 1.8),
    edge('boundary', '#ffffff', 2, { 'line-dasharray': [3, 2] }),
    // Overlaps less than a metre wide are results too: the edge keeps them visible as a fine line.
    fill('overlap-fill', CORAL, 1),
    edge('overlap-edge', CORAL, 1.4),
    {
      id: 'parcel-names',
      type: 'symbol',
      filter: ['in', ['get', 'id'], ['literal', NAMED]],
      minzoom: 14.6,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Mona Sans'], 'text-size': 12, 'text-padding': 4 },
      paint: { 'text-color': PARCEL, 'text-opacity': 0.6 },
    },
  ],
  labels: features =>
    Object.entries(LABELS).map(([layer, look]) => {
      const [largest] = features.filter(({ properties }) => properties.layer === layer).sort((a, b) => b.properties.value - a.properties.value);
      return { ...largest.properties, ...look, at: look.at || middleOf(largest) };
    }),
  paper: {
    parcel: { colour: PARCEL, mark: 'faint' },
    uncovered: { colour: YELLOW, mark: 'hatch' },
    outside: { colour: LAVENDER, mark: 'dots' },
    boundary: { colour: '#ffffff', mark: 'outline-dash' },
    overlap: { colour: CORAL, mark: 'strong' },
  },
};
