'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await open('F001');
 const result=await p.evaluate(async()=>{
  const diff=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const ok=(test,reason)=>{if(!test)throw Error(reason)};
  const lane=C.actorLane();
  let samples=0;
  const closed=faces=>{
   const edges=new Map();
   const hash=p=>p.map(v=>Math.round(v*1e5)).join('/');
   for(const f of faces){
    const group=f.triangle?[f.p,f.p1,f.p2]:[f.p,f.p1,f.p3,f.p2];
    for(let k=0;k<group.length;k++){
     const edge=[hash(group[k]),hash(group[(k+1)%group.length])].sort().join(' ');
     edges.set(edge,(edges.get(edge)||0)+1);
    }
   }
   return [...edges.values()].every(n=>n%2===0);
  };
  try{
   for(const slim of [true,false])for(const twist of [0,41,-90])for(const value of [0,1,43,89,90,119,120]){
    const a=C.blankActor('a','rig',slim?'alex':'steve');
    Object.assign(a,{slim,pose:'calm',yaw:0,roll:0,pitch:0,armor:C.armorSet('diamond')});
    a.hands.right.twist=twist;a.hands.right.armWidth=twist?160:100;
    for(const key of ['ra','la','ll','rl'])C.setFlex(a,key,value);
    const model=C.navigationModel(a),j=C.poseRig(a).joints;
    ok(model.faces.some(f=>f.triangle)===(value>0),'bend mesh');
    for(const part of [f=>f.base,f=>f.slot==='chest',f=>f.slot==='legs',f=>f.slot==='boots'])
     ok(closed(model.faces.filter(part)),'open seam at '+[slim,twist,value]);
    ok(Math.abs(diff(j.ra.tip,j.ra.hinge)-4.5)<1e-6,'elbow pivot');
    ok(Math.abs(diff(j.rl.tip,j.rl.hinge)-5)<1e-6,'knee pivot');
    if(value){
     ok(j.ra.tip[2]>0&&j.rl.tip[2]<0,'joint direction');
     ok(model.anchors.right[2]>0,'grip did not follow forearm');
    }
    const copy=structuredClone(a);C.equipHand(copy,'right','item/diamond_sword');
    const mesh=C.navigationModel(copy);
    ok(diff(model.origin,mesh.origin)<1e-6,'weapon moved feet');
    if(value===90){
     copy.pitch=23;copy.yaw=297;
     const parallel=await C.actorRender(copy,272,C.defaultLight,false,lane,false);
     const regular=C.actorRender(copy,272,C.defaultLight,false,null,false);
     ok(parallel.img.toDataURL()===regular.img.toDataURL(),'worker output differs');
    }
    samples++;
   }
   for(const slim of [false,true])for(const mirror of [false,true]){
    for(const [x,y,z] of [[0,30,-40],[0,0,-40],[0,50,0],[65,38,-30],[90,0,65],[120,120,50],[30,180,0]]){
     const a=C.blankActor('b','test',slim?'alex':'steve');
     Object.assign(a,{slim,mirror,outer:true,pose:'calm',armor:C.armorSet('diamond')});
     for(const key of ['ra','la','ll','rl']){
      [x,y,z].forEach((v,i)=>C.setFlexAngle(a,key,i,v));
      if(mirror)C.setPoseScale(a,key+'Lower','X',125);
     }
     const m=C.navigationModel(a);
     ok(m.faces.some(f=>f.bendStrip),'missing joint strips');
     for(const key of [3,4]){
      const arm=C.navigationModel({...a,pickJoints:true}).faces.filter(q=>q.jointCode===key&&q.base);
      ok(closed(arm),'open elbow at '+[key,slim,mirror,x,y,z]);
      ok(arm.filter(q=>q.elbow&&!q.bridge).length===10,'two sealed arm segments');
      const cap=arm.filter(q=>q.elbow&&['bottom','top'].includes(q.name));
      ok(cap.length===2&&cap.every(q=>q.uv[3]===0),'elbow caps must use adjacent skin texels');
      ok(arm.every(q=>q.n.every(Number.isFinite)),'invalid elbow plane');
     }
     for(const part of [f=>f.base,f=>f.slot==='chest',f=>f.slot==='legs',f=>f.slot==='boots'])
      ok(closed(m.faces.filter(part)),'open compound seam at '+[slim,mirror,x,y,z]);
     samples++;
    }
   }
  }finally{lane.close()}
  const src=C.blankActor(),dst=C.blankActor();
  C.setFlex(src,'ra',75);C.setFlex(src,'ll',68);C.setFlex(dst,'rl',114);C.setFlex(dst,'la',26);
  const data=C.capturePose(src,'Test');C.applyPose(dst,data,{part:'arms'});
  ok(dst.flex.ra===75&&!dst.flex.la&&dst.flex.rl===114&&!dst.flex.ll,'partial pose');
  C.setFlex(dst,'ra',0);ok(data.flex.ra===75,'mutated saved pose');
  for(const flex of [null,[],{ra:'1'},{la:-1},{ll:121},{head:45},{rl:NaN}]){
   let failed=false;
   try{C.readPose({...data,flex})}catch{failed=true}
   ok(failed,'bad flex map accepted');
  }
  const s=C.emptyProject(true);
  s.actors[0].flex=data.flex;s.army.flex={rl:44};C.validateScene(s);
  const original=C.actorRender(s.actors[0],235).img.toDataURL();
  const loaded=await C.restore(C.serialise(s));C.validateScene(loaded);
  ok(C.actorRender(loaded.actors[0],235).img.toDataURL()===original&&loaded.army.flex.rl===44,'round trip');
  C.plantFeet(loaded.actors[0]);ok(!loaded.actors[0].flex.ll&&loaded.actors[0].flex.ra===75,'plant');
  return samples;
 });
 const ready=()=>p.locator('#rig-canvas[data-ready=yes]').waitFor();
 await click('pose-studio');await ready();await p.click('#rig-editor [data-joint=ra]');
 const knob=await p.evaluate(()=>{
  const a=structuredClone(A.actor());a.facing='fixed';a.disperse=0;
  const sprite=C.actorRender(a,180,{...C.lightFor(A.s.light,a),skipProjection:true});
  const {width:w,height:h,left:L,top:T}=document.querySelector('#rig-canvas').getBoundingClientRect();
  const [x,y]=C.poseViewport.screen(a,sprite,w,h,1,[0,0]).project(C.poseRig(a).joints.ra.hinge);
  return [L+x,T+y];
 });
 await p.mouse.move(...knob);await p.mouse.down();
 await p.mouse.move(knob[0]+64,knob[1],{steps:6});await p.mouse.up();await ready();
 const val=()=>p.locator('#rig-flex-number').inputValue().then(Number);
 assert.equal(await val(),64);
 await p.click('[data-rig=undo]');await ready();assert.equal(await val(),0);
 await p.click('[data-rig=redo]');await ready();assert.equal(await val(),64);
 await p.click('#rig-editor [data-joint=head]');assert(await p.locator('#rig-flex').isHidden());
 await p.click('#rig-editor [data-joint=ll]');await p.fill('#rig-flex-number','77');await p.keyboard.press('Tab');await ready();
 await shot(p,'pose-flex');
 await p.click('#rig-apply');await p.locator('#rig-editor').waitFor({state:'hidden'});
 assert.deepEqual(await p.evaluate(()=>A.actor().flex),{ra:64,ll:77});
 console.log('PASS',result,'rig variants, closed skin/armor, worker pixels, project, partial poses, UI bend and undo');
});
