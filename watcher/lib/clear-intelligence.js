"use strict";

function n(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function round(value, digits = 6) {
  const factor = 10 ** digits;
  return Math.round(n(value) * factor) / factor;
}

function quoteState(quote) {
  if (!quote || quote.error) return "NOT_TESTED";
  return n(quote.outAmount) > 0 ? "QUOTE_AVAILABLE" : "NO_QUOTE";
}

function buildClearIntelligence(input = {}) {
  const generatedAt = input.generatedAt || new Date().toISOString();
  const paperSupply = n(input.paperSupply);
  const ccpuSupply = n(input.ccpuSupply);
  const ccpuReserveBalance = n(input.ccpuReserveBalance);
  const vaultUsdc = n(input.vaultUsdc);
  const issuanceEvents = Array.isArray(input.issuanceEvents)
    ? input.issuanceEvents
    : [];
  const quotes = input.quotes || {};

  const reservePaperDelta = round(ccpuReserveBalance - paperSupply);
  const supplyGap = round(ccpuSupply - paperSupply);
  const backingRatio = paperSupply > 0 ? round(vaultUsdc / paperSupply, 4) : null;
  const portalPaperState = input.portalPaperState || "UNKNOWN";
  const directPaperRoute = quoteState(quotes.usdcToPaper);
  const reversePaperRoute = quoteState(quotes.paperToUsdc);
  const directCcpuRoute = quoteState(quotes.usdcToCcpu);
  const reverseCcpuRoute = quoteState(quotes.ccpuToUsdc);

  const issuanceObserved =
    issuanceEvents.length > 0 || input.issuanceObserved === true;
  const redemptionObserved = input.redemptionObserved === true;

  return {
    schemaVersion: 1,
    generatedAt,
    status: input.freshness === "RESEARCH_BASELINE" ? "RESEARCH_BASELINE" : "LIVE_OBSERVATION",
    state: issuanceObserved ? "ISSUANCE_OBSERVED" : "NO_RECENT_ISSUANCE",
    scoreNeutral: true,
    freshness: input.freshness || "LIVE",
    tokens: {
      paper: {
        mint: input.paperMint,
        supply: paperSupply,
      },
      ccpu: {
        mint: input.ccpuMint,
        supply: ccpuSupply,
        reserveBalance: ccpuReserveBalance,
      },
    },
    accounting: {
      reservePaperDelta,
      supplyGap,
      vaultUsdc,
      backingRatio,
      backingStatus:
        paperSupply > 0 && vaultUsdc > 0 ? "PARTIAL_OBSERVATION" : "UNPROVEN",
      note:
        "Vault USDC is observable, but a balance alone does not prove a legal or programmatic 1:1 redemption claim.",
    },
    routes: {
      portalPaper: portalPaperState,
      usdcToPaper: directPaperRoute,
      paperToUsdc: reversePaperRoute,
      usdcToCcpu: directCcpuRoute,
      ccpuToUsdc: reverseCcpuRoute,
      quotes,
    },
    activity: {
      issuanceObserved,
      issuanceEvents: issuanceEvents.slice(0, 12),
      issuanceSample: Number.isInteger(input.fetchedTransactions) && input.fetchedTransactions >= issuanceEvents.length
        ? { method: "SPL_MINT_INSTRUCTIONS_V1", coverage: "BOUNDED_SAMPLE", fetched: input.fetchedTransactions,
            pageLimit: 100, observed: issuanceEvents.length, shown: Math.min(12, issuanceEvents.length) }
        : null,
      redemptionObserved,
    },
    capabilities: [
      { id: "infrastructure", label: "Relevant program and account activity", state: "OBSERVED" },
      { id: "labeled-usd", label: "PAPER issuance", state: issuanceObserved ? "OBSERVED" : "UNPROVEN" },
      { id: "collateral", label: "LRT collateral", state: "UNPROVEN" },
      { id: "borrow", label: "Borrowing / debt", state: "UNPROVEN" },
      { id: "market", label: "Material secondary liquidity", state: "UNPROVEN" },
      { id: "farm", label: "Farming and yield", state: "UNPROVEN" },
      { id: "repay", label: "Repayment", state: redemptionObserved ? "OBSERVED" : "UNPROVEN" },
      { id: "redeem", label: "PAPER redemption", state: redemptionObserved ? "VERIFIED" : "UNPROVEN" },
      { id: "governance", label: "Governance rewards", state: "UNPROVEN" },
      { id: "cross-chain", label: "Cross-chain use", state: "UNPROVEN" },
    ],
    evidence: Array.isArray(input.evidence) ? input.evidence : [],
    methodology:
      "Score-neutral observation of token supply, vault balances, executable route quotes and transaction-level PAPER/CCPU activity. Facts, inferences and unproven capabilities remain separate.",
  };
}

// Both supported mints have six decimals. Amounts are counted only from SPL
// mint instructions, never from Helius tokenTransfers (which includes wrapping).
const PAPER_MINT = "PAPERu8xjrqfjBLj8XG6FCiokuk7pG1GzUbRTYwX1nU";
const CCPU_MINT = "CCPU6wgqmMiWigL3Tffpg7NgPfKuBRePTmrhxqqizWSa";
const PAPER_PRINTER = "PRNT89RGpbBtzkCJMxgCyCeVkqaqVuVFLa1Cv5NsMpr";
const SPL_TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function flattenInstructions(instructions) {
  const result = [];
  for (const instruction of Array.isArray(instructions) ? instructions : []) {
    if (!instruction || typeof instruction !== "object") continue;
    result.push(instruction, ...flattenInstructions(instruction.innerInstructions));
  }
  return result;
}

function programsIn(tx) {
  return new Set(flattenInstructions(tx?.instructions).map((ix) => ix.programId).filter(Boolean));
}

function decodeBase58(data) {
  // MintTo/MintToChecked have only 9/10 bytes of instruction data.
  if (typeof data !== "string" || !data.length || data.length > 16) return null;
  let value = 0n;
  for (const char of data) {
    const digit = BASE58.indexOf(char);
    if (digit < 0) return null;
    value = value * 58n + BigInt(digit);
  }
  const bytes = [];
  while (value > 0n) {
    bytes.unshift(Number(value & 255n));
    value >>= 8n;
  }
  for (const char of data) {
    if (char !== "1") break;
    bytes.unshift(0);
  }
  return Buffer.from(bytes);
}

function mintInstruction(ix) {
  if (ix.programId !== SPL_TOKEN) return null;
  const parsed = ix.parsed;
  if (parsed) {
    if (parsed.type !== "mintTo" && parsed.type !== "mintToChecked") return null;
    const info = parsed.info || {};
    if (parsed.type === "mintToChecked" && info.tokenAmount?.decimals !== 6) return null;
    const amount = info.amount ?? info.tokenAmount?.amount;
    if (typeof amount !== "string" || !/^\d{1,20}$/.test(amount)) return null;
    const raw = BigInt(amount);
    if (raw > 18446744073709551615n) return null;
    return { mint: info.mint, raw };
  }
  const data = decodeBase58(ix.data);
  const mint = Array.isArray(ix.accounts) ? ix.accounts[0] : null;
  if (!data || !mint) return null;
  // SPL Token instruction discriminators: MintTo=7, MintToChecked=14.
  if (!(data.length === 9 && data[0] === 7) &&
      !(data.length === 10 && data[0] === 14 && data[9] === 6)) return null;
  return { mint, raw: data.readBigUInt64LE(1) };
}

function detectIssuanceEvents(transactions, nowSec = Math.floor(Date.now() / 1000)) {
  const seen = new Set();
  const events = [];
  for (const tx of Array.isArray(transactions) ? transactions : []) {
    const timestamp = Number(tx?.timestamp);
    if (tx?.transactionError || tx?.meta?.err || !tx?.signature || seen.has(tx.signature) ||
        !Number.isFinite(timestamp) || timestamp < nowSec - 86400 || timestamp > nowSec) continue;
    const instructions = flattenInstructions(tx.instructions);
    if (!instructions.some((ix) => ix.programId === PAPER_PRINTER)) continue;
    let paper = 0n;
    let ccpu = 0n;
    for (const ix of instructions) {
      const minted = mintInstruction(ix);
      if (minted?.mint === PAPER_MINT) paper += minted.raw;
      if (minted?.mint === CCPU_MINT) ccpu += minted.raw;
    }
    // Fail closed: transfers, existing reserves, incomplete instruction captures,
    // and standalone minting do not constitute verified paired issuance.
    if (paper <= 0n || ccpu <= 0n ||
        paper > BigInt(Number.MAX_SAFE_INTEGER) || ccpu > BigInt(Number.MAX_SAFE_INTEGER)) continue;
    seen.add(tx.signature);
    events.push({
      signature: tx.signature,
      timestamp: new Date(timestamp * 1000).toISOString(),
      paperAmount: Number(paper) / 1e6,
      ccpuAmount: Number(ccpu) / 1e6,
    });
  }
  return events;
}

module.exports = { buildClearIntelligence, quoteState, detectIssuanceEvents, programsIn };
