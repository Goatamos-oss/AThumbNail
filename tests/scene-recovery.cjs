'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('');
 await p.click('[data-action="begin-3d"]');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>{window.f=A.space;return f?.stands.length&&f?.frame?.cam.distance<10&&f.presented===f.seq});
 await p.click('#lens [data-section=orientation] summary');await p.click('#stand-flip');
 const original=await p.evaluate(()=>[JSON.stringify(f.stands),JSON.stringify(f.opt),A.s.name]);
 // The renderer has actually started when we cancel. Slow and fast systems
 // get the same test by issuing the cancel synchronously in the same task.
 await ui.choose(p,'#world-output','3840');
 await p.evaluate(()=>{
  A.run('use-view');
  document.querySelector('.space-render[open] button').click();
 });
 await p.waitForFunction(()=>A.space===f&&!f.loading&&!document.querySelector('.space-render'));
 assert.deepEqual(await p.evaluate(()=>[JSON.stringify(f.stands),JSON.stringify(f.opt),A.s.name]),original);
 assert.equal(await p.isDisabled('[data-action="space-undo"]'),false);
 await ui.choose(p,'#world-output','1280');
 await p.evaluate(()=>{
  window.workerFactory=C.makeRayWorker;
  C.makeRayWorker=()=>({render:async()=>{throw Error('export simulation')},stop(){}});
  A.run('use-view');
 });
 await p.waitForFunction(()=>document.querySelector('#find-status').textContent==='export simulation');
 assert.equal(await p.evaluate(()=>{C.makeRayWorker=window.workerFactory;return f===A.space&&!f.loading}),true);
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&A.frame?.boxes.length);
 assert.equal(await p.evaluate(()=>A.selection),'hero');
 // The selected 3D subject stays active on the canvas. Choose the background to edit framing.
 await p.evaluate(()=>A.run('select','bg'));
 const fields=async values=>p.evaluate(values=>{
  for(const [k,v] of Object.entries(values)){
   const el=document.querySelector('input[data-field="b.'+k+'"][type=range]');
   el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
  }
 },values);
 const before=await p.evaluate(()=>{const a=A.s.actors[0];return [a.x,a.y,a.size]});
 await fields({zoom:120,dx:30,dy:-34,blur:1});
 const adjusted=await p.evaluate(()=>{
  const s=A.s,b=s.background,a=s.actors[0],p=C.placedStand(b,a);
  C.validateScene(s);
  const q=C.stageProjection(b,p);
  return [[a.x,a.y,a.size],p.pin,[q.x,q.y,q.size]];
 });
 assert.notDeepEqual(adjusted[0],before);
 assert.deepEqual(adjusted[0],adjusted[1]);assert.deepEqual(adjusted[0],adjusted[2]);
 await p.evaluate(()=>A.change(()=>{const a=A.s.actors[0];a.rotation=12;a.pitch=9}));
 await fields({zoom:116});
 assert.deepEqual(await p.evaluate(()=>{const a=A.s.actors[0];return [a.rotation,a.pitch,!!C.placedStand(A.s.background,a)]}),[12,9,true]);
 const reloaded=await p.evaluate(async()=>{
  const next=await C.restore(C.serialise(A.s,true));C.validateScene(next);
  return !!C.placedStand(next.background,next.actors[0]);
 });
 assert.equal(reloaded,true);
 const pinned=await p.evaluate(()=>A.s.actors[0].x);
 await p.evaluate(()=>A.change(()=>A.s.actors[0].x+=5));
 assert.deepEqual(await p.evaluate(()=>[A.s.actors[0].x,A.s.background.view.stage.length]),[pinned,1]);
 await p.evaluate(()=>{A.run('select',A.s.actors[0].id);A.run('release-object');A.change(()=>A.s.actors[0].x+=5);A.run('select','bg')});
 const released=await p.evaluate(()=>A.s.actors[0].x);
 await fields({zoom:128});
 assert.deepEqual(await p.evaluate(()=>[A.s.actors[0].x,A.s.background.view.stage.length]),[released,0]);
 console.log('PASS 4K cancellation and export recovery · crop handles, pin, pose, keep detached layer position');
});
