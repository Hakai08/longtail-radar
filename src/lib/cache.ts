type Entry = { value: unknown; expires: number };

const store = new Map<string, Entry>();

export function cacheGet<T>(key: string): T | undefined {
  const hit = store.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expires) {
    store.delete(key);
    return undefined;
  }
  return hit.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): T {
  store.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

/** Read-through TTL cache. Coalesces concurrent misses onto one promise. */
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cacheGet<T>(key);
  if (hit !== undefined) return hit;
  const inflight = store.get(`${key}:inflight`);
  if (inflight) return (inflight.value as Promise<T>).catch(() => undefined as unknown as T);
  const p = fn()
    .then((v) => {
      if (v != null) {
        store.set(key, { value: v, expires: Date.now() + ttlMs });
      }
      return v;
    })
    .finally(() => store.delete(`${key}:inflight`));
  store.set(`${key}:inflight`, { value: p, expires: Date.now() + 15_000 });
  return p;
}
