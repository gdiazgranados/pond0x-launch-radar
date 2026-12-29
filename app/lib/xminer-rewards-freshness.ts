// Presentation-only freshness. No fallback to stale counts or zero.
type Observation={version?:unknown;scoreImpact?:unknown;observedAt?:unknown}
const timestamp=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v?Date.parse(v):NaN
export function isFreshRewardsObservation(data:Observation|null|undefined,checkedAt:unknown,now:number|null):boolean{
 const sample=timestamp(data?.observedAt),sweep=timestamp(checkedAt)
 return Boolean(data?.version===1&&data.scoreImpact===0&&now!==null&&Number.isFinite(now)&&Number.isFinite(sample)&&Number.isFinite(sweep)&&Math.abs(sweep-sample)<=120000&&now-sample<=90*60000&&sample-now<=120000&&now-sweep<=90*60000&&sweep-now<=120000)
}
