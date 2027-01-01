'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,assert,open,shot})=>{
 await open('T005');
 const failures=await p.evaluate(async()=>{
  const errors=[],baseline=JSON.stringify(A.s);
  for(const {id} of C.templateOptions)for(const mode of ['keep','add']){
   const t=await C.openTemplate(id);
   try{
    const s=C.applyForeground(A.s,t,mode);C.validateScene(s);
    if(s.actors.length!==t.actors.length+(mode==='add'?2:0))throw Error('actor count');
    if(JSON.stringify(s.background)!==JSON.stringify(A.s.background))throw Error('backdrop');
    const keys=new Set(s.actors.map(v=>v.id));
    if(keys.size!==s.actors.length)throw Error('duplicate id');
    for(const l of [...s.labels,...s.fx])if(l.bind&&!keys.has(l.bind)||l.pair&&!keys.has(l.pair))throw Error('unbound '+[l.id,l.bind,l.pair]);
    if(JSON.stringify(A.s)!==baseline)throw Error('current scene changed');
   }catch(e){errors.push([id,mode,e.message])}finally{C.releaseDetached(t)}
  }
  return errors;
 });assert.deepEqual(failures,[]);
 const click=(a,id='')=>p.locator('[data-action="'+a+'"]'+(id?'[data-val="'+id+'"]':'')+':visible').first().click();
 const idle=()=>p.waitForFunction(()=>document.getElementById('busy').hidden);
 const state=()=>p.evaluate(()=>structuredClone(A.s));
 await click('step','backgrounds');await click('backdrop','W034');await idle();
 const before=await state();
 await click('templates');await p.click('#desk-placement');await click('template-mode','keep');await shot(p,'keep-option');
 await click('apply-template','SH030');await idle();
 const merged=await state();// Foot overrides reference the replaced actors, not the backdrop.
 assert.deepEqual(merged.background,{...before.background,keptFeet:{}});
 assert.equal(merged.background.ref,'W034');
 assert.equal(merged.ref,'SH030');assert.equal(merged.duel.paintBackground,false);
 await shot(p,'keep-result');
 await click('undo');await idle();
 assert.deepEqual((await state()).background,before.background);
 await click('templates');await p.click('#desk-placement');await click('template-mode','add');await click('apply-template','T005');await idle();
 const layered=await state();assert.equal(layered.actors.length,4);assert.equal(new Set(layered.actors.map(v=>v.id)).size,4);
 assert.deepEqual(layered.actors.slice(0,2),before.actors);
 assert.equal(layered.fx.length,before.fx.length*2);
 await click('undo');await idle();assert.deepEqual((await state()).actors,before.actors);
 await p.click('#desk-more');await click('new-document');await click('begin-3d');await click('choose-world','orchard');
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10&&!A.space.frame.live);
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');await idle();
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene');
 const background=await state();
 await click('templates');await p.click('#desk-placement');await click('template-mode','keep');await click('apply-template','T005');await idle();
 const scene=await state();
 assert.deepEqual(scene.background,background.background);
 assert.deepEqual(scene.actors[0],background.actors[0]);assert.equal(scene.actors.length,3);
 await p.evaluate(async()=>{C.validateScene(A.s);await C.restore(C.serialise(A.s,true))});
 console.log('All template bindings, actual keep/add, undo and 3D stage retention passed');
});
