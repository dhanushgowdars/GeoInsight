import data from '../data/topology.json?url';
import { dim, middleOf, only, round } from '../parts';

const LOOK = {
  overlap: ['#ff8a66', 'strong', 'Overlap'],
  uncovered: ['#f3c843', 'hatch', 'Not covered'],
  outside: ['#c0a2ff', 'dots', 'Outside the boundary'],
};

/** Parcels of one site, with the places where their boundaries disagree. */
export const topology = {
  data,
  about: 'A plan of 25 parcels inside a site boundary, with overlaps, parts of the site in no parcel, and a parcel outside the boundary.',
  note: 'Shown: the example. The fields are invented, not land records.',
  look: { ground: 'quiet', solid: false, names: false },
  view: { box: [76.5602, 12.0037, 76.5776, 12.0151], bearing: 0 },
  dress: map => dim(map, { opacity: 0 }),
  layers: [
    { id: 'parcels', type: 'fill', filter: only('parcel'), paint: { 'fill-pattern': 'weave:faint:#d3e2f0' } },
    { id: 'parcel-edges', type: 'line', filter: only('parcel'), layout: round, paint: { 'line-color': '#d3e2f0', 'line-width': 1.6 } },
    ...Object.entries(LOOK).map(([layer, [colour, weave]]) => ({
      id: layer,
      type: 'fill',
      filter: only(layer),
      paint: { 'fill-pattern': `weave:${weave}:${colour}` },
    })),
    { id: 'boundary', type: 'line', filter: only('boundary'), paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-dasharray': [3, 1.6] } },
  ],
  labels: features =>
    features
      .filter(({ properties }) => LOOK[properties.layer] && properties.value > 5000)
      .sort((a, b) => b.properties.value - a.properties.value)
      .map(found => ({ ...found.properties, at: middleOf(found), name: LOOK[found.properties.layer][2], colour: LOOK[found.properties.layer][0] })),
  paper: {
    parcel: { colour: '#d3e2f0', mark: 'faint' },
    ...Object.fromEntries(Object.entries(LOOK).map(([layer, [colour, mark]]) => [layer, { colour, mark }])),
    boundary: { colour: '#ffffff', mark: 'outline-dash' },
  },
};
