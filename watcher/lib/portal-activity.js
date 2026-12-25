"use strict";

// Public, read-only telemetry. Nothing in this module is launch evidence.
const ORIGINS = new Set(["https://www.pond0x.com", "https://pond0x.com"]);
const OBSERVATIONAL_APIS = new Set(["/api/activity", "/api/rewards/feed"]);

function firstPartyPath(value) {
  try {
    const url = new URL(String(value), "https://www.pond0x.com");
    return ORIGINS.has(url.origin) ? (url.pathname.toLowerCase().replace(/\/+$/, "") || "/") : null;
  } catch { return null; }
}

function isObservationalApi(value) {
  return OBSERVATIONAL_APIS.has(firstPartyPath(value));
}

function isActivationApi(value) {
  const route = firstPartyPath(value);
  return !!route && route.startsWith("/api/") && !OBSERVATIONAL_APIS.has(route);
}

function isDynamicAccountRoute(value) {
  const route = firstPartyPath(value);
  return !!route && /^\/account\/(?:0x[a-f0-9]{40}|[a-z0-9]{32,64})(?:\/|$)/i.test(route);
}

function extractActivationApiRoutes(text) {
  // Explicit API namespace, not a guess based on words like "account" or "claim".
  const matches = String(text || "").match(/(?:https?:\/\/[^"'\x60\s<>\\]+)?\/api\/[a-z0-9/_-]+/gi) || [];
  return [...new Set(matches.filter(isActivationApi).map(firstPartyPath))].sort();
}

function isolateActivityMarkup(html) {
  const original = String(html || "");
  const fragments = [];
  const cleaned = original.replace(
    /<section\b(?=[^>]*(?:aria-label=["']Pond activity["']|class=["'][^"']*HomeActivityFeed_feed__[^"']*["']))[^>]*>[\s\S]*?<\/section\s*>/gi,
    (section) => { fragments.push(section); return ""; }
  );
  return { cleaned, fragments };
}

function firstPartyResponse(entry) {
  return typeof entry?.url === "string" && /^https:\/\//i.test(entry.url) && (!entry.sourceClass || entry.sourceClass === "FIRST_PARTY") && firstPartyPath(entry.url) !== null;
}

function activationBackendSignals(entries) {
  const { successful } = require("./api-observation");
  const result = new Set();
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!firstPartyResponse(entry) || !isActivationApi(entry.url) || firstPartyPath(entry.url) === "/api/solana/rpc" || !successful(entry) || ![200,201,202,203,204,205,206].includes(Number(entry.status))) continue;
    for (const signal of Array.isArray(entry.backendSignals) ? entry.backendSignals : []) {
      if (signal === "rewards_array" && entry.schemaPaths?.includes("rewards[]:EMPTY_ARRAY")) continue;
      result.add(signal);
    }
  }
  return [...result].sort();
}

function getResponse(entries, route) {
  const matches = (Array.isArray(entries) ? entries : []).filter((e) => firstPartyResponse(e) && firstPartyPath(e.url) === route);
  return matches.at(-1);
}

function safeBody(entry, readBody) {
  if (!entry || Number(entry.status) !== 200) return null;
  try {
    const body = readBody?.(entry);
    if (body && typeof body === "object") return body;
    if (typeof body === "string") return JSON.parse(body);
  } catch { /* preview fallback may be complete for short responses */ }
  try { return JSON.parse(entry.bodyPreview); } catch { return null; }
}

function count(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function boundedKind(value) {
  return typeof value === "string" && /^[a-z][a-z0-9_-]{0,39}$/i.test(value) ? value.toLowerCase() : null;
}

function safeText(value) {
  return typeof value === "string" ? value.slice(0, 80) : null;
}

function validIso(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
}

function observePortalActivity({ html, entries, readBody, previous = null, snapshotId = null } = {}) {
  const { fragments } = isolateActivityMarkup(html);
  const feedMarkup = fragments.join("");
  const rows = [...feedMarkup.matchAll(/<li\b[^>]*\bdata-kind=["']([^"']+)["'][^>]*>/gi)];
  const visibleKinds = Object.create(null);
  for (const row of rows) {
    const kind = boundedKind(row[1]);
    if (kind) visibleKinds[kind] = (visibleKinds[kind] || 0) + 1;
  }
  const uiState = /HomeActivityFeed_skeletons__|aria-label=["']Loading activity/gi.test(feedMarkup)
    ? "LOADING"
    : /HomeActivityFeed_posts__/.test(feedMarkup) || rows.length ? "LOADED"
    : fragments.length ? "PRESENT" : "NOT_OBSERVED";

  const activityEntry = getResponse(entries, "/api/activity");
  const rewardEntry = getResponse(entries, "/api/rewards/feed");
  const body = safeBody(activityEntry, readBody);
  const rewardsBody = safeBody(rewardEntry, readBody);
  const categories = [];
  const seen = new Set();
  for (const category of Array.isArray(body?.categories) ? body.categories.slice(0, 40) : []) {
    const kind = boundedKind(category?.kind);
    if (!kind || seen.has(kind)) continue;
    seen.add(kind);
    categories.push({
      kind,
      label: safeText(category.label),
      reportedCount: count(category.count),
      available: typeof category.available === "boolean" ? category.available : null,
    });
  }
  const apiState = !activityEntry ? "NOT_OBSERVED"
    : Number(activityEntry.status) !== 200 ? "HTTP_ERROR"
    : !body || !Array.isArray(body.categories) ? "INCOMPLETE"
    : "OBSERVED";
  const previousKnown = Array.isArray(previous?.knownCategoryKinds) ? previous.knownCategoryKinds.filter(boundedKind) : [];
  const hasCategoryBaseline = previous?.categoryBaselineEstablished === true;
  const complete = apiState === "OBSERVED" && body.partial === false;
  const knownCategoryKinds = [...new Set([...previousKnown, ...(complete ? categories.map(c => c.kind) : [])])].sort().slice(0, 100);
  const newlyObservedCategories = complete && hasCategoryBaseline
    ? categories.filter(c => !previousKnown.includes(c.kind)).map(c => c.kind)
    : [];
  const retentionHours = count(body?.window?.retentionHours);
  const maxItems = count(body?.window?.maxItems);
  const asOf = validIso(body?.asOf);
  const comparable = complete && previous?.apiState === "OBSERVED" && previous?.partial === false &&
    retentionHours !== null && retentionHours === previous.retentionHours &&
    maxItems !== null && maxItems === previous.maxItems &&
    asOf !== null && validIso(previous.asOf) !== null && Date.parse(asOf) > Date.parse(previous.asOf) &&
    body.version !== undefined && body.version === previous.apiVersion;
  const previousCounts = new Map((previous?.categories || []).filter(c=>c.available===true).map(c => [c.kind, c.reportedCount]));
  const categoryDeltas = comparable ? categories
    .filter(c => c.available === true && c.reportedCount !== null && typeof previousCounts.get(c.kind) === "number")
    .map(c => ({ kind: c.kind, delta: c.reportedCount - previousCounts.get(c.kind) })) : [];
  const healthState = apiState !== "OBSERVED" ? "UNAVAILABLE" : body.partial === false ? "COMPLETE" : body.partial === true ? "PARTIAL" : "COVERAGE_UNKNOWN";
  const olderAt = Date.parse(String(previous?.snapshotId||"").replace("_","T").replace(/T(\d{2})(\d{2})(\d{2})$/, "T$1:$2:$3Z"));
  const currentAt = Date.parse(String(snapshotId||"").replace("_","T").replace(/T(\d{2})(\d{2})(\d{2})$/, "T$1:$2:$3Z"));
  const contiguous = Number.isFinite(olderAt) && Number.isFinite(currentAt) && currentAt > olderAt && currentAt-olderAt <= 3*3600000;
  const previousStreak = Number.isSafeInteger(previous?.telemetryHealth?.consecutiveSweeps) && previous.telemetryHealth.consecutiveSweeps > 0 ? previous.telemetryHealth.consecutiveSweeps : 1;
  const sameState = previous?.telemetryHealth?.state === healthState;
  const streak = sameState && snapshotId && snapshotId === previous?.snapshotId ? previousStreak : contiguous && sameState ? Math.min(1000,previousStreak+1) : 1;
  const accountRefs = new Set([...feedMarkup.matchAll(/href=["']([^"']+)["']/gi)].map(m => m[1]).filter(isDynamicAccountRoute));
  return {
    version: 1, snapshotId, scoreNeutral: true, uiState, apiState,
    httpStatus: activityEntry ? count(Number(activityEntry.status)) : null,
    apiVersion: typeof body?.version === "number" ? body.version : null,
    asOf,
    retentionHours, maxItems,
    partial: typeof body?.partial === "boolean" ? body.partial : null,
    categoryBaselineEstablished: hasCategoryBaseline || complete,
    knownCategoryKinds, newlyObservedCategories,
    categories, categoryDeltas,
    telemetryHealth: {state: healthState, consecutiveSweeps: streak, comparableCounts: comparable,
      unavailableCategories: categories.filter(c=>c.available!==true).map(c=>c.kind),
      interpretation:"Unobserved or unavailable is not zero. Deltas require complete comparable feeds and explicit availability in both observations."},
    capturedItemCount: Array.isArray(body?.items) ? body.items.length : null,
    visibleRows: rows.length, visibleKinds,
    rewardsFeedItemCount: Array.isArray(rewardsBody?.rewards) ? rewardsBody.rewards.length : null,
    noiseControls: {
      feedMarkupExcluded: fragments.length > 0,
      dynamicAccountLinksExcluded: accountRefs.size,
      activityApiExcluded: !!activityEntry,
      rewardsFeedApiExcluded: !!rewardEntry,
    },
    interpretation: "Reported rolling-window counters and visible feed rows, not unique users, confirmed payments, executable functions or launch evidence.",
  };
}

module.exports = {
  firstPartyPath, isObservationalApi, isActivationApi, isDynamicAccountRoute,
  extractActivationApiRoutes, isolateActivityMarkup, firstPartyResponse,
  activationBackendSignals, observePortalActivity,
};
