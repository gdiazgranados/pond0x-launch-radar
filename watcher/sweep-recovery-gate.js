// No provider calls; reads the already-published heartbeat.
const fs = require("node:fs")
const MIN_SWEEP_GAP_MS = 50 * 60_000
function decideAutomaticSweep(heartbeat, now) {
  if (!Number.isFinite(now)) throw new Error("Invalid clock")
  const timestamp = heartbeat?.lastSuccessAt
  const ms = typeof timestamp === "string" ? Date.parse(timestamp) : NaN
  const valid = heartbeat?.status === "success" && Number.isFinite(ms) &&
    new Date(ms).toISOString() === timestamp && ms <= now
  if (!valid) return { run: true, reason: "NO_VALID_PUBLISHED_SUCCESS" }
  return now - ms < MIN_SWEEP_GAP_MS
    ? { run: false, reason: "RECENT_PUBLISHED_SUCCESS" }
    : { run: true, reason: "SWEEP_DUE" }
}

if (require.main === module) {
  const heartbeat = JSON.parse(fs.readFileSync(process.argv[2], "utf8"))
  const decision = decideAutomaticSweep(heartbeat, Date.now())
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `run=${decision.run}\n`)
  console.log(`Radar sweep gate: ${decision.reason}`)
}
module.exports = { decideAutomaticSweep, MIN_SWEEP_GAP_MS }
