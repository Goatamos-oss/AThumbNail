'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 const facts=await p.evaluate(async()=>{
  const png=color=>{
   const c=C.canvas(16,16),g=c.getContext('2d');
   if(color){g.fillStyle=color;g.fillRect(0,0,16,16)}
   return Uint8Array.from(atob(c.toDataURL().split(',')[1]),ch=>ch.charCodeAt(0));
  };
  const bytes=o=>fflate.strToU8(JSON.stringify(o)),root='assets/sample/',v={};
  const model=(name,obj)=>v[root+'models/'+name+'.json']=bytes(obj);
  const tex=(name,color)=>v[root+'textures/'+name+'.png']=png(color);
  v['sample/ignored.class']=fflate.strToU8('CLASS_MARKER');
  v['unrelated.js']=fflate.strToU8('window.modRan=true');
  v[root+'lang/zh_cn.json']=bytes({'block.sample.pillar':'测试柱','entity.sample.fox':'方块狐'});
  tex('block/red','#cd100f');tex('block/top','#00aa55');tex('block/empty','');
  tex('entity/fox','#ef7810');tex('item/badge','#5078ef');
  model('block/pillar',{parent:'minecraft:block/cube_column',textures:{side:'sample:block/red',end:'sample:block/top'}});
  model('block/stone',{parent:'minecraft:block/cube_all',textures:{all:'minecraft:block/polished_andesite'}});
  model('block/empty',{parent:'minecraft:block/cube_all',textures:{all:'sample:block/empty'}});
  model('block/cycle',{parent:'sample:block/cycle'});
  model('block/unresolved',{parent:'minecraft:block/cube_all',textures:{all:'sample:block/lost'}});
  model('item/badge',{parent:'minecraft:item/generated',textures:{layer0:'sample:item/badge'}});
  model('item/sign',{elements:[{from:[0,0,8],to:[16,16,8],faces:{
   north:{texture:'#icon'},south:{texture:'#icon'},east:{texture:'#missing'}}}],textures:{icon:'sample:item/badge'}});
  const bones=[
   {name:'body',pivot:[0,1,0],rotation:[0,15,0],cubes:[{origin:[-3,0,-3],size:[6,7,6],uv:[0,0]}]},
   {name:'head',parent:'body',pivot:[0,6,0],rotation:[9,25,0],cubes:[{origin:[-2,6,-4],size:[4,4,4],uv:[0,0]}]}];
  v[root+'geckolib/models/entity/fox.geo.json']=bytes({'minecraft:geometry':[{description:{texture_width:32,texture_height:32},bones}]});
  const file=window.fixture=new File([fflate.zipSync(v)],'demo.jar');
  const pack=await C.scanMod(file);
  const entries=pack.rows.map(row=>row.id);
  const get=(id,override)=>C.modAsset(pack,pack.rows.find(q=>q.id.endsWith('/'+id)),override);
  const mob=await get('fox.geo'),cube=await get('pillar'),sign=await get('sign'),item=await get('badge'),stone=await get('stone');
  const faces=cube.cuboids.blocks[0].slice(5);
  const atlas=C.readPixels(cube.image);
  const sample=uv=>{
   const x=Math.floor((uv[0]+uv[2])*atlas.width/32),y=Math.floor((uv[1]+uv[3])*atlas.height/32);
   const i=(x+y*atlas.width)*4;
   return Array.from(atlas.p.slice(i,i+3));
  };
  const rejected=[];
  for(const action of [()=>get('cycle'),()=>get('unresolved'),()=>get('stone','../bad'),()=>C.scanMod(new File([],'wrong.zip'))]){
   try{await action();rejected.push(false)}catch{rejected.push(true)}
  }
  return {entries,notRead:![...pack.index].some(([key])=>/class|\.js/.test(key))&&!window.modRan,
   rejected,bones:mob.cuboids.blocks.length,head:mob.cuboids.blocks[1][2],sign:sign.cuboids.blocks[0].slice(5).filter(Boolean).length,
   atlas:[sample(faces[0]),sample(faces[4])],png:!item.cuboids,vanilla:stone.image.width>0};
 });
 assert.equal(facts.entries.length,8);assert.ok(facts.notRead&&facts.png&&facts.vanilla);
 assert.ok(facts.rejected.every(Boolean));assert.equal(facts.bones,2);assert.ok(Math.abs(facts.head[1])>25);
 assert.equal(facts.sign,2);assert.deepEqual(facts.atlas,[[205,16,15],[0,170,85]]);
 await p.evaluate(()=>A.openMod(fixture));await p.waitForSelector('#mod-add:enabled');
 await shot(p,'mod-controls');await p.click('#mod-add');
 await p.waitForFunction(()=>A.s.labels.at(-1)?.id==='atlas-model');
 assert.equal(await p.evaluate(()=>A.s.labels.at(-1).id),'atlas-model');
 const press=key=>p.locator('[data-action="'+key+'"]:visible').first().click();
 await p.evaluate(()=>A.run('mod-library'));await p.fill('#mod-search','测试柱');
 await p.click('[data-model="model/sample/block/pillar"]');await p.selectOption('#mod-use','right');await p.click('#mod-add:enabled');
 // Registering the atlas awaits image decoding. A click can finish while
 // the dialog is still open. Read the saved project only after equip.
 await p.waitForFunction(()=>A.actor().right?.startsWith('file-')&&A.actor().hands.right.cuboids);
 const project=await p.evaluate(async()=>{
  const s=A.s,a=A.actor(),data=structuredClone(C.serialise(s,true));
  const restored=await C.restore(data);C.validateScene(restored);await C.prepareActors(restored);
  const layer=restored.labels.at(-1),bitmap=C.atlasImage(layer,164);
  const visible=C.readPixels(bitmap).p.some((q,i)=>i%4===3&&q>90);
  const actor=restored.actors.find(v=>v.id===a.id);
  const restoredBoth=layer.file!==actor.right&&C.images.has(layer.file)&&C.images.has(actor.right);
  const status={visible,restoredBoth,private:!/CLASS_MARKER|demo\.jar|sample:block/.test(JSON.stringify(data)),hand:actor.hands.right.cuboids?.blocks.length,files:Object.keys(data.files).length};
  C.releaseDetached(restored);return status;
 });
 assert.ok(project.visible&&project.private&&project.restoredBoth);assert.equal(project.hand,1);assert.equal(project.files,2);
 await p.evaluate(()=>A.run('mod-library'));await p.click('[data-model="model/sample/block/empty"]');
 await p.waitForSelector('#mod-info.error');assert.ok(await p.isDisabled('#mod-add'));
 await p.click('[data-model="model/sample/block/unresolved"]');await p.waitForSelector('#mod-info.error');
 await p.selectOption('#mod-tex','sample/block/top');await p.waitForSelector('#mod-add:enabled');
 await press('mod-forget');
 await p.click('#desk-more');await press('new-document');await press('begin-3d');await p.click('[data-action="choose-world"][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 await press('mod-library');await p.waitForSelector('[data-action="mod-file"]');
 await p.evaluate(()=>A.openMod(fixture));await p.waitForSelector('#mod-add:enabled');await p.click('#mod-add');
 await p.waitForFunction(()=>A.space?.draft.labels.length===1);
 const el=p.locator('#worldview'),box=await el.boundingBox();
 await p.mouse.click(box.x+box.width*.72,box.y+box.height*.80);
 await p.waitForFunction(()=>A.space?.stands.length===2&&A.space.hitBoxes.length===2);
 await shot(p,'mod-stage');await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 assert.equal(await p.evaluate(()=>{C.validateScene(A.s);return C.sceneActors(A.s).filter(a=>a.modelOnly).length}),1);
 console.log('Mod models OK · no execution · texture override · Vanilla parents · nested GEO · flat item · multi-texture atlas · cycles and blank assets · hands, 3D and save');
});
