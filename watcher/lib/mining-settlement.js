"use strict";
// Isolated, read-only mining settlement evidence. No workflow, secrets, storage or alerts.
const PNDC = "0x423f4e6138e475d85cf7ea071ac92097ed631eea";
const RECEIVER = "0x93b666368cedf422897b1dca93936ba0d6b2f3e2";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const HOLDER = "0x" + RECEIVER.slice(2).padStart(64, "0");
const ROUTES = ["distributor", "debridge", "wormhole", "wormholeMint"];
const MAX_AGE = 90 * 60 * 1000;
const MAX_SCAN_BLOCKS = 1800;
const MAX_LOGS = 200;
const count = v => Number.isSafeInteger(v) && v >= 0;
const hash = v => typeof v === "string" && /^0x[0-9a-f]{64}$/i.test(v);
const qty = n => "0x" + n.toString(16);
function block(v) {
  if (typeof v !== "string" || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v)) throw Error("invalid quantity");
  const n = Number(BigInt(v));
  if (!count(n)) throw Error("unsafe quantity");
  return n;
}
function fresh(at, now) { const t = typeof at === "string" ? Date.parse(at) : NaN; return Number.isFinite(t) && t <= now + 120000 && now - t <= MAX_AGE; }
function observed(value) { return { status: value > 0 ? "OBSERVED" : "COVERED_ZERO", count: value }; }
const unknown = () => ({ status: "UNKNOWN", count: null });

// Finalized ETH logs only, in two exact topic directions. Never infer a claim from transfer.
// Pass an existing cursor; undefined gives a baseline with no historical alert.
async function scanEthereumReceiver(rpc, { afterBlock, throughBlock, chunkBlocks = 300, maxBlocks = MAX_SCAN_BLOCKS, requireCanonicalLogMetadata = false, now = Date.now() } = {}) {
  const observedAt = new Date(now).toISOString();
  const base = { observedAt, chain: "ethereum", token: PNDC, receiver: RECEIVER, scope: "HISTORICAL_DLN_RECEIVER_NOT_MINER_ATTRIBUTION" };
  try {
    if (!count(chunkBlocks) || chunkBlocks<1 || chunkBlocks>300 || !count(maxBlocks) || maxBlocks<1 || maxBlocks>MAX_SCAN_BLOCKS) throw Error("invalid scan limits");
    if (afterBlock !== undefined && !count(afterBlock)) throw Error("invalid cursor");
    if (throughBlock !== undefined && (!count(throughBlock) || afterBlock === undefined || throughBlock < afterBlock)) throw Error("invalid explicit end");
    const [chain, head] = await Promise.all([rpc("eth_chainId", []), rpc("eth_getBlockByNumber", ["finalized", false])]);
    if (block(chain) !== 1) throw Error("wrong chain");
    const finalized = block(head.number);
    if (afterBlock === undefined) return { ...base, status: "BASELINE", cursor: finalized, finalized, events: [], count: null };
    if (finalized < afterBlock) throw Error("head behind cursor");
    if (throughBlock !== undefined && throughBlock > finalized) throw Error("explicit end not finalized");
    const target = throughBlock ?? finalized;
    const end = Math.min(target, afterBlock + maxBlocks);
    const events = new Map();
    let totalRows = 0;
    for (let start = afterBlock + 1; start <= end; start += chunkBlocks) {
      const last = Math.min(end, start + chunkBlocks - 1);
      const filter = { address: PNDC, fromBlock: qty(start), toBlock: qty(last) };
      const topics = [[TRANSFER, HOLDER], [TRANSFER, null, HOLDER]];
      const result = await Promise.all(topics.map(t => rpc("eth_getLogs", [{ ...filter, topics: t }])));
      for (let direction = 0; direction < result.length; direction++) {
        const rows = result[direction];
        if (!Array.isArray(rows) || (totalRows += rows.length) > MAX_LOGS) throw Error("log coverage limit");
        for (const row of rows) {
          const b = block(row.blockNumber), idx = block(row.logIndex), t = row.topics;
          if (row.removed !== false || String(row.address).toLowerCase() !== PNDC || !hash(row.transactionHash) ||
              b < start || b > last || !Array.isArray(t) || t.length !== 3 || t.some(x => !hash(x)) ||
              t[0].toLowerCase() !== TRANSFER || t[direction === 0 ? 1 : 2].toLowerCase() !== HOLDER ||
              !t.slice(1).every(x => /^0x0{24}[0-9a-f]{40}$/i.test(x)) || !hash(row.data)) throw Error("unexpected log");
          const from = "0x" + t[1].slice(-40).toLowerCase(), to = "0x" + t[2].slice(-40).toLowerCase();
          const tx = row.transactionHash.toLowerCase(), id = tx + ":" + idx;
          const event = { id, tx, block: b, logIndex: idx, direction: from === to ? "self" : from === RECEIVER ? "out" : "in", from, to, rawAmount: BigInt(row.data).toString(), decimals: 18 };
          if (requireCanonicalLogMetadata) {
            if (!hash(row.blockHash)) throw Error("unexpected log");
            event.blockHash=row.blockHash.toLowerCase();
            event.transactionIndex=block(row.transactionIndex);
          }
          if (events.has(id) && JSON.stringify(events.get(id)) !== JSON.stringify(event)) throw Error("conflicting log");
          events.set(id, event);
        }
      }
    }
    const values = [...events.values()].sort((a,b) => a.block-b.block || a.logIndex-b.logIndex);
    return { ...base, status: end === target ? "COVERED" : "BACKLOG", fromExclusive: afterBlock, cursor: end, finalized, target, count: values.length, events: values };
  } catch (error) {
    // Safe, fixed diagnostic vocabulary only; never expose upstream error messages or credentials.
    const known = new Set(["invalid scan limits","invalid cursor","invalid explicit end","wrong chain","head behind cursor","explicit end not finalized","invalid quantity","unsafe quantity","log coverage limit","unexpected log","conflicting log"]);
    const reason = known.has(error?.message) ? error.message : "rpc or malformed response";
    // Never advance a cursor after an unavailable or incomplete request.
    return { ...base, status: "UNAVAILABLE_OR_INCOMPLETE", reason, cursor: count(afterBlock) ? afterBlock : null, count: null, events: [] };
  }
}

