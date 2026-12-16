'use strict';
// Run manually, never assert a minimum FPS on shared CI hardware. Use the
// same fixture, viewport and time-driven input each time. Measure completed
// canvas composites, not pointer events or promises sent to workers.
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const version=require('../package.json').version;
const display=process.argv.includes('--display');
const modes=process.argv.includes('--full-only')?['full']:['full','auto','half'];
const study=process.argv.includes('--study'),cpu=process.argv.includes('--cpu');
const count=Number(process.argv.find(k=>k.startsWith('--crowd='))?.slice(8)??(process.argv.includes('--crowd')?1600:0));
if(!Number.isInteger(count)||count<0||count>1600)throw Error('Expected --crowd=0..1600');
const crowd=!!count,billow=process.argv.includes('--billow');
if(study&&crowd)throw Error('The full formation uses the orchard fixture.');
const example=process.argv.find(k=>k.startsWith('--example='))?.slice(10);
if(example&&(!['void-crossing','ember-ridge'].includes(example)||study||crowd||billow))throw Error('Use --example=void-crossing or --example=ember-ridge on its own.');
const large=process.argv.includes('--large'),enhanced=!!example||process.argv.includes('--studio');
const benchmark=process.argv.slice(2).find(x=>x.startsWith('--compare='))?.slice(10);
const root=path.resolve(__dirname,'..');
const rounds=Math.max(1,Math.min(6,Number(process.env.ATH_BENCH_ROUNDS)||2));
const git=(...args)=>execFileSync('git',args,{cwd:root,windowsHide:true,maxBuffer:16*1024*1024});
// Replay a previous checkout's changed JS, CSS and entry point in memory,
// without changing the worktree or the installed editor. The binary sample
// library must be the same between the two builds being compared.
function sourceAt(name){
 if(!/^(?:v\d+\.\d+\.\d+|[a-f0-9]{7,40})$/.test(name))throw Error('Use a release tag or commit hash');
 const ref=git('rev-parse','--verify',name+'^{commit}').toString().trim();
 const assets=new Map();
 for(const file of git('diff','--name-only','--diff-filter=MD',ref,'--','editor').toString().split('\n')){
  if(/^editor\/[\w.-]+\.(html|css|js)$/.test(file))assets.set('/'+file,git('show',ref+':'+file));
 }
 return assets;
}
// The presentation trace is optional because WebView/Chromium builds differ
// in the trace events they expose. Count browser display submissions separately
// from canvas updates. Neither is a measurement of a monitor's scan-out.
async function traceFrames(page){
 const cdp=await page.context().newCDPSession(page);
 const displayed=[],submitted=[],dropped=[];
 let start,end;
 cdp.on('Tracing.dataCollected',({value})=>{
  for(const e of value){
   if(e.name==='ath-nav-start')start=e.ts;
   if(e.name==='ath-nav-end')end=e.ts;
   if(e.name==='Display::FrameDisplayed'&&e.ph==='I')displayed.push(e.ts);
   if(e.name==='Display::DrawAndSwap'&&e.ph==='X')submitted.push(e.ts);
   if(e.name==='DroppedFrame'&&e.ph==='I')dropped.push(e.ts);
  }
 });
 await cdp.send('Tracing.start',{categories:'blink.user_timing,benchmark,viz,disabled-by-default-devtools.timeline.frame',
  options:'record-as-much-as-possible',transferMode:'ReportEvents'});
 return async()=>{
  try{
   const endEvent=new Promise(done=>cdp.once('Tracing.tracingComplete',done));
   await cdp.send('Tracing.end');
   const {dataLossOccurred}=await endEvent;
   if(dataLossOccurred||!(end>start))throw Error('Incomplete presentation trace');
   const within=ts=>ts>=start&&ts<end;
   const times=displayed.filter(within).sort((a,b)=>a-b);
   const swaps=submitted.filter(within).length;
   const delta=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
   const fps=n=>Math.round(n*1e7/(end-start))/10;
   return {displayed:times.length,displayFPS:times.length?fps(times.length):null,
    swaps,swapFPS:fps(swaps),dropped:dropped.filter(within).length,
    displayP95:delta.length?Math.round(delta[Math.floor(delta.length*.95)]/100)/10:null};
  }finally{await cdp.detach()}
 };
}
require('../tests/editor-page.cjs')(async({p,open,assert,origin})=>{
 p.setDefaultTimeout(60000);
 if(large)await p.setViewportSize({width:1920,height:1080});
 const before=benchmark?sourceAt(benchmark):null;
 const report={scene:example||(study?'block-study':'orchard'),browser:process.env.CHROME_CHANNEL||'chrome',cpu,enhanced,crowd,billow,runs:[]};
 if(before)await p.route(origin+'/editor/*',route=>{
  const file=new URL(route.request().url()).pathname;
  if(!before.has(file))return route.fallback();
  const contentType=file.endsWith('js')?'application/javascript':file.endsWith('css')?'text/css':'text/html';
  return route.fulfill({body:before.get(file),contentType});
 });
 const ready=()=>p.waitForFunction(()=>{
  const f=A.space;
  return f?.frame?.pic&&!f.frame.live&&!f.loading&&f.presented===f.seq&&
   f.frame.pic.width===f.quality.width(false)&&!f.raf&&!f.inFlight;
 });
 // Import the same 64 chunks used for the slab tests. Use the file
 // picker and real hit-tests so a faster but empty frame fails the run.
 async function loadStudy(){
  await p.click('[data-action="choose-world"][data-val="zip"]');
  await p.waitForSelector('#world-load-size');
  await p.evaluate(()=>C.vanilla.prepareModels(C.pack.version));
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.evaluate(()=>A.run('world-file'))]);
  await chooser.setFiles({name:'block-study.zip',mimeType:'application/zip',buffer:Buffer.from(require('./block-study.cjs')())});
  await ready();
  const points=[[69.5,65.5,62.5],[64.5,66,62.5],[59.5,66,62.5]];
  for(const [i,at] of points.entries()){
   await p.click(i?'#stand-copy':'#stand-new');
   const pt=await p.evaluate(at=>{
    const f=A.space;
    return C.projectPoint(f.frame.cam,at.map((v,j)=>v-f.data.origin[j]));
   },at);
   const b=await p.locator('#worldview').boundingBox();
   await p.mouse.click(b.x+b.width*pt.x/1280,b.y+b.height*pt.y/720);
   await ready();
  }
  assert.deepEqual(await p.evaluate(()=>A.space.stands.map(s=>s.at)),points);
 }
 async function start(){
  await open('');
  const startTime=Date.now();
  await p.evaluate(cpu=>{
   for(const k of ['quality','graphics'])localStorage.removeItem('athumbnail.viewfinder.'+k);
   if(cpu)localStorage.setItem('athumbnail.viewfinder.graphics','cpu');
  },cpu);
  await p.locator('[data-action="begin-3d"]:visible').first().click();
  if(study)await loadStudy();
  else if(example){
   await p.click('[data-action="world-group"][data-val="examples"]');
   await p.click('[data-action="choose-world"][data-val="'+example+'"]');
   await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.light.realm);
  }else{
   await p.click('[data-action="choose-world"][data-val="orchard"]');
   await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
  }
  await ready();
  await p.waitForFunction(()=>document.querySelector('#preview-backend')?.dataset.state!=='starting');
  const readyMs=Date.now()-startTime;
  if(enhanced&&!example){
   await p.click('[data-action="finder-pane"][data-val="light"]');
   await p.click('[data-action="light-style"][data-val="studio"]');
   await p.click('[data-action="finder-pane"][data-val="stage"]');
   await ready();
  }
  if(crowd||billow){
   const planned=await p.evaluate(async({crowd,count,billow})=>{
    const d=A.space;
    if(crowd){
     const t=C.worldTeam(C.sceneDimension(d.data));
     const plan=C.planTeam(d.data,t,[[104.5,10,6.5],[155.5,10,47.5]],{mode:'rows'},[],d.stands);
     const wide=Math.round(Math.sqrt(count*1.55)),deep=Math.ceil(count/wide);
     const small=C.planTeam(d.data,t,[[128.5-Math.floor(wide/2),10,21.5],[127.5+Math.ceil(wide/2),10,21.5+deep]],{mode:'rows'},[],d.stands);
     t.points=(count>650?plan:small).points.slice(0,count);d.teams=[t];
     const z=count>650?24:21+deep*.5;
     Object.assign(d.opt,{at:[128,11,z],distance:count>650?56:Math.max(9,wide*1.07),elevation:count>650?39:26});
    }
    if(billow){
     Object.assign(d.sky,{cloud:'billow',coverage:67,cloudDepth:56});
     if(!crowd)Object.assign(d.opt,{at:[128,19,32],distance:28,elevation:-11});
    }
    await d.render();
    return crowd?d.teams[0].points.length:0;
   },{crowd,count,billow});
   if(crowd)assert.equal(planned,count);
   await ready();
  }
  await p.waitForTimeout(450);
  return p.evaluate(readyMs=>{
   const view=document.getElementById('worldview'),q=window.bench={view,frames:[],active:false};
   const record=src=>{if(q.active)q.frames.push([performance.now()-q.start,src.width,A.space.frame.cam.yaw,!!A.space.frame.live,!!src.accelerated])};
   if(C.presentView){
    const present=C.presentView;
    C.presentView=(dest,src,...args)=>{present(dest,src,...args);if(dest===view)record(src)};
   }else{
    // v0.6.2 performed one draw to the preview canvas per frame.
    const ctx=view.getContext('2d'),draw=ctx.drawImage.bind(ctx);
    ctx.drawImage=(src,...args)=>{draw(src,...args);record(src)};
   }
   view.addEventListener('pointerdown',e=>{q.pointer=e.pointerId;q.x=e.clientX;q.y=e.clientY});
   const f=A.space;
   return {version:C.version,readyMs,viewport:[innerWidth,innerHeight],cores:navigator.hardwareConcurrency,
    members:C.teamTotal?.(f.teams)||0,drawn:f.teamHits?.stats,cloud:f.sky?.cloud,
    width:f.quality.width(false),stand:f.stands[0].at,actors:f.stands.length,yaw:f.frame.cam.yaw,backend:document.getElementById('preview-backend')?.dataset.state||'cpu'};
  },readyMs);
 }
 async function run(mode){
  await p.selectOption('#preview-quality',mode);
  const b=await p.locator('#worldview').boundingBox();
  await p.mouse.move(b.x+b.width*.5,b.y+b.height*.5);
  const trace=display?await traceFrames(p):null;
  await p.mouse.down({button:'right'});
  try{
   await p.evaluate(async()=>{
    const q=window.bench;
    if(!q.view.hasPointerCapture(q.pointer))throw Error('No pointer capture');
    const send=(dx,dy)=>q.view.dispatchEvent(new PointerEvent('pointermove',{
     pointerId:q.pointer,isPrimary:true,buttons:2,button:-1,pointerType:'mouse',
     clientX:q.x+dx,clientY:q.y+dy,bubbles:true,cancelable:true}));
    q.frames=[];q.active=true;q.start=performance.now();performance.mark('ath-nav-start');
    await new Promise(resolve=>{
     const frame=()=>{
      const t=performance.now()-q.start;
      if(t>=3200){send(0,0);performance.mark('ath-nav-end');q.stop=performance.now()-q.start;resolve();return}
      const phase=t/3200*2*Math.PI;
      send(67*Math.sin(phase),25*Math.sin(2*phase));
      requestAnimationFrame(frame);
     };
     requestAnimationFrame(frame);
    });
   });
  }finally{await p.mouse.up({button:'right'})}
  const screen=trace?await trace():null;
  await p.waitForTimeout(195);await ready();
  const trial=await p.evaluate(mode=>{
   const q=window.bench;q.active=false;
   if(!q.frames.length||q.frames.at(-1)[3]||q.frames.at(-1)[0]<q.stop)throw Error('No final still frame was composited');
   const frames=q.frames.filter(x=>x[0]<q.stop);
   const intervals=frames.map((x,i)=>x[0]-(frames[i-1]?.[0]||0)).sort((a,b)=>a-b);
   const widths={},angles=new Set();
   for(const [,w,yaw] of frames){widths[w]=(widths[w]||0)+1;angles.add(yaw.toFixed(3))}
   const round=x=>Math.round(x*10)/10;
   const at=p=>round(intervals[Math.floor((intervals.length-1)*p)]||0);
   return {mode,accelerated:frames.filter(f=>f[4]).length,frames:frames.length,angles:angles.size,widths,duration:round(q.stop),fps:round(frames.length*1000/q.stop),
    medianMs:at(.5),p95Ms:at(.95),longestMs:at(1),restored:A.space.frame.pic.width,
    finalMs:round(q.frames.at(-1)[0]-q.stop)};
  },mode);
  return {...trial,...screen};
 }
 for(const tag of before?[benchmark,version]:[version]){
  if(tag===version&&before)await p.unroute(origin+'/editor/*');
  const info=await start(),result={tag,info,trials:[]};
  report.runs.push(result);
  console.log(info);
  assert.equal(info.actors,study?3:example==='void-crossing'?6:example?4:1);
  if(example==='ember-ridge')assert(info.members===81&&info.drawn?.visible>0,'Expected the ridge formation');
  if(crowd)assert.ok(info.drawn?.visible>0&&info.members===count,'Missing rendered crowd');
  if(cpu)assert.equal(info.backend,'cpu');
  if(benchmark&&tag===version){
   assert.deepEqual(info.stand,report.runs[0].info.stand,'different subject location');
   assert.equal(info.width,report.runs[0].info.width,'different viewport');
   assert.equal(info.yaw,report.runs[0].info.yaw,'different camera');
  }
  for(let i=0;i<rounds;i++)for(const mode of modes){
   const row=await run(mode);result.trials.push(row);
   assert.ok(row.angles>=2,'not enough camera movement');
   assert.equal(row.restored,info.width);
   if(mode==='full')assert.deepEqual(Object.keys(row.widths),[String(info.width)]);
   console.log(summary(row));
   if(row.displayFPS)console.log('Browser display',row.displayFPS+' fps','swap',row.swapFPS+' fps','p95',row.displayP95+' ms','GPU composites',row.accelerated+'/'+row.frames);
  }
 }
 const folder=path.join(root,'dist','proof',version);
 fs.mkdirSync(folder,{recursive:true});
 const name='navigation'+(study?'-study':example?'-'+example:'')+(cpu?'-cpu':'')+(large?'-large':'')+(enhanced?'-studio':'')+(crowd?'-crowd'+count:'')+(billow?'-billow':'')+'.json';
 fs.writeFileSync(path.join(folder,name),JSON.stringify(report,null,2)+'\n');
});
function summary(row){
 return [row.mode,row.fps+' fps','p95 '+row.p95Ms+' ms',JSON.stringify(row.widths),'full in '+row.finalMs+' ms'].join(' | ');
}
