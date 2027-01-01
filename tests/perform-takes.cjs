'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./perform-page.cjs')(async({p,open,idle,shot,assert})=>{
 const folder=process.env.ATH_QA_DIR;
 await open('');
 const entries=['split','frost','pulse','flare','shade','flank'];
 for(const id of entries){
  if(id==='split')await p.locator('[data-action="begin-3d"]:visible').first().click();
  else await p.evaluate(()=>A.layoutActions['begin-3d']());
  await p.click('[data-action="world-group"][data-val="examples"]');
  const choices=p.locator('#world-source [data-val^="take-"]');
  assert.equal(await choices.count(),entries.length);
  if(id==='split'){
   for(const item of await choices.all())await item.scrollIntoViewIfNeeded();
   await p.waitForFunction(()=>[...document.querySelectorAll('#world-source [data-val^="take-"] img')].every(a=>a.naturalWidth>0));
   await choices.first().scrollIntoViewIfNeeded();
   await shot(p,'gallery');
  }
  await p.click('[data-val="take-'+id+'"]');
  await p.waitForFunction(()=>!!A.space||!!document.querySelector('#warn:not([hidden])'),null,{timeout:12000}).catch(async e=>{
   throw Error((await p.locator('body').innerText()).slice(-225)+' '+String(e));
  });
  await idle();
  const pre=await p.evaluate(()=>({name:A.space.draft.name,count:A.space.stands.length,scene:A.space.id}));
  assert.ok(pre.count>0);
  await shot(p,'stage-'+id);
  await p.click('#accept-view');
  await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
  const proof=await p.evaluate(async id=>{
   const s=A.s;
   const bg=await C.loadBackdrop(s);
   C.validateScene(s);
   const png=C.exportCanvas(s,bg,1920).toDataURL();
   const file=JSON.stringify(C.serialise(s,true)),r=await C.restore(JSON.parse(file));
   C.validateScene(r);await C.prepareActors(r);
   const reloaded=C.exportCanvas(r,await C.loadBackdrop(r),1920).toDataURL();
   return {same:png===reloaded,session:s.background.view.stage.length,name:s.name,fx:s.fx.length,
    layers:s.actors.length,expected:C.perform.takes[id].actors.length,baseFX:C.perform.takes[id].fx.length,
    png:png.split(',')[1],file};
  },id);
  assert.equal(proof.name,pre.name);
  assert.equal(proof.session,pre.count);
  assert.equal(proof.layers,proof.expected);
  assert.equal(proof.fx,proof.baseFX);
  assert.equal(proof.same,true);
  if(folder){
   fs.writeFileSync(path.join(folder,id+'.athumb'),proof.file);
   fs.writeFileSync(path.join(folder,id+'.png'),Buffer.from(proof.png,'base64'));
  }
  console.log('PASS',id,pre.name,pre.scene,pre.count,proof.fx,proof.same);
 }
});
