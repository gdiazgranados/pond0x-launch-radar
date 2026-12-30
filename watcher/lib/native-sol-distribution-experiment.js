"use strict";

// Offline, read-only evidence classifier. Not a live watcher or rewards assertion.
const SYSTEM = "11111111111111111111111111111111";
const SQUADS = "SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf";
const SOURCE_CANDIDATES = Object.freeze({
  Bpj1Gqdtt4gpPZMHyzqq2rfwoSwMJPySGmCZ3QgLMETn: "CLEAR_VAULT_CANDIDATE",
  AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT: "W_POND_DISTRIBUTOR_NATIVE_UNCLASSIFIED",
  "1orFCnFfgwPzSgUaoK6Wr3MjgXZ7mtk8NGz9Hh4iWWL": "REWARD_WALLET_NATIVE_UNCLASSIFIED"
});
const address = x => typeof x === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x);
const signature = x => typeof x === "string" && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(x);
const uint = x => Number.isSafeInteger(x) && x >= 0;
const max = 1000;

function normalize(record, start, end, known) {
  const r = record?.ref, t = record?.transaction, m = t?.transaction?.message;
  if (record?.network !== "solana-mainnet" || !signature(r?.signature) ||
      r.confirmationStatus !== "finalized" || r.err !== null ||
      !uint(r.slot) || !uint(r.blockTime) || r.blockTime < start || r.blockTime > end ||
      t?.slot !== r.slot || t?.blockTime !== r.blockTime ||
      t?.meta?.err !== null || t?.transaction?.signatures?.[0] !== r.signature ||
      !Array.isArray(m?.accountKeys) || !Array.isArray(m?.instructions) ||
      !Array.isArray(t?.meta?.innerInstructions) || m.accountKeys.length > 256 ||
      m.instructions.length > max || t.meta.innerInstructions.length > max) return null;
  const keys = new Map();
  for (const k of m.accountKeys) {
    if (!address(k?.pubkey) || typeof k.writable !== "boolean" ||
        typeof k.signer !== "boolean" || keys.has(k.pubkey)) return null;
    keys.set(k.pubkey, k);
  }
  const all = [];
  function add(ix, index, parent) {
    if (!address(ix?.programId)) throw Error("INVALID_INSTRUCTION");
    if (ix.programId !== SYSTEM) return;
    // Unparsed System instructions cannot be audited as transfers.
    if (typeof ix.parsed?.type !== "string") throw Error("UNPARSED_SYSTEM");
    if (ix.parsed.type !== "transfer") return;
    const { source, destination, lamports } = ix.parsed.info || {};
    if (!address(source) || !address(destination) || !uint(lamports) ||
        !keys.get(source)?.writable || !keys.get(destination)?.writable ||
        (parent === null && !keys.get(source)?.signer)) throw Error("INVALID_TRANSFER");
    if (source === destination || lamports === 0) return;
    all.push({ index, source, destination, lamports: String(lamports),
      execution: parent === null ? "DIRECT" :
        parent.programId === SQUADS ? "SQUADS_CPI" : "OTHER_CPI",
      parentProgram: parent?.programId || null });
  }
  try {
    m.instructions.forEach((ix, i) => add(ix, String(i), null));
    const seen = new Set();
    for (const g of t.meta.innerInstructions) {
      if (!uint(g?.index) || g.index >= m.instructions.length || seen.has(g.index) ||
          !Array.isArray(g.instructions) || g.instructions.length > max) return null;
      seen.add(g.index);
      g.instructions.forEach((ix, i) => add(ix, g.index + "." + i, m.instructions[g.index]));
    }
  } catch { return null; }
  all.sort((a,b) => a.index.localeCompare(b.index, "en"));
  const events = all.filter(x => Object.hasOwn(known, x.source)).map(x => ({
    ...x, id: r.signature + ":" + x.index, signature: r.signature,
    slot: r.slot, blockTime: r.blockTime, asset: "SOL_NATIVE",
    sourceRole: known[x.source], kind: Object.hasOwn(known, x.destination) ?
      "TRACKED_TO_TRACKED" : "EXTERNAL_OUT",
    classification: "NATIVE_TRANSFER_PURPOSE_UNVERIFIED"
  }));
  return { evidence: JSON.stringify([r.slot, r.blockTime, all]), events };
}

function analyzeNativeSol({ records, windowStart, checkedAt, trackedSources = SOURCE_CANDIDATES }) {
  if (!Array.isArray(records) || records.length > max || !uint(windowStart) ||
      !uint(checkedAt) || windowStart > checkedAt || !trackedSources ||
      typeof trackedSources !== "object" || Array.isArray(trackedSources)) throw Error("INVALID_INPUT");
  const sources = Object.entries(trackedSources);
  if (!sources.length || sources.length > 64 ||
      !sources.every(([a, role]) => address(a) && typeof role === "string" &&
        /^[A-Z][A-Z0-9_]{0,63}$/.test(role))) throw Error("INVALID_SOURCES");
  const known = Object.fromEntries(sources);
  const groups = new Map(), conflicts = new Set();
  let invalidRecords = 0, duplicateRecords = 0;
  for (const record of records) {
    const sig = record?.ref?.signature;
    const row = normalize(record, windowStart, checkedAt, known);
    if (!row) {
      invalidRecords++;
      if (signature(sig)) conflicts.add(sig);
      continue;
    }
    if (groups.has(sig)) {
      if (groups.get(sig).evidence !== row.evidence) conflicts.add(sig);
      else duplicateRecords++;
    } else groups.set(sig, row);
  }
  const events = [...groups].filter(([sig]) => !conflicts.has(sig)).flatMap(([, row]) => row.events);
  events.sort((a,b) => a.blockTime-b.blockTime || a.id.localeCompare(b.id, "en"));
  const bySourceRole = {};
  for (const e of events) {
    const row = Object.hasOwn(bySourceRole,e.sourceRole) ? bySourceRole[e.sourceRole] :
      (bySourceRole[e.sourceRole] = { externalCount:0, externalLamports:"0", internalCount:0, internalLamports:"0" });
    const prefix = e.kind === "EXTERNAL_OUT" ? "external" : "internal";
    row[prefix+"Count"]++;
    row[prefix+"Lamports"] = String(BigInt(row[prefix+"Lamports"]) + BigInt(e.lamports));
  }
  return { status:"OFFLINE_EXPERIMENT", scoreNeutral:true, coverage:"BOUNDED_INPUT_NOT_COMPLETE_HISTORY",
    purpose:"UNVERIFIED", checkedAt, windowStart, invalidRecords, duplicateRecords,
    excludedSignatures:conflicts.size, acceptedSignatures:[...groups].filter(([s])=>!conflicts.has(s)).length,
    bySourceRole, events };
}

module.exports = { SYSTEM, SQUADS, SOURCE_CANDIDATES, analyzeNativeSol };
