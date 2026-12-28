import { getGeojson } from '../../services/geospatialService';
import { saveJson } from '../lib/save';

/** Features of one input as map items. `from` keeps their numbers apart from those of the other layers. */
export const sourceItems = (dataset, layer, from) => (dataset?.items || []).map(item => ({ ...item, layer, record: item.index, index: from + item.index }));

/** A shape from the server's result as a map item. */
export const resultItem = (feature, extra) => {
  const type = feature.geometry.type;
  return {
    id: null,
    shape: feature.geometry,
    geometry: feature.geometry,
    geometry_type: type,
    kind: /Polygon/.test(type) ? 'polygon' : /Line/.test(type) ? 'line' : 'point',
    state: 'ok',
    percent: null,
    result: true,
    ...extra,
  };
};

/** Saves the server's result with the source features it was worked out from: the same file V3 saved. */
export async function saveResult(name, result, files, roles, signal) {
  const used = Object.keys(roles).filter(role => files[role]),
    sets = await Promise.all(used.map(role => getGeojson(files[role].metadata.id, signal)));
  const _sourceFeatures = sets.flatMap(({ features = [] }, at) =>
    features
      .filter(feature => feature?.geometry)
      .map((feature, i) => ({ ...feature, _category: roles[used[at]], _key: `${used[at]}-${i}`, properties: { ...feature.properties } })),
  );
  saveJson({ ...result, _sourceFeatures }, name);
}
