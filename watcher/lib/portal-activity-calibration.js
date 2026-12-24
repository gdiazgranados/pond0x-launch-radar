"use strict";

const reference = require("../fixtures/portal-activity-noise-20261223.json");

function buildPortalActivityCalibration(entries = []) {
  const exact = (Array.isArray(entries) ? entries : []).filter(e =>
    e?.provenance?.mode === "EXACT_SWEEP_ARCHIVE" && e?.snapshotId &&
    e.portalActivity?.snapshotId === e.snapshotId &&
    e.portalActivity?.scoreNeutral === true);
  const observed = exact.filter(e => e.portalActivity.apiState === "OBSERVED");
  const newCategories = Object.create(null);
  for (const entry of observed) {
    for (const kind of entry.portalActivity.newlyObservedCategories || []) {
      if (typeof kind === "string" && /^[a-z][a-z0-9_-]{0,39}$/.test(kind)) {
        newCategories[kind] = (newCategories[kind] || 0) + 1;
      }
    }
  }
  return {
    version: 1,
    scope: "OBSERVATIONAL_TELEMETRY_ONLY",
    automaticThresholdChanges: false,
    referenceCase: reference,
    exactTelemetrySweeps: exact.length,
    observedActivitySweeps: observed.length,
    completeActivitySweeps: observed.filter(e => e.portalActivity.partial === false).length,
    activityOnlySweeps: observed.filter(e => e.portalActivity.activityOnly === true).length,
    newlyObservedCategoryCounts: newCategories,
    note: "Noise controls prevent feed data from scoring. Preserve original historical decisions; this labeled regression case is not counted as a confirmed launch or non-launch for precision/recall. Review new categories against independent evidence before considering activation weights."
  };
}
module.exports = { buildPortalActivityCalibration };
