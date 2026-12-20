/* Full-size, local pose browser. All thumbnails use the person's own
   rig. The reference camera and the inspection orbit never move the stage. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,K=C.clips,{$,icon,esc}=A;
const savedKey='athumbnail.pose.favorites.v1',recentKey='athumbnail.pose.recent.v1';
function read(key){
 try{
  const list=JSON.parse(localStorage.getItem(key));
  return Array.isArray(list)?[...new Set(list.filter(id=>typeof id==='string'&&Object.hasOwn(C.poseChoices,id)))]:[];
 }catch{return []}
}
function store(key,list){
 try{localStorage.setItem(key,JSON.stringify(list));return true}catch{return false}
}
A.seenPose=id=>{if(Object.hasOwn(C.poseChoices,id))store(recentKey,[id,...read(recentKey).filter(k=>k!==id)].slice(0,40))};
const fixed=(a,view)=>Object.assign(a,view,{facing:'fixed',rotation:0});
const strip=(list,key)=>Object.entries(list).map(([val,title])=>
 `<button type="button" data-pb-${key}="${val}">${esc(title)}</button>`).join('');
const viewNames={result:'套用效果',suggest:'推荐机位',eye:'平视',side:'侧面'};
function browse(options={}){
 if($('pose-browser'))return;
 const scene=A.space,nested=typeof options.commit==='function';
 const army=nested?!!options.army:!scene&&A.selection==='army';
 const target=nested?options.actor:army?A.s.army:A.currentPlayer();
 if(!target)return A.toast('先选中玩家。');
 if(scene){if(scene.loading||!scene.frame||scene.staging.busy())return;scene.history.flush();scene.nav.release()}
 const initial=army&&!nested?C.guardActor({...target,lookUp:0}):structuredClone(target);
 C.ensureActor(initial);
 delete initial.unit;delete initial.stagePose;delete initial.sceneLens;
 const bound=!!scene||army||!!C.placedStand(A.s.background,target);
 const current=options.view||A.poseSubjectView(initial);
 const sharedFilters=!scene&&!nested&&A.step==='actors'&&(army?A.armyTab:A.tab)==='pose';
 const favorites=new Set(read(savedKey)),recent=read(recentKey),personal=new Map(),M=C.motion;
 const initialKey=C.poseKey(initial);
 let key=initialKey,category=sharedFilters?A.category||'':'',filter='all',mode='result',matches=[],isClosed=false,wantedKit=false;
 let motion=null,useItem=true,personalReady=false,reading=false;
 let ready=false,token=0,applied=null,preview=null,thumbFrame=0,refocus=0,align;
 let delivered=new WeakSet(),loading=null;
 const local=id=>id?.startsWith('local-');
 const lookup=id=>local(id)?K.local[Number(id.slice(6))]:personal.get(id)||C.poseChoices[id];
 wantedKit=!army&&initial.left==='none'&&initial.right==='none';
 const dialog=document.createElement('dialog');dialog.id='pose-browser';
 dialog.setAttribute('aria-labelledby','pb-title');
 dialog.innerHTML=`<header>
   <h2 id="pb-title">${icon('bone')}动作库</h2><output id="pb-count"></output>
   <span class="fill"></span>
   <button type="button" class="flat" id="pb-motion" data-pb="motion" ${army?'hidden':''}>${icon('play')}原版定格</button>
   <button type="button" id="pb-import" data-pb="import" title="支持 MI、Emotecraft、Blockbench 和玩家动作包">${icon('folder')}导入动画</button>
   <input hidden id="pb-files" type="file" multiple accept=".miframes,.bbmodel,.json,.jar,.zip">
   <button type="button" class="flat icon" data-pb="close" aria-label="关闭">${icon('close')}</button>
  </header>
  <div class="pb-layout">
   <section class="pb-list">
    <div class="pb-filters">
     <div class="pb-head">
      <label class="search">${icon('search')}<input type="search" id="pb-search" aria-label="搜动作、作者、道具…" placeholder="搜动作、作者、道具…" autocomplete="off"></label>
      <select id="pb-field" aria-label="动作来源">${A.option({'':'全部来源',...C.poseFields,classic:'经典动作',local:'本次导入',personal:'我的动作'},sharedFilters?A.poseField:'')}</select>
      <div class="pb-track">${strip({all:'全部',vanilla:'原版',personal:'我的动作',favorites:'收藏',recent:'最近'},'filter')}</div>
     </div>
     <div class="pb-kinds" role="group" aria-label="动作类别">${strip({'':'全部动作',...C.poseKinds},'kind')}</div>
     <div id="pb-notice" role="status" hidden></div>
    </div>
    <div class="scroll" id="pb-scroll">
     <div class="pb-grid" id="pb-grid"></div>
     <div id="pb-empty" hidden><p>没有找到动作，试试其他关键词。</p><button type="button" data-pb="reset">清除筛选</button></div>
    </div>
   </section>
   <section class="pb-inspect">
    <div class="pb-heading"><div><strong id="pb-name"></strong><p id="pb-label"></p></div>
      <button type="button" class="pb-fav icon" id="pb-save" data-pb="save" title="收藏动作" aria-label="收藏动作">${icon('star')}</button></div>
    <div class="pb-stage"><canvas id="pb-canvas" tabindex="0" aria-label="玩家动作预览"></canvas>
     <div class="pb-track pb-cameras">${strip(viewNames,'cam')}</div>
     <output id="pb-view"></output>
     <button type="button" class="icon" data-pb="focus" aria-label="重置缩放" title="重置缩放">${icon('focus')}</button>
     <p id="pb-error" hidden></p>
    </div>
    <div class="pb-details">
     <div id="pb-timeline" hidden></div>
     <div id="pb-posture" class="pb-track" role="group" aria-label="姿态" hidden>${strip({stand:'站立',crouch:'蹲下',prone:'趴下'},'posture')}</div>
     <div id="pb-credit"><a id="pb-source" target="_blank" rel="noopener noreferrer" class="external"></a><small id="pb-point"></small></div>
     <label id="pb-keep-row" ${bound?'hidden':''}><input type="checkbox" id="pb-keep" ${initial.keepView?'checked':''}>保留当前机位</label>
     <p id="pb-fixed" ${bound?'':'hidden'}>${army?'保留队列朝向和装备':'保留 3D 镜头和人物站位'}</p>
     <label id="pb-kit-row" hidden><input type="checkbox" id="pb-kit"><span>使用推荐装备</span><small id="pb-gear"></small></label>
    </div>
   </section>
  </div>
  <footer><span class="pb-help">拖动旋转 · 空格播放 · 方向键逐帧 · Shift 跳关键帧</span><span class="fill"></span>
   <button type="button" data-pb="close">取消</button>
   <button type="button" class="primary" data-pb="apply" id="pb-apply" disabled>${icon('check')}${army?'应用到人群':'应用动作'}</button></footer>`;
 const el=id=>dialog.querySelector('#pb-'+id);
 const search=el('search'),field=el('field'),list=el('grid'),scroller=el('scroll'),canvas=el('canvas');
 if(sharedFilters)search.value=A.query||'';
 if(!Object.hasOwn(C.poseKinds,category))category=Object.keys(C.poseKinds).find(k=>C.poseKinds[k]===category)||'';
 const timeline=K.transport(el('timeline'),(state,live,fit)=>{
  if(!ready||!(pose()?.clip||motion))return;
  applied=preview=make(pose(),checked(),wantedKit,state);
  if(fit)fitClip();
  surface.render(live);
 });
 const ui={view:{...current},joint:'ra',floor:true,guides:false,gear:true,zoom:1,pan:[0,0],
  onPresent:a=>{
   if(!ready)return;
   if(motion&&a.motionFrame&&delivered.has(a.motionFrame))timeline.shown(M.timing(a.motionFrame));
   else if(a.clipFrame&&delivered.has(a.clipFrame))timeline.shown(a.clipFrame);
  },
  lighting:C.lightFor((scene?.draft||A.s).light,initial)};
 const model=()=>{
  const a=fixed({...preview||initial},ui.view);
  if(a.clipFrame)delivered.add(a.clipFrame);
  if(a.motionFrame)delivered.add(a.motionFrame);
  return a;
 };
 const failure=e=>{
  if(isClosed)return;
  timeline.close();
  ready=false;el('apply').disabled=true;el('error').hidden=false;
  el('error').textContent=e?.message||'无法显示这个动作';
 };
 const surface=C.poseViewport.create(canvas,ui,model,kind=>{
  if(kind==='view'){
   mode='';viewText();clearTimeout(align);
   align=setTimeout(()=>{if(!isClosed&&ready){fitClip();surface.draw()}},120);
  }
 },failure);
 const kits=p=>!!(!army&&(p?.kit?.right||p?.kit?.left||p?.kit?.wing));
 const checked=()=>!bound&&!el('keep').checked;
 const pose=()=>lookup(key);
 // Opting in changes just the suggested hands or wings. The skin,
 // armor, world coordinates and the other subjects are never replaced.
 function make(p,angle,equip,settings,card=false){
  const next=structuredClone(initial);
  next.dying=false;
  next.keepView=!angle;
  if(angle)next.facing='fixed';
  if(p.personal){
   C.applyPose(next,p.personal,{camera:angle,grip:true});return next;
  }
  if(p.motion){
   const source=card?p.motion:motion||p.motion;
   settings={motionFrame:settings?M.fromTiming(source,settings):source,equip:!army&&(card||useItem)};
  }
  C.applyPreset(next,p,angle,settings);
  if(equip&&kits(p))C.poseKit(next,p);
  return next;
 }
 function fitClip(){
  ui.bounds=C.poseBounds([model(),...timeline.samples().map(s=>fixed(make(pose(),checked(),wantedKit,s),ui.view))]);
 }
 function mark(group,value){
  const name='data-pb-'+group;
  for(const b of dialog.querySelectorAll('['+name+']'))b.setAttribute('aria-pressed',String(b.getAttribute(name)===value));
 }
 function viewText(){
  mark('cam',mode);
  const a=ui.view;
  const n=Math.round((a.yaw+540)%360-180);
  el('view').value=(mode?'':C.i18n.text('自由视角')+' · ')+'Y '+n+'°　X '+Math.round(a.pitch)+'°';
 }
 function orbit(where){
  if(!ready||!pose())return;
  mode=where;
  const ref=A.poseSubjectView(make(pose(),true,false),null);
  ui.view=where==='result'?(checked()?ref:{...current}):where==='suggest'?ref:
   {...ref,yaw:where==='eye'?ref.yaw:90,pitch:0,roll:0,perspective:0,lensShift:0};
  ui.zoom=1;ui.pan=[0,0];fitClip();
  viewText();surface.render();
 }
 function favorite(){
  const yes=favorites.has(key);
  el('save').setAttribute('aria-pressed',String(yes));
  el('save').setAttribute('aria-label',yes?'取消收藏':'收藏动作');
  el('save').title=yes?'取消收藏':'收藏动作';
  for(const b of list.querySelectorAll('button[aria-pressed=true]'))b.classList.toggle('pb-starred',yes);
 }
 const label=p=>[p.group,C.poseFields[p.field]||(p.personal?'我的动作':p.field==='local'?K.formats[p.clip.type]:'经典动作')].map(t=>C.i18n.text(t)).join(' · ');
 async function choose(id,modeToUse='result',state=null){
  const seq=++token;
  timeline.set(null);clearTimeout(align);delivered=new WeakSet();
  const p=lookup(id),resuming=!!(p?.motion&&id===initialKey&&M.valid(initial.motionFrame));
  if(id!==key||!state){
   motion=p?.motion?{...(resuming?initial.motionFrame:p.motion)}:null;
   useItem=!resuming;
  }
  key=id;el('posture').hidden=!motion;
  ready=false;applied=preview=null;
  el('apply').disabled=el('save').disabled=true;
  el('error').hidden=true;
  el('credit').hidden=el('kit-row').hidden=true;
  canvas.style.visibility='hidden';
  const last=list.querySelector('button[aria-pressed=true]');
  if(last)last.setAttribute('aria-pressed','false');
  if(!p){el('name').textContent=el('label').textContent='';el('view').value='';return}
  list.querySelector('[data-pb-id="'+id+'"]')?.setAttribute('aria-pressed','true');
  el('name').textContent=p.name;el('label').textContent=label(p);
  el('save').hidden=el('save').disabled=!!(local(id)||p.personal);favorite();
  const kit=p.kit;
  if(motion){
   mark('posture',motion.posture);
   const preferred=M.suggest(motion.action),actual=M.loadout(initial,motion)[motion.side];
   el('kit-row').hidden=army||!preferred;
   el('kit').checked=useItem;
   el('gear').textContent=actual==='none'?C.i18n.text('空手'):C.resourceName(actual);
   el('gear').title=el('gear').textContent;
  }else if(p.clip){
   const link=el('source'),source=C.poseSource(p);
   if(source)link.href=source;else link.removeAttribute('href');
   link.textContent=p.creator+(source?' ↗':'');link.title=source?C.i18n.text('查看动作源文件'):p.creator;
   el('point').textContent=source?'CC0 1.0':C.i18n.text(p.clip.partial?'部分通道未导入':'仅本机 · 关闭页面后清除');
   el('credit').hidden=false;
   if(kits(p)){
    const items=[kit.right,kit.left].filter(Boolean).map(k=>C.i18n.text(C.resourceName(C.poseItem(k))));
    if(kit.wing)items.push(C.i18n.text('鞘翅'));
    el('gear').textContent=items.join(' · ');el('gear').title=el('gear').textContent;
    el('kit-row').hidden=false;el('kit').checked=wantedKit;
   }
  }
  try{
   if(motion&&useItem&&!army)await C.prepareItems(Object.values(M.loadout(initial,motion)).filter(id=>id!=='none'));
   if(kits(p)&&wantedKit)await C.prepareItems([kit.left,kit.right].filter(Boolean).map(C.poseItem));
   if(seq!==token||isClosed)return;
   if(motion){
    state=state||M.timing(motion);
    timeline.set(M.timeline(motion),state);
   }else if(p.clip){
    const saved=initial.clipFrame;
    state=state||(saved?.id===p.id?{at:saved.at,step:saved.step,phase:saved.phase}:K.defaults(p));
    timeline.set(p,state);
   }
   applied=make(p,checked(),wantedKit,state);
   preview=applied;ready=true;
   orbit(modeToUse);
   canvas.style.visibility='';el('apply').disabled=false;
  }catch(e){if(seq===token)failure(e)}
 }
 // One small job at a time. Visiting a gallery with 200 poses must not
 // eagerly rasterize the off-screen rows or fetch online thumbnails.
 const waiting=new Set();
 const painter=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const node=entry.target;
   if(entry.isIntersecting&&node.isConnected&&!node.dataset.done)waiting.add(node);
   else waiting.delete(node);
  }
  if(waiting.size&&!thumbFrame&&!isClosed)thumbFrame=requestAnimationFrame(paint);
 },{root:scroller,rootMargin:'60px 0px'});
 function paint(){
  thumbFrame=0;if(isClosed)return;
  const start=performance.now();
  for(const card of waiting){
   waiting.delete(card);
   if(!card.isConnected)continue;
   const p=lookup(card.dataset.id);if(!p)continue;
   const a=make(p,true,false,null,true);
   a.rotation=0;a.disperse=0;a.glint=false;a.rim=0;
   if(kits(p)&&wantedKit){
    const missing=[p.kit.left,p.kit.right].filter(Boolean).map(C.poseItem).filter(k=>!C.tex(k));
    if(missing.length&&!card.dataset.loaded){
     card.dataset.loaded='1';painter.unobserve(card);
     C.prepareItems(missing).catch(()=>{}).finally(()=>{
      if(!isClosed&&card.isConnected)painter.observe(card);
     });
     continue;
    }
    C.poseKit(a,p);
   }
   try{
    C.actorThumb(card.getContext('2d'),a,card.width);card.dataset.done='1';painter.unobserve(card);
   }catch{card.replaceWith(document.createTextNode(C.i18n.text('无法显示这个动作')))}
   if(performance.now()-start>6)break;
  }
  if(waiting.size)thumbFrame=requestAnimationFrame(paint);
 }
 let imported='';
 function notice(message=''){
  const status=el('notice');status.textContent=message;status.hidden=!message;
 }
 const importTip='选择 .miframes、.bbmodel、动作 JSON 或 ZIP / JAR。只读取玩家关键帧。';
 async function loadPersonal(){
  if(reading||personalReady)return;
  reading=true;
  try{
   for(const row of await C.personalPoses()){
    if(isClosed)return;
    const data=C.readPose(row.data),source=C.poseChoices[C.poseKey(data)]||C.poseChoices[data.pose];
    const id='personal-'+row.id,kind=source?.kind||'s';
    personal.set(id,{id,name:data.name,kind,group:C.poseKinds[kind],field:'personal',personal:data,keywords:[source?.name||'',data.name]});
   }
   personalReady=true;
   if(!isClosed&&field.value==='personal')results();
  }catch(e){if(!isClosed&&field.value==='personal')notice(C.i18n.text(e.message))}
  finally{reading=false}
 }
 function results(){
  const localOnly=field.value==='local',includeLocal=filter==='all'&&(!field.value||localOnly);
  const own=field.value==='personal';
  if(own&&!personalReady)loadPersonal();
  const setItems=own?[...personal.values()]:localOnly?K.local:includeLocal?[...C.poseCatalog,...K.local]:C.poseCatalog;
  notice(localOnly?imported||C.i18n.text(importTip):'');
  let entries=C.findNamed(setItems.filter(p=>!field.value||p.field===field.value),search.value.trim());
  if(filter==='favorites')entries=entries.filter(p=>favorites.has(p.id));
  if(filter==='recent')entries=entries.filter(p=>recent.includes(p.id)).sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id));
  mark('filter',filter==='all'&&['vanilla','personal'].includes(field.value)?field.value:filter);mark('kind',category);
  dialog.querySelector('.pb-kinds').hidden=localOnly&&!entries.some(p=>p.kind)&&!category;
  for(const b of dialog.querySelectorAll('[data-pb-kind]')){
   const kind=b.dataset.pbKind;
   const n=kind?entries.filter(p=>p.kind===kind).length:entries.length;
   b.dataset.total=n;b.disabled=!n&&!!kind&&kind!==category;
  }
  matches=category?entries.filter(p=>p.kind===category):entries;
  if(!search.value&&!category&&filter==='all'&&!field.value&&matches.some(p=>p.id===initialKey)){
   matches=[C.poseChoices[initialKey],...matches.filter(p=>p.id!==initialKey)];
  }
  painter.disconnect();waiting.clear();
  el('count').value=matches.length+' / '+setItems.length;
  list.innerHTML=matches.map(p=>`<button type="button" data-pb-id="${p.id}" title="${esc(p.name+' · '+(p.creator||p.group))}" aria-pressed="false" class="pb-card${favorites.has(p.id)?' pb-starred':''}">
   <canvas width="220" height="220" data-id="${p.id}"></canvas>
   <span>${esc(p.name)}</span><small>${esc(p.motion?C.i18n.text('原版')+' · '+C.i18n.text(p.group):p.clip?[C.i18n.text(p.group),
    p.clip.length?p.clip.length.toFixed(2)+' s':C.i18n.text('静态姿势')].join(' · '):p.group)}</small></button>`).join('');
  for(const card of list.querySelectorAll('canvas'))painter.observe(card);
  const set=matches.some(p=>p.id===key)?key:matches[0]?.id;
  scroller.scrollTop=0;el('empty').hidden=!!set||own&&!personalReady&&reading;
  el('empty').querySelector('p').textContent=C.i18n.text(own&&!personal.size?'在动作编排中保存的姿势会显示在这里。':'没有找到动作，试试其他关键词。');
  choose(set);
  const active=list.querySelector('[aria-pressed=true]');
  if(active)scroller.scrollTop=Math.max(0,active.getBoundingClientRect().top-scroller.getBoundingClientRect().top-14);
 }
 function close(){
  if(isClosed)return;
  isClosed=true;token++;painter.disconnect();waiting.clear();cancelAnimationFrame(thumbFrame);cancelAnimationFrame(refocus);
  clearTimeout(align);loading?.abort();timeline.close();
  surface.close();if(dialog.open)dialog.close();dialog.remove();
 }
 async function readFiles(files){
  if(!files.length||loading||isClosed)return;
  timeline.close();loading=new AbortController();
  el('import').disabled=true;notice(C.i18n.text('正在读取动作…'));
  try{
   const {clips,skipped}=await K.importFiles(files,loading.signal);
   if(isClosed)return;
   if(!clips.length)throw new Error('这个文件没有可用的玩家关键帧');
   K.local=K.localEntries(clips);
   imported=[C.i18n.text('已导入')+' '+clips.length,skipped?C.i18n.text('跳过')+' '+skipped:'',
    C.i18n.text('只保存选中的姿势，原文件留在本机。')].filter(Boolean).join(' · ');
   field.value='local';search.value=category='';filter='all';key='local-0';results();
  }catch(e){
   if(!isClosed)notice(C.i18n.text(e.message)+'　'+C.i18n.text(importTip));
  }finally{loading=null;el('import').disabled=false}
 }
 el('files').onchange=e=>{
  const files=Array.from(e.target.files);e.target.value='';readFiles(files);
 };
 function commit(next=applied,fromMotion=false){
  if(!ready&&!fromMotion||!next||isClosed)return;
  const match=checked();
  if(!fromMotion&&(pose()?.clip||motion))next=make(pose(),match,wantedKit,timeline.snapshot());
  if(!nested&&(scene!==A.space||scene?.loading||target!==(army?A.s.army:A.currentPlayer()))){close();return}
  if(nested)options.commit(next,match);
  else if(army)A.change(()=>{
   if(pose().clip||motion||pose().personal)C.applyPose(target,C.capturePose(next,'动作'),{army:true});
   else C.setPoseBones(target,pose());
   target.show=true;
  });
  else A.editPlayer(target,a=>{
   A.acceptPoseDraft(a,next);
   if(pose()?.personal&&!fromMotion)a.mirror=next.mirror;
   if(!bound)a.keepView=!match;
   if(match)Object.assign(a,A.poseSubjectView(next,null),{facing:'fixed'});
   if(!scene)a.visible=true;
  },false);
  if(!fromMotion)A.seenPose(key);
  close();
 }
 const actions={
  apply:()=>commit(),close,focus:()=>orbit(mode||'result'),
  import:()=>el('files').click(),
  motion:()=>{
   if(army)return;
   const actor=motion&&ready?make(pose(),false,false,timeline.snapshot()):initial;
   timeline.close();
   A.openMotion({actor,view:{...current},commit:next=>commit(next,true)});
  },
  save:()=>{
   if(favorites.has(key))favorites.delete(key);else favorites.add(key);
   if(!store(savedKey,[...favorites]))A.toast('无法保存到本机');
   if(filter==='favorites')results();else favorite();
  },
  reset:()=>{filter='all';category=field.value=search.value='';results()}
 };
 dialog.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const d=b.dataset;
  if(d.pb)actions[d.pb]?.();
  if(d.pbId){
   if(d.pbId!==key)choose(d.pbId);
   if(e.detail>0)canvas.focus({preventScroll:true});
  }
  if(d.pbPosture&&motion){
   motion.posture=d.pbPosture;
   choose(key,mode||'result',timeline.snapshot());
  }
  if(d.pbFilter){
   const source=['vanilla','personal'].includes(d.pbFilter);
   if(source||d.pbFilter==='all'||field.value==='personal')field.value=source?d.pbFilter:'';
   if(source)category='';
   filter=source?'all':d.pbFilter;
   results();
  }
  if(d.pbKind!==undefined){category=d.pbKind;results()}
  if(d.pbCam)orbit(d.pbCam);
 };
 dialog.onkeydown=e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.ctrlKey||e.metaKey){if(['z','s','y'].includes(e.key.toLowerCase())&&e.target!==search)e.preventDefault();return}
  if(ready&&(pose()?.clip||motion)&&!e.target.closest('input,select,button,a')){
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)timeline.toggle();return}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();timeline.advance(e.key==='ArrowLeft'?-1:1,e.shiftKey);return}
  }
  const card=e.target.closest('[data-pb-id]');
  if(!card)return;
  const n=Math.max(1,getComputedStyle(list).gridTemplateColumns.split(' ').length);
  const step={ArrowDown:n,ArrowUp:-n,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(!step)return;
  e.preventDefault();
  const p=matches[matches.findIndex(p=>p.id===key)+step];
  if(p){choose(p.id);list.querySelector('[data-pb-id="'+p.id+'"]').focus()}
 };
 search.oninput=()=>{cancelAnimationFrame(refocus);refocus=requestAnimationFrame(results)};
 field.onchange=()=>{filter='all';results()};
 el('kit').onchange=e=>{
  if(motion){useItem=e.target.checked;choose(key,mode||'result',timeline.snapshot());return}
  wantedKit=e.target.checked;
  for(const card of list.querySelectorAll('canvas'))if(kits(lookup(card.dataset.id))){
   delete card.dataset.done;painter.unobserve(card);painter.observe(card);
  }
  choose(key,mode||'result',timeline.snapshot());
 };
 el('keep').onchange=()=>choose(key,'result',timeline.snapshot());
 dialog.oncancel=e=>{e.preventDefault();close()};dialog.onclose=close;
 document.body.append(dialog);dialog.showModal();results();
 if(innerWidth>720)search.focus({preventScroll:true});
}
A.openPoseBrowser=browse;
A.poseBrowserActions={'pose-browser':()=>browse()};
})();
