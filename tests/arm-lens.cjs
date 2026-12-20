'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('T005');
 const audit=await p.evaluate(()=>{
  const results=[];
  for(const yaw of [0,32,180,267])for(const mirror of [true,false])for(const key of ['ra','la']){
   const a=C.blankActor(),side=key==='ra'?'right':'left';
   Object.assign(a,{yaw,mirror,pitch:-24,roll:9,perspective:62,slim:mirror,[side]:'item/diamond_sword'});
   a.angles={body:[-16,-6,7]};C.setFlex(a,key,53);
   const inspect=()=>{
    const r=C.poseRig(a),j=r.joints[key];
    const project=p=>p.map((v,i)=>i===2?v:(v-(i===1?5:0))/(1-p[2]*a.perspective/5100)+(i===1?5:0));
    const anchor=project(j.center);
    const grip=C.planMarks(a),length=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
    return {anchor:anchor.slice(0,2),distance:j.center[2],arm:length(j.center,j.hinge),item:length(grip[side+'Tip'],grip[side]),other:r.joints[key==='ra'?'la':'ra'].center.join()};
   };
   const old=inspect();C.pushArm(a,key,a);
   const q=inspect();
   const pose=C.capturePose(a,'reach'),b=C.blankActor();
   C.applyPose(b,pose,{part:'arms'});
   const diff=Math.hypot(...old.anchor.map((v,i)=>v-q.anchor[i]));
   results.push({diff,ok:q.distance-old.distance>5&&diff<.02&&Math.abs(q.arm/old.arm-1.16)<.001&&q.item>old.item&&q.other===old.other&&b[key+'Scale']===116&&JSON.stringify(b.offsets)===JSON.stringify(a.offsets)});
  }
  return results;
 });
 assert(audit.every(x=>x.ok),JSON.stringify(audit));
 const read=()=>p.evaluate(()=>JSON.stringify([A.actor().offsets?.ra||[],A.actor().raScale]));
 const before=await read();
 await p.evaluate(()=>A.run('pose-studio'));
 await p.click('#rig-editor [data-joint=ra]');
 await p.click('[data-rig=arm-push]');
 assert.equal(await p.inputValue('#rig-size-number'),'116');
 await p.click('[data-rig=undo]');assert.equal(await p.inputValue('#rig-size-number'),'100');
 await p.click('[data-rig=redo]');
 await p.click('[data-rig=side]');
 await p.click('[data-rig=camera]');
 await shot(p,'arm-lens');
 await p.click('#rig-apply');
 await p.waitForFunction(()=>A.actor().raScale===116);
 const after=await read();
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.actor().raScale===100);
 assert.equal(await read(),before);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.actor().raScale===116);
 assert.equal(await read(),after);
 const replay=await p.evaluate(async()=>{
  const p=C.serialise(A.s,true),s=await C.restore(JSON.parse(JSON.stringify(p)));
  const a=s.actors.find(v=>v.id===A.actor().id);
  const frame=[a.offsets.ra,a.raScale];a.raScale=530;
  try{C.validateScene(s);return false}catch{}
  return JSON.stringify(frame);
 });
 assert.equal(replay,after);
 await p.evaluate(()=>A.run('arm-home','ra'));
 assert.equal(await read(),'[[],100]');
 await p.evaluate(()=>A.run('arm-push','la'));
 assert.equal(await p.evaluate(()=>A.actor().laScale),116);
 await p.evaluate(()=>A.run('pose','ready'));
 assert.equal(await p.evaluate(()=>A.actor().laScale),100);
 console.log('Arm push: 16 view/hand pairs, projected shoulder, elbow/mesh grip, pose transfer, controls, undo and project restore passed');
});
