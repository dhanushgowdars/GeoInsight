import { num } from '../../relief/lib/geo';
import { SIGNS } from '../../relief/lib/marks';

// One plain title and a next step for each code the API can return. The server's own message is always shown with the feature.
const CAUSES = {
  INVALID_GEOMETRY: ['Invalid geometry', 'The outline breaks a geometry rule, for example by crossing itself. Repair it in the source file.'],
  EMPTY_GEOMETRY: ['No coordinates', 'The feature has no coordinates to measure. Check that its shape was included when the file was exported.'],
  CRS_MISSING: ['No coordinate system', 'The file does not say which system its coordinates use. Add the missing .prj file to the zip.'],
  VERTEX_LIMIT_EXCEEDED: ['More points than the server accepts', 'The shape may be valid, but it was not measured. Simplify or split it.'],
  TRANSFORM_FAILED: [
    'Coordinates could not be converted',
    'They may lie outside the range of the coordinate system. Check the order of longitude and latitude, and that they are in degrees.',
  ],
  PARSE_FAILED: ['Geometry could not be read', 'Export the file again from its source.'],
  FEATURE_PROCESSING_FAILED: ['The measurement failed', 'Read the server’s message for the feature.'],
  UNSUPPORTED_GEOMETRY: [
    'No single measurement for this type',
    'The geometry can be drawn, but it mixes types. Split it into areas, lines and points to measure each.',
  ],
  PROJECTION_DISTORTION_WARNING: ['Measured, with a projection warning', 'Compare the planar and geodesic values before you choose one.'],
  MEASUREMENT_WARNING: ['Measured, with a warning', 'Read the server’s message for the feature.'],
};
/**
 * What the findings of a feature mean for it. INVALID and ERROR both come from the server's severity ERROR, which it gives only
 * to features it could not measure. UNSUPPORTED and WARNING come from its severity WARNING.
 */
export const LEVELS = {
  INVALID: { name: 'Invalid geometry', colour: SIGNS.INVALID.colour, mark: 'plain', state: 'bad', about: 'Not measured. The outline breaks a geometry rule.' },
  ERROR: { name: 'Measurement unavailable', colour: SIGNS.ERROR.colour, mark: 'plain', state: 'bad', about: 'Not measured for another reason.' },
  UNSUPPORTED: {
    name: 'Non-measurable type',
    colour: SIGNS.UNSUPPORTED.colour,
    mark: 'hatch',
    state: 'warning',
    about: 'Mixed geometry without one area or length.',
  },
  WARNING: { name: 'Needs review', colour: SIGNS.WARNING.colour, mark: 'dots', state: 'warning', about: 'Measured, and the server adds a warning.' },
  CLEAR: { name: 'No findings', colour: '#c6d6e2', mark: 'faint', state: 'ok', about: 'The checks reported nothing.' },
};
export const STATUS = { MEASURED: 'Measured', NOT_APPLICABLE: 'Position only', FAILED: 'Not measured', UNSUPPORTED: 'Non-measurable type' };
export const causeOf = code => CAUSES[code] || [String(code).replaceAll('_', ' ').toLowerCase(), 'Read the server’s message for the feature.'];

export function levelOf(findings) {
  const errors = findings.filter(issue => issue.severity === 'ERROR');
  if (errors.length) return errors.some(issue => issue.code === 'INVALID_GEOMETRY') ? 'INVALID' : 'ERROR';
  if (findings.some(issue => issue.code === 'UNSUPPORTED_GEOMETRY')) return 'UNSUPPORTED';
  return findings.length ? 'WARNING' : 'CLEAR';
}

/** Attaches the server's findings to the features they belong to. */
export function withFindings(items, report) {
  const found = new Map();
  report?.issues.forEach(issue => found.set(issue.feature_index, [...(found.get(issue.feature_index) || []), issue]));
  return items.map(item => {
    const findings = found.get(item.index) || [],
      level = levelOf(findings);
    return {
      ...item,
      findings,
      level,
      layer: LEVELS[level].name,
      state: LEVELS[level].state,
      sign: level === 'CLEAR' ? undefined : level,
      signText: findings.length ? causeOf(findings[0].code)[0] : '',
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

/** How many features have findings, in one sentence. A feature with several findings counts once. */
export function verdict({ summary: { total_features: total }, issues }) {
  const found = new Set(issues.map(issue => issue.feature_index)).size;
  if (!total) return 'This file has no features';
  if (total === 1) return found ? 'The only feature has a finding' : 'No findings for the only feature';
  if (!found) return `No findings for any of the ${num(total)} features`;
  return `${num(found)} of ${num(total)} features ${found === 1 ? 'has' : 'have'} findings`;
}

/** Every feature is counted once here, by what the server could do with it. */
export const resultsOf = summary =>
  [
    ['MEASURED', summary.measured, 'An area or a length was returned'],
    ['NOT_APPLICABLE', summary.not_applicable, 'Points have no area or length'],
    ['FAILED', summary.failed, 'No measurement is available'],
    ['UNSUPPORTED', summary.unsupported, 'Mixed geometry, drawn but not measured'],
  ].filter(([, count]) => count);
