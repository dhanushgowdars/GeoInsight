// Canvas basemap drawn from a small local extract, so each concept has its own cartography.
import L from 'leaflet';
import { fromUtm } from './geo';
import nuguRelief from '../fixtures/relief-nugu.webp';
import paivalikeRelief from '../fixtures/relief-paivalike.webp';

const SOURCES = [
  { name: 'nugu', near: [76.5, 12.0], relief: nuguRelief, load: () => import('../fixtures/basemap-nugu.json') },
  { name: 'paivalike', near: [75.0, 12.66], relief: paivalikeRelief, load: () => import('../fixtures/basemap-paivalike.json') },
];
export const ATTRIBUTION = 'Map data © OpenStreetMap contributors, Overture Maps Foundation. Terrain: AWS Terrain Tiles.';

const mx = lon => (lon + 180) / 360;
const my = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
const loaded = new Map();

function decode(raw) {
  const [ox, oy] = raw.origin;
  const path = flat => {
    const xy = new Float64Array(flat.length);
    let ix = 0, iy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < flat.length; i += 2) {
      ix += flat[i]; iy += flat[i + 1];
      const x = xy[i] = mx(ox + ix / 1e5), y = xy[i + 1] = my(oy + iy / 1e5);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { xy, box: [x0, y0, x1, y1] };
  };
  return {
    ...raw,
    landcover: raw.landcover.map(([kind, polys]) => [kind, polys.map(rings => rings.map(path))]),
    water: raw.water.map(([name, polys]) => [name, polys.map(rings => rings.map(path))]),
    park: raw.park.map(([name, polys]) => [name, polys.map(rings => rings.map(path))]),
    streams: raw.streams.map(([kind, name, line]) => ({ kind, name, ...path(line) })),
    roads: raw.roads.map(([kind, line]) => ({ kind, ...path(line) })),
    buildings: raw.buildings.map(path),
    contours: raw.contours.map(([level, line]) => ({ level, ...path(line) })),
    places: raw.places.map(([name, lon, lat]) => ({ name, x: mx(lon), y: my(lat) })),
  };
}

export async function basemapFor(center) {
  const source = SOURCES.find(item => Math.hypot(item.near[0] - center[0], item.near[1] - center[1]) < 0.4);
  if (!source) return null;
  if (!loaded.has(source.name)) {
    const image = new Image();
    image.src = source.relief;
    const [data] = await Promise.all([source.load(), image.decode().catch(() => {})]);
    loaded.set(source.name, { ...decode(data.default), image });
  }
  return loaded.get(source.name);
}

const RANK = { primary: 5, secondary: 4, tertiary: 3, unclassified: 2, residential: 2, living_street: 2 };

const spacer = () => { const boxes = []; return box => { if (boxes.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) return false; boxes.push(box); return true; }; };

