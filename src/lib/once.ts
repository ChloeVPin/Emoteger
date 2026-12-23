import "server-only";

const TTL = 10 * 60_000;
const recent = new Map<string, { at: number; value: Promise<unknown> }>();

/**
 * Runs `create` once per key. When the browser loses our answer it asks again with the same
 * key and gets the first result back, instead of a second copy using up another slot.
 * Failures aren't kept, so trying again really tries again.
 */
export function once<T>(key: string | null, create: () => Promise<T>): Promise<T> {
  if (!key) return create();
  const now = Date.now();
  for (const [k, entry] of recent) if (now - entry.at >= TTL) recent.delete(k);
  const hit = recent.get(key);
  if (hit) return hit.value as Promise<T>;
  const value = create();
  recent.set(key, { at: now, value });
  value.catch(() => recent.delete(key));
  return value;
}

/** The caller's key for one item, tied to who is asking and where. */
export function onceKey(request: Request, userId: string, guildId: string) {
  const key = request.headers.get("idempotency-key");
  return key && /^[\w-]{8,64}$/.test(key) ? `${userId} ${guildId} ${key}` : null;
}
