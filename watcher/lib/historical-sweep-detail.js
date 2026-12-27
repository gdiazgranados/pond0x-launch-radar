"use strict";
// Derived from already received and public aggregates only. No network or identity joins.
const integer=(n)=>Number.isSafeInteger(n)&&n>=0;
const at=t=>typeof t==="string"&&Number.isFinite(Date.parse(t));
const sha=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
function historicalSweepDetail({latest,archive,infra}) {
  const rows=Array.isArray(archive?.entries)?archive.entries:[];
  const exact=rows.filter(x=>x?.snapshotId&&x.snapshotId===latest?.snapshotId&&at(x.generatedAt)&&at(latest?.generatedAt)&&Math.abs(Date.parse(x.generatedAt)-Date.parse(latest.generatedAt))<=300000&&x.provenance?.mode==="EXACT_SWEEP_ARCHIVE").at(-1);
  const p=Array.isArray(infra?.publicMiningProgressHistory)?infra.publicMiningProgressHistory.at(-1):null;
  const keys=["validFrames","runningWithReward","joiningWithReward","claiming","overflow"];
  const progress=p&&at(p.checkedAt)&&p.checkedAt===infra.checkedAt&&at(p.observedAt)&&Math.abs(Date.parse(p.checkedAt)-Date.parse(p.observedAt))<=120000&&keys.every(k=>integer(p[k]))&&p.runningWithReward+p.claiming<=p.validFrames&&p.joiningWithReward<=p.validFrames&&["OBSERVED","TRUNCATED"].includes(p.state)
    ? {checkedAt:p.checkedAt,observedAt:p.observedAt,state:p.state,...Object.fromEntries(keys.map(k=>[k,p[k]]))}:null;
  const m=infra?.minerVersionMonitor,b=Array.isArray(m?.history)?m.history.at(-1):null;
  const miner=m&&at(m.checkedAt)&&m.checkedAt===infra?.checkedAt&&["BASELINE","STABLE","BUNDLE_CHANGED","VERSION_CHANGED"].includes(m.state)&&m.scriptsSeen>0&&m.scriptsSeen===m.scriptsRead&&m.skipped===0&&sha(b?.revision)&&b.lastObservedAt===m.checkedAt
    ? {revision:b.revision,state:m.state,checkedAt:m.checkedAt,scriptsRead:m.scriptsRead}:null;
  return {version:1,decisionEvidence:exact??null,publicMiningProgress:progress,publicRevision:miner};
}
module.exports={historicalSweepDetail};
