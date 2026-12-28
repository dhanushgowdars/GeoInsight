// One colour and one mark for each category, used by the map, the Explorer, the layers, the table and the chart.
// Colours were chosen against the prepared imagery and the street map. Any two of them
// stay at least 10 OKLab units apart (x100) with normal, red-weak and green-weak colour vision.
const BLUE = '#1b8dff',
  MINT = '#26e4b0',
  LAVENDER = '#c3a2fc',
  YELLOW = '#ffec3a',
  MAGENTA = '#ff2fb0',
  SKY = '#bddeff',
  WHITE = '#ffffff';
export const NEUTRAL = WHITE;
const KNOWN = {
  Reservoir: [BLUE, 'plain'],
  Tank: [MINT, 'dots'],
  'Built-up area': [LAVENDER, 'hatch'],
  Canal: [YELLOW, 'dash'],
  River: [SKY, 'plain'],
  'Village point': [WHITE, 'plain'],
  'Test case': [MAGENTA, 'cross'],
  Areas: [LAVENDER, 'plain'],
  Lines: [YELLOW, 'plain'],
  Points: [WHITE, 'plain'],
  'Other shapes': [MAGENTA, 'plain'],
};
// Categories from any other file take these in turn. Later categories are white and told apart by mark and name.
const SPARE = [LAVENDER, YELLOW, BLUE, MAGENTA, MINT, SKY],
  AREA_MARKS = ['plain', 'hatch', 'dots', 'cross'],
  LINE_MARKS = ['plain', 'dash', 'dots'];

export function coloursFor(layers) {
  let next = 0;
  const spare = SPARE.filter(colour => !layers.some(({ name }) => KNOWN[name]?.[0] === colour));
  return Object.fromEntries(layers.map(({ name }) => [name, KNOWN[name]?.[0] || spare[next++] || NEUTRAL]));
}
export function marksFor(layers) {
  const next = { polygon: 0, line: 0 };
  return Object.fromEntries(
    layers.map(({ name, kind }) => {
      const list = kind === 'line' ? LINE_MARKS : AREA_MARKS;
      return [name, KNOWN[name]?.[1] || (kind === 'point' ? 'plain' : list[next[kind === 'line' ? 'line' : 'polygon']++ % list.length])];
    }),
  );
}
export const DASHES = { dash: [5, 1.1], dots: [0.1, 2], plain: [1, 0] };

const pictures = new Map();
// How strongly a finely drawn area is tinted. A pattern sits on a light tint; `strong` is for the result itself.
const TINT = { faint: 0.05, plain: 0.2, strong: 0.5 };
/** A small tile the map repeats inside an area: a light tint of the colour with its pattern on top. `fine` is for plans. */
export function tile(mark, colour, fine = false) {
  const key = `${mark}:${colour}:${fine}`;
  if (pictures.has(key)) return pictures.get(key);
  const size = 20,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  // An outline has no fill of its own, so what lies under it stays readable.
  if (mark.startsWith('outline')) {
    const none = c.getImageData(0, 0, size, size);
    pictures.set(key, none);
    return none;
  }
  c.globalAlpha = fine ? (TINT[mark] ?? 0.16) : mark === 'plain' ? 0.46 : 0.42;
  c.fillStyle = colour;
  c.fillRect(0, 0, size, size);
  c.globalAlpha = fine ? 0.7 : 0.95;
  c.strokeStyle = colour;
  c.lineWidth = fine ? 2 : 3.4;
  if (mark === 'hatch') {
    c.beginPath();
    [
      [-5, 5, 5, -5],
      [-5, 25, 25, -5],
      [15, 25, 25, 15],
    ].forEach(([a, b, d, e]) => {
      c.moveTo(a, b);
      c.lineTo(d, e);
    });
    c.stroke();
  }
  if (mark === 'dots') {
    c.beginPath();
    c.arc(10, 10, fine ? 2.4 : 3.4, 0, 7);
    c.fill();
  }
  if (mark === 'cross') {
    c.lineWidth = fine ? 1.6 : 2.8;
    c.beginPath();
    c.moveTo(10, 0);
    c.lineTo(10, 20);
    c.moveTo(0, 10);
    c.lineTo(20, 10);
    c.stroke();
  }
  const image = c.getImageData(0, 0, size, size);
  pictures.set(key, image);
  return image;
}
/**
 * The signs for findings, on a 16 unit square. Each has its own form, so they can be told apart without colour.
 * `cut` is drawn in the dark of the page. The map, the list and the key use the same drawings.
 */
export const SIGNS = {
  INVALID: { colour: '#ff9176', shape: 'M8 1L15 8L8 15L1 8Z' },
  ERROR: { colour: '#ff9176', shape: 'M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z', cut: 'M4.6 6.9H11.4V9.1H4.6Z' },
  UNSUPPORTED: { colour: '#c0a2ff', shape: 'M2.5 2.5H13.5V13.5H2.5Z', cut: 'M5.6 5.6H10.4V10.4H5.6Z' },
  WARNING: { colour: '#f3c843', shape: 'M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z', cut: 'M8 4.9a3.1 3.1 0 1 0 0 6.2a3.1 3.1 0 1 0 0-6.2Z' },
};
export function signPicture(kind) {
  const { colour, shape, cut } = SIGNS[kind],
    canvas = document.createElement('canvas'),
    size = 40;
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  c.translate(5, 5);
  c.scale(30 / 16, 30 / 16);
  c.lineJoin = 'round';
  c.lineWidth = 3;
  c.strokeStyle = '#121512';
  c.stroke(new Path2D(shape));
  c.fillStyle = colour;
  c.fill(new Path2D(shape));
  if (cut) {
    c.fillStyle = '#121512';
    c.fill(new Path2D(cut));
  }
  return c.getImageData(0, 0, size, size);
}
/** The warning sign placed where a feature could not be drawn. */
export function warningSign() {
  const canvas = document.createElement('canvas');
  canvas.width = 56;
  canvas.height = 52;
  const c = canvas.getContext('2d');
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(28, 8);
  c.lineTo(50, 45);
  c.lineTo(6, 45);
  c.closePath();
  c.lineWidth = 9;
  c.strokeStyle = '#121512';
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = '#ff9a85';
  c.stroke();
  c.fillStyle = '#ff9a85';
  c.fill();
  c.fillStyle = '#121512';
  c.fillRect(25.5, 20, 5, 13);
  c.fillRect(25.5, 36, 5, 5);
  return c.getImageData(0, 0, 56, 52);
}

// Pale to strong magenta, for colouring by difference: a single hue that fields and forest do not contain.
export const RAMP = ['#f4e9f3', '#ff9bd8', '#ff2fb0'];
const mix = (a, b, t) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join(' ')})`;
export const rampAt = (percent, worst) => {
  const t = Math.min(Math.abs(percent) / worst, 1);
  return t < 0.5 ? mix(RAMP[0], RAMP[1], t * 2) : mix(RAMP[1], RAMP[2], t * 2 - 1);
};
