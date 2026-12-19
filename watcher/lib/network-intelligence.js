"use strict";

// Independent evidence layers. None is a measurement of all active miners.
// Reuse only bounded aggregates. Never retain signatures, keys, wallet rows or raw frames.
const {freshProgress}=require("./public-mining-progress");
const MAX_SKEW_MS = 120_000;
const MAX_GAP_MS = 3 * 60 * 60 * 1000;
const MAX_HISTORY = 48;
const int = n => Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000_000;
const amount = n => typeof n === "number" && Number.isFinite(n) && n >= 0;
const time = v => typeof v === "string" ? Date.parse(v) : NaN;
const iso = n => new Date(n).toISOString();
function validRange(p) { return !!p && int(p.reportedPeersMin) && int(p.reportedPeersMax) && p.reportedPeersMin <= p.reportedPeersMax && Number.isFinite(time(p.at)); }

// Compare intervals, not midpoints: overlapping six-second sample ranges are
// ambiguous, so no direction is asserted unless they are disjoint.
function compareRanges(previous, current) {
  if (!validRange(previous) || !validRange(current)) return null;
  const elapsedMs = time(current.at) - time(previous.at);
  if (elapsedMs <= 0 || elapsedMs > MAX_GAP_MS) return null;
  const lowerDelta = current.reportedPeersMin - previous.reportedPeersMax;
  const upperDelta = current.reportedPeersMax - previous.reportedPeersMin;
  const direction = lowerDelta > 0 ? "UP" : upperDelta < 0 ? "DOWN" :
    lowerDelta === 0 && upperDelta === 0 ? "UNCHANGED" : "OVERLAP";
  return { fromAt: previous.at, toAt: current.at, elapsedMs, lowerDelta, upperDelta, direction };
}

function peerPattern(history, current) {
  const sorted = history.filter(validRange).slice().sort((a,b)=>time(a.at)-time(b.at));
  const pairs = [];
  for (let i=1;i<sorted.length;i++) {
    const result = compareRanges(sorted[i-1],sorted[i]);
    if(result)pairs.push(result);
  }
  const counts = {up:0,down:0,unchanged:0,overlap:0};
  for(const p of pairs)counts[p.direction.toLowerCase()]++;
  const lastComparison = current && sorted.length && sorted.at(-1).at === current.at ?
    pairs.findLast(p=>p.toAt===current.at) || null : null;
  const pattern = pairs.length < 3 ? "INSUFFICIENT_COMPARISONS" :
    counts.up && counts.down ? "BIDIRECTIONAL" : counts.up ? "UPWARD_ONLY_OBSERVED" :
    counts.down ? "DOWNWARD_ONLY_OBSERVED" : "FLAT_OR_OVERLAPPING";
  return {pattern,comparisons:pairs.length,...counts,lastComparison,
    interpretation:"Direction describes reported counter ranges only; does not establish cumulative semantics, sessions, or miner count."};
}

function distributionEvidence(chain, checkedAt) {
  const at = time(chain?.generatedAt), now=time(checkedAt);
  const fresh = Number.isFinite(at) && Number.isFinite(now) && Math.abs(now-at)<=MAX_SKEW_MS;
  const coverage = chain?.chainObservability?.status==="HEALTHY" &&
    chain?.chainObservability?.distributorCoverageComplete===true &&
    chain?.dataCoverage?.distributor?.coverageComplete===true &&
    Number(chain?.dataCoverage?.distributor?.horizonMinutes)>=60;
  const five=chain?.windows?.["5m"],hour=chain?.windows?.["1h"];
  const valid=(w,minutes)=>w?.minutes===minutes && int(w.rewardTransfers) && amount(w.wpondDistributed);
  if (!fresh || !coverage || !valid(five,5) || !valid(hour,60)) {
    return {state:!fresh?"STALE_OR_MISSING":!coverage?"COVERAGE_UNVERIFIED":"INVALID_AGGREGATES",checkedAt:Number.isFinite(at)?iso(at):null,transfers5m:null,transfers1h:null,wpond5m:null,wpond1h:null};
  }
  // A 5-minute subset cannot exceed a covered one-hour total, barring tiny
  // floating-point representation differences in token amount.
  if (five.rewardTransfers>hour.rewardTransfers || five.wpondDistributed>hour.wpondDistributed+Math.max(1e-9,hour.wpondDistributed*1e-12))
    return {state:"INVALID_AGGREGATES",checkedAt:iso(at),transfers5m:null,transfers1h:null,wpond5m:null,wpond1h:null};
  return {state:five.rewardTransfers>0?"TRACKED_TRANSFERS_5M":hour.rewardTransfers>0?"TRACKED_TRANSFERS_1H":"TRACKED_DISTRIBUTOR_QUIET_1H",checkedAt:iso(at),
    transfers5m:five.rewardTransfers,transfers1h:hour.rewardTransfers,wpond5m:five.wpondDistributed,wpond1h:hour.wpondDistributed};
}

