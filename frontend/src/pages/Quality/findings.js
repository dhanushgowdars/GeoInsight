import { num } from '../../relief/lib/geo';

// One plain title and a next step for each code the API can return. The server's own message is always shown with the feature.
const CAUSES = {
  INVALID_GEOMETRY: ['The outline is not valid', 'Repair the outline in the source file.'],
  EMPTY_GEOMETRY: ['The shape has no coordinates', 'Check that the shape was included when the file was exported.'],
  CRS_MISSING: ['No coordinate system', 'Add the missing .prj file to the zip.'],
  VERTEX_LIMIT_EXCEEDED: ['Too many points in one shape', 'Simplify or split the shape.'],
  TRANSFORM_FAILED: ['The coordinates are not on the earth', 'Check the order of longitude and latitude, and that they are in degrees.'],
  PARSE_FAILED: ['The geometry could not be read', 'Export the file again from its source.'],
  FEATURE_PROCESSING_FAILED: ['The server could not measure it', 'Read the server’s message for the feature.'],
  UNSUPPORTED_GEOMETRY: ['A mixed shape with no single area or length', 'Split it into areas, lines and points.'],
  PROJECTION_DISTORTION_WARNING: ['The map projection stretches this shape', 'Compare the planar and geodesic values before you use either.'],
  MEASUREMENT_WARNING: ['The server advises care with this value', 'Read the server’s message for the feature.'],
};
export const LEVELS = {
  ERROR: { name: 'Cannot be used', one: 'cannot be used', colour: '#ff9a85', mark: 'plain', state: 'bad' },
  WARNING: { name: 'Check first', one: 'needs a check', colour: '#ffec3a', mark: 'hatch', state: 'warning' },
  CLEAR: { name: 'No findings', one: 'has no findings', colour: '#bddeff', mark: 'plain', state: 'ok' },
};
export const causeOf = code => CAUSES[code] || [String(code).replaceAll('_', ' ').toLowerCase(), 'Read the server’s message for the feature.'];

/** Attaches the findings to the features they belong to. The level is that of the most serious finding. */
export function withFindings(items, report) {
  const found = new Map();
  report?.issues.forEach(issue => found.set(issue.feature_index, [...(found.get(issue.feature_index) || []), issue]));
  return items.map(item => {
    const findings = found.get(item.index) || [],
      level = findings.some(issue => issue.severity === 'ERROR') ? 'ERROR' : findings.length ? 'WARNING' : 'CLEAR';
    return {
      ...item,
      findings,
      level,
      layer: LEVELS[level].name,
      state: LEVELS[level].state,
      text: `${item.id} ${item.name} ${item.geometry_type} ${findings.map(issue => `${issue.code} ${causeOf(issue.code)[0]} ${issue.message}`).join(' ')} ${JSON.stringify(item.properties ?? {})}`.toLowerCase(),
    };
  });
}

/** Findings grouped by cause: errors before warnings, then the most common first. */
export function causesOf(items) {
  const groups = new Map();
  items.forEach(item =>
    item.findings.forEach(issue => {
      if (!groups.has(issue.code)) groups.set(issue.code, { code: issue.code, severity: issue.severity, items: [] });
      const group = groups.get(issue.code);
      if (issue.severity === 'ERROR') group.severity = 'ERROR';
      if (group.items.at(-1) !== item) group.items.push(item);
    }),
  );
  return [...groups.values()].sort((a, b) => (a.severity === b.severity ? b.items.length - a.items.length : a.severity === 'ERROR' ? -1 : 1));
}

/** The first thing a surveyor needs to know, in one sentence. Counts are the server's. */
export function verdict({ total_features: total, error_features: errors, warning_features: warnings }) {
  if (!total) return 'This file has no features';
  const of = total === 1 ? 'The only feature' : null;
  if (errors === total) return of ? `${of} cannot be used` : `None of the ${num(total)} features can be used`;
  if (errors) return `${num(errors)} of ${num(total)} features cannot be used`;
  if (warnings) return of ? `${of} needs a check` : `${num(warnings)} of ${num(total)} features ${warnings === 1 ? 'needs' : 'need'} a check`;
  return of ? `${of} passed every check` : `All ${num(total)} features passed every check`;
}
