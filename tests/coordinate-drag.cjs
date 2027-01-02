'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await p.setViewportSize({width:1480,height:910});
 p.setDefaultTimeout(5500)
 async function scrub(q,segments,cancel=false){
  const label=p.locator(q).first();await label.scrollIntoViewIfNeeded();
  const box=await label.boundingBox();assert(box,q);
  let x=box.x+box.width*.5,y=box.y+box.height*.5;
  await p.mouse.move(x,y);await p.mouse.down();
  for(const [dx,fine] of segments){
   if(fine)await p.keyboard.down('Shift');
   x+=dx;await p.mouse.move(x,y,{steps:5});if(fine)await p.keyboard.up('Shift');
  }
  if(cancel)await p.keyboard.press('Escape');await p.mouse.up();
  await p.waitForTimeout(240);
 }
 {
 await open('F056');
 if(await p.locator('#modal').isVisible())await p.keyboard.press('Escape');
 await p.evaluate(()=>{A.selectObject(A.s.actors[0].id);A.directPick=true;A.refresh(true)});
 const peek=()=>p.evaluate(()=>{const a=A.actor();return {x:a.x,y:a.y,rotation:a.rotation,size:a.size}});
 const before=await peek();
 const x='.desk-xy label:first-child span';
 await scrub(x,[[-30,false]]);const moved=await peek();
 assert.equal(moved.x,before.x-30);
 await scrub(x,[[-40,false],[-20,true]]);const second=await peek();assert.equal(second.x,moved.x-40.05);
 await scrub(x,[[-30,false]],true);assert.deepEqual(await peek(),second);
 await p.keyboard.press('Control+z');await p.waitForTimeout(230);assert.deepEqual(await peek(),moved);
 await p.keyboard.press('Control+y');await p.waitForTimeout(230);assert.deepEqual(await peek(),second);
 await p.fill('.desk-xy input[data-field="a.x"]','267');await p.press('.desk-xy input[data-field="a.x"]','Tab');
 assert.equal((await peek()).x,267);
 }
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 const idle=()=>p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.frame.live&&A.space.presented===A.space.seq&&!A.space.inFlight&&!A.space.loading);
 await idle();
 {
 await p.evaluate(()=>{
  window.f=A.space;const a=f.stands[0];a.raise=1.3;
  f.staging.choose(a.id);
 });
 const details=k=>p.evaluate(k=>{const d=document.querySelector('#lens [data-section="'+k+'"]');if(!d)throw Error(k);d.open=true},k);
 const val=()=>p.evaluate(()=>{let s=f.stands[0];return {at:s.at,y:s.at[1]+(s.raise||0),heading:s.heading,rotation:f.draft.actors[0].rotation,fields:Array.from(document.querySelectorAll('.stage-coords input'),i=>+i.value)}});
 await details('transform');
 const a=await val();
 assert.equal(a.y,a.fields[1]);assert.equal(await p.locator('[data-camera=stand-raise]').count(),0);
 let y='.stage-coords label:nth-child(2) b';
 await scrub(y,[[-200,true]]);
 let b=await val();assert(Math.abs(b.y-a.y+.5)<.0001);
 await details('transform');await scrub(y,[[-8,false],[-80,true]]);
 let c=await val();assert(Math.abs(c.y-b.y+.6)<.0001);
 await details('transform');await scrub(y,[[-12,false]],true);assert.deepEqual(await val(),c);
 await details('transform');await p.fill('input[data-coord="1"]','11.8');await p.press('input[data-coord="1"]','Enter');await p.locator('#worldview').focus();await p.waitForTimeout(200);
 let d=await val();assert(Math.abs(d.y-11.8)<.0001);
 await details('orientation');const angle=k=>'#lens .row:has(input[data-camera=stand-'+k+']) span';
 await scrub(angle('heading'),[[-20,false]]);let e=await val();assert(Math.abs(e.heading-d.heading+10)<.11);
 await details('orientation');await scrub(angle('rotation'),[[-34,false]],true);assert.deepEqual(await val(),e);
 }
 {
 await p.click('[data-action=finder-pane][data-val=camera]');
 const shoot=()=>p.evaluate(()=>structuredClone(A.space.opt));
 const height='#lens .row:has(input[data-camera=height]) span';
 let original=await shoot();
 await scrub(height,[[-200,true]]);await idle();const b=await shoot();
 const read=()=>p.locator('input[type=number][data-camera=height]').inputValue();
 assert(Math.abs(b.at[1]+.5-original.at[1])<.002);
 await scrub(height,[[-80,false]],true);await idle();
 const c=await shoot();assert(Math.abs(b.at[1]-c.at[1])<.001);
 let heading='#lens .row:has(input[data-camera=angle],input[data-camera=yaw]) span';
 await scrub(heading,[[-10,false]]);await idle();assert.notEqual((await shoot()).angle,c.angle);
 }
});
