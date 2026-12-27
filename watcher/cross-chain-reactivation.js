"use strict";
// Dedicated cross-chain observation and Telegram delivery. No wallet, no DB, no legacy alerts.
const fs=require("node:fs");
const path=require("node:path");
const {readReserve,decodeTransfers,buildObservation}=require("./lib/distributor-flow-evidence");
const A={
 pndc:"0x423f4e6138e475d85cf7ea071ac92097ed631eea",
 warp:"0x4E810aD33733BEF360B12eB59C98c1D5D3A225F8",
 debridge:"0x43dE2d77BF8027e25dBD179B491e8d64f38398aA",
 wormhole:"0x3ee18B2214AFF97000D974cf647E7C347E8fa585",
 wormholeMint:"5DeC5DF6sK3Db5BABzfMxRmLhLnCf6p4eoDUAzeSHicJ",
 wpond:"3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq",
 distributor:"AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT"
};
const TRANSFER="0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const SPL="TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const ROUTES=["debridge","wormhole","wormholeMint","distributor"];
const labels={debridge:"deBridge / wPOND",wormhole:"Wormhole / Ethereum PNDC",wormholeMint:"Wormhole / Solana PNDC",distributor:"Historical wPOND distributor"};
const b58=(x,min=32,max=44)=>typeof x==="string"&&x.length>=min&&x.length<=max&&/^[1-9A-HJ-NP-Za-km-z]+$/.test(x);
const hex=(x)=>{if(typeof x!=="string"||!/^0x[0-9a-fA-F]+$/.test(x)||x.length>66)throw Error("invalid hex");return BigInt(x)};
const q=x=>"0x"+x.toString(16);
const topic=x=>"0x"+x.slice(2).toLowerCase().padStart(64,"0");
const slot=x=>{if(!Number.isSafeInteger(x)||x<0)throw Error("invalid slot");return x};
const list=x=>{if(!Array.isArray(x))throw Error("invalid list");return x};
const hash=x=>typeof x==="string"&&/^0x[0-9a-fA-F]{64}$/.test(x);
const emptyState=()=>({version:1,cursors:{},coverage:{},deliveries:[]});
function validateState(s){
 if(s?.version!==1||!s.cursors||!s.coverage||!Array.isArray(s.deliveries))throw Error("Invalid state; no rebaseline");
 for(const k of Object.keys(s.cursors)){
  const v=s.cursors[k];
  if(!ROUTES.includes(k)||!v||!Number.isSafeInteger(v.position)||v.position<0)throw Error("Invalid cursor");
 }
 return s;
}
function rpcClient(url,fetcher=fetch){
 return async(method,params)=>{
  const r=await fetcher(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),signal:AbortSignal.timeout(7000),redirect:"error"});
  if(!r.ok)throw Error("RPC HTTP failure");
  const j=await r.json();if(j.error||j.result===undefined||j.result===null)throw Error("RPC result unavailable");
  return j.result;
 };
}
async function ethHead(rpc){
 const [chain,b]=await Promise.all([rpc("eth_chainId",[]),rpc("eth_getBlockByNumber",["finalized",false])]);
 if(hex(chain)!==1n)throw Error("Wrong chain");
 return slot(Number(hex(b.number)));
}
async function ethEvents(rpc,route,prior,head){
 if(prior==null)return {position:head,events:[],status:"BASELINE"};
 if(head<prior)throw Error("Finalized head behind cursor");
 const end=Math.min(head,prior+1800), token=route==="debridge"?A.warp:A.pndc,holder=topic(A[route]);
 const found=new Map();
 for(let start=prior+1;start<=end;start+=300){
  const last=Math.min(end,start+299);
  const filter={address:token,fromBlock:q(BigInt(start)),toBlock:q(BigInt(last))};
  const results=await Promise.all([
    rpc("eth_getLogs",[{...filter,topics:[TRANSFER,holder]}]),
    rpc("eth_getLogs",[{...filter,topics:[TRANSFER,null,holder]}])
  ]);
  for(const rows of results)for(const row of list(rows)){
   const block=slot(Number(hex(row.blockNumber))),index=hex(row.logIndex).toString();
   const t=list(row.topics).map(x=>String(x).toLowerCase());
   if(row.removed!==false||!hash(row.transactionHash)||String(row.address).toLowerCase()!==token.toLowerCase()||block<start||block>last||t[0]!==TRANSFER||t.length!==3||!hash(t[1])||!hash(t[2])||(t[1]!==holder&&t[2]!==holder))throw Error("Unexpected log");
   const kind=t[1]===holder&&t[2]===holder?"internal":t[1]===holder?"out":"in";
   const signature=row.transactionHash.toLowerCase(),id=route+":"+signature+":"+index;
   found.set(id,{id,route,signature,position:block,kind,raw:hex(row.data).toString()});
  }
 }
 return {position:end,events:[...found.values()],status:end===head?"COVERED":"BACKLOG"};
}
async function distributorAccounts(rpc){
 const r=await rpc("getTokenAccountsByOwner",[A.distributor,{mint:A.wpond},{encoding:"jsonParsed",commitment:"finalized"}]);
 const accounts=list(r.value).map(x=>{
  if(!b58(x.pubkey)||x.account?.owner!==SPL||x.account?.data?.parsed?.info?.mint!==A.wpond||x.account?.data?.parsed?.info?.owner!==A.distributor)throw Error("Invalid distributor account");
  return x.pubkey;
 });
 if(accounts.length>3||new Set(accounts).size!==accounts.length)throw Error("Account coverage limit");
 // Slot of account lookup precedes subsequent finalized head read.
 return {accounts,position:slot(r.context.slot),reserve:readReserve(r,accounts)};
}
async function signatureWindow(rpc,address,prior,head){
 const result=new Map();let before;
 for(let n=0;n<3;n++){
  const rows=list(await rpc("getSignaturesForAddress",[address,{limit:30,commitment:"finalized",...(before?{before}:{})}]));
  if(rows.length>30)throw Error("Oversized signature page");
  let boundary=false;
  for(const row of rows){
   if(!b58(row.signature,64,88)||!("err" in row))throw Error("Invalid signature");
   const position=slot(row.slot);
   if(position<=prior){boundary=true;continue;}
   if(position<=head&&row.err===null)result.set(row.signature,{signature:row.signature,position});
  }
  if(boundary||rows.length<30)return [...result.values()];
  const next=rows.at(-1)?.signature;if(next===before)throw Error("Non-advancing page");before=next;
 }
 throw Error("Signature coverage limit");
}
function classifySol(tx,ref,route,accounts){
 if(slot(tx.slot)!==ref.position||tx.meta?.err!==null)throw Error("Transaction not finalized/successful");
 const top=list(tx.transaction?.message?.instructions);
 const inner=tx.meta.innerInstructions;
 // Without inner-instruction recording the sample is incomplete.
 if(inner===null||inner===undefined)throw Error("Inner instructions unavailable");
 const all=[...top,...list(inner).flatMap(g=>list(g.instructions))];
 const found=new Set();
 for(const ins of all){
  if(ins.programId!==SPL||!ins.parsed)continue;
  const {type,info}=ins.parsed;if(!info)throw Error("Invalid SPL instruction");
  if(route==="wormholeMint"){
   if(info.mint!==A.wormholeMint)continue;
   if(type==="mintTo"||type==="mintToChecked")found.add("mint");
   if(type==="burn"||type==="burnChecked")found.add("burn");
  }else if(type==="transfer"||type==="transferChecked"){
   if(info.mint!==undefined&&info.mint!==A.wpond)continue;
   const f=accounts.includes(info.source),t=accounts.includes(info.destination);
   if(f||t)found.add(f&&t?"internal":f?"out":"in");
  }
 }
 return [...found].map(kind=>({id:route+":"+ref.signature+":"+kind,route,kind,...ref}));
}
async function solEvents(rpc,route,prior,head,accounts,flowParts){
 if(prior==null)return {position:head,events:[],status:"BASELINE"};
 if(head<prior)throw Error("Finalized slot behind cursor");
 if(!accounts.length)return {position:prior,events:[],status:"NO_CURRENT_ACCOUNTS"};
 const refs=new Map();
 for(const a of accounts)for(const r of await signatureWindow(rpc,a,prior,head))refs.set(r.signature,r);
 if(refs.size>40)throw Error("Transaction coverage limit");
 const events=[]; const values=[...refs.values()];
 for(let i=0;i<values.length;i+=5){
  const group=await Promise.all(values.slice(i,i+5).map(async ref=>{
   const tx=await rpc("getTransaction",[ref.signature,{encoding:"jsonParsed",commitment:"finalized",maxSupportedTransactionVersion:0}]);
   const events=classifySol(tx,ref,route,accounts);
   if(flowParts&&route==="distributor")flowParts.push(decodeTransfers(tx,ref,accounts));
   return events;
  }));
  events.push(...group.flat());
 }
 return {position:head,events,status:"COVERED",...(flowParts?{refCount:values.length}:{})};
}
function makeMessage(events){
 const lines=["Pond0x · CROSS-CHAIN ACTIVITY","New finalized on-chain observations (not proof of mining rewards or bridge activation)."];
 for(const r of ROUTES){
  const ev=events.filter(e=>e.route===r);if(!ev.length)continue;
  const counts={};for(const e of ev)counts[e.kind]=(counts[e.kind]||0)+1;
  lines.push("",labels[r]+": "+Object.entries(counts).map(([k,v])=>v+" "+k).join(" / "));
  for(const e of ev.slice(0,3))lines.push((r==="debridge"||r==="wormhole"?"https://etherscan.io/tx/":"https://solscan.io/tx/")+e.signature);
  if(ev.length>3)lines.push("+"+(ev.length-3)+" further classified references");
 }
 lines.push("","https://pond0x-blockchain-graph-three.vercel.app/observatory");
 return lines.join("\n");
}
async function observe(state,eth,sol,run,now=new Date().toISOString()){
 validateState(state);
 const next=structuredClone(state);const all=[];
 let flowInput={previous:state.rewardsClaims,now,prior:state.cursors.distributor?.position??null,position:null,status:"UNAVAILABLE_OR_INCOMPLETE",reserve:null,parts:[],refCount:null};
 // Persist an unresolved previous reservation as uncertain; never auto-resend.
 for(const d of next.deliveries)if(d.status==="RESERVED")d.status="UNCONFIRMED";
 const task=async(route,fn)=>{
  try{
   const result=await fn(next.cursors[route]?.position??null);
   next.cursors[route]={position:result.position};
   next.coverage[route]={status:result.status,checkedAt:now,events:result.events.length};
   all.push(...result.events);
  }catch{next.coverage[route]={status:"UNAVAILABLE_OR_INCOMPLETE",checkedAt:now,events:null};}
 };
 const eh=ethHead(eth), sh=sol("getSlot",[{commitment:"finalized"}]).then(slot);
 await Promise.all([
  task("debridge",async p=>ethEvents(eth,"debridge",p,await eh)),
  task("wormhole",async p=>ethEvents(eth,"wormhole",p,await eh)),
  task("wormholeMint",async p=>solEvents(sol,"wormholeMint",p,await sh,[A.wormholeMint])),
  task("distributor",async p=>{
   const a=await distributorAccounts(sol);
   flowInput.reserve=a.reserve;
   const result=await solEvents(sol,"distributor",p,a.position,a.accounts,flowInput.parts);
   flowInput={...flowInput,position:result.position,status:result.status,refCount:result.refCount??null};
   return result;
  })
 ]);
 // Enrichment is deliberately isolated from the existing cursor, Score and delivery path.
 try{next.rewardsClaims=buildObservation(flowInput);}catch{/* Keep previous evidence; its timestamp will not match this sweep. */}
 next.checkedAt=now;
 if(all.length){
  // Save reservation and cursor BEFORE contacting Telegram, under the same git writer lock.
  next.deliveries.push({run,status:"RESERVED",createdAt:now,counts:Object.fromEntries(ROUTES.map(r=>[r,all.filter(e=>e.route===r).length])),events:all.slice(0,60),message:makeMessage(all)});
 }
 next.deliveries=next.deliveries.slice(-30);
 return next;
}
async function deliver(state,run,token,chat,fetcher=fetch){
 validateState(state);
 const d=state.deliveries.find(x=>x.run===run&&x.status==="RESERVED");
 if(!d)return false;
 if(!token||!chat){d.status="NOT_SENT_MISSING_CREDENTIALS";return true;}
 try{
  const r=await fetcher("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text:d.message,link_preview_options:{is_disabled:true}}),signal:AbortSignal.timeout(12000),redirect:"error"});
  const j=await r.json();
  if(r.ok&&j.ok===true&&Number.isSafeInteger(j.result?.message_id)){d.status="SENT";d.sentAt=new Date().toISOString();}
  else d.status=r.status>=400&&r.status<500?"REJECTED":"UNCONFIRMED";
 }catch{d.status="UNCONFIRMED";}
 return true;
}
function readState(file){try{return validateState(JSON.parse(fs.readFileSync(file,"utf8")));}catch(e){if(e.code==="ENOENT")return emptyState();throw Error("State unreadable; refusing to reset");}}
function save(file,state){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+".tmp",JSON.stringify(state,null,2)+"\n");fs.renameSync(file+".tmp",file);}
async function main(){
 const [mode,file]=process.argv.slice(2);
 const run=process.env.GITHUB_RUN_ID+"-"+process.env.GITHUB_RUN_ATTEMPT;
 if(!file||!/^(\d+)-(\d+)$/.test(run))throw Error("Expected GitHub run context");
 const state=readState(file);
 if(mode==="observe"){
  const eth=rpcClient("https://ethereum-rpc.publicnode.com");
  const sol=rpcClient(process.env.HELIUS_API_KEY?"https://mainnet.helius-rpc.com/?api-key="+encodeURIComponent(process.env.HELIUS_API_KEY):"https://api.mainnet-beta.solana.com");
  const next=await observe(state,eth,sol,run);save(file,next);
  console.log("Cross-chain coverage",JSON.stringify(next.coverage));
  if(next.deliveries.some(d=>d.run===run&&d.status==="RESERVED"))console.log("New evidence reserved; no message sent yet");
 }else if(mode==="deliver"){
  if(await deliver(state,run,process.env.TELEGRAM_TOKEN,process.env.TELEGRAM_CHAT_ID)){save(file,state);console.log("Cross-chain delivery status",state.deliveries.find(d=>d.run===run)?.status);}
 }else throw Error("Unknown mode");
}
if(require.main===module)main().catch(()=>{console.error("Cross-chain watcher failed; inspect coverage/state without exposing credentials");process.exitCode=1;});
module.exports={A,TRANSFER,SPL,emptyState,ethEvents,solEvents,classifySol,observe,deliver,makeMessage,validateState};
