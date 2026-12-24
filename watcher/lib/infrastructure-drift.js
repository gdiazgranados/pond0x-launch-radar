"use strict";
const { freshProgress, progressHistory }=require("./public-mining-progress");
const { buildMiningSessionLifecycle } = require("./mining-session-lifecycle");
const { buildNetworkIntelligence } = require("./network-intelligence");

// Retain only protocol, host, and route template; never query strings, credentials,
// fragments, WebSocket frames, cookie headers, wallet addresses, or full page text.
const PUBLIC_ROUTES = ["/", "/mining", "/swap", "/spawn", "/water", "/pondsol", "/solana/leaderboard", "/friends", "/solana/spare"];
const LEGACY_ROUTES = { "/mine": "/mining", "/rank": "/solana/leaderboard", "/spare": "/solana/spare" };

function endpoint(raw, socket = false) {
  try {
    const u = new URL(raw);
    if (!["http:", "https:", "ws:", "wss:"].includes(u.protocol)) return null;
    if (u.username || u.password) return null;
    if (socket) return u.protocol + "//" + u.host; // omit potentially sensitive socket paths
    const path = u.pathname.split("/").map(p =>
      /^[0-9]+$/.test(p) || p.length > 24 || /%|@/.test(p) ? ":id" : p
    ).join("/");
    return u.protocol + "//" + u.host + path;
  } catch { return null; }
}

function unique(values) { return [...new Set(values.filter(Boolean))].sort(); }
function diff(before, after) {
  return { added: after.filter(x => !before.includes(x)), removed: before.filter(x => !after.includes(x)) };
}

function summarizeRoute({ route, documentStatus, finalRoute, version, walletGate, complete, api, sockets }) {
  return {
    route, documentStatus, finalRoute, version: version || null,
    walletGate: Boolean(walletGate), complete: Boolean(complete),
    apiEndpoints: unique(api.map(x => {
      // Third-party paths may contain provider identifiers; retain origin only.
      try { return endpoint(x, new URL(x).hostname !== "www.pond0x.com"); } catch { return null; }
    })),
    socketOrigins: unique(sockets.map(x => endpoint(x, true))),
  };
}

// The Observatory exposes a bounded upstream counter, not a verified miner count.
function normalizeFlatPeerTraffic(value) {
  if (!value || typeof value !== "object") return null;
  const {flatMessages, withSignatureField, reportedPeersMin, reportedPeersMax} = value;
  const count = n => Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000_000;
  if (!count(flatMessages) || flatMessages === 0 || !count(withSignatureField) ||
      withSignatureField > flatMessages || !count(reportedPeersMin) || !count(reportedPeersMax) ||
      reportedPeersMin > reportedPeersMax) return null;
  return {flatMessages, withSignatureField, reportedPeersMin, reportedPeersMax};
}

function peerHistory(previous, observatory, checkedAt) {
  const now = Date.parse(checkedAt);
  const points = new Map();
  for (const p of Array.isArray(previous?.peerTrafficHistory) ? previous.peerTrafficHistory : []) {
    const at = Date.parse(p?.at);
    const aggregate = normalizeFlatPeerTraffic(p);
    if (aggregate && Number.isFinite(at) && at <= now + 120000 && at >= now - 7 * 86400000) {
      points.set(new Date(at).toISOString(), {at:new Date(at).toISOString(), ...aggregate});
    }
  }
  const traffic = observatory?.subscriptionConfirmed === true ? normalizeFlatPeerTraffic(observatory.flatPeerTraffic) : null;
  const sampleAt = Date.parse(observatory?.generatedAt || "");
  const current = traffic && Number.isFinite(sampleAt) && Math.abs(now - sampleAt) <= 120000 ?
    {at:new Date(sampleAt).toISOString(), ...traffic} : null;
  if (current) points.set(current.at,current);
  return {current,history:[...points.values()].sort((a,b)=>a.at.localeCompare(b.at)).slice(-48)};
}

