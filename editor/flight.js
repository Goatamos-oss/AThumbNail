// Camera navigation for the local viewfinder. Changing the pivot should
// preserve the exact projection, including lens shift, FOV and roll-free yaw.
(()=>{
'use strict';
const C=window.CoverStudio;
const rad=Math.PI/180;
const wrap=n=>((n%360)+540)%360-180;
C.attachFlight=(d,{view,mode,motion,refresh})=>{
 const events=new AbortController(),{signal}=events;
 const listen=(target,type,handler,opts={})=>target.addEventListener(type,handler,{...opts,signal});
 const held=new Map();
 const right=d.data.place?-1:1; // Java +Z faces west on screen right.
 const area=d.data.world;
 const stepScale=fine=>fine ? .16 : 1;
 const pressed=k=>{for(const action of held.values())if(action===k)return true;return false};
 const slow=e=>pressed('fine')||!!(e&&keys.isFine(e));
 const lighting=()=>d.pane==='light';
 function turnLight(dx,dy){
  const t=d.tune;
  // Match the on-screen direction of the disc, including Java's reversed X.
  const azimuth=dx?wrap(t.azimuth+dx*right):t.azimuth;
  const altitude=C.clamp(t.altitude+dy,5,88);
  if(t.azimuth===azimuth&&t.altitude===altitude)return;
  t.azimuth=azimuth;t.altitude=altitude;motion();
 }
 const input=el=>el?.closest?.('input,select,textarea,[contenteditable=true]');
 let frame=0,last=0,drag=null,pending=null;
 function discardPending(){
  if(!pending)return;
  clearTimeout(pending.timer);pending=null;
 }
 function start(code,action){
  discardPending();
  if(signal.aborted||d.loading)return;
  focus();if(!lighting())flying(true);
  held.set(code,action);
  if(!frame){
   advance(1/60);last=performance.now();frame=requestAnimationFrame(tick);
  }
 }
 const focus=()=>view.focus({preventScroll:true});
 const keys=C.flightBindings(d,{release,focus,signal});
 function flying(on){
  const opt=d.opt;
  if(on===!!opt.fly)return;
  const cam=C.orbitCamera(opt);
  if(on){
   d.opt={...opt,eye:false,fly:true,at:cam.pos,distance:0,orbit:opt.distance||12};
   // A building can begin outside its voxel box. Permit approaching it
   // from outside and never snap a camera that is already out of bounds.
   const [x,y,z]=cam.pos,margin=d.data.place?0:Math.max(72,Math.ceil(d.opt.orbit*1.3));
   d.opt.borders=[Math.min(-margin,x),Math.max(area.width+margin-.01,x),
    Math.min(-16,y),Math.max(area.height+96,y),Math.min(-margin,z),Math.max(area.depth+margin-.01,z)];
  }else{
   const a=opt.angle*rad,e=opt.elevation*rad,n=C.clamp(opt.orbit||12,3,d.maxDistance);
   const [x,y,z]=cam.pos,k=Math.cos(e)*n;
   d.opt={...opt,fly:false,distance:n,at:[x+Math.sin(a)*k,y-Math.sin(e)*n,z+Math.cos(a)*k]};
   delete d.opt.borders;delete d.opt.orbit;
  }
  d.selected=-1;refresh();
 }
 function advance(dt){
  if(d.loading)return;
  const h=k=>Number(pressed(k));
  if(lighting()){
   const amount=dt*stepScale(slow())*keys.motion.speed/100;
   turnLight(72*amount*(h('right')-h('left')),45*amount*(h('forward')-h('back')));
   return;
  }
  if(!d.opt.fly)return;
  const forward=h('forward')-h('back'),across=(h('right')-h('left'))*right;
  const up=h('up')-h('down');
  const length=Math.hypot(forward,across,up);if(!length)return;
  const n=dt*keys.motion.speed*stepScale(slow())/length;
  const a=d.opt.angle*rad,ca=Math.cos(a),sa=Math.sin(a);
  const delta=[forward*sa+across*ca,up,forward*ca-across*sa];
  const limits=d.opt.borders||[-72,area.width+72,-16,area.height+96,-72,area.depth+72];
  const at=d.opt.at;let moved=false;
  for(let i=0;i<3;i++){
   const v=C.clamp(at[i]+delta[i]*n,Math.min(limits[2*i],at[i]),Math.max(limits[2*i+1],at[i]));
   moved ||= v!==at[i];at[i]=v;
  }
  if(moved)motion();
 }
 const walking=()=>{for(const k of held.values())if(k!=='fine')return true;return false};
 function tick(now){
  frame=0;
  if(d.loading||!walking()||signal.aborted)return;
  advance(C.clamp((now-last)/1000,0,.06));last=now;
  frame=requestAnimationFrame(tick);
 }
 function release(){
  discardPending();held.clear();cancelAnimationFrame(frame);frame=0;
  if(drag&&view.hasPointerCapture(drag.id))view.releasePointerCapture(drag.id);
  drag=null;view.classList.remove('turning');
 }
 listen(window,'keydown',e=>{
  if(d.loading||keys.open||document.querySelector('dialog[open]')||e.defaultPrevented||e.altKey||e.metaKey||e.isComposing||input(e.target))return;
  // Ctrl doubles as vertical movement. Let a command chord reach
  // the workspace without moving the camera or clearing redo first.
  if(d.staging?.busy?.()){discardPending();return}
  if(e.ctrlKey&&['KeyS','KeyZ','KeyY','KeyC','KeyV','KeyD','KeyX','KeyA'].includes(e.code)){
   discardPending();return;
  }
  const action=keys.action(e.code);
  if(!action){
   if(e.target===view&&e.code==='Space')e.preventDefault();
   return;
  }
  const modifier=/^(Shift|Control)/.test(e.code);
  if(e.target!==view&&!drag&&!walking()&&(modifier||e.code==='Space'||e.code.startsWith('Arrow')||e.ctrlKey))return;
  if(e.ctrlKey&&!modifier&&!held.has('ControlLeft')&&!held.has('ControlRight'))return;
  e.preventDefault();e.stopPropagation();
  if(e.repeat||held.has(e.code))return;
  if(action==='fine'){held.set(e.code,action);return}
  if(e.code.startsWith('Control')&&!walking()){
   discardPending();
   pending={code:e.code,action,timer:setTimeout(()=>start(e.code,action),150)};
   return;
  }
  if(pending)start(pending.code,pending.action);
  start(e.code,action);
 },{capture:true});
 listen(window,'keyup',e=>{
  if(pending?.code===e.code)start(e.code,pending.action);
  held.delete(e.code);
  if(!walking()&&frame){cancelAnimationFrame(frame);frame=0}
 },{capture:true});
 listen(window,'blur',release);
 listen(document,'visibilitychange',release);
 listen(document,'focusin',e=>{if(e.target!==view)release()});
 listen(view,'contextmenu',e=>e.preventDefault());
 listen(view,'pointerdown',e=>{
  if(d.loading||drag||!e.isPrimary||![0,2].includes(e.button))return;
  e.preventDefault();focus();
  const look=e.button===2;
  if(lighting()){
   if(!look&&e.pointerType!=='touch')return;
  }else if(look)flying(true);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,look};
  view.setPointerCapture(e.pointerId);view.classList.add('turning');
 });
 listen(view,'pointermove',e=>{
  if(!drag||e.pointerId!==drag.id||!view.hasPointerCapture(e.pointerId)||d.loading)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!dx&&!dy)return;
  drag.x=e.clientX;drag.y=e.clientY;
  const gain=stepScale(slow(e))*keys.motion.sensitivity/100;
  const vertical=keys.motion.invert?-dy:dy;
  if(lighting()){turnLight(dx*.26*gain,-vertical*.22*gain);return}
  if(!drag.look&&d.opt.fly&&!walking())flying(false);
  const look=drag.look||d.opt.fly;
  d.opt.angle=wrap(d.opt.angle+dx*gain*(look ? .26 : -.32)*right);
  const pitch=d.opt.elevation+vertical*gain*(look ? .24 : .2);
  d.opt.elevation=d.opt.eye||look?C.clamp(pitch,-90,90):C.clamp(pitch,Math.min(d.opt.elevation,-35),Math.max(d.opt.elevation,81));
  motion();
 });
 const up=e=>{
  if(drag?.id!==e.pointerId)return;
  drag=null;view.classList.remove('turning');
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(view,type,up);
 listen(mode,'click',()=>{if(!d.loading&&!lighting()){release();focus();flying(!d.opt.fly);motion()}});
 focus();
 return {release,slow,get wheel(){return keys.motion.wheel/100},close(){release();events.abort()}};
};
})();
