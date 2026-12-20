'use strict';
// Receiver and silhouette checks on the actual 2D compositor. Library icons,
// saved covers without the opt-in field and airborne mobs must stay ungrounded.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F056');
 const inventory=await p.evaluate(async()=>{
  const bad=[],land=[];
  for(const id of Object.keys(C.mobs).filter(C.mobAvailable)){
   if(!C.mobGroundDefault(id))continue;
   land.push(id);
   const a=C.mobSprite(C.labelLayer(id),120,C.defaultLight,'cast');
   if(!a?.ground||!a.mobFeet||!a.soles.every(v=>v.length===4&&v.flat().every(Number.isFinite)))bad.push(id);
  }
  await A.replace(C.emptyProject(false));
  A.addLabel(C.labelLayer('mob-pig',{x:491,y:380,width:262}));
  return {land:land.length,bad,skip:['mob-ghast','mob-cod','mob-wither','mob-ender-dragon'].filter(C.mobGroundDefault)};
 });
 assert.ok(inventory.land>=60);assert.deepEqual(inventory.bad,[]);assert.deepEqual(inventory.skip,[]);
 const box=p.locator('[data-field="o.mobGround"]').last();
 assert.ok(await box.isChecked());
 await p.locator('details:has(>summary):has([data-field="o.mobGround"]) > summary').last().click();
 await box.uncheck();
 assert.strictEqual(await p.evaluate(()=>A.s.labels.at(-1).mobGround),false);
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>C.app.s.labels.at(-1).mobGround);
 assert.ok(await box.isChecked()&&await box.isVisible());
 const checks=await p.evaluate(async()=>{
  const doc=structuredClone(C.serialise(A.s,true));
  const saved=await C.restore(doc);
  delete doc.project.labels.at(-1).mobGround;
  const old=await C.restore(doc);
  doc.project.ref='F056';
  const template=await C.restore(doc);
  doc.project.ref='';
  doc.project.labels.at(-1).mobGround=false;
  const explicit=await C.restore(doc);
  doc.project.labels.at(-1).mobGround='no';
  let rejected=false;
  try{await C.restore(doc)}catch{rejected=true}
  const d=old.labels.at(-1),w=640,h=360,bg=C.canvas(w,h),ctx=bg.getContext('2d');
  ctx.fillStyle='#d5d5d5';ctx.fillRect(0,0,w,h);
  Object.assign(old.light,{angle:-50,elevation:52,shadow:77,contact:78,shadowSoft:2,bloom:0});
  function render(mode){
   const c=C.canvas(w,h);
   old.light.shadowMode=mode;C.drawCover(c,old,bg,w);
   return c.getContext('2d').getImageData(0,0,w,h).data;
  }
  const legacy=render('cast');
  d.mobGround=false;
  const off=render('cast');
  const changed=off.some((v,i)=>v!==legacy[i]);
  const preserved=!template.labels.at(-1).mobGround&&explicit.labels.at(-1).mobGround===false;
  const results=[];
  for(const flip of [false,true]){
   d.flip=flip;d.mobGround=true;
   const clean=render('none');
   for(const mode of ['contact','round','cast']){
    const b=render(mode);
    let count=0,x=0,y=0;
    for(let i=0;i<b.length;i+=4)if(clean[i]-b[i]>12){
     count++;x+=(i/4)%w;y+=Math.floor(i/(4*w));
    }
    results.push({mode,flip,count,x:Math.round(x/count-d.x/2),y:Math.round(y/count-d.y/2)});
   }
  }
  const large=C.mobSprite(d,610,C.defaultLight,'cast');
  const moving=C.mobSprite(d,610,C.defaultLight,'cast',true);
  const edited=C.mobSprite({...d,mobYaw:d.mobYaw+5},610,C.defaultLight,'cast',true);
  return {restored:saved.labels.at(-1).mobGround,rejected,changed,preserved,results,
   reused:moving===large,preview:edited.sc*32};
 });
 console.log('Land mobs',inventory.land,checks);
 assert.ok(checks.restored&&checks.rejected&&checks.changed&&checks.preserved);
 assert.ok(checks.reused&&checks.preview<=416);
 const r=checks.results;
 for(const v of r)assert.ok(v.count>20&&v.y>0,JSON.stringify(v));
 for(const i of [0,3]){
  assert.ok(r[i+1].count>r[i].count);
  assert.ok(r[i+2].count>r[i].count&&r[i+2].x>0,'cast shadows follow the light after flipping');
 }
 const group=await p.evaluate(async()=>{
  const scene=C.emptyProject(false);
  scene.labels=['mob-pig','mob-cow','hen','mob-cod','mob-ghast','mob-ender-dragon'].map((id,i)=>
   C.labelLayer(id,{canvasLocked:i===1,mobGround:false,visible:false}));
  await A.replace(scene);
  A.run('land-shadows');
  return A.s.labels.map(d=>d.mobGround);
 });
 assert.deepEqual(group,[true,false,true,false,false,false]);
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>A.s.labels.length===6&&A.s.labels.every(d=>d.mobGround===false));
 console.log('PASS grounded mobs, bulk shadow recovery, direction, UI undo, templates and migration');
});
