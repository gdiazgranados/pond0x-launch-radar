"use strict";

const fs = require("node:fs/promises");
const { chromium } = require("playwright");
const { summarizeRoute } = require("./lib/infrastructure-drift");
const { inspectPeerHandler, inspectIdentityContract, technologyMarkers } = require("./lib/peer-handler-evidence");
const ORIGIN = "https://www.pond0x.com";
const MAX_SCRIPTS = 100;
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_SCRIPT = 2 * 1024 * 1024;
const SIGNALS = ["peersx", "blockengine", "xMiner", "check_progress", "submit_hash", "peer_join", "test_hash", "peer_leave", "rig_initialized", "peer_hash_validation", "hashrate", "hash_rate", "unclaimed"];
const STRONG = SIGNALS.slice(0, 10);


// Token-only excerpts: public JavaScript is not reproduced. Literal values are
// withheld except known event names, generic field labels and protocol tokens.
// Arbitrary identifiers are replaced consistently within each excerpt.
function extractSafeFragments(source) {
  const ts = require("typescript");
  const allowed = new Set([...SIGNALS,"realtime","broadcast","payload","type","event","data","key","hash","sig","peer","peers","worker","miner","reward","boost","status","message","hashRate","unclaimed","nonce","difficulty","signature","on","channel","subscribe","send","join","socket","connect","setState","setHash","get","post","fetch","body","headers","json","method","statusCode","length","push","parse","stringify","toString","Math","Number","Object","Array","String","Boolean","undefined","null","true","false","peer_hash_validation","api/solana/mining/session","/api/solana/mining/session"]);
  const anchors=["peer_hash_validation","peersx","check_progress","submit_hash","/api/solana/mining/session"];
  const excerpts=[];
  // Locate publicly verified literal substrings directly, then tokenize only a
  // local window. The TypeScript scanner can otherwise lose lexical context on
  // minified code containing templates or regular expressions.
  for(const anchor of anchors){
    let from=0;
    for(let attempt=0;attempt<2;attempt++){
      const i=source.toLowerCase().indexOf(anchor.toLowerCase(),from);
      if(i<0)break;
      from=i+anchor.length;
      const window=source.slice(Math.max(0,i-280),Math.min(source.length,i+anchor.length+650));
      const scanner=ts.createScanner(ts.ScriptTarget.Latest,true,ts.LanguageVariant.Standard,window);
      const aliases=new Map();
      function safe(k,v,value){
        if(k===ts.SyntaxKind.StringLiteral||k===ts.SyntaxKind.NoSubstitutionTemplateLiteral)
          return allowed.has(value)?JSON.stringify(value):'"[literal]"';
        if(k===ts.SyntaxKind.Identifier||k===ts.SyntaxKind.PrivateIdentifier){
          if(allowed.has(v))return v;
          if(!aliases.has(v))aliases.set(v,"v"+(aliases.size+1));
          return aliases.get(v);
        }
        if(k===ts.SyntaxKind.NumericLiteral||k===ts.SyntaxKind.BigIntLiteral)return "[number]";
        const kind=ts.SyntaxKind[k];
        if(k===ts.SyntaxKind.RegularExpressionLiteral||kind?.includes("Template")||kind==="Unknown")return "[redacted]";
        const fixed=ts.tokenToString(k);
        return fixed && /^[A-Za-z_{}()[\].,;:!?=<>+*%&|^~\-\/]+$/.test(fixed)?fixed:"[redacted]";
      }
      const tokens=[];
      for(let k=scanner.scan();k!==ts.SyntaxKind.EndOfFileToken&&tokens.length<350;k=scanner.scan())tokens.push(safe(k,scanner.getTokenText(),scanner.getTokenValue()));
      excerpts.push({anchor,tokens:tokens.join(" ")});
    }
  }
  return excerpts;
}

