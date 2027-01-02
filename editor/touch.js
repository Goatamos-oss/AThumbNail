/* Two fingers own the view until BOTH lift. Preserve normal drag,
   selection and pen input when there is only one contact. */
(()=>{
'use strict';
const C=window.CoverStudio;
// A touch opens the same menu as a mouse only after two completed taps.
// Observe in capture phase so drag, pinch and pointer capture stay with the editor.
const targets=new WeakMap();
C.touchMenu=(node,pick,open,signal)=>{
 const rule={node,pick,open};targets.set(node,rule);
 const drop=()=>{if(targets.get(node)===rule)targets.delete(node)};
 signal?.addEventListener('abort',drop,{once:true});
 return drop;
};
let down=null,first=null,lastTouch=null,consumed=null;
const clearTap=()=>{down=null;first=null};
const closeEnough=(a,e,amount)=>Math.hypot(a.x-e.clientX,a.y-e.clientY)<=amount;
const host=e=>e.composedPath().find(n=>targets.has(n));
const mark=e=>({x:e.clientX,y:e.clientY,time:e.timeStamp});
const recent=(s,e,ms)=>s&&e.timeStamp>=s.time&&e.timeStamp-s.time<=ms&&closeEnough(s,e,26);
const watch=(event,fn)=>window.addEventListener(event,fn,{capture:true});
watch('pointerdown',e=>{
 consumed=null;
 lastTouch=e.pointerType==='touch'?mark(e):null;
 if(!lastTouch||!e.isPrimary||e.button!==0||down||e.target.closest?.('input,select,textarea,[contenteditable]')){clearTap();return}
 const node=host(e),rule=node&&targets.get(node),key=rule?.pick(e);
 if(key==null){clearTap();return}
 const interval=window.athInterface.doubleTapMs();
 const pair=first?.rule===rule&&first.key===key&&recent(first,e,interval);
 down={...lastTouch,pair,rule,key,id:e.pointerId};first=null;
});
watch('pointermove',e=>{
 if(down?.id===e.pointerId&&!closeEnough(down,e,10))clearTap();
});
watch('pointercancel',clearTap);
window.addEventListener('blur',clearTap);
document.addEventListener('visibilitychange',clearTap);
watch('pointerup',e=>{
 if(!down||down.id!==e.pointerId)return;
 const {rule,key,pair}=down,ok=recent(down,e,320)&&closeEnough(down,e,10);
 down=null;
 if(!ok||!rule.node.isConnected)return;
 if(!pair){first={...mark(e),rule,key};return}
 consumed=mark(e);
 // Let the normal pointer-up path release its handles and finish selection.
 const token=consumed;
 setTimeout(()=>{
  if(consumed===token&&rule.node.isConnected&&targets.get(rule.node)===rule)rule.open(e,key);
 },0);
});
watch('click',e=>{
 if(e.detail&&recent(consumed,e,700)){e.stopImmediatePropagation();e.preventDefault()}
});
watch('dblclick',e=>{
 if(recent(consumed,e,700)||recent(lastTouch,e,650)&&host(e)){
  e.stopImmediatePropagation();e.preventDefault();
 }
});
// Leave long presses to the browser, including Save Image on real photos.
watch('contextmenu',e=>{
 if(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||!e.pointerType&&recent(lastTouch,e,1700)){
  clearTap();e.stopImmediatePropagation();
 }
});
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
