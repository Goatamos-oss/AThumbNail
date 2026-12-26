'use strict';
const path=require('node:path');
const fixture=require('./legacy-map.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await p.addInitScript({content:'window.makeJavaFixture='+fixture.toString()});
 await open('F056');
 const test=await p.evaluate(async()=>{
  const f=window.makeJavaFixture(C,fflate);
  const {readChunk,nbt,chunkIndices}=C.worldIO;
  const buffer=await f.arrayBuffer();
  const job=new AbortController();
  let progress=0,regressed=false;
  const convert=C.upgradeJava;
  C.upgradeJava=()=>{throw Error('The normal path must use a worker')};
  let data;
  try{
   data=await C.javaConvertJob(f,{players:true},v=>{regressed||=v.ratio<progress;progress=v.ratio},job.signal);
  }finally{C.upgradeJava=convert}
  const files=fflate.unzipSync(new Uint8Array(await data.blob.arrayBuffer()));
  const root=nbt(fflate.gunzipSync(files['level.dat']),null,true).Data;
  const read=(key,x,z)=>{
   const r=files[key+'/r.'+(x>>5)+'.'+(z>>5)+'.mca'];
   return readChunk(r,chunkIndices(r,x>>5,z>>5)[0],true);
  };
  const a=read('region',31,0),b=read('region',32,0);
  const ea=read('entities',31,0),eb=read('entities',32,0);
  const end=read('DIM1/region',-1,-1),nether=read('DIM-1/region',0,0),far=read('region',-83,-4);
  const palette=c=>c.sections.flatMap(s=>s.block_states.palette);
  const state=(c,n)=>palette(c).find(v=>v.Name==='minecraft:'+n)?.Properties;
  const tile=(c,n)=>c.block_entities.find(v=>v.id==='minecraft:'+n);
  const second=await C.upgradeJava(f,{terrain:'normal',players:false});
  const other=nbt(fflate.gunzipSync(fflate.unzipSync(new Uint8Array(await second.blob.arrayBuffer()))['level.dat']),null,true).Data;
  const failures=[];
  for(const mode of ['new','mixed','moved','multi','bad','broken','crc']){
   try{await C.upgradeJava(makeJavaFixture(C,fflate,mode))}catch(e){failures.push([mode,e.message])}
  }
  const controller=new AbortController();
  controller.abort();
  try{await C.javaConvertJob(f,{},()=>{},controller.signal)}catch(e){failures.push(['abort',e.name])}
  // Word layout, unused high bits and variable palette widths.
  let packed=true;
  for(const count of [2,17,33,65,128,254,288,1025,4096]){
   const p=Uint16Array.from({length:4096},(_,i)=>i%count),q=C.javaWrite.pack(p,count);
   const bits=Math.max(4,Math.ceil(Math.log2(count))),per=Math.floor(64/bits);
   for(const [i,value] of p.entries()){
    const word=q.getBigUint64(Math.floor(i/per)*8);
    if(Number((word>>BigInt((i%per)*bits))&((1n<<BigInt(bits))-1n))!==value)packed=false;
   }
  }
  const {stats}=data;
  if(root.Player.DataVersion!==4422)throw Error('Embedded player lacks a data version');
  const src=new Uint8Array(await f.arrayBuffer());
  const name=c=>palette(c).map(v=>v.Name);
  const gen=r=>r.WorldGenSettings.dimensions['minecraft:overworld'].generator;
  return {stats,progress,regressed,packed,files:Object.keys(files),intact:new Uint8Array(buffer).every((n,i)=>n===src[i]),
   summary:[root.LevelName,String(root.WorldGenSettings.seed),root.Time.toString(),root.GameRules.keepInventory,root.DataVersion],
   player:[root.Player.Dimension,root.Player.Inventory[0],root.Player.EnderItems[0]],
   generators:[gen(root).settings.layers[0].block,gen(other).type,!!other.Player],
   chests:[state(a,'chest').type,state(b,'chest').type,tile(a,'chest').Items[0].id,tile(b,'chest').Items[0].id],
   connect:[state(a,'glass_pane').east,state(b,'glass_pane').west,state(a,'oak_door').hinge],
   sign:tile(a,'sign').front_text.messages,skull:!!tile(a,'skull').profile,command:tile(a,'command_block').Command,
   entities:[ea.Entities[0].id,eb.Entities[0].Pose.LeftArm],ticks:b.fluid_ticks,
   terrain:[name(end),name(nether),name(far)],errors:failures};
 });
 assert(test.intact&&test.packed&&!test.regressed&&test.progress===1);
 assert.equal(test.stats.chunks,5);assert.equal(test.stats.dimensions.length,3);
 assert.equal(test.stats.unknownBlocks,1);assert.equal(test.stats.profiles,1);
 assert.equal(test.stats.commands,1);assert.equal(test.stats.entities,2);
 assert(!test.files.some(s=>s.includes('resources')||s.includes('test/')));
 assert.deepEqual(test.summary,['试验 🧊 · 1.21.6','-757031953934719283','19701','true',4422]);
 const [dim,sword,wool]=test.player;
 assert.equal(dim,'minecraft:the_nether');assert.equal(sword.id,'minecraft:diamond_sword');
 assert.equal(sword.components['minecraft:enchantments']['minecraft:sharpness'],5);
 assert.equal(sword.components['minecraft:damage'],26);assert.equal(sword.components['minecraft:custom_name'],'剑 🗡');
 assert.deepEqual(wool,{id:'minecraft:red_wool',count:7,Slot:1});
 assert.deepEqual(test.generators,['minecraft:air','minecraft:noise',false]);
 assert.deepEqual(test.chests,['left','right','minecraft:diamond','minecraft:enchanted_golden_apple']);
 assert.deepEqual(test.connect,['true','true','right']);
 assert.deepEqual(test.sign,['Hi 🐈','天空','','']);assert.equal(test.command,'');assert(!test.skull);
 assert.deepEqual(test.entities,['minecraft:zombified_piglin',[20,30,40]]);
 assert.equal(test.ticks[0].t,28);
 for(const [j,k] of ['end_stone','netherrack','brown_stained_glass'].entries())assert(test.terrain[j].includes('minecraft:'+k));
 assert.deepEqual(test.errors.map(([m])=>m),['new','mixed','moved','multi','bad','broken','crc','abort']);
 assert(test.errors[6][1].includes('校验'));assert.equal(test.errors[7][1],'AbortError');
 const bytes=await p.evaluate(async()=>Array.from(new Uint8Array(await makeJavaFixture(C,fflate).arrayBuffer())));
 await p.evaluate(()=>A.worldIntro());await p.click('[data-action=java-upgrade]');
 const f=p.waitForEvent('filechooser');await p.click('#java-file');
 await (await f).setFiles({name:'old.zip',mimeType:'application/zip',buffer:Buffer.from(bytes)});
 await p.click('#java-convert');await p.locator('#java-summary').waitFor();
 assert.match(await p.locator('#java-summary').textContent(),/未识别方块/);
 await shot(p,'java-copy');
 const event=p.waitForEvent('download');await p.click('#java-convert');
 const dl=await event;assert.equal(dl.suggestedFilename(),'old-Java-1.21.6.zip');
 if(process.env.ATH_QA_DIR)await dl.saveAs(path.join(process.env.ATH_QA_DIR,'java-fixture.zip'));
 await p.click('#java-reset');await p.uncheck('#java-players');await p.click('#java-convert');
 await p.locator('#java-summary').waitFor();await p.keyboard.press('Escape');
 await p.locator('#java-converter').waitFor({state:'detached'});
 assert(await p.locator('#world-load-size').isVisible());
 console.log('PASS 1.21.6 copy, worker, Unicode, packed indices, dimensions, seam, inventories, mobs, file picker, cancellation and invalid input');
});
