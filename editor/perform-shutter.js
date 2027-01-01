// A quiet review strip in the footer and a single unobtrusive live badge.
// One-shot triggers pause on a physics step before another input is applied.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,A=C.app;
const t=(z,e)=>C.i18n?.english?e:z;
const times=[['', '手动','Manual'],['apex','腾空最高点','Jump apex'],['hit','挥击瞬间','Swing'],['step','跨步','Long stride'],
 ['draw','蓄力完成','Full draw'],['land','落地','Landing']];
const best=[['apex','腾空','Apex'],['hit','出手','Swing'],['step','迈步','Stride']];
const title=(list,k)=>t(...list.find(([id])=>k===id).slice(1));
const rate=v=>[.125,.25,.5].includes(Number(v))?Number(v):.25;
const ratio=v=>v===.125?'⅛×':v===.5?'½×':'¼×';
const chevron='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 10l5 5M15 5v10"/></svg>';
P.shutterBar=()=>'<div id="pt-transport" hidden>'+
 '<button id="pt-back-frame" type="button">'+chevron+'</button>'+
 '<label class="pt-poses"><span id="pt-tape" aria-hidden="true"></span>'+
 '<input type="range" id="pt-frames" min="0" step="1" max="0" value="0" aria-label="'+t('挑选最近的姿势','Choose a recent pose')+'"></label>'+
 '<button id="pt-next-frame" type="button">'+chevron+'</button>'+
 '<output id="pt-delta" for="pt-frames"></output>'+
 '<div id="pt-picks">'+best.map(([k,z,e])=>'<button type="button" data-moment="'+k+'">'+t(z,e)+'</button>').join('')+'</div>'+
 '<button id="pt-latest" type="button">'+t('回到定格','Latest')+'</button></div>';
P.shutterUI=cap=>'<div id="pt-capture-tools">'+
 '<label><span>'+t('自动定格','Auto freeze')+'</span><select id="pt-auto" title="'+A.esc(cap('shutter'))+'">'+times.map(([k,z,e])=>'<option value="'+k+'">'+t(z,e)+'</option>').join('')+'</select></label>'+
 '<label><span>'+t('慢速走位','Slow motion')+'</span><button id="pt-slow" type="button"><kbd>'+A.esc(cap('slow'))+'</kbd><span></span></button>'+
 '<select id="pt-rate" aria-label="'+t('慢速倍率','Slow speed')+'">'+[.5,.25,.125].map(v=>'<option value="'+v+'">'+ratio(v)+'</option>').join('')+'</select></label></div>';
