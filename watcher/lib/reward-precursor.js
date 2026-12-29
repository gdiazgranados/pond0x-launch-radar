"use strict";
// Experimental, score-neutral evidence projection of existing Helius distributor pages.
// No RPC, wallet operations, score, notification, or dependency changes.
const DISTRIBUTOR = "AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT";
const SOURCE = "2Ag1QgyyJj2nS6nD6SLbpAUFaWPhaDrmHwrGwWpMqV9K";
const MINT = "3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
const ATA = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const SPL = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const COMPUTE = "ComputeBudget111111111111111111111111111111";
const SYSTEM = "11111111111111111111111111111111";
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const LIMIT = 256, RETENTION = 7 * 86400, BURST = 600;
const address = x => typeof x === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x);
const signature = x => typeof x === "string" && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(x);
const integer = x => Number.isSafeInteger(x) && x > 0;
const raw = x => typeof x === "string" && /^[1-9][0-9]{0,19}$/.test(x) && BigInt(x) <= 18446744073709551615n;

function decodeBase58(s) {
  if (typeof s !== "string" || s.length > 20) return null;
  let n = 0n;
  for (const ch of s) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) return null;
    n = n * 58n + BigInt(i);
  }
  const buf = [];
  while (n > 0n) { buf.unshift(Number(n & 255n)); n >>= 8n; }
  for (const ch of s) { if (ch !== "1") break; buf.unshift(0); }
  return Buffer.from(buf);
}

