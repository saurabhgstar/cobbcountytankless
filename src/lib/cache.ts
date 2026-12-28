import "server-only";
/** Short in-memory cache. Saving anything in the dashboard clears it at once;
 *  if the host runs several copies of the app, the others catch up within 3 seconds. */
const g = globalThis as unknown as { siteCache?: Map<string, { at: number; v: Promise<any> }> };
const store = (g.siteCache ??= new Map());
export function cached<T>(key: string, load: () => Promise<T>, ttl = 3000): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.v;
  if (store.size > 500) store.clear();
  const v = load();
  store.set(key, { at: Date.now(), v });
  v.catch(() => store.delete(key));
  return v;
}
export const clearCache = () => store.clear();
