// Browser validation of the local, compiled application only.
// No hosted URL, credentials, real data, or remote requests are allowed.
import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {createServer} from "node:http"
import {once} from "node:events"
import {setTimeout as delay} from "node:timers/promises"
import {chromium} from "playwright"
const base="http://127.0.0.1:3189"
let reads=0
const upstream=createServer((_req,res)=>{reads++;res.writeHead(503);res.end()})
upstream.listen(3188,"127.0.0.1")
await once(upstream,"listening")
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3189"],{
 env:{PATH:process.env.PATH,HOME:process.env.HOME,NEXT_TELEMETRY_DISABLED:"1",VERCEL_ENV:"preview",POND0X_OFFLINE_PREVIEW:"1",NEXT_PUBLIC_RADAR_DATA_BASE:"http://127.0.0.1:3188/data"},
 stdio:["ignore","ignore","inherit"]
})
let browser
try{
 for(let i=0;i<60;i++){
  if(server.exitCode!==null)throw Error("Next server exited")
  try{if((await fetch(base+"/rewards-preview",{signal:AbortSignal.timeout(3000)})).ok)break}catch{}
  if(i===59)throw Error("Next server not ready")
  await delay(250)
 }
 browser=await chromium.launch({headless:true,...(process.env.OFFLINE_CHROMIUM_PATH?{executablePath:process.env.OFFLINE_CHROMIUM_PATH}:{})})
 const context=await browser.newContext({serviceWorkers:"block"})
 const attempts=[],errors=[]
 await context.route("**/*",route=>{
  const url=new URL(route.request().url())
  if(url.origin!==base||url.pathname.startsWith("/api/")||url.pathname.startsWith("/_vercel/")){
   attempts.push(url.origin+url.pathname);return route.abort()
  }
  return route.continue()
 })
 const page=await context.newPage()
 page.on("pageerror",e=>errors.push(e.message))
 for(const width of [320,390,768,1280,1812]){
  await page.setViewportSize({width,height:900})
  assert.equal((await page.goto(base+"/rewards-preview")).status(),200)
  const section=page.getByRole("region",{name:"Historical intelligence replay"})
  await section.waitFor()
  assert.equal(await section.getByText("Reward Pool Intelligence",{exact:true}).count(),1)
  assert.equal(await section.getByText("Revision Tracking & Semantic Bundle Diff",{exact:true}).count(),1)
  assert.equal(await section.getByText("Event Correlation",{exact:true}).count(),1)
  assert.equal(await section.locator("article").count(),2)
  assert.match(await section.innerText(),/NOT_CONFIRMED/)
  assert.match(await section.innerText(),/causation not established/)
  await page.waitForLoadState("networkidle")
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,"page overflow at "+width)
  assert.equal(await section.evaluate(el=>[el,...el.querySelectorAll("article,p")].every(node=>node.scrollWidth<=node.clientWidth+1)),true,"historical section overflow at "+width)
  console.log("PASS: hydrated historical replay at "+width+"px")
 }
 // Verify the initial client effects did not mount polling or analytics.
 assert.deepEqual(errors,[])
 assert.deepEqual(attempts,[])
 assert.equal(reads,0)
 console.log("PASS: zero attempted API, analytics or off-origin requests; zero upstream reads; no page errors")
}finally{
 await browser?.close()
 if(server.exitCode===null){server.kill();await once(server,"exit")}
 upstream.close();await once(upstream,"close")
}
