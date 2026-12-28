import { compact, num } from '../../relief/lib/geo';
import { extentOf } from '../../relief/map/base';
import { resultItem, sourceItems } from '../../relief/analysis/sources';

export const LOOKS = {
  overlap: { name: 'Overlaps', colour: '#ff8a66', mark: 'strong' },
  uncovered: { name: 'Not covered', colour: '#f3c843', mark: 'hatch' },
  outside: { name: 'Outside the boundary', colour: '#c0a2ff', mark: 'dots' },
  parcel: { name: 'Parcels', colour: '#d3e2f0', mark: 'faint' },
  boundary: { name: 'Site boundary', colour: '#ffffff', mark: 'outline-dash' },
  // Only used while one overlap is open, to tell its two parcels apart.
  first: { name: 'First parcel', colour: '#f0d28a', mark: 'faint' },
  second: { name: 'Second parcel', colour: '#7cc4f5', mark: 'faint' },
};
export const area = value => (value > 0 && value < 0.01 ? `${num(value, 6)} m²` : compact(value, 'm2'));

/** An empty frame around a finding, so the camera leaves some of its surroundings in view. The shape itself is not changed. */
export function frameOf(item, room) {
  const [w, s, e, n] = extentOf([item]),
    x = ((e - w) * (room - 1)) / 2,
    y = ((n - s) * (room - 1)) / 2;
  return {
    index: `around-${item.index}`,
    shape: {
      type: 'LineString',
      coordinates: [
        [w - x, s - y],
        [e + x, n + y],
      ],
    },
  };
}

const touches = (a, b) => a && b && a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/**
 * Joins the server's list of overlaps with its shapes and with the parcels they belong to.
 * The server names parcels by ID. When a file repeats an ID, the parcels lying at the overlap are used; if that
 * is still not certain, the overlap is marked as unclear and no parcel is claimed.
 */
export function relationsOf(result, files) {
  const parcels = sourceItems(files.survey, LOOKS.parcel.name, 200),
    boundary = sourceItems(files.reference, LOOKS.boundary.name, 200 + parcels.length);
  if (!result) return { parcels, boundary, overlaps: [], gaps: [] };
  const shapes = result.geojson.features,
    pictures = shapes.filter(feature => feature.properties.category === 'overlap_area'),
    byId = new Map();
  parcels.forEach(parcel => byId.set(String(parcel.id), [...(byId.get(String(parcel.id)) || []), parcel]));
  const extents = new Map(),
    extent = parcel => {
      if (!extents.has(parcel)) extents.set(parcel, extentOf([parcel]));
      return extents.get(parcel);
    };
  const overlaps = result.overlap_issues.map((issue, index) => {
    const feature = pictures[index],
      here = feature && extentOf([{ shape: feature.geometry }]);
    const find = id => {
      const list = byId.get(String(id)) || [];
      return list.length > 1 ? list.filter(parcel => touches(extent(parcel), here)) : list;
    };
    const first = find(issue.feature_a),
      second = find(issue.feature_b),
      same = String(issue.feature_a) === String(issue.feature_b),
      pair = same ? (first.length === 2 ? first : null) : first.length === 1 && second.length === 1 ? [first[0], second[0]] : null;
    const names = pair ? pair.map(parcel => parcel.name) : [String(issue.feature_a), String(issue.feature_b)];
    return {
      ...(feature ? resultItem(feature, {}) : { kind: 'polygon', shape: null, geometry_type: 'Polygon', state: 'ok', percent: null, id: null }),
      result: true,
      index,
      issue,
      pair,
      names,
      name: `${names[0]} and ${names[1]}`,
      layer: LOOKS.overlap.name,
      planar: issue.overlap_area_m2,
      unit: 'm2',
      text: `${names.join(' ')} ${issue.feature_a} ${issue.feature_b}`.toLowerCase(),
    };
  });
  const against = result.boundary_comparison,
    gaps = against
      ? [
          ['uncovered', 'uncovered_within_reference', against.uncovered_area_m2],
          ['outside', 'outside_reference', against.outside_reference_area_m2],
        ].map(([key, category, value], i) => {
          const feature = shapes.find(entry => entry.properties.category === category);
          return {
            ...(feature ? resultItem(feature, {}) : { kind: 'polygon', shape: null, geometry_type: 'None', state: 'ok', percent: null, id: null }),
            result: true,
            index: 190 + i,
            gap: key,
            name: LOOKS[key].name,
            layer: LOOKS[key].name,
            planar: value,
            unit: 'm2',
          };
        })
      : [];
  return { parcels, boundary, overlaps, gaps };
}

/** The result in one sentence. */
export function outcome(result) {
  const pairs = result.overlap_pair_count;
  return pairs === 0 ? 'No parcels overlap' : pairs === 1 ? '1 pair of parcels overlaps' : `${num(pairs)} pairs of parcels overlap`;
}
