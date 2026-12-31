"use strict";
const { createHash } = require("node:crypto");
const { minerRevisionTransition } = require("./miner-version-monitor");
const HOUR = 3600000;
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 24);
const iso = value => new Date(value).toISOString();
const array = value => Array.isArray(value) ? value : [];
const fresh = (value, now) => Number.isFinite(Date.parse(value)) && Date.parse(value) <= now && now - Date.parse(value) <= 90 * 60000;

// Pure evaluation. No transport, credentials, filesystem, or browser-side scoring.
function evaluateEvidence({ chain = {}, latest = {}, infrastructure = {}, previous = {}, now = Date.now(), chainOnly = false }) {
  const state = structuredClone(previous);
  state.seen = state.seen || {};
  // Keep transfer identities longer than the producer's maximum 24-hour fetch horizon.
  for (const [key, time] of Object.entries(state.seen)) if (now - time > 48 * HOUR) delete state.seen[key];
  const window = chain.alertWindow;
  const end = Date.parse(window?.endAt);
  const start = Date.parse(window?.startAt);
  const chainIssues = [];
  if (!window || !fresh(window.endAt, now) || !Number.isFinite(start) || start > end) chainIssues.push("Missing or stale chain interval");
  if (window?.coverageComplete !== true) chainIssues.push("Incomplete chain coverage");
  if (window?.truncated) chainIssues.push("History gap exceeds the 24-hour fetch horizon");
  if (!window?.evidence) chainIssues.push("Exact transfer evidence unavailable");
  const duplicate = Number.isFinite(end) && end <= Date.parse(state.chainProcessedThrough || "");
  const transfers = [];
  let invalid = false;
  if (chainIssues.length === 0 && !duplicate) {
    for (const kind of ["rewards", "funding", "external"]) {
      for (const row of array(window.evidence[kind])) {
        const time = Number(row.timestamp) * 1000;
        const amount = Number(row.amount);
        if (!/^[1-9A-HJ-NP-Za-km-z]{64,100}$/.test(row.signature || "") ||
            !row.from || !row.to || !row.mint || !Number.isInteger(row.transferIndex) ||
            !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(time) || time <= start || time > end) {
          invalid = true; continue;
        }
        const key = `${row.signature}:${row.transferIndex}`;
        if (state.seen[key]) continue;
        state.seen[key] = time;
        transfers.push({ id: key, kind, signature: row.signature, transferIndex: row.transferIndex,
          from: row.from, to: row.to, mint: row.mint, amount, occurredAt: iso(time),
          explorerUrl: `https://solscan.io/tx/${row.signature}` });
      }
    }
    if (invalid) chainIssues.push("Incomplete or invalid transfer evidence");
    // Never advance past incomplete coverage, truncated history, or invalid evidence.
    if (!invalid) state.chainProcessedThrough = window.endAt;
    else { state.seen = structuredClone(previous.seen || {}); transfers.length = 0; }
  }

  const webFresh = !chainOnly && fresh(latest.generatedAt, now);
  const feature = latest.featureActivationEvidence || {};
  const comparable = feature.comparable === true;
  const webChanges = [];
  const relevant = /reward|claim|portal|auth|account|connect/i;
  if (webFresh && comparable && latest.generatedAt !== state.webProcessedThrough) {
    for (const row of array(feature.activatedRoutes)) {
      if (relevant.test(row.route || "") && Number.isInteger(row.previousStatus) &&
          (row.previousStatus < 200 || row.previousStatus >= 400) &&
          Number.isInteger(row.currentStatus) && row.currentStatus >= 200 && row.currentStatus < 300) {
        webChanges.push({ kind: "route_reachable", target: row.route, before: row.previousStatus, after: row.currentStatus });
      }
    }
    for (const name of array(feature.unlockedFlags)) {
      if (typeof name === "string" && relevant.test(name)) webChanges.push({ kind: "flag_unlocked", target: name, before: true, after: false });
    }
    state.webProcessedThrough = latest.generatedAt;
  }
  const webStatus = chainOnly ? "NOT_EVALUATED" : !webFresh ? "STALE_OR_MISSING" : !comparable ? "BASELINE_ONLY" : webChanges.length ? "CHANGE_OBSERVED" : "NO_NEW_CHANGE";
  const chainStatus = chainIssues.length ? "INCOMPLETE" : transfers.length ? "TRANSFERS_OBSERVED" : "NO_NEW_TRANSFERS";
  const context = { chainStatus, webStatus, chainObservedAt: window?.endAt || null,
    webObservedAt: latest.generatedAt || null, claimsAvailable: "NOT_CONFIRMED" };
  const events = [];
  function event(kind, evidence, interval, eligible, reason) {
    const id = hash([kind, interval, evidence]);
    const record = { id, version: 1, kind, observedAt: iso(now), interval, context: { ...context },
      evidence, decision: { eligible, reason, ruleVersion: "evidence-v1" },
      delivery: { status: "OBSERVATION_ONLY", sentAt: null },
      detailPath: `/events/${id}` };
    record.message = formatEvidenceMessage(record);
    events.push(record);
  }
  const suspension = latest.platformSuspension;
  if (webFresh && suspension?.scoreNeutral === true && suspension.snapshotId === latest.snapshotId &&
      suspension.generatedAt === latest.generatedAt && fresh(suspension.observedAt, now) &&
      Date.parse(suspension.observedAt) > Date.parse(state.platformProcessedThrough || "1970-01-01") &&
      ((suspension.transition === "PLATFORM_SUSPENDED" && suspension.state === "SUSPENSION_CONFIRMED") ||
       (suspension.transition === "PLATFORM_RESTORED" && suspension.state === "PUBLIC_SURFACE_RESTORED"))) {
    const startAt = Date.parse(suspension.transitionFrom) <= Date.parse(suspension.observedAt)
      ? suspension.transitionFrom : suspension.observedAt;
    event(suspension.transition, { snapshotId: suspension.snapshotId, presentation: suspension.evidence,
      stream: suspension.stream, revision: suspension.revision },
      { startAt, endAt: suspension.observedAt }, false,
      "Public surface observation only; not eligible for Telegram during experimental validation");
    state.platformProcessedThrough = suspension.observedAt;
  }
  if (transfers.length) {
    const rewardCount = transfers.filter(row => row.kind === "rewards").length;
    const eligible = rewardCount >= 3 || transfers.some(row => row.kind !== "rewards");
    event("FUNDS_MOVEMENT", { transfers }, { startAt: window.startAt, endAt: window.endAt }, eligible,
      eligible ? "New funding, external transfer, or at least three reward-wallet transfers" : "Below the three-transfer reward summary threshold; retained as evidence");
  }
  if (webChanges.length) event("WEB_CHANGE", { changes: webChanges, snapshotId: latest.id || null,
    previousBuildId: feature.previousBuildId || null, currentBuildId: feature.currentBuildId || null },
    { startAt: previous.webProcessedThrough || latest.generatedAt, endAt: latest.generatedAt }, true,
    "Observed access or flag transition; claim availability is not established");
  const drift = latest.discovery?.apiResponseDrift;
  const snapshotTime = id => typeof id === "string" && /^\d{4}-\d{2}-\d{2}_\d{6}$/.test(id) ? Date.parse(id.replace("_","T").replace(/T(\d{2})(\d{2})(\d{2})$/, "T$1:$2:$3Z")) : NaN;
  const priorApiAt = snapshotTime(drift?.previousSnapshotId), currentApiAt = snapshotTime(latest.snapshotId);
  if (webFresh && Number.isFinite(priorApiAt) && currentApiAt > priorApiAt && currentApiAt <= now && now - currentApiAt <= 90*60000 && currentApiAt - priorApiAt <= 3*HOUR && latest.discovery?.sourceSnapshotId === latest.snapshotId && drift?.scoreNeutral === true &&
      currentApiAt > (Date.parse(state.functionalApiProcessedThrough) || 0)) {
    const rows = array(drift.changedRoutes).filter(row => row.classification === "FUNCTIONAL_API_TRANSITION" && row.requestComparable === true && row.currentResponseClass === "RPC_RESULT" && row.route === "/api/solana/rpc");
    if (rows.length) event("FUNCTIONAL_API_TRANSITION", {changes:rows.map(row=>({kind:"read_rpc_recovered",target:row.route + " · " + row.rpcMethod,before:row.previousResponseClass,after:row.currentResponseClass})),previousSnapshotId:drift.previousSnapshotId,snapshotId:latest.snapshotId},
      {startAt:iso(priorApiAt),endAt:iso(currentApiAt)}, true, "Matched read-only RPC request recovered; score-neutral, not evidence of claims, settlement or launch");
    state.functionalApiProcessedThrough=iso(currentApiAt);
  }
  // A separate, comparable unauthenticated infrastructure sample. A missing
  // endpoint in a capture does not prove a route is unavailable.
  const infraAt = Date.parse(infrastructure.checkedAt);
  const infraBefore = Date.parse(infrastructure.baselineAt);
  const routes = new Set(["/","/mining","/swap","/spawn","/water","/pondsol","/solana/leaderboard","/friends","/solana/spare"]);
  const safeEndpoint = value => {
    if (typeof value !== "string" || value.length > 240) return false;
    try { const u = new URL(value); return ["https:","http:","ws:","wss:"].includes(u.protocol) && !u.username && !u.password && !u.search && !u.hash && (u.hostname === "www.pond0x.com" || u.pathname === "/"); } catch { return false; }
  };
  const version = value => typeof value === "string" && /^xMiner v[0-9.]{1,12}$/i.test(value);
  if (!chainOnly && infrastructure.schemaVersion === 1 && fresh(infrastructure.checkedAt, now) &&
      infraAt > (Date.parse(state.infrastructureProcessedThrough) || 0)) {
    const changes = [];
    const pending = [];
    const suppressed = [];
    const transitionStarts = [];
    const revision=minerRevisionTransition(infrastructure.minerVersionMonitor);
    const revisionCurrent=revision && revision.interval.endAt===infrastructure.checkedAt;
    if(revisionCurrent)event("MINER_REVISION_CHANGED", {changes:revision.changes}, revision.interval,true,
      "Comparable complete public xMiner captures changed; static source evidence only, not backend execution or payout");
    // A single capture can miss a lazily loaded endpoint. Confirm its observed
    // presence/absence in the next distinct complete route sample.
    for (const p of array(state.pendingInfrastructureEndpoints)) {
      if (!routes.has(p.route) || !safeEndpoint(p.value) || !["api","socket"].includes(p.category) ||
          typeof p.present !== "boolean" || infraAt <= Date.parse(p.at) || infraAt - Date.parse(p.at) > 3 * HOUR) continue;
      const current = array(infrastructure.routes).find(r=>r.route===p.route && r.complete===true);
      const values = p.category==="api" ? current?.apiEndpoints : current?.socketOrigins;
      if (!Array.isArray(values)) continue;
      if (values.includes(p.value)===p.present) {
        const row = {
        kind:p.category+(p.present?"_newly_observed":"_not_observed"),
        target:p.route+" · "+p.value,before:p.present?"not observed":"observed",after:p.present?"observed":"not observed"
        };
        const feedHealthy = webFresh && latest.portalActivity?.snapshotId === latest.snapshotId && latest.portalActivity?.httpStatus === 200 && Math.abs(Date.parse(latest.generatedAt)-infraAt) <= 15*60000;
        if (p.category === "api" && p.route === "/" && p.value === "https://www.pond0x.com/api/activity" && feedHealthy) suppressed.push(row);
        else { changes.push(row); transitionStarts.push(p.baselineAt || p.at); }
      }
    }
    if (Number.isFinite(infraBefore) && infraBefore < infraAt && infraAt - infraBefore <= 3 * HOUR) {
      for (const row of array(infrastructure.changes)) {
        if (!routes.has(row.route)) continue;
        const current = array(infrastructure.routes).find(r => r.route === row.route);
        if (current?.complete !== true) continue;
        if (row.previousVersion !== row.currentVersion && version(row.previousVersion) && version(row.currentVersion) && !(row.route==="/mining"&&revisionCurrent&&revision.before===row.previousVersion&&revision.after===row.currentVersion))
          changes.push({kind:"version_changed",target:row.route,before:row.previousVersion,after:row.currentVersion});
        if (Number.isInteger(row.previousStatus) && Number.isInteger(row.currentStatus) && row.previousStatus !== row.currentStatus && row.previousStatus >= 100 && row.previousStatus <= 599 && row.currentStatus >= 100 && row.currentStatus <= 599)
          changes.push({kind:"http_status_changed",target:row.route,before:row.previousStatus,after:row.currentStatus});
        for (const [category, diff] of [["api",row.api],["socket",row.sockets]]) {
          for (const value of array(diff?.added).filter(safeEndpoint)) pending.push({route:row.route,category,value,present:true,baselineAt:infrastructure.baselineAt,at:infrastructure.checkedAt});
          for (const value of array(diff?.removed).filter(safeEndpoint)) pending.push({route:row.route,category,value,present:false,baselineAt:infrastructure.baselineAt,at:infrastructure.checkedAt});
        }
      }
    }
    state.pendingInfrastructureEndpoints=pending.slice(0,200);
    if (suppressed.length) event("INFRASTRUCTURE_CHANGE", {changes:suppressed}, {startAt:infrastructure.baselineAt,endAt:infrastructure.checkedAt},false,"Home feed capture varied while independent same-sweep activity request returned HTTP 200; retained, not alerted");
    if (changes.length) {
      const groups = new Map();
      for (const row of changes) {
        const [route,endpoint] = row.target.split(" · ");
        if (!endpoint) continue;
        const key = row.kind + ":" + endpoint;
        const group = groups.get(key) || {kind:row.kind,endpoint,routes:[]};
        if (!group.routes.includes(route)) group.routes.push(route);
        groups.set(key,group);
      }
      const dependencyGroups = [...groups.values()];
      const startAt = [infrastructure.baselineAt,...transitionStarts].filter(t=>Number.isFinite(Date.parse(t))).sort((a,b)=>Date.parse(a)-Date.parse(b))[0] || infrastructure.checkedAt;
      event("INFRASTRUCTURE_CHANGE", {changes, dependencyGroups, affectedRoutes:[...new Set(dependencyGroups.flatMap(g=>g.routes))]}, {startAt,endAt:infrastructure.checkedAt},true,"Comparable public capture changed; not proof of migration, shutdown, claims, or launch");
    }
    const obs = infrastructure.miningCoverage?.observatory;
    const obsAt = Date.parse(obs?.generatedAt);
    const valid = obs?.subscriptionConfirmed === true && Number.isInteger(obs.observedMinerSignals) && obs.observedMinerSignals >= 0 && Math.abs(infraAt-obsAt) <= 120000;
    if (valid && obsAt > (Date.parse(state.minerObservation?.at) || 0)) {
      const prior = state.minerObservation;
      if (prior?.count === 0 && obsAt - Date.parse(prior.at) <= 3*HOUR && obs.status === "LIVE" && obs.observedMinerSignals > 0) {
        event("MINER_SIGNAL_OBSERVED",{changes:[{kind:"recognized_signal_transition",target:"Observatory recognized miner signals in sample",before:0,after:obs.observedMinerSignals}]},{startAt:prior.at,endAt:obs.generatedAt},true,"Recognized signal appeared after a comparable zero-signal sample; not a verified miner count or payout");
      }
      state.minerObservation={at:obs.generatedAt,count:obs.observedMinerSignals};
    }
    state.infrastructureProcessedThrough=infrastructure.checkedAt;
  }
  // Temporal co-occurrence is context, never proof of causality or an extra notification.
  if (transfers.length && webChanges.length && Math.abs(end - Date.parse(latest.generatedAt)) <= 15 * 60000) {
    for (const record of events) {
      record.context.coObserved = true;
      record.context.correlation = "Same sweep, within 15 minutes; causal relationship not established";
      record.message = formatEvidenceMessage(record);
    }
  }
  const issues = [...chainIssues, ...(!chainOnly && !webFresh ? ["Web evidence stale or missing"] : [])];
  const sweepId = hash([window?.endAt || null, chainOnly ? null : latest.generatedAt || null]);
  if (state.lastHealthSweep !== sweepId) {
    state.badSweeps = issues.length ? (state.badSweeps || 0) + 1 : 0;
    state.lastHealthSweep = sweepId;
  }
  const incident = issues.length ? hash(issues) : null;
  if (issues.length && state.badSweeps >= 2 && state.healthIncident !== incident) {
    event("MONITORING_PROBLEM", { issues }, { startAt: previous.healthObservedAt || iso(now), endAt: iso(now) }, true,
      "Monitoring problem persisted across at least two distinct samples");
    state.healthIncident = incident;
  }
  if (!issues.length) state.healthIncident = null;
  state.healthObservedAt = iso(now);
  return { version: 1, mode: "OBSERVATION_ONLY", generatedAt: iso(now), context, issues, events, state };
}

