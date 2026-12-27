import { notFound } from "next/navigation"
import { RewardsIntelligencePanel, type RewardsIntelligence } from "../components/radar/RewardsIntelligencePanel"

import { WpondDistributionGraph, type WpondGraph } from "../components/radar/WpondDistributionGraph"
import graphEvidence from "../../watcher/fixtures/wpond-distribution-20261227.json"
import { buildWpondGraph } from "../../watcher/lib/experimental-wpond-graph"
import clearEvidence from "../../watcher/fixtures/clear-reactivation-20261227.json"
import fixture from "../../watcher/fixtures/revision-intelligence-20261227.json"
import { buildExperimentalIntelligence } from "../../watcher/lib/experimental-revision-intelligence"

export const dynamic = "force-dynamic"
type Replay = {
 rewardPool:{current:{status:string;checkedAt:string|null};events:{eventId:string;transition:string}[];claims:string}
 revisions:{eventId:string;from:string;to:string;retired:number;newlyObserved:number;coverage:string;bundleRoles:Record<string,{retired:number;newlyObserved:number}>|null;semantic:{classification:string}|null}[]
 correlations:{poolEventId:string;revisionEventId:string;relationship:string;causation:string}[]
}
const replay = buildExperimentalIntelligence as unknown as (source: unknown) => Replay

const synthetic:RewardsIntelligence={
 version:1,observedAt:"2026-12-26T00:00:00Z",sampleWindowMs:6000,scoreImpact:0,
 mining:{state:"OBSERVED",frames:8,examined:8,malformed:0,overflow:0,identifiedFrames:7,noIdFrames:1,sidGroups:3,sigOnlyGroups:1,groups:4,runningGroups:3,claimingGroups:1,bothGroups:1,valueGroups:4,conflictingGroups:0,boostBuckets:[0,1,1,1,1],rewardBuckets:[1,1,1,1,0],slashFieldGroups:1,positiveSlashGroups:0,explicitDriftGroups:0,explicitSlashGroups:0},
 queue:{state:"OBSERVED",poolEvents:2,malformedPoolEvents:0,emptyPoolEvents:1,overflowEvents:0,latest:{poolSize:3,examinedRows:3,overflowRows:0,reportedClaimed:1,reportedFinalizing:1,reportedCanceled:0,reportedOtherStatus:1,unrecognized:0,txFieldRows:1}}
}
export default function RewardsPreview(){
 if(process.env.VERCEL_ENV!=="preview")notFound()
 const historical = process.env.POND0X_OFFLINE_PREVIEW !== "0" ? replay(fixture) : null
 return <main className="mx-auto max-w-5xl p-6 text-white">
   <h1 className="text-2xl font-semibold">REWARDS · UI contract preview</h1>
   <p className="mt-2 text-amber-300">SYNTHETIC TEST FIXTURE ONLY — not current Pond0x measurements. Not included in the monitoring report.</p>
   <RewardsIntelligencePanel data={synthetic}/>
   <h2 className="mt-8 font-semibold">Unavailable sample behavior</h2><RewardsIntelligencePanel data={null}/>
   {historical && <section aria-label="Historical intelligence replay" className="mt-10 space-y-4 rounded-xl border border-slate-600 p-4">
     <h2 className="text-xl font-semibold">Historical Intelligence · 27 December 2026</h2>
     <p className="text-sm text-amber-200">OFFLINE HISTORICAL FIXTURE — not live activity. No Launch Score impact.</p>
     <p className="break-all text-xs text-slate-400">Source revision: {fixture.sourceCommit}</p>
     <h3 className="font-semibold">Reward Pool Intelligence</h3>
     <p>Dependency: {historical.rewardPool.current.status} in archived sample · {historical.rewardPool.events.length} transition(s)</p>
     <p>Claims: {historical.rewardPool.claims}</p>
     <h3 className="font-semibold">Revision Tracking &amp; Semantic Bundle Diff</h3>
     {historical.revisions.map(item => <article key={item.eventId} className="rounded-lg border border-slate-700 p-3 text-sm">
       <p className="[overflow-wrap:anywhere]">Evidence: {item.eventId} · {item.coverage}</p>
       <p className="break-all text-xs">Before: {item.from}</p>
       <p className="break-all text-xs">After: {item.to}</p>
       <p>Retired: {item.retired} · Newly observed: {item.newlyObserved}</p>
       {item.bundleRoles && Object.entries(item.bundleRoles).map(([name, counts])=><p key={name}>{name}: {counts.retired} retired / {counts.newlyObserved} observed</p>)}
       <p className="[overflow-wrap:anywhere]">Static indicators: {item.semantic?.classification ?? "UNKNOWN"}</p>
     </article>)}
     <h3 className="font-semibold">Event Correlation</h3>
     <p>{historical.correlations.length} temporal relationships; causation not established.</p>
     <p className="text-xs text-slate-400">Archived fixed markers are not a complete semantic diff. No runtime, backend, payment or launch confirmation.</p>
   </section>}
   {historical && <section aria-label="Historical pondSOL activity" className="mt-10 space-y-3 rounded-xl border border-slate-600 p-4">
     <h2 className="text-xl font-semibold">pondSOL / ClearSCAN · Reactivation evidence</h2>
     <p className="text-sm text-amber-200">HISTORICAL EVIDENCE ONLY · not a live feed · no Launch Score impact.</p>
     <p>Withdrawal creation is not withdrawal settlement. Queue status was pending in the source snapshot, not a current promise.</p>
     {clearEvidence.withdrawals.map(item => <article key={item.signature} className="rounded-lg border border-slate-700 p-3 text-sm">
       <p>Queue #{item.queue} · {item.amount} pondSOL · {item.at} UTC</p>
       <p>Creation transaction: finalized · queue snapshot: pending · payout: not verified</p>
       <a className="underline break-all" href={"https://solscan.io/tx/"+item.signature} target="_blank" rel="noreferrer">Solana transaction</a>
     </article>)}
     <p>27 December · Refresh BVL reported in community screenshot ({clearEvidence.bvl.displayedTime}, source timezone unknown; {clearEvidence.bvl.signaturePrefix}…{clearEvidence.bvl.signatureSuffix}). Full signature not verified.</p>
     <p>ClearSCAN queue: <a className="underline" href={clearEvidence.queueSource} target="_blank" rel="noreferrer">source</a>. Pondwater: <a className="underline" href={clearEvidence.pondwaterSource} target="_blank" rel="noreferrer">public route</a> observed; new operations unverified.</p>
   </section>}
   {historical && <WpondDistributionGraph data={(buildWpondGraph as unknown as (source:unknown)=>WpondGraph|null)(graphEvidence)}/>}
 </main>
}
