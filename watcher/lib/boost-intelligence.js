"use strict";

// Static UI catalog only. Never evaluate a bundle, contact its asset URLs,
// infer account entitlements, or use these records as activation score inputs.
const { createHash } = require("node:crypto");
const { firstPartyResponse } = require("./portal-activity");
const EXPECTED = Object.freeze({
  pork:"PORK", chef:"Chef Boost", points:"Points", unicorn:"Uniswap Boost",
  diamond:"Diamond Boost", swap:"D🤝X Boost", ygn:"Nothing Boost", void:"Void Boost",
  miner:"Pro Miner Boost", spawner:"Pro Spawner Boost", staker:"Pro Staker Boost",
  topswap:"Top Swapper", wrapped:"Wrapped Boost", cvoid:"Covid Boost",
});
const sha = value => createHash("sha256").update(value).digest("hex");
const clean = value => value.normalize("NFC").replace(/\s+/gu," ").trim();
const safeId = key => /^[a-z][a-z0-9_-]{0,63}$/.test(key) && !["constructor","prototype","__proto__"].includes(key);
const own = (obj,key) => Object.hasOwn(obj,key);
const MAX_BUNDLE = 8 * 1024 * 1024;
const MAX_TOTAL = 80 * 1024 * 1024;
const MAX_RECORDS = 80;
const MAX_GAP = 3 * 3600000;
const validAt = value => typeof value === "string" && Number.isFinite(Date.parse(value));
const list = value => Array.isArray(value) ? value : [];
const dateOrder = (a,b) => Date.parse(a)-Date.parse(b);

// Use the existing root TypeScript dependency as a JS parser, not a runtime.
// The cheap guard avoids AST allocations for unrelated vendor scripts.
function analyzeBoostCatalog(text) {
  const source = String(text || "");
  if (!/\bdetails\b/.test(source) || !/\b(?:img|webp)\b/.test(source) ||
      Object.values(EXPECTED).filter(name => source.includes(name) || (name==="D🤝X Boost" && /D\\u[dD]83[eE]\\u[dD][dD]1[dD]X Boost/.test(source))).length < 2) {
    return { records: [], activationText: source, complete: true };
  }
  // AST is necessary to avoid treating comments, strings or regexes as code.
  if (Buffer.byteLength(source) > MAX_BUNDLE) return { records:[], activationText:source, complete:false };
  let ts;
  try { ts = require("typescript"); } catch { return {records:[],activationText:source,complete:false}; }
  const root = ts.createSourceFile("captured.js", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (root.parseDiagnostics.length) return { records:[], activationText:source, complete:false };
  const stringValue = node => ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : null;
  const propertyName = node => node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : null;
  function readRecord(prop) {
    if (!ts.isPropertyAssignment(prop) || !ts.isObjectLiteralExpression(prop.initializer)) return null;
    const id = propertyName(prop.name);
    if (!id || !safeId(id)) return null;
    const fields = new Map();
    for (const p of prop.initializer.properties) {
      if (!ts.isPropertyAssignment(p)) return null; // dynamic overrides are not static metadata
      const key = propertyName(p.name);
      if (!key || fields.has(key)) return null;
      fields.set(key,p.initializer);
    }
    if (!fields.has("name") || !fields.has("details") || !fields.has("img") || !fields.has("webp")) return null;
    const nameValue = stringValue(fields.get("name")), detailsValue = stringValue(fields.get("details"));
    if (nameValue === null || detailsValue === null || stringValue(fields.get("img")) === null || stringValue(fields.get("webp")) === null) return null;
    const name = clean(nameValue), details = clean(detailsValue);
    if (!name || name.length > 120 || !details || details.length > 500) return null;
    const cosmetic = ["name","details","img","webp","emoji"].map(key=>fields.get(key)).filter(n=>n&&(stringValue(n)!==null||n.kind===ts.SyntaxKind.NullKeyword));
    return { id,name,details,hash:sha(JSON.stringify([id,name,details])),ranges:[prop.name,...cosmetic].map(n=>[n.getStart(root),n.end]) };
  }
  const found = [], ranges = [], stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (ts.isObjectLiteralExpression(node)) {
      const rows = node.properties.map(readRecord).filter(Boolean);
      // A fixed key alone (e.g. "points", "swap") is not evidence. Require
      // two exact screenshot anchors in the same literal catalog.
      const anchors = new Set(rows.filter(r=>own(EXPECTED,r.id)&&r.name===EXPECTED[r.id]).map(r=>r.id));
      if (anchors.size >= 2) {
        for (const row of rows) {
          if (!own(EXPECTED,row.id) && !/boost|badge|points/i.test(row.name+" "+row.details)) continue;
          const {ranges: local,...record} = row;
          found.push(record); ranges.push(...local);
        }
      }
    }
    ts.forEachChild(node, child=>{stack.push(child);});
  }
  let activationText = source;
  // Mask only metadata values, preserving real logic, flags and routes.
  for(const [start,end] of [...new Map(ranges.map(r=>[r.join(":"),r])).values()].sort((a,b)=>b[0]-a[0])) {
    activationText=activationText.slice(0,start)+'""'+activationText.slice(end);
  }
  return { records:found, activationText, complete:found.length<=MAX_RECORDS*4 };
}

