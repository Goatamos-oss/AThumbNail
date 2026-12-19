'use strict';
// Keep each of the surrounding players editable. Check cache misses and
// output bytes rather than requiring wall-clock numbers from a specific PC.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const html=path.resolve(__dirname,'../editor/index.html');
async function main(){
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1318,height:810}}),errors=[];
  p.setDefaultTimeout(55000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,require('../tools/vanilla-cache.cjs').resources);
  await p.goto(pathToFileURL(html).href+'#F001');
  await p.locator('#editor-language [data-locale="zh-CN"]').click();
  await p.locator('#steps button').first().waitFor();await p.locator('#busy').waitFor({state:'hidden'});
  await p.evaluate(()=>{
   window.C=CoverStudio;window.A=C.app;
   const make=C.actorLane;
   window.stats={runs:0,fallback:0};
   C.actorLane=()=>{
    const lane=make(),run=lane.run;
    lane.run=async(...args)=>{stats.runs++;const out=await run(...args);if(lane.fallback)stats.fallback++;return out};
    return lane;
   };
   window.pixelHash=async canvas=>{
    const g=canvas.getContext('2d'),pixels=g.getImageData(0,0,canvas.width,canvas.height).data;
    const hash=await crypto.subtle.digest('SHA-256',pixels);
    return Array.from(new Uint8Array(hash)).join('-');
   };
  });
  const open=async id=>{
   await p.evaluate(id=>A.useTemplate(id),id);
   await p.waitForFunction(id=>A.s.ref===id&&document.getElementById('busy').hidden,id);
   await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
  };
  const ready=()=>p.waitForFunction(()=>A.frame?.pending===0);
  await open('F047');await ready();
  const runs=await p.evaluate(()=>stats.runs);
  assert.equal(await p.evaluate(()=>A.frame.boxes.filter(q=>q.kind==='actor').length),25);
  const unique=await p.evaluate(()=>new Set(C.coverJobs(A.s).map(j=>C.actorKey(j.a,j.height,j.light))).size);
  assert.equal(runs,unique,'Repeated uniforms should reuse the same worker result');
  assert.ok(unique<25,'Preserve all 25 layers without rendering identical figures twice');
  assert.equal(await p.evaluate(()=>stats.fallback),0,'Workers should not fall back to the foreground');
  const frame=await p.evaluate(()=>pixelHash(document.getElementById('photo')));
  assert.equal(await p.evaluate(async()=>pixelHash(await C.exportAsync(A.s,A.background,1280))),frame);
  const surface=await p.locator('#surface').boundingBox(),x=surface.x+surface.width*.5,y=surface.y+surface.height*.40;
  const prior=await p.evaluate(()=>A.s.actors[0].x);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+30,y+8,{steps:6});await p.mouse.up();
  await ready();
  assert.notEqual(await p.evaluate(()=>A.s.actors[0].x),prior,'Dragging the hero should move it');
  assert.equal(await p.evaluate(()=>stats.runs),runs,'Position-only edit re-rendered the cast');
  await p.evaluate(()=>A.change(()=>A.s.actors[10].yaw+=23));
  await p.waitForFunction(n=>stats.runs>n,runs);await ready();
  assert.equal(await p.evaluate(()=>stats.runs),runs+1,'Editing one angle should invalidate one sprite');
  const matches=await p.evaluate(async()=>{
   const same=[];
   for(const part of ['cover','people']){
    const result=await C.exportAsync(A.s,A.background,512,part);
    const exact=C.exportCanvas(A.s,A.background,512,part);
    same.push(await pixelHash(result)===await pixelHash(exact));
   }
   return same;
  });
  assert.deepEqual(matches,[true,true]);
  await p.click('[data-action="export"]');await p.selectOption('#out-width','3840');
  await p.click('[data-action="save-image"]');await p.waitForSelector('#cast-progress');
  await p.click('#modal-actions [data-action="close"]');await p.waitForSelector('#busy',{state:'hidden'});
  assert.match(await p.innerText('#toast'),/停止/);
  await open('TB002');await open('F027');await open('F056');
  await p.waitForTimeout(350);
  assert.equal(await p.evaluate(()=>A.s.ref),'F056');
  assert.equal(await p.evaluate(()=>A.frame.pending),undefined);
  await open('F047');await ready();
  assert.equal(await p.evaluate(()=>pixelHash(document.getElementById('photo'))),frame,'Stale actors from the previous scene');
  await open('P001');
  const duel=await p.evaluate(async()=>{
   const hash=c=>pixelHash(c),s=A.s,bg=A.background;
   const check=async()=>hash(await C.exportAsync(s,bg,1920));
   const before=stats.runs;
   C.resetRigCache();
   const first=await check(),fresh=stats.runs-before;
   const second=await check(),repeat=stats.runs-before-fresh;
   C.resetRigCache();
   const reference=await hash(C.exportCanvas(s,bg,1920));
   const cancelled=new AbortController();
   cancelled.abort();
   let stopped=false;
   try{await C.exportAsync(s,bg,1920,'cover',()=>{},cancelled.signal)}
   catch(e){stopped=e.name==='AbortError'}
   return {fresh,repeat,same:first===second&&second===reference,stopped,
    parts:['people','army','cover'].map(part=>C.workerExport(s,1920,part)),
    small:C.workerExport(s,640)};
  });
  assert.deepEqual(duel,{fresh:2,repeat:0,same:true,stopped:true,parts:[false,false,true],small:false});
  await p.evaluate(()=>{window.downloads=0;C.download=()=>downloads++});
  await p.click('[data-action="export"]');await p.selectOption('#out-width','3840');
  await p.click('[data-action="save-image"]');await p.waitForSelector('#cast-progress');
  await p.click('#modal-actions [data-action="close"]');await p.waitForSelector('#busy',{state:'hidden'});
  assert.match(await p.innerText('#toast'),/停止/);
  assert.equal(await p.evaluate(()=>downloads),0);
  assert.equal(await p.evaluate(()=>stats.fallback),0);
  console.log('P001 · two cold jobs, fully reused on repeat, pixel-identical to 1080p serial render and cancellable 4K');
  assert.deepEqual(errors,[]);
  console.log('F047 · 25 editable actors · drag cached · one-pose invalidation · exact cover and alpha · cancelled 4K · switching scenes OK');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
