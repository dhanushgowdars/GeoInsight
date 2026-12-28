import { centreOf, kindOf, nameOf, shapeOf } from './geo';

export const GEOMETRY_LABEL = { polygon: 'Areas', line: 'Lines', point: 'Points', unsupported: 'Other shapes' };

/** Adds display fields to an API measurement. The measurement values are not changed. */
export const present = item => {
  const shape = shapeOf(item),
    centre = centreOf(item) || (shape?.type === 'Point' ? shape.coordinates : null),
    warnings = [...new Set([...(item.warnings || []), ...(item.issues || []).filter(issue => issue.severity !== 'ERROR').map(issue => issue.message)])];
  return {
    ...item,
    name: nameOf(item),
    shape,
    centre,
    kind: kindOf(shape?.type || item.geometry_type),
    form: GEOMETRY_LABEL[kindOf(item.geometry_type)],
    notes: warnings,
    state: item.status === 'FAILED' ? 'bad' : warnings.length ? 'warning' : 'ok',
    percent: item.geodesic_measurement?.relative_difference_percent ?? null,
    difference: item.geodesic_measurement?.difference ?? null,
    geodesic: item.geodesic_measurement?.value ?? null,
    planar: item.measurement?.value ?? null,
    unit: item.measurement?.unit,
  };
};
