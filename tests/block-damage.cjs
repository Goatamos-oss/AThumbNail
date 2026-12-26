'use strict';
const ui=require('./workspace-controls.cjs');
// Use real clicks on screen. A second stroke can start before the first
// worker finishes, so the brush must be able to pick its own changes.
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(60000);
 await open('');await p.click('[data-action=begin-3d]');await p.click('[data-action=choose-world][data-val=orchard]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&!f.frame.live&&!f.loading&&!f.inFlight&&f.seq===f.presented&&f.frame.buildRevision===f.blocks.version});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 const read=()=>p.evaluate(()=>{
  const view=A.$('worldview'),g=view.getContext('2d');
  const {data}=g.getImageData(Math.floor(view.width*.17),0,Math.floor(view.width*.20),Math.floor(view.height*.27));
  let hash=0;for(let i=0;i<data.length;i+=4)hash=Math.imul(hash,31)+data[i]|0;
  return hash;
 });
 const base=await p.evaluate(()=>[f.stands.length,f.draft.labels.length,JSON.stringify(f.frame.cam)]);
 const size=()=>p.evaluate(()=>f.blocks.field.size);
 const changes=()=>p.evaluate(()=>f.buildPlan);
 const action=k=>p.click('#build-inspector [data-value="'+k+'"]');
 const mat=k=>p.click('[data-add="block/'+k+'"]');
 const key=k=>p.keyboard.press(k);
 await p.click('[data-shelf=block]');
 assert(await p.isVisible('#build-inspector'));assert(!(await p.isVisible('#space-track')));
 const box=await p.locator('#worldview').boundingBox();
 const xy=(x,y)=>[box.x+box.width*x,box.y+box.height*y];
 const hit=xy(.28,.19);
 await mat('stone');await key('r');
 await p.mouse.move(...hit);await p.mouse.wheel(0,100);
 await p.waitForFunction(()=>A.$('build-distance').value==='6');
 await p.mouse.click(...hit);await ready();await p.evaluate(()=>window.priorWorld=f.data.world);await key('r');await p.mouse.click(...hit);
 assert.equal(await size(),2);await ready();
 const pair=await changes();assert.equal(pair.length,2);
 assert.equal(pair[0][5],'stone');assert.equal(pair[1][3]-pair[0][3],1);
 assert.deepEqual(await p.evaluate(()=>[f.stands.length,f.draft.labels.length,JSON.stringify(f.frame.cam)]),base);
 const stats=()=>p.evaluate(()=>({m:f.draft.labels.find(o=>o.mineHit)?.mineHit,n:f.stands.length,count:f.draft.labels.filter(o=>o.mineHit).length}));
 const dab=async()=>{await p.mouse.click(...hit);await ready()};
 const original=await read();
 const delta=await p.evaluate(()=>C.editPatch(C.editVersion(priorWorld),f.data.world)?.samples.length);
 assert(delta>=2&&delta<4096,'a single block should publish a small terrain patch');
 await action('damage');await dab();
 const small=await stats();assert.equal(small.m.step,5);assert(!small.m.noChips);assert.equal(small.n,base[0]+1);
 assert.notEqual(await read(),original);
 await p.fill('#build-step','9');await p.uncheck('#build-chips');await ready();
 const big=await stats();assert.equal(big.m.step,9);assert(big.m.noChips);assert.equal(big.count,1);
 await dab();assert.deepEqual(await stats(),big);
 const decorated=await read();assert.notEqual(decorated,original);
 await shot(p,'crack');
 await action('clear');await dab();assert.equal((await stats()).count,0);assert.equal(await read(),original);
 await key('Control+z');await ready();assert.deepEqual(await stats(),big);
 await action('erase');await dab();assert.equal((await stats()).count,0);
 await key('Control+z');await ready();assert.deepEqual(await stats(),big);
 await ui.choose(p,'#world-output','1280');
 await p.evaluate(()=>A.run('use-view'));
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&A.$('busy').hidden);
 const saved=await p.evaluate(async()=>{
  C.validateScene(A.s);const s=await C.restore(C.serialise(A.s,true)),l=s.labels.find(o=>o.mineHit);
  const ok=C.validStage(s.background.view),m=l.mineHit;
  let n=0;
  for(const change of [{step:11},{boxes:[Array(6).fill(8)]},{texture:'../private-file'},{evil:'y'},{noChips:7}]){
   if(!C.particleValid({...l,mineHit:{...m,...change}}))n++;
  }
  C.releaseDetached(s);return {ok,m,n};
 });
 assert(saved.ok);assert.equal(saved.n,5);assert.deepEqual(saved.m,big.m);
 await p.locator('[data-action=space]:visible').first().click();await ready();
 assert.deepEqual(await stats(),big);
 await p.click('[data-shelf=block]');await action('damage');await dab();
 assert.equal(await p.inputValue('#build-step'),'9');assert(!(await p.isChecked('#build-chips')));
 await key('Escape');
 await p.evaluate(()=>f.staging.choose(f.draft.labels.find(a=>a.mineHit).uid));
 await p.fill('#lens input[type=number][data-camera=stand-particleCrack]','6');
 await p.selectOption('#lens [data-setting=particleChips]','yes');
 assert.equal((await stats()).m.step,6);assert(!(await stats()).m.noChips);
 await p.click('[data-shelf=block]');await action('erase');await dab();
 assert.equal((await stats()).count,0);
 console.log('PASS 3D cracks, fragments, erase, rendering, history and project reload · delta entries',delta/2);
});
