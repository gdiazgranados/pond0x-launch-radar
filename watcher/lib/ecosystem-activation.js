"use strict";

// Presentation-only evidence projection from existing, bounded sweeps.
// A surfaced route, code reference or UI counter never proves execution.
const MAX_AGE = 90 * 60_000;
const FUTURE_TOLERANCE = 2 * 60_000;
const DAY = 24 * 60 * 60_000;
const WPOND_MINT = "3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
const DISTRIBUTOR = "AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT";
const DEFINITIONS = [
  {id:"pondwater", label:"Pondwater", routes:["/water"], next:"Identify the Solana lock program and verify a lock, unlock or payout instruction."},
  {id:"spawn", label:"Spawn", routes:["/spawn"], next:"Identify the program ID and a successful wPOND registration instruction."},
  {id:"geoff-keys", label:"Geoff Node Keys", routes:[], next:"Find a key-specific claim surface and verify issuance. General Geoff APIs do not establish key claims."},
  {id:"miner", label:"xMiner / Miner v5", routes:["/mining"], next:"Verify a public v5 revision and correlate a mining session to a finalized settlement."},
  {id:"swap-rewards", label:"Swap Rewards", routes:["/swap"], next:"Attribute a successful reward instruction to the swap-rewards mechanism."},
  {id:"distributor", label:"wPOND distributor", routes:[], next:"Attribute a confirmed transfer to a specific reward, Pondwater, Spawn or mining settlement."},
  {id:"poolvault", label:"PoolVault V4", routes:["/api/aqua/poolvault/v1/access"], next:"Verify program identity, V4 instruction layout and a successful settlement."},
  {id:"aqua", label:"Aqua Routing", routes:["/api/aqua","/api/aqua/attribution/prepare","/api/aqua/attribution/proof","/api/aqua/attribution/submit"], next:"Verify executed routing before attributing a swap or reward."},
  {id:"sovereign-liquidity", label:"Sovereign Liquidity", routes:[], next:"Identify a dedicated public program, route or verifiable transaction."},
  {id:"clear", label:"Clear / PAPER & CCPU", routes:["/pondsol"], next:"Verify redemption and product-specific attribution independently of issuance."},
  {id:"friends", label:"Friends & Referrals", routes:["/friends","/api/friends/status"], next:"Verify an actual referral activation; the public page or API reference alone is insufficient."},
  {id:"pro-extra", label:"Extra PRO", routes:["/api/pro/extra"], next:"Verify entitlement activation; a declared API is not proof of a free week."},
  {id:"badges", label:"Badges", routes:["/api/badges/status"], next:"Verify an actual badge award or expiration update."}
];
function time(v) { return typeof v === "string" && v.length > 0 ? Date.parse(v) : NaN; }
function fresh(v, now) { const t = time(v); return Number.isFinite(t) && t <= now + FUTURE_TOLERANCE && now - t <= MAX_AGE; }
function eventTime(v, now) { const t = typeof v === "number" ? v * 1000 : time(v); return Number.isFinite(t) && t <= now && t >= now - DAY ? new Date(t).toISOString() : null; }
function address(v) { return typeof v === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v); }
function signature(v) { return typeof v === "string" && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(v); }
function positive(v) { return typeof v === "number" && Number.isFinite(v) && v > 0; }
function count(v) { return Number.isSafeInteger(v) && v >= 0 ? v : null; }
function array(v) { return Array.isArray(v) ? v : []; }

