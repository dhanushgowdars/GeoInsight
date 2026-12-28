// The list of recent analyses that every GeoInsight page shares. The key and format date from V3.
const KEY = 'aereo:geospatial:recent:v1',
  LIMIT = 5;

export function readRecent() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(item => /^[a-f0-9]{32}$/.test(item?.id)).slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

export function addRecent({ id, filename, created_at }) {
  const list = [{ id, filename, created_at }, ...readRecent().filter(item => item.id !== id)].slice(0, LIMIT);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage can be disabled */
  }
  return list;
}
