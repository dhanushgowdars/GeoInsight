// What the drawn map and the plain drawing of a start page share.
export const loadScene = async scene => {
  const response = await fetch(scene.data);
  if (!response.ok) throw new Error(String(response.status));
  const data = await response.json();
  // A scene may leave out shapes, or derive more from them, such as the ends of a line.
  return scene.arrange ? { ...data, features: scene.arrange(data.features) } : data;
};

/** Where the words of an element really are. Its own box can be wider. */
export const wordsOf = element => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
};

/**
 * The part of the window that the text leaves free: beside it, or above it when the window is narrow.
 * `none` means that neither is large enough. The picture then lies faintly behind the text, without labels.
 */
export function roomFor(app) {
  const { width, height } = app.getBoundingClientRect(),
    strip = parseFloat(getComputedStyle(app).getPropertyValue('--strip')) || 0,
    parts = [...app.querySelectorAll('.start > *')].map(wordsOf),
    right = Math.max(0, ...parts.map(part => part.right)),
    top = Math.min(height, ...parts.map(part => part.top));
  const beside = width > 760 && width - right > 330,
    none = !beside && top - 66 < 60;
  app.toggleAttribute('data-crowded', none);
  // How far the text reaches up, for the shading behind it.
  app.style.setProperty('--words', `${Math.round(height - top)}px`);
  if (beside) return { beside: true, left: right + 34, right: 34, top: 82, bottom: strip + 46 };
  return { beside, none, left: 16, right: 16, top: 66, bottom: Math.max(0, Math.min(height - top + 10, height - 66 - 90)) };
}
