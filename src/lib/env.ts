import "server-only";
import { problemDigest } from "./problem";

const REQUIRED = ["CLIENT_ID", "CLIENT_SECRET", "BOT_TOKEN", "SESSION_SECRET"] as const;

export class SetupError extends Error {
  digest: string;
  constructor(name: string) {
    super(`Missing environment variable ${name}`);
    this.digest = problemDigest("missing", name);
  }
}

function required(name: (typeof REQUIRED)[number]): string {
  const value = process.env[name];
  if (!value) throw new SetupError(name);
  return value;
}

export const env = {
  get clientId() {
    return required("CLIENT_ID");
  },
  get clientSecret() {
    return required("CLIENT_SECRET");
  },
  get botToken() {
    return required("BOT_TOKEN");
  },
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
  /**
   * Optional. Falls back to the incoming request origin. An empty value (as copied from
   * .env.example) counts as unset, and a trailing slash is dropped so paths join cleanly.
   */
  get appUrl() {
    return process.env.APP_URL?.trim().replace(/\/+$/, "") || undefined;
  },
  /** Optional. emoji.gg's 18+ category stays hidden unless whoever runs Emoteger turns it on. */
  get adultEmotes() {
    return /^(1|true|on|yes)$/i.test(process.env.ADULT_EMOTES?.trim() ?? "");
  },
};

/** What still has to be fixed in .env before anyone can sign in, in plain words. */
export function setupProblems(): string[] {
  const problems: string[] = REQUIRED.filter((name) => !process.env[name]).map((name) => `${name} isn’t set`);
  if (env.appUrl && !/^https?:\/\/[^/]/.test(env.appUrl)) problems.push("APP_URL has to start with https:// or http://");
  return problems;
}
