'use strict';
const ui=require('./workspace-controls.cjs');
// Synthetic, read-only Java saves. No personal world or Minecraft installation.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),origin='https://editor.athumbnail.invalid';
async function main(){
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1318,height:810}});
  const {resources}=require('../tools/vanilla-cache.cjs'),errors=[],external=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,r=>{
   const u=new URL(r.request().url());
   if(u.origin===origin&&/^\/editor\/[a-zA-Z0-9._/-]+$/.test(u.pathname)){
    const f=path.join(root,u.pathname);
    return fs.existsSync(f)?r.fulfill({path:f}):r.abort();
   }
   external.push(u.hostname);
   return resources(r);
  });
  await p.addInitScript(()=>{
   localStorage.setItem('athumbnail.desktop.workshop','T'.repeat(43));
   localStorage.setItem('athumbnail.editor.language','zh-CN');
  });
  await p.route('https://amosgame.com/athumbnail/api/community/desktop/read',r=>r.fulfill({
   headers:{'access-control-allow-origin':origin},json:{name:'TestMaker',expires:Math.floor(Date.now()/1000)+3600}
  }));
  p.setDefaultTimeout(16000);
  await p.goto(origin+'/editor/index.html#F001');
  await p.locator('#steps button').first().waitFor();
  await p.locator('#busy').waitFor({state:'hidden'});
  await p.evaluate(require('./flat-save.cjs'));
  await p.evaluate(()=>{
   window.C=CoverStudio;window.A=C.app;
   const attach=C.attachFlight;
   C.attachFlight=(d,opts)=>{window.testFinder=d;return attach(d,opts)};
   window.testWorld=async input=>{
    const s=await C.openWorld(input);
    const d=await s.sample(),e=await s.sample(undefined,undefined,()=>{},{radius:4});
    return [s.start.kind,s.x,s.z,d.chunks,d.highest,e.chunks,e.reused,C.playerView(d)?.angle??0,d.world.ids['mc:grass_block']>0];
   };
  });
  const count=external.length;
  const expected=['player',248,248,144,16,64,64,-35,true];
  // Java 26.4 uses NBT's empty-key wrapper for bare names in a list
  // that also contains stateful compounds. Keep ground and trunk below
  // the leaves, preserve real air, and exercise both cold and cached reads.
  const mixed=await p.evaluate(async()=>{
   const str=s=>[0,s.length,...new TextEncoder().encode(s)];
   const bare=name=>[8,...str(''),...str('minecraft:'+name),0];
   const data=new Uint8Array(2048);data[7]=0x10;data[6]=0x32;
   const tag=Uint8Array.from([10,0,0,9,...str('sections'),10,0,0,0,1,1,...str('Y'),4,
    10,...str('block_states'),9,...str('palette'),10,0,0,0,4,
    ...bare('grass_block'),...bare('spruce_log'),...bare('air'),
    8,...str('id'),...str('minecraft:spruce_leaves'),10,...str('properties'),
    8,...str('distance'),...str('1'),0,0,12,...str('data'),0,0,1,0,...data,0,0,0]);
   const chunk=fflate.zlibSync(tag),buf=new Uint8Array(12288),v=new DataView(buf.buffer);
   v.setUint32(0,513);v.setUint32(8192,chunk.length+1);buf[8196]=2;buf.set(chunk,8197);
   const file=new File([fflate.zipSync({'Test/dimensions/minecraft/overworld/region/r.0.0.mca':buf})],'Test.zip');
   const save=await C.openWorld([file]);
   const at=d=>{
    const {world:w,origin:[x,,z]}=d;
    const keys=['minecraft:grass_block','minecraft:spruce_log','minecraft:air',{id:'minecraft:spruce_leaves',properties:{distance:'1'}}];
    return keys.map((src,i)=>w.cells[i-x-z*w.width]===(i===2?0:w.ids[C.paletteMaterial(src)]));
   };
   const a=await save.sample(),b=await save.sample();
   return [a.failed,b.reused,at(a),at(b)];
  });
  assert.deepEqual(mixed,[0,1,[true,true,true,true],[true,true,true,true]],'Mixed NBT block palette');

  const stored=await p.evaluate(async()=>{
   const f=fixture.zip(0);let bytes=0;
   const wrapped={name:f.name,size:f.size,slice:(a,b)=>{bytes+=b-a;return f.slice(a,b)}};
   const value=await testWorld([wrapped]);
   return {value,bytes,total:f.size};
  });
  assert.deepEqual(stored.value,expected);assert.ok(stored.bytes<stored.total/3,'ZIP stored entries must use ranges');
  assert.deepEqual(await p.evaluate(()=>testWorld([fixture.zip(6)])),expected);
  assert.deepEqual(await p.evaluate(async()=>{
   const ds=window.DecompressionStream;
   try{window.DecompressionStream=undefined;return await testWorld([fixture.zip(1)])}
   finally{window.DecompressionStream=ds}
  }),expected);
  // ZIP64 locator, end record and per-member extra fields, with a sparse
  // 4 GiB virtual prefix. The parser must never materialize that prefix.
  assert.deepEqual(await p.evaluate(async()=>{
   const f=fixture.zip(1),a=new Uint8Array(await f.arrayBuffer()),v=new DataView(a.buffer);
   const p=a.length-22,start=v.getUint32(p+16,true),prefix=2**32;
   const data=[a.slice(0,start)];let n=0;
   for(let k=start;k<p;){
    const len=v.getUint16(k+28,true),extra=v.getUint16(k+30,true),comment=v.getUint16(k+32,true);
    const b=a.slice(k,k+46+len),d=new DataView(b.buffer);d.setUint16(30,extra+12,true);
    const x=new Uint8Array(12),e=new DataView(x.buffer);e.setUint16(0,1,true);e.setUint16(2,8,true);
    e.setBigUint64(4,BigInt(prefix+d.getUint32(42,true)),true);d.setUint32(42,0xffffffff,true);
    data.push(b,x,a.slice(k+46+len,k+46+len+extra+comment));n++;
    k+=46+len+extra+comment;
   }
   const x=new Uint8Array(76),e=new DataView(x.buffer);
   e.setUint32(0,0x06064b50,true);e.setUint32(4,44,true);e.setUint32(24,n,true);e.setUint32(32,n,true);
   e.setUint32(40,p-start+n*12,true);e.setBigUint64(48,BigInt(prefix+start),true);
   e.setUint32(56,0x07064b50,true);e.setBigUint64(64,BigInt(prefix+p+n*12),true);e.setUint32(72,1,true);
   v.setUint32(p+16,0xffffffff,true);const blob=new Blob([...data,x,a.slice(p)]);
   return testWorld([{name:'Large.zip',size:prefix+blob.size,slice:(l,r)=>{
    if(r-l>2500000)throw Error('oversized read');
    if(l<prefix)return new Blob([new Uint8Array(prefix-l),blob.slice(0,r-prefix)]);
    return blob.slice(l-prefix,r-prefix);
   }}]);
  }),expected);
  const legacy=await p.evaluate(async()=>{
   const list=Array.from({length:24000},(_,i)=>({
    webkitRelativePath:'World/'+(i%2?'entities/r.'+i+'.1.mca':'advancements/'+i+'.json'),
    get size(){throw Error('Stat unrelated entry')},get lastModified(){throw Error('Stat unrelated entry')}
   }));
   const at=(blob,name)=>Object.defineProperty(blob,'webkitRelativePath',{value:name});
   list.push(at(new File([fixture.level],'level.dat'),'World/level.dat'),at(fixture.region,'World/region/'+fixture.mca));
   return testWorld(list);
  });
  assert.deepEqual(legacy,expected);
  const directory=await p.evaluate(async()=>{
   const root=await navigator.storage.getDirectory();
   const save=await root.getDirectoryHandle('World',{create:true});
   const region=await save.getDirectoryHandle('region',{create:true});
   const write=async(folder,name,bytes)=>{
    const h=await folder.getFileHandle(name,{create:true});
    const w=await h.createWritable();await w.write(bytes);await w.close();
   };
   await write(region,fixture.mca,fixture.buf);await write(save,'level.dat',fixture.level);
   await write(region,'r.40.40.mca',new Uint8Array(2));
   const opened=[];
   const get=FileSystemFileHandle.prototype.getFile;
   FileSystemFileHandle.prototype.getFile=function(){opened.push(this.name);return get.call(this)};
   window.testFolder=save;
   try{return {value:await testWorld(save),opened}}
   finally{FileSystemFileHandle.prototype.getFile=get}
  });
  assert.deepEqual(directory.value,expected);assert.deepEqual(directory.opened,['level.dat','r.0.0.mca']);
  const accept='#accept-view:enabled';
  const bytes=Buffer.from(await p.evaluate(async()=>Array.from(new Uint8Array(await fixture.zip(1).arrayBuffer()))));
  const selectZip=async()=>{
   const picker=p.waitForEvent('filechooser');
   await p.click('[data-action="world-file"]');
   const dialog=await picker;
   assert.ok(!dialog.isMultiple());
   assert.equal(await dialog.element().getAttribute('accept'),'.zip,.mcworld');
   await dialog.setFiles({name:'World.zip',mimeType:'application/zip',buffer:bytes});
  };
  await p.evaluate(()=>A.worldIntro());
  assert.equal(await p.locator('[data-action="world-dir"],[data-action="world-model"],[data-action="world-legacy"]').count(),0);
  assert.match(await p.textContent('.zip-sample'),/level\.dat[\s\S]*region/);
  if(process.env.ATH_QA_DIR)await p.locator('#modal').screenshot({path:path.join(process.env.ATH_QA_DIR,'world-import.png')});
  await p.evaluate(()=>{
   const dt=new DataTransfer();dt.items.add(fixture.region);
   document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,cancelable:true}));
  });
  assert.match(await p.textContent('#dialog-error'),/ZIP/);
  await p.selectOption('#world-load-size','4');await selectZip();
  await p.waitForSelector(accept);assert.equal(await p.inputValue('#world-radius'),'4');
  await p.selectOption('#world-radius','6');await p.waitForSelector(accept);
  await p.waitForFunction(()=>document.querySelector('#find-status').textContent.includes('144 个区块'));
  assert.equal(await p.inputValue('#world-radius'),'6');
  // Inspect the camera the app passed to the controls, without exposing a
  // debug API in release builds. The player uses Java's reversed X axis.
  const dismiss=async()=>{await p.click('#space-project');await p.click('#space-menu [data-action="space-back"]');const discard=p.locator('.leave-space [value=discard]');if(await discard.isVisible())await discard.click();await p.waitForSelector('#space-editor',{state:'hidden'})};
  const cam=()=>p.evaluate(()=>C.orbitCamera(testFinder.opt));
  const coordinates=()=>p.evaluate(()=>C.orbitCamera(testFinder.opt).pos.map((n,i)=>n+testFinder.data.origin[i]));
  const near=(a,b)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6),JSON.stringify([a,b]));
  const turn=async(dx,dy,button='right')=>{
   const box=await p.locator('#worldview').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
   await p.mouse.move(x,y);await p.mouse.down({button});await p.mouse.move(x+dx,y+dy,{steps:3});await p.mouse.up({button});
  };
  const player=await cam();await turn(80,-20);const rotated=await cam();
  near(rotated.pos,player.pos);assert.ok(rotated.yaw<player.yaw&&rotated.pitch<player.pitch);
  assert.equal(await p.getAttribute('#fly-mode','aria-pressed'),'true');
  await p.keyboard.down('Shift');await turn(80,-20);await p.keyboard.up('Shift');
  const precise=await cam();
  assert.ok(Math.abs(precise.yaw-rotated.yaw)<Math.abs(rotated.yaw-player.yaw)/4);
  const step=async(code,fine=false)=>p.evaluate(({code,fine})=>{
   const el=document.querySelector('#worldview'),at=()=>C.orbitCamera(testFinder.opt).pos;
   const a=at(),send=(type,k)=>el.dispatchEvent(new KeyboardEvent(type,{code:k,bubbles:true,cancelable:true,shiftKey:fine}));
   if(fine)send('keydown','ShiftLeft');
   send('keydown',code);send('keyup',code);
   if(fine)send('keyup','ShiftLeft');
   return at().map((n,i)=>n-a[i]);
  },{code,fine});
  const [wx,wy,wz]=await step('KeyW'),[dx,dy,dz]=await step('KeyD');
  const yaw=precise.yaw*Math.PI/180;
  assert.ok(wx*Math.sin(yaw)+wz*Math.cos(yaw)>0&&-dx*Math.cos(yaw)+dz*Math.sin(yaw)>0);
  assert.equal(wy,0);assert.equal(dy,0);
  near(await step('KeyA'),[-dx,0,-dz]);near(await step('KeyS'),[-wx,0,-wz]);
  const up=await step('Space'),down=await step('ControlLeft',true);
  assert.ok(up[1]>0&&down[1]<0&&-down[1]<up[1]*.25);
  await p.keyboard.down('w');await p.waitForTimeout(90);
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  const stopped=await cam();await p.waitForTimeout(80);await p.keyboard.up('w');near((await cam()).pos,stopped.pos);
  await p.focus('#world-x');await p.keyboard.press('d');await p.keyboard.press('Space');near((await cam()).pos,stopped.pos);
  const before=await coordinates();
  await p.selectOption('#world-radius','8');await p.waitForSelector(accept);
  near(await coordinates(),before);
  await p.click('#fly-mode');near(await coordinates(),before);
  assert.equal(await p.getAttribute('#fly-mode','aria-pressed'),'false');
  await turn(45,7,'left');assert.notEqual((await cam()).yaw,stopped.yaw);
  await p.click('[data-action="shot"][data-val="0"]');
  await p.focus('#worldview');await p.keyboard.press('Space');
  const lights=()=>p.evaluate(()=>({...testFinder.tune}));
  const pane=key=>p.click('[data-action="finder-pane"][data-val="'+key+'"]');
  const cameraState=()=>p.evaluate(()=>structuredClone(testFinder.opt));
  const fullCam=await cameraState();
  await pane('light');
  await ui.reveal(p,'#light-keys');assert.ok(await p.locator('#light-keys').isVisible());await p.keyboard.press('Escape');
  assert.ok(await p.locator('#fly-mode').isHidden());
  assert.ok(await p.locator('#world-light').isVisible());
  const startLight=await lights();
  await turn(80,-20);
  const altered=await lights();
  assert.ok(altered.azimuth<startLight.azimuth&&altered.altitude>startLight.altitude);
  await p.keyboard.down('Shift');await turn(80,-20);await p.keyboard.up('Shift');
  const fineLight=await lights();
  assert.ok(Math.abs(fineLight.azimuth-altered.azimuth)<Math.abs(altered.azimuth-startLight.azimuth)/4);
  assert.ok(fineLight.altitude>altered.altitude&&fineLight.altitude<altered.altitude+1);
  await step('KeyD');await step('KeyW');
  const keys=await lights();
  assert.ok(keys.azimuth<fineLight.azimuth&&keys.altitude>fineLight.altitude);
  await step('KeyA');await step('KeyS');
  const reversed=await lights();near([reversed.azimuth,reversed.altitude],[fineLight.azimuth,fineLight.altitude]);
  await step('KeyD',true);
  const preciseLight=await lights();
  assert.ok(Math.abs(preciseLight.azimuth-reversed.azimuth)<.25&&preciseLight.azimuth<reversed.azimuth);
  await step('Space');await step('ControlLeft');await turn(50,14,'left');
  await p.mouse.wheel(0,-100);
  await p.waitForFunction(()=>testFinder.tune.power>100);
  assert.equal((await lights()).power,103);
  await p.waitForFunction(()=>Number(document.querySelector('[data-camera="azimuth"]').value)===+testFinder.tune.azimuth.toFixed(1));
  assert.deepEqual(await cameraState(),fullCam,'light mode moved the frame');
  const area=await p.locator('#worldview').boundingBox();
  await p.mouse.move(area.x+20,area.y+20);await p.mouse.down({button:'right'});
  await p.mouse.move(area.x+1580,area.y-620);await p.mouse.up({button:'right'});
  assert.equal((await lights()).altitude,88);
  assert.ok(Math.abs((await lights()).azimuth)<=180);
  await p.click('[data-action="light-default"]');
  assert.deepEqual(await lights(),startLight);
  await p.focus('#worldview');await p.keyboard.down('d');await p.waitForTimeout(100);
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  const heldLight=await lights();await p.waitForTimeout(120);await p.keyboard.up('d');
  assert.deepEqual(await lights(),heldLight);assert.notEqual(heldLight.azimuth,startLight.azimuth);
  await p.focus('#world-x');await p.keyboard.press('w');assert.deepEqual(await lights(),heldLight);
  await pane('camera');
  assert.deepEqual(await cameraState(),fullCam);assert.ok(await p.locator('#world-light').isHidden());
  await p.click('[data-action="weather"][data-val="sunset"]');await pane('light');
  await turn(-40,12);await ui.reveal(p,'#match-light');await p.check('#match-light');await p.keyboard.press('Escape');
  const lightAtSave=await lights();
  const originalPlacement=await p.evaluate(()=>A.s.actors.map(a=>[a.x,a.y,a.size]));
  if(process.env.ATH_QA_DIR){
   await p.waitForFunction(()=>document.getElementById('worldview').width===testFinder.quality.width(false));
   await p.locator('#space-editor').screenshot({path:path.join(process.env.ATH_QA_DIR,'light-window.png')});
  }
  const atSave=await coordinates();
  await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
  await p.waitForFunction(()=>A.s.background.kind==='world'&&document.querySelector('#busy').hidden);
  await p.evaluate(()=>A.viewActions.reframe());await p.waitForSelector(accept);
  near(await coordinates(),atSave);
  assert.deepEqual(await lights(),lightAtSave);
  assert.equal(await p.isChecked('#match-light'),true);
  assert.equal(await p.inputValue('#world-output'),'1280');
  assert.equal(await p.inputValue('#world-radius'),'8');
  assert.equal(await p.evaluate(()=>testFinder.weather),'sunset');
  await ui.reveal(p,'#light-keys');assert.ok(await p.locator('#light-keys').isVisible());await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>A.s.light.elevation),lightAtSave.altitude);
  const savedFrame=await p.evaluate(()=>JSON.stringify(A.s.background));
  await turn(42,-7);await dismiss();
  assert.equal(await p.evaluate(()=>JSON.stringify(A.s.background)),savedFrame);
  assert.deepEqual(await p.evaluate(()=>A.s.actors.map(a=>[a.x,a.y,a.size])),originalPlacement);
  await p.click('#filter [data-action="reframe"]');await p.waitForSelector(accept);
  assert.deepEqual(await lights(),lightAtSave);near(await coordinates(),atSave);
  await pane('camera');assert.equal(await p.getAttribute('#fly-mode','aria-pressed'),'true');
  await dismiss();
  await p.evaluate(async()=>{
   const doc=JSON.parse(JSON.stringify(C.serialise(A.s,true)));
   A.worldData=null;await A.openSavedScene(doc);
  });
  await ui.tool(p,'#reframe');
  await p.waitForSelector('#world-load-size');assert.equal(await p.inputValue('#world-load-size'),'8');
  await p.selectOption('#world-load-size','6');await selectZip();await p.waitForSelector(accept);
  assert.deepEqual(await lights(),lightAtSave);near(await coordinates(),atSave);
  assert.equal(await p.inputValue('#world-radius'),'6');assert.equal(await p.evaluate(()=>testFinder.weather),'sunset');
  await dismiss();
  // Cancel a delayed import, open a different save, then allow the stale
  // request to finish. It must neither close nor overwrite the second view.
  await p.evaluate(()=>{
   const wait=new Promise(ok=>{window.releaseSlow=ok});
   const slow=fixture.zip(1),part=slow.slice.bind(slow);
   slow.slice=(...args)=>({arrayBuffer:async()=>{await wait;return part(...args).arrayBuffer()}});
   window.stale=A.readWorld([slow]);
  });
  await p.waitForSelector('#world-progress');await p.click('#modal-actions [data-action="close"]');
  await p.evaluate(()=>{
   const dt=new DataTransfer();dt.items.add(fixture.zip(1));
   document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,cancelable:true}));
  });
  await p.waitForSelector(accept);
  await p.evaluate(async()=>{releaseSlow(null);await stale});
  assert.match(await p.textContent('#space-name'),/World/);
  await dismiss();
  await p.evaluate(async()=>{try{await A.readWorld([new File(['bad'],'bad.zip')])}catch(e){A.warn(e)}});
  assert.match(await p.textContent('#dialog-error'),/ZIP/);
  assert.equal(external.length,count,'World import must be local');
  assert.deepEqual(errors,[]);
  console.log('World OK · ZIP-only picker + drag/drop · internal reader opened '+directory.opened.length+' files · 24,000 skipped · ZIP reads '+stored.bytes+'/'+stored.total+' bytes · DEFLATE/ZIP64 · radius · flight · independent light control · reconnect and reframe · cancellation · offline');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
