"use strict";
const TITLE = "Notice of Platform Suspension | Pond Issuer Limited";
const MINUTE = 60000;
const hashOk = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const fresh = (value, at) => Number.isFinite(at) && Number.isFinite(Date.parse(value)) && Date.parse(value) <= at && at - Date.parse(value) <= 15 * MINUTE;
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
function publicPath(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && ["www.pond0x.com", "pond0x.com"].includes(u.hostname) && !u.port && !u.username && !u.password ? u.pathname : null;
  } catch { return null; }
}
function buildPlatformSuspension({ generatedAt, snapshotId, manifest = {}, observability = {}, portalActivity, sentinel, infra, prior }) {
  const at = Date.parse(generatedAt);
  if (prior?.snapshotId === snapshotId || (prior && Date.parse(prior.generatedAt) >= at)) return prior;
  const captureAt = manifest.capturedAt;
  const captureOK = Boolean(snapshotId && fresh(captureAt, at) && publicPath(manifest.url) === "/" &&
    observability.navigationOk === true && observability.documentCaptured === true);
  const rows = Array.isArray(sentinel?.results) ? sentinel.results : [];
  const home = rows.find(r => publicPath(r.url) === "/" && publicPath(r.finalUrl) === "/" &&
    r.status === 200 && fresh(r.checkedAt, at) && hashOk(r.htmlHash));
  const sameNotice = Boolean(home && /<title>Notice of Platform Suspension \| Pond Issuer Limited<\/title>/i.test(home.htmlSnippet || "") &&
    /<h1>Notice of Platform Suspension<\/h1>/i.test(home.htmlSnippet || "") &&
    /Pond Issuer Limited has suspended access to its website/i.test(home.htmlSnippet || ""));
  const matched = home && sameNotice ? ["/", "/claim", "/rewards", "/wallet"].filter(p =>
    rows.some(r => publicPath(r.url) === p && publicPath(r.finalUrl) === p && r.status === 200 &&
      fresh(r.checkedAt, at) && r.htmlHash === home.htmlHash)) : [];
  const suspended = captureOK && manifest.title === TITLE && sameNotice;
  const healthy = captureOK && home && !sameNotice && typeof manifest.title === "string" &&
    manifest.title.trim() !== "" && manifest.title !== TITLE && observability.status === "HEALTHY" &&
    count(manifest.assetCount) > 0 && count(observability.firstPartyApiCount) > 0 &&
    portalActivity?.snapshotId === snapshotId && portalActivity.apiState === "OBSERVED" &&
    portalActivity.httpStatus === 200 && portalActivity.partial === false;
  let state = "OBSERVABILITY_INCOMPLETE", transition = null, recoverySamples = 0;
  let lastConfirmedState = prior?.lastConfirmedState || null;
  let lastConfirmedAt = prior?.lastConfirmedAt || null;
  let transitionFrom = null;
  if (suspended) {
    state = "SUSPENSION_CONFIRMED";
    if (lastConfirmedState !== state) {
      transition = "PLATFORM_SUSPENDED";
      transitionFrom = lastConfirmedAt;
    }
    lastConfirmedState = state;
    lastConfirmedAt = captureAt;
  } else if (healthy) {
    if (lastConfirmedState === "SUSPENSION_CONFIRMED") {
      recoverySamples = prior?.state === "RECOVERY_PENDING" && at - Date.parse(prior.generatedAt) <= 180 * MINUTE ? 2 : 1;
      state = recoverySamples === 2 ? "PUBLIC_SURFACE_RESTORED" : "RECOVERY_PENDING";
      if (recoverySamples === 2) {
        transition = "PLATFORM_RESTORED";
        transitionFrom = lastConfirmedAt;
        lastConfirmedState = "PUBLIC_SURFACE_OBSERVED";
        lastConfirmedAt = captureAt;
      }
    } else {
      state = "PUBLIC_SURFACE_OBSERVED";
      lastConfirmedState = state;
      lastConfirmedAt = captureAt;
    }
  }
  const stream = infra?.miningCoverage?.observatory;
  const progress = stream?.validProgress;
  const streamFresh = fresh(stream?.generatedAt, at) && stream?.subscriptionConfirmed === true;
  const traffic = stream?.flatPeerTraffic;
  const revision = infra?.minerVersionMonitor;
  const history = Array.isArray(revision?.history) ? revision.history : [];
  const last = history.at(-1);
  return {
    version: 1, scoreNeutral: true, snapshotId, generatedAt, observedAt: captureOK ? captureAt : null,
    state, transition, transitionFrom, recoverySamples, lastConfirmedState, lastConfirmedAt,
    evidence: { documentTitle: captureOK ? manifest.title : null, httpStatus: home?.status ?? null,
      noticeSha256: suspended ? home.htmlHash : null, identicalNoticeRoutes: suspended ? matched : [],
      assets: captureOK ? count(manifest.assetCount) : null, firstPartyApiResponses: captureOK ? count(observability.firstPartyApiCount) : null },
    stream: { observedAt: streamFresh ? stream.generatedAt : null,
      state: !streamFresh ? "UNAVAILABLE" : count(progress?.runningWithReward) > 0 ? "RUNNING_PROGRESS_REPORTED" : "NO_RUNNING_PROGRESS_CONFIRMED",
      runningWithRewardFrames: streamFresh ? count(progress?.runningWithReward) : null,
      claimingFrames: streamFresh ? count(progress?.claiming) : null,
      sidGroups: streamFresh ? count(progress?.sidGroups) : null,
      reportedPeersMin: streamFresh ? count(traffic?.reportedPeersMin) : null,
      reportedPeersMax: streamFresh ? count(traffic?.reportedPeersMax) : null },
    revision: { state: fresh(revision?.checkedAt, at) ? revision.state : "UNAVAILABLE",
      lastObservedAt: last?.lastObservedAt || null, lastPublicVersion: last?.version || null,
      lastPublicRevision: hashOk(last?.revision) ? last.revision : null },
    interpretation: "Public access and reported stream progress only; no inference of backend deployment, unique miners, claims, settlement or operator intent."
  };
}
// Presentation health only. Never mutate capture observations, score inputs or alerts.
function publicCaptureHealth(latest) {
  const p = latest?.platformSuspension;
  if (!p || !latest.snapshotId || p.snapshotId !== latest.snapshotId ||
      p.generatedAt !== latest.generatedAt || p.scoreNeutral !== true) return null;
  if (p.state === "SUSPENSION_CONFIRMED") return {
    status: "ERROR", detail: "Public platform suspension notice confirmed; backend status not established"
  };
  if (p.state === "RECOVERY_PENDING") return {
    status: "DEGRADED", detail: "Public surface recovery candidate; awaiting second capture"
  };
  if (p.state === "OBSERVABILITY_INCOMPLETE" && (p.lastConfirmedState === "SUSPENSION_CONFIRMED" ||
      (p.evidence?.assets === 0 && p.evidence?.firstPartyApiResponses === 0))) return {
    status: "DEGRADED", detail: "Public surface visibility incomplete; restoration not confirmed"
  };
  if (p.state === "PUBLIC_SURFACE_RESTORED") return {
    status: "HEALTHY", detail: "Public surface restored in two captures; claims not confirmed"
  };
  return null;
}
module.exports = { buildPlatformSuspension, publicCaptureHealth };