P.shutter=({q,modal,el,on,preferences,notice,focus,refresh,persist,review,studio})=>{
 const m=q.moments,cap=id=>P.keys.format(preferences.keys[id]);
 const frames=el('frames'),auto=el('auto'),trigger=el('trigger'),slow=el('slow');
 const picks=Array.from(el('picks').children);
 let ticks=null;
 const clean=v=>{modal.classList.toggle('pt-clean',!!v)};
 const tag=(b,z,e,id)=>{b.title=t(z,e)+' ('+cap(id)+')';b.setAttribute('aria-label',b.title)};
 tag(el('back-frame'),'前一个姿势','Previous pose','earlier');
 tag(el('next-frame'),'后一个姿势','Next pose','later');
 el('transport').title=t('只调整当前角色。方块和粒子留在原位。','Only this actor moves. Blocks and particles stay in place.');
 const mob=()=>!!q.current.source.uid;
 const tones=()=>{
  const v=rate(preferences.slowRate);
  el('rate').value=v;
  slow.setAttribute('aria-pressed',String(m.slow));
  slow.lastElementChild.textContent=m.slow?t('开启','On'):t('关闭','Off');
  auto.querySelector('[value="draw"]').disabled=mob();
  auto.value=m.auto;
  trigger.textContent=[m.slow?ratio(v):'',m.auto?t('抓拍','Auto')+' · '+title(times,m.auto):''].filter(Boolean).join('   ');
  trigger.hidden=!(m.slow||m.auto);
 };
 function sync(){
  tones();
  if(!q.locked)return;
  clean(false);
  const ready=m.count>1;
  el('transport').hidden=!ready;
  el('shortcuts').hidden=ready;
  if(!ready)return;
  const index=m.cursor<0?m.count-1:m.cursor,last=m.count-1;
  if(ticks!==m.best){
   ticks=m.best;
   const content=document.createDocumentFragment();
   for(const s of m.samples){
    const i=document.createElement('i');
    i.dataset.pose=s.hit?'hit':s.air?'air':'walk';
    i.style.setProperty('--h',(6+Math.round(s.wide*10)+(s.air?6:s.hit?4:0))+'px');
    content.append(i);
   }
   el('tape').replaceChildren(content);
   for(const b of picks)b.hidden=m.best[b.dataset.moment]==null;
  }
  frames.max=last;frames.value=index;
  frames.style.setProperty('--progress',(index/last*100)+'%');
  el('back-frame').disabled=index===0;
  el('next-frame').disabled=el('latest').disabled=m.cursor===last;
  el('delta').textContent=m.cursor<0?t('候选','Pinned'):m.offset?String(m.offset)+' ms':t('定格','Now');
  frames.setAttribute('aria-valuetext',el('delta').textContent);
  for(const b of picks)b.setAttribute('aria-pressed',String(m.best[b.dataset.moment]===index));
 }
 function move(i,keep=false){
  try{if(i>=0&&i<m.count&&q.blocking.edit('pose-frame',()=>m.seek(i)))refresh()}catch(e){notice(e.message);sync()}
  if(!keep)focus();
 }
 function toggle(){
  m.slow=!m.slow;tones();focus();
  if(!q.locked)notice(m.slow?t('慢速走位 ','Slow motion ')+ratio(rate(preferences.slowRate)):t('恢复正常速度','Normal speed'),950);
 }
 const arm=v=>{
  m.arm(v);tones();focus();
  if(v)notice(t('下一次自动定格 · ','Freeze once · ')+title(times,v),1550);
  else notice(t('已关闭自动定格','Auto freeze off'),1000);
 };
 on(auto,'change',()=>arm(auto.value));
 on(slow,'click',toggle);
 on(el('rate'),'change',e=>{preferences.slowRate=rate(e.target.value);m.slow=true;persist();tones();focus()});
 on(el('latest'),'click',()=>move(m.count-1));
 on(el('back-frame'),'click',()=>move(m.cursor-1));
 on(el('next-frame'),'click',()=>move(m.cursor+1));
 on(frames,'input',()=>move(frames.valueAsNumber,true));
 on(el('picks'),'click',e=>{
  const key=e.target.closest('[data-moment]')?.dataset.moment;
  if(key)move(m.best[key]);
 });
 function key(e,k){
  if(k==='Comma'||k==='Period'){
   if(!q.locked)review();
   move(m.cursor+(k==='Comma'?-1:1));
   return true;
  }
  if(!['KeyX','KeyT','KeyK','BracketRight','F1'].includes(k))return false;
  if(e.repeat)return true;
  if(k==='KeyX')toggle();
  if(k==='KeyT'){
   const modes=times.map(([id])=>id).filter(id=>id!=='draw'||!mob());
   arm(modes[(modes.indexOf(m.auto)+1)%modes.length]);
  }
  if(k==='F1'){
   if(!q.locked)clean(!modal.classList.contains('pt-clean'));
   else studio()?.clean();
  }
  if(k==='KeyK'||k==='BracketRight'){
   if(!q.locked)review();
   const v=studio();if(k==='KeyK')v?.pin();else v?.next();
  }
  return true;
 }
 function stop(reason){
  review(false);notice(t('已抓拍 · ','Captured · ')+title(times,reason),1400);
 }
 return {key,sync,stop,get rate(){return m.slow?rate(preferences.slowRate):1}};
};
})();
