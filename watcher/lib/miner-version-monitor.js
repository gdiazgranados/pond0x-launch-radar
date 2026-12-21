"use strict";
const { createHash } = require("node:crypto");

const ORIGIN = "https://www.pond0x.com";
const MAX_SCRIPTS = 120;
const MAX_SCRIPT_BYTES = 3 * 1024 * 1024;
const MAX_TOTAL_BYTES = 32 * 1024 * 1024;
const MAX_BUNDLES = 16;
const MAX_HISTORY = 64;
const VERSION = /\bxMiner\s+v(\d{1,3}(?:\.\d{1,3}){1,3})\b/gi;
const SIGNALS = {
  "peersx": /["'`]peersx["'`]/i,
  "blockengine": /["'`]blockengine["'`]/i,
  "valid_progress": /\bevent\s*:\s*["'`]valid["'`]/i,
  "peerjoin": /["'`]peerjoin["'`]/i,
  "peer_hash_validation": /["'`]peer_hash_validation["'`]/i,
  "http_mining": /\/api\/solana\/mining\//i,
  "session_endpoint": /\/api\/solana\/mining\/session\b/i,
  "session_progress": /\/api\/user\/minesession\//i,
  "worker_reference": /["'`]\/mining-worker\.js["'`]/i,
  "argon2_literal": /\bargon2\b/i,
  "sid": /\bsid\b/,
  "sig": /\bsig\b/,
  "claim": /["'`]claim["'`]/i,
  "claiming": /["'`]CLAIMING["'`]/,
  "running": /["'`]RUNNING["'`]/,
  "queued": /["'`]QUEUED["'`]/,
  "expired": /["'`]EXPIRED["'`]/,
  "public_beta_label": /public-beta/i,
  "warped_label": /["'`]warped["'`]/i,
  "eth_label": /["'`]eth["'`]/,
  "dln_order_shape": /\bcreateEventTransactionHash\b.*?\btakeOfferWithMetadata\b/s,
  "legacy_3_1_log": /xMiner::3\.1::/,
  "worker_restart": /Mining worker restarting/i,
  "rig_health": /Rig Health/i,
};
const hash = value => createHash("sha256").update(value).digest("hex");
const safeVersion = value => typeof value === "string" && /^xMiner v\d{1,3}(?:\.\d{1,3}){1,3}$/.test(value) ? value : null;
function versions(text) {
  return [...new Set([...String(text).matchAll(VERSION)].map(m => "xMiner v" + m[1]))].sort();
}
// Retain paths only in the published, content-addressed Next asset namespace.
// No query values, fragments, arbitrary URLs, source literals or auth data.
function assetPath(raw) {
  try {
    const url = new URL(raw);
    if (url.origin !== ORIGIN || url.username || url.password || url.search || url.hash) return null;
    return /^\/_next\/static\/chunks\/(?:[a-zA-Z0-9_-]{1,30}[.-][a-f0-9]{8,32}|app\/\(pond\)\/mining\/page-[a-f0-9]{8,32})\.js$/.test(url.pathname) ? url.pathname : null;
  } catch { return null; }
}
// Fixed numeric constants from the known public worker initialization shape.
// A missing/multiple match is unknown, not a changed runtime configuration.
function workerProfile(source) {
  const matches = [...source.matchAll(/params\s*:\s*\{\s*t\s*:\s*(\d{1,6})\s*,\s*v\s*:\s*(\d{1,6})\s*,\s*i\s*:\s*(\d{1,6})\s*,\s*m\s*:\s*(\d{1,6})\s*,\s*p\s*:\s*(\d{1,6})\s*,\s*l\s*:\s*(\d{1,6})\s*\}\s*,\s*difficulty\s*:\s*(\d{1,6})\b/g)];
  const profiles = new Map(matches.map(m => {
    const [t,v,i,memory,p,l,difficulty]=m.slice(1).map(Number);
    const value={t,v,i,m:memory,p,l,difficulty};
    return [JSON.stringify(value),value];
  }));
  return profiles.size===1?[...profiles.values()][0]:null;
}
function normalizeProfile(value) {
  if (!value || typeof value !== "object") return null;
  const keys=["t","v","i","m","p","l","difficulty"];
  if (!keys.every(k=>Number.isSafeInteger(value[k])&&value[k]>=0&&value[k]<=999999)) return null;
  return Object.fromEntries(keys.map(k=>[k,value[k]]));
}
function inspectAsset(path, bytes) {
  if (!assetPath(ORIGIN + path) || !Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > MAX_SCRIPT_BYTES) return null;
  const source = bytes.toString("utf8");
  const labels = versions(source);
  const markers = Object.keys(SIGNALS).filter(k => SIGNALS[k].test(source)).sort();
  // Only miner-version-bearing scripts and session-provider candidates, not general site updates.
  const kind = labels.length ? "miner" : markers.includes("session_endpoint") && markers.includes("sid") && markers.includes("sig") ? "session-provider" : null;
  return kind ? {path, sha256:hash(bytes), bytes:bytes.length, kind, labels, markers, workerProfile:kind==="miner"?workerProfile(source):null} : null;
}
function createMinerObserver(page) {
  const seen = new Set(), candidates = [], pending = [];
  let read = 0, skipped = 0, total = 0, closed = false, overflow = false;
  const onResponse = response => {
    try {
      if (response.request().resourceType() !== "script") return;
      const path = assetPath(response.url());
      if (!path || seen.has(path)) return;
      if (seen.size >= MAX_SCRIPTS) { overflow = true; return; }
      seen.add(path);
      pending.push((async () => {
        try {
          if (response.status() !== 200) { skipped++; return; }
          const len = Number(response.headers()["content-length"]);
          if (Number.isFinite(len) && len > MAX_SCRIPT_BYTES) { skipped++; return; }
          const bytes = await response.body();
          if (closed) return;
          if (bytes.length === 0 || bytes.length > MAX_SCRIPT_BYTES || total + bytes.length > MAX_TOTAL_BYTES) { skipped++; return; }
          total += bytes.length; read++;
          const candidate = inspectAsset(path, bytes);
          if (candidate) {
            if (candidates.length >= MAX_BUNDLES) overflow = true;
            else candidates.push(candidate);
          }
        } catch { if (!closed) skipped++; }
      })());
    } catch { skipped++; }
  };
  page.on("response", onResponse);
  return {
    async finish() {
      page.off("response", onResponse);
      let timer;
      const completed = await Promise.race([
        Promise.allSettled(pending).then(() => true),
        new Promise(resolve => { timer = setTimeout(() => resolve(false), 5000); }),
      ]);
      clearTimeout(timer);
      closed = true;
      return {scriptsSeen:seen.size, scriptsRead:read, skipped, complete:completed && !overflow && skipped === 0 && read === seen.size, candidates};
    }
  };
}
const safeAt = value => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(Date.parse(value)).toISOString() : null;
const count = n => Number.isSafeInteger(n) && n >= 0 && n <= MAX_SCRIPTS ? n : 0;
function normalizeBundles(value, version) {
  if (!Array.isArray(value) || value.length > MAX_BUNDLES) return null;
  const result = new Map();
  for (const b of value) {
    if (!b || !assetPath(ORIGIN + b.path) || !/^[a-f0-9]{64}$/.test(b.sha256) || !Number.isSafeInteger(b.bytes) || b.bytes < 1 || b.bytes > MAX_SCRIPT_BYTES || !["miner","session-provider"].includes(b.kind) || !Array.isArray(b.labels) || !Array.isArray(b.markers)) return null;
    const labels = [...new Set(b.labels.map(safeVersion).filter(Boolean))].sort();
    const markers = [...new Set(b.markers.filter(x => typeof x === "string" && Object.hasOwn(SIGNALS,x)))].sort();
    if (b.kind === "miner" && !labels.includes(version)) return null;
    if (b.kind === "session-provider" && !(markers.includes("session_endpoint") && markers.includes("sid") && markers.includes("sig"))) continue;
    if (result.has(b.path)) return null;
    result.set(b.path, {path:b.path,sha256:b.sha256,bytes:b.bytes,kind:b.kind,labels,markers,workerProfile:b.kind==="miner"?normalizeProfile(b.workerProfile):null});
  }
  const list = [...result.values()].sort((a,b) => a.path.localeCompare(b.path));
  if (!list.some(b => b.kind === "miner")) return null;
  return list;
}
const revision = (version, bundles) => hash(JSON.stringify([version,bundles.map(b => [b.path,b.sha256])]));
const markerSet = bundles => [...new Set(bundles.flatMap(b => b.markers))].sort();
function detectedProfile(bundles){
  const profiles=new Map(bundles.filter(b=>b.workerProfile).map(b=>[JSON.stringify(b.workerProfile),b.workerProfile]));
  return profiles.size===1?[...profiles.values()][0]:null;
}
function normalizeHistory(value) {
  if (!Array.isArray(value)) return [];
  const result = [];
  for (const item of value.slice(-MAX_HISTORY)) {
    const version = safeVersion(item?.version), firstObservedAt = safeAt(item?.firstObservedAt), lastObservedAt = safeAt(item?.lastObservedAt);
    const bundles = version && normalizeBundles(item?.bundles,version);
    if (!version || !firstObservedAt || !lastObservedAt || firstObservedAt > lastObservedAt || !bundles) continue;
    const id = revision(version,bundles);
    if (id !== item.revision) continue;
    if (result.length && result.at(-1).lastObservedAt > firstObservedAt) continue;
    result.push({version, revision:id, firstObservedAt, lastObservedAt, bundles, markers:markerSet(bundles)});
  }
  return result;
}
function changes(previous, current) {
  if (!previous || !current || previous.revision === current.revision) return null;
  const key = b => b.path + ":" + b.sha256;
  const before = new Set(previous.bundles.map(key)), after = new Set(current.bundles.map(key));
  return {detectedAt:current.firstObservedAt, reason: previous.version === current.version ? "BUNDLE_CHANGED" : "VERSION_CHANGED",
    fromVersion:previous.version,toVersion:current.version,
    addedBundles:current.bundles.filter(b=>!before.has(key(b))).length,
    removedBundles:previous.bundles.filter(b=>!after.has(key(b))).length,
    addedMarkers:current.markers.filter(m=>!previous.markers.includes(m)),
    removedMarkers:previous.markers.filter(m=>!current.markers.includes(m)),
    workerProfileChanged:JSON.stringify(detectedProfile(previous.bundles))!==JSON.stringify(detectedProfile(current.bundles)),
    previousWorkerProfile:detectedProfile(previous.bundles),currentWorkerProfile:detectedProfile(current.bundles)};
}
function buildMinerVersionMonitor({route, capture, previous, checkedAt = new Date().toISOString()}) {
  const history = normalizeHistory(previous?.history);
  const at = safeAt(checkedAt) || new Date().toISOString();
  const version = safeVersion(route?.version);
  const scriptsSeen = count(capture?.scriptsSeen), scriptsRead = count(capture?.scriptsRead), skipped = count(capture?.skipped);
  const validRoute = route?.route === "/mining" && route?.finalRoute === "/mining" && route.complete === true && route.documentStatus === 200;
  const bundles = validRoute && version && capture?.complete === true && scriptsSeen > 0 && scriptsSeen === scriptsRead && skipped === 0 ? normalizeBundles(capture.candidates,version) : null;
  let state = "INCOMPLETE";
  const prior = history.at(-1);
  if (bundles && (!prior || at >= prior.lastObservedAt)) {
    const next = {version,revision:revision(version,bundles),firstObservedAt:at,lastObservedAt:at,bundles,markers:markerSet(bundles)};
    if (!prior) { history.push(next); state = "BASELINE"; }
    else if (prior.revision === next.revision) { prior.lastObservedAt=at; state="STABLE"; }
    else { history.push(next); state=prior.version === version ? "BUNDLE_CHANGED" : "VERSION_CHANGED"; }
  }
  const retained = history.slice(-MAX_HISTORY);
  return {
    schemaVersion:1, checkedAt:at, state, observedVersion:validRoute?version:null,
    scriptsSeen,scriptsRead,skipped,
    history:retained, lastChange:changes(retained.at(-2),retained.at(-1)),
    scope:"Hourly logged-out mining page. Fingerprints and fixed textual markers in version-bearing and session-provider JS only. Changes are not proof of executed protocol, backend release, or payouts.",
  };
}
// Sanitize the comparable revision pair for the immutable evidence sweep.
function publicRevisionMonitor(monitor) {
  if (monitor?.schemaVersion!==1 || !["VERSION_CHANGED","BUNDLE_CHANGED"].includes(monitor.state)) return null;
  const checkedAt=safeAt(monitor.checkedAt), history=normalizeHistory(monitor.history);
  const before=history.at(-2),after=history.at(-1);
  if(!checkedAt||!before||!after||after.firstObservedAt!==checkedAt||after.lastObservedAt!==checkedAt||
    before.lastObservedAt>=checkedAt||before.revision===after.revision||safeVersion(monitor.observedVersion)!==after.version||
    count(monitor.scriptsSeen)===0||monitor.scriptsSeen!==monitor.scriptsRead||monitor.skipped!==0||
    monitor.state!==(before.version===after.version?"BUNDLE_CHANGED":"VERSION_CHANGED")) return null;
  return {schemaVersion:1,state:monitor.state,checkedAt,observedVersion:after.version,scriptsSeen:count(monitor.scriptsSeen),scriptsRead:count(monitor.scriptsRead),skipped:0,history:[before,after]};
}
function minerRevisionTransition(monitor) {
  const sample=publicRevisionMonitor(monitor);
  if(!sample)return null;
  const [before,after]=sample.history;
  const delta=changes(before,after);
  const rows=[{kind:"bundle_revision",target:"Public mining bundle fingerprint (SHA-256)",before:before.revision,after:after.revision}];
  if(before.version!==after.version)rows.push({kind:"version_changed",target:"/mining",before:before.version,after:after.version});
  rows.push({kind:"bundle_replacement",target:"Retired vs newly observed bundle fingerprints",before:delta.removedBundles,after:delta.addedBundles});
  for(const marker of delta.addedMarkers)rows.push({kind:"marker_observed",target:marker,before:false,after:true});
  for(const marker of delta.removedMarkers)rows.push({kind:"marker_not_observed",target:marker,before:true,after:false});
  // Unknown or ambiguous static literals never imply a worker parameter change.
  if(delta.previousWorkerProfile&&delta.currentWorkerProfile)for(const key of Object.keys(delta.previousWorkerProfile)){
    if(delta.previousWorkerProfile[key]!==delta.currentWorkerProfile[key])rows.push({kind:"static_worker_parameter",target:key,before:delta.previousWorkerProfile[key],after:delta.currentWorkerProfile[key]});
  }
  return {before:before.version,after:after.version,interval:{startAt:before.lastObservedAt,endAt:after.firstObservedAt},changes:rows};
}
module.exports={publicRevisionMonitor,minerRevisionTransition,assetPath,inspectAsset,createMinerObserver,buildMinerVersionMonitor,MAX_HISTORY};
