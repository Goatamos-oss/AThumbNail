'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,assert})=>{
 const errors=[];
 p.on('pageerror',e=>errors.push(e.stack||e.message));
 await open('T005');
 const result=await p.evaluate(async()=>{
  const a=A.actor();if(!a)throw Error('Missing actor');
  A.run('actor-ink','light');
  if(a.outerWidth!==4||a.stroke!=='#ffffff')throw Error('light stroke');
  A.run('actor-ink','off');if(a.outline||a.outerWidth)throw Error('clear stroke');
  A.run('actor-ink','dark');
  if(!a.outerWidth||a.outerStroke!=='#ffffff'||!a.outline)throw Error('outer stroke');
  if(A.s.actors.length<2)A.run('add-actor');
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  A.run('link-arc');
  const fx=A.s.fx.at(-1);
  if(!fx?.pair||fx.bind===fx.pair)throw Error('Arc must have two endpoints');
  const s=structuredClone(A.s);s.fx=[fx];
  C.validateScene(s);
  const payload=JSON.stringify(C.serialise(s,true));
  const fresh=await C.restore(JSON.parse(payload),{keepPack:true});
  if(!fresh.actors.find(a=>a.outerWidth===4)||fresh.fx[0].pair!==fx.pair)throw Error('Project round trip');
  const copy=structuredClone(fresh);copy.actors[0].outerWidth=-1;
  let rejected=false;try{C.validateScene(copy)}catch{rejected=true}
  const frame=C.exportCanvas(fresh,A.background,1920);
  return {payload,rejected,frame:frame.toDataURL(),hands:[fx.anchor,fx.pairAnchor]};
 });
 const qa=process.env.ATH_QA_DIR;
 if(qa){
  fs.writeFileSync(path.join(qa,'outline-link.png'),Buffer.from(result.frame.split(',')[1],'base64'));
  fs.writeFileSync(path.join(qa,'outline-link.athumb'),result.payload);
 }
 assert(result.rejected);assert.deepEqual(errors,[]);
 console.log('PASS double outlines, paired bolt, invalid width, project restore',result.hands);
});
