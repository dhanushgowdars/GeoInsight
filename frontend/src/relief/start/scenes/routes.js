import data from '../data/routes.json?url';
import { dim, only, round } from '../parts';

const CORAL = '#ff8f73',
  PALE = '#f3ecd2',
  GREEN = '#7fd8b6',
  NIGHT = '#0c120f',
  HERO = 'ROAD-1';

const isHero = ['==', ['coalesce', ['get', 'route'], ['get', 'id']], HERO];
// The main road is wider than its neighbours.
const wide = (main, other) => ['case', isHero, main, other];
const middle = ({ geometry }) => geometry.coordinates[geometry.coordinates.length >> 1];

/** One road that runs through two zones, with its smaller neighbours: pale outside, coral inside. */
export const routes = {
  data,
  about: 'A road that runs through a zone around the reservoir and through Bandipur National Park. The parts inside a zone are marked and measured.',
  note: 'Shown: the example. The zone around the reservoir is invented.',
  look: { ground: 'natural', solid: true, names: false },
  // Seen from the west, so that the road runs from the near edge of the window to the far one.
  // On a phone it is seen from the north: the road runs across the band and the park lies behind it, not under the text.
  view: {
    box: [76.4, 11.886, 76.61, 12.0],
    pitch: 44,
    bearing: 101,
    zoom: 0.4,
    phone: { box: [76.41, 11.925, 76.615, 12.015], pitch: 36, bearing: 194, zoom: 0.16 },
  },
  dress: map => {
    dim(map, { brightness: 0.6, saturation: -0.48, contrast: 0.16 });
    // Turns the red soil a little towards the forest, so that only the road is coral.
    ['image-0', 'image-1'].filter(id => map.getLayer(id)).forEach(id => map.setPaintProperty(id, 'raster-hue-rotate', 18));
    // Where the imagery ends the ground goes on in about the same tone.
    map.setPaintProperty('ground', 'background-color', '#252a1e');
    map.setPaintProperty('roads', 'line-opacity', 0.12);
  },
  /** Leaves out the road far to the west, and adds a point where the main road enters or leaves a zone: the ends of each part inside. */
  arrange: features => [
    ...features.filter(({ properties }) => properties.id !== 'ROAD-4'),
    ...features
      .filter(({ properties }) => properties.layer === 'inside' && properties.route === HERO)
      .flatMap(({ geometry: { coordinates } }) =>
        [coordinates[0], coordinates.at(-1)].map(at => ({
          type: 'Feature',
          properties: { layer: 'crossing' },
          geometry: { type: 'Point', coordinates: at },
        })),
      ),
  ],
  layers: [
    { id: 'zones', type: 'fill', filter: only('zone'), paint: { 'fill-pattern': `weave:dots:${GREEN}` } },
    { id: 'zone-casing', type: 'line', filter: only('zone'), layout: round, paint: { 'line-color': NIGHT, 'line-width': 4.5, 'line-opacity': 0.5 } },
    { id: 'zone-edges', type: 'line', filter: only('zone'), layout: round, paint: { 'line-color': GREEN, 'line-width': 1.8 } },
    { id: 'route-casing', type: 'line', filter: only('route'), layout: round, paint: { 'line-color': NIGHT, 'line-width': wide(9, 5), 'line-opacity': 0.85 } },
    { id: 'routes', type: 'line', filter: only('route'), layout: round, paint: { 'line-color': PALE, 'line-width': wide(4.6, 2.2) } },
    {
      id: 'inside-casing',
      type: 'line',
      filter: only('inside'),
      layout: { 'line-join': 'round' },
      paint: { 'line-color': NIGHT, 'line-width': wide(12, 6.5) },
    },
    { id: 'inside', type: 'line', filter: only('inside'), layout: { 'line-join': 'round' }, paint: { 'line-color': CORAL, 'line-width': wide(7.6, 3.6) } },
    {
      id: 'crossings',
      type: 'circle',
      filter: only('crossing'),
      paint: { 'circle-radius': 5, 'circle-color': NIGHT, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.4 },
    },
  ],
  labels: features => {
    const zones = Object.fromEntries(features.filter(({ properties }) => properties.layer === 'zone').map(({ properties: { id, name } }) => [id, name])),
      part = (zone, rest) => {
        const found = features.find(({ properties }) => properties.route === HERO && properties.zone === zone && properties.layer === 'inside'),
          name = zones[zone];
        return { ...found.properties, name: `in ${name.endsWith('Park') ? '' : 'the '}${name}`, at: middle(found), colour: CORAL, dot: false, ...rest };
      },
      road = features.find(({ properties }) => properties.id === HERO),
      buffer = part('BUFFER', { reach: [-34, -56], phone: { reach: [-14, 42] } }),
      park = part('BANDIPUR', { reach: [26, -44], phone: false }),
      between = road.geometry.coordinates.filter(([x]) => x > buffer.at[0] + 0.03 && x < park.at[0] - 0.03);
    return [
      buffer,
      park,
      {
        ...road.properties,
        name: `${road.properties.name}, whole length`,
        at: between[between.length >> 1],
        colour: PALE,
        dot: false,
        reach: [-34, -20],
        phone: false,
      },
    ];
  },
  paper: {
    zone: { colour: GREEN, mark: 'dots' },
    route: { colour: PALE, mark: 'plain' },
    inside: { colour: CORAL, mark: 'plain' },
    crossing: { colour: '#ffffff', mark: 'plain' },
  },
};
