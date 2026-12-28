/** Round tick values between two numbers, and the decimals needed to print them. */
export const nice = (low, high, want) => {
  const raw = (high - low) / want || 1,
    power = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 5, 10].find(n => n * power >= raw) * power,
    out = [];
  for (let v = Math.ceil(low / step - 1e-9) * step; v <= high + step * 1e-6; v += step) out.push(v);
  return { out, digits: Math.max(0, -Math.floor(Math.log10(step) + 1e-9)) };
};

/** The longest round distance that fits in `room` pixels, and its width. Used for drawing only; it is not a measurement. */
export function barFor(metresPerPixel, room) {
  const most = metresPerPixel * room,
    power = 10 ** Math.floor(Math.log10(most)),
    metres = [5, 2, 1].map(step => step * power).find(step => step <= most * 1.0001) || power;
  return { metres, width: metres / metresPerPixel };
}