function buildReport({ routes, previous, observatory, chain, checkedAt = new Date().toISOString() }) {
  const priorRoutes = new Map((previous?.routes || []).map(r => [r.route, r]));
  const observedChanges = [];
  for (const route of routes) {
    const prior = priorRoutes.get(route.route);
    // A failed navigation or a gated/ungated comparison cannot prove endpoint removal.
    if (!prior?.complete || !route.complete || prior.walletGate !== route.walletGate) continue;
    const api = diff(prior.apiEndpoints, route.apiEndpoints);
    const sockets = diff(prior.socketOrigins, route.socketOrigins);
    if (api.added.length || api.removed.length || sockets.added.length || sockets.removed.length ||
        prior.documentStatus !== route.documentStatus || prior.version !== route.version ||
        prior.finalRoute !== route.finalRoute) {
      observedChanges.push({ route: route.route, api, sockets,
        previousVersion: prior.version, currentVersion: route.version,
        previousStatus: prior.documentStatus, currentStatus: route.documentStatus });
    }
  }
  const mining = routes.find(r => r.route === "/mining");
  const peers = peerHistory(previous, observatory, checkedAt);
  const progress=freshProgress(observatory,checkedAt);
  const publicObserved=!!progress?.validFrames;
  const obsAge=Date.parse(checkedAt)-Date.parse(observatory?.generatedAt||"");
  const acknowledged=Number.isFinite(obsAge)&&Math.abs(obsAge)<=120000&&observatory?.subscriptionConfirmed===true&&["LIVE","IDLE","CACHED"].includes(observatory.status);
  const observed = acknowledged && observatory.status === "LIVE" &&
    observatory.observedMinerSignals > 0;
  const noSignal = !publicObserved && acknowledged &&
    observatory.observedMinerSignals === 0;
  const priorAge = Date.parse(checkedAt) - Date.parse(previous?.checkedAt || "");
  const priorConsecutive = priorAge >= 0 && priorAge <= 3 * 60 * 60 * 1000;
  const silentSamples = noSignal ? (priorConsecutive ? (previous?.miningCoverage?.consecutiveSilentSweeps || 0) : 0) + 1 : 0;
  const coverageState = observed ? "LIVE_CONFIRMED" : publicObserved ? "PUBLIC_PROGRESS_OBSERVED" : noSignal ? "NO_MINER_SIGNAL" : "UNVERIFIED";
  const reasons = [];
  if (mining?.walletGate) reasons.push("Public mining route is wallet-gated; authenticated activity is not observed.");
  if (!mining?.complete) reasons.push("Mining route capture incomplete.");
  if (publicObserved) reasons.push("xMiner public valid progress frames observed; RUNNING/reward and CLAIMING are reported events, not identified miners or settlements.");
  if (noSignal) reasons.push("Observatory acknowledged its subscription but reported zero recognized miner signals.");
  if (peers.current) reasons.push("Flat peer traffic observed. Reported peers is an upstream numerical field, not a miner count.");
  if (!observed && !publicObserved && !noSignal) reasons.push("Observatory subscription or payload could not be validated.");
  if (silentSamples >= 3) reasons.push("Three or more recent sweeps without a recognized miner signal: investigate coverage, not miner inactivity.");
  const chainAge = Date.parse(checkedAt) - Date.parse(chain?.generatedAt || "");
  const chainFresh = chainAge >= -120000 && chainAge <= 15 * 60 * 1000;
  const chainHealthy = chainFresh && chain?.chainObservability?.status === "HEALTHY";
  const fiveMinuteTransfers = chain?.alertWindow?.rewardTransfers;
  const chainContext = {
    status: chainHealthy ? "TRACKED_DISTRIBUTOR_HEALTHY" : "UNVERIFIED",
    checkedAt: chainFresh ? chain.generatedAt : null,
    activityState: chainHealthy ? chain.activityState || "UNKNOWN" : "UNKNOWN",
    rewardTransfersInAlertWindow: chainHealthy && Number.isFinite(fiveMinuteTransfers) ? fiveMinuteTransfers : null,
    relationship: "Independent wPOND distributor context only; identifies neither miners nor a migrated program.",
  };
  if (noSignal && chainHealthy && Number.isFinite(fiveMinuteTransfers) && fiveMinuteTransfers > 0) {
    reasons.push("Tracked distributor transfers coexist with zero recognized miner signals; review transaction-level relationship before attributing mining activity.");
  }
  let status = "BASELINE";
  if (routes.some(r => !r.complete) || (!observed && !publicObserved)) status = "COVERAGE_UNVERIFIED";
  else if (observedChanges.length) status = "SURFACE_DRIFT";
  else if (previous) status = "STABLE";
  return {
    schemaVersion: 1, checkedAt, status, baselineAt: previous?.checkedAt || null,
    scope: "Unauthenticated public route observations; changes are not proof of infrastructure or contract migration.",
    routes, chainContext, miningSessionLifecycle:buildMiningSessionLifecycle({progress,observedAt:observatory?.generatedAt,checkedAt,previous:previous?.miningSessionLifecycle}), networkIntelligence: buildNetworkIntelligence({observatory,peers,chain,previous,checkedAt}), peerTrafficHistory: peers.history, publicMiningProgressHistory: progressHistory(previous?.publicMiningProgressHistory,observatory,checkedAt), legacyRoutes: LEGACY_ROUTES, changes: observedChanges,
    miningCoverage: { state: coverageState, consecutiveSilentSweeps: silentSamples, reasons,
      observatory: observatory ? {
        status: observatory.status, subscriptionConfirmed: observatory.subscriptionConfirmed === true,
        observedMinerSignals: Number.isFinite(observatory.observedMinerSignals) ? observatory.observedMinerSignals : null,
        generatedAt: observatory.generatedAt || null, visibility: observatory.visibility || null,
        flatPeerTraffic: peers.current, validProgress: progress,
      } : null },
    alertCandidates: [
      ...(silentSamples >= 3 ? [{ type: "MINING_VISIBILITY_UNVERIFIED", severity: "WARNING", consecutiveSweeps: silentSamples }] : []),
      ...observedChanges.map(c => ({ type: "PUBLIC_SURFACE_CHANGED", severity: "INFO", route: c.route })),
    ],
  };
}
module.exports = { PUBLIC_ROUTES, LEGACY_ROUTES, endpoint, summarizeRoute, buildReport, normalizeFlatPeerTraffic };
