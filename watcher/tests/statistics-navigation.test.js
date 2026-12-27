const { test } = require("node:test")
const assert = require("node:assert/strict")
const { readFileSync } = require("node:fs")
const { join } = require("node:path")
const root = join(__dirname, "../..")
const read = path => readFileSync(join(root, path), "utf8")

test("statistical panels are isolated from the launch dashboard", () => {
  const dashboard = read("app/page.tsx")
  const statistics = read("app/statistics/StatisticsDashboard.tsx")
  for (const component of ["HashBoostPaymentsPanel", "PortalActivityPanel", "MiningIntelligencePanel"]) {
    assert.ok(!dashboard.includes(component), component + " remains on launch dashboard")
    assert.ok(statistics.includes("<" + component), component + " is missing on statistics route")
  }
  assert.match(dashboard, /<InfrastructureDriftPanel\b/)
  assert.match(dashboard, /<FeatureActivationPanel\b/)
  assert.match(dashboard, /<ChainIntelligencePanel\b/)
})

test("statistics uses the same public reader without new collection or score hooks", () => {
  const statistics = read("app/statistics/StatisticsDashboard.tsx")
  assert.match(statistics, /useRadarData\(\)/)
  assert.doesNotMatch(statistics, /\bfetch\(|setInterval\(|\/api\/private|localStorage|sessionStorage|useSentinelData\(|getLaunchProbability\(/)
  assert.match(statistics, /readFreshness\?\.status/)
  assert.match(statistics, /Missing data is not zero activity/)
  assert.match(statistics, /<PublicPassportLink \/>/)
  assert.doesNotMatch(statistics, /boostIntelligence|BoostIntelligencePanel|Research under validation/)
})

test("navigation links dashboard and statistics without prefetching or changing the guide", () => {
  const nav = read("app/components/radar/RadarNavigation.tsx")
  assert.match(nav, /href: "\/statistics"/)
  assert.match(nav, /href: "\/"/)
  assert.match(nav, /href: "\/guide"/)
  assert.match(nav, /prefetch=\{false\}/)
  assert.match(nav, /aria-current/)
  assert.match(read("app/page.tsx"), /<RadarNavigation active="dashboard"/)
  assert.match(read("app/statistics/StatisticsDashboard.tsx"), /<RadarNavigation active="statistics"/)
})

test("global calibration mount does not render or poll on statistics", () => {
  const mount = read("app/components/radar/CalibrationLearningMount.tsx")
  assert.match(mount, /if \(pathname === "\/statistics" \|\| pathname === "\/statistics\/"\) return null/)
  assert.match(mount, /return <CalibrationLearningContent \/>/)
  assert.ok(mount.indexOf('return null') < mount.indexOf('function CalibrationLearningContent()'))
})
