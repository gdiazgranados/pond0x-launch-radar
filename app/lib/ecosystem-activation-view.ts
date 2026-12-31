type Stage = "NOT_OBSERVED" | "DECLARED_SURFACE" | "PUBLIC_SURFACE_OBSERVED" | "PUBLIC_RUNTIME_REPORTED" | "ON_CHAIN_ISSUANCE_OBSERVED" | "UNATTRIBUTED_TRANSFER_OBSERVED"
type Evidence = {kind:string; observedAt:string; signature?:string; count?:number}
type Surface = {route:string; kind:string; status:number|null; observedAt:string; firstSeenAt:string|null}
export type EcosystemRow = {id:string;label:string;state:Stage;detail:string;next:string;surfaces:Surface[];evidence:Evidence|null}
const stages = new Set<Stage>(["NOT_OBSERVED","DECLARED_SURFACE","PUBLIC_SURFACE_OBSERVED","PUBLIC_RUNTIME_REPORTED","ON_CHAIN_ISSUANCE_OBSERVED","UNATTRIBUTED_TRANSFER_OBSERVED"])
const record = (v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null
const string = (v:unknown, limit=360):v is string=>typeof v==="string"&&v.length>0&&v.length<=limit
const timestamp = (v:unknown):v is string=>string(v,40)&&Number.isFinite(Date.parse(v))
const signature = (v:unknown):v is string=>typeof v==="string"&&/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(v)
const path = (v:unknown):v is string=>string(v,150)&&/^\/[a-z0-9/._-]+$/i.test(v)
function cleanEvidence(value:unknown, checkedAt:number):Evidence|null {
  const e=record(value)
  if (!e||!string(e.kind,32)||!timestamp(e.observedAt)||Date.parse(e.observedAt)>checkedAt) return null
  if (e.kind==="ISSUANCE"||e.kind==="DISTRIBUTOR_TRANSFER") {
    if (!signature(e.signature)) return null
    return {kind:e.kind,observedAt:e.observedAt,signature:e.signature}
  }
  if ((e.kind==="PORTAL_COUNTER"||e.kind==="PUBLIC_PROGRESS")&&typeof e.count==="number"&&Number.isSafeInteger(e.count)&&e.count>=0) return {kind:e.kind,observedAt:e.observedAt,count:e.count}
  return null
}
export function ecosystemActivationView(raw:unknown,now:number|null):{state:string;checkedAt:string|null;rows:EcosystemRow[]} {
  const result=record(raw)
  if (!result) return {state:"AWAITING OBSERVATION",checkedAt:null,rows:[]}
  const checkedAt=timestamp(result.generatedAt)?result.generatedAt:null
  const invalid={state:"STALE / UNAVAILABLE",checkedAt,rows:[]}
  if (result.version!==1||result.scoreNeutral!==true||!checkedAt||now===null||!Number.isFinite(now)||!Array.isArray(result.rows)) return invalid
  const checkedMs=Date.parse(checkedAt), age=now-checkedMs
  if (age>90*60_000||age< -2*60_000||!["OBSERVED","PARTIAL"].includes(String(result.coverage))) return invalid
  const rows:EcosystemRow[]=[]
  const seen=new Set<string>()
  for (const item of result.rows.slice(0,16)) {
    const row=record(item)
    if (!row||!string(row.id,40)||seen.has(row.id)||!string(row.label,80)||!stages.has(row.state as Stage)||!string(row.detail)||!string(row.next)||row.distribution!=="NOT_ESTABLISHED") continue
    const state=row.state as Stage
    const evidence=cleanEvidence(row.evidence,checkedMs)
    if (state==="ON_CHAIN_ISSUANCE_OBSERVED"&&!(row.id==="clear"&&evidence?.kind==="ISSUANCE")) continue
    if (state==="UNATTRIBUTED_TRANSFER_OBSERVED"&&!(row.id==="distributor"&&evidence?.kind==="DISTRIBUTOR_TRANSFER")) continue
    if (state==="PUBLIC_RUNTIME_REPORTED"&&!(evidence&&(evidence.kind==="PUBLIC_PROGRESS"||evidence.kind==="PORTAL_COUNTER")&&(evidence.count??0)>0)) continue
    const surfaces:Surface[]=[]
    for (const rawSurface of Array.isArray(row.surfaces)?row.surfaces.slice(0,5):[]) {
      const s=record(rawSurface)
      if (!s||!path(s.route)||!string(s.kind,32)||!["PUBLIC_PAGE","ROUTE_REFERENCE","API_REFERENCE"].includes(s.kind)||!timestamp(s.observedAt)||Date.parse(s.observedAt)>checkedMs+120_000) continue
      const status=typeof s.status==="number"&&Number.isInteger(s.status)&&s.status>=100&&s.status<=599?s.status:null
      surfaces.push({route:s.route,kind:s.kind,status,observedAt:s.observedAt,firstSeenAt:timestamp(s.firstSeenAt)&&Date.parse(s.firstSeenAt)<=checkedMs?s.firstSeenAt:null})
    }
    if (state==="PUBLIC_SURFACE_OBSERVED"&&!surfaces.some(s=>s.kind==="PUBLIC_PAGE"&&s.status===200)) continue
    if (state==="DECLARED_SURFACE"&&!surfaces.length) continue
    seen.add(row.id)
    rows.push({id:row.id,label:row.label,state,detail:row.detail,next:row.next,surfaces,evidence})
  }
  return rows.length?{state:result.coverage==="PARTIAL"?"PARTIAL OBSERVATION":"OBSERVATION ONLY",checkedAt,rows}:invalid
}
