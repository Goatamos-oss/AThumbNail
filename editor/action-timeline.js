/* The gallery previews source clips without advancing time in the document.
   Only the numeric pose that was on screen at capture can enter history. */
(()=>{
'use strict';
const C=window.CoverStudio,K=C.clips;
K.transport=(host,change)=>{
 const tr=s=>C.i18n.text(s);
 host.innerHTML=`<div class="pb-timing">
  <button type="button" id="pb-prev" title="上一帧" aria-label="上一帧">◀</button>
  <button type="button" id="pb-play" aria-keyshortcuts="Space"></button>
  <button type="button" id="pb-next" title="下一帧" aria-label="下一帧">▶</button>
  <output id="pb-time"></output>
  <select id="pb-rate" aria-label="播放速度">${[.1,.25,.5,1,2].map(n=>`<option value="${n}">${n}×</option>`).join('')}</select>
 </div>
 <input type="range" min="0" step="any" id="pb-at" aria-label="动画帧">
 <div id="pb-walk">
  <select id="pb-step" aria-label="步态">
   <option value="still">原地</option><option value="walk">行走</option><option value="run">疾跑</option>
  </select>
  <label id="pb-phase-row"><span>起步角度</span><input id="pb-phase" type="range" min="0" max="360" step="1" aria-label="起步角度"></label>
 </div>`;
 const q=id=>host.querySelector('#pb-'+id);
 const play=q('play'),seek=q('at'),step=q('step'),phase=q('phase'),rate=q('rate');
 let pose=null,state=null,shown=null,playing=false,job=0,clock=0,span=0;
 rate.value='0.5';
 function updateButton(){
  play.setAttribute('aria-pressed',String(playing));
  play.textContent=tr(playing?'暂停':'播放');
 }
 function clockText(t){
  const fps=pose.clip.fps;
  q('time').value=(Math.round(t*fps*100)/100)+' f · '+t.toFixed(3)+' s';
  seek.value=t;seek.style.setProperty('--pct',(span?t*100/span:0)+'%');
  seek.setAttribute('aria-valuetext',q('time').value);
 }
 function sync(){
  span=K.duration(pose,state.step);
  state.at=C.clamp(state.at,0,span);
  host.hidden=!span&&!pose.layer;
  q('walk').hidden=!pose.layer;
  step.value=state.step;
  step.querySelector('option[value="run"]').hidden=!!pose.sneak;
  q('phase-row').hidden=state.step==='still';
  phase.value=Math.round(state.phase*360);
  phase.style.setProperty('--pct',100*state.phase+'%');
  seek.max=span;seek.hidden=play.parentElement.hidden=!span;
  clockText(state.at);updateButton();
 }
 function pause(freeze=true){
  cancelAnimationFrame(job);
  const was=playing;
  playing=false;job=0;updateButton();
  if(was&&freeze&&pose){
   if(shown)state={...shown};
   clockText(state.at);change({...state},false);
  }
 }
 function tick(now){
  if(!playing||!pose)return;
  const elapsed=Math.max(0,Math.min(160,now-clock));
  clock=now;state.at+=elapsed*.001*Number(rate.value)*(pose.rate||1);
  if(state.at>=span){
   if(pose.clip.loop&&span>0){
    const start=pose.clip.repeat<span?pose.clip.repeat:0;
    state.at=start+(state.at-span)%(span-start);
   }else{
    pause(false);state.at=span;clockText(span);change({...state},false);return;
   }
  }
  change({...state},true);
  job=requestAnimationFrame(tick);
 }
 function toggle(){
  if(!pose||!span)return;
  if(playing){pause();return}
  if(state.at>=span-.000001)state.at=0;
  playing=true;clock=performance.now();updateButton();
  job=requestAnimationFrame(tick);
 }
 function go(at,live=false){
  if(!pose)return;
  pause(false);state.at=C.clamp(at,0,span);shown=null;
  clockText(state.at);change({...state},live);
 }
 function advance(delta,author=false){
  if(!pose||!span)return;
  const t=playing&&shown?shown.at:state.at;
  if(author){
   const keys=pose.clip.times;
   go(delta>0?keys.find(n=>n>t+1e-6)??span:keys.findLast(n=>n<t-1e-6)??0);
  }else go(t+delta/pose.clip.fps);
 }
 q('prev').onclick=e=>advance(-1,e.shiftKey);
 q('next').onclick=e=>advance(1,e.shiftKey);
 play.onclick=toggle;
 seek.oninput=()=>go(+seek.value,true);
 seek.onchange=()=>go(+seek.value);
 seek.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();e.stopPropagation();advance(e.key==='ArrowLeft'?-1:1,e.shiftKey);
  }
 };
 function setStride(live){
  if(!pose)return;
  pause(false);shown=null;state.step=step.value;state.phase=+phase.value/360;
  sync();change({...state},live,!live);
 }
 phase.oninput=()=>setStride(true);
 phase.onchange=step.onchange=()=>setStride(false);
 return {
  set(p,settings){
   pause(false);shown=null;
   pose=p?.clip?p:null;state=pose?{...settings}:null;
   if(pose)sync();else host.hidden=true;
  },
  shown(frame){
   if(!pose||!frame)return;
   shown={at:frame.at,phase:frame.phase,step:frame.step};
   if(playing)clockText(frame.at);
  },
  samples(){
   if(!pose||!span)return [];
   return Array.from({length:9},(_,i)=>({...state,at:span*i/8}));
  },
  snapshot:()=>pose?{...(playing&&shown||state)}:null,
  toggle,advance,close:()=>pause(false)
 };
};
})();
