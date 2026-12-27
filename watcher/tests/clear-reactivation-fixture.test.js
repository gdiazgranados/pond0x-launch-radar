const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const f=JSON.parse(readFileSync(resolve(__dirname,"../fixtures/clear-reactivation-20261227.json")));
const page=readFileSync(resolve(__dirname,"../../app/rewards-preview/page.tsx"),"utf8");
test("historical evidence cannot assert payout or live activation",()=>{
 assert.equal(f.mode,"historical");assert.equal(f.scoreImpact,0);
 assert.equal(f.withdrawals.length,2);
 for(const w of f.withdrawals){assert.match(w.signature,/^[1-9A-HJ-NP-Za-km-z]{64,88}$/);assert.equal(w.transaction,"finalized");assert.equal(w.queueStatus,"pending");assert.equal(w.payout,"unverified");}
 assert.equal(f.bvl.fullSignature,null);assert.equal(f.bvl.timezone,null);assert.equal(f.bvl.status,"community-reported");
 assert.match(page,/VERCEL_ENV!=="preview"\)notFound\(\)/);
 assert.match(page,/HISTORICAL EVIDENCE ONLY/);
 assert.match(page,/payout: not verified/);
});
