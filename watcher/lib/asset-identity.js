"use strict";
const path = require("node:path");
function assetIdentity(entry) {
  return String(entry.method || "GET").toUpperCase() + " " + entry.url;
}
function indexAssets(dir, files, entries) {
  const physical = new Map(files.map(file => [path.relative(path.join(dir,"assets"),file).replace(/\\/g,"/"),file]));
  const rows = (Array.isArray(entries)?entries:[]).filter(e=>typeof e.url==="string" && typeof e.file==="string" && e.file.startsWith("assets/"));
  const counts = new Map();
  for(const e of rows) counts.set(e.file,(counts.get(e.file)||0)+1);
  const map = new Map(), ambiguous = new Set();
  for(const e of rows) {
    const key=assetIdentity(e), file=physical.get(e.file.slice(7));
    if(!file || counts.get(e.file)>1 || map.has(key)) { ambiguous.add(key); map.delete(key); continue; }
    if(!ambiguous.has(key)) map.set(key,file);
  }
  return {map,ambiguous};
}
module.exports={assetIdentity,indexAssets};
