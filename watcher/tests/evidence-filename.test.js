"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { evidenceFilename } = require("../lib/evidence-filename");
const a = "a".repeat(64), b = "b".repeat(64);
test("different content cannot overwrite the same URL-derived filename", () => {
  assert.notEqual(evidenceFilename("v1_shield.json", a), evidenceFilename("v1_shield.json", b));
});
test("identical content has a stable filename and preserves extension", () => {
  assert.equal(evidenceFilename("css2.css", a), evidenceFilename("css2.css", a));
  assert.ok(evidenceFilename("css2.css", a).endsWith(".css"));
});
test("reject invalid hashes and bound filename length", () => {
  assert.throws(() => evidenceFilename("a.js", "bad"));
  assert.ok(evidenceFilename("x".repeat(500)+".js", a).length < 255);
});
