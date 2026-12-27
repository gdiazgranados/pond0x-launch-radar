const test = require("node:test")
const assert = require("node:assert/strict")
const { formatDate, radarDateParts, shortTime, snapshotIdDate } = require("../../app/lib/date.ts")

test("snapshot displays the complete screenshot clock in Mexico City", () => {
  const timestamp = snapshotIdDate("2026-12-25_053622")
  assert.equal(timestamp, "2026-12-25T05:36:22Z")
  assert.equal(formatDate(timestamp), "24/12/2026 · 23:36:22 CDMX")
})

test("single-digit hours, minutes and seconds remain padded", () => {
  assert.equal(formatDate("2026-12-25T07:03:09Z"), "25/12/2026 · 01:03:09 CDMX")
  assert.equal(shortTime("2026-12-25T06:00:05Z"), "00:00:05")
})

test("full snapshot ID retains the exact canonical UTC timestamp", () => {
  const timestamp = snapshotIdDate("2026-12-25_070309__2026-12-25T07:03:09.125Z")
  assert.equal(radarDateParts(timestamp).iso, "2026-12-25T07:03:09.125Z")
  assert.equal(radarDateParts(timestamp).time, "01:03:09")
})

test("browser or server time zone does not change the Radar display", () => {
  const original = process.env.TZ
  try {
    for (const zone of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
      process.env.TZ = zone
      assert.equal(formatDate("2026-12-25T05:36:22Z"), "24/12/2026 · 23:36:22 CDMX")
    }
  } finally {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  }
})

test("invalid and missing timestamps never display Invalid Date", () => {
  for (const value of [undefined, null, "", "not a date"]) {
    assert.equal(radarDateParts(value), null)
    assert.equal(formatDate(value), "—")
    assert.equal(shortTime(value), "—")
  }
  assert.equal(snapshotIdDate("unknown-snapshot"), null)
})
