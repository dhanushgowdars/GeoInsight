const cache = new WeakMap();
/** The feature's own outline as an SVG path. Points closer than half a pixel are skipped, so large shapes stay light. */
export function outline(shape, width, height, pad) {
  if (!shape?.coordinates && !shape?.geometries) return null;
  const key = `${width}:${height}:${pad}`,
    known = cache.get(shape);
  if (known?.key === key) return known.path;
  const lines = [],
    collect = (geometry, close) => {
      const c = geometry.coordinates;
      if (geometry.type === 'Polygon') c.forEach(ring => lines.push([ring, true]));
      else if (geometry.type === 'MultiPolygon') c.flat().forEach(ring => lines.push([ring, true]));
      else if (geometry.type === 'LineString') lines.push([c, close]);
      else if (geometry.type === 'MultiLineString') c.forEach(line => lines.push([line, false]));
      else geometry.geometries?.forEach(part => collect(part, false));
    };
  collect(shape, false);
  if (!lines.length) return null;
  let w = Infinity,
    s = Infinity,
    e = -Infinity,
    n = -Infinity,
    west = 0;
  lines.forEach(([line]) =>
    line.forEach(p => {
      w = Math.min(w, p[0]);
      e = Math.max(e, p[0]);
    }),
  );
  if (e - w > 180) {
    west = 360;
    w = Infinity;
    e = -Infinity;
    lines.forEach(([line]) =>
      line.forEach(p => {
        const x = p[0] < 0 ? p[0] + west : p[0];
        w = Math.min(w, x);
        e = Math.max(e, x);
      }),
    );
  }
  lines.forEach(([line]) =>
    line.forEach(p => {
      s = Math.min(s, p[1]);
      n = Math.max(n, p[1]);
    }),
  );
  const kx = Math.max(Math.cos(((s + n) / 360) * Math.PI), 0.02),
    scale = Math.min((width - pad * 2) / Math.max((e - w) * kx, 1e-9), (height - pad * 2) / Math.max(n - s, 1e-9)),
    ox = (width - (e - w) * kx * scale) / 2,
    oy = (height - (n - s) * scale) / 2;
  const path = lines
    .map(([line, close]) => {
      let px = Infinity,
        py = Infinity,
        out = '';
      line.forEach((p, index) => {
        const x = ox + ((west && p[0] < 0 ? p[0] + west : p[0]) - w) * kx * scale,
          y = oy + (n - p[1]) * scale;
        if (index && index < line.length - 1 && Math.abs(x - px) + Math.abs(y - py) < 0.6) return;
        out += `${out ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        px = x;
        py = y;
      });
      return out + (close ? 'Z' : '');
    })
    .join('');
  cache.set(shape, { key, path });
  return path;
}
