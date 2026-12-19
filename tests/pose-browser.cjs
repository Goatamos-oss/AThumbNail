'use strict';
require('./editor-page.cjs')(async({p,open,shot,click,assert})=>{
 const show=async selector=>{await p.click(selector+' [data-action=pose-browser]');await ready()};
 const ready=async()=>{await p.waitForSelector('#pb-apply:enabled');await p.waitForSelector('#pb-canvas[data-ready=yes]')};
 const chosen=()=>p.locator('#pb-grid [aria-pressed=true]').getAttribute('data-pb-id');
 const current=()=>p.evaluate(()=>structuredClone(A.currentPlayer()));
 const choose=async id=>{await p.click('[data-pb-id="'+id+'"]');await ready()};
 const search=async(q,result)=>{
  await p.fill('#pb-search',q);
  await p.waitForFunction(id=>document.querySelector('#pb-grid [aria-pressed=true]')?.dataset.pbId===id,result);
  await ready();
 };
 const close=async selector=>{await p.click(selector);await p.locator('#pose-browser').waitFor({state:'detached'})};
 const blade='spa-sword_attack',find='挥剑下劈';
 await open('F001');
 const basic=await p.evaluate(async()=>{
  const clips=C.poseCatalog.filter(p=>p.clip),check=(truth,message)=>{if(!truth)throw Error(message)};
  const docs=C.emptyProject(true),src=C.blankActor(),a=docs.actors[0];
  const tools=new Set(clips.flatMap(p=>[p.kit.left,p.kit.right].filter(Boolean).map(C.poseItem)));
  await C.prepareItems([...tools]);
  for(const p of C.poseCatalog){
   const verify=condition=>check(condition,p.id+' '+p.name);
   verify(C.poseKinds[p.kind]===p.group&&C.poseChoices[p.id]===p);
   C.pickPose(a,p.id,true);C.poseKit(a,p);
   C.validateScene(docs);const pose=C.capturePose(a,p.name);
   C.applyPose(src,pose,{camera:true,grip:true});
   for(const j of Object.keys(C.joints))verify(C.actorAngles(src)[j].join()===C.actorAngles(a)[j].join());
   if(!p.clip)continue;
   verify(p.clip.count>0&&!!p.creator&&C.clips.valid(a.clipFrame)&&!p.clip.partial);
   verify(C.poseFields[p.field]&&/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[a-f0-9]{40}\//.test(C.poseSource(p)));
   verify(Object.values(C.poseRig(a).joints).every(j=>[...j.center,...j.tip].every(Number.isFinite)));
   const card=C.actorRender(a,122,C.defaultLight,false,null,false);
   verify(card.bounds.w>4&&card.bounds.h>4);
  }
  const plain=C.blankActor();C.changePose(plain,'run',false);
  check(!plain.flex,'legacy templates were migrated');
  const rig=C.blankActor();C.pickPose(rig,'emc-bend_sit');check(rig.flex.ll>0,'sitting knees');
  const team=C.teamRecipe({...C.worldTeam(),pose:rig.pose,catalogPose:true},{});
  check(C.guardActor(team).flex.ll===rig.flex.ll,'3D crowd preset');
  return {total:clips.length,unique:new Set(clips.map(C.poseSource)).size,
   kinds:Object.keys(C.poseKinds).map(kind=>C.poseCatalog.filter(p=>p.kind===kind).length),
   fields:Object.keys(C.poseFields).map(k=>clips.filter(p=>p.field===k).length)};
 });
 assert.equal(basic.total,basic.unique);assert.deepEqual(basic.fields,[52,19]);assert(basic.kinds.every(n=>n>0));
 console.log('Pose sources',basic);
 await p.evaluate(()=>A.run('action'));const old=await current();
 await show('#choices');
 await p.selectOption('#pb-field','spa');
 await search(find,blade);
 assert.match(await p.locator('#pb-source').getAttribute('href'),/\/player_animation\/sword_attack\.json$/);
 for(const v of ['suggest','eye','side','result']){
  await p.click('[data-pb-cam='+v+']');await ready();
  assert.equal(await p.getAttribute('[data-pb-cam='+v+']','aria-pressed'),'true');
 }
 await p.click('#pb-save');await p.click('[data-pb-filter=favorites]');await ready();
 assert.equal(await p.locator('.pb-card').count(),1);
 await p.check('#pb-keep');await p.check('#pb-kit');await ready();
 await p.selectOption('#pb-step','walk');
 await p.locator('#pb-phase').evaluate(e=>{e.value=90;e.dispatchEvent(new Event('change'))});
 await p.click('#pb-play');await p.waitForFunction(()=>+document.getElementById('pb-at').value>.27);
 await p.click('#pb-play');await ready();
 const frozen=Number(await p.inputValue('#pb-at'));
 await p.click('#pb-next');await ready();
 const at=Number(await p.inputValue('#pb-at'));assert(Math.abs(at-frozen-.05)<.0001);
 await shot(p,'posed-gear');
 assert.deepEqual(await current(),old);
 await close('#pb-apply');const a=await current();
 assert.equal(a.pose,blade);assert.equal(a.right,'item/diamond_sword');
 assert.equal(a.clipFrame.step,'walk');assert.equal(a.clipFrame.phase,.25);assert(Math.abs(a.clipFrame.at-at)<1e-6);
 await show('#choices');assert(Math.abs(Number(await p.inputValue('#pb-at'))-at)<1e-6);
 await close('[data-pb=close]');
 for(const k of ['yaw','pitch','roll','lensShift','perspective','x','y','size','armor'])assert.deepEqual(a[k],old[k]);
 await p.keyboard.press('Control+z');await p.waitForFunction(pose=>A.actor().pose===pose,old.pose);
 await show('#choices');await p.click('[data-pb-filter=recent]');await ready();assert.equal(await chosen(),blade);
 await p.click('#pb-motion');await p.waitForSelector('#mf-canvas[data-ready=yes]');
 await p.keyboard.press('Escape');assert.equal(await chosen(),blade);
 await p.click('[data-pb-filter=all]');await p.click('[data-pb-kind=w]');
 await choose('run');await p.click('[data-pb-cam=side]');await ready();
 await p.uncheck('#pb-keep');await ready();
 await close('#pb-apply');assert.equal((await current()).yaw,44,'inspection camera leaked');
 await click('pose-studio');await p.waitForSelector('#rig-canvas[data-ready=yes]');
 await p.click('[data-rig=browse]');await ready();await search(find,blade);await p.check('#pb-kit');await ready();
 await close('#pb-apply');await p.waitForSelector('#rig-canvas[data-ready=yes]');
 assert.equal(await p.inputValue('#rig-presets'),blade);assert.equal((await current()).pose,'run');
 await p.click('[data-rig=undo]');assert.equal(await p.inputValue('#rig-presets'),'');
 await p.click('[data-rig=redo]');await p.click('#rig-apply');
 assert.equal((await current()).right,'item/diamond_sword');assert.equal((await current()).clipFrame.id,blade);
 await p.evaluate(()=>{A.selectObject('army');A.armyTab='pose';A.step='actors';A.refresh()});
 await show('#choices');await choose('emc-bend_sit');await p.click('#pb-next');await ready();await close('#pb-apply');
 assert(await p.evaluate(()=>A.s.army.flex.ll>0&&C.guardActor(A.s.army).flex.ll>0&&A.s.army.clipFrame.at>1.2));
 await click('new-document');await click('begin-3d');await p.click('[data-action=choose-world][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.frame?.pic&&A.space?.stands.length&&A.space.seq===A.space.presented&&!A.space.loading);
 const original=await p.evaluate(()=>JSON.stringify([A.space.stands,A.space.frame.cam]));
 await show('#lens');await search(find,blade);assert(await p.locator('#pb-keep-row').isHidden());
 await p.click('[data-pb-cam=suggest]');await ready();await close('#pb-apply');
 assert.equal(await p.evaluate(()=>JSON.stringify([A.space.stands,A.space.frame.cam])),original);
 assert.equal((await current()).pose,blade);
 await p.keyboard.press('Control+z');await p.waitForFunction(id=>A.currentPlayer()?.pose!==id,blade);
 await p.evaluate(()=>localStorage.setItem('athumbnail.editor.language','en'));
 await open('F001');
 await p.evaluate(()=>A.run('action'));await show('#choices');
 await p.selectOption('#pb-field','spa');await ready();
 for(const [width,height] of [[1280,720],[390,844],[768,660]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(320);
  const info=await p.evaluate(()=>{
   const box=document.getElementById('pose-browser'),rect=document.getElementById('pb-canvas').getBoundingClientRect();
   return [box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight,rect.width,rect.height,box.innerText.match(/[\u3400-\u9fff]+/g)];
  });
  assert(info[0]<=1&&info[1]<=1&&info[2]>151&&info[3]>100,JSON.stringify({width,height,info}));
  assert(!info[4],JSON.stringify(info[4]));
  await shot(p,'pose-browser-'+width);
 }
 await close('[data-pb=close]');
 console.log('PASS Pose library cards, English, mobile, favorites, kit, nested edits and 3D camera isolation');
});