function sanitizeMatched(p, now) {
  if(!validRange(p) || !Number.isFinite(time(p.chainAt)) || !int(p.recognizedMinerSignals) ||
    !int(p.transfers5m) || !int(p.transfers1h) || p.transfers5m>p.transfers1h ||
    !amount(p.wpond5m) || !amount(p.wpond1h) ||
    p.wpond5m>p.wpond1h+Math.max(1e-9,p.wpond1h*1e-12) ||
    Math.abs(time(p.at)-time(p.chainAt))>MAX_SKEW_MS ||
    time(p.at)>now+MAX_SKEW_MS || time(p.at)<now-7*86400000) return null;
  return {at:iso(time(p.at)),chainAt:iso(time(p.chainAt)),reportedPeersMin:p.reportedPeersMin,reportedPeersMax:p.reportedPeersMax,
    recognizedMinerSignals:p.recognizedMinerSignals,transfers5m:p.transfers5m,transfers1h:p.transfers1h,wpond5m:p.wpond5m,wpond1h:p.wpond1h,
    skewSeconds:Math.round(Math.abs(time(p.at)-time(p.chainAt))/1000)};
}

function buildNetworkIntelligence({observatory,peers,chain,previous,checkedAt}) {
  const now=time(checkedAt);
  const obsAt=time(observatory?.generatedAt);
  const obsFresh=Number.isFinite(obsAt)&&Number.isFinite(now)&&Math.abs(now-obsAt)<=MAX_SKEW_MS;
  const confirmed = obsFresh && observatory?.subscriptionConfirmed===true && ["LIVE","IDLE","CACHED"].includes(observatory.status);
  const signals = confirmed && int(observatory?.observedMinerSignals) && (observatory.observedMinerSignals===0 || observatory.status==="LIVE") ? observatory.observedMinerSignals : null;
  const transport = confirmed ? "SUBSCRIPTION_CONFIRMED" : "SUBSCRIPTION_UNVERIFIED";
  const publicProgress=freshProgress(observatory,checkedAt);
  const mining = publicProgress?.validFrames?"PUBLIC_PROGRESS_OBSERVED":signals===null?"MINING_UNVERIFIED":signals>0?"RECOGNIZED_MINER_SIGNALS":"NO_RECOGNIZED_MINER_SIGNALS";
  const distribution = distributionEvidence(chain,checkedAt);
  const p=peers?.current;
  const current = confirmed&&signals!==null&&validRange(p)&&distribution.transfers5m!==null ?
    sanitizeMatched({...p,chainAt:distribution.checkedAt,recognizedMinerSignals:signals,
      transfers5m:distribution.transfers5m,transfers1h:distribution.transfers1h,wpond5m:distribution.wpond5m,wpond1h:distribution.wpond1h},now):null;
  const prior = new Map();
  for(const item of Array.isArray(previous?.networkIntelligence?.alignedHistory)?previous.networkIntelligence.alignedHistory:[]){
    const row=sanitizeMatched(item,now);if(row)prior.set(row.at,row);
  }
  if(current)prior.set(current.at,current);
  const alignedHistory=[...prior.values()].sort((a,b)=>a.at.localeCompare(b.at)).slice(-MAX_HISTORY);
  const relationship = !current?"SOURCES_NOT_ALIGNED":
    publicProgress?.validFrames && current.transfers5m>0?"PUBLIC_PROGRESS_AND_TRACKED_DISTRIBUTOR_TRANSFERS":
    publicProgress?.validFrames?"PUBLIC_PROGRESS_NO_RECENT_TRACKED_TRANSFERS":
    current.recognizedMinerSignals===0 && current.transfers5m>0?"DISTRIBUTOR_TRANSFERS_WITHOUT_RECOGNIZED_MINER_SIGNALS":
    current.recognizedMinerSignals>0 && current.transfers5m>0?"COINCIDENT_SIGNALS_AND_TRANSFERS":
    current.recognizedMinerSignals>0?"RECOGNIZED_SIGNALS_NO_RECENT_TRACKED_TRANSFERS":"NO_RECOGNIZED_SIGNALS_OR_RECENT_TRACKED_TRANSFERS";
  return {version:1,checkedAt,transport,mining,recognizedMinerSignals:signals,publicProgress,counter:peerPattern(peers?.history||[],p),distribution,
    alignment:{state:relationship,skewSeconds:current?.skewSeconds??null,windowSeconds:MAX_SKEW_MS/1000,alignedSamples:alignedHistory.length,
      interpretation:"Temporal comparison of independent observations only; neither proves mining volume, identity, causation, or protocol migration."},
    alignedHistory};
}
module.exports={compareRanges,peerPattern,distributionEvidence,buildNetworkIntelligence};
