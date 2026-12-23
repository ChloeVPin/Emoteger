import type { AssetKind } from "@/lib/types";
import type { Fields, Item } from "./types";

/** Discord asked us to wait. `retryAfter` is in seconds. */
export class RateLimited extends Error {
  constructor(public retryAfter: number) {
    super("Discord is rate limiting this server");
  }
}

/** Nobody answered: the connection dropped, or Discord is down. Asking again may work. */
export class Unreachable extends Error {}

export class RequestFailed extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** What's left of Discord's current allowance, so bulk work can pace itself. */
export type Budget = { remaining: number | null; resetAfter: number | null };

const header = (res: Response, name: string) => {
  const v = res.headers.get(name);
  return v === null ? null : Number(v);
};

/** `once` is a key for work that must not happen twice when an answer gets lost and we ask again. */
async function send<T>(url: string, method: string, body?: unknown, once?: string): Promise<{ data: T; budget: Budget }> {
  let res: Response;
  let data: unknown;
  try {
    res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...(once ? { "Idempotency-Key": once } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new Unreachable("The connection dropped");
  }
  const failure = data as { error?: string; retryAfter?: number } | undefined;
  if (res.status === 401) {
    window.location.href = "/api/auth/reset";
    throw new RequestFailed(401, "Signed out");
  }
  if (res.status === 429) throw new RateLimited(failure?.retryAfter ?? Number(res.headers.get("retry-after") ?? 1));
  if (res.status === 503 || res.status === 504) throw new Unreachable(failure?.error ?? "Discord didn't answer");
  if (!res.ok) throw new RequestFailed(res.status, failure?.error ?? "Something went wrong");
  return {
    data: data as T,
    budget: { remaining: header(res, "x-ratelimit-remaining"), resetAfter: header(res, "x-ratelimit-reset-after") },
  };
}

const base = (kind: AssetKind, guildId: string) => `/api/guilds/${guildId}/${kind === "emote" ? "emojis" : "stickers"}`;

export const api = {
  create: (kind: AssetKind, guildId: string, fields: Fields & { image: string }, once: string) =>
    send<Item>(base(kind, guildId), "POST", fields, once),
  /** Imports one catalog item; the server resolves the image from source + id. */
  importItem: (guildId: string, source: string, id: string, name: string, once: string) =>
    send<Item>(`/api/guilds/${guildId}/import`, "POST", { source, id, name }, once),
  update: (kind: AssetKind, guildId: string, id: string, fields: Fields) =>
    send<Item>(`${base(kind, guildId)}/${id}`, "PATCH", fields),
  remove: (kind: AssetKind, guildId: string, id: string) => send<undefined>(`${base(kind, guildId)}/${id}`, "DELETE"),
};

/** Waits out rate limits on a single change, so it lands late instead of getting lost. */
export async function patiently<T>(run: () => Promise<T>, onWait: (seconds: number) => void): Promise<T> {
  for (;;) {
    try {
      return await run();
    } catch (error) {
      if (!(error instanceof RateLimited)) throw error;
      onWait(Math.ceil(error.retryAfter));
      await new Promise((r) => setTimeout(r, error.retryAfter * 1000));
    }
  }
}
