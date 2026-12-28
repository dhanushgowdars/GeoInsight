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
/** A small tile the map repeats inside an area: a light tint of the colour with its pattern on top. */
export function tile(mark, colour) {
  const key = `${mark}:${colour}`;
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
  c.globalAlpha = mark === 'plain' ? 0.46 : 0.42;
  c.fillStyle = colour;
  c.fillRect(0, 0, size, size);
  c.globalAlpha = 0.95;
  c.strokeStyle = colour;
  c.lineWidth = 3.4;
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
    c.arc(10, 10, 3.4, 0, 7);
    c.fill();
  }
  if (mark === 'cross') {
    c.lineWidth = 2.8;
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
