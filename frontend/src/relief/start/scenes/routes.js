import data from '../data/routes.json?url';
import { dim, only, round } from '../parts';

const CORAL = '#ff8f73',
  PALE = '#f3ecd2',
  GREEN = '#7fd8b6';

/** Roads that run through zones: pale outside, coral inside. */
export const routes = {
  data,
  about: 'Roads through Bandipur National Park and a zone around the reservoir. The parts inside a zone are marked and measured.',
  note: 'Shown: the example. The zone around the reservoir is invented.',
  look: { ground: 'natural', solid: true, names: false },
  view: { box: [76.39, 11.86, 76.55, 11.99], pitch: 40, bearing: 20 },
  dress: map => dim(map, { brightness: 0.7, saturation: -0.3 }),
  layers: [
    { id: 'zones', type: 'fill', filter: only('zone'), paint: { 'fill-pattern': `weave:dots:${GREEN}` } },
    { id: 'zone-edges', type: 'line', filter: only('zone'), paint: { 'line-color': GREEN, 'line-width': 1.6 } },
    { id: 'routes', type: 'line', filter: only('route'), layout: round, paint: { 'line-color': PALE, 'line-width': 3 } },
    { id: 'inside', type: 'line', filter: only('inside'), layout: round, paint: { 'line-color': CORAL, 'line-width': 6 } },
  ],
  labels: features =>
    features
      .filter(({ properties }) => properties.layer === 'inside')
      .map(found => ({ ...found.properties, name: 'inside the zone', at: found.geometry.coordinates[found.geometry.coordinates.length >> 1], colour: CORAL })),
  paper: { zone: { colour: GREEN, mark: 'dots' }, route: { colour: PALE, mark: 'plain' }, inside: { colour: CORAL, mark: 'plain' } },
};
