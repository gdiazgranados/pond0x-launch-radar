"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildPlatformSuspension: build } = require("../lib/platform-suspension");
const { evaluateEvidence } = require("../lib/evidence-events");
const title = "Notice of Platform Suspension | Pond Issuer Limited";
const stamp = hour => new Date(Date.UTC(2026,11,31,hour)).toISOString();
function sample(hour = 2, healthy = false) {
  const at = stamp(hour);
  const snapshotId = "snapshot-" + hour;
  return { generatedAt: at, snapshotId,
    manifest: { url: "https://www.pond0x.com", capturedAt: at, title: healthy ? "Pond Portal" : title, assetCount: healthy ? 95 : 0 },
    observability: { navigationOk: true, documentCaptured: true, status: healthy ? "HEALTHY" : "BLIND_SPOT", firstPartyApiCount: healthy ? 12 : 0 },
    portalActivity: { snapshotId, apiState: healthy ? "OBSERVED" : "NOT_OBSERVED", partial: healthy ? false : null, httpStatus: healthy ? 200 : null },
    sentinel: { results: ["/", "/claim", "/rewards", "/wallet"].map(p => ({ url: "https://www.pond0x.com"+p, finalUrl: "https://www.pond0x.com"+p,
      status: 200, checkedAt: at, htmlHash: "a".repeat(64), htmlSnippet: healthy ? "<title>Pond Portal</title>" :
      "<title>"+title+"</title><h1>Notice of Platform Suspension</h1><p>Pond Issuer Limited has suspended access to its website</p>" })) },
    infra: { miningCoverage: { observatory: { generatedAt: at, subscriptionConfirmed: true,
      validProgress: { runningWithReward: 12, claiming: 0, sidGroups: 6 }, flatPeerTraffic: { reportedPeersMin: 1469, reportedPeersMax: 1470 } } } } };
}
test("exact notice and independent stream, without equating peers with miners", () => {
  const result = build(sample());
  assert.equal(result.state, "SUSPENSION_CONFIRMED");
  assert.equal(result.transition, "PLATFORM_SUSPENDED");
  assert.equal(result.evidence.identicalNoticeRoutes.length, 4);
  assert.equal(result.stream.runningWithRewardFrames, 12);
  assert.equal(result.stream.sidGroups, 6);
  assert.equal(result.scoreNeutral, true);
});
test("HTTP 200 alone, mismatched title, stale sentinel, redirects and stale capture are not confirmation", () => {
  for (const mutate of [
    x => x.sentinel.results[0].htmlSnippet = "<title>Maintenance</title>",
    x => x.manifest.title = "Other",
    x => x.sentinel.results[0].checkedAt = stamp(1),
    x => x.sentinel.results[0].finalUrl = "https://example.com/",
    x => x.manifest.capturedAt = stamp(1),
    x => x.observability.documentCaptured = false
  ]) {
    const x = sample(); mutate(x);
    assert.equal(build(x).state, "OBSERVABILITY_INCOMPLETE");
  }
});
test("repeat and out of order captures do not advance recovery", () => {
  const prior = build(sample());
  assert.deepEqual(build({...sample(), prior}), prior);
  assert.deepEqual(build({...sample(1,true), prior}), prior);
  assert.equal(build({...sample(3), prior}).transition, null);
});
test("two distinct consecutive complete healthy sweeps restore only public surface", () => {
  const suspended = build(sample());
  const first = build({...sample(3,true), prior: suspended});
  assert.equal(first.state, "RECOVERY_PENDING");
  assert.equal(first.transition, null);
  const restored = build({...sample(4,true), prior: first});
  assert.equal(restored.state, "PUBLIC_SURFACE_RESTORED");
  assert.equal(restored.transition, "PLATFORM_RESTORED");
  assert.equal(build({...sample(5,true), prior: restored}).transition, null);
});
test("incomplete intervening sweep or long gap resets recovery", () => {
  const first = build({...sample(3,true), prior: build(sample())});
  const missing = sample(4,true); missing.portalActivity.partial = true;
  const incomplete = build({...missing, prior: first});
  assert.equal(incomplete.lastConfirmedState, "SUSPENSION_CONFIRMED");
  assert.equal(build({...sample(5,true), prior: incomplete}).state, "RECOVERY_PENDING");
  assert.equal(build({...sample(7,true), prior: first}).state, "RECOVERY_PENDING");
});
test("missing or stale stream counts stay unknown, not zero", () => {
  const x = sample(); x.infra.miningCoverage.observatory.generatedAt = stamp(1);
  const r = build(x);
  assert.equal(r.stream.runningWithRewardFrames, null);
  assert.equal(r.stream.state, "UNAVAILABLE");
  assert.equal(r.state, "SUSPENSION_CONFIRMED");
});
test("archival events are deduplicated, non-deliverable, and excluded in chain-only sweeps", () => {
  const x = sample(), platformSuspension = build(x);
  const latest = { generatedAt: x.generatedAt, snapshotId: x.snapshotId, platformSuspension };
  const now = Date.parse(x.generatedAt);
  const first = evaluateEvidence({ latest, now });
  const events = first.events.filter(e => e.kind === "PLATFORM_SUSPENDED");
  assert.equal(events.length, 1);
  assert.equal(events[0].decision.eligible, false);
  assert.equal(events[0].context.claimsAvailable, "NOT_CONFIRMED");
  assert.equal(evaluateEvidence({ latest, now, previous: first.state }).events.some(e => e.kind === "PLATFORM_SUSPENDED"), false);
  assert.equal(evaluateEvidence({ latest, now, chainOnly: true }).events.some(e => e.kind === "PLATFORM_SUSPENDED"), false);
  assert.equal(evaluateEvidence({ latest, now: now + 100 * 60000 }).events.some(e => e.kind === "PLATFORM_SUSPENDED"), false);
});
test("recovery becomes a distinct observation-only event", () => {
  const first = build({...sample(3,true), prior: build(sample())});
  const x = sample(4,true), platformSuspension = build({...x, prior: first});
  const latest = { generatedAt: x.generatedAt, snapshotId: x.snapshotId, platformSuspension };
  const result = evaluateEvidence({latest, now: Date.parse(x.generatedAt)});
  const event = result.events.find(e => e.kind === "PLATFORM_RESTORED");
  assert.ok(event);
  assert.equal(event.decision.eligible, false);
  assert.equal(event.context.claimsAvailable, "NOT_CONFIRMED");
});
test("suspension overrides misleading HEALTHY capture presentation, but not raw scoring input", () => {
  const { publicCaptureHealth } = require("../lib/platform-suspension");
  const x = sample(); x.observability.status = "HEALTHY";
  const p = build(x);
  const latest = {generatedAt:x.generatedAt, snapshotId:x.snapshotId, observability:x.observability, platformSuspension:p};
  assert.equal(p.state,"SUSPENSION_CONFIRMED");
  assert.equal(publicCaptureHealth(latest).status,"ERROR");
  assert.equal(latest.observability.status,"HEALTHY");
  const y = sample(3,true), recovery = build({...y, prior:p});
  assert.equal(publicCaptureHealth({generatedAt:y.generatedAt,snapshotId:y.snapshotId,platformSuspension:recovery}).status,"DEGRADED");
  y.portalActivity.partial = true;
  const incomplete = build({...y,prior:p});
  assert.equal(publicCaptureHealth({generatedAt:y.generatedAt,snapshotId:y.snapshotId,platformSuspension:incomplete}).status,"DEGRADED");
  assert.equal(publicCaptureHealth({...latest,snapshotId:"other"}),null);
});
