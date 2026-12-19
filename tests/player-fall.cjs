'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('');await p.evaluate(()=>A.close());
 await p.click('#properties [data-id="特殊状态"] summary');await p.check('[data-field="a.dying"]');
 const panel=p.locator('#properties [data-id="特殊状态"]');
 await panel.locator('[data-frame-step="1"]').click();assert.equal(await p.evaluate(()=>A.actor().deathFrame),3);
 const freeze=await p.evaluate(async()=>{
  const k=document.querySelector('[data-clip=deathFrame] [data-frame-play]');k.click();
  await new Promise(r=>setTimeout(r,110));
  const raw=A.actor().deathFrame,next=A.previewClip.frame,copy=A.sampleScene(A.s);
  k.click();return [raw,next,copy.actors[0].deathFrame,A.actor().deathFrame,!A.previewClip];
 });
 assert(freeze[1]>=1&&freeze[1]<=20);
 assert.deepEqual(freeze,[3,freeze[1],freeze[1],freeze[1],true]);
 const animation=await p.evaluate(async()=>{
  await C.prepareItems(['item/diamond_pickaxe']);
  if(!C.tex('item/diamond_pickaxe'))throw Error('Missing hand texture');
  const a=Object.assign(C.blankActor(),{x:521,y:674,size:437,yaw:8,pitch:4,armor:C.armorSet('iron'),right:'item/diamond_pickaxe',pose:'calm',dying:true});
  const snapshots=[1,2,3,4,7,9,13,14,20].map(f=>{
   a.deathFrame=f;const m=C.navigationModel(a),s=C.actorRender(a,400);
   const points=type=>m.faces.filter(type).flatMap(q=>[q.p,q.p1,q.p2,q.p3]).map(q=>q.map((v,i)=>v-m.origin[i]));
   const bottom=Math.min(...points(q=>!q.hand&&!q.prop&&(q.base||q.slot)).map(q=>q[1]));
   return {f,angle:C.deathAngle(f),bottom,grip:s.anchors.right.map(Math.round),
    head:s.anchors.head[0]-s.anchors.feet[0],w:s.w,h:s.h};
  });
  a.deathSide='left';const m=C.actorRender(a,400),opposite=m.anchors.head[0]-m.anchors.feet[0];
  const bad=structuredClone(A.s);bad.actors[0].deathFrame=21;
  let invalid=false;try{C.validateScene(bad)}catch{invalid=true}
  return {snapshots,opposite,invalid,skin:C.hurtMix(a,{}),prop:C.hurtMix(a,{prop:true}),gear:C.hurtMix(a,{slot:'legs'})};
 });
 const {snapshots,opposite,invalid,skin,prop,gear}=animation;
 assert(snapshots.every(p=>Math.abs(p.bottom)<1e-5));assert(Math.abs(snapshots[2].angle+36)<1e-5);
 assert(snapshots[7].angle===-90&&snapshots[8].angle===-90&&snapshots[1].h>snapshots[1].w&&snapshots[7].w>snapshots[7].h);
 assert(new Set(snapshots.map(q=>q.grip.join(','))).size>5);assert(opposite<0&&snapshots[7].head>0);
 assert(invalid&&skin>0&&!prop&&!gear);
 await p.evaluate(()=>A.run('begin-3d'));
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await p.click('#lens [data-section=death] summary');
 await p.selectOption('[data-setting=dying]','yes');
 await p.click('#lens [data-clip=deathFrame] [data-frame-step="1"]');await ready();
 assert.equal(await p.evaluate(()=>f.draft.actors[0].deathFrame),3);await shot(p,'falling-player');
 await p.selectOption('[data-setting=deathSide]','left');await ready();
 const changed=await p.evaluate(()=>{
  const actor=f.draft.actors[0],v=f.frame,plan=f.motionCast.plan(v.cam,v.light,v.lamp);
  const {data}=plan;
  const glow=Array.from(data.vertices).some((n,i)=>i%9===8&&n%1>.02);
  return actor.deathSide==='left'&&glow&&!!plan.boxes.length;
 });
 assert(changed);
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view?.stage?.length);
 assert.equal(await p.evaluate(()=>A.selection),'hero');
 await p.waitForSelector('#properties [data-id="特殊状态"][open] [data-clip=deathFrame]');
 const frame=await p.evaluate(async()=>{
  const a=(await C.restore(C.serialise(A.s,true))).actors[0];return [a.dying,a.deathFrame,a.deathSide,a.deathArmor];
 });
 assert.deepEqual(frame,[true,3,'left',false]);
 console.log('Player fall, pose timing, supported surfaces, live freeze, GPU, render and project OK',frame);
});
