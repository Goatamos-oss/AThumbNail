'use strict';
const ui=require('./workspace-controls.cjs');
// Open both examples through the real launcher. Save and reframe after an
// edit to ensure that the starter poses and teams are never seeded twice.
const fs=require('node:fs'),path=require('node:path');
const folder=process.env.ATH_QA_DIR,write=process.env.ATH_WRITE_REALM_CARDS==='1';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=action=>p.locator('[data-action="'+action+'"]:visible').first().click();
 const ready=()=>p.waitForFunction(()=>{
  const f=window.f=A.space;
  return f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)&&!f.frame.live;
 });
 const select=async id=>{await p.click('[data-action=choose-world][data-val="'+id+'"]');await ready()};
 const accept=async()=>{
  await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
  await p.waitForFunction(()=>!A.space&&A.s.background.view?.stage?.length&&document.getElementById('busy').hidden);
 };
 for(const [id,realm,count,team] of [['void-crossing','end',6,0],['ember-ridge','nether',4,81]]){
  await open('');
  await p.evaluate(()=>{A.close();A.run('new-document')});
  if(id==='void-crossing')await p.selectOption('#new-ratio','4:3');
  await press('begin-3d');
  await p.click('[data-action=world-group][data-val=examples]');
  if(!write){
   await p.waitForFunction(()=>Array.from(document.querySelectorAll('.source-examples img')).filter(el=>el.complete&&el.naturalWidth>0).length===2);
   await shot(p,'realm-picker');
  }
  await select(id);
  const data=await p.evaluate(()=>[f.frame.light.realm,f.stands.length,f.teams[0]?.points.length||0,
   f.draft.platformRatio||'16:9',f.sky.realm,!!document.getElementById('match-light').checked]);
  assert.deepEqual(data,[realm,count,team,id==='void-crossing'?'4:3':'16:9','auto',true]);
  assert(await p.evaluate(realm=>{
   const w=f.data.world;
   const list=realm==='end'?['end_stone','end_stone_bricks','obsidian']:['magma_block','lava','soul_soil','netherrack'];
   return list.every(name=>{
    const mat=C.paletteMaterial(name),i=w.ids[mat];
    return mat!=='stone'&&w.cells.includes(i)&&!!w.tex[i];
   });
  },realm));
  await shot(p,id+'-stage');
  if(!write&&team){
   // Detach one member using the visible preview, then go through undo
   // and redo. Both passes must keep the saved lighting row in lockstep.
   const check=async expected=>{
    await p.waitForFunction(n=>f.teams[0].points.length===n,expected);
    await ready();
    const row=await p.evaluate(()=>C.teamIrradiance(f,true)?.[f.teams[0].id]?.length);
    assert.equal(row,expected*2);
   };
   await p.click('[data-shelf=team]');await p.locator('[data-team-mode="pick"]:visible').first().click();
   await ready();await check(team);
   const xy=await p.evaluate(()=>{
    const id=f.teams[0].id;
    for(let y=430;y>160;y-=3)for(let x=230;x<1020;x+=3){
     const at=(x,y)=>f.teamHits?.at(x,y);
     const hit=at(x,y);
     if(hit?.id===id&&at(x+3,y+3)?.index===hit.index&&at(x-3,y-3)?.index===hit.index)return [x/1280,y/720];
    }
   });
   assert(xy);
   const box=await p.locator('#worldview').boundingBox();
   await p.mouse.click(box.x+xy[0]*box.width,box.y+xy[1]*box.height);await check(team-1);
   await p.keyboard.press('Control+z');await check(team);
   await p.keyboard.press('Control+y');await check(team-1);
  }else if(!write){
   await p.evaluate(async()=>{f.draft.labels.find(a=>a.id==='mob-ender-dragon').tailCurl=16;await f.render()});
   await ready();
  }
  await accept();
  const info=await p.evaluate(async write=>{
   const frame=s=>{
    const c=C.canvas(1280,720);C.validateScene(s);C.drawCover(c,s,C.images.get(s.background.file),1280);return c;
   };
   const canvas=frame(A.s),raw=canvas.toDataURL(),save=C.serialise(A.s,true);
   const s=await C.restore(save);await C.prepareActors(s);
   const same=frame(s).toDataURL()===raw;
   let card;
   if(write){
    // Export a small rendered contact sheet tile. No atlas pixels or
    // archive data are copied into the distribution.
    const tile=C.canvas(688,387),g=tile.getContext('2d');g.imageSmoothingQuality='high';
    g.drawImage(canvas,0,0,tile.width,tile.height);card=tile.toDataURL('image/webp',.91);
   }
   const ids=s.background.view.stage.map(p=>p.id);
   const type=s.background.kind;
   C.validateScene(s);
   await A.replace(s,true);
   return {raw,same,save,card,ids,type};
  },write);
  assert.equal(info.type,'scene');assert(info.same);
  if(write){
   assert.match(info.card,/^data:image\/webp;/);
   fs.writeFileSync(path.join(__dirname,'../editor/assets/',id+'.webp'),Buffer.from(info.card.split(',')[1],'base64'));
  }
  if(folder){
   fs.writeFileSync(path.join(folder,id+'-example.png'),Buffer.from(info.raw.split(',')[1],'base64'));
   fs.writeFileSync(path.join(folder,id+'-example.athumb'),JSON.stringify(info.save));
  }
  await press('space');await ready();
  const second=await p.evaluate(()=>[f.frame.light.realm,f.stands.map(p=>p.id),f.teams[0]?.points.length||0,f.draft.labels.find(l=>l.id==='mob-ender-dragon')?.tailCurl||0]);
  assert.deepEqual(second,[realm,info.ids,team?(write?team:team-1):0,team?0:(write?53:16)]);
  await p.selectOption('#realm-select','overworld');await ready();
  assert.equal(await p.evaluate(()=>C.environmentRealm(f)),'overworld');
  await p.selectOption('#realm-select','auto');await ready();
  assert.equal(await p.evaluate(()=>C.environmentRealm(f)),realm);
  console.log('PASS',id,info.ids.length,'objects;',team,'members, same PNG and edits after reframe');
 }
 await open('F047');
 const before=await p.evaluate(()=>[A.s.actors.map(a=>a.id),A.s.labels.map(a=>a.uid)]);
 await p.evaluate(()=>A.run('examples-3d'));await select('void-crossing');
 assert.deepEqual(await p.evaluate(()=>[f.draft.actors.map(a=>a.id),f.draft.labels.map(a=>a.uid)]),before);
 assert.deepEqual(await p.evaluate(()=>[f.teams.length,f.stands.length,C.environmentRealm(f)]),[0,0,'end']);
});
