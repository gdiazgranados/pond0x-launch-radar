// Score-neutral projection of the existing cross-chain state. Expose only the
// allowlisted distributor data, not delivery reservations or unrelated routes.
const DISTRIBUTOR = "AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT"
const MINT = "3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq"
const REWARD = "1orFCnFfgwPzSgUaoK6Wr3MjgXZ7mtk8NGz9Hh4iWWL"
const COVERAGE = ["BASELINE", "UNAVAILABLE", "PARTIAL", "COVERED_CURRENT_ACCOUNTS"] as const
const KINDS = ["INBOUND", "REWARD_WALLET_OUT", "EXTERNAL_OUT", "INTERNAL"] as const
const FLAGS = ["INFLOW_OBSERVED", "OUTBOUND_OBSERVED", "MULTIPLE_EXTERNAL_OWNERS", "RESERVE_DECREASE_OBSERVED"] as const
const ISSUES = ["UNAVAILABLE_OR_INCOMPLETE", "NO_CURRENT_ACCOUNTS", "RESERVE_UNAVAILABLE", "ACCOUNT_SET_OR_PRIOR_RESERVE_UNKNOWN", "UNRESOLVED_INSTRUCTIONS", "OTHER_ACCOUNT_CHANGES", "TRANSFER_LIMIT", "BALANCE_NOT_RECONCILED"] as const
const AMOUNTS = ["inbound", "outbound", "rewardWallet", "external", "internal"] as const
const COUNTS = ["verified", "outbound", "external", "uniqueExternalOwners"] as const
const FRESH_MS = 90 * 60_000
const object = (x: unknown): Record<string, unknown> | null => x !== null && typeof x === "object" && !Array.isArray(x) ? x as Record<string, unknown> : null
const address = (x: unknown): x is string => typeof x === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x)
const signature = (x: unknown): x is string => typeof x === "string" && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(x)
const safeInt = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0
const raw = (x: unknown): x is string => typeof x === "string" && /^(0|[1-9][0-9]{0,23})$/.test(x)
const signed = (x: unknown): x is string => typeof x === "string" && /^(0|-?[1-9][0-9]{0,23})$/.test(x)
const date = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x
const member = <T extends string>(x: unknown, values: readonly T[]): x is T => typeof x === "string" && values.includes(x as T)
const select = <T extends string>(x: unknown, values: readonly T[]): T[] => Array.isArray(x) ? [...new Set(x.filter((v): v is T => member(v, values)))] : []
export type DistributorTransfer = {id:string; signature:string; index:string; slot:number; at:string|null; kind:typeof KINDS[number];amountRaw:string;sourceOwner:string;destinationOwner:string}
export type DistributorSweep = {checkedAt:string;startSlot:number|null;endSlot:number|null;coverage:typeof COVERAGE[number];issues:typeof ISSUES[number][];reserve:{slot:number;raw:string;accountCount:number}|null;deltaRaw:string|null;counts:Record<typeof COUNTS[number],number>|null;amounts:Record<typeof AMOUNTS[number],string>|null;unresolved:number|null;decodedReferences:number|null;flags:typeof FLAGS[number][]}
export type RewardsClaimsView = {status:"UNAVAILABLE"|"AWAITING_ENRICHED_SWEEP"|"STALE"|"OBSERVED";scoreNeutral:true;distributor:string;checkedAt:string|null;latest:DistributorSweep|null;history:DistributorSweep[];recentTransfers:DistributorTransfer[];unresolvedReferences:{signature:string;slot:number;observedAt:string}[];historicalReferences:{signature:string;slot:number;observedAt:string;kind:"in"|"out"|"internal"}[]}
function normalizeTransfer(x: unknown): DistributorTransfer | null {
 const r=object(x)
 if(!r||!signature(r.signature)||!safeInt(r.slot)||!member(r.kind,KINDS)||!raw(r.amountRaw)||r.amountRaw==="0"||BigInt(r.amountRaw)>BigInt("18446744073709551615")||!address(r.sourceOwner)||!address(r.destinationOwner)||typeof r.index!=="string"||!/^\d{1,3}(\.\d{1,3})?$/.test(r.index)||r.id!==`${r.signature}:${r.index}`)return null
 const a=r.sourceOwner===DISTRIBUTOR,b=r.destinationOwner===DISTRIBUTOR
 const expected=a&&b?"INTERNAL":a?r.destinationOwner===REWARD?"REWARD_WALLET_OUT":"EXTERNAL_OUT":b?"INBOUND":null
 if(r.kind!==expected)return null
 return {id:r.id,signature:r.signature,index:r.index,slot:r.slot,at:date(r.at)?r.at:null,kind:r.kind,amountRaw:r.amountRaw,sourceOwner:r.sourceOwner,destinationOwner:r.destinationOwner}
}
function normalizeSweep(x: unknown): DistributorSweep | null {
 const r=object(x)
 if(!r||!date(r.checkedAt)||!member(r.coverage,COVERAGE))return null
 const startSlot=safeInt(r.startSlot)?r.startSlot:null,endSlot=safeInt(r.endSlot)?r.endSlot:null
 if(startSlot!==null&&endSlot!==null&&startSlot>endSlot)return null
 const v=object(r.reserve)
 const reserve=v&&safeInt(v.slot)&&raw(v.raw)&&Array.isArray(v.accounts)&&v.accounts.length<=3&&v.accounts.every(address)&&new Set(v.accounts).size===v.accounts.length?{slot:v.slot,raw:v.raw,accountCount:v.accounts.length}:null
 const c=object(r.counts),a=object(r.amounts)
 let counts:DistributorSweep["counts"]=null,amounts:DistributorSweep["amounts"]=null
 if(c&&COUNTS.every(k=>safeInt(c[k])&&(c[k] as number)<=256)&&Number(c.uniqueExternalOwners)<=Number(c.external)&&Number(c.external)<=Number(c.outbound)&&Number(c.outbound)<=Number(c.verified))counts=Object.fromEntries(COUNTS.map(k=>[k,c[k]])) as NonNullable<DistributorSweep["counts"]>
 if(a&&AMOUNTS.every(k=>raw(a[k]))){const candidate=Object.fromEntries(AMOUNTS.map(k=>[k,a[k]])) as NonNullable<DistributorSweep["amounts"]>;if(BigInt(candidate.rewardWallet)+BigInt(candidate.external)===BigInt(candidate.outbound))amounts=candidate}
 const issues=select(r.issues,ISSUES),unresolved=safeInt(r.unresolved)?r.unresolved:null,decodedReferences=safeInt(r.decodedReferences)&&r.decodedReferences<=40?r.decodedReferences:null
 if(r.coverage==="COVERED_CURRENT_ACCOUNTS"&&(!counts||!amounts||!reserve||reserve.slot!==endSlot||startSlot===null||issues.length||unresolved!==0||r.nonTransfer!==0||decodedReferences===null))return null
 if((r.coverage==="PARTIAL"||r.coverage==="COVERED_CURRENT_ACCOUNTS")&&(!counts||!amounts||startSlot===null||endSlot===null))return null
 if(r.coverage==="BASELINE"||r.coverage==="UNAVAILABLE"){counts=null;amounts=null}
 const deltaRaw=counts&&signed(r.deltaRaw)?r.deltaRaw:null
 // Derived from evidence, not arbitrary producer strings or message contents.
 const flags:DistributorSweep["flags"]=[]
 if(amounts&&counts){if(BigInt(amounts.inbound)>BigInt(0))flags.push("INFLOW_OBSERVED");if(counts.outbound>0&&BigInt(amounts.outbound)>BigInt(0))flags.push("OUTBOUND_OBSERVED");if(counts.uniqueExternalOwners>=2)flags.push("MULTIPLE_EXTERNAL_OWNERS");if(deltaRaw&&BigInt(deltaRaw)<BigInt(0))flags.push("RESERVE_DECREASE_OBSERVED")}
 return {checkedAt:r.checkedAt,startSlot,endSlot,coverage:r.coverage,issues,reserve,deltaRaw,counts,amounts,unresolved,decodedReferences,flags}
}
export function projectRewardsClaims(input: unknown, now: number): RewardsClaimsView {
 const state=object(input),legacy:RewardsClaimsView["historicalReferences"]=[]
 const base:RewardsClaimsView={status:"UNAVAILABLE",scoreNeutral:true,distributor:DISTRIBUTOR,checkedAt:null,latest:null,history:[],recentTransfers:[],unresolvedReferences:[],historicalReferences:legacy}
 if(!state||state.version!==1||!date(state.checkedAt))return base
 base.checkedAt=state.checkedAt
 const seen=new Set<string>()
 if(Array.isArray(state.deliveries))for(const value of state.deliveries.slice(-30).reverse()){
  const d=object(value);if(!d||!date(d.createdAt)||!Array.isArray(d.events))continue
  for(const item of d.events.slice(0,60)){const e=object(item);if(!e||e.route!=="distributor"||!signature(e.signature)||!safeInt(e.position)||!member(e.kind,["in","out","internal"] as const))continue
   const key=`${e.signature}:${e.kind}`;if(seen.has(key)||e.id!==`distributor:${key}`)continue;seen.add(key);if(legacy.length<12)legacy.push({signature:e.signature,slot:e.position,kind:e.kind,observedAt:d.createdAt})
  }
 }
 const data=object(state.rewardsClaims)
 if(!data||data.version!==1||data.scoreNeutral!==true||data.scope!=="CURRENT_DISTRIBUTOR_SPL_ACCOUNTS"||data.distributor!==DISTRIBUTOR||data.mint!==MINT||data.decimals!==3){base.status="AWAITING_ENRICHED_SWEEP";return base}
 const latest=normalizeSweep(data.latest)
 if(!latest||latest.checkedAt!==state.checkedAt)return base
 base.latest=latest
 base.status=rewardFreshness(latest.checkedAt,now)?"OBSERVED":"STALE"
 base.history=Array.isArray(data.history)?data.history.slice(-48).map(normalizeSweep).filter((s):s is DistributorSweep=>s!==null&&Date.parse(s.checkedAt)<=Date.parse(latest.checkedAt)):[]
 if(Array.isArray(data.recentTransfers)){const ids=new Set<string>();base.recentTransfers=data.recentTransfers.slice(0,24).map(normalizeTransfer).filter((t):t is DistributorTransfer=>{if(!t||ids.has(t.id))return false;ids.add(t.id);return true})}
 if(Array.isArray(data.unresolvedReferences)){const ids=new Set<string>();for(const item of data.unresolvedReferences.slice(0,24)){const r=object(item);if(!r||!signature(r.signature)||!safeInt(r.slot)||!date(r.observedAt)||ids.has(r.signature))continue;ids.add(r.signature);base.unresolvedReferences.push({signature:r.signature,slot:r.slot,observedAt:r.observedAt})}}
 return base
}
export function rewardFreshness(checkedAt:string|null,now:number):boolean {return Boolean(checkedAt&&date(checkedAt)&&Number.isFinite(now)&&now-Date.parse(checkedAt)<=FRESH_MS&&Date.parse(checkedAt)<=now+120_000)}
export function formatWPOND(value:string|null|undefined):string {
 if(!signed(value)&&!raw(value))return "—"
 const n=BigInt(value),abs=n<BigInt(0)?-n:n,whole=(abs/BigInt(1000)).toLocaleString("en-US"),fraction=(abs%BigInt(1000)).toString().padStart(3,"0").replace(/0+$/,"")
 return `${n<BigInt(0)?"−":""}${whole}${fraction?"."+fraction:""}`
}

// Historical coverage is not a continuous ledger. Show intervals individually;
// never sum overlapping windows or treat missing/partial observations as zero.
export function rewardCoverageHistory(view: RewardsClaimsView | null, limit = 6): DistributorSweep[] {
 if(!view?.latest)return []
 const latest=view.latest, byTime=new Map<string,DistributorSweep>(), conflicting=new Set<string>()
 for(const row of [...view.history,latest]){
  if(Date.parse(row.checkedAt)>Date.parse(latest.checkedAt))continue
  const prior=byTime.get(row.checkedAt)
  if(prior&&JSON.stringify(prior)!==JSON.stringify(row))conflicting.add(row.checkedAt)
  else byTime.set(row.checkedAt,row)
 }
 return [...byTime.values()].filter(row=>!conflicting.has(row.checkedAt)).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt)).slice(0,Math.min(48,Math.max(0,limit)))
}
