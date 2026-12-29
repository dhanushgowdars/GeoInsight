// What the drawn map and the plain drawing of a start page share.
export const loadScene = async scene => {
  const response = await fetch(scene.data);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
};

/** Where the words of an element really are. Its own box can be wider. */
export const wordsOf = element => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
};

/** The part of the window that the text leaves free: beside it, or above it when the window is narrow. */
export function roomFor(app) {
  const { width, height } = app.getBoundingClientRect(),
    strip = parseFloat(getComputedStyle(app).getPropertyValue('--strip')) || 0,
    parts = [...app.querySelectorAll('.start > *')].map(wordsOf),
    right = Math.max(0, ...parts.map(part => part.right)),
    top = Math.min(height, ...parts.map(part => part.top));
  if (width > 760 && width - right > 330) return { beside: true, left: right + 34, right: 34, top: 82, bottom: strip + 46 };
  return { beside: false, left: 16, right: 16, top: 66, bottom: Math.max(0, Math.min(height - top + 10, height - 66 - 90)) };
}