// Pure projection over existing hourly artifacts. Zero means covered within that source only.
// These windows are intentionally not summed or causally linked.
function projectSettlement({ drift, chain, crossChain, ethereum, now = Date.now() } = {}) {
  const p = drift?.networkIntelligence?.publicProgress;
  const progressValid = drift?.schemaVersion === 1 && fresh(drift.checkedAt, now) && drift.networkIntelligence?.transport === "SUBSCRIPTION_CONFIRMED" && p?.version === 1 &&
    count(p.validFrames) && p.validFrames > 0 && count(p.runningWithReward) && count(p.claiming) && p.runningWithReward + p.claiming <= p.validFrames && p.overflow === 0;
  const q = drift?.blockengineCapture?.latest;
  const s = q?.sample;
  const queueValid = q?.version === 1 && q.transport === "confirmed" && fresh(q.observedAt, now) && count(s?.frames) && s.frames > 0 && count(s.nonEmptyFrames) && count(s.emptyFrames) && s.nonEmptyFrames+s.emptyFrames===s.frames && s.overflow===0 && s.overflowFrames===0 && s.overflowRows===0 && count(q.matched) && q.matched <= 2 && (s.nonEmptyFrames>0 || q.matched===0);
  const w = chain?.windows?.["24h"];
  const d = chain?.dataCoverage?.distributor;
  const distributorValid = fresh(chain?.generatedAt, now) && chain?.chainObservability?.status === "HEALTHY" && d?.coverageComplete === true && d.horizonMinutes === 1440 && count(w?.rewardTransfers);
  const routes = Object.fromEntries(ROUTES.map(r => {
    const c = crossChain?.coverage?.[r];
    return [r, crossChain?.version === 1 && fresh(c?.checkedAt, now) && c?.status === "COVERED" && count(c.events) ? observed(c.events) : unknown()];
  }));
  const receiver = fresh(ethereum?.observedAt, now) && ethereum?.chain === "ethereum" && ethereum.token === PNDC && ethereum.receiver === RECEIVER && ethereum.status === "COVERED" && count(ethereum.finalized) && ethereum.target === ethereum.finalized && ethereum.cursor === ethereum.finalized && count(ethereum.fromExclusive) && ethereum.fromExclusive < ethereum.cursor && count(ethereum.count) && Array.isArray(ethereum.events) && ethereum.events.length === ethereum.count ? observed(ethereum.count) : unknown();
  const sources = {
    publicProgress: progressValid ? { runningFrames: p.runningWithReward, claimingFrames: p.claiming, validFrames: p.validFrames, status: "SAMPLED" } : { runningFrames: null, claimingFrames: null, validFrames: null, status: "UNKNOWN" },
    blockengineNonEmptyFrames: queueValid ? observed(s.nonEmptyFrames) : unknown(),
    dlnIndexMatches: queueValid ? observed(q.matched) : unknown(),
    historicalDistributor24h: distributorValid ? observed(w.rewardTransfers) : unknown(),
    finalizedCrossChainRoutes: routes,
    historicalEthereumReceiver: receiver
  };
  // No shared claim ID, recipient/asset/amount binding or independent settlement proof in these inputs.
  return { version: 1, evaluatedAt: new Date(now).toISOString(), scoreNeutral: true, settlement: "UNVERIFIED", sources, interpretation: "Independent sampled status, indexed orders and finalized token movements; none establishes xMiner payment, miner count, production migration or absence of rewards." };
}
module.exports = { PNDC, RECEIVER, TRANSFER, HOLDER, scanEthereumReceiver, projectSettlement };
