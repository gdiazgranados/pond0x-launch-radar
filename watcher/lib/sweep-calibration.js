"use strict";

// First-party JavaScript is a declaration, not a runtime state. Keep raw
// asset movement for audit but never re-award existing vocabulary on a rebuild.
const {firstPartyResponse} = require("./portal-activity");
const path = require("node:path");
const KEYWORDS = [
  "claim","claim now","reward","rewards","verify","connect","connect x","ethereum",
  "solana","account","payout","enabled","disabled","launch","portal","airdrop",
  "eligible","active","canclaim","isenabled","available rewards","wallet","signin",
  "signmessage","verifysignature","nonce","connect wallet","phantom","metamask",
  "distribution","points","epoch","enter","start","aria-disabled","pointer-events-none","opacity-50",
];
function firstPartyScripts(entries) {
  return new Set((Array.isArray(entries)?entries:[]).filter(entry =>
    firstPartyResponse(entry) && Number(entry.status)>=200 && Number(entry.status)<300 &&
    typeof entry.file==="string" && /^assets\/[^/]+(?:\/[^/]+)*\.js$/i.test(entry.file) &&
    !entry.file.includes("\\") && !entry.file.split("/").some(p=>p===".."||p==="."))
    .map(entry=>path.posix.relative("assets",entry.file)));
}
function vocabulary(text, target = new Set()) {
  const source = String(text||"").toLowerCase();
  for(const word of KEYWORDS) {
    // Do not interpret "inactive"/"unclaimed" as newly active/claimable.
    const escaped=word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    if(new RegExp("(^|[^a-z0-9])"+escaped+"(?=$|[^a-z0-9])","i").test(source))target.add(word);
  }
  return target;
}
function structuralOnly(feature) {
  const s=feature?.semanticChange;
  return feature?.comparable===true && s?.comparable===true &&
    s.components?.semantic===0 && s.components?.activation===0 &&
    s.material===false && Array.isArray(s.highValueEvidence) && !s.highValueEvidence.length &&
    Array.isArray(feature.unlockedFlags) && !feature.unlockedFlags.length &&
    Array.isArray(feature.lockedFlags) && !feature.lockedFlags.length &&
    Array.isArray(feature.activatedRoutes) && !feature.activatedRoutes.length &&
    Array.isArray(feature.deactivatedRoutes) && !feature.deactivatedRoutes.length &&
    s.counts?.flagTransitions===0 && s.counts?.routeTransitions===0;
}
function calibrateAssets({feature,oldVocabulary,newVocabulary,changedFiles=[],firstPartyChangedFiles=[],movementPct=0,comparisonAvailable=false}) {
  const old=new Set(oldVocabulary||[]), current=[...new Set(newVocabulary||[])].sort();
  const novel=comparisonAvailable&&firstPartyChangedFiles.length?current.filter(k=>!old.has(k)):[];
  const isStructural=structuralOnly(feature);
  const suppressed=isStructural || !comparisonAvailable;
  return {version:1,mode:isStructural?(changedFiles.length?"STRUCTURAL_ONLY":"NO_SEMANTIC_DELTA"):!comparisonAvailable?"BASELINE_OR_UNVERIFIED":novel.length?"NOVEL_VOCABULARY":"NO_NOVEL_VOCABULARY",
    rawChangedFileCount:changedFiles.length,firstPartyScriptChanges:firstPartyChangedFiles.length,
    scoringFiles:suppressed?[]:firstPartyChangedFiles,
    scoringMovementPct:suppressed?0:(changedFiles.length?movementPct*firstPartyChangedFiles.length/changedFiles.length:0),
    novelKeywords:suppressed?[]:novel,
    excludedKeywordCount:current.length-(suppressed?0:novel.length),
    interpretation:"Raw deployment movement is retained; only comparable first-party script vocabulary deltas may contribute activation strings. Semantic flag and route evidence is independent."};
}
// Remove non-visible framework/script payloads BEFORE scanning labels or links.
// Keep actual human-readable timers and normal DOM text intact.
function visibleMarkup(value) {
  return String(value||"").replace(/<!--[\s\S]*?(?:-->|$)/g,"")
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,"");
}
module.exports={firstPartyScripts,vocabulary,structuralOnly,calibrateAssets,visibleMarkup};
