"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fixture = require("../fixtures/portal-activity-noise-20261223.json");
const {
  extractActivationApiRoutes, isolateActivityMarkup, observePortalActivity,
  activationBackendSignals, isDynamicAccountRoute, isActivationApi,
} = require("../lib/portal-activity");
const { buildPortalActivityCalibration } = require("../lib/portal-activity-calibration");
const { buildSignalBuilder } = require("../lib/signal-builder");
const { computeRadarScore } = require("../lib/scoring-engine");
const { buildEvidenceCorrelation } = require("../lib/evidence-correlation");
const { buildSemanticChangeScore } = require("../lib/semantic-change-score");
const obs = fixture.observations;
const generatedAt = fixture.source.sourceAsOf;
const currentId = fixture.source.snapshotId;
const wallet = i => "0x" + i.toString(16).padStart(40, "0");
const row = (kind, i) => `<li data-kind="${kind}"><a href="/account/${wallet(i)}">Account</a>Claim Rewards</li>`;
const markup = '<section aria-label="Pond activity"><ol class="HomeActivityFeed_posts__JLvwD">' +
  Array.from({length: 11}, (_, i) => row("mining", i+1)).join("") +
  row("boosts", 1) + "</ol></section>";
const loading = '<section aria-label="Pond activity"><div aria-label="Loading activity"></div></section>';
const api = { url: "https://www.pond0x.com/api/activity?limit=30", status: 200, sourceClass: "FIRST_PARTY", backendSignals: ["eligible_true", "rewards_array"] };
const reward = { url: "https://www.pond0x.com/api/rewards/feed", status: 200, sourceClass: "FIRST_PARTY", backendSignals: ["rewards_array"] };
const body = { version: obs.apiVersion, asOf: generatedAt, partial: false, window: { retentionHours: obs.retentionHours, maxItems: obs.maxItems }, categories: obs.categories, items: Array.from({length: 30}, () => ({kind:"mining"})) };
const readBody = entry => entry === api ? body : { rewards: [] };
const ensureArray = v => Array.isArray(v) ? v : [];
const { buildSignals } = buildSignalBuilder({
  includesAny: (s, terms) => terms.some(term => String(s).toLowerCase().includes(term.toLowerCase())),
  ensureArray, uniqueSortedStrings: list => [...new Set(ensureArray(list))].sort(),
});

test("Dec 23 reference: feed is observable, isolated from activation, original score retained", () => {
  const previous = observePortalActivity({html:loading, snapshotId:fixture.source.previousSnapshotId});
  const value = observePortalActivity({html:markup, entries:[api,reward], readBody, previous, snapshotId:currentId});
  assert.equal(previous.uiState, obs.previousUiState);
  assert.equal(value.uiState, obs.currentUiState);
  assert.equal(value.apiState, "OBSERVED");
  assert.equal(value.visibleRows, obs.visibleRows);
  assert.deepEqual({...value.visibleKinds}, obs.visibleKinds);
  assert.equal(value.capturedItemCount, obs.capturedItemCount);
  assert.equal(value.rewardsFeedItemCount, 0);
  assert.equal(value.noiseControls.dynamicAccountLinksExcluded, 11);
  assert.equal(value.scoreNeutral, true);
  assert.deepEqual(value.categories.map(({kind, reportedCount}) => [kind,reportedCount]),obs.categories.map(c => [c.kind,c.count]));
  assert.deepEqual(value.newlyObservedCategories, []);
  assert.equal(value.categoryBaselineEstablished, true);

  const cleaned = isolateActivityMarkup(markup).cleaned;
  assert.equal(cleaned, "");
  const activationRoutes = extractActivationApiRoutes(cleaned + ' "/api/activity?limit=30" "/api/rewards/feed"');
  const backendSignals = activationBackendSignals([api,reward]);
  assert.deepEqual(activationRoutes, []);
  assert.deepEqual(backendSignals, []);
  const signals = buildSignals({combinedText: cleaned, discovery: {newApiRoutes: activationRoutes, criticalKeywords:[]}, backendSignals});
  assert.equal(computeRadarScore(signals).score, fixture.expected.activityDerivedLaunchScore);
  const result = buildEvidenceCorrelation({generatedAt, discoveryMatchesCurrentSnapshot:true, discoveryNewApiRoutes:activationRoutes, freshBackendSignals:backendSignals});
  assert.equal(result.evidenceCorrelation.score, fixture.expected.activityDerivedCorrelationScore);
  assert.equal(fixture.legacy.rawScore,116.25);
});

test("only true API paths score; profile hrefs, third-party and read-only feed do not", () => {
  assert.equal(isDynamicAccountRoute("/account/"+wallet(1)), true);
  assert.equal(isDynamicAccountRoute("/account/8oJhxvCZSRrm3tmbhbyMRouKtMgd97A921Pr6b7NuD4v"), true);
  assert.equal(isActivationApi("/account"), false);
  assert.equal(isActivationApi("/api/activity?limit=30"), false);
  assert.equal(isActivationApi("/api/activity/"), false);
  assert.deepEqual(extractActivationApiRoutes(`"/account/${wallet(1)}" "/claim" "https://elsewhere.example/api/claim" "/api/claim" "/api/auth/session" "/api/activity" "/api/rewards/feed"`), ["/api/auth/session","/api/claim"]);
  assert.match(isolateActivityMarkup(markup + '<button>Claim now</button>').cleaned,/Claim now/);
  assert.deepEqual(activationBackendSignals([
    api,reward,
    {url:"https://thirdparty.example/api/claim",status:200,backendSignals:["eligible_true"]},
    {url:"https://www.pond0x.com/api/rewards",status:200,backendSignals:["rewards_array"],schemaPaths:["rewards[]:EMPTY_ARRAY"]},
    {url:"https://www.pond0x.com/api/claim",status:403,backendSignals:["eligible_true"]},
    {url:"https://www.pond0x.com/api/claim",status:200,backendSignals:["canclaim_true"]},
  ]),["canclaim_true"]);
});

