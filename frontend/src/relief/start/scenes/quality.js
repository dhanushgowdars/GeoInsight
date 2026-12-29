import data from '../data/quality.json?url';
import { dim, only, round } from '../parts';

const CORAL = '#ff9176',
  PLAIN = '#a9bccb',
  HERO = 'Building 166';
const named = name => ['==', ['get', 'name'], name];

const away = ([x, y], [ax, ay], [bx, by]) => {
  const t = Math.min(Math.max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0), 1);
  return Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y);
};
/** Adds the two halves of each crossed outline as shapes of their own. The map cannot fill a shape that crosses itself. */
function withHalves(features) {
  const places = new Map(features.filter(({ properties }) => properties.layer === 'crossing').map(f => [f.properties.name, f.geometry.coordinates]));
  const halves = features
    .filter(({ properties }) => properties.layer === 'invalid')
    .map(({ properties, geometry }) => {
      const at = places.get(properties.name),
        ring = geometry.coordinates[0].slice(0, -1),
        side = i => away(at, ring[i], ring[(i + 1) % ring.length]),
        // The two sides that meet at the crossing.
        [i, j] = [...ring.keys()]
          .sort((a, b) => side(a) - side(b))
          .slice(0, 2)
          .sort((a, b) => a - b),
        loops = [ring.slice(i + 1, j + 1), [...ring.slice(j + 1), ...ring.slice(0, i + 1)]];
      return {
        type: 'Feature',
        properties: { ...properties, layer: 'half' },
        geometry: { type: 'MultiPolygon', coordinates: loops.map(loop => [[at, ...loop, at]]) },
      };
    });
  return [...features, ...halves];
}

/** Part of a village as a plan. Damaged outlines cross themselves, over the true footprint of the same building. */
export const quality = {
  data,
  about: 'A plan of village buildings. Most outlines are in order. Some cross themselves like a bow tie, and each of those carries a sign.',
  note: 'Shown: the example. Some outlines were damaged on purpose.',
  look: { ground: 'quiet', solid: false, names: false },
  // The map is turned a little, and more on a phone, so that no damaged building lies behind the headline.
  view: { box: [76.539853, 12.002233, 76.540872, 12.003246], bearing: -5, phone: { box: [76.540165, 12.003083, 76.540716, 12.003156], bearing: -26 } },
  arrange: withHalves,
  dress: map => {
    // Buildings are small: the picture needs to come closer than the ground pictures allow.
    map.setMaxZoom(20);
    dim(map, { opacity: 0 });
    map.setPaintProperty('ground', 'background-color', '#191d19');
    map.setLayoutProperty('shading', 'visibility', 'none');
    // The ground map keeps the buildings and streets as they really are, as quiet surfaces. Only the survey has lines.
    map.setPaintProperty('buildings', 'fill-color', '#2a322f');
    map.setPaintProperty('buildings', 'fill-opacity', 1);
    map.setPaintProperty('roads', 'line-color', '#232925');
    map.setPaintProperty('roads', 'line-opacity', 1);
    map.setPaintProperty('roads', 'line-width', ['interpolate', ['exponential', 2], ['zoom'], 14, 1, 20, 50]);
    map.moveLayer('roads', 'buildings');
  },
  layers: [
    { id: 'survey-roads', type: 'line', filter: only('Road'), layout: round, paint: { 'line-color': PLAIN, 'line-width': 1.2, 'line-opacity': 0.45 } },
    { id: 'survey-buildings', type: 'line', filter: only('Building'), layout: round, paint: { 'line-color': PLAIN, 'line-width': 1.3, 'line-opacity': 0.72 } },
    { id: 'halves', type: 'fill', filter: only('half'), paint: { 'fill-color': CORAL, 'fill-opacity': ['case', named(HERO), 0.5, 0.26] } },
    {
      id: 'invalid',
      type: 'line',
      filter: only('invalid'),
      layout: round,
      paint: { 'line-color': CORAL, 'line-width': ['case', named(HERO), 3, 2] },
    },
    {
      id: 'crossings',
      type: 'symbol',
      filter: ['all', only('crossing'), ['!', named(HERO)]],
      layout: { 'icon-image': 'sign:INVALID', 'icon-size': 0.75, 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    },
  ],
  labels: features => {
    const of = layer => features.filter(({ properties }) => properties.layer === layer),
      crossing = name => of('crossing').find(({ properties }) => properties.name === name).geometry.coordinates,
      damaged = of('invalid').length;
    const hero = { text: HERO, name: 'Outline crosses itself', at: crossing(HERO), colour: CORAL };
    return [
      { ...hero, reach: [38, 44], phone: { reach: [28, 38] } },
      // The same label straight below, for a window too narrow for the first. They overlap, so only one is ever shown.
      { ...hero, reach: [1, 68], phone: false },
      {
        text: `${damaged} like this`,
        name: `among ${damaged + of('Building').length} outlines`,
        at: crossing('Building 144'),
        colour: CORAL,
        reach: [60, 30],
        phone: false,
      },
    ];
  },
  paper: {
    Road: { colour: '#566369', mark: 'plain' },
    Building: { colour: PLAIN, mark: 'faint' },
    invalid: { colour: CORAL, mark: 'plain' },
    crossing: { colour: CORAL, mark: 'plain', sign: 'INVALID' },
  },
};
