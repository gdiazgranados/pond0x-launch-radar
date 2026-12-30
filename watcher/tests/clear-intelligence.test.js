const test = require("node:test");
const assert = require("node:assert/strict");
const { buildClearIntelligence, quoteState } = require("../lib/clear-intelligence");

test("classifies the observed PAPER rail without creating a launch score", () => {
  const output = buildClearIntelligence({
    generatedAt: "2026-09-04T20:00:00.000Z",
    paperSupply: 14177.919116,
    ccpuSupply: 14362.240341,
    ccpuReserveBalance: 14178.416141,
    vaultUsdc: 12000,
    issuanceEvents: [{ signature: "example" }],
    quotes: { paperToUsdc: { outAmount: "0" } },
  });

  assert.equal(output.status, "LIVE_OBSERVATION");
  assert.equal(output.state, "ISSUANCE_OBSERVED");
  assert.equal(output.scoreNeutral, true);
  assert.equal(output.accounting.reservePaperDelta, 0.497025);
  assert.equal(output.accounting.supplyGap, 184.321225);
  assert.equal(output.activity.redemptionObserved, false);
  assert.equal(output.capabilities.find((item) => item.id === "redeem").state, "UNPROVEN");
});

test("separates quote availability from failed or empty probes", () => {
  assert.equal(quoteState(null), "NOT_TESTED");
  assert.equal(quoteState({ error: "NO_ROUTE" }), "NOT_TESTED");
  assert.equal(quoteState({ outAmount: "0" }), "NO_QUOTE");
  assert.equal(quoteState({ outAmount: "99830000" }), "QUOTE_AVAILABLE");
});

const { detectIssuanceEvents } = require("../lib/clear-intelligence");
const PAPER = "PAPERu8xjrqfjBLj8XG6FCiokuk7pG1GzUbRTYwX1nU";
const CCPU = "CCPU6wgqmMiWigL3Tffpg7NgPfKuBRePTmrhxqqizWSa";
const PRINTER = "PRNT89RGpbBtzkCJMxgCyCeVkqaqVuVFLa1Cv5NsMpr";
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const NOW = 1798634242;
const mint = (m, amount) => ({programId:TOKEN, parsed:{type:"mintTo", info:{mint:m,amount}}});
const transfer = (m, amount) => ({programId:TOKEN, parsed:{type:"transferChecked",info:{mint:m,tokenAmount:{amount,decimals:6}}}});
function fixture(raw = "4901490") {
  return {
    signature:"paired", timestamp:1798582164, transactionError:null,
    tokenTransfers:[{mint:CCPU,tokenAmount:Number(raw)/1e6},{mint:CCPU,tokenAmount:Number(raw)/1e6},{mint:PAPER,tokenAmount:Number(raw)/1e6}],
    instructions:[
      {programId:"CLEARGWMrGw4pK3xTJS7WaUYPLZEhN4JGLx9f943WtP6",innerInstructions:[mint(CCPU,raw)]},
      {programId:PRINTER,innerInstructions:[transfer(CCPU,raw),mint(PAPER,raw)]}
    ]
  };
}
test("counts only mintTo, not the subsequent reserve transfer, for the Dec 29 transaction",()=>{
  const [e] = detectIssuanceEvents([fixture()],NOW);
  assert.equal(e.paperAmount,4.90149);
  assert.equal(e.ccpuAmount,4.90149);
});
test("matches Dec 30 mint and wrap amounts without double count",()=>{
  const [e] = detectIssuanceEvents([fixture("7863860")],NOW);
  assert.equal(e.paperAmount,7.86386);
  assert.equal(e.ccpuAmount,7.86386);
});
function encode58(bytes) {
  const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let n=BigInt("0x"+bytes.toString("hex")), result="";
  while(n>0n){result=alphabet[Number(n%58n)]+result;n/=58n}
  for(const b of bytes){if(b!==0)break;result="1"+result}
  return result;
}
function rawMint(m, amount, checked=false, decimals=6){
  const data=Buffer.alloc(checked?10:9);data[0]=checked?14:7;data.writeBigUInt64LE(BigInt(amount),1);if(checked)data[9]=decimals;
  return {programId:TOKEN,accounts:[m,"destination","authority"],data:encode58(data)};
}
test("decodes raw Helius nested SPL mint instructions for both opcodes",()=>{
  const tx=fixture();
  tx.instructions=[{programId:"clear",innerInstructions:[rawMint(CCPU,4901490)]},{programId:PRINTER,innerInstructions:[transfer(CCPU,"4901490"),rawMint(PAPER,4901490,true)]}];
  assert.equal(detectIssuanceEvents([tx],NOW)[0].ccpuAmount,4.90149);
});
test("rejects transfer-only, incomplete, invalid decimal, failed, stale and future captures",()=>{
  const tx=fixture();
  const noMint={...tx,instructions:[{programId:PRINTER,innerInstructions:[transfer(CCPU,"1"),transfer(PAPER,"1")]}]};
  const bad={...tx,instructions:[{programId:PRINTER,innerInstructions:[rawMint(CCPU,1),rawMint(PAPER,1,true,9)]}]};
  assert.deepEqual(detectIssuanceEvents([noMint,bad,{...tx,transactionError:"failed"},{...tx,timestamp:NOW-86401},{...tx,timestamp:NOW+1}],NOW),[]);
});
test("deduplicates replayed signatures and sums separate actual mint operations",()=>{
  const tx=fixture();
  tx.instructions[0].innerInstructions.push(mint(CCPU,"1"));
  const events=detectIssuanceEvents([tx,tx],NOW);
  assert.equal(events.length,1);
  assert.equal(events[0].ccpuAmount,4.901491);
});

test("reports full bounded sample count separately from displayed rows", () => {
  const output = buildClearIntelligence({ fetchedTransactions: 100, issuanceEvents: Array.from({length: 17}, (_, i) => ({signature: String(i)})) });
  assert.deepEqual(output.activity.issuanceSample, {method:"SPL_MINT_INSTRUCTIONS_V1",coverage:"BOUNDED_SAMPLE",fetched:100,pageLimit:100,observed:17,shown:12});
  assert.equal(output.activity.issuanceEvents.length, 12);
});
test("distinguishes missing sample metadata from a completed empty sample", () => {
  assert.equal(buildClearIntelligence().activity.issuanceSample, null);
  assert.equal(buildClearIntelligence({fetchedTransactions: 0}).activity.issuanceSample.observed, 0);
});
test("reverse quote is not material secondary liquidity", () => {
  const output = buildClearIntelligence({quotes:{paperToUsdc:{outAmount:"1000000"}}});
  assert.equal(output.routes.paperToUsdc, "QUOTE_AVAILABLE");
  assert.equal(output.capabilities.find(item=>item.id==="market").state, "UNPROVEN");
});
