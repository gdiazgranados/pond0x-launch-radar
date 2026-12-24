"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {inspectPeerHandler,inspectIdentityContract,technologyMarkers}=require("../lib/peer-handler-evidence");
test("traces peer subscription and public label without retaining values",()=>{
  const code='function App(){const [count,setCount]=useState(0);useEffect(()=>{ref.current=client.channel("peersx");ref.current.on("broadcast",{event:"peer_status"},ev=>{let p=ev.payload;p.peers&&setCount(p.peers);p.sig==="private-session-signature"&&take(p.reward)}).subscribe()},[]);return jsx("div",{children:[jsx("span",{children:"Network peers"}),jsx("span",{children:count})]})}';
  const result=inspectPeerHandler(code);
  assert.equal(result.length,1);
  assert.equal(result[0].event,"peer_status");
  assert.deepEqual(result[0].payloadPropertyNames,["peers","reward","sig"]);
  assert.equal(result[0].peersStateAssignments,1);
  assert.equal(result[0].uiTraces[0].setterTraceFound,true);
  assert.equal(result[0].uiTraces[0].renderReferences,1);
  assert.doesNotMatch(JSON.stringify(result),/private-session-signature/);
});
test("unrelated handlers and uncertain event strings are not reported",()=>{
  assert.equal(inspectPeerHandler('r=client.channel("peersx");other.on("broadcast",{event:"peer_status"},e=>{let p=e.payload;set(p.peers)})').length,0);
  const r=inspectPeerHandler('r=client.channel("peersx");r.on("broadcast",{event:"not a public event key"},e=>{let p=e.payload;set(p.peers)})');
  assert.equal(r[0].event,null);
});

test("identity contract reports exact co-occurring fields with only fixed metadata",()=>{
  const code='function worker(){emit("peer_hash_validation",{publicKey:"private-key-value",id:123,sig:"private-signature",tx:null});const {publicKey:k,sig:s,id:i}=msg;consume(k,s,i)}';
  const r=inspectIdentityContract(code);
  for(const kind of ["object_literal","binding_pattern"]){
    assert.ok(r.shapes.some(x=>x.kind===kind&&x.miningContext&&x.fields.includes("sig")&&x.fields.includes("publicKey")&&x.fields.includes("id")));
  }
  assert.doesNotMatch(JSON.stringify(r),/private-key-value|private-signature|123/);
});
test("unrelated objects remain context-unverified, separate objects never become one triple",()=>{
  const r=inspectIdentityContract('const a={sig:"a",id:1};const b={publicKey:"b",id:1};');
  assert.equal(r.shapes.length,2);
  assert.ok(r.shapes.every(s=>!s.miningContext&&s.fields.length===2));
  assert.ok(!r.shapes.some(s=>s.fields.includes("sig")&&s.fields.includes("publicKey")));
});
test("technology marker count is fixed and not a claim of execution",()=>{
  assert.deepEqual(technologyMarkers('import "@magmalayer/msvp-js";let MAGMA=1'),{magma:true,magmaLayer:true,magmaPackageScope:true,msvp:true});
  assert.deepEqual(technologyMarkers('notmagma notmsvp'),{magma:false,magmaLayer:false,magmaPackageScope:false,msvp:false});
});
