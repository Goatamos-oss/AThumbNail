'use strict';
// Browser integration tests. All remote requests have controlled fixtures.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),pkg=require('../package.json');
const digest=data=>createHash('sha256').update(data).digest('hex');
const origin='https://studio-test.invalid';
const ids=require('node:fs').readFileSync(path.join(root,'docs/TEMPLATES.md'),'utf8').match(/(?<=\|\[)[A-Z]{1,2}\d{3}(?=\])/g);
async function main(){
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const page=await b.newPage({viewport:{width:1318,height:810}}),problems=[],requests=[];
  // Exercise the full pre-Studio workflow for installations that retain Ore.
  await page.addInitScript(()=>{
   localStorage.setItem('athumbnail.editor.language','zh-CN');
   localStorage.setItem('athumbnail.appearance.v2',JSON.stringify({layout:'ore',palette:'mint'}));
  });
  const get=fn=>page.evaluate(fn);
  page.on('pageerror',e=>problems.push(e.message));
  page.setDefaultTimeout(13000);
  let handle=async r=>r.abort();
  let signedIn=true;
  await page.route(/^https?:/,async r=>{
   const url=new URL(r.request().url());
   if(url.origin===origin){
    if(url.pathname==='/api/community/session')return signedIn?r.fulfill({json:{user:{name:'TestMaker',id:1,...require('./style-fixture.cjs')()}}}):r.abort();
    if(/^\/editor\/[\w./-]+$/.test(url.pathname))return r.fulfill({path:path.join(root,url.pathname)});
    return r.abort();
   }
   requests.push(url.href);return handle(r);
  });
  const action=(a,v='')=>page.locator('[data-action="'+a+'"]'+(v?'[data-val="'+v+'"]':'')+':visible').first();
  const idle=async()=>{
   await page.locator('#steps button').first().waitFor();await page.locator('#busy').waitFor({state:'hidden'});
   await get(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
  };
  const click=async(a,v)=>{await action(a,v).click();await idle()};
  const open=async id=>{await page.goto(origin+'/editor/index.html#'+id);await idle();await get(()=>{window.C=window.CoverStudio;window.A=C.app})};
  const {resources,files:allowed,players}=require('../tools/vanilla-cache.cjs');
  handle=resources;
  await open('F056');
  assert.equal(await get(()=>C.pack.version),'26.2');
  assert.equal(await get(()=>C.vanilla.missing().length),0);
  assert.equal(await get(()=>C.skinStyles.length),players.length+10);
  assert.equal(await get(()=>C.skinInfo('frostbound').name),'雪原骑手');
  assert.deepEqual(await get(()=>C.vanilla.players.map(p=>[p.name,p.uuid,p.hash,p.slim])),JSON.parse(JSON.stringify(players)));
  const appearances=await get(()=>C.vanilla.players.map(p=>C.texSrc('player/'+p.id)));
  for(const [i,src] of appearances.entries())assert.equal(digest(Buffer.from(src.split(',')[1],'base64')),players[i][2].padStart(64,'0'));
  for(const ver of ['26.3','1.21.11','26.2']){
   assert.ok(await page.evaluate(async ver=>{
    await C.selectPack(ver);
    const oak=C.tex('entity/shield/shield_base_nopattern'),a=C.template('T005').actors[1];
    return C.pack.version===ver&&oak?.width===64&&C.shieldTexture(a)===oak&&C.shieldTexture({...a,shield:'#e321ff'})===oak&&
     C.shieldTexture({...a,shieldPattern:'circle',shield:'#aa5555'})!==oak&&
     C.shieldTexture({...a,shieldPattern:'plain'})!==oak&&
     C.tex('entity/equipment/humanoid/diamond')?.width===64&&C.tex('entity/equipment/humanoid_leggings/netherite')?.height===32;
   },ver),'Missing Vanilla textures '+ver);
   const materialErrors=await get(()=>{
    const errors=[];
    const hasPixels=c=>c&&C.readPixels(c).p.some((v,i)=>i%4===3&&v>42);
    for(const key of [...C.mobTiles,'entity/end_crystal/end_crystal','entity/equipment/wings/elytra','item/netherite_helmet','item/netherite_boots']){
     if(C.pack.version==='1.21.11'&&key.startsWith('entity/sulfur_cube/'))continue;
     if(!C.tex(key))errors.push('missing '+key);
    }
    if(Object.keys(C.mobs).length!==91||new Set(C.mobFilter()).size!==91)errors.push('entity count');
    for(const id of Object.keys(C.mobs)){
     if(C.pack.version==='1.21.11'&&id==='mob-sulfur-cube'){if(C.mobAvailable(id))errors.push('unexpected sulfur cube');continue}
     const render=o=>C.labelImage(C.labelLayer(id,{phase:23,...o}),121);
     const fingerprint=im=>{
      const px=C.readPixels(im).p;
      let hash=0;
      for(let i=0;i<px.length;i++)hash=(Math.imul(hash,31)+px[i])|0;
      return hash;
     };
     const base=fingerprint(render({}));
     for(const mobLook of Object.keys(C.mobLooks(id))){
      const img=render({mobLook});
      if(!hasPixels(img)||mobLook!=='classic'&&fingerprint(img)===base)errors.push([id,mobLook]);
     }
     for(const mobPose of Object.keys(C.mobMoves(id))){
      const img=render({mobPose,mobYaw:324,mobPitch:12});
      if(!hasPixels(img))errors.push([id,mobPose]);
     }
    }
    {
     const wall=C.template('T031'),trio=C.template('T046');
     if(wall.actors.length!==2||wall.actors[0].skin!=='airokun-classic'||wall.actors[1].skin!=='flowtives'||
        wall.actors.some(a=>Math.abs(a.yaw-180)>45)||wall.actors[0].right==='none'||wall.actors[1].left==='none')errors.push('T031 rear pair');
     const ghasts=trio.labels.filter(l=>l.id==='mob-happy-ghast'),phantoms=trio.labels.filter(l=>l.id==='mob-phantom');
     if(trio.actors.map(a=>a.skin).join()!=='flowtives,fruitberries,feinberg'||trio.actors.some(a=>a.elytra)||
        ghasts.length!==4||ghasts.some(l=>!l.behindCrowd||!l.behind||l.riders!==2||!l.goggles||!l.harness)||
        phantoms.length!==5||phantoms.some(l=>l.behindCrowd||!l.behind||!l.eyeLight))errors.push('T046 scene depth and identities');
     for(const [layer,changes] of [[ghasts[0],{riders:0}],[{...ghasts[0],riders:0},{goggles:'raised'}],[phantoms[0],{phase:7}],[phantoms[0],{eyeLight:0}]]){
      const render=o=>C.labelPNG({...layer,...o},154).toDataURL();
      if(render({})===render(changes))errors.push(['flight variants',changes]);
     }
    }
    {
     const duel=C.template('T034'),cube=duel.labels.find(l=>l.id==='floating-crystal');
     const turn=crystalPhase=>C.labelPNG({...cube,crystalPhase},176);
     if(!hasPixels(turn(16))||turn(16).toDataURL()===turn(98).toDataURL()||
       duel.actors[1].skin!=='marlowww'||!duel.actors[1].shadowDrop)errors.push('T034 rotation, player and shadow');
     const a=C.template('SH030').actors[1];
     const panel=h=>{
      a.hands.left.shieldHeight=h;
      return C.actorRender(a,330,{...C.defaultLight,skipProjection:true}).img.toDataURL();
     };
     if(a.shieldPattern!=='gem'||panel(57)===panel(100))errors.push('SH030 shield proportions');
    }
    // One orange/yellow eye on either side of the nose. Check every row
    // to catch slices copied from the wrong column in a Vanilla atlas.
    {
     const d=C.labelLayer('mob-magma',{mobPitch:0,mobYaw:0,mobPose:'idle',exposure:126});
     const {p,width:w,height:h}=C.readPixels(C.labelPNG(d,154));
     for(const f of [.25,.5,.74]){
      const strips=[];
      for(let y=0;y<h;y++){
       const k=(y*w+Math.floor(w*f))*4;
       const shade=p[k]>118?(p[k+1]>160?'yellow':'orange'):'dark';
       if(strips.at(-1)!==shade)strips.push(shade);
      }
      if(strips.join('/')!==(f===.5?'dark':'dark/orange/yellow/dark'))errors.push(['magma',f,strips]);
     }
    }
    // Transparent gaps on the outside are valid. The center of the torso
    // and the paired leg columns must be solid over the entire UV run.
    for(const yaw of [0,180,34,90,295]){
     const d=C.labelLayer('mob-enderman',{mobYaw:yaw,mobPitch:6,mobPose:yaw%180?'dash':'idle',phase:24});
     const {p,width:w,height:h}=C.readPixels(C.labelPNG(d,150));
     for(let y=Math.ceil(.042*h);y<h*.944;y++){
      const alpha=x=>p[(y*w+Math.floor(x*w))*4+3];
      if(yaw%180===0&&((y<h*.38&&!alpha(.5))||(y>h*.42&&(!alpha(.34)||!alpha(.66)))||
          (y>h*.22&&y<h*.69&&(!alpha(.09)||!alpha(.91))))){
       errors.push('enderman '+yaw+' missing torso or limbs at row '+y);break;
      }
      if(!p.subarray(y*w*4,(y+1)*w*4).some((v,i)=>i%4===3&&v>60)){
       errors.push('enderman '+yaw+' empty row '+y);break;
      }
     }
    }
    for(const f of C.fx.filter(e=>e.tiles)){
     const layer=C.fxLayer(f.id);
     if(!f.tiles.every(t=>C.tex('particle/'+t))||!hasPixels(C.effectImage(layer,297)))errors.push(f.id);
    }
    const s=C.template('T012'),l=s.labels.find(v=>v.id==='lifewall');
    if(l?.icon!=='hardcore'||l.rows!==2||l.cols!==10||l.fill!==20||!l.behind)errors.push('T012 lost the hardcore wall');
    else{
     const sample=C.canvas(9),ctx=sample.getContext('2d');
     for(const key of ['container_hardcore','hardcore_full'])ctx.drawImage(C.tex(C.hudHeart+key).image,0,0,9,9);
     const ref=C.readPixels(sample).p,wall=C.readPixels(C.labelImage(l));
     // Independent of the outer frame, compare all 20 cores to the pack.
     for(let i=0;i<20;i++){
      let bad=false;
      for(let v=1;v<8;v++)for(let u=1;u<8;u++)for(let ch=0;ch<4;ch++){
       const x=i%10*16+u*2,y=Math.floor(i/10)*18+v*2;
       if(wall.p[(y*wall.width+x)*4+ch]!==ref[(v*9+u)*4+ch])bad=true;
      }
      if(bad)errors.push('T012 heart '+i);
     }
    }
    return errors;
   });
   assert.deepEqual(materialErrors,[],ver+' entity, heart and particle atlases');
  }
  const capes=await get(async()=>{
   const list=Object.keys(C.vanilla.capes);
   const checks=await Promise.all(list.map(async id=>{
    const texture=await C.vanilla.loadCape(id);
    return texture.width===64&&texture.height===32&&C.capeTexture({cape:id})===texture;
   }));
   const s=C.template('T028'),a=s.actors[0];
   if(a.cape!=='number'||!C.capeTexture(a))return false;
   const y=C.actorRender(a,280,C.defaultLight).img.toDataURL();
   a.capeSwing+=35;
   if(y===C.actorRender(a,280,C.defaultLight).img.toDataURL())return false;
   a.cape=await C.registerImage(C.capeTexture(a).image.toDataURL(),'cape');
   const clone=await C.restore(structuredClone(C.serialise(s,true)));
   const ok=clone.actors[0].cape!==a.cape&&C.capeTexture(a).width===C.capeTexture(clone.actors[0]).width;
   C.releaseDetached(s);C.releaseDetached(clone);
   return list.length===10&&checks.every(Boolean)&&ok;
  });
  assert.ok(capes,'Java capes and uploaded capes must survive a save and reload');
  assert.deepEqual([...new Set(requests)].sort(),[...allowed.keys()].sort());
  requests.length=0;handle=r=>r.abort();
  signedIn=false;await page.reload();
  await page.locator('dialog[open]').first().waitFor();
  assert.equal(await get(()=>window.athAccess.allowed),false);
  signedIn=true;await page.reload();await idle();
  await page.context().setOffline(true);
  await get(()=>{window.C=window.CoverStudio;window.A=C.app});
  assert.equal(await get(()=>C.vanilla.missing().length),0);
  assert.ok(await get(async()=>{await C.vanilla.load('26.3');await C.vanilla.load('1.21.11');return C.vanilla.storage}));
  await get(()=>Promise.all(Object.keys(C.vanilla.capes).map(id=>C.vanilla.loadCape(id))).then(()=>true));
  assert.deepEqual(requests,[],'Cached packs should work during a network interruption');
  await page.context().setOffline(false);
  console.log('Vanilla packs, player SHA-256, shield patterns, equipment atlases and offline startup lock passed');
  assert.equal(await get(()=>C.version),pkg.version);
  assert.ok(await get(async()=>{
   const s=C.template('T005'),d=JSON.parse(JSON.stringify(C.serialise(s,true)));
   delete d.skinProfiles;
   const a=d.project.actors[1];Object.assign(a,{skin:'theobald',shieldPattern:'bars',shield:'#ab6c32',shieldInk:'#845928'});
   const saved=await C.restore(d),owner=saved.actors[1];
   if(owner.skin!=='theobaldthebird'||owner.shieldPattern!=='vanilla'||C.shieldTexture(owner)!==C.tex('entity/shield/shield_base_nopattern'))return false;
   owner.shieldPattern='bars';
   const customized=await C.restore(JSON.parse(JSON.stringify(C.serialise(saved,true))));
   return customized.actors[1].shieldPattern==='bars';
  }),'Legacy T005 and intentional custom shield must round-trip correctly');
  assert.ok(await get(()=>{
   const s=C.template('P001'),v=s.army,rows=C.formation(v);
   const facing=m=>Math.sin(m.direction*Math.PI/180)*(v.x-m.x)>0;
   return v.show&&v.shape==='clash'&&rows.length>100&&rows.some(a=>a.side===1)&&rows.some(a=>a.side===-1)&&rows.every(facing)&&
     s.actors[0].yaw>40&&s.actors[1].yaw>235&&s.actors[1].mirror&&s.fx.some(f=>!f.behind);
  }),'P001 must have two distinct armies facing each other');
  assert.ok(await get(async()=>{
   const s=C.template('T012'),old=C.serialise(s,true),l=s.labels[0];delete old.skinProfiles;
   Object.assign(l,{id:'mythwall',icon:'normal',x:640,y:146,width:1277,opacity:70,wide:true});delete l.lineStep;
   const restored=await C.restore(old);l.x++;
   if(restored.labels[0].icon!=='hardcore'||(await C.restore(old)).labels[0].icon!=='normal')return false;
   const f=C.fxLayer('mc-enchanted_hit',{seed:234,distribution:'trail',particleSize:147,amount:128});
   s.fx=[f];s.labels.push(C.labelLayer('mob-enderman',{mobYaw:285,mobPose:'dash',phase:62}));
   const copy=await C.restore(JSON.parse(JSON.stringify(C.serialise(s,true))));
   const hash=d=>C.effectImage(d,472).toDataURL();
   const pose=l=>C.labelPNG(l,170).toDataURL();
   return hash(copy.fx[0])===hash(f)&&hash({...f,seed:144})!==hash(f)&&hash({...f,distribution:'ring'})!==hash(f)&&
    pose(s.labels.at(-1))===pose(copy.labels.at(-1))&&pose({...copy.labels.at(-1),phase:82})!==pose(s.labels.at(-1));
  }),'T012 legacy wall, mob poses and Vanilla particles must round-trip');
  console.log('Enderman, mob poses, Hardcore wall, legacy drafts and particle checks passed');
  assert.ok(await get(async()=>{
   const s=C.template('P048'),d=s.labels.find(v=>v.id==='cave-mob');
   if(!(Math.cos(d.mobYaw*Math.PI/180)>0.90&&Math.abs(d.mobPitch)<=5&&!(d.headTurn||0)))return false;
   if(d.mobState!=='flash'||d.mobTint<30||d.mobTint>80||d.opacity!==100||C.labelLayer('cave-mob').mobState!=='idle')return false;
   const src=v=>{const c=C.labelImage({...d,mobTint:v},252);return c.getContext('2d').getImageData(0,0,c.width,c.height).data};
   const dim=src(0),pale=src(d.mobTint),white=src(100);let changed=0;
   for(let i=0;i<dim.length;i+=4){
    if(dim[i+3]!==pale[i+3]||dim[i+3]!==white[i+3])return false;
    if(!dim[i+3])continue;
    for(let k=i;k<i+3;k++)if(dim[k]>pale[k]||white[k]!==255)return false;
    if(pale[i]>dim[i]+40)changed++;
   }
   if(changed<5000)return false;
   const old=C.serialise(s,true);
   if((await C.restore(old)).labels[0].mobTint!==d.mobTint)return false;
   delete old.skinProfiles;delete d.mobState;delete d.mobTint;
   Object.assign(d,{x:1148,y:626,width:277,angle:-8});
   const legacy=await C.restore(old);d.y++;
   if(legacy.labels[0].mobState!=='flash'||(await C.restore(old)).labels[0].mobState!=='idle')return false;
   d.mobTint=110;try{await C.restore(old);return false}catch{}
   return true;
  }),'P048 must face the camera, flash must lighten only the opaque texels and leave a custom creeper alone');
  console.log('Creeper flash, alpha, state validation and legacy placement passed');
  // A synthetic colour swatch and two prisms exercise the pack reader.
  // Neither the test nor the app includes any server-pack assets.
  const beforeModels=requests.length;
  const modelCase=await get(async()=>{
   const problems=[];
   const solid=C.canvas(4,8),g=solid.getContext('2d');
   g.fillStyle='#ffcc22';g.fillRect(0,0,4,4);g.fillStyle='#5144ff';g.fillRect(0,4,4,4);
   const png=new Uint8Array(await (await C.toBlob(solid)).arrayBuffer());
   const faces=Object.fromEntries(['north','south','west','east','up','down'].map((k,i)=>[k,{texture:'#swatch',uv:[0,0,16,16],rotation:i%4*90}]));
   const json=obj=>fflate.strToU8(JSON.stringify(obj));
   const root='assets/example/models/item/',prefix='model/example/item/';
   const files={
    [root+'prism.json']:json({elements:[
     {from:[6,2,6],to:[10,14,10],faces,rotation:{origin:[8,8,8],axis:'x',angle:22.5,rescale:true}},
     {from:[0,13,6],to:[12,16,9],faces}],textures:{swatch:'#paint'}}),
    [root+'sample.json']:json({parent:'example:item/prism',textures:{paint:'example:item/paint'}}),
    [root+'layer.json']:json({parent:'minecraft:item/generated',textures:{layer0:'example:item/paint'}}),
    [root+'loop.json']:json({parent:'example:item/loop'}),
    [root+'outside.json']:json({parent:'example:item/prism',textures:{paint:'https://invalid.example/paint.png'}}),
    [root+'huge.json']:json({elements:[{from:[0,1,0],to:[65536,2,2],faces}]}),
    [root+'../oops.json']:json({}),
    'assets/example/textures/item/paint.png':png,
    'assets/example/textures/item/paint.png.mcmeta':json({animation:{frames:[1,0]}}),
    'assets/civilization/models/item/tools/midas_sword/normal.json':json({parent:'example:item/sample'})
   };
   const file=new Blob([fflate.zipSync(files)]),lib=await C.readModelPack(file);
   const downloads='downloads/12345678-1234-5678-abcd-123456789abc/';
   const candidate=(path,when,entries)=>{
    const f=new File([fflate.zipSync(entries)],'0'.repeat(40),{lastModified:when});
    Object.defineProperty(f,'webkitRelativePath',{value:path+f.name});
    return f;
   };
   const hoplite={...files,'pack.mcmeta':json({pack:{}}),
     'assets/civilization/models/item/glider/hoplite/normal.json':json({})};
   const latest=candidate(downloads,40,hoplite),older=candidate('server-resource-packs/',10,hoplite);
   const all=[older,latest,candidate('backups/',60,hoplite),candidate(downloads,50,files)];
   if(await C.findHopliteFile(all)!==latest||await C.findHopliteFile([older])!==older||
      await C.findHopliteFile(all,()=>false)!==null)problems.push('isolated launcher cache');
   if(!lib.hoplite||lib.ids.some(k=>k.includes('..')))problems.push('pack index');
   lib.auto=true;
   await C.useModelLibrary(lib);
   const a=await C.loadModel(prefix+'sample');
   if(C.templateOptions.filter(x=>C.hasModelFit(x.id)).map(x=>x.id).sort().join()!=='T046,T085,T094')problems.push('model fit ids');
   if(a.parts.length!==2||a.parts[0].sides.length!==6||a.parts[0].sides[0].src.p[2]!==255)problems.push('UV, parent or first frame');
   if(!(await C.loadModel(prefix+'layer')).sprite||!C.extrudedItem(prefix+'layer')||C.extrudedItem(prefix+'sample'))problems.push('sprite');
   const pixel=C.blankActor();
   C.equipHand(pixel,'right',prefix+'layer');
   const normal=C.actorRender(pixel,172).img.toDataURL();
   C.itemLook(pixel,'right',true);
   if(pixel.hands.right.depth===100||C.actorRender(pixel,172).img.toDataURL()===normal)problems.push('local depth');
   for(const invalid of ['loop','outside','huge','../oops']){
    try{await C.loadModel(prefix+invalid);problems.push(invalid)}catch{}
   }
   const hero=Object.assign(C.blankActor(),{unit:true,modelOnly:true,right:prefix+'sample',pitch:0,yaw:0});
   const icons=new Set([0,90,180,270].map(yaw=>C.actorRender({...hero,yaw},160).img.toDataURL()));
   if(icons.size<3)problems.push('3D rotation');
   const scene=C.template('T094');
   await C.preferLocalModels(scene);
   const [first,second]=scene.actors,key=C.hopliteRoot+'midas_sword/normal';
   if(first.right!==key||second.right!=='item/diamond_sword'||first.hands.right.auto||first.hands.right.scale!==90)problems.push('T094 model fit');
   first.hands.right.roll=67;
   C.setSkin(first,{skin:'steve',slim:false,outer:true});
   if(first.brim||first.uniform||first.right!==key||first.armor.chest!=='diamond')problems.push('skin');
   const copy=structuredClone(scene);
   copy.actors[0].left='item/diamond';copy.actors[0].x=773;
   if(C.restoreVanillaHands(copy)!==1||copy.actors[0].right!=='item/golden_sword'||
     copy.actors[0].skin!=='steve'||copy.actors[0].left!=='item/diamond'||copy.actors[0].x!==773)problems.push('restore vanilla');
   const saved=JSON.stringify(C.serialise(scene,true));
   if(saved.includes('prism')||saved.includes('paint.png')||saved.includes('data:image'))problems.push('pack leaked into project');
   await C.useModelLibrary(null);
   const restored=await C.restore(JSON.parse(saved));
   if(C.missingModels(restored)[0]!==key||C.missingModels(restored,'background').length||restored.actors[0].right!==key)problems.push('missing pack');
   await C.useModelLibrary(lib);
   await C.prepareActors(restored);
   if(C.missingModels(restored).length||restored.actors[0].hands.right.roll!==67)problems.push('relink');
   return {problems,bytes:Array.from(new Uint8Array(await file.arrayBuffer()))};
  });
  assert.deepEqual(modelCase.problems,[]);
  assert.equal(requests.length,beforeModels);
  await get(()=>C.useModelLibrary(null));
  await click('apply-template','T094');
  await click('local-models');
  const dialog=page.waitForEvent('filechooser');
  await action('model-file').click();
  await (await dialog).setFiles({name:'fixture.zip',mimeType:'application/zip',buffer:Buffer.from(modelCase.bytes)});
  await page.locator('#model-query').fill('金剑');
  await page.locator('[data-action=choose-model]').first().waitFor();
  assert.equal(await page.locator('[data-action=choose-model]').count(),1);
  await page.locator('[data-action=choose-model][data-geometry="立体模型"]').waitFor();
  await click('model-apply');
  await page.locator('#modal').waitFor({state:'hidden'});
  assert.ok(await get(()=>C.isLocalModel(A.s.actors[0].right)&&C.missingModels(A.s).length===0));
  await click('undo');
  assert.equal(await get(()=>A.s.actors[0].right),'item/golden_sword');
  await click('redo');
  assert.ok(await get(()=>C.isLocalModel(A.s.actors[0].right)));
  await click('local-models');await click('model-vanilla');
  assert.equal(await get(()=>A.s.actors[0].right),'item/golden_sword');
  await click('undo');assert.ok(await get(()=>C.isLocalModel(A.s.actors[0].right)));
  await click('local-models');await click('model-remove');await click('model-clear');
  await action('model-file').waitFor();await click('close');
  assert.equal(await get(()=>C.missingModels(A.s).length),1);
  await click('export');
  assert.match(await page.locator('#out-models').innerText(),/Midas/);
  await click('close');await click('undo');
  console.log('Local pack import, 3D model faces, isolation, search, undo, removal and relinking passed');
  const host=fs.readFileSync(path.join(root,'windows/AThumbNail.cs'),'utf8');
  assert.equal(await get(()=>C.windowsRevision),pkg.windowsRevision);
  assert.ok(host.includes('AssemblyFileVersion("'+pkg.version+'.'+pkg.windowsRevision+'")'));
  assert.equal(await get(()=>C.references.length),100);
  assert.equal(await get(()=>new Set(C.references.map(r=>r.videoId)).size),100);
  assert.deepEqual(await get(()=>C.templateOptions.map(d=>d.id)),ids);
  assert.equal(await get(()=>Object.keys(C.local.cards).length),100);
  assert.equal(await get(()=>C.local.plates.length),70);
  assert.equal(await get(()=>C.buildings.length),16);
  assert.ok((await get(()=>C.fx.length))>80);
  assert.ok((await get(()=>C.labels.length))>125);
  assert.equal((await get(()=>C.labels.some(v=>C.fxById[v.id]))),false);
  for(const group of await get(()=>C.templateGroups)){
   await click('template-group',group);assert.equal(await page.locator('.template-card').count(),({'PVP 对决':24,'军团阵列':10,'建筑探索':16,'人物剧情':23,'挑战对比':27})[group]);
  }
  await page.locator('.template-filter button').first().click();
  await page.locator('#query').fill('Jaden-MAN');
  assert.equal(await page.locator('.template-card').count(),10);
  await page.locator('#query').fill('F056');
  assert.equal(await page.locator('.template-card').count(),1);
  await page.locator('#query').fill('');
  assert.equal(await page.locator('.template-card').count(),100);
  await click('favorite','P048');await click('favorites-only');
  assert.equal(await page.locator('.template-card').count(),1);
  await click('apply-template','P048');await click('all-templates');
  await click('select',await get(()=>A.s.labels[0].uid));
  const reaction=page.locator('select[data-field="o.mobState"]');
  assert.equal(await reaction.inputValue(),'flash');
  await reaction.selectOption('idle');await idle();
  assert.equal(await get(()=>A.s.labels[0].mobState),'idle');
  assert.equal(await page.locator('[data-field="o.mobTint"]').count(),0);
  await click('undo');assert.equal(await get(()=>A.s.labels[0].mobState),'flash');
  await click('templates');
  await get(async()=>{
   const skin=await C.registerImage(C.texSrc('entity/player/wide/steve'),'skin');
   A.change(()=>Object.assign(A.s.actors[0],{skin,player:'Test_Player',slim:false}));
  });
  await click('variants');
  await page.locator('#variant-name').fill('A · 原作');
  await click('save-variant');await action('compare-variant').waitFor();
  const localId=await get(async()=>(await C.variantIndex())[0].id);
  await click('close');
  await page.locator('#keep-skin').check();await click('apply-template','F056');
  assert.deepEqual(await get(()=>[A.actor().skin.startsWith('file-'),A.s.labels.find(l=>l.playerName).text,A.s.actors[1].skin]),[true,'Test_Player','clownpierce']);
  await page.locator('#keep-skin').uncheck();await click('apply-template','P001');
  const unchanged=await get(()=>JSON.stringify(A.s));
  await click('variants');await click('compare-variant',localId);await page.locator('#variant-divider').waitFor();
  await page.locator('#variant-divider').press('ArrowRight');
  assert.equal(await page.locator('#variant-divider').inputValue(),'51');
  assert.equal(await get(()=>JSON.stringify(A.s)),unchanged);
  await click('open-variant',localId);
  await page.waitForFunction(()=>A.s.name==='A · 原作');
  assert.ok(await get(()=>A.s.ref==='P048'&&A.actor().player==='Test_Player'&&C.images.has(A.actor().skin)));
  await click('undo');assert.equal(await get(()=>A.s.ref),'P001');
  // Export two different snapshots through the actual dialog. Inspect the
  // resulting pixels and filenames instead of assuming download() succeeded.
  await click('export');
  await page.locator('#out-format').selectOption('webp');
  await page.locator('#out-type').selectOption('people');
  assert.deepEqual(await get(()=>[A.readOutput().format,document.getElementById('out-format').disabled]),['png',true]);
  await page.locator('#out-type').selectOption('cover');
  assert.equal(await get(()=>A.readOutput().format),'webp');
  assert.ok(await get(async()=>{
   const c=C.exportCanvas(A.s,A.background,1280,'cover');
   const b=await C.encodeExport(c,{format:'webp',limit:130000});
   const img=await createImageBitmap(b);
   const valid=b.type==='image/webp'&&b.size<=130000&&img.width===1280&&img.height===720;
   img.close();
   try{await C.encodeExport(c,{format:'jpeg',limit:10});return false}catch(e){if(!e.message.includes('分辨率'))return false}
   try{await C.encodeExport(c,{format:'png',limit:0},()=>true);return false}catch(e){return valid&&e.name==='AbortError'}
  }));
  await click('close');
  await click('variants');await page.locator('#variant-name').fill('B · 比较');
  await click('save-variant');
  await page.locator('#variant-list [data-action="compare-variant"]').nth(1).waitFor();
  const other=await get(async()=>(await C.variantIndex()).find(r=>r.name==='B · 比较').id);
  const preserved=await get(()=>{
   window.savedDownload=C.download;
   C.download=(blob,name)=>{window.batchFile={blob,name}};
   return JSON.stringify([A.s,C.pack.version,A.selection]);
  });
  await click('batch-settings');await click('batch-none');
  assert.ok(await action('batch-render').isDisabled());
  await click('batch-all');
  await page.locator('#out-format').selectOption('jpeg');
  await page.locator('#out-cap').selectOption('500000');
  const started=Date.now();
  await click('batch-render');
  await page.waitForFunction(()=>!!window.batchFile&&!A.originalPack);
  console.log('Two 1080p JPEGs and ZIP ready in '+(Date.now()-started)+'ms');
  const zipResult=await get(async()=>{
   C.download=window.savedDownload;
   const {blob,name}=window.batchFile;
   const entries=Object.entries(fflate.unzipSync(new Uint8Array(await blob.arrayBuffer())));
   if(!name.endsWith('.zip')||entries.length!==2||blob.type!=='application/zip')return false;
   for(const [filename,bytes] of entries){
    if(!filename.endsWith('-1920.jpg')||bytes.length>500000||bytes[0]!==255||bytes[1]!==216)return false;
    const img=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
    if(img.width!==1920||img.height!==1080)return false;
    img.close();
   }
   return entries.some(([f])=>f.includes('原作'))&&entries.some(([f])=>f.includes('比较'));
  });
  assert.ok(zipResult,'two separate 1080p JPG entries within size cap');
  assert.equal(await get(()=>JSON.stringify([A.s,C.pack.version,A.selection])),preserved);
  // Cancel while a large portrait is in flight. The editor must unlock,
  // release the worker and never save a partial ZIP, even on the last item.
  await click('variants');await click('batch-settings');
  await page.locator('#out-width').selectOption('3840');
  await get(()=>{
   window.batchFile=null;
   C.download=(blob,name)=>{window.batchFile={blob,name}};
   const make=C.actorLane;
   window.restoreLane=()=>{C.actorLane=make};
   C.actorLane=()=>{
    const lane=make(),run=lane.run;
    lane.run=(...args)=>{window.batchStarted=true;return run(...args)};
    return lane;
   };
  });
  await action('batch-render').click();
  await page.waitForFunction(()=>window.batchStarted);
  await page.locator('#modal-actions [data-action="close"]').click();
  await idle();
  assert.equal(await get(()=>{
   restoreLane();C.download=window.savedDownload;
   return !window.batchFile&&!A.originalPack&&!document.getElementById('editor').inert;
  }),true);
  assert.equal(await get(()=>JSON.stringify([A.s,C.pack.version,A.selection])),preserved);
  await click('variants');await click('delete-variant',other);await click('delete-variant-ok',other);
  await action('compare-variant',localId).waitFor();await click('close');
  console.log('WebP, transparent PNG protection, size limits and batch ZIP extraction passed');
  await click('variants');await click('delete-variant',localId);await click('delete-variant-ok',localId);
  await page.locator('#variant-list .empty').waitFor();await click('close');
  assert.equal(await page.evaluate(id=>C.getVariant(id),localId),undefined);
  await click('favorite','P048');
  console.log('Template favorites, private skin carry-over, local variants, A/B compare, undo and removal passed');
  const valid=await get(async()=>{
   const bad=[];
   for(const meta of C.templateOptions){
    const ref=meta.id;
    try{
     const s=await C.openTemplate(ref);
     if(s.ref!==ref||C.referenceFor(s).videoId!==meta.videoId||!await C.loadBackdrop(s))throw Error('source');
     const [restored,img]=await Promise.all([C.restore(JSON.parse(JSON.stringify(C.serialise(s,true)))),C.loadImage(C.local.cards[ref])]);
     if(restored.ref!==ref||img.width!==512||img.height!==288)throw Error('reload or preview');
     if(!s.actors.length&&!s.labels.length)throw Error('flat project');
     for(const d of s.labels)if(!C.labelImage(d,180))throw Error('missing '+d.id);
     for(const a of s.actors){
      const pose=C.capturePose(a,'角色');
      if(JSON.stringify(pose)!==JSON.stringify(C.readPose(pose))||pose.skin||pose.armor||pose.right||pose.x)throw Error('pose captured project state');
      if(a.skin.startsWith('file-')?!C.images.has(a.skin):!C.presetSkin(a.skin,a.slim))throw Error('missing actor '+a.skin);
      for(const key of [a.left,a.right])if(key!=='none'&&key!=='item/shield'&&!C.images.has(key)&&!C.tex(key)&&!C.handBlock(key))throw Error('missing item '+key);
     }
     if(s.army.show)for(const key of s.army.skins)if(!C.skinInfo(key))throw Error('missing army skin '+key);
     C.releaseDetached(s);C.releaseDetached(restored);
    }catch(error){bad.push([ref,error.message])}
   }
   return bad;
  });
  assert.deepEqual(valid,[]);
  console.log('100 references, previews, presets and project round trips passed');
  const refs=await get(()=>C.references);
  const hashes=await get(()=>C.originalHashes);
  const docs=fs.readFileSync(path.join(root,'docs/REFERENCES.md'),'utf8');
  for(const t of refs){assert.ok(docs.includes(t.url)&&docs.includes(hashes[t.id]));assert.match(t.videoId,/^[a-zA-Z0-9_-]{11}$/)}
  const sources=require('../editor/buildings/sources.json');
  for(const m of sources){
   const raw=fs.readFileSync(path.join(root,'editor/buildings/'+m.id+'.'+m.format));
   assert.equal(digest(raw),m.sha256.toLowerCase());assert.equal(m.license,'CC0-1.0');
  }
  assert.equal(await get(()=>C.buildings.filter(d=>C.sceneBuilder(d.id).world.ids).length),16);
  const failed=await get(()=>{
   const errors=[];
   for(const angle of [0,47,130,-169])for(const tilt of [9,21,64,-15])for(const flip of [true,false]){
    const d=C.labelLayer('platform',{x:375,y:456,width:616,standU:.217,standV:.714,span:7,depth:4,tilt,angle,flip,convergence:67,azimuth:50});
    const box=C.platformLayout(d,[0,0]);
    const [u,v]=C.platformStandAt(d,box,...box.stand);
    if(Math.abs(u-.217)+Math.abs(v-.714)>.00001)errors.push({angle,tilt,u,v});
    const snapped=C.platformStandAt(d,box,...box.stand,true);
    if(Math.abs(snapped[0]-1.5/7)>1e-5||Math.abs(snapped[1]-2.5/4)>1e-5)errors.push(snapped);
    const s={actors:[C.blankActor()],labels:[d],background:{}};
    C.linkPlatform(d,s,'hero');
    const before=C.platformInScene(d,s).middle;
    C.movePlatformStand(d,s,.8,.4);
    const moved=C.platformInScene(d,s);
    if(Math.hypot(before[0]-moved.middle[0],before[1]-moved.middle[1])>1e-4)errors.push('platform moved');
    const [hero]=s.actors;
    if(Math.hypot(hero.x-moved.stand[0],hero.y-moved.stand[1])>1e-4)errors.push('feet');
    C.resizePlatform(d,64,64);C.resizePlatform(d,7,4);
    if(d.width!==616)errors.push('rescale');
    C.freePlatform(d,s);
    if(d.bind||Math.hypot(d.x-before[0],d.y-before[1])>1e-4)errors.push('unlink');
   }
   return errors;
  });
  assert.deepEqual(failed,[]);
  {
   assert.ok(await get(()=>{
    const s=C.template('T007'),a=s.actors[0],fallen=s.actors[3];
    if(a.left!=='item/netherite_spear'||fallen.pose!=='prone'||s.labels.filter(q=>q.icon==='hardcore').length!==3)return false;
    const pose=C.capturePose(a,'冲刺'),target=C.blankActor();
    const kept=()=>JSON.stringify([target.skin,target.armor,target.x,target.y,target.yaw,target.pose,C.actorAngles(target).rl,target.hands.left.depth]);
    const original=kept();
    C.applyPose(target,pose,{part:'arms',camera:true});
    if(original!==kept()||JSON.stringify(target.angles.la)!==JSON.stringify(pose.angles.la))return false;
    C.applyPose(target,pose,{camera:true,grip:true});
    if(target.left!=='none'||target.pose!==a.pose||target.hands.left.depth!==a.hands.left.depth||target.yaw!==a.yaw)return false;
    const unit=C.template('P001').army,dir=unit.direction,skin=unit.skin;
    C.applyPose(unit,pose,{army:true});
    if(!unit.show||unit.pose!==pose.pose||unit.direction!==dir||unit.skin!==skin)return false;
    for(const bad of [{version:2},{pose:'__proto__'},{angles:{...pose.angles,head:[null,1,2]}},
     {hands:{...pose.hands,left:{...pose.hands.left,depth:1e9}}},{view:{...pose.view,yaw:NaN}}]){
     try{C.readPose({...pose,...bad});return false}catch{}
    }
    const lit=C.template('T005').actors[0],hand=lit.right==='none'?'left':'right';
    const render=depth=>{
     const prop=structuredClone(lit);prop.hands[hand].depth=depth;
     return C.actorRender(prop,214,C.defaultLight).img.toDataURL();
    };
    const side=render(30);
    if(side===render(250)||side!==render(30))return false;
    for(const ref of ['P001','T005','MP011','T007','T028']){
     for(const a of C.template(ref).actors)for(const side of ['left','right'])if(C.itemAxis(a[side])){
      const h=a.hands[side],before=[h.x,h.y,h.z,h.scale,h.yaw,h.roll,h.pitch].join();
      C.itemLook(a,side,true);
      const angle=h.facet;
      C.itemLook(a,side,true);
      if(Math.abs(angle)>90||h.facet!==angle||h.depth!==162||h.edgeLight===0)return false;
      if([h.x,h.y,h.z,h.scale,h.yaw,h.roll,h.pitch].join()!==before)return false;
      C.itemLook(a,side,false);if(h.facet||h.edgeLight||h.depth!==100)return false;
     }
    }
    C.plantFeet(fallen);return !C.poseById[fallen.pose].recumbent;
   }),'T007 layout, pose and geometry tests');
   await click('apply-template','T007');await click('step','actors');await click('actor-tab','pose');
   await click('stash-pose');await page.locator('#pose-name').fill('冲刺 A');await click('pose-confirm');
   await action('use-personal-pose').waitFor();
   await page.locator('#pose-filter').fill('空结果');
   assert.equal(await action('use-personal-pose').count(),0);
   await page.locator('#pose-filter').fill('冲刺');
   await page.locator('#pose-part').selectOption('legs');
   assert.ok(await page.locator('#pose-camera').isDisabled()&&await page.locator('#pose-grip').isDisabled());
   await click('pose-rename');await page.locator('#pose-name').fill('冲刺 B');await click('pose-confirm');
   const [download]=await Promise.all([page.waitForEvent('download'),click('pose-export')]);
   const motion=fs.readFileSync(await download.path());
   assert.ok(download.suggestedFilename().endsWith('.pose.json'));
   assert.equal(JSON.parse(motion).name,'冲刺 B');
   await click('pose-delete');await click('pose-delete-ok');
   await page.locator('#pose-grid .empty').waitFor();
   const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('pose-import')]);
   await picker.setFiles({name:'action.pose.json',mimeType:'application/json',buffer:motion});
   await page.locator('#pose-name').waitFor();await click('pose-confirm');
   await action('use-personal-pose').waitFor();await click('close');
   await click('templates');await click('apply-template','P006');
   await click('step','actors');await click('actor-tab','pose');
   await click('actor-tab','gear');await click('capes');await click('wear-cape','cherry');
   assert.equal(await get(()=>A.actor().cape),'cherry');
   await click('undo');assert.equal(await get(()=>A.actor().cape),'none');
   await click('actor-tab','pose');
   const poseBefore=await get(()=>[A.actor().skin,A.actor().x,A.actor().y,A.actor().left,A.actor().yaw,A.actor().pose]);
   await click('personal-poses');await page.locator('#pose-grip').check();await page.locator('#pose-camera').check();
   await click('use-personal-pose');
   assert.deepEqual(await get(()=>[A.actor().skin,A.actor().x,A.actor().y,A.actor().left]),poseBefore.slice(0,4));
   assert.equal(await get(()=>A.actor().pose),'run');
   await click('undo');
   assert.deepEqual(await get(()=>[A.actor().skin,A.actor().x,A.actor().y,A.actor().left,A.actor().yaw,A.actor().pose]),poseBefore);
   await click('personal-poses');await click('pose-delete');await click('pose-delete-ok');await page.locator('#pose-grid .empty').waitFor();await click('close');
   assert.equal(await get(async()=>(await C.personalPoses()).length),0);
   console.log('T007, 3D depth, partial poses, save, filter, JSON transfer, apply and undo passed');
   await click('templates');
  }
  await click('apply-template','P006');
  const before=await get(()=>A.actor().yaw);await click('step','actors');await click('actor-tab','pose');
  await click('mirror');assert.equal(await get(()=>A.actor().mirror),true);
  assert(Math.abs((await get(()=>A.actor().yaw))-(360-before))<1e-9,'Mirror the yaw about 0°');
  await click('undo');assert.equal(await get(()=>A.actor().mirror),false);
  await click('step','elements');await click('element-mode','3d');await click('label','platform');
  await click('platform-size','5x3');
  await click('platform-size','swap');
  assert.deepEqual(await get(()=>[A.selected().obj.span,A.selected().obj.depth]),[3,5]);
  await page.locator('#platform-span').fill('8');await page.locator('#platform-span').press('Tab');await idle();
  assert.deepEqual(await get(()=>[A.selected().obj.span,A.selected().obj.depth]),[8,5]);
  assert.equal(await page.locator('#platform-area').innerText(),'共 40 格');
  assert.ok(await page.locator('[data-drag="stand"]').count());
  if(!await get(()=>A.selected().obj.bind))await click('platform-place');
  const platformId=await get(()=>A.selection);
  const anchor=await get(()=>A.selected().obj.bind);
  assert.ok(anchor);
  await click('canvas-lock',platformId);
  assert.equal(await page.locator('[data-drag="stand"]').count(),0);
  assert.ok(await get(()=>A.locked(A.selection)&&A.locked(A.selected().obj.bind)&&A.lockedIds().has(A.selection)));
  const locked=await get(()=>JSON.stringify([A.s.actors,A.s.labels]));
  await page.keyboard.press('Shift+ArrowRight');await page.keyboard.press('m');await page.keyboard.press('Delete');await idle();
  assert.equal(await get(()=>JSON.stringify([A.s.actors,A.s.labels])),locked);
  assert.ok(await get(async()=>{
   const data=C.serialise(A.s,true),copy=await C.restore(data);
   const d=copy.labels.find(l=>l.uid===A.selection);
   if(!d?.canvasLocked||!copy.actors.find(v=>v.id===d.bind)?.canvasLocked)return false;
   const invalid=structuredClone(data);invalid.project.labels[0].canvasLocked='yes';
   try{await C.restore(invalid);return false}catch{return true}
  }));
  await click('select',anchor);await page.keyboard.press('l');await idle();
  assert.equal(await get(()=>A.locked(A.selection)),false);
  await click('undo');assert.ok(await get(()=>A.locked(A.selection)));
  await click('select',platformId);await click('canvas-lock',platformId);
  assert.equal(await get(()=>A.locked(A.selection)),false);
  console.log('Linked platform and actor locks, hotkeys, undo and project validation passed');
  const snapshot=await get(()=>JSON.stringify([A.s.actors,A.s.labels]));
  await click('step','backgrounds');await click('backdrop','W034');
  assert.equal(await get(()=>JSON.stringify([A.s.actors,A.s.labels])),snapshot);
  await click('templates');await click('apply-template','SH030');
  const colors=await get(()=>[A.s.duel.left,A.s.duel.right]);
  await page.click('#properties details[data-id="分屏构图"]>summary');
  await click('swap-colors');assert.deepEqual(await get(()=>[A.s.duel.left,A.s.duel.right]),colors.reverse());
  await click('swap-players');assert.equal(await get(()=>A.s.actors[0].lane),'right');
  await click('undo');assert.equal(await get(()=>A.s.actors[0].lane),'left');
  assert.equal(await get(()=>A.s.labels.filter(l=>l.bind&&l.playerName).length),2);
  assert.ok(await get(()=>A.frame.boxes.filter(v=>v.kind==='label').every(q=>q.y>15&&q.y<680)));
  await click('templates');await click('apply-template','J028');
  assert.equal(await get(()=>A.s.actors.length),0);await click('add-actor');
  assert.equal(await get(()=>A.s.actors.length),1);
  await click('templates');await click('apply-template','F001');
  assert.ok(await get(()=>C.formation(A.s.army).length>1000));
  const mix=await get(()=>{
   const army=C.newCrowd();Object.assign(army,{facing:'point',targetX:640,targetY:720});
   const row=C.formation(army,C.targetFor(army)).filter(m=>m.row===0);return new Set(row.map(m=>m.direction)).size;
  });
  assert.ok(mix>2);
  assert.deepEqual(problems,[]);
  console.log('Platform transforms, crowd targeting, selection, mirror, undo, duel and background swap passed');
  // Mock player lookup with a verified local skin. No account required.
  const png=Buffer.from((await get(()=>C.texSrc('entity/player/wide/steve'))).split(',')[1],'base64');
  const hash=digest(png);
  const headers={'Access-Control-Allow-Origin':'*'};
  handle=r=>{
   const url=r.request().url();
   if(url.includes('playerdb.co/'))return r.fulfill({headers,json:{data:{player:{username:'Test_Player',skin_texture:'https://textures.minecraft.net/texture/'+hash}}}});
   if(url.endsWith('/'+hash))return r.fulfill({headers,contentType:'image/png',body:png});
   return r.abort();
  };
  const skin=await get(()=>C.lookupPlayerSkin('Test_Player'));
  assert.equal(skin.source,'Minecraft');assert.ok(skin.uri.startsWith('data:image/png;'));
  await page.context().setOffline(true);
  assert.equal(await get(async()=>(await C.lookupPlayerSkin('JADEN_MAN')).source),'本机预设');
  assert.equal(await get(async()=>(await C.lookupPlayerSkin('Steve')).source),'本机预设');
  await page.context().setOffline(false);
  await page.evaluate(()=>A.replace(C.template('F056')));
  await idle();
  const bytes=Buffer.from('AThumbNail test fixture. This is text.');
  const newer='0.99.1',file=v=>'AThumbNail-'+v+'-win-x64.exe';
  const release=(v,sha=digest(bytes))=>({version:v,project:'AThumbNail',notes:'<b>update</b>',windows:{bytes:bytes.length,file:file(v),sha256:sha}});
  assert.ok(await get(()=>C.updates.compare('0.10.0','0.9.15')>0));
  assert.ok(await get(()=>C.updates.compare('10.0.0','2.0.1')>0));
  for(const v of ['1','0.1','v0.1.0','0.1.1/path','0.5.0-rc','0.02.4']){
   await assert.rejects(page.evaluate(v=>C.updates.compare(v,'0.0.0'),v));
  }
  handle=r=>r.fulfill({headers,json:release(pkg.version)});
  await click('update');await page.getByText('已是最新版本',{exact:true}).waitFor();await click('close');
  let version=release(newer,'0'.repeat(64));
  const paths=[];
  handle=r=>{
   paths.push(r.request().url());
   if(r.request().url().endsWith('.exe'))return r.fulfill({headers,body:bytes});
   return r.fulfill({headers,json:version});
  };
  let downloads=0;page.on('download',()=>downloads++);
  await click('update');await click('download-update');
  await page.getByText('未能下载更新',{exact:true}).waitFor();assert.ok((await page.locator('#modal-body').textContent()).includes('校验失败'));
  assert.equal(downloads,0);await click('close');
  version=release(newer);
  await click('update');await action('download-update').waitFor();
  assert.equal(await page.locator('.release-notes').innerText(),'<b>update</b>');
  const [download]=await Promise.all([page.waitForEvent('download'),click('download-update')]);
  assert.equal(download.suggestedFilename(),file(newer));
  assert.deepEqual(fs.readFileSync(await download.path()),bytes);
  assert.ok(paths.includes('https://amosgame.com/athumbnail/downloads/'+file(newer)));
  await click('close');
  handle=r=>r.request().url().includes('api.github.com/')?
   r.fulfill({headers,json:{tag_name:'v'+newer,body:'fallback',assets:[{name:file(newer),size:bytes.length,digest:'sha256:'+digest(bytes)}]}}):
   r.fulfill({headers,status:503,body:''});
  await click('update');await action('download-update').waitFor();
  assert.equal(await page.locator('.release-notes').innerText(),'fallback');await click('close');
  handle=r=>r.fulfill({headers,status:503,body:''});
  await click('update');await page.getByText('未能检查更新',{exact:true}).waitFor();await click('close');
  assert.deepEqual(problems,[]);
  console.log('Profile API and local fallback, version parsing, hash rejection, verified download, GitHub fallback and offline errors passed');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
