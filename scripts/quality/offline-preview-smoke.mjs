// Runs only against a locally built Next application; never a hosted deployment.
// Build with NEXT_PUBLIC_RADAR_DATA_BASE=http://127.0.0.1:3188/data.
import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {createServer} from "node:http"
import {once} from "node:events"
import {setTimeout as delay} from "node:timers/promises"
let readCount=0
const upstream=createServer((_req,res)=>{readCount++;res.writeHead(503);res.end()})
upstream.listen(3188,"127.0.0.1")
await once(upstream,"listening")
async function run(vercelEnv,enabled,assertPage){
 const port=3189
 const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{
  env:{PATH:process.env.PATH,HOME:process.env.HOME,NEXT_TELEMETRY_DISABLED:"1",VERCEL_ENV:vercelEnv,
   POND0X_OFFLINE_PREVIEW:enabled?"1":"0",NEXT_PUBLIC_RADAR_DATA_BASE:"http://127.0.0.1:3188/data"},
  stdio:["ignore","ignore","inherit"]
 })
 try{
  let result
  for(let i=0;i<60;i++){
   if(server.exitCode!==null)throw new Error("Next server stopped")
   try {result=await fetch("http://127.0.0.1:"+port+"/rewards-preview",{signal:AbortSignal.timeout(3000)});break} catch{}
   await delay(250)
  }
  assert.ok(result,"local page response")
  await assertPage(result.status,await result.text())
  for (const route of ["/", "/api/radar", "/events/abba2ccf0dde232bbe923b8b", "/private", "/sign-in", "/auth/callback", "/statistics", "/data/latest.json", "/rewards-preview/secret"]){
   const denied=await fetch("http://127.0.0.1:"+port+route,{redirect:"manual",signal:AbortSignal.timeout(3000)})
   assert.equal(denied.status,307,"live route must redirect: "+route)
   assert.equal(new URL(denied.headers.get("location"),"http://127.0.0.1:"+port).pathname,"/rewards-preview")
  }
  const image=await fetch("http://127.0.0.1:"+port+"/_next/image?url=%2Fapi%2Fradar&w=640&q=75",{redirect:"manual"})
  assert.ok([307,400,404].includes(image.status),"image optimizer must not fetch a live route")
  const post=await fetch("http://127.0.0.1:"+port+"/auth/callback",{method:"POST",redirect:"manual"})
  assert.ok([307,404,405].includes(post.status),"auth POST must not execute")
  assert.equal(readCount,0,"offline preview SSR must not read upstream")
 }finally{
  if(server.exitCode===null){server.kill();await once(server,"exit")}
 }
}
try{
 await run("preview",true,(status,html)=>{
  assert.equal(status,200)
  assert.match(html,/Historical Intelligence · 27 December 2026/)
  assert.match(html,/OFFLINE HISTORICAL FIXTURE/)
  assert.match(html,/NO_RECORDED_STATIC_INDICATOR_DELTA/)
  assert.match(html,/HASH_LINEAGE_VERIFIED/)
  assert.match(html,/NOT_CONFIRMED/)
  assert.match(html,/temporal relationships; causation not established/)
 })
 console.log("PASS: enabled Preview renders real archived evidence")
 await run("preview",false,(status,html)=>{
  assert.equal(status,200)
  assert.doesNotMatch(html,/OFFLINE HISTORICAL FIXTURE/)
  assert.match(html,/SYNTHETIC TEST FIXTURE ONLY/)
 })
 console.log("PASS: opt-in disabled preserves prior synthetic preview")
 await run("production",true,(status,html)=>{
  assert.equal(status,404)
  assert.doesNotMatch(html,/OFFLINE HISTORICAL FIXTURE/)
 })
 console.log("PASS: production denies preview even with opt-in set")
 console.log("PASS: zero upstream requests across server-rendered cases")
}finally{
 upstream.close();await once(upstream,"close")
}
