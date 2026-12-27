const {test}=require("node:test")
const assert=require("node:assert/strict")
const {officialPassportUrl,rewardPoolDependency,freshObservation}=require("../../app/lib/statistics-evidence.ts")
const NOW=Date.parse("2026-12-27T00:36:55Z")
const time=new Date(NOW).toISOString()
const dep="https://www.pond0x.com/api/solana/rewardpool"
const row={route:"/solana/leaderboard",documentStatus:200,complete:true,apiEndpoints:[dep]}
const report={checkedAt:time,routes:[row]}
test("only valid decoded 32-byte Solana addresses create fixed-host links",()=>{
  const zeros="1".repeat(32)
  assert.equal(officialPassportUrl(zeros),"https://www.pond0x.com/account/"+zeros)
  const verifiedRecipient="4ngqDt821wV2CjxoZLCLcTAPZNt6ZqpswoqyQEztsU36"
  assert.equal(officialPassportUrl(verifiedRecipient),"https://www.pond0x.com/account/"+verifiedRecipient)
  for(const v of ["", "1".repeat(31),"1".repeat(33),"z".repeat(44),"A".repeat(32),"https://example.org",zeros+"?",zeros+" ",zeros.slice(0,31)+"0"]) assert.equal(officialPassportUrl(v),null,v)
})
test("reward dependency present only in the exact complete first-party route",()=>{
  assert.equal(rewardPoolDependency(report,NOW,false).status,"OBSERVED")
  assert.equal(rewardPoolDependency({...report,routes:[{...row,apiEndpoints:["https://example.org/api/solana/rewardpool"]}]},NOW,false).status,"NOT_OBSERVED")
  assert.equal(rewardPoolDependency({...report,routes:[{...row,apiEndpoints:[]}]},NOW,false).status,"NOT_OBSERVED")
  assert.equal(rewardPoolDependency({...report,routes:[{...row,route:"/swap"}]},NOW,false).status,"INCOMPLETE")
  assert.equal(rewardPoolDependency({...report,routes:[{...row,complete:false}]},NOW,false).status,"INCOMPLETE")
  assert.equal(rewardPoolDependency({...report,routes:[{...row,documentStatus:403}]},NOW,false).status,"INCOMPLETE")
})
test("stale and unavailable coverage never claims absence or presence",()=>{
  assert.equal(rewardPoolDependency(null,NOW,false).status,"UNAVAILABLE_OR_STALE")
  assert.equal(rewardPoolDependency(report,NOW,true).status,"UNAVAILABLE_OR_STALE")
  assert.equal(rewardPoolDependency(report,NOW+91*60000,false).status,"UNAVAILABLE_OR_STALE")
  assert.equal(rewardPoolDependency({...report,checkedAt:"invalid"},NOW,false).status,"UNAVAILABLE_OR_STALE")
  assert.equal(freshObservation(time,NOW-121000),false)
})
