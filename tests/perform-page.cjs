'use strict';
// Never acquire a system pointer while running the headless tests. Deliver
// motion and button events to the focused surface in this document only.
module.exports=run=>require('./editor-page.cjs')(async({p,open,shot,origin,assert})=>{
 p.setDefaultTimeout(38000);
 await p.addInitScript(()=>{
  let locked=null;
  Object.defineProperty(document,'pointerLockElement',{get:()=>locked,configurable:true});
  const change=target=>{
   locked=target;queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')));
  };
  Element.prototype.requestPointerLock=async function(){change(this)};
  document.exitPointerLock=()=>{if(locked)change(null)};
  for(const type of ['pointermove','mousemove','pointerup','pointerdown','mousedown','mouseup','wheel','contextmenu']){
   window.addEventListener(type,e=>{
    if(!e.isTrusted||!locked||e.target===locked)return;
    e.stopImmediatePropagation();
    locked.dispatchEvent(new e.constructor(e.type,e));
    if(e.cancelable)e.preventDefault();
   },{capture:true,passive:false});
  }
 });
 p.on('pageerror',err=>console.error(err.stack?.slice(0,520)));
 const scene=async(id='orchard')=>{
  await open('');
  assert(await p.evaluate(()=>!!C.perform));
  await p.locator('[data-action="begin-3d"]:visible').first().click();
  await p.click('[data-action="choose-world"][data-val="'+id+'"]');
  await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
  await idle();
 };
 const idle=()=>p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.frame.live&&A.space.presented===A.space.seq&&!A.space.inFlight&&!A.space.loading);
 try{await run({p,open,shot,origin,scene,idle,assert})}
 catch(err){await shot(p,'perform-failure').catch(()=>{});throw err}
});
