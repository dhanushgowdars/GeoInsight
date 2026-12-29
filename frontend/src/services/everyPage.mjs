/** The most assets that the API returns at once (`limit` in app/api/assets.py). */
export const PAGE = 100;

/**
 * Reads a paginated list to its end. `read` gets { limit, offset } and returns { items, total }.
 * An item that moved to a later page because the list changed in between is kept once.
 */
export async function everyPage(read, limit = PAGE) {
  const found = new Map();
  for (let offset = 0; ; offset += limit) {
    const { items, total } = await read({ limit, offset });
    for (const item of items) found.set(item.id, item);
    if (!items.length || offset + items.length >= total) return [...found.values()];
  }
}