test("a comparable stable semantic engine is not double-counted as API-derived semantic convergence", () => {
  const semanticChange = buildSemanticChangeScore({ bundleDiff: {comparable:true, status:"STABLE", addedBundles:[], removedBundles:[], changedBundles:[]}, flagChanges:[], routeChanges:[] });
  assert.equal(semanticChange.comparable,true);
  assert.equal(semanticChange.score,0);
  const result = buildEvidenceCorrelation({
    generatedAt, discoveryMatchesCurrentSnapshot:true,
    discoveryNewApiRoutes:["/api/claim"], discoveryNewLiveApiRoutes:["/api/claim"],
    discoveryCriticalKeywords:["claim","eligible"],
    featureActivationEvidence:{semanticChange},
  }).evidenceCorrelation;
  assert.equal(result.domains.api,true);
  assert.equal(result.domains.semantic,false);
  assert.equal(result.domainCount,1);
  assert.equal(result.score,12);
  const baseline = buildEvidenceCorrelation({
    generatedAt, discoveryMatchesCurrentSnapshot:true,
    discoveryNewApiRoutes:["/api/claim"], discoveryCriticalKeywords:["claim"],
    featureActivationEvidence:{semanticChange:{comparable:false,score:0,classification:"SEMANTIC_BASELINE"}},
  }).evidenceCorrelation;
  assert.equal(baseline.domains.semantic,false);
  assert.equal(baseline.domains.api,true);
});

test("independent material semantic and confirmed on-chain evidence remain available", () => {
  const result = buildEvidenceCorrelation({
    generatedAt, discoveryMatchesCurrentSnapshot:true,
    discoveryNewApiRoutes:["/api/claim"], freshBackendSignals:["canclaim_true"],
    featureActivationEvidence:{semanticChange:{comparable:true,score:70,material:true,classification:"ACTIVATION_RELEVANT_CHANGE"}},
    normalizedOnchain:{available:true,fresh:true,hasOnchainMovement:true,externalClaimTransfer:true,newExternalRecipients:1},
  }).evidenceCorrelation;
  for (const key of ["api","backend","semantic","onchain","distributor","recipients"]) assert.equal(result.domains[key],true);
  assert.ok(result.score >= 60);
});

test("new categories after baseline are review-only, and counts are compared only on fresh complete windows", () => {
  const baseline = observePortalActivity({html:markup,entries:[api],readBody:()=>body});
  const changed = {...body,asOf:"2026-12-24T02:35:13.200Z",categories:[...body.categories.map(c=>c.kind==="claims"?{...c,count:2}:c),{kind:"bridge",label:"Bridge",count:4,available:true}]};
  const next = observePortalActivity({entries:[api],readBody:()=>changed,previous:baseline});
  assert.deepEqual(next.newlyObservedCategories,["bridge"]);
  assert.equal(next.categoryDeltas.find(c=>c.kind==="claims").delta,2);
  assert.equal(next.scoreNeutral,true);
  assert.deepEqual(observePortalActivity({entries:[api],readBody:()=>changed,previous:next}).newlyObservedCategories,[]);
  assert.deepEqual(observePortalActivity({entries:[api],readBody:()=>changed,previous:next}).categoryDeltas,[]);
  const missing = observePortalActivity({previous:next});
  assert.equal(missing.apiState,"NOT_OBSERVED");
  assert.deepEqual(missing.categories,[]);
  assert.equal(missing.categoryBaselineEstablished,true);
  const partial = observePortalActivity({entries:[api],readBody:()=>({...changed,partial:true,categories:[{kind:"experimental",count:1}]}),previous:missing});
  assert.deepEqual(partial.newlyObservedCategories,[]);
  assert.deepEqual(partial.categoryDeltas,[]);
  assert.equal(partial.knownCategoryKinds.includes("experimental"),false);
  assert.equal(observePortalActivity({entries:[{...api,status:503}],previous:missing}).apiState,"HTTP_ERROR");
  assert.equal(observePortalActivity({entries:[{...api,bodyPreview:"{"}]}).apiState,"INCOMPLETE");
});

test("calibration counts only exact matched-snapshot telemetry and never relabels ground truth", () => {
  const portalActivity = {...observePortalActivity({entries:[api],readBody:()=>body,snapshotId:currentId}),activityOnly:true,newlyObservedCategories:["bridge"]};
  const report = buildPortalActivityCalibration([
    {snapshotId:currentId,provenance:{mode:"EXACT_SWEEP_ARCHIVE"},portalActivity},
    {snapshotId:"mismatch",provenance:{mode:"EXACT_SWEEP_ARCHIVE"},portalActivity},
    {snapshotId:currentId,provenance:{mode:"RECONSTRUCTED"},portalActivity},
  ]);
  assert.equal(report.exactTelemetrySweeps,1);
  assert.equal(report.activityOnlySweeps,1);
  assert.equal(report.newlyObservedCategoryCounts.bridge,1);
  assert.equal(report.automaticThresholdChanges,false);
  assert.equal(report.referenceCase.expected.groundTruthLaunchOutcome,"UNKNOWN");
});
