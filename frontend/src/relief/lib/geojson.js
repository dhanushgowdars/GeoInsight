export const collection = features => ({ type: 'FeatureCollection', features });
export const feature = (geometry, properties = {}) => ({ type: 'Feature', geometry, properties });
export const EMPTY = collection([]);
