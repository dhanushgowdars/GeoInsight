// Small helpers for the scenes.
export const only = (...layers) => ['in', ['get', 'layer'], ['literal', layers]];
export const round = { 'line-cap': 'round', 'line-join': 'round' };
/** The middle of the largest ring of a shape's box: a place for a label. */
export function middleOf({ geometry }) {
  const rings =
    geometry.type === 'MultiPolygon'
      ? geometry.coordinates.map(part => part[0])
      : geometry.type === 'Polygon'
        ? [geometry.coordinates[0]]
        : [geometry.coordinates];
  const boxes = rings.map(ring => {
    const x = ring.map(point => point[0]),
      y = ring.map(point => point[1]);
    return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
  });
  const [w, s, e, n] = boxes.sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0];
  return [(w + e) / 2, (s + n) / 2];
}
/** Turns the satellite picture down to a dark ground. 0 hides it. */
export function dim(map, { opacity = 1, brightness = 0.5, saturation = -0.7, contrast = 0 }) {
  map
    .getStyle()
    .layers.filter(({ id }) => id.startsWith('image-'))
    .forEach(({ id }) => {
      map.setPaintProperty(id, 'raster-opacity', opacity);
      map.setPaintProperty(id, 'raster-brightness-max', brightness);
      map.setPaintProperty(id, 'raster-saturation', saturation);
      map.setPaintProperty(id, 'raster-contrast', contrast);
    });
}
