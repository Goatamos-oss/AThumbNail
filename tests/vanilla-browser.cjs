'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F056');
 const show=async()=>{
  await p.evaluate(()=>A.run('pose-browser'));await ready();
 };
 const ready=async()=>{
  await p.waitForSelector('#pb-apply:enabled');
  await p.waitForSelector('#pb-canvas[data-ready=yes]');
 };
 const close=async()=>{await p.keyboard.press('Escape');await p.waitForSelector('#pose-browser',{state:'detached'})};
 const choose=async key=>{
  await p.click('[data-pb-id="vanilla-'+key+'"]');await ready();
  assert(await p.isVisible('#pb-at'));
 };
 const apply=async()=>{await p.click('#pb-apply');await p.waitForSelector('#pose-browser',{state:'detached'})};
 const current=()=>p.evaluate(()=>A.actor());
 const step=await p.evaluate(()=>{
  const {motion:M}=C,unavailable=[];
  for(const [name] of Object.entries(M.actions)){
   const id=M.suggest(name);
   if(id&&id!=='none'&&C.texSrc(id)&&!C.tex(id))unavailable.push(id);
  }
  return {actions:Object.keys(M.actions),unavailable};
 });
 assert.deepEqual(step.unavailable,[]);
 const initial=await current();
 await show();await p.click('[data-pb-filter=vanilla]');await ready();
 assert.equal(await p.inputValue('#pb-field'),'vanilla');
 assert.equal(await p.locator('.pb-card').count(),step.actions.length+5);
 for(const id of step.actions)assert.equal(await p.locator('[data-pb-id="vanilla-'+id+'"]').count(),1,id);
 await choose('mace-walk');assert.equal(await p.inputValue('#pb-step'),'walk');
 await p.waitForSelector('[data-pb-id=vanilla-mace-walk] canvas[data-done]');
 await p.click('#pb-play');await p.waitForFunction(()=>+document.getElementById('pb-at').value>.12);
 await p.click('#pb-play');await ready();
 await p.click('#pb-next');await ready();
 await p.click('[data-pb-posture=crouch]');await ready();
 await p.click('#pb-save');await p.click('#pb-motion');
 await p.waitForSelector('#mf-canvas[data-ready=yes]');
 assert.equal(await p.inputValue('#mf-main'),'item/mace');
 assert.equal(await p.inputValue('#mf-number'),String(Math.round(80*Number(await p.inputValue('#pb-at')))));
 await p.keyboard.press('Escape');await ready();
 await shot(p,'vanilla-library');
 const expected=Math.round(80*Number(await p.inputValue('#pb-at')));
 await apply();
 const a=await current();
 assert.deepEqual([a.motionFrame.action,a.motionFrame.motion,a.motionFrame.posture,a.motionFrame.frame,a.right],['mace','walk','crouch',expected,'item/mace']);
 await show();assert.equal(await p.getAttribute('[data-pb-posture=crouch]','aria-pressed'),'true');
 assert.equal(Math.round(80*Number(await p.inputValue('#pb-at'))),expected);
 await close();
 await p.keyboard.press('Control+z');
 assert.deepEqual((await current()).pose,initial.pose);
 assert.equal((await current()).right,initial.right);
 await p.evaluate(async()=>{const a=A.actor();await C.writePersonalPose('testpose',C.capturePose(a,'我的原始姿势'))});
 await show();await p.click('[data-pb-filter=personal]');await ready();
 await p.click('[data-pb-id=personal-testpose]');assert.equal(await p.textContent('#pb-name'),'我的原始姿势');
 await p.click('[data-pb-filter=vanilla]');await choose('guard');
 await p.click('[data-pb-posture=prone]');await ready();await apply();
 assert.deepEqual([(await current()).motionFrame.posture,(await current()).left],['prone','item/shield']);
 await show();await p.click('[data-pb-filter=personal]');await ready();await apply();
 assert.equal((await current()).pose,initial.pose);assert.equal((await current()).motionFrame,undefined);
 await show();await p.click('[data-pb-filter=vanilla]');await choose('eat');
 await p.click('[data-pb-posture=crouch]');await ready();
 await p.selectOption('#pb-step','walk');await ready();
 for(const [width,height] of [[390,844],[844,390],[820,1180],[1440,900]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(140);await shot(p,'vanilla-pose-'+width);
  const summary=await p.evaluate(()=>['pose-browser','pb-canvas','pb-scroll','pb-apply'].map(id=>{
   const n=document.getElementById(id),r=n.getBoundingClientRect();return [id,r.width,r.height,r.bottom,innerHeight,n.scrollWidth-n.clientWidth];
  }));
  console.log(width,JSON.stringify(summary));
  assert(summary[0][5]<=1&&summary[1][2]>50&&summary[2][2]>40&&summary[3][3]<=height);
 }
 await apply();
 assert.equal((await current()).motionFrame.motion,'walk');
 assert.equal((await current()).motionFrame.posture,'crouch');
 assert.match((await current()).right,/apple/);
 console.log('PASS integrated vanilla playback, kit, posture, personal library, reopen, undo & responsive playback');
});
