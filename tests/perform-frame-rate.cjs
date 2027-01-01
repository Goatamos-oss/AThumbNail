'use strict';
// Measure presented scene frames, not the number of keyboard events or monitor repaints.
require('./perform-page.cjs')(async({p,scene,assert,shot,idle})=>{
 const boot=Date.now();
 await scene(process.env.PERFORM_SCENE||'orchard');
 const loaded=Date.now();
 const info=await p.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl2'),info=gl?.getExtension('WEBGL_debug_renderer_info');
  const d=A.space;
  const clock=()=>performance.now();
  let buckets={};window.times=()=>{const v=buckets;buckets={};return v};
  function wrap(target,key){
   const f=target?.[key];if(!f)return;
   target[key]=function(...args){
    const t=clock(),v=f.apply(this,args),elapsed=clock()-t;
    (buckets[key]??=[]).push(elapsed);
    if(v?.then)v.then(()=>(buckets[key+'Async']??=[]).push(clock()-t),()=>{});
    return v;
   };
  }
  for(const n of ['paintPov','renderStands','drawCover','actorRender','sceneDraft','presentView','platformCrop','orbitCamera','stageIrradiance','sampleActor','composeActor'])wrap(C,n);
  wrap(d.preview,'prepare');wrap(d.preview,'render');wrap(d.motionCast,'plan');
  return [info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),navigator.hardwareConcurrency,d.preview.active,d.quality.width(true)];
 });
 console.log(info);
 const start=Date.now();
 await p.click('#perform-open');await p.waitForSelector('#perform[data-mode=move]');
 const active=Date.now();
 await p.waitForSelector('#pt-output[data-revision="0"]');
 const monitor=Date.now();await idle();
 console.log({fromStart:loaded-boot,controls:active-start,monitor:monitor-start,firstStill:Date.now()-start});
 if(process.env.ATH_REQUIRE_GPU==='1')await p.waitForFunction(()=>A.space.preview.active);
 const run=async(duration,mode=0)=>{
  const result=await p.evaluate(async({duration,mode})=>{
   const d=A.space,e=document.querySelector('#pt-focus');
   const start=performance.now();
   const dt=[],vis=[],widths={},rev=()=>document.getElementById('pt-output').dataset.revision;
   let last=start,prev=start,lastSeen=d.presented,startSeq=d.seq,mon=0,old=rev();
   const stats=a=>{
    if(!a.length)return '-';
    a.sort((a,b)=>a-b);
    const v=n=>Math.round(n*100)/100;
    return [a.length,v(a.reduce((a,b)=>a+b,0)/a.length),v(a[Math.floor(a.length*.95)]),v(a.at(-1))];
   };
   times();
   // Stay inside the test scene. The previous one-way run sometimes
   // measured a character standing still at the edge of the volume.
   let strafe='';
   const change=key=>{
    if(strafe===key)return;
    if(strafe)e.dispatchEvent(new KeyboardEvent('keyup',{code:strafe,bubbles:true}));
    strafe=key;
    if(key)e.dispatchEvent(new KeyboardEvent('keydown',{code:key,bubbles:true}));
   };
   await new Promise(done=>requestAnimationFrame(function step(){
    const t=performance.now(),stamp=rev();
    if(stamp!==old){old=stamp;mon++}
    if(mode)change(Math.floor((t-start)/700)%2?'KeyA':'KeyD');
    if(mode!==-1){
     e.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.ceil(6*Math.sin((t-start)/350)),movementY:Math.round(1.7*Math.sin((t-start)/250)),bubbles:true}));
    }
    dt.push(t-prev);prev=t;
    if(lastSeen!==d.presented){
     vis.push(t-last);last=t;lastSeen=d.presented;
     const w=d.frame.pic.width;widths[w]=(widths[w]||0)+1;
    }
    if(t-start<duration)requestAnimationFrame(step);else done();
   }));
   change('');
   const ds=(prev-start)/1000;
   return {stage:document.querySelector('#perform').dataset.mouse,rate:Math.round(vis.length/ds*10)/10,raf:Math.round(dt.length/ds),delays:stats(vis),callbacks:stats(dt),submits:d.seq-startSeq,mon,widths,profile:Object.fromEntries(Object.entries(times()).map(([k,v])=>[k,stats(v)]))};
  },{duration,mode});
  return result;
 };
 for(const view of (process.env.PERFORM_VIEWS||'first,follow').split(',')){
  if(view==='follow')await p.keyboard.press('F5');
  if(view==='walk'){
   await p.keyboard.press('Space');await p.keyboard.press('Space');
  }
  if(view==='walkTilt'&&!process.env.PERFORM_VIEWS?.split(',').includes('walk')){
   await p.keyboard.press('Space');await p.keyboard.press('Space');
  }
  const mode=view==='walk'?-1:view==='walkTilt'?1:0;
  const cold=await run(1250,mode);
  console.log('initial',view,cold.rate,cold.delays);
  const res=await run(Number(process.env.PERFORM_MS)||3900,mode);
  await p.keyboard.up('d');await p.keyboard.up('a');
  console.log(view,JSON.stringify(res));
  assert.ok(res.rate>0);
 }
 await p.keyboard.press('q');await p.click('#pt-cancel');
});
