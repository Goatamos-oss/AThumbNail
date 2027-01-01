'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(60000);
 await open('P003');
 const add=async()=>{
  await p.evaluate(()=>A.run('step','elements'));
  await p.locator('#choices button[data-action=fx][data-val=orb]').first().click();
  // The duel effects drawer has its own shortcut in addition to the shelf.
  assert.equal(await p.locator('#properties [data-action="fx"][data-val=orb]').count(),1);
  await p.waitForFunction(()=>A.s.fx.some(C.isOrb));
 };
 const chosen=()=>p.evaluate(()=>A.s.fx.find(C.isOrb));
 await add();
 const first=await chosen();
 assert.equal(first.bind,await p.evaluate(()=>A.actor().id));assert.equal(first.anchor,'left');
 const result=await p.evaluate(async()=>{
  const s=structuredClone(A.s),a=s.actors.find(a=>a.id===A.actor().id),f=s.fx.find(C.isOrb);
  const hash=frame=>frame.toDataURL();
  const get=()=>C.coverJobs(s,640).find(j=>j.a.id===a.id);
  const draw=job=>C.actorRender(job.a,job.height,job.light);
  const distances=(u,v)=>{
   let n=0,alpha=0,blue=0,red=0;
   for(let k=0;k<u.length;k+=4){
    if(u[k+3]!==v[k+3])alpha++;
    if(u[k]!==v[k]||u[k+1]!==v[k+1]||u[k+2]!==v[k+2])n++;
    blue+=u[k+2]-v[k+2];red+=u[k]-v[k];
   }
   return {n,alpha,blue,red};
  };
  C.validateScene(s);
  const errors=Object.keys(C.orbDefaults).filter(k=>{
   const v=structuredClone(s);v.fx.find(C.isOrb)[k]=501;
   try{C.validateScene(v);return true}catch{return false}
  });
  const render=()=>hash(C.exportCanvas(s,A.background,640,'cover'));
  const prior=render(),job=get(),orig=draw(job);
  const restore=await C.restore(JSON.parse(JSON.stringify(C.serialise(s,true))));
  const stable=hash(C.exportCanvas(restore,A.background,640))===prior;
  const old=hash(C.effectImage(f,312));
  const different=['core','halo','arcs','rays','sparks','phase','flare'].every(k=>old!==hash(C.effectImage({...f,[k]:90},312)));
  const near=C.orbSources(s,[a])[0];
  a.x+=36;a.y-=17;
  const next=C.orbSources(s,[a])[0];
  a.x-=36;a.y+=17;
  const lane=C.actorLane();
  let worker;
  try{
   const other=await C.actorRender(job.a,job.height+7,job.light,false,lane,false);
   const local=C.actorRender(job.a,job.height+7,job.light,false,null,false);
   worker=[!lane.fallback,distances(other.alpha,local.alpha).n,hash(other.img)===hash(local.img)];
  }finally{lane.close()}
  f.spill=0;
  const none=draw(get()).alpha;
  const reflected=distances(orig.alpha,none);
  f.spill=100;f.color='#00cfff';
  const ice=distances(draw(get()).alpha,none);
  f.x=3000;
  const far=distances(draw(get()).alpha,none);
  f.x=firstOffset();f.visible=false;
  const off=distances(draw(get()).alpha,none);
  function firstOffset(){return A.s.fx.find(C.isOrb).x}
  const masked=get().light.orbs;
  f.visible=true;
  const isolated=C.coverJobs(s,640,a.id)[0].light.orbs;
  const origWorker=C.workerExport;
  try{
   C.workerExport=()=>true;
   const async=hash(await C.exportAsync(s,A.background,640,'cover'));
   return {errors,different,worker,stable,async:async===render(),reflected,ice,far,off,masked,isolated,
    dx:next.x-near.x,dy:next.y-near.y};
  }finally{C.workerExport=origWorker}
 });
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.worker,[true,0,true]);
 assert(result.stable&&result.async&&result.different,JSON.stringify(result));
 assert(!result.isolated&&!result.masked);
 assert(result.reflected.n>240&&result.reflected.alpha===0);
 assert(result.ice.blue>result.ice.red+500&&result.ice.alpha===0);
 assert.equal(result.far.n,0);assert.equal(result.off.n,0);
 assert(Math.abs(result.dx-36)<1e-4&&Math.abs(result.dy+17)<1e-4);
 await p.locator('[data-action=orb-color][data-val="#23baff"]').click();
 assert.equal((await chosen()).color,'#23baff');
 await p.click('[data-orb-extra] summary');
 const rays=p.locator('#properties input[type=number][data-field="f.rays"]');
 await rays.fill('31');await rays.press('Tab');
 assert.equal((await chosen()).rays,31);
 assert(await p.locator('[data-orb-extra]').evaluate(el=>el.open));
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.s.fx.find(C.isOrb)?.rays===50);
 assert(await p.locator('[data-orb-extra]').evaluate(el=>el.open));
 await shot(p,'orb-ice');
 await p.selectOption('#properties [data-field="f.bind"]','');
 assert.equal((await chosen()).bind,'');
 await p.selectOption('#properties [data-field="f.bind"]',first.bind);
 assert.equal((await chosen()).anchor,'left');
 await p.locator('[data-action="select-fx"][data-val="'+first.uid+'"]').click();
 await p.keyboard.press('Delete');assert(!await chosen());
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.s.fx.some(C.isOrb));
 assert.equal((await chosen()).color,'#23baff');
 await open('W034');await add();
 await p.locator('[data-action="orb-color"][data-val="#ff5712"]').click();
 await p.waitForTimeout(320);await shot(p,'orb-amber');
 console.log('PASS grip binding and release, real receiver normals, emitter tint, no alpha leaks, worker and PNG parity, history and Delete',result.reflected.n);
});