function directAmount(ix) {
  const bytes = decodeBase58(ix?.data);
  return bytes?.length === 9 && bytes[0] === 3 ? bytes.readBigUInt64LE(1).toString() : null;
}
function tokenAmountRaw(amount) {
  const s = String(amount);
  if (!/^(0|[1-9][0-9]{0,19})(\.[0-9]{1,3})?$/.test(s)) return null;
  const [whole, fraction = ""] = s.split(".");
  return (BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"))).toString();
}

function decode(tx) {
  if (!signature(tx?.signature) || !integer(tx.slot) || !integer(tx.timestamp) ||
      tx.transactionError !== null || tx.feePayer !== DISTRIBUTOR || !Array.isArray(tx.instructions)) return null;
  const ix = tx.instructions;
  const common = {signature:tx.signature, slot:tx.slot, timestamp:tx.timestamp};
  // Only an unambiguous non-idempotent ATA Create, not CreateIdempotent,
  // RecoverNested, a transfer alone, or an unparsed CPI.
  const creates = ix.filter(i => i?.programId === ATA);
  if (creates.length === 1 && ix.every(i => i?.programId === ATA || i?.programId === COMPUTE)) {
    const c = creates[0], a = c.accounts;
    if ((c.data === "" || c.data === "1") && Array.isArray(a) && a.length >= 6 &&
        a[0] === DISTRIBUTOR && address(a[1]) && address(a[2]) && a[2] !== DISTRIBUTOR &&
        a[3] === MINT && a[4] === SYSTEM && a[5] === SPL) {
      return {...common, kind:"CREATE", tokenAccount:a[1], recipient:a[2]};
    }
  }
  // Exact observed direct-transfer fingerprint; intentionally excludes variants.
  if (ix.length !== 3 || ix[0]?.programId !== COMPUTE || ix[0].data !== "L22o7M" ||
      ix[1]?.programId !== COMPUTE || ix[1].data !== "3GAG5eogvTjV" ||
      ix[2]?.programId !== SPL || ix.some(i => !Array.isArray(i.innerInstructions) || i.innerInstructions.length !== 0)) return null;
  const a = ix[2].accounts, amountRaw = directAmount(ix[2]);
  if (!Array.isArray(a) || a.length !== 3 || a[0] !== SOURCE || !address(a[1]) ||
      a[1] === SOURCE || a[2] !== DISTRIBUTOR || !raw(amountRaw)) return null;
  if (!Array.isArray(tx.tokenTransfers) || tx.tokenTransfers.length !== 1) return null;
  const t = tx.tokenTransfers[0];
  if (t?.mint !== MINT || t.fromUserAccount !== DISTRIBUTOR || t.fromTokenAccount !== SOURCE ||
      t.toTokenAccount !== a[1] || !address(t.toUserAccount) || t.toUserAccount === DISTRIBUTOR ||
      tokenAmountRaw(t.tokenAmount) !== amountRaw) return null;
  return {...common, kind:"TRANSFER", tokenAccount:a[1], recipient:t.toUserAccount, amountRaw};
}

function validEvent(e) {
  return !!e && signature(e.signature) && integer(e.slot) && integer(e.timestamp) &&
    address(e.tokenAccount) && address(e.recipient) && e.recipient !== DISTRIBUTOR &&
    (e.kind === "CREATE" && e.amountRaw === undefined || e.kind === "TRANSFER" && raw(e.amountRaw));
}
function buildRewardPrecursor({transactions, previous, checkedAt, coverageComplete}) {
  const now = Math.floor(Date.parse(checkedAt) / 1000);
  if (!integer(now)) throw Error("INVALID_OBSERVATION_TIME");
  const prior = previous?.version === 1 && previous?.scoreNeutral === true &&
    previous?.distributor === DISTRIBUTOR && previous?.sourceTokenAccount === SOURCE &&
    previous?.mint === MINT && Array.isArray(previous.events) ? previous.events.slice(0, LIMIT) : [];
  const events = new Map(), conflicts = new Set();
  function add(e) {
    if (!validEvent(e) || e.timestamp > now || e.timestamp < now - RETENTION) return;
    const old = events.get(e.signature);
    const normalized = {signature:e.signature,slot:e.slot,timestamp:e.timestamp,kind:e.kind,tokenAccount:e.tokenAccount,recipient:e.recipient,...(e.kind==="TRANSFER"?{amountRaw:e.amountRaw}:{})};
    if (old && JSON.stringify(old) !== JSON.stringify(normalized)) conflicts.add(e.signature);
    else events.set(e.signature, normalized);
  }
  prior.forEach(add);
  const current = new Map();
  const invalid = new Set();
  for (const tx of Array.isArray(transactions) ? transactions : []) {
    const e = decode(tx);
    if (!signature(tx?.signature)) continue;
    if (current.has(tx.signature) && JSON.stringify(current.get(tx.signature)) !== JSON.stringify(e)) invalid.add(tx.signature);
    current.set(tx.signature, e);
  }
  for (const [sig, e] of current) {
    if (invalid.has(sig) || (!e && events.has(sig))) conflicts.add(sig);
    else if (e) add(e);
  }
  for (const sig of conflicts) events.delete(sig);
  const ordered = [...events.values()].sort((a,b)=>b.slot-a.slot || b.signature.localeCompare(a.signature));
  const historyTruncated = ordered.length > LIMIT;
  const retained = ordered.slice(0,LIMIT).reverse();
  const byAccount = new Map(), used = new Set(), rows = [];
  for (const e of retained) {
    if (e.kind === "CREATE") {
      // A new creation supersedes a previously unmatched account lifecycle.
      const older = byAccount.get(e.tokenAccount);
      if (older && !older.transfer) older.superseded = true;
      const row = {creation:e, transfer:null, delaySeconds:null, superseded:false};
      byAccount.set(e.tokenAccount,row); rows.push(row);
    } else {
      const row = byAccount.get(e.tokenAccount);
      if (row && !row.transfer && !row.superseded && row.creation.recipient === e.recipient &&
          e.slot > row.creation.slot && e.timestamp >= row.creation.timestamp && !used.has(e.signature)) {
        row.transfer = e; row.delaySeconds = e.timestamp - row.creation.timestamp;
        used.add(e.signature);
      }
    }
  }
  const prepared = rows.filter(r=>!r.transfer && !r.superseded);
  const matched = rows.filter(r=>r.transfer);
  const recent = retained.filter(e=>e.kind==="TRANSFER" && e.timestamp>=now-BURST);
  return {version:1, scoreNeutral:true, status:"EXPERIMENTAL",
    checkedAt, distributor:DISTRIBUTOR, sourceTokenAccount:SOURCE, mint:MINT, decimals:3,
    coverage:coverageComplete===true && Array.isArray(transactions) && !historyTruncated && !conflicts.size ? "BOUNDED_PROVIDER_SAMPLE" : "PARTIAL",
    historyTruncated, conflicts:conflicts.size, retentionDays:7,
    distributionState:recent.length >= 2 ? "DISTRIBUTING_OBSERVED" : "NO_RECENT_BURST_OBSERVED",
    recentTransferCount:recent.length,
    prepared:prepared.length, matched:matched.length,
    correlations:rows.reverse().map(r=>({...r,state:r.transfer?"TRANSFER_CONFIRMED":r.superseded?"SUPERSEDED":"PREPARED"})),
    events:retained.reverse(),
    methodology:"Non-idempotent distributor-paid ATA creation and exact observed transfer fingerprint; later same SPL account and owner only. Prepared means no matching transfer observed in bounded sample, not an entitlement or prediction. Confirmed means token transfer, not mining reward or claim settlement. No causal trigger, completeness, or current balance is inferred."
  };
}
module.exports = {buildRewardPrecursor, decode, constants:{DISTRIBUTOR,SOURCE,MINT,ATA,SPL,COMPUTE,SYSTEM}};
