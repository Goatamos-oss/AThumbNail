/* Preview a moving player without running a game or moving the live canvas.
   The only write to an editor document is the final, single undo step. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,M=C.motion,{icon,esc}=A;
const choice=(items,group)=>Object.entries(items).map(([key,text])=>
 `<button type="button" data-move-${group}="${key}">${esc(text)}</button>`).join('');
const group=(label,key,items)=>`<div class="mf-group"><b>${label}</b><div class="mf-switch" role="group" aria-label="${label}">${choice(items,key)}</div></div>`;
const slider=(key,label,min,max)=>`<label class="mf-range"><span>${label}</span><output id="mf-${key}-out"></output>
 <input type="range" min="${min}" max="${max}" step="1" id="mf-${key}" data-motion="${key}" aria-label="${label}"></label>`;
const videoAngles={front:0,side:90,rear:180,angle:34};
const travel={idle:'原地',walk:'行走',run:'疾跑'};
const gear=['diamond_sword','netherite_sword','iron_sword','diamond_axe','netherite_axe','mace','shield','trident',
 'diamond_pickaxe','netherite_pickaxe','bow','crossbow','golden_apple','apple','bread','cooked_beef','golden_carrot','potion',
 'honey_bottle','milk_bucket','grass_block','oak_planks','torch','ender_pearl','totem_of_undying','spyglass','goat_horn','brush'];
const viewOf=a=>({yaw:C.turn(a.yaw),pitch:a.pitch,roll:a.roll,perspective:a.perspective,lensShift:a.lensShift});
const clean=a=>{
 const player=structuredClone(a);C.ensureActor(player);
 delete player.stagePose;delete player.sceneLens;delete player.unit;
 return player;
};
// The point and the output camera remain in world space. The preview can
// orbit independently of both, including inside Pose Studio.
A.poseSubjectView=(a,scene=A.space)=>{
 const p=scene?.stands.find(s=>s.id===a.id);
 if(!p||!scene?.frame?.cam)return viewOf(a);
 const cam=scene.frame.cam,view=C.sceneDraft(scene,cam,scene.frame.light);
 const {yaw}=C.stageProjection({...C.backdropDefaults(),view},p);
 return {yaw,pitch:cam.pitch,roll:0,perspective:a.perspective||30,lensShift:0};
};
A.acceptPoseDraft=(target,source)=>{
 target.raScale=source.raScale??100;target.laScale=source.laScale??100;
 for(const k of ['pose','angles','offsets','flex','motionFrame','clipFrame','right','left','hands','dying','elytra','wingSpread']){
  if(source[k]!==undefined)target[k]=structuredClone(source[k]);else delete target[k];
 }
};
function open(options={}){
 if(document.getElementById('motion-picker'))return;
 const embedded=typeof options.commit==='function',scene=A.space;
 const target=embedded?options.actor:A.currentPlayer();
 if(!target||target.mob||target.viewHand)return A.toast('先选中玩家。');
 if(scene?.loading||scene?.staging.busy())return;
 if(scene){scene.history.flush();scene.nav.release()}
 const initial=clean(target),cover=options.view||A.poseSubjectView(initial);
 const remembered=M.valid(initial.motionFrame),start=remembered?{...initial.motionFrame}:M.defaults(initial.right==='item/mace'?'mace':'strike');
 if(!remembered&&initial.right!=='none'&&initial.left==='item/shield')start.side='right';
 let d={...start},shown=null,ready=false,revision=0,closed=false,pending=0,playing=false,speed=.5,startTime=0,seq=-1,originPhase=0;
 const panel=document.createElement('dialog');
 panel.id='motion-picker';panel.setAttribute('aria-labelledby','mf-title');
 panel.innerHTML=`<header><h2 id="mf-title">${icon('play')}原版动作定格</h2><span class="mf-tag">Java · 20 TPS</span><span class="fill"></span>
  <button type="button" class="icon flat" aria-label="关闭" data-mf="cancel">${icon('close')}</button></header>
  <div class="mf-layout">
   <section class="mf-main">
    <div class="mf-tools"><div class="mf-switch">${choice({front:'正面',side:'侧面',rear:'背面',angle:'斜侧',cover:'当前机位'},'view')}</div>
     <span class="fill"></span><button type="button" data-mf="fit" title="重置缩放">${icon('focus')}居中</button></div>
    <div class="mf-stage">
     <canvas id="mf-canvas" tabindex="0" aria-label="玩家动作预览"></canvas>
     <output id="mf-caption"></output><span class="mf-orbit">拖动旋转 · 滚轮缩放</span>
     <output id="mf-error" role="status" hidden></output>
    </div>
    <div class="mf-timeline">
     <div class="mf-scrub"><input id="mf-frame" type="range" min="0" step="1" aria-label="动画帧"></div>
     <div class="mf-transport">
      <button type="button" data-mf="prev" class="icon" title="上一帧" aria-label="上一帧">◀</button>
      <button type="button" id="mf-play" data-mf="play" aria-keyshortcuts="Space"></button>
      <button type="button" data-mf="next" class="icon" title="下一帧" aria-label="下一帧">▶</button>
      <label class="mf-counter"><input type="number" min="0" step="1" id="mf-number" aria-label="帧编号"><span>/</span><output id="mf-total"></output></label>
      <output id="mf-time"></output><span class="fill"></span>
      <select id="mf-speed" aria-label="播放速度">${[.1,.25,.5,1,2].map(n=>`<option value="${n}">${n}×</option>`).join('')}</select>
     </div>
    </div>
   </section>
   <aside class="mf-controls scroll">
    <div class="mf-section"><b>行为</b>
     <div class="mf-actions" role="group" aria-label="行为">${choice(Object.fromEntries(Object.entries(M.actions).map(([k,v])=>[k,v[0]])),'action')}</div></div>
    <div class="mf-section">
     ${group('姿态','posture',{stand:'站立',crouch:'蹲下',prone:'趴下'})}
     <label id="mf-level-row"><input type="checkbox" id="mf-level">贴地持物 <small>封面调整</small></label>
     <div id="mf-move">${group('步态','motion',travel)}</div>
     <div id="mf-stride-tools">
      <div class="mf-switch">${choice({right:'右脚在前',left:'左脚在前'},'lead')}</div>
      ${slider('stride','步幅',0,100)}
     </div>
    </div>
    <div class="mf-section">
     ${group('动作手','side',{right:'右手',left:'左手'})}
     <label class="mf-item"><span>动作手物品</span><select id="mf-main"></select></label>
     <label class="mf-item"><span>另一只手</span><select id="mf-other"></select></label>
     <div id="mf-food"><label><input type="checkbox" id="mf-raise">抬手到嘴边</label>
      <label id="mf-pieces"><input type="checkbox" id="mf-crumbs">食物碎屑</label>
      <small>Java 第三人称默认保持持物姿势，抬手是封面用的额外动作。</small></div>
    </div>
    <details class="mf-section"><summary>视线与步伐</summary>
     ${slider('lookX','抬头低头',-85,85)}${slider('lookY','左右转头',-85,85)}
     <div id="mf-phase-row">${slider('phase','起步角度',0,360)}</div>
    </details>
   </aside>
  </div>
  <footer><span class="mf-shortcut">空格播放或暂停 · 方向键逐帧</span><span class="fill"></span>
   <button type="button" data-mf="reset">还原</button><button type="button" data-mf="cancel">取消</button>
   <button type="button" id="mf-apply" class="primary" data-mf="apply" disabled>${icon('check')}截取这一帧</button></footer>`;
 const q=k=>panel.querySelector('#mf-'+k);
 const canvas=q('canvas'),screen=q('frame'),counter=q('number'),ok=q('apply'),play=q('play');
 const ui={view:{...cover},joint:'ra',floor:true,guides:false,pan:[0,0],zoom:1,gear:true,
  lighting:C.lightFor((scene?.draft||A.s).light,initial),
  onPresent:a=>{if(a.motionFrame)shown={...a.motionFrame}}};
 let base=clean(initial),viewKey='cover';
 const optionList=(sel,current,preferred)=>{
  const keys=[...new Set([preferred,current,'none',initial.right,initial.left,...gear.map(n=>n==='apple'?'item/apple':C.poseItem(n))].filter(Boolean))];
  sel.replaceChildren(...keys.map(key=>new Option(key==='none'?'空手':C.resourceName(key),key)));
  sel.value=current||'none';
 };
 function items(useCurrent=false){
  const k=d.action,r=d.side,l=M.other(r),defaultKey=M.suggest(k);
  const from=initial[r],compatible=k==='strike'&&/_(?:sword|axe)$/.test(from)||k==='mine'&&/_(?:pickaxe|axe|shovel)$/.test(from)||
   k==='eat'&&/(?:apple|beef|bread|carrot|melon|potato|cookie|berries|chicken|porkchop|fish)/.test(from)||
   k==='drink'&&/(?:potion|bottle|bucket)/.test(from)||k==='place'&&from.startsWith('block/');
  const main=useCurrent||compatible||!defaultKey?from:defaultKey;
  const spare=!useCurrent&&main===initial[l]&&main!=='none'&&from!==main?from:initial[l];
  optionList(q('main'),main,defaultKey);optionList(q('other'),spare,initial[l]);
 }
 const preview=(values=d)=>Object.assign(M.bake({...base,hands:{...base.hands}},values),ui.view,{facing:'fixed'});
 // Keep a single model-space film gate while scrubbing. Sampling only
 // happens after the action, outfit or camera changes, never per frame.
 function fitClip(){
  if(!ready||closed)return;
  const n=M.frames(d.action),points=new Set([0,n,d.frame]);
  for(let i=1;i<10;i++)points.add(Math.round(n*i/10));
  if(n===24)points.add(4);
  ui.bounds=C.poseBounds(Array.from(points,frame=>preview({...d,frame})));
 }
 const fail=err=>{
  if(closed)return;
  playing=false;ready=false;ok.disabled=true;updatePlay();
  q('error').hidden=false;q('error').textContent=err?.message||'无法显示这个动作';
 };
 const surface=C.poseViewport.create(canvas,ui,preview,kind=>{
  if(kind==='view'){
   viewKey='';marked('view',viewKey);
   clearTimeout(align);align=setTimeout(()=>{if(!closed&&ready){fitClip();surface.draw()}},100);
  }
 },fail);
 let align;
 function marked(key,value){
  const attr='data-move-'+key;
  for(const b of panel.querySelectorAll('['+attr+']')){
   const yes=b.getAttribute(attr)===value;
   if(b.getAttribute('aria-pressed')!==String(yes))b.setAttribute('aria-pressed',String(yes));
  }
 }
 function updatePlay(){
  play.textContent=C.i18n.text(playing?'暂停':'播放');play.setAttribute('aria-pressed',String(playing));
 }
 function timing(){
  const n=M.frames(d.action);
  screen.max=counter.max=n;screen.value=counter.value=d.frame;
  screen.style.setProperty('--pct',100*d.frame/n+'%');
  q('total').value=n;q('time').value=(d.frame/80).toFixed(3)+' s';
  const f=M.state(d).walk;
  marked('lead',Math.abs(f)<.001?'':f<0?'right':'left');
  if(playing){
   q('phase').value=d.phase;q('phase-out').value=Math.round(d.phase)+'°';
   q('phase').style.setProperty('--pct',100*d.phase/360+'%');
  }
  q('caption').value=C.i18n.text(M.actions[d.action][0])+'  /  '+(d.frame/4).toFixed(2)+' t';
 }
 function sync(){
  marked('action',d.action);marked('posture',d.posture);marked('side',d.side);marked('motion',d.motion);marked('view',viewKey);
  q('move').hidden=M.travel(d.action);q('phase-row').hidden=q('stride-tools').hidden=M.state(d).step==='idle';
  q('food').hidden=!['eat','drink'].includes(d.action);q('pieces').hidden=d.action!=='eat';
  q('level-row').hidden=d.posture!=='prone'||M.travel(d.action);
  q('level').checked=!!d.level;
  q('crumbs').checked=d.crumbs;q('raise').checked=d.raise;q('speed').value=speed;
  for(const input of panel.querySelectorAll('[data-motion]')){
   const k=input.dataset.motion;input.value=d[k];
   q(k+'-out').value=Math.round(d[k])+(k==='stride'?'%':'°');
   input.style.setProperty('--pct',100*(+input.value-input.min)/(input.max-input.min)+'%');
  }
  updatePlay();timing();
 }
 async function reload(){
  const job=++revision;
  ready=false;ok.disabled=true;shown=null;q('error').hidden=true;
  const r=d.side,l=M.other(r),v=q('main').value,w=q('other').value;
  try{
   await C.prepareItems([v,w]);
   if(closed||job!==revision)return;
   base=clean(initial);
   if(base[r]!==v)C.equipHand(base,r,v);
   if(base[l]!==w)C.equipHand(base,l,w);
   ready=true;ok.disabled=false;fitClip();surface.render();
  }catch(err){if(job===revision)fail(err)}
 }
 function animate(now){
  if(!playing||closed)return;
  if(!panel.open||document.hidden){pause();return}
  const elapsed=Math.max(0,Math.floor((now-startTime)*.08*speed)),span=M.frames(d.action);
  if(elapsed!==seq&&ready){
   seq=elapsed;d.frame=elapsed%span;d.phase=M.cyclePhase(d,originPhase,Math.floor(elapsed/span));
   timing();surface.render(true);
  }
  pending=requestAnimationFrame(animate);
 }
 function pause(usePresented=true){
  if(!playing)return;
  playing=false;cancelAnimationFrame(pending);
  if(usePresented&&shown?.action===d.action){d.frame=shown.frame;d.phase=shown.phase}
  sync();surface.render();
 }
 function toggle(){
  if(playing){pause();return}
  if(!ready)return;
  if(d.frame>=M.frames(d.action))d.frame=0;
  playing=true;seq=-1;originPhase=d.phase;startTime=performance.now()-d.frame/(.08*speed);
  updatePlay();pending=requestAnimationFrame(animate);
 }
 function seek(value){
  pause(false);if(!Number.isFinite(value))return;
  d.frame=C.clamp(Math.round(value),0,M.frames(d.action));timing();surface.render();
 }
 function change(key,value){
  pause();
  if(key==='view'){
   ui.view=value==='cover'?{...cover}:{...cover,yaw:videoAngles[value],pitch:0,roll:0,lensShift:0,perspective:24};
   viewKey=value;ui.zoom=1;ui.pan=[0,0];
  }else if(key==='action'){
   if(value===d.action)return;
   const old=M.state(d),preset=M.defaults(value);
   d={...preset,posture:d.posture,motion:M.travel(value)?value:old.step,phase:d.phase,stride:d.stride,
    raise:d.raise,crumbs:d.crumbs,level:!!d.level,side:value==='guard'?'left':d.action==='guard'?'right':d.side};
   items();reload();
  }else if(key==='lead'){
   const cycle=M.state(d).phase*180/Math.PI-d.phase;
   d.phase=((value==='right'?180:0)-cycle%360+360)%360;
   if(!d.stride)d.stride=100;
  }else if(key==='side'&&value!==d.side){
   d.side=value;reload();
  }else d[key]=value;
  shown=null;sync();if(ready){fitClip();surface.render()}
 }
 function close(){
  if(closed)return;
  closed=true;revision++;clearTimeout(align);cancelAnimationFrame(pending);surface.close();
  if(panel.open)panel.close();panel.remove();
 }
 function apply(){
  if(!ready||closed)return;
  pause();
  if(!embedded&&(scene!==A.space||target!==A.currentPlayer()||scene?.loading)){close();return}
  try{
   const next=M.bake(structuredClone(base),d);
   if(embedded)options.commit(next);
   else A.editPlayer(target,a=>A.acceptPoseDraft(a,next),false);
   close();
  }catch(err){fail(err)}
 }
 screen.oninput=()=>seek(screen.valueAsNumber);
 counter.onchange=()=>seek(counter.value===''?d.frame:counter.valueAsNumber);
 for(const node of [q('main'),q('other')])node.onchange=()=>{pause();reload()};
 q('speed').onchange=e=>{speed=+e.target.value;originPhase=d.phase;seq=-1;startTime=performance.now()-d.frame/(.08*speed)};
 for(const k of ['raise','crumbs','level'])q(k).onchange=e=>change(k,e.target.checked);
 for(const input of panel.querySelectorAll('[data-motion]'))input.oninput=()=>change(input.dataset.motion,+input.value);
 const commands={play:toggle,cancel:close,apply,prev:()=>{pause();seek(d.frame-1)},next:()=>{pause();seek(d.frame+1)},
  fit:()=>{ui.zoom=1;ui.pan=[0,0];fitClip();surface.render()},
  reset:()=>{pause();d={...start};items(remembered);change('view','cover');reload()}};
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.mf){commands[b.dataset.mf]?.();return}
  for(const k of ['view','action','side','posture','motion','lead']){
   const v=b.getAttribute('data-move-'+k);if(v!==null){change(k,v);return}
  }
 });
 panel.addEventListener('keydown',e=>{
  e.stopPropagation();if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.ctrlKey||e.metaKey){if(['s','z','y'].includes(e.key.toLowerCase()))e.preventDefault();return}
  if(e.target.matches('input:not(#mf-frame),select,summary,textarea'))return;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();pause();seek(d.frame+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?4:1));
  }
 });
 panel.oncancel=e=>{e.preventDefault();close()};panel.onclose=close;
 document.body.append(panel);panel.showModal();items(remembered);sync();reload();canvas.focus({preventScroll:true});
}
A.openMotion=open;
A.motionActions={'motion-picker':()=>open()};
})();
