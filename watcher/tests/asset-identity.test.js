const {test}=require("node:test");
const assert=require("node:assert/strict");
const {indexAssets}=require("../lib/asset-identity");
test("legacy and hashed storage use the same logical identity",()=>{
 const e={url:"https://example.com/a.js",method:"GET"};
 const a=indexAssets("/s",["/s/assets/a.js"],[{...e,file:"assets/a.js"}]);
 const b=indexAssets("/s",["/s/assets/a_hash.js"],[{...e,file:"assets/a_hash.js"}]);
 assert.deepEqual([...a.map.keys()],[...b.map.keys()]);
});
test("ambiguous legacy files are not attributed to either resource",()=>{
 const x=indexAssets("/s",["/s/assets/a.js"],["https://a.test/a.js","https://b.test/a.js"].map(url=>({url,file:"assets/a.js"})));
 assert.equal(x.map.size,0);assert.equal(x.ambiguous.size,2);
});
