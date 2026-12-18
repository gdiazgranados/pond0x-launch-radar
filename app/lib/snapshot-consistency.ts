type Dated = { generatedAt?: unknown }

function timestamp(item: Dated | null | undefined): number {
  if (typeof item?.generatedAt !== "string") return 0
  const value = Date.parse(item.generatedAt)
  return Number.isFinite(value) ? value : 0
}

// The producer records full snapshots in history. Prefer the freshest valid
// snapshot but label independently published/cached files that disagree.
export function selectCurrentSnapshot<T extends Dated>(latest: T | null, history: T[]) {
  const newest = history.reduce<T | null>((best, item) => timestamp(item) > timestamp(best) ? item : best, null)
  const latestTime = timestamp(latest)
  const newestTime = timestamp(newest)
  const current = newestTime > latestTime ? newest : latestTime > 0 ? latest : null
  return {
    current,
    consistency: {
      status: !current ? "UNAVAILABLE" : latestTime === newestTime ? "CONSISTENT" : newestTime > latestTime ? "HISTORY_FALLBACK" : "HISTORY_LAG",
      latestAt: latestTime ? new Date(latestTime).toISOString() : null,
      historyAt: newestTime ? new Date(newestTime).toISOString() : null,
    },
  }
}
