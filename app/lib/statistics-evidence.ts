// Pure, read-only UI interpretation. No fetches, storage or score hooks.
const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
export function officialPassportUrl(value: string): string | null {
  if (value.length < 32 || value.length > 44) return null
  let n = BigInt(0)
  for (const letter of value) {
    const digit = BASE58.indexOf(letter)
    if (digit < 0) return null
    n = n * BigInt(58) + BigInt(digit)
  }
  let bytes = 0
  while (n > BigInt(0)) { n >>= BigInt(8); bytes++ }
  let leadingZeroes = 0
  while (value[leadingZeroes] === "1") leadingZeroes++
  if (bytes + leadingZeroes !== 32) return null
  return "https://www.pond0x.com/account/" + encodeURIComponent(value)
}

const ROUTE = "/solana/leaderboard"
const DEPENDENCY = "https://www.pond0x.com/api/solana/rewardpool"
type DependencySample = {
  checkedAt: string
  routes: { route: string; complete: boolean; documentStatus: number | null; apiEndpoints: string[] }[]
}
export function freshObservation(value: string | undefined, now: number): boolean {
  const at = value ? Date.parse(value) : NaN
  return Number.isFinite(at) && Number.isFinite(now) && now - at >= -120000 && now - at <= 90 * 60000
}
export function rewardPoolDependency(report: DependencySample | null | undefined, now: number, staleRead: boolean) {
  const route = Array.isArray(report?.routes) ? report.routes.find(row => row.route === ROUTE) : undefined
  const complete = Boolean(route?.complete && route.documentStatus === 200 && Array.isArray(route.apiEndpoints))
  const fresh = !staleRead && freshObservation(report?.checkedAt, now)
  const observed = complete && route?.apiEndpoints.includes(DEPENDENCY)
  const status: "UNAVAILABLE_OR_STALE" | "INCOMPLETE" | "OBSERVED" | "NOT_OBSERVED" = !fresh ? "UNAVAILABLE_OR_STALE" : !complete ? "INCOMPLETE" : observed ? "OBSERVED" : "NOT_OBSERVED"
  return { status, complete, checkedAt: report?.checkedAt ?? null, route: ROUTE, dependency: DEPENDENCY }
}
