import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import UPNG from "upng-js";
import { download, emoteImage } from "../../src/lib/catalog/convert";
import { DiscordError, SignInError, exchangeCode, listEmotes } from "../../src/lib/discord";
import { setupProblems } from "../../src/lib/env";
import { once } from "../../src/lib/once";
import { isAnimatedPng } from "../../src/lib/png";
import { readProblem } from "../../src/lib/problem";

const GOOD = { CLIENT_ID: "1", CLIENT_SECRET: "secret", BOT_TOKEN: "token", SESSION_SECRET: "long", APP_URL: "" };
Object.assign(process.env, GOOD);

const realFetch = globalThis.fetch;
const stub = (handler: (url: string, init?: RequestInit) => Response | Promise<Response>) => {
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => handler(String(url), init)) as typeof fetch;
};
afterEach(() => {
  globalThis.fetch = realFetch;
  Object.assign(process.env, GOOD);
});

const frame = (value: number) => new Uint8Array(16 * 16 * 4).fill(value).buffer;
const still = Buffer.from(UPNG.encode([frame(255)], 16, 16, 0));
const animated = Buffer.from(UPNG.encode([frame(255), frame(128)], 16, 16, 0, [100, 100]));

for (const name of ["CLIENT_ID", "CLIENT_SECRET", "BOT_TOKEN", "SESSION_SECRET"]) {
  test(`a blank ${name} is named on the sign-in page`, () => {
    process.env[name] = "";
    assert.deepEqual(setupProblems(), [`${name} isn’t set`]);
  });
}

test("APP_URL needs a scheme, and blank is fine", () => {
  assert.deepEqual(setupProblems(), []);
  process.env.APP_URL = "emotes.example.com";
  assert.equal(setupProblems().length, 1);
});

test("a wrong bot token reaches the error page with its own explanation", async () => {
  stub(() => Response.json({ message: "401: Unauthorized" }, { status: 401 }));
  const error = await listEmotes("1").catch((e: DiscordError) => e);
  assert.ok(error instanceof DiscordError);
  assert.match(readProblem(error.digest)!.text, /BOT_TOKEN/);
});

test("a missing value reaches the error page too", async () => {
  process.env.BOT_TOKEN = "";
  const error = await listEmotes("1").catch((e: Error & { digest?: string }) => e);
  assert.ok("digest" in error);
  assert.match(readProblem(error.digest)!.title, /BOT_TOKEN/);
});

test("Discord being down or silent is said plainly, and every call has a time limit", async () => {
  let signal: AbortSignal | null | undefined;
  stub((_, init) => {
    signal = init?.signal;
    throw new DOMException("The operation timed out", "TimeoutError");
  });
  const silent = await listEmotes("1").catch((e: DiscordError) => e);
  assert.ok(signal instanceof AbortSignal);
  assert.ok(silent instanceof DiscordError && silent.status === 504);
  assert.equal(readProblem(silent.digest)!.title, "Discord didn’t answer");
  stub(() => new Response("bad gateway", { status: 502 }));
  const down = await listEmotes("1").catch((e: DiscordError) => e);
  assert.ok(down instanceof DiscordError && down.status === 504);
});

test("sign-in failures say what to fix", async () => {
  const reason = (body: object, status: number) => {
    stub(() => Response.json(body, { status }));
    return exchangeCode("code", "http://localhost").catch((e: SignInError) => e.reason);
  };
  assert.equal(await reason({ error: "invalid_client" }, 401), "client");
  assert.equal(await reason({ error: "invalid_request", error_description: 'Invalid "redirect_uri" in request.' }, 400), "redirect");
  assert.equal(await reason({ error: "invalid_grant" }, 400), "exchange");
  assert.equal(await reason({}, 503), "no-answer");
});

test("an image that never ends is cut off", async () => {
  let sent = 0;
  stub(
    () =>
      new Response(
        new ReadableStream({
          pull(c) {
            sent++;
            c.enqueue(new Uint8Array(1024 * 1024));
          },
        }),
      ),
  );
  await assert.rejects(download("https://cdn.7tv.app/emote/x/2x.webp"), /over 10 MB/);
  assert.ok(sent < 20);
});

test("animated PNGs are recognized, and become GIFs for emotes", async () => {
  assert.equal(isAnimatedPng(animated), true);
  assert.equal(isAnimatedPng(still), false);
  assert.equal(isAnimatedPng(new Uint8Array([0x89, 0x50])), false);
  assert.match(await emoteImage(animated), /^data:image\/gif/);
  assert.match(await emoteImage(still), /^data:image\/png/);
});

test("the same key creates once, and a failure can be tried again", async () => {
  let made = 0;
  const create = async () => ++made;
  assert.deepEqual(await Promise.all([once("k", create), once("k", create)]), [1, 1]);
  assert.equal(await once("k", create), 1);
  assert.equal(await once(null, create), 2);
  await assert.rejects(once("f", () => Promise.reject(new Error("no"))));
  assert.equal(await once("f", create), 3);
});
