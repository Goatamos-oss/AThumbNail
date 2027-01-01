'use strict';
// Exercise the real modal, including the ordinary fallback used by older
// WebViews. Input is dispatched in bursts before one display callback.
require('./perform-page.cjs')(async({p,scene,idle,assert})=>{
 const errors=[];p.on('pageerror',error=>errors.push(error.message));
 await scene('orchard');
 const rig=()=>p.evaluate(()=>JSON.stringify(A.space.cameras.save()));
 const before=await rig();
 await p.evaluate(()=>{
  const start=C.perform.walkControls;
  C.perform.walkControls=options=>{
   window.actor=options.q;window.prefs=options.preferences;
   const control=start(options);window.control=control;return control;
  };
  window.move=(x,y,absolute=false)=>{
   const delta=absolute?{clientX:x,clientY:y}:{movementX:x,movementY:y};
   document.getElementById('pt-focus').dispatchEvent(new MouseEvent('mousemove',{...delta,bubbles:true}));
  };
  window.inspectPilot=()=>[actor.state.pitch,actor.state.heading,actor.sign,actor.camera.mode,A.space.opt.elevation];
 });
 const stage=(mode='move',mouse='locked')=>p.waitForSelector('#perform[data-mode='+mode+'][data-mouse='+mouse+']');
 const key=k=>p.keyboard.press(k);
 const mode=(name)=>p.waitForFunction(m=>actor.camera.mode===m,name);
 const near=(a,b)=>assert(Math.abs(a-b)<1e-6,String(a)+' != '+String(b));
 const burst=async(points,absolute=false)=>p.evaluate(async({points,absolute})=>{
  const start=inspectPilot();
  for(const [x,y] of points)move(x,y,absolute);
  await new Promise(a=>requestAnimationFrame(()=>requestAnimationFrame(a)));
  return [start,inspectPilot(),C.performEngine.sensitivity(prefs.sensitivity)*(prefs.invert?-1:1)];
 },{points,absolute});
 async function check(dx,dy,points,absolute=false){
  const [start,end,gain]=await burst(points,absolute);
  near(end[0],start[0]+gain*dy);
  near((end[1]-start[1]-end[2]*Math.abs(gain)*dx+540)%360-180,0);
  if(start[3]==='first')near(end[4],end[0]);
  return end;
 }
 await p.click('#perform-open');await stage();await idle();
 await check(7,-2,[[3,-920],[1,-2],[3,0]]);
 await key('e');await p.waitForSelector('#pt-gear:visible');
 await key('Escape');await stage();
 await check(-5,3,[[-2,630],[-3,3]]);
 await key('q');await stage('hold','off');await key('q');await stage();
 await check(0,0,[[4096,-2048]]);
 await p.waitForTimeout(120);
 await check(1200,-9,Array.from({length:60},(_,i)=>[20,i<9?-1:0]));
 await check(0,0,Array.from({length:5},()=>[[1,3],[-1,-3]]).flat());
 await check(-5,20,[[-5,-651],[0,20]]);
 for(const name of ['follow','front','first']){
  await key('F5');await mode(name);
  await check(9,-1,[[6,0],[2,-770],[1,-1]]);
 }
 await p.evaluate(()=>{prefs.invert=true;prefs.sensitivity=245});
 await check(5,-1,[[4,-1],[1,190]]);
 await p.evaluate(()=>{prefs.invert=false;prefs.sensitivity=100});
 const [pre,post]=await p.evaluate(()=>{
  const pre=inspectPilot();move(43,-17);
  document.getElementById('pt-focus').dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',bubbles:true}));
  return [pre,inspectPilot()];
 });
 near(post[0],pre[0]-.15*17);
 await stage('hold','off');
 console.log('PASS isolated pitch jumps, retained horizontal input, E / Q / F5, 180° burst, inverted and same-frame freeze');
 await key('q');await stage();
 const [blur,beforeResume]=await p.evaluate(()=>{
  const point=inspectPilot();move(-5,-15);
  window.dispatchEvent(new Event('blur'));move(65,290);return [point,inspectPilot()];
 });
 await stage('hold','off');near(blur[0],beforeResume[0]);near(blur[1],beforeResume[1]);
 await p.evaluate(()=>{
  const node=document.getElementById('pt-focus');
  const original=node.requestPointerLock.bind(node);window.types=[];
  node.requestPointerLock=options=>{
   types.push(!!options?.unadjustedMovement);
   if(options)return Promise.reject(new DOMException('Raw unavailable','NotSupportedError'));
   return original();
  };
 });
 await key('q');await stage();assert.deepEqual(await p.evaluate(()=>types),[true,false]);
 await key('q');await stage('hold','off');
 await p.evaluate(()=>{document.getElementById('pt-focus').requestPointerLock=undefined});
 await key('q');await stage('move','free');
 await p.evaluate(()=>document.getElementById('pt-focus').dispatchEvent(new MouseEvent('mouseleave')));
 await check(5,8,[[91,112],[96,120]],true);
 await p.evaluate(()=>document.getElementById('pt-focus').dispatchEvent(new MouseEvent('mouseleave')));
 await check(2,-1,[[900,680],[902,679]],true);
 await key('q');await stage('hold','off');await p.click('#pt-cancel');
 await idle();assert.equal(await rig(),before);assert.deepEqual(errors,[]);
 console.log('PASS blur discards pending aim, raw fallback, unlock/re-entry, output rig invariant');
});
