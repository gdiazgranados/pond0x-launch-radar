"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {inspectPeerHandler}=require("../lib/peer-handler-evidence");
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
