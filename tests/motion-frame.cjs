'use strict';
require('./editor-page.cjs')(async({p,open,click,shot,assert})=>{
 await open('F001');
 const data=await p.evaluate(async()=>{
  const M=C.motion,keys=Object.keys(M.actions),ok=(t,m)=>{if(!t)throw Error(m)};
  const item=k=>M.suggest(k)||'none',scene=C.emptyProject(true);
  await C.prepareItems(keys.map(item));
  let samples=0;
  const sprite=a=>C.actorRender(a,180,C.defaultLight,false,null,false).img.toDataURL();
  for(const key of keys){
   for(const posture of ['stand','crouch','prone'])for(const side of ['left','right'])for(const slim of [true,false]){
    const a=scene.actors[0]=C.blankActor('hero','Test',slim?'alex':'steve');
    a[side]=item(key);a.slim=slim;
    for(const f of [0,.25,.5,.75,1]){
     const frame=Math.round(M.frames(key)*f);
     const d={...M.defaults(key),side,posture,frame,motion:'walk'};
     M.bake(a,d);
     C.validateScene(scene);
     const model=C.poseRig(a),bits=C.capturePose(a,'frame');
     ok(Object.values(model.joints).every(j=>[...j.center,...j.tip].every(Number.isFinite)),key+' points');
     ok(bits.motionFrame?.frame===d.frame&&bits.motionFrame!==d,key+' saved pose');
     ok(['pitch','yaw','roll','x','y','z','scale'].every(k=>Number.isFinite(a.hands[side][k])),key+' '+side+' invalid grip');
     ok(!a.flex&&!a.dying,key+' inherited custom deformation');
     samples++;
    }
    if(slim&&side==='left'&&posture==='stand'){
     const hand={...a.hands.left};a.yaw=207;a.roll=35;a.pitch=-30;C.fitHand(a,'left');
     ok(JSON.stringify(hand)===JSON.stringify(a.hands.left),key+' orbit moved hand');
     const target=C.blankActor();C.applyPose(target,C.capturePose(a,'reusable'));
     ok(target.motionFrame.action===key&&target.left==='none',key+' applied equipment to another player');
     C.changePose(target,'walk',false);ok(!target.motionFrame,key+' stale motion');
    }
   }
  }
  const a=scene.actors[0]=C.blankActor();
  a.yaw=0;a.pitch=0;a.right='item/golden_apple';
  const d=M.defaults('eat');M.bake(a,d);
  const pic=sprite(a),pose=JSON.stringify(C.actorAngles(a));
  ok(pic===sprite(a),'particles must be repeatable');
  M.bake(a,{...d,crumbs:false});ok(pic!==sprite(a),'missing food particles');
  M.bake(a,{...d,raise:true});ok(pose!==JSON.stringify(C.actorAngles(a)),'lift did not change pose');
  const loaded=await C.restore(C.serialise(scene));C.validateScene(loaded);
  ok(sprite(loaded.actors[0])===sprite(a),'project round trip changed frozen frame');
  const recipe=C.capturePose(a,'motion');
  for(const invalid of [false,{},null,{...d,action:'__proto__'},{...d,frame:-1},{...d,frame:12.3},{...d,side:'l'},
   {...d,frame:M.frames('eat')+1},{...d,posture:'oops'},{...d,phase:361},{...d,stride:NaN},{...d,lookX:Infinity},{...d,player:'unknown'}]){
   ok(!M.valid(invalid),'invalid motion accepted');
   let no=false;try{C.readPose({...recipe,motionFrame:invalid})}catch{no=true}
   ok(no,'invalid personal pose accepted');
  }
  const points=(key,d={})=>C.poseRig(M.bake(a,{...M.defaults(key),...d})).joints;
  const first=points('walk',{frame:0,phase:180}),second=points('walk',{frame:0});
  ok(first.rl.tip[2]>first.ll.tip[2]&&second.rl.tip[2]<second.ll.tip[2],'feet reversed');
  for(const action of keys)for(const motion of ['walk','run']){
   const d={...M.defaults(action),motion,frame:M.frames(action),phase:137};
   const begin={...d,frame:0,phase:M.cyclePhase(d,d.phase,1)};
   ok(Math.abs(M.state(d).walk-M.state(begin).walk)<1e-8,action+' gait reset at clip boundary');
  }
  const measured=points('idle',{frame:0,posture:'crouch'});
  ok(Math.abs(measured.head.center[1]-7.8)<.002&&Math.abs(measured.head.center[2]-4)<.002,'crouch anchors');
  a.right='item/shield';M.bake(a,{...M.defaults('guard'),side:'right'});
  const grip=JSON.stringify(a.hands.right);M.bake(a,M.defaults('idle'));
  ok(grip!==JSON.stringify(a.hands.right),'raised and lowered shield');
  a.right='item/bow';M.bake(a,{...M.defaults('bow'),frame:80});
  ok(C.motion.bowTexture(a,'right',a.right)==='item/bow_pulling_2'&&C.tex('item/bow_pulling_2'),'charged bow');
  a.right='item/crossbow';M.bake(a,{...M.defaults('charge'),frame:100});
  ok(C.motion.bowTexture(a,'right',a.right)==='item/crossbow_arrow'&&C.tex('item/crossbow_arrow'),'charged crossbow');
  for(const key of ['strike','mace','guard','eat']){
   a.right=M.suggest(key);
   M.bake(a,{...M.defaults(key),side:'right',posture:'prone',level:true});
   C.validateScene(scene);ok(C.poseRig(a).joints.ra.tip.every(Number.isFinite),'prone '+key);
  }
  return {samples,actions:keys.length};
 });
 console.log('Model checks',data);
 const ready=()=>p.waitForSelector('#mf-canvas[data-ready=yes]');
 const move=async(key,v)=>{await p.click('[data-move-'+key+'="'+v+'"]');await ready()};
 const frame=()=>p.locator('#mf-number').inputValue().then(Number);
 const actor=()=>p.evaluate(()=>structuredClone(A.currentPlayer()));
 const before=await actor();
 await p.evaluate(()=>A.run('actor-tab','pose'));
 await p.locator('[data-action=motion-picker]:visible').first().click();await ready();
 await move('action','mace');await move('motion','walk');await move('lead','right');
 assert.equal(await p.locator('#mf-main').inputValue(),'item/mace');
 await p.click('#mf-play');await p.waitForFunction(()=>document.querySelector('#mf-frame').value!=='5');
 await p.keyboard.press('Space');await ready();
 const pause=await frame();
 await p.waitForTimeout(170);
 assert.equal(await frame(),pause);
 await p.fill('#mf-number','2');await p.keyboard.press('Tab');await ready();
 assert.equal(await frame(),2);
 await p.click('#mf-canvas');await p.keyboard.press('ArrowRight');await ready();assert.equal(await frame(),3);
 await p.keyboard.press('Shift+ArrowRight');await ready();assert.equal(await frame(),7);
 await p.click('[data-mf=prev]');await ready();assert.equal(await frame(),6);
 await move('posture','crouch');await move('side','left');await move('view','side');
 await move('lead','right');
 assert.deepEqual(await actor(),before,'preview wrote into canvas');
 await shot(p,'motion-step');await p.click('#mf-apply');await p.waitForSelector('#motion-picker',{state:'detached'});
 const chosen=await actor();
 assert.equal(chosen.left,'item/mace');assert.equal(chosen.motionFrame.frame,6);
 assert.equal(chosen.motionFrame.posture,'crouch');assert.equal(chosen.motionFrame.motion,'walk');
 assert.equal(chosen.motionFrame.side,'left');
 for(const field of ['yaw','pitch','roll','x','y','size','skin','armor'])assert.deepEqual(chosen[field],before[field]);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.currentPlayer().motionFrame);
 assert.deepEqual((await actor()).right,before.right);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>!!A.currentPlayer().motionFrame);
 assert.deepEqual((await actor()).motionFrame,chosen.motionFrame);
 await p.evaluate(()=>A.run('motion-picker'));await ready();assert.equal(await frame(),6);
 await move('action','eat');await move('posture','prone');await p.check('#mf-level');
 await p.keyboard.press('Escape');await p.waitForSelector('#motion-picker',{state:'detached'});
 assert.deepEqual((await actor()).motionFrame,chosen.motionFrame);
 await click('pose-studio');await p.waitForSelector('#rig-canvas[data-ready=yes]');
 await p.click('[data-rig=motion]');await ready();await move('action','eat');await p.check('#mf-raise');await ready();
 await p.click('#mf-apply');await p.waitForSelector('#rig-canvas[data-ready=yes]');
 assert.deepEqual((await actor()).motionFrame,chosen.motionFrame);
 await p.click('[data-rig=undo]');await p.click('[data-rig=redo]');
 await p.click('#rig-apply');await p.waitForSelector('#rig-editor',{state:'hidden'});
 assert.equal((await actor()).motionFrame.action,'eat');
 assert.equal((await actor()).motionFrame.raise,true);
 await click('new-document');
 await p.click('[data-action=begin-3d]');await p.click('[data-action=choose-world][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space?.frame?.pic&&A.space.seq===A.space.presented&&!A.space.loading);
 const stage=await p.evaluate(()=>JSON.stringify([A.space.stands,A.space.frame.cam,A.s]));
 await p.click('#lens [data-action=motion-picker]');await ready();await move('action','guard');await move('posture','crouch');
 await shot(p,'motion-3d');await p.click('#mf-apply');await p.waitForFunction(()=>A.currentPlayer().motionFrame?.action==='guard');
 assert.equal((await actor()).left,'item/shield');
 assert.equal(await p.evaluate(()=>JSON.stringify([A.space.stands,A.space.frame.cam,A.s])),stage,'actor moved or camera changed');
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.currentPlayer()?.motionFrame);
 assert.equal(await p.evaluate(()=>!!A.space),true);
 console.log('PASS freeze a playing clip, single-step, 2D/3D history, pose studio, items and replay');
});