function buildEcosystemActivation({generatedAt, snapshotId, routeApi, infra, clear, chain, discovery}) {
  const now = time(generatedAt);
  if (!Number.isFinite(now)) throw new Error("INVALID_OBSERVATION_TIME");
  const inventoryFresh = typeof snapshotId === "string" && routeApi?.snapshotId === snapshotId && fresh(routeApi?.checkedAt, now);
  const infraFresh = fresh(infra?.checkedAt, now) && Array.isArray(infra?.routes);
  const clearFresh = clear?.status === "LIVE_OBSERVATION" && clear?.scoreNeutral === true && fresh(clear?.generatedAt, now);
  const chainFresh = chain?.status === "LIVE" && chain?.entities?.claimDistributor === DISTRIBUTOR && chain?.entities?.wpondMint === WPOND_MINT && fresh(chain?.generatedAt, now);
  const portal = discovery?.portalActivity;
  const feedFresh = discovery?.sourceSnapshotId === snapshotId && portal?.snapshotId === snapshotId &&
    fresh(discovery?.checkedAt, now) && fresh(portal?.asOf, now) && portal?.apiState === "OBSERVED";
  const inventory = inventoryFresh ? ["liveRoutes","dormantRoutes","liveApiRoutes","dormantApiRoutes"].flatMap(k=>array(routeApi[k])) : [];
  const documents = infraFresh ? infra.routes : [];
  const rows = DEFINITIONS.map(def=>{
    const matched = def.routes.flatMap(route => {
      const items = inventory.filter(r=>r?.route === route && r?.lastSnapshotId === snapshotId && fresh(r?.lastSeenAt, now));
      if (!route.startsWith("/api/")) {
        const doc = documents.find(r=>r?.route === route && r?.finalRoute === route && r?.complete === true && r?.documentStatus === 200);
        if (doc) return [{route, kind:"PUBLIC_PAGE", status:200, observedAt:infra.checkedAt, firstSeenAt:time(items[0]?.firstSeenAt)<=now ? items[0].firstSeenAt : null}];
      }
      return items.slice(0,1).map(r=>({route,kind:route.startsWith("/api/")?"API_REFERENCE":"ROUTE_REFERENCE",
        status:r.probed === true && Number.isInteger(r.lastStatus) ? r.lastStatus : null,
        observedAt:r.lastSeenAt, firstSeenAt:time(r.firstSeenAt)<=now ? r.firstSeenAt : null}));
    });
    let state = matched.some(r=>r.kind==="PUBLIC_PAGE") ? "PUBLIC_SURFACE_OBSERVED" : matched.length ? "DECLARED_SURFACE" : "NOT_OBSERVED";
    let detail = matched.length ? "Public page or route reference only; execution is not established." : "No feature-specific evidence in the available sweep.";
    let evidence = null;
    if (def.id === "miner" && infraFresh) {
      const miner = infra.minerVersionMonitor;
      const live = infra.miningCoverage?.observatory;
      const observedVersion = typeof miner?.observedVersion === "string" && /^xMiner v[0-9.]+$/i.test(miner.observedVersion) && fresh(miner.checkedAt,now) ? miner.observedVersion : null;
      const frames = fresh(live?.generatedAt,now) && count(live?.validProgress?.validFrames);
      if (observedVersion) detail = "Public version: " + observedVersion + ". A revision fingerprint is not proof of Miner v5.";
      if (positive(frames)) {
        state = "PUBLIC_RUNTIME_REPORTED";
        detail += " " + frames + " public progress frames in the sample; no settlement demonstrated.";
        evidence = {observedAt:live.generatedAt,kind:"PUBLIC_PROGRESS",count:frames};
      }
    }
    if (def.id === "swap-rewards" && feedFresh) {
      const rewards = array(portal.categories).find(x=>x?.kind==="rewards" && x.available===true);
      const n = count(rewards?.reportedCount);
      if (n !== null && portal.telemetryHealth?.state==="COMPLETE" && portal.partial===false) {
        detail = "Portal reports " + n + " reward events in its rolling window; these are not confirmed on-chain payouts.";
        evidence = {observedAt:portal.asOf,kind:"PORTAL_COUNTER",count:n};
        if (n > 0) state = "PUBLIC_RUNTIME_REPORTED";
      }
    }
    if (def.id === "clear" && clearFresh && clear.activity?.issuanceObserved===true) {
      const events = array(clear.activity.issuanceEvents).filter(x=>signature(x?.signature)&&eventTime(x.timestamp,now)&&positive(x.paperAmount)&&positive(x.ccpuAmount))
        .sort((a,b)=>time(b.timestamp)-time(a.timestamp));
      if (events.length) {
        state = "ON_CHAIN_ISSUANCE_OBSERVED";
        const e = events[0];
        detail = "PAPER/CCPU issuance observed by Clear Intelligence; not proof of redemption or reward distribution.";
        evidence = {kind:"ISSUANCE", observedAt:eventTime(e.timestamp,now), signature:e.signature};
      }
    }
    if (def.id === "distributor" && chainFresh) {
      const transfers = [...array(chain.recentExternalClaims), ...array(chain.recentRewardWalletTransfers)]
        .filter(x=>x?.from===DISTRIBUTOR && x.mint===WPOND_MINT && address(x.to) && x.to!==DISTRIBUTOR && signature(x.signature) && eventTime(x.timestamp,now) && positive(x.amount))
        .sort((a,b)=>b.timestamp-a.timestamp);
      if (transfers.length) {
        state = "UNATTRIBUTED_TRANSFER_OBSERVED";
        detail = "Distributor wPOND transfer observed; purpose and product attribution are unconfirmed.";
        evidence = {kind:"DISTRIBUTOR_TRANSFER", observedAt:eventTime(transfers[0].timestamp,now),signature:transfers[0].signature};
      } else {
        detail = chain.dataCoverage?.distributor?.coverageComplete === true
          ? "No recent matching positive transfer in the monitored 24-hour sample; not a statement about other wallets."
          : "Distributor coverage is incomplete; no negative conclusion is possible.";
      }
    }
    return {id:def.id,label:def.label,state,detail,surfaces:matched,evidence,next:def.next,distribution:"NOT_ESTABLISHED"};
  });
  const sources = {routeInventory:inventoryFresh,publicInfrastructure:infraFresh,clear:clearFresh,chain:chainFresh,portalFeed:feedFresh};
  const n = Object.values(sources).filter(Boolean).length;
  return {version:1,scoreNeutral:true,generatedAt,snapshotId,coverage:n===0?"UNAVAILABLE":n===Object.keys(sources).length?"OBSERVED":"PARTIAL",sources,rows};
}
module.exports = {buildEcosystemActivation};
