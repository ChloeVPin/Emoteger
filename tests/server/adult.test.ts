import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

const realFetch = globalThis.fetch;
const cwd = process.cwd();
// The catalog keeps its cache in the working directory, so give it an empty one, and a tiny catalog.
process.chdir(mkdtempSync(path.join(tmpdir(), "emoteger-")));
const entry = (id: number, title: string, category: number) => ({
  id, title, slug: title, category, faves: 1, submitted_by: "", image: `https://cdn3.emoji.gg/emojis/${title}.png`,
});
globalThis.fetch = (async (url: unknown) =>
  String(url).includes("categories")
    ? Response.json({ 1: "Blobs", 9: "NSFW" })
    : String(url).endsWith("/api/")
      ? Response.json([entry(1, "blobwave", 1), entry(2, "spicy", 9)])
      : new Response(null, { status: 503 })) as typeof fetch;
after(() => {
  globalThis.fetch = realFetch;
  process.chdir(cwd);
  delete process.env.ADULT_EMOTES;
});

test("the 18+ category is off unless it's turned on", async () => {
  const { emojiggCategories, emojiggImage, searchEmojigg } = await import("../../src/lib/catalog/emojigg");
  const names = async () => (await emojiggCategories()).map((c) => c.name);
  // Asking for it directly, as someone skipping the page's own controls would.
  const asked = async () => (await searchEmojigg({ q: "", animated: null, category: "9", page: 1, adult: true })).items.map((i) => i.name);

  delete process.env.ADULT_EMOTES;
  assert.deepEqual(await names(), ["Blobs"]);
  assert.deepEqual(await asked(), []);
  assert.equal(await emojiggImage("2"), null);

  process.env.ADULT_EMOTES = "1";
  assert.deepEqual(await names(), ["Blobs", "NSFW"]);
  assert.deepEqual(await asked(), ["spicy"]);
});
