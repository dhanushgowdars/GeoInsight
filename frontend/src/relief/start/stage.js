// Draws the picture of a start page on its map. Loaded with the map, after the text of the page is already there.
import { signPicture, tile } from '../lib/marks';
import { compact } from '../lib/geo';
import { mark } from '../map/engine';
import { loadScene, roomFor, wordsOf } from './room';

/** Puts the camera so that `box` fills that part. `view.phone` changes what is needed when the picture is above the text. */
function frame(map, scene, app) {
  map.resize();
  const { beside, top, right, bottom, left } = roomFor(app),
    padding = { top, right, bottom, left },
    { box, bearing = 0, pitch = 0, zoom = 0 } = beside ? scene.view : { ...scene.view, ...scene.view.phone },
    [w, s, e, n] = box,
    fit = map.cameraForBounds(
      [
        [w, s],
        [e, n],
      ],
      { padding, bearing, maxZoom: 19 },
    );
  if (fit) map.jumpTo({ center: [(w + e) / 2, (s + n) / 2], bearing, pitch, zoom: fit.zoom + zoom, padding });
}

/** A name and a value beside the place they belong to, on a short line. `reach` is where the text stands, in pixels from the place. */
function tagFor({ value, unit, name, reach = [26, -26], colour, text, dot = true }) {
  const tag = document.createElement('div'),
    [x, y] = reach;
  tag.className = 'start-tag';
  tag.setAttribute('aria-hidden', 'true');
  tag.style.setProperty('--c', colour || 'var(--ink)');
  tag.innerHTML = `<div><svg width="1" height="1"><path d="M0 0L${x} ${y}"/>${dot ? '<circle r="3.5"/>' : ''}</svg><p><b></b><span></span></p></div>`;
  const words = tag.querySelector('p');
  words.style.translate = `calc(${x}px + ${x < 0 ? '-100% - 5px' : '5px'}) calc(${y}px - 50%)`;
  words.firstChild.textContent = text ?? compact(value, unit);
  words.lastChild.textContent = name || '';
  return tag;
}
const meets = (a, b, gap = 6) => a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;

/** Shows the labels that have room. The first in the list come first; none may touch the text, a control or another label. */
function sortOut(tags, app) {
  const crowded = app.hasAttribute('data-crowded');
  const { width, height } = app.getBoundingClientRect(),
    taken = [...app.querySelectorAll('.start > *, .top > *, .strip, .credit')].map(element =>
      element.matches('.start > *') ? wordsOf(element) : element.getBoundingClientRect(),
    );
  tags.forEach(tag => {
    const box = tag.querySelector('p').getBoundingClientRect(),
      free = !crowded && box.left > 6 && box.top > 6 && box.right < width - 6 && box.bottom < height - 6 && !taken.some(other => meets(box, other));
    tag.firstChild.dataset.on = free;
    if (free) taken.push(box);
  });
}

/**
 * `scene.layers` are MapLibre layers over the shapes in `scene.data`; `scene.dress` may change the ground under them.
 * Patterns are asked for by name: `weave:hatch:#ff8a66`, or `sign:INVALID`.
 */
export async function play(map, scene, { app, calm, light, alive }) {
  let touched = false;
  const again = () => !touched && frame(map, scene, app);
  map.on('movestart', event => {
    if (event.originalEvent) touched = true;
  });
  // Every pattern and sign a layer names is there before the layer is, so that no part of the map is drawn without it.
  const wanted = new Set(JSON.stringify(scene.layers).match(/(weave|sign):[^"]+/g));
  wanted.forEach(id => {
    const [kind, name, colour] = id.split(':');
    map.addImage(id, kind === 'weave' ? tile(name, colour, true) : signPicture(name), { pixelRatio: 2 });
  });
  scene.dress?.(map);
  again();
  map.on('resize', again);
  const data = await loadScene(scene);
  if (!alive()) return;
  map.addSource('scene', { type: 'geojson', data, tolerance: 0.2, generateId: true });
  const over = map.getLayer('labels-start') ? 'labels-start' : undefined;
  scene.layers.forEach(layer => map.addLayer({ source: 'scene', ...layer }, over));
  // Above the text there is less room, so a label may stand elsewhere there (`phone.reach`) or be left out (`phone: false`).
  const { beside } = roomFor(app),
    labels = scene.labels(data.features).filter(label => beside || label.phone !== false);
  const tags = labels.map(entry => {
    const label = beside ? entry : { ...entry, ...entry.phone };
    const tag = tagFor(label);
    mark(map, tag, label.at);
    return tag;
  });
  let last = 0;
  map.on('render', () => {
    const now = performance.now();
    if (now - last < 200) return;
    last = now;
    sortOut(tags, app);
  });
  map.on('idle', () => {
    sortOut(tags, app);
    map.getContainer().dataset.scene = 'drawn';
  });
  map.triggerRepaint();

  // A slow sway, so that relief is seen as relief. It stays near the chosen view and ends when the visitor moves the map.
  // `view.phone` may have a bearing and a sway of its own.
  const { bearing: turned = 0, sway = scene.sway } = beside ? scene.view : { ...scene.view, ...scene.view.phone };
  if (!sway || calm || light) return;
  let time = 0,
    then = performance.now();
  const step = now => {
    if (!alive() || touched) return;
    if (!document.hidden && now - then < 200) {
      time += now - then;
      map.setBearing(turned + sway * Math.sin(time / 7000));
    }
    then = now;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
