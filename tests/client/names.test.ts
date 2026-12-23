import assert from "node:assert/strict";
import { test } from "node:test";
import { zipEntryName } from "../../src/components/manager/kinds";
import { ditherPath } from "../../src/lib/dither";

test("files in a zip never overwrite each other or leave the folder", () => {
  const files: Record<string, true> = {};
  for (const name of ["ok.png", "ok.png", "OK.png", "ok.gif", "../../etc/passwd.png"]) files[zipEntryName(name, files)] = true;
  assert.deepEqual(Object.keys(files), ["ok.png", "ok_2.png", "OK_3.png", "ok.gif", "__.._etc_passwd.png"]);
});

test("a server's stand-in icon stays the same and differs from its neighbour's", () => {
  assert.equal(ditherPath("900000000000000001"), ditherPath("900000000000000001"));
  assert.notEqual(ditherPath("900000000000000001"), ditherPath("900000000000000002"));
});
