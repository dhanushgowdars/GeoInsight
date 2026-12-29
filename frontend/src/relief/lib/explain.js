// Plain sentences for the codes the API returns. The server's own message is always shown next to them.
const REASONS = [
  [/self-intersection|ring self/i, 'Its outline crosses itself, so it was not measured.', 'Fix the crossing in the source file, then open the file again.'],
  [/too few points|at least/i, 'Its outline has too few points to make a shape.', 'Redraw the shape in the source file, then open the file again.'],
  [
    /hole lies outside|nested|interior/i,
    'A hole or inner ring sits outside the shape it belongs to.',
    'Fix the rings in the source file, then open the file again.',
  ],
];
const CODES = {
  INVALID_GEOMETRY: ['Its geometry is not valid, so it was not measured.', 'Repair the shape in the source file, then open the file again.'],
  EMPTY_GEOMETRY: ['It has no coordinates.', 'Check that the shape was included when the file was exported.'],
  CRS_MISSING: ['The file does not say which coordinate system it uses.', 'Add the missing .prj file to the zip, then open it again.'],
  VERTEX_LIMIT_EXCEEDED: ['It has more points than the server accepts for one feature.', 'Simplify or split the shape, then open the file again.'],
  TRANSFORM_FAILED: ['Its coordinates do not fall on the earth.', 'Check that longitude and latitude are in the right order and in degrees.'],
  PARSE_FAILED: ['Its geometry could not be read.', 'Export the file again from its source.'],
  UNSUPPORTED_GEOMETRY: ['This kind of geometry has no area or length.', 'Split it into areas, lines and points to measure each part.'],
};
export function explain(item) {
  const issue = item.issues?.find(entry => entry.severity === 'ERROR') || item.issues?.[0],
    message = item.error || issue?.message || '';
  const match = issue?.code === 'INVALID_GEOMETRY' && REASONS.find(([test]) => test.test(message)),
    code = CODES[issue?.code];
  const [what, fix] = match ? match.slice(1) : code || ['The server could not measure it.', 'See the message from the server in the details.'];
  return {
    what,
    fix,
    message,
    short:
      {
        INVALID_GEOMETRY: 'Invalid geometry',
        EMPTY_GEOMETRY: 'No coordinates',
        CRS_MISSING: 'No coordinate system',
        TRANSFORM_FAILED: 'Outside the earth',
        UNSUPPORTED_GEOMETRY: 'No measurement',
      }[issue?.code] || 'Not measured',
  };
}

/**
 * The reason and the position inside a server message such as "Invalid geometry: Self-intersection[76.5 12.0]".
 * The numbers stay as the server wrote them. A message of another form gives null and is shown as it is.
 */
export function faultOf(message) {
  const found = /^(?:[^:[\]]*:\s*)?([^:[\]]+)\[(-?[\d.]+(?:e-?\d+)?) (-?[\d.]+(?:e-?\d+)?)\]$/i.exec(String(message ?? '').trim());
  return found && { reason: found[1].trim(), x: found[2], y: found[3] };
}

/** Where and on what surface the planar value was measured, in words. */
export function gridOf(crs) {
  const zone = /^EPSG:32([67])(\d\d)$/.exec(crs || '');
  if (zone)
    return {
      name: `UTM zone ${Number(zone[2])}${zone[1] === '7' ? 'S' : 'N'}`,
      code: crs,
      detail: 'A flat grid for one six-degree strip of the earth. Scale changes slightly with distance from the middle of the strip.',
    };
  if (/proj=laea/.test(crs || ''))
    return { name: 'a local equal-area grid', code: crs, detail: 'A flat grid centred on this feature, used because it is too large for one UTM zone.' };
  if (/proj=aeqd/.test(crs || ''))
    return { name: 'a local equidistant grid', code: crs, detail: 'A flat grid centred on this feature, used because it is too large for one UTM zone.' };
  return { name: crs || 'the projected grid', code: crs, detail: '' };
}