function isPublicScript(entry) {
  if (!firstPartyResponse(entry) || entry.status !== 200 || typeof entry.file!=="string" ||
      !/^assets\/[a-z0-9_.()\/-]+\.js$/i.test(entry.file) || entry.file.split("/").some(p=>!p||p==="."||p==="..")) return false;
  try {
    const u=new URL(entry.url);
    return !u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.endsWith(".js");
  } catch { return false; }
}
async function scanBoostBundles({ entries, readFile, healthy }) {
  const candidates=list(entries).filter(entry=>firstPartyResponse(entry)&&
    (/\.js$/i.test(entry.file||"")||/javascript/i.test(entry.contentType||"")));
  const scripts = candidates.filter(isPublicScript);
  const files = new Map(scripts.map(entry=>[entry.file,entry]));
  let scanned=0, bytes=0, complete=healthy===true&&files.size>0&&scripts.length===candidates.length;
  for(const entry of scripts) if(files.get(entry.file).sha256!==entry.sha256)complete=false;
  const rows = new Map();
  for(const entry of files.values()) {
    try {
      if (!/^[a-f0-9]{64}$/.test(entry.sha256||"") || !Number.isInteger(entry.size) || entry.size<0 ||
          entry.size>MAX_BUNDLE || bytes+entry.size>MAX_TOTAL) {complete=false;continue;}
      const body=await readFile(entry.file);
      if (!Buffer.isBuffer(body)||body.length!==entry.size||sha(body)!==entry.sha256) {complete=false;continue;}
      bytes+=body.length;
      const result=analyzeBoostCatalog(body.toString("utf8"));
      if(!result.complete) {complete=false;continue;}
      scanned++;
      for(const record of result.records) {
        if(!rows.has(record.id)) rows.set(record.id,new Map());
        const variants=rows.get(record.id);
        const previous=variants.get(record.hash);
        if(previous) {
          if(!previous.sources.some(s=>s.sha256===entry.sha256&&s.url===entry.url)&&previous.sources.length<8) previous.sources.push({url:entry.url,sha256:entry.sha256});
        } else variants.set(record.hash,{...record,sources:[{url:entry.url,sha256:entry.sha256}]});
      }
    } catch { complete=false; }
  }
  if(rows.size>MAX_RECORDS) complete=false;
  const observations=[];
  const conflicts=[];
  for(const [id,variants] of [...rows.entries()].sort(([a],[b])=>a.localeCompare(b)).slice(0,MAX_RECORDS)) {
    if(variants.size!==1) {conflicts.push(id);continue;}
    const record=variants.values().next().value;
    record.sources.sort((a,b)=>a.url.localeCompare(b.url)||a.sha256.localeCompare(b.sha256));
    observations.push(record);
  }
  return { complete, scriptCount:files.size, scannedCount:scanned, observations, conflicts };
}

function observeBoostIntelligence({scan,previous,snapshotId,capturedAt}) {
  const prior = previous?.version===1 ? previous : null;
  if(prior && (snapshotId===prior.snapshotId || !validAt(capturedAt) || dateOrder(capturedAt,prior.capturedAt)<=0)) return prior;
  const baselineEstablished = !!prior?.baselineEstablished;
  const current = new Map(scan.observations.map(r=>[r.id,r]));
  const priorRecords = new Map(list(prior?.records).filter(r=>safeId(r.id)).map(r=>[r.id,r]));
  const allKeys = [...new Set([...Object.keys(EXPECTED),...priorRecords.keys(),...current.keys()])];
  const complete = scan.complete===true&&validAt(capturedAt)&&typeof snapshotId==="string"&&allKeys.length<=MAX_RECORDS;
  const keys = allKeys.slice(0,MAX_RECORDS).sort();
  const records=[], transitions=[];
  const consecutive = complete&&prior?.coverage==="COMPLETE"&&dateOrder(capturedAt,prior.capturedAt)<=MAX_GAP;
  for(const id of keys.slice(0,MAX_RECORDS)) {
    const old=priorRecords.get(id), found=current.get(id);
    const row={id,candidate:own(EXPECTED,id),expectedName:EXPECTED[id]||null,
      firstSeenAt:old?.firstSeenAt||null,lastSeenAt:old?.lastSeenAt||null,
      observedThisSweep:!!found,status:scan.conflicts.includes(id)?"CONFLICTING_DEFINITIONS":found?"CODE_VERIFIED":old?.firstSeenAt?"NOT_OBSERVED":"UNVERIFIED_CANDIDATE",
      observed:found||null,confirmed:old?.confirmed||null,pending:null};
    if(found) {
      row.firstSeenAt ||= capturedAt;
      row.lastSeenAt = capturedAt;
      if(complete) {
        if(!baselineEstablished) row.confirmed=found; // seed existing code silently
        else if(row.confirmed?.hash!==found.hash) {
          const p=old?.pending;
          if(consecutive&&p?.hash===found.hash&&p?.snapshotId===prior.snapshotId) {
            transitions.push({kind:row.confirmed?"BOOST_DEFINITION_CHANGED":"BOOST_DISCOVERED",id,
              before:row.confirmed,after:found,firstObservedAt:p.firstObservedAt,confirmedAt:capturedAt,
              firstSnapshotId:p.snapshotId,snapshotId});
            row.confirmed=found;
          } else row.pending={hash:found.hash,firstObservedAt:capturedAt,snapshotId};
        }
      }
    }
    // Missing, conflicting or partial captures reset a pending confirmation;
    // never infer deletion/disablement or alter a confirmed definition.
    records.push(row);
  }
  return {version:1,scoreNeutral:true,snapshotId,capturedAt,coverage:complete?"COMPLETE":"PARTIAL",
    scriptCount:scan.scriptCount,scannedCount:scan.scannedCount,baselineEstablished:baselineEstablished||complete,
    observedCount:current.size,conflictCount:scan.conflicts.length,candidateCount:Object.keys(EXPECTED).length,
    records,transitions,interpretation:"Public JavaScript metadata only. Newly observed does not mean newly added. No eligibility, runtime activation, multiplier or settlement verified."};
}
module.exports={EXPECTED,analyzeBoostCatalog,scanBoostBundles,observeBoostIntelligence};
