const test = require("node:test")
const assert = require("node:assert/strict")
const { decideAutomaticSweep: decide } = require("../sweep-recovery-gate.js")
const now = Date.parse("2026-12-29T13:00:00.000Z")
const heartbeat = (mins, status="success") => ({ status, lastSuccessAt: new Date(now-mins*60_000).toISOString() })
test("automatic overlap skips a recent successful sweep", () => {
  for (const age of [0, 5, 25, 49.99]) assert.deepEqual(decide(heartbeat(age),now),{run:false,reason:"RECENT_PUBLISHED_SUCCESS"})
})
test("automatic recovery runs when next sweep is due", () => {
  for (const age of [50,60,90,500]) assert.deepEqual(decide(heartbeat(age),now),{run:true,reason:"SWEEP_DUE"})
})
test("malformed, future and unsuccessful heartbeats cannot suppress recovery", () => {
  for (const hb of [null,{},heartbeat(-1),heartbeat(1,"running"),heartbeat(1,"failed"),{status:"success",lastSuccessAt:"2026-02-30T00:00:00.000Z"}]) assert.deepEqual(decide(hb,now),{run:true,reason:"NO_VALID_PUBLISHED_SUCCESS"})
})
test("invalid clock fails loudly",()=>assert.throws(()=>decide(heartbeat(1),NaN),/Invalid clock/))
