"use strict";
const fixture=require("../fixtures/build-noise-20261224.json");
const {calibrateAssets,visibleMarkup}=require("./sweep-calibration");
const {buildRuntimeConvergence}=require("./runtime-convergence");
const {buildSignalBuilder}=require("./signal-builder");
const {computeRadarScore}=require("./scoring-engine");
const build=buildSignalBuilder({
  includesAny:(value,words)=>words.some(w=>String(value).toLowerCase().includes(w)),
  uniqueSortedStrings:values=>[...new Set(Array.isArray(values)?values:[])].sort(),
  ensureArray:v=>Array.isArray(v)?v:[],
}).buildSignals;
function replayReference() {
  // Archived summaries are not complete source snapshots. Deliberately feed
  // previously scored terms as an upper-bound stress case: the structural
  // gate must suppress them regardless of vocabulary comparison.
  const cases=fixture.sweeps.map(s=>{
    const result=calibrateAssets({feature:s.originalSemantic,oldVocabulary:[],
      newVocabulary:s.originalSignals,changedFiles:s.changedFiles,
      firstPartyChangedFiles:s.changedFiles.filter(f=>f.endsWith(".js")),
      movementPct:s.rawMovementPct,comparisonAvailable:true});
    const scriptLabelExcluded=visibleMarkup(fixture.frameworkFragment)==="" && s.originalDiscoveryLabels.every(l=>l==="a&&2e3");
    const inputs=build({combinedText:result.novelKeywords.join(" "),changedFiles:result.scoringFiles,
      movementPct:result.scoringMovementPct,recentChangesCount:result.scoringFiles.length,
      discovery:{newApiRoutes:s.originalNewApiRoutes},backendSignals:s.originalBackendSignals,onchain:s.onchain});
    return {snapshotId:s.snapshotId,originalRawScore:s.originalRawScore,
      calibratedBaseScore:computeRadarScore(inputs).score,buildGate:result.mode,
      scoringFiles:result.scoringFiles.length,novelKeywords:result.novelKeywords,
      scriptLabelExcluded,independentEvidencePreserved:s.originalNewApiRoutes.length+s.originalNewLiveApiRoutes.length+s.originalBackendSignals.length};
  });
  return {scope:"ARCHIVED_SUMMARY_REGRESSION_NOT_FULL_RAW_REPLAY",cases,
    runtimeReference:buildRuntimeConvergence(fixture.runtimeSample),
    automaticThresholdChanges:false,groundTruthLaunchOutcome:"UNKNOWN",
    interpretation:"Recorded structural-only sweeps are replayed against scoring inputs; not full raw snapshot reprocessing, launch prediction accuracy or evidence that no launch occurred."};
}
function buildCalibrationReport(entries=[]) {
  const exact=Array.isArray(entries)?entries.filter(e=>e?.provenance?.mode==="EXACT_SWEEP_ARCHIVE"&&e.snapshotId&&e.buildCalibration?.snapshotId===e.snapshotId):[];
  return {...replayReference(),exactCalibratedSweeps:exact.length,
    structuralOnlySweeps:exact.filter(e=>e.buildCalibration.mode==="STRUCTURAL_ONLY").length};
}
module.exports={replayReference,buildCalibrationReport};