export const Basemap = L.Renderer.extend({
  options: { padding: 0.35, pane: 'tilePane' },
  // `labels` draws only place names, on a second canvas above the survey features.
  initialize(theme, labels = false) { L.Renderer.prototype.initialize.call(this, labels ? { pane: 'shadowPane' } : {}); this.labels = labels; this.theme = theme; this.show = {}; this.data = null; this.grid = null; },
  _initContainer() { this._container = document.createElement('canvas'); this._container.style.pointerEvents = 'none'; this._ctx = this._container.getContext('2d'); },
  _destroyContainer() { this._container.remove(); delete this._container; delete this._ctx; },
  set(values) { Object.assign(this, values); if (this._map) this._update(); },
  _update() {
    if (this._map._animatingZoom && this._bounds) return;
    L.Renderer.prototype._update.call(this);
    const b = this._bounds, size = b.getSize(), dpr = window.devicePixelRatio || 1, canvas = this._container;
    L.DomUtil.setPosition(canvas, b.min);
    canvas.width = size.x * dpr; canvas.height = size.y * dpr;
    canvas.style.width = `${size.x}px`; canvas.style.height = `${size.y}px`;
    this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._draw(size);
  },
  _draw(size) {
    const ctx = this._ctx, t = this.theme, d = this.data, show = this.show, zoom = this._map.getZoom(), scale = 256 * 2 ** zoom;
    const origin = this._map.getPixelOrigin().add(this._bounds.min);
    const X = x => x * scale - origin.x, Y = y => y * scale - origin.y;
    const vx0 = origin.x / scale, vy0 = origin.y / scale, vx1 = (origin.x + size.x) / scale, vy1 = (origin.y + size.y) / scale;
    const seen = b => b[0] < vx1 && b[2] > vx0 && b[1] < vy1 && b[3] > vy0;
    const add = ({ xy }, close) => { ctx.moveTo(X(xy[0]), Y(xy[1])); for (let i = 2; i < xy.length; i += 2) ctx.lineTo(X(xy[i]), Y(xy[i + 1])); if (close) ctx.closePath(); };
    const fill = (polys, color) => { ctx.beginPath(); polys.forEach(rings => { if (seen(rings[0].box)) rings.forEach(r => add(r, true)); }); ctx.fillStyle = color; ctx.fill('evenodd'); };
    const stroke = (lines, color, width, dash = []) => { ctx.beginPath(); lines.forEach(l => { if (seen(l.box)) add(l); }); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]); };
    ctx.lineJoin = ctx.lineCap = 'round';
    if (this.labels) { ctx.clearRect(0, 0, size.x, size.y); if (d && show.places !== false) this._drawPlaces(ctx, X, Y, size, zoom); return; }
    ctx.fillStyle = t.outside; ctx.fillRect(0, 0, size.x, size.y);
    if (!d) { this._drawGrid(ctx, X, Y); return; }

    const area = [X(mx(d.bounds[0])), Y(my(d.bounds[3])), X(mx(d.bounds[2])), Y(my(d.bounds[1]))];
    ctx.save();
    ctx.beginPath(); ctx.rect(area[0], area[1], area[2] - area[0], area[3] - area[1]); ctx.clip();
    ctx.fillStyle = t.paper; ctx.fillRect(area[0], area[1], area[2] - area[0], area[3] - area[1]);
    if (show.landcover !== false) d.landcover.forEach(([kind, polys]) => t.landcover[kind] && fill(polys, t.landcover[kind]));
    if (show.relief !== false && d.image.naturalWidth) {
      const s = d.shadeBounds, x = X(mx(s[0])), y = Y(my(s[3]));
      ctx.globalAlpha = t.relief * Math.min(1, Math.max(0.2, (16.5 - zoom) / 3)); // coarse terrain fades out close up
      ctx.globalCompositeOperation = 'hard-light'; // mid-grey is neutral, so flat ground keeps its colour
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(d.image, x, y, X(mx(s[2])) - x, Y(my(s[1])) - y);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    if (show.contours !== false && t.contour && zoom >= 11.5) {
      stroke(d.contours.filter(c => c.level % 50), t.contour, zoom < 13 ? 0.4 : 0.65);
      stroke(d.contours.filter(c => c.level % 50 === 0), t.contour, 1.15);
    }
    if (show.landcover !== false && t.park) d.park.forEach(([, polys]) => polys.forEach(rings => stroke(rings, t.park, 1.2, [7, 4, 1.5, 4])));
    if (show.water !== false) {
      const grow = Math.max(0.6, (zoom - 10) * 0.42);
      stroke(d.streams.filter(s => s.kind !== 'river' && s.kind !== 'canal'), t.stream, grow * 0.6);
      stroke(d.streams.filter(s => s.kind === 'canal'), t.stream, grow * 0.8);
      stroke(d.streams.filter(s => s.kind === 'river'), t.water, grow * 2.1);
      d.water.forEach(([, polys]) => { fill(polys, t.water); if (t.shore) polys.forEach(rings => stroke(rings, t.shore, 0.9)); });
    }
    if (show.buildings !== false && zoom >= 13.6) {
      ctx.beginPath();
      d.buildings.forEach(b => { if (seen(b.box)) add(b, true); });
      ctx.globalAlpha = Math.min(1, (zoom - 13.4) / 1.4); ctx.fillStyle = t.building; ctx.fill(); ctx.globalAlpha = 1;
      if (zoom >= 16 && t.buildingLine) { ctx.strokeStyle = t.buildingLine; ctx.lineWidth = 0.8; ctx.stroke(); }
    }
    if (show.roads !== false) {
      const groups = [1, 2, 3, 4, 5].map(rank => [rank, d.roads.filter(r => (RANK[r.kind] || 1) === rank)]);
      const width = rank => rank * 0.42 * 1.42 ** (zoom - 13) + 0.35;
      const from = { 1: 14, 2: 12.7, 3: 11, 4: 10, 5: 10 };
      const inked = t.roadInk && zoom >= 15; // drafted double-line streets once they have real width
      if (inked) { groups.forEach(([rank, lines]) => stroke(lines, t.roadInk, width(rank) * 0.8 + 1.8)); groups.forEach(([rank, lines]) => stroke(lines, '#fff', width(rank) * 0.8)); }
      if (t.roadCase) groups.forEach(([rank, lines]) => zoom >= Math.max(from[rank], 12.2) && stroke(lines, t.roadCase, width(rank) + 1.7));
      if (!inked) groups.forEach(([rank, lines]) => zoom >= from[rank] && stroke(lines, rank >= 4 ? t.roadMain : t.road, width(rank), rank === 1 ? [4, 3] : []));
    }
    ctx.restore();
    if (t.edge) { ctx.strokeStyle = t.edge; ctx.lineWidth = 1; ctx.strokeRect(area[0], area[1], area[2] - area[0], area[3] - area[1]); }
    this._drawGrid(ctx, X, Y);
    this._drawHeights(ctx, X, Y, size, zoom);
  },
  _drawGrid(ctx, X, Y) {
    const g = this.grid;
    if (!g?.zone || !this.theme.grid) return;
    const step = g.step(this._map.getZoom()), b = this._map.getBounds().pad(0.4), corner = (lon, lat) => g.project(lon, lat);
    const c = [corner(b.getWest(), b.getSouth()), corner(b.getEast(), b.getNorth()), corner(b.getWest(), b.getNorth()), corner(b.getEast(), b.getSouth())];
    const e0 = Math.min(...c.map(p => p[0])), e1 = Math.max(...c.map(p => p[0])), n0 = Math.min(...c.map(p => p[1])), n1 = Math.max(...c.map(p => p[1]));
    ctx.beginPath();
    const line = points => points.forEach(([e, n], i) => { const [lon, lat] = g.inverse(e, n); ctx[i ? 'lineTo' : 'moveTo'](X(mx(lon)), Y(my(lat))); });
    for (let e = Math.ceil(e0 / step) * step; e <= e1; e += step) line([0, 0.25, 0.5, 0.75, 1].map(f => [e, n0 + (n1 - n0) * f]));
    for (let n = Math.ceil(n0 / step) * step; n <= n1; n += step) line([0, 0.25, 0.5, 0.75, 1].map(f => [e0 + (e1 - e0) * f, n]));
    ctx.strokeStyle = this.theme.grid; ctx.lineWidth = 0.7; ctx.stroke();
  },
  _drawHeights(ctx, X, Y, size, zoom) {
    const t = this.theme, d = this.data, free = spacer();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (this.show.contours !== false && t.contourText && zoom >= 13.4) {
      ctx.font = `500 10.5px ${t.font}`;
      d.contours.filter(c => c.level % 50 === 0 && c.xy.length > 24).forEach(c => {
        const i = Math.floor(c.xy.length / 4) * 2, x = X(c.xy[i]), y = Y(c.xy[i + 1]);
        if (x < 0 || y < 0 || x > size.x || y > size.y || !free([x - 60, y - 40, x + 60, y + 40])) return;
        let angle = Math.atan2(Y(c.xy[i + 5]) - Y(c.xy[i - 3]), X(c.xy[i + 4]) - X(c.xy[i - 4]));
        if (Math.abs(angle) > Math.PI / 2) angle += Math.PI;
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
        ctx.strokeStyle = t.paper; ctx.lineWidth = 4; ctx.strokeText(c.level, 0, 0); ctx.fillStyle = t.contourText; ctx.fillText(c.level, 0, 0); ctx.restore();
      });
    }
  },
  _drawPlaces(ctx, X, Y, size, zoom) {
    const t = this.theme, d = this.data, free = spacer();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (zoom < 10.75) return;
    const px = zoom < 13 ? 11.5 : zoom < 15 ? 12.5 : 14;
    ctx.font = `${t.placeWeight} ${px}px ${t.font}`;
    d.places.forEach(p => {
      const x = X(p.x), y = Y(p.y);
      if (x < 0 || y < 0 || x > size.x || y > size.y) return;
      const w = ctx.measureText(p.name).width / 2 + (zoom < 12 ? 34 : zoom < 13 ? 22 : 8);
      if (!free([x - w, y - 26, x + w, y + 12])) return;
      ctx.strokeStyle = t.halo; ctx.lineWidth = 3.2; ctx.strokeText(p.name, x, y - 13);
      ctx.fillStyle = t.place; ctx.fillText(p.name, x, y - 13);
          });
  },
});

export const gridFor = (zone, project) => zone && ({
  zone, project: (lon, lat) => project(lon, lat, zone), inverse: (e, n) => fromUtm(e, n, zone),
  step: zoom => zoom < 11 ? 10000 : zoom < 12.6 ? 5000 : zoom < 14 ? 2000 : zoom < 15.2 ? 500 : zoom < 16.6 ? 200 : zoom < 18 ? 100 : 20,
});
