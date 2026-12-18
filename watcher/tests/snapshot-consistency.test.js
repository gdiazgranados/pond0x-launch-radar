const test = require("node:test");
const assert = require("node:assert/strict");
const { selectCurrentSnapshot } = require("../../app/lib/snapshot-consistency.ts");
const snapshot = (time, score) => ({ generatedAt: time, score });
const old = snapshot("2026-12-18T02:35:41.663Z", 146);
const fresh = snapshot("2026-12-18T14:36:41.880Z", 39.75);
test("reproduces December 18 header mismatch and selects full recent history", () => {
  const { current, consistency } = selectCurrentSnapshot(old, [old, fresh]);
  assert.equal(current.score, 39.75);
  assert.equal(consistency.status, "HISTORY_FALLBACK");
});
test("matching timestamps prefer canonical latest", () => {
  const { current, consistency } = selectCurrentSnapshot(fresh, [old, fresh]);
  assert.equal(current, fresh);
  assert.equal(consistency.status, "CONSISTENT");
});
test("latest ahead of history remains selected but flagged", () => {
  assert.equal(selectCurrentSnapshot(fresh, [old]).consistency.status, "HISTORY_LAG");
});
test("missing or invalid snapshot returns unavailable without inventing scores", () => {
  assert.equal(selectCurrentSnapshot(null, [{generatedAt:"invalid"}]).current, null);
});
