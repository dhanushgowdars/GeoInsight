/** Small display preferences. They are optional: storage can be full or switched off. */
const PREFIX = 'geoinsight:relief:';
export function recall(key) {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}
export function remember(key, value) {
  try {
    if (value == null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, value);
  } catch {
    /* nothing to do */
  }
}
