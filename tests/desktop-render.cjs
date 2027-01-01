'use strict';
const ui=require('./workspace-controls.cjs');
// Match the native origin, response isolation and WebView bridge. Output
// must be identical with/without isolation and with acceleration disabled.
const path=require('node:path');
require('./editor-page.cjs')(async({p,open,assert,origin,shot})=>{
 p.setDefaultTimeout(65000);
 await p.addInitScript(()=>{
  window.athRenderTier=3;
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener(){},postMessage(){}}});
  Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>12});
  window.jobs=0;window.shared=0;
  const send=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(data,...args){
   if(data?.cols&&data.cam?.pos?.[0]===29.5){
    jobs++;
    if(data.world&&typeof SharedArrayBuffer==='function'&&data.world.cells.buffer instanceof SharedArrayBuffer)shared++;
   }
   return send.call(this,data,...args);
  };
 });
 const isolated=route=>route.fulfill({path:path.resolve('editor/index.html'),headers:{
  'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'credentialless'
 }});
 const entry=origin+'/editor/index.html';
 await p.route(entry,isolated);
 const probe=async()=>{
  await open('my-projects');
  if(await p.isVisible('#release-notice'))await p.click('#modal-actions [data-action=close]');
  await p.waitForSelector('#project-home');
  return p.evaluate(async()=>{
   const plan=A.desktop.acceleration.plan;
   const g=C.makeVolume(72,64,45),v=g.data;
   g.box(0,0,0,72,2,64,'mc:stone');
   g.box(10,2,15,21,8,4,'mc:oak_planks');
   await C.prepareVolume(v);
   const cam={pos:[29.5,4,3],yaw:0,pitch:7,shift:[640,360],f:780};
   const light={sun:[.28,.88,.3],captureDepth:true,shafts:.4};
   const renderer=C.makeSceneRenderer(),standard=C.makeRayWorker(1);
   const record={},before=jobs;
   try{
    const a=await renderer.render(v,cam,1920,light);
    record.count=renderer.workers;
    const drawn=jobs;
    record.fresh=drawn-before;
    const url=a.toDataURL(),z=a.depth.slice();
    // The consumer is allowed to write both the PNG and the depth array.
    a.getContext('2d').clearRect(0,0,1920,1080);a.depth.fill(1);
    const b=await renderer.render(v,{...cam},1920,{...light,quick:false});
    record.hit=drawn===jobs&&url===b.toDataURL()&&z.every((n,i)=>n===b.depth[i]);
    const base=await standard.render(v,cam,1920,light);
    record.match=base.toDataURL()===url&&z.every((n,i)=>n===base.depth[i]);
    async function miss(w,c=cam,l=light){
     const prev=jobs,frame=await renderer.render(v,c,w,l);
     if(!frame||jobs===prev)throw Error('Reused incompatible terrain');
     return frame;
    }
    await miss(511);await miss(511,{...cam,yaw:30});
    await miss(511,cam,{...light,exposure:.8});
    await miss(511,cam,{...light,captureDepth:false});
    await miss(511,cam,{...light,quick:true});
    const prev=jobs;
    await renderer.render(v,cam,511,light,true);
    record.live=jobs>prev;
    v.packKey+='changed';v.cells.fill(0);
    record.invalidated=!(await miss(511)).depth.some(Boolean);
    const abort=renderer.render(v,cam,1920,light);
    renderer.stop();
    record.stop=!(await abort)&&renderer.workers===0;
    await miss(511);
    return {...record,shared,isolated:crossOriginIsolated,enabled:plan.share};
   }finally{renderer.stop();standard.stop()}
  });
 };
 for(const enabled of [true,false]){
  if(!enabled)await p.unroute(entry,isolated);
  const stats=await probe();
  assert.equal(stats.isolated,enabled);
  assert.equal(stats.enabled,enabled);
  assert.equal(stats.count,6);
  assert.equal(stats.fresh,6);
  assert.equal(stats.shared>0,enabled);
  for(const k of ['match','hit','live','invalidated','stop'])assert(stats[k],k);
 }
 await p.click('#project-home [data-action=new-document]');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{const f=A.space;return f?.frame?.pic&&!f.frame.live&&f.presented===f.seq&&!f.inFlight&&!f.loading});
 await ready();
 await p.click('#render-open');
 const toggle=p.locator('[data-render="acceleration"]');
 assert(await toggle.isChecked());await shot(p,'desktop-render');
 await toggle.uncheck();await ready();
 assert(await p.evaluate(()=>!A.desktop.acceleration.plan&&A.space.renderer.workers<=4&&!A.space.history.dirty()));
 await p.click('[data-rp="reset"]');await ready();
 assert(await toggle.isChecked());
 assert.equal(await p.evaluate(()=>A.desktop.acceleration.plan.lanes),6);
 await p.click('[data-rp=close]');
 await ui.choose(p,'#world-output','1280');
 const render=async()=>{
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#save-view')]);
  await ready();
  return require('node:fs').readFileSync(await file.path());
 };
 const a=await render();
 await p.evaluate(()=>{const f=A.space; f.stands[0].heading+=51;f.render()});
 await ready();
 const b=await render(),c=await render();
 assert(!a.equals(b)&&b.equals(c),'Cache included an actor or changed the output');
 await p.evaluate(()=>{
  window.oldView=A.space;
  const output=document.querySelector('#world-output');
  output.value='3840';output.dispatchEvent(new Event('change'));
  document.querySelector('#save-view').click();
  document.querySelector('.space-render[open] button').click();
 });
 await ready();
 assert(await p.evaluate(()=>A.space===oldView&&!document.querySelector('.space-render')));
 await ui.choose(p,'#world-output','1280');
 assert(b.equals(await render()),'Cancelling should leave the warmed renderer reusable');
 console.log('PASS desktop terrain reuse, isolated grids and fallback, six lanes, exact colour and depth, reset, cancellation and invalidation');
});