function formatEvidenceMessage(event) {
  const titles = { PLATFORM_SUSPENDED: "Public platform suspension notice observed", PLATFORM_RESTORED: "Public platform surface restored", FUNCTIONAL_API_TRANSITION: "Comparable read-only API recovered", FUNDS_MOVEMENT: "Confirmed transfer evidence", WEB_CHANGE: "Observed web change", MONITORING_PROBLEM: "Monitoring problem", INFRASTRUCTURE_CHANGE: "Observed infrastructure change", MINER_SIGNAL_OBSERVED: "Recognized miner signal observed", MINER_REVISION_CHANGED: "xMiner public revision changed" };
  const rows = array(event.evidence.transfers);
  const lines = [titles[event.kind], `Interval: ${event.interval.startAt} — ${event.interval.endAt}`];
  if (rows.length) {
    lines.push(`New transfers: ${rows.length}`);
    // Group amounts by mint: never mix tokens or cumulative recipient balances.
    for (const mint of [...new Set(rows.map(row => row.mint))]) {
      lines.push(`Amount (${mint}): ${rows.filter(row => row.mint === mint).reduce((sum, row) => sum + row.amount, 0)}`);
    }
  }
  if (event.evidence.dependencyGroups?.length) lines.push("Unique dependency transitions: " + event.evidence.dependencyGroups.length + "; affected routes: " + event.evidence.affectedRoutes.length + "; raw observations: " + event.evidence.changes.length);
  else if (event.evidence.changes) lines.push("Observed transitions: " + event.evidence.changes.length);
  if (event.kind === "FUNCTIONAL_API_TRANSITION") {
    for (const row of array(event.evidence.changes)) lines.push(row.target + ": " + row.before + " → " + row.after);
    lines.push("Matched public read-only RPC response; score-neutral. Not proof of mining settlement, claims or launch.");
  }
  if (["PLATFORM_SUSPENDED", "PLATFORM_RESTORED"].includes(event.kind)) lines.push("Public web observation only; backend updates, miners, claims and payouts are not confirmed.");
  if (event.kind === "INFRASTRUCTURE_CHANGE") lines.push("Public observations only; capture differences do not prove migration or endpoint shutdown.");
  if (event.kind === "MINER_REVISION_CHANGED") {
    for(const row of event.evidence.changes.filter(c=>["version_changed","static_worker_parameter","bundle_replacement"].includes(c.kind)))lines.push(`${row.target}: ${row.before} → ${row.after}`);
    lines.push("Complete public JS fingerprint comparison only; runtime, backend changes and payouts are not confirmed.");
  }
  if (event.kind === "MINER_SIGNAL_OBSERVED") lines.push("Recognized signals are not a verified miner count, wallet attribution or reward payment.");
  if (event.evidence.issues) lines.push(...event.evidence.issues);
  lines.push(`Web: ${event.context.webStatus}`, "Claims available: NOT CONFIRMED");
  if (event.context.coObserved) lines.push(event.context.correlation);
  lines.push(`Evidence: https://pond0x-launch-radar.vercel.app${event.detailPath}`);
  return lines.join("\n");
}
module.exports = { evaluateEvidence, formatEvidenceMessage };