// Inspect only public assets obtained through normal navigation; never execute captured
// code, fetch guessed URLs, connect wallets, retain source, or log query parameters.
function inspect(source) {
  const lower = source.toLowerCase();
  const signals = SIGNALS.filter(k => lower.includes(k.toLowerCase()));
  if (!signals.some(k => STRONG.includes(k))) return null;
  const references = new Set();
  const fields = new Set();
  const eventLabels = new Set();
  // Only literal first-party route shapes, no arguments, query strings, credentials or values.
  for (const m of source.matchAll(/["'`](\/api\/[a-zA-Z0-9_/-]{1,120})(?=["'`?])/g)) {
    if (!/mining|mine|miner|peer|hash|reward|block|rig|progress|version|manifest/i.test(m[1])) continue;
    if (m[1].split("/").some(x => x.length > 32 || /[0-9a-f]{16,}/i.test(x))) continue;
    if (references.size < 30) references.add(m[1]);
  }
  // Around exact mining terms, collect only source-level property names related
  // to mining. These are identifiers in public JS, not values from live messages.
  for (const token of signals.filter(k=>STRONG.includes(k))) {
    let start=0;
    for (let i=0;i<12;i++) {
      const idx=lower.indexOf(token.toLowerCase(),start);
      if(idx<0) break;
      start=idx+token.length;
      const vicinity=source.slice(Math.max(0,idx-900),idx+900);
      for(const m of vicinity.matchAll(/(?:\.|\b)([A-Za-z_][A-Za-z0-9_]{1,35})\s*(?=[:.,?\])};(]|$)/g)) {
        if (/peer|miner|hash|reward|boost|unclaimed|status|progress|wallet|pubkey|signature|^sig$|^key$|^payload$|^data$|^event$|^type$|^rig$|^worker$|^address$|^id$|^block$|^difficulty$|^nonce$|^amount$/i.test(m[1]) && fields.size<80) fields.add(m[1]);
      }
      for(const m of vicinity.matchAll(/["']([A-Za-z][A-Za-z0-9_]{1,34})["']/g)) {
        if (/^(?:peer(?:s|x|_[a-z_]+)?|submit_hash|test_hash|check_progress|rig_initialized|[a-z_]+_mining|[a-z_]+_hash|[a-z_]+_progress|blockengine)$/i.test(m[1]) && eventLabels.size<30) eventLabels.add(m[1]);
      }
    }
  }
  return {signals,staticMiningApiReferences:[...references].sort(),nearbyMiningPropertyNames:[...fields].sort(),nearbyMiningEventStrings:[...eventLabels].sort(),safeTokenExcerpts:extractSafeFragments(source),peerHandlerEvidence:lower.includes("peersx")?inspectPeerHandler(source):[],identityContract:inspectIdentityContract(source)};
}

async function main() {
  let browser;
  try {
    browser = await chromium.launch({headless:true});
    const page = await browser.newPage();
    const seen = new Set(), pending = [], candidates = [], api = [], sockets = [];
    const technologyMarkerAssets={magma:0,magmaLayer:0,magmaPackageScope:0,msvp:0};
    let bytes = 0, scriptsRead = 0, skipped = 0;
    page.on("websocket", ws => { if(sockets.length<80) sockets.push(ws.url()); });
    page.on("response", response => {
      const rt=response.request().resourceType();
      if (["xhr","fetch"].includes(rt) && api.length<250) api.push(response.url());
      if(rt!=="script") return;
      let u; try {u=new URL(response.url());} catch {return;}
      if(u.origin!==ORIGIN || !u.pathname.startsWith("/_next/static/") || !u.pathname.endsWith(".js") || seen.has(u.pathname)) return;
      if (seen.size>=MAX_SCRIPTS) {skipped++;return;}
      seen.add(u.pathname);
      pending.push((async()=>{
        try{
          if(response.status()!==200) {skipped++;return;}
          const len=Number(response.headers()["content-length"]);
          if(Number.isFinite(len)&&len>MAX_SCRIPT) {skipped++;return;}
          const buf=await response.body();
          if(buf.length>MAX_SCRIPT||bytes+buf.length>MAX_BYTES){skipped++;return;}
          bytes+=buf.length;scriptsRead++;
          const source=buf.toString("utf8");
          const markers=technologyMarkers(source);
          for(const key of Object.keys(technologyMarkerAssets)) if(markers[key])technologyMarkerAssets[key]++;
          const result=inspect(source);
          if(result)candidates.push({path:u.pathname,...result});
        }catch{skipped++;}
      })());
    });
    const response=await page.goto(ORIGIN+"/mining",{waitUntil:"domcontentloaded",timeout:20000});
    await page.waitForTimeout(5000);
    await Promise.allSettled(pending);
    const text=(await page.locator("body").innerText({timeout:5000})).slice(0,100000);
    const u=new URL(page.url());
    const route=summarizeRoute({route:"/mining",documentStatus:response?.status()??null,
      finalRoute:u.origin===ORIGIN&&u.pathname==="/mining"?"/mining":"OTHER_ROUTE",
      version:text.match(/\bxMiner\s+v[\d.]+\b/i)?.[0]||null,
      walletGate:/connect (?:your (?:solana )?wallet|wallet) to get started/i.test(text),
      complete:response?.ok()===true&&u.origin===ORIGIN&&u.pathname==="/mining",api,sockets});
    const report={checkedAt:new Date().toISOString(),scope:"Public assets and ordinary logged-out requests only. Static strings and nearby property names do not establish API availability, schema, or mining semantics.",
      route,scriptsObserved:seen.size,scriptsRead,skipped,bytesScanned:bytes,technologyMarkerAssets,candidates:candidates.sort((a,b)=>a.path.localeCompare(b.path))};
    await fs.writeFile("mining-public-bundle-report.json",JSON.stringify(report,null,2)+"\n");
    console.log(JSON.stringify(report,null,2));
  }finally{await browser?.close().catch(()=>{});}
}
if(require.main===module)main().catch(()=>{console.error("Public bundle observation failed.");process.exitCode=1;});
module.exports={inspect};
