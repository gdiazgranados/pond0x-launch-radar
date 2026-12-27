import { notFound } from "next/navigation"
import { RewardsIntelligencePanel, type RewardsIntelligence } from "../components/radar/RewardsIntelligencePanel"

const synthetic:RewardsIntelligence={
 version:1,observedAt:"2026-12-26T00:00:00Z",sampleWindowMs:6000,scoreImpact:0,
 mining:{state:"OBSERVED",frames:8,examined:8,malformed:0,overflow:0,identifiedFrames:7,noIdFrames:1,sidGroups:3,sigOnlyGroups:1,groups:4,runningGroups:3,claimingGroups:1,bothGroups:1,valueGroups:4,conflictingGroups:0,boostBuckets:[0,1,1,1,1],rewardBuckets:[1,1,1,1,0],slashFieldGroups:1,positiveSlashGroups:0,explicitDriftGroups:0,explicitSlashGroups:0},
 queue:{state:"OBSERVED",poolEvents:2,malformedPoolEvents:0,emptyPoolEvents:1,overflowEvents:0,latest:{poolSize:3,examinedRows:3,overflowRows:0,reportedClaimed:1,reportedFinalizing:1,reportedCanceled:0,reportedOtherStatus:1,unrecognized:0,txFieldRows:1}}
}
export default function RewardsPreview(){
 if(process.env.VERCEL_ENV!=="preview")notFound()
 return <main className="mx-auto max-w-5xl p-6 text-white">
   <h1 className="text-2xl font-semibold">REWARDS · UI contract preview</h1>
   <p className="mt-2 text-amber-300">SYNTHETIC TEST FIXTURE ONLY — not current Pond0x measurements. Not included in the monitoring report.</p>
   <RewardsIntelligencePanel data={synthetic}/>
   <h2 className="mt-8 font-semibold">Unavailable sample behavior</h2><RewardsIntelligencePanel data={null}/>
 </main>
}
