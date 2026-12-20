/* Two fingers own the view until BOTH lift. Preserve normal drag,
   selection and pen input when there is only one contact. */
(()=>{
'use strict';
const C=window.CoverStudio;
C.touchPair=(node,active,begin,update,signal)=>{
 const points=new Map();
 let paired=false,start,base,saved;
 const on=(el,name,fn)=>el.addEventListener(name,fn,{capture:true,passive:false,signal});
 const measure=()=>{
  const [p,q]=points.values();
  return {x:(p.x+q.x)/2,y:(p.y+q.y)/2,span:Math.max(8,Math.hypot(q.x-p.x,q.y-p.y))};
 };
 const reset=()=>{points.clear();paired=false;start=base=saved=null};
 const swallow=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation()};
 // The stage's direct manipulation listener consumes pointerdown in
 // capture phase. Observe contacts first, including touches over a model.
 on(window,'pointerdown',e=>{
  if(e.pointerType!=='touch'||!node.contains(e.target))return;
  if(e.isPrimary&&points.size)reset();
  if(!paired){
   const state=active(e);
   if(!state)return;
   if(!points.size)saved=state;
  }
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===2){
   start=measure();
   base=begin(start,saved);
   paired=true;
  }
  if(!paired)return;
  for(const id of points.keys())if(!node.hasPointerCapture(id)){
   try{node.setPointerCapture(id)}catch{/* Already released during an OS gesture. */}
  }
  swallow(e);
 });
 on(window,'pointermove',e=>{
  if(e.pointerType!=='touch'||!points.has(e.pointerId))return;
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!paired)return;
  swallow(e);
  if(start&&points.size===2){
   const now=measure();update(base,start,now,now.span/start.span);
  }
 });
 const end=e=>{
  if(e.pointerType!=='touch'||!points.delete(e.pointerId))return;
  if(paired){
   swallow(e);start=null;
   if(points.size===2){start=measure();base=begin(start)}
  }
  if(!points.size)reset();
 };
 on(window,'pointerup',end);on(window,'pointercancel',end);
 on(window,'blur',reset);on(document,'visibilitychange',reset);
};
})();
