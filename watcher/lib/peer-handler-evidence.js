"use strict";
// Inspect public client syntax only: no execution, no credentials or live values.
function inspectPeerHandler(source, ts = require("typescript")) {
  const sf = ts.createSourceFile("public-mining.js", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const nodes = [];
  const visit = n => { nodes.push(n); ts.forEachChild(n, visit); };
  visit(sf);
  const str = n => n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null;
  const name = n => n && (ts.isIdentifier(n) || ts.isStringLiteral(n)) ? n.text : null;
  const prop = (n, field) => n && ts.isPropertyAccessExpression(n) && n.name.text === field;
  const text = n => n?.getText(sf);
  const isFn = n => ts.isArrowFunction(n)||ts.isFunctionExpression(n)||ts.isFunctionDeclaration(n)||ts.isMethodDeclaration(n);
  const inside = (n, parent) => n.getStart(sf) >= parent.getStart(sf) && n.end <= parent.end;
  const safeName = n => typeof n === "string" && /^[A-Za-z_$][A-Za-z0-9_$]{0,31}$/.test(n);
  const safeEvent = n => typeof n === "string" && /^[A-Za-z][A-Za-z0-9_:-]{0,39}$/.test(n) && !/[a-f0-9]{16,}/i.test(n);
  const safeLabel = n => typeof n === "string" && n.length <= 64 && /^[A-Za-z0-9 .!?/:_-]+$/.test(n) && /peer|miner|mining|network|session|active|connected|connection|online|nodes/i.test(n);
  const results = [];
  for (const call of nodes.filter(n=>ts.isCallExpression(n)&&prop(n.expression,"channel")&&str(n.arguments[0])==="peersx").slice(0,3)) {
    let assignment=call.parent;
    while(assignment && !ts.isBinaryExpression(assignment) && assignment.getWidth(sf)<1000)assignment=assignment.parent;
    const receiver = assignment && ts.isBinaryExpression(assignment) && assignment.operatorToken.kind===ts.SyntaxKind.EqualsToken && inside(call,assignment.right) ? text(assignment.left) : null;
    const candidates=nodes.filter(n=>ts.isCallExpression(n)&&prop(n.expression,"on")&&str(n.arguments[0])==="broadcast"&&n.getStart(sf)>=call.getStart(sf)&&n.getStart(sf)<call.end+2500);
    for(const handler of candidates.slice(0,4)){
      const matchedReceiver=receiver!==null && text(handler.expression.expression)===receiver;
      if(!matchedReceiver)continue;
      const config=handler.arguments[1],cb=handler.arguments[2];
      if(!config||!ts.isObjectLiteralExpression(config)||!cb||!isFn(cb)||!cb.parameters.length)continue;
      const evt=config.properties.find(p=>ts.isPropertyAssignment(p)&&name(p.name)==="event");
      const event=evt?str(evt.initializer):null;
      const param=name(cb.parameters[0].name);
      if(!param)continue;
      const local=nodes.filter(n=>inside(n,cb));
      const aliases=new Set();
      for(const n of local)if(ts.isVariableDeclaration(n)&&n.initializer&&prop(n.initializer,"payload")&&text(n.initializer.expression)===param&&ts.isIdentifier(n.name))aliases.add(n.name.text);
      const isPayload=n=>aliases.has(text(n))||(prop(n,"payload")&&text(n.expression)===param);
      const fields=new Set(), setters=new Set();
      for(const n of local){
        if(ts.isPropertyAccessExpression(n)&&isPayload(n.expression)&&safeName(n.name.text))fields.add(n.name.text);
        if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.arguments.some(a=>prop(a,"peers")&&isPayload(a.expression)))setters.add(n.expression.text);
      }
      // Trace state setter to its array binding, and only report nearby public UI
      // labels—not variable names, arbitrary strings or setter inputs.
      const traces=[];
      for(const setter of setters){
        let outer=cb.parent, state=null, binding=null;
        while(outer && outer!==sf){
          if(isFn(outer)){
            const matches=nodes.filter(n=>inside(n,outer)&&ts.isVariableDeclaration(n)&&ts.isArrayBindingPattern(n.name)&&n.name.elements.length>=2&&name(n.name.elements[1].name)===setter);
            if(matches.length===1){binding=matches[0];state=name(binding.name.elements[0].name);break;}
          }
          outer=outer.parent;
        }
        const labels=new Set();
        let renderRefs=0;
        if(state&&outer&&binding){
          for(const ref of nodes.filter(n=>inside(n,outer)&&ts.isIdentifier(n)&&n.text===state&&n!==binding.name.elements[0].name)){
            // Find a compiled React render object with children using this state.
            let p=ref.parent, render=null;
            for(let depth=0;p&&p!==outer&&depth<7;depth++,p=p.parent){
              if(ts.isPropertyAssignment(p)&&name(p.name)==="children"){render=p;break;}
            }
            if(!render)continue;renderRefs++;
            let ancestor=render;
            // Ascend a bounded number of nodes to capture adjacent labels.
            for(let depth=0;ancestor.parent&&depth<5&&ancestor.parent.getWidth(sf)<=1800;depth++)ancestor=ancestor.parent;
            for(const lit of nodes.filter(n=>inside(n,ancestor)&&str(n)!==null))if(safeLabel(str(lit)))labels.add(str(lit));
          }
        }
        traces.push({setterTraceFound:!!binding,renderReferences:renderRefs,nearbyPublicLabels:[...labels].sort().slice(0,12)});
      }
      results.push({channel:"peersx",sameReceiver:true,event:safeEvent(event)?event:null,payloadPropertyNames:[...fields].sort().slice(0,40),peersStateAssignments:setters.size,uiTraces:traces});
    }
  }
  return results;
}
module.exports={inspectPeerHandler};
