import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { bulk, doneCount, leftOver } from "../../src/components/manager/bulk";
import type { BulkJob, Target } from "../../src/components/manager/bulk";

/* Time is faked: a wait moves the clock ahead instead of taking any time. */
const realSetTimeout = globalThis.setTimeout;
const realNow = Date.now;
const realFetch = globalThis.fetch;
let skipped = 0;
Date.now = () => realNow() + skipped;
globalThis.setTimeout = ((fn: () => void, ms = 0) => {
  skipped += ms;
  return realSetTimeout(fn, 0);
}) as typeof setTimeout;
Object.assign(globalThis, { window: { addEventListener() {}, removeEventListener() {}, location: {} } });

// These files share a process, so the next one needs the real things back.
after(() => {
  Object.assign(globalThis, { setTimeout: realSetTimeout, fetch: realFetch });
  Date.now = realNow;
  Reflect.deleteProperty(globalThis, "window");
});

type Call = { method: string; url: string; once: string | null; body: { name?: string } };
let calls: Call[] = [];
let answer: (call: Call, n: number) => Response | Error;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const call: Call = {
    method: init.method!,
    url,
    once: new Headers(init.headers).get("Idempotency-Key"),
    body: init.body ? JSON.parse(init.body as string) : {},
  };
  calls.push(call);
  const res = answer(call, calls.length);
  if (res instanceof Error) throw res;
  return res;
}) as typeof fetch;

let id = 0;
const created = (call: Call) => Response.json({ id: `id-${++id}`, name: call.body.name, animated: false }, { status: 201 });
const limited = (retryAfter: number) => Response.json({ error: "limited", retryAfter }, { status: 429 });
const refused = (status: number, error: string) => Response.json({ error }, { status });

let run = 0;
const guild = () => ({ guildId: `g${run}`, guildName: "Pixel Garden", kind: "emote" as const });
const uploads = (...names: string[]): Target[] =>
  names.map((name) => ({
    key: `${run}-${name}`,
    id: "",
    name,
    upload: { fields: { name, image: "data:" }, item: { key: `${run}-${name}`, id: "", name, animated: false, available: true, managed: false, addedBy: null } },
  }));

/** Settles once no job is running: the finished job, or null when it ended well with its dialog closed. */
async function settled(): Promise<BulkJob | null> {
  for (;;) {
    await new Promise((r) => realSetTimeout(r, 2));
    const job = bulk.current();
    if (job?.phase !== "running") return job;
  }
}

beforeEach(() => {
  bulk.setOpen(false);
  run++;
  calls = [];
  answer = created;
});

test("a rate limit delays an upload instead of dropping it", async () => {
  const added: string[] = [];
  const off = bulk.onAdded((_, __, item) => added.push(item.name));
  answer = (call, n) => (n === 2 || n === 3 ? limited(42) : created(call));
  const start = Date.now();
  bulk.upload({ ...guild(), targets: uploads("a", "b", "c") });
  assert.equal(await settled(), null);
  off();
  assert.deepEqual(added, ["a", "b", "c"]);
  assert.deepEqual(calls.map((c) => c.body.name), ["a", "b", "b", "b", "c"]);
  assert.ok(Date.now() - start >= 84_000, "waits as long as Discord says, both times");
});

test("a dropped connection is tried again with the same key", async () => {
  answer = (call, n) => (n === 1 ? new TypeError("fetch failed") : created(call));
  bulk.upload({ ...guild(), targets: uploads("a", "b") });
  assert.equal(await settled(), null);
  assert.deepEqual(calls.map((c) => c.body.name), ["a", "a", "b"]);
  assert.equal(calls[0]!.once, calls[1]!.once);
  assert.notEqual(calls[1]!.once, calls[2]!.once);
});

test("an outage after some success stops the job and keeps the rest for a retry", async () => {
  answer = (call, n) => (n === 1 ? created(call) : refused(504, "Discord didn't answer"));
  bulk.upload({ ...guild(), targets: uploads("a", "b", "c") });
  const job = (await settled())!;
  assert.equal(job.aborted, "Discord didn't answer");
  assert.equal(job.open, true);
  assert.equal(doneCount(job), 1);
  assert.deepEqual(leftOver(job).map((t) => t.name), ["b", "c"]);
  assert.ok(!calls.some((c) => c.body.name === "c"), "c is never burned on a dead connection");

  answer = created;
  bulk.retry();
  const retried = (await settled())!;
  assert.equal(doneCount(retried), 2);
  assert.deepEqual(leftOver(retried), []);
});

test("one refused file doesn't stop the others, and only it is retried", async () => {
  answer = (call) => (call.body.name === "b" ? refused(400, "Too large") : created(call));
  bulk.upload({ ...guild(), targets: uploads("a", "b", "c") });
  const job = (await settled())!;
  assert.deepEqual(job.failures.map((f) => [f.target.name, f.reason]), [["b", "Too large"]]);
  assert.equal(doneCount(job), 2);
  calls = [];
  bulk.retry();
  await settled();
  assert.deepEqual(calls.map((c) => c.body.name), ["b"]);
});

test("three refusals in a row stop the job, even after some success", async () => {
  answer = (call, n) => (n === 1 ? created(call) : refused(403, "Missing Permissions"));
  bulk.upload({ ...guild(), targets: uploads("a", "b", "c", "d", "e", "f") });
  const job = (await settled())!;
  assert.equal(job.aborted, "Missing Permissions");
  assert.equal(calls.length, 4);
  assert.equal(leftOver(job).length, 5);
});

test("giving up on failed uploads says which tiles can go", async () => {
  const dropped: string[] = [];
  const off = bulk.onDropped((keys) => dropped.push(...keys));
  answer = () => refused(400, "Too large");
  bulk.upload({ ...guild(), targets: uploads("a") });
  await settled();
  assert.deepEqual(bulk.extras(guild().guildId, "emote").map((i) => i.name), ["a"]);
  bulk.setOpen(false);
  off();
  assert.deepEqual(dropped, [`${run}-a`]);
});

test("uploads line up behind a job that's already running", async () => {
  bulk.importNow({ ...guild(), targets: [{ key: "7tv:1", id: "1", name: "one", source: "7tv" }] });
  bulk.upload({ ...guild(), targets: uploads("a") });
  bulk.upload({ ...guild(), targets: uploads("b") });
  await settled();
  assert.deepEqual(calls.map((c) => c.body.name), ["one", "a", "b"]);
});

test("an import stops counting as added once it's deleted", async () => {
  const { guildId } = guild();
  bulk.importNow({ ...guild(), targets: [{ key: "7tv:9", id: "9", name: "nine", source: "7tv" }] });
  await settled();
  assert.equal(bulk.wasImported(guildId, "7tv:9"), true);
  bulk.markDeleted(guildId, "emote", `id-${id}`);
  assert.equal(bulk.wasImported(guildId, "7tv:9"), false);
  assert.deepEqual(bulk.extras(guildId, "emote"), []);
});

test("deleting takes only what was asked for, and something already gone counts as deleted", async () => {
  answer = (_, n) => (n === 2 ? refused(404, "Unknown Emoji") : new Response(null, { status: 204 }));
  bulk.prepareDelete({ ...guild(), skipped: 0, targets: ["1", "2", "3"].map((n) => ({ key: n, id: n, name: n })) });
  assert.equal(calls.length, 0, "nothing happens before it's confirmed");
  bulk.confirm();
  const job = (await settled())!;
  assert.equal(doneCount(job), 3);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.url.split("/").at(-1)}`), ["DELETE 1", "DELETE 2", "DELETE 3"]);
});
