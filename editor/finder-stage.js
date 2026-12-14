// Staging uses an editable draft. Cancelling never moves the 2D layers.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc}=A;
const qualityKey='athumbnail.viewfinder.quality';
const levels={auto:'自动',full:'完整',half:'1/2',quarter:'1/4'};
const factors={full:1,half:.5,quarter:.25};
C.previewQuality=(el,select,readout)=>{
 const cores=navigator.hardwareConcurrency||4,memory=navigator.deviceMemory||0;
 const tier=cores<=2||memory&&memory<=2?2:cores<8||memory&&memory<6?1:0;
 const full=()=>C.clamp(Math.ceil(el.clientWidth*(devicePixelRatio||1)/16)*16,480,1280);
 const steps=[1,.75,.5,.375,.25],names=['完整','3/4','1/2','3/8','1/4'];
 let auto=tier,requested='auto',slow=0,fast=0,average=0,first=true,gpu=null;
 try{const value=localStorage.getItem(qualityKey);if(Object.hasOwn(levels,value))requested=value}catch{}
 select.innerHTML=A.option(levels,requested);
 const factor=()=>factors[requested]||steps[auto];
 const width=live=>live?Math.round(full()*factor()):full();
 const describe=()=>{
  const label=requested==='auto'?names[auto]:'';
  if(label!==readout.textContent)readout.textContent=label;
  const help='移动时 '+width(true)+' px · 静止 '+full()+' px · '+cores+' 个逻辑处理器'+(memory?' · 可用内存分档 '+memory+' GB':'')+
   (average?' · 最近帧耗时 '+Math.round(average)+' ms':'')+'。仅在本机测量，不影响导出。';
  if(readout.title!==help)readout.title=select.title=help;
 };
 select.onchange=()=>{
  requested=Object.hasOwn(levels,select.value)?select.value:'auto';
  slow=fast=average=0;
  try{localStorage.setItem(qualityKey,requested)}catch{}
  describe();el.focus({preventScroll:true});
 };
 describe();
 return {width,backend(accelerated){
  if(gpu===accelerated)return;
  gpu=accelerated;
  // A cold CPU preview must not queue a full-size ray trace on the first
  // drag. Start from a small pixel budget until hardware is ready.
  const maxWidth=[480,360,256][tier];
  auto=gpu?tier:steps.findIndex((s,i)=>full()*s<=maxWidth||i===steps.length-1);
  slow=fast=average=0;first=true;describe();
 },record(ms,backend=gpu){
  if(backend!==gpu)return;
  if(first){first=false;return}
  average=average?.7*average+.3*ms:ms;
  if(requested==='auto'){
   slow=average>38?slow+1:0;fast=average<14?fast+1:0;
   if(slow>=3&&auto<steps.length-1){
    auto=Math.min(steps.length-1,auto+(average>90?2:1));slow=fast=average=0;
   }else if(fast>=12&&auto>0){auto--;slow=fast=average=0}
  }
  describe();
 }};
};
const visible=d=>C.stageSubjects(d.draft).filter(a=>a.visible);
const title=a=>a.uid?C.elementName(a):a.name;
const getID=C.subjectId;
const choice=(name,k,options,value)=>`<label class="stand-pair"><span>${esc(name)}</span>
 <select data-setting="${k}" aria-label="${esc(name)}">${A.option(options,value)}</select></label>`;
C.sceneDraft=(d,cam,light)=>({
 cam,light,focus:C.newFocus(d.focus),style:d.style,weather:d.weather,match:$('match-light').checked,stage:d.stands.map(p=>({id:p.id,at:p.at.slice(),heading:p.heading,height:p.height,dim:p.dim,raise:p.raise||0,on:p.on,cut:p.cut,brightness:C.standLight(d.data,p),daylight:C.standSun(d.data,p,light)})),
 dimension:C.sceneDimension(d.data),origin:[...d.data.origin]
});
function standState(d,pic,cam,light,personLight,live){
 const view=C.sceneDraft(d,cam,light);
 const b={...C.backdropDefaults(),kind:'world',liveDepth:pic,view,inMotion:live};
 const l={...C.lightDefaults,...d.draft.light,...C.finishGrade(d),...personLight};
 const shown=new Set(d.stands.map(p=>p.id));
 const placed=list=>list.filter(a=>shown.has(getID(a))&&a.visible).map(a=>({...a}));
 const s={background:b,look:d.draft.look,actors:placed(d.draft.actors),army:{show:false},light:l,fx:[],labels:placed(d.draft.labels)};
 C.applyStands(s);
 return s;
}
// Render independent character surfaces while the terrain worker is
// tracing the same camera. The final compositor still owns depth, fog,
// shadows, and ordering. Match signatures at presentation so a pose edit
// made while a worker is busy can never be overwritten by old pixels.
const keyOf=job=>C.actorKey(job.a,job.height,job.light);
C.stageCast=d=>{
 const pool=[],cores=navigator.hardwareConcurrency||4;
 const limit=cores<=2?0:cores<=4?1:Math.min(4,Math.floor(cores/3));
 let busy=false,closed=false;
 async function prime(width,cam,light,personLight,live=true){
  if(closed||busy||!d.stands.length||!limit)return null;
  const s=standState(d,null,cam,light,personLight,live);
  const jobs=C.coverJobs(s,width,'',live).filter(q=>q.height>=55&&q.height<=1100).sort((a,b)=>b.height-a.height);
  if(!jobs.length)return null;
  const rendered=new Map(),pack=C.pack?.key;
  let pixels=0,next=0;
  busy=true;
  async function paint(lane){
   while(next<jobs.length&&!closed&&pack===C.pack?.key){
    const job=jobs[next++],key=keyOf(job);
    if(rendered.has(key))continue;
    const a=job.a;
    rendered.set(key,null);
    const sprite=await C.actorRender(a,job.height,job.light,live,lane,!live);
    if(!sprite)return;
    rendered.set(key,sprite);
    pixels+=sprite.w*sprite.h;
    if(pixels>1400000)next=jobs.length;
   }
  }
  const count=Math.min(limit,jobs.length);
  while(pool.length<count)pool.push(C.actorLane());
  const timer=setTimeout(()=>{
   // A browser suspending a worker must never leave a camera input stuck.
   for(const lane of pool)lane.close();
   pool.length=0;next=jobs.length;
  },live?1250:4500);
  try{await Promise.allSettled(pool.slice(0,count).map(paint))}
  finally{clearTimeout(timer);busy=false}
  return {pack,rendered};
 }
 return {prime,close(){closed=true;for(const lane of pool)lane.close();pool.length=0}};
};
C.renderStands=(d,pic,cam,light,personLight,live=false,primed=null)=>{
 if(!d.draft.look?.amount&&(!d.focus||!d.focus.amount||['off','pack'].includes(d.focus.mode))&&!d.stands.length&&!d.finish.bloom&&!d.finish.vignette&&!d.finish.lowerFade&&!d.finish.upperFade&&d.finish.saturation===100&&d.finish.contrast===100){d.hitBoxes=[];return pic}
 const s=standState(d,pic,cam,light,personLight,live);
 // Transient frames can reuse a compositor surface. PNG and project
 // captures own their canvas and never alias the next moving frame.
 const canvas=live?(d.liveCanvas??=C.canvas(pic.width,pic.height)):C.canvas(pic.width,pic.height);
 const paint=primed&&primed.pack===C.pack?.key?job=>primed.rendered.get(keyOf(job))||
  C.actorRender(job.a,job.height,job.light,live,null,!live):undefined;
 const result=C.drawCover(canvas,s,pic,pic.width,'',live,paint);
 if(pic===d.frame?.pic)d.hitBoxes=result.boxes;
 return canvas;
};
C.frameStanding=(d,p,side=0)=>{
 const {world,origin}=d.data;
 const piece=C.stageSubjects(d.draft).find(a=>getID(a)===p.id);
 const typical=piece?.uid?p.height*({'mob-bee':.28,'mob-ghast':.65,'mob-happy-ghast':.7,'mob-phantom':.48,'resource-icon':.5}[piece.id]||.79):p.height;
 const at=p.at.map((v,i)=>v-origin[i]);at[1]+=typical*.49+(p.raise||0);
 // Orbit around the torso so a horizontal drag keeps it in the chosen third.
 const f=C.clamp(d.opt.f,600,1400),distance=Math.max(1.6,typical*f/472);
 d.selected=-1;d.opt={at,angle:d.opt.angle,elevation:8,distance,side,shiftY:360,f};
};
C.setupStaging=(d,restore,opts)=>{
 const {view,draw,controls,cam,refresh}=opts;
 const controller=new AbortController(),on=(target,event,fn)=>target.addEventListener(event,fn,{signal:controller.signal,capture:true});
 const actors=visible(d);
 d.stands=(restore?.stage||[]).filter(p=>actors.some(a=>getID(a)===p.id)).map(p=>structuredClone(p));
 const stack=()=>C.restack(d.stands,C.stageSubjects(d.draft));
 stack();
 let id=d.intent?.focus||restore?.focusActor||A.actor()?.id||'',hover=null,last='',grab=null,prior=null,category='player',selectionRun=0;
 if(!actors.some(a=>getID(a)===id))id=getID(actors[0]||{})||'';
 const markers=$('stand-markers'),shelf=$('space-shelf'),track=$('space-track');
 const stand=(value=id)=>d.stands.find(p=>p.id===value);
 const subject=()=>visible(d).find(a=>getID(a)===id);
 const project=(pos,c)=>C.projectPoint(c,pos.map((x,i)=>x-d.data.origin[i]));
 const label=p=>p.at.map((n,i)=>'XYZ'[i]+' '+(+n.toFixed(2))).join('　');
 const status=t=>$('find-status').textContent=t;
 function marker(point,c,selected,hit=false){
  if(point.dim!==C.sceneDimension(d.data))return '';
  const [x,y,z]=point.at;
  const positions=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([u,v])=>project([x+u,y+.012,z+v],c));
  if(positions.some(p=>p.forward<.025))return '';
  const data=positions.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ');
  const tint=hit?'#88ffe5':selected?'#ffd486':'#e6f0ff';
  const q=project(point.at,c),r=project([x,y+(point.raise||0),z],c);
  return `<polygon points="${data}" stroke="${tint}" stroke-width="2.6" fill="${tint}" fill-opacity="${hit?.28:.1}"/><circle cx="${q.x}" cy="${q.y}" r="5" fill="${tint}" stroke="#101727" stroke-width="2"/>`+
   (selected&&point.raise&&r.forward>.025?`<line x1="${q.x}" y1="${q.y}" x2="${r.x}" y2="${r.y}" stroke="${tint}" stroke-dasharray="5 5" stroke-width="2"/>`:'');
 }
 function paint(){
  const active=d.pane==='stage';markers.hidden=!active;
  if(!active){if(last||markers.firstChild)markers.replaceChildren();last='';hover=null;return}
  const c=d.frame?.cam||cam(),key=JSON.stringify([c,id,d.stands.map(p=>[p.at,p.raise]),hover?.at]);
  if(last===key)return;last=key;
  markers.innerHTML=d.stands.map(p=>marker(p,c,p.id===id)).join('')+(hover?marker(hover,c,false,true):'');
  const el=$('stand-point'),p=stand();
  if(el){
   const q=p?project(p.at,c):null;
   const away=q&&(p.dim!==C.sceneDimension(d.data)||q.forward<.1||q.x<0||q.x>1280||q.y<0||q.y>720);
   el.textContent=hover?'落点　'+label(hover):p?(away?'脚底在画外 · ':'')+label(p):'指向地面，左键放置';
  }
 }
 function showTrack(){
  const list=visible(d);
  track.innerHTML='<small>场景中 '+d.stands.length+'</small>'+list.map(a=>{
   const key=getID(a),ready=!!stand(key);
   return `<button data-entry="${esc(key)}" aria-pressed="${id===key}" title="${esc(title(a))}${ready?'':' · 点地面放置'}" class="${ready?'':'pending'}">
    ${A.icon(a.uid?'box':'user')}<span class="cut">${esc(title(a))}</span>${ready?'':'<small>待放</small>'}</button>`;
  }).join('')+(!list.length?'<small>从左侧选择角色或道具</small>':'');
  const note=$('space-current'),a=subject();
  note.innerHTML=a?`<b>${esc(title(a))}</b>　${stand()?'拖动可换位置，左键点其他角色可选中。':'点地面放置，未放置的新素材不会加入画布。'}`:'选择素材后点地面放置。2D 文字与特效将在切回画布后显示。';
 }
 const coords=e=>{
  const r=view.getBoundingClientRect();
  return [(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height];
 };
 const target=e=>{
  if(!d.frame)return null;
  const xy=coords(e);
  if(!e.altKey&&!C.isStageBlock(subject())){
   const blocks=d.hitBoxes?.filter(b=>b.uid!==id&&C.isStageBlock(d.draft.labels.find(a=>a.uid===b.uid)))||[];
   const found=C.pickAt(blocks,...xy),p=found&&stand(found.uid);
   if(p)return C.blockTop(p,d.draft.labels.find(a=>a.uid===p.id));
  }
  const a=subject(),p=stand();
  let height=p?.height??(a?.uid?C.stageScale(a):1.84);
  if(C.isStageBlock(a))height*=a.blockCut==='lower'?.25:.5;
  return C.sceneSupport(d.frame.pic,d.frame.cam,d.data,...xy,height);
 };
 function changeSelection(key){
  d.nav?.release();id=key;hover=null;d.pane='stage';controls();showTrack();
  track.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  view.focus({preventScroll:true});
 }
 const canEdit=()=>!d.loading&&A.space===d;
 function remove(){
  if(!id||!canEdit())return;
  d.history?.flush();
  const pending=d.newIDs.includes(id);
  const support=stand();
  if(support)for(const child of d.stands)if(child.on===id){delete child.on;child.at=support.at.slice()}
  d.stands=d.stands.filter(p=>p.id!==id);
  // Existing objects can be returned to the 2D canvas. Newly created
  // objects only belong to this draft until the user accepts the workspace.
  if(pending){
   d.newIDs=d.newIDs.filter(k=>k!==id);
   d.draft.actors=d.draft.actors.filter(a=>a.id!==id);
   d.draft.labels=d.draft.labels.filter(a=>a.uid!==id);
  }
  changeSelection(d.stands.at(-1)?.id||getID(visible(d)[0]||{})||'');
  draw();status(pending?'已移除，可撤销':'已移回 2D 画布');
 }
 function create(a){
  if(d.newIDs.includes(id)&&!stand())remove();
  const list=a.uid?d.draft.labels:d.draft.actors,max=a.uid?120:32;
  if(list.length>=max||d.stands.length>=32){status('最多同时摆放 32 个对象。可移除对象再试。');return false}
  d.history?.flush();
  list.push(a);id=getID(a);d.newIDs.push(id);changeSelection(id);
  status('点地面放置「'+title(a)+'」');return true;
 }
 function add(skin='steve'){
  const n=d.draft.actors.length;
  const a=C.blankActor(n?'actor-'+C.uid():'hero',n?'人物 '+(n+1):'主角',skin);
  a.pose='calm';a.rim=10;return create(a);
 }
 function place(hit,dragging=false){
  if(!hit){status('这里没有足够的落脚空间，请点地面或台阶。');return false}
  if(!id&&!add())return false;
  let p=stand();const a=subject();if(!a)return false;
  if(dragging&&p&&p.dim===hit.dim&&p.on===hit.on&&p.at.every((n,i)=>n===hit.at[i]))return true;
  if(!p){
   if(d.stands.length>=32){status('最多同时摆放 32 个对象');return false}
   p={id,...hit,height:a.uid?C.stageScale(a):1.84,heading:a.resource?.startsWith('block/')?180:C.lookAtCamera(d.frame.cam,d.data.origin,hit),raise:a.uid?C.stageLift(a):0};
   d.stands.push(p);
  }else{p.at=hit.at;p.dim=hit.dim;p.on=hit.on}
  if(!dragging&&C.isStageBlock(a)){
   // A block added under an already posed player also becomes the
   // support, avoiding a new solid cutting straight through both legs.
   const subjects=visible(d);
   for(const other of d.stands){
    if(other===p||other.on||other.dim!==p.dim||other.raise||!other.at.every((x,i)=>Math.abs(x-p.at[i])<.001))continue;
    const obj=subjects.find(a=>getID(a)===other.id);
    if(obj&&(!obj.uid||Object.hasOwn(C.mobs,obj.id)))other.on=p.id;
   }
  }
  stack();
  hover=null;if(d.stands.length===1&&!d.syncChanged)$('match-light').checked=true;
  if(!dragging){controls();showTrack();draw();status('已放置「'+title(a)+'」 · 拖动换位，右键转动镜头')}
  else{d.history.schedule();opts.live()}
  return true;
 }
 function frame(side){
  const p=stand();if(!p||p.dim!==C.sceneDimension(d.data))return;
  prior=structuredClone(d.opt);C.frameStanding(d,p,side);refresh();
 }
 function seed(){
  if(d.stands.length||!d.frame)return;
  const hit=C.sceneSupport(d.frame.pic,d.frame.cam,d.data,623,573);
  if(hit&&add()&&place(hit)){
   stand().heading=C.turn(stand().heading+19);frame(0);controls();
  }else refresh();
 }
 const groups={
  player:['玩家','user'],mob:['生物','users'],block:['方块','box'],item:['道具','sticker']
 };
 function browse(){
  $('space-categories').innerHTML=`<div class="bar">${Object.entries(groups).map(([key,[name]])=>`<button data-shelf="${key}" aria-pressed="${category===key}">${name}</button>`).join('')}</div>`;
  const q=$('space-search').value.toLowerCase().trim();
  const data={
   player:C.skinStyles.map(s=>[s.id,s.name,'pick-skin']),
   mob:Object.entries(C.mobs).map(([key,[name]])=>[key,name,'label']),
   block:C.spatialChoices().map(key=>[key,C.resourceName(key),'platform-block',key.slice(6)]),
   item:[['floating-crystal','末地水晶','label'],...C.paletteItems.filter(k=>k.startsWith('item/')).map(k=>[k,C.resourceName(k),'item'])]
  };
  const section=(key,rows)=>A.section(groups[key][0]+' · '+rows.length)+`<div class="shelf-grid">${rows.slice(0,key==='item'?96:80).map(([val,name,type,pic])=>
   `<button class="tile" data-kind="${key}" data-add="${esc(val)}" title="放入场景 · ${esc(name)}">${A.thumb(type,pic||val,116,116)}<span class="cut">${esc(name)}</span></button>`).join('')}</div>`+
   (rows.length>(key==='item'?96:80)?A.note('输入物品名或 ID 可搜索全部。'):'');
  let html='';
  for(const [key,arr] of Object.entries(data)){
   if(!q&&key!==category)continue;
   const rows=q?arr.filter(([val,name])=>(val+' '+name).toLowerCase().includes(q)):arr;
   if(rows.length)html+=section(key,rows);
  }
  shelf.innerHTML=html||A.blank('换一个名称或 ID 试试');shelf.scrollTop=0;A.previews(shelf);
 }
 on($('space-categories'),'click',e=>{
  const key=e.target.closest('[data-shelf]')?.dataset.shelf;if(!key)return;
  category=key;$('space-search').value='';browse();
 });
 on($('space-search'),'input',browse);
 on(shelf,'click',e=>{
  const tile=e.target.closest('[data-add]');if(!tile||!canEdit())return;
  const {kind,add:key}=tile.dataset,run=++selectionRun;
  if(kind==='player'){add(key);return}
  if(kind==='mob'||key==='floating-crystal'){create(C.labelLayer(key));return}
  C.prepareItems([key]).then(()=>{
   if(canEdit()&&run===selectionRun)create(C.labelLayer('resource-icon',{resource:key,solid:true}));
  }).catch(A.warn);
 });
 on(track,'click',e=>{
  const key=e.target.closest('[data-entry]')?.dataset.entry;
  if(key&&canEdit())changeSelection(key);
 });
 on(view,'pointermove',e=>{
  if(d.pane!=='stage'||d.loading)return;
  if(grab&&e.pointerId===grab.pointer){
   if(!grab.moving&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<5)return;
   grab.moving=true;const hit=target(e);if(hit)place(hit,true);return;
  }
  if(e.buttons)return;
  hover=target(e);paint();
 });
 on(view,'pointerleave',()=>{hover=null;paint()});
 on(view,'pointerdown',e=>{
  if(d.picking&&d.pane==='camera'&&e.button===0&&e.isPrimary&&!d.loading){
   e.preventDefault();e.stopImmediatePropagation();view.focus({preventScroll:true});d.history?.flush();
   if(!C.pickFocus(d,...coords(e))){status('这里是天空，请点选角色或方块');return}
   controls();draw();d.history?.flush();A.revealFocus();
   status(d.focus.mode==='subject'?'已跟随目标 · 移动镜头会自动对焦':'已锁定这个位置 · 移动镜头会自动对焦');return;
  }
  if(d.pane!=='stage'||e.button!==0||!e.isPrimary||d.loading)return;
  e.preventDefault();e.stopImmediatePropagation();view.focus({preventScroll:true});
  d.history?.flush();
  const found=C.pickAt(d.hitBoxes||[],...coords(e));
  if(found&&!e.altKey&&(!id||stand())){
   changeSelection(found.uid);status('已选中「'+title(subject())+'」 · 拖动换位');
  }else if(!place(target(e)))return;
  grab={pointer:e.pointerId,x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId);
 });
 for(const key of ['pointerup','pointercancel','lostpointercapture'])on(view,key,e=>{
  if(!grab||grab.pointer!==e.pointerId)return;
  const moved=grab.moving;grab=null;
  if(moved){controls();draw();status('已移动 · '+label(stand()))}
 });
 const click=(id,fn)=>{const el=$(id);if(el)el.onclick=()=>{if(d.loading)return;d.history?.flush();fn();controls();draw();view.focus({preventScroll:true})}};
 const asOptions=list=>Object.fromEntries(list.map(a=>[a.id,a.name]));
 const skins=()=>asOptions(C.skinStyles);
 function styling(a){
  if(!a)return '';
  if(!a.uid)return choice('皮肤','skin',{[a.skin]:a.player||'当前皮肤',...skins()},a.skin)+
   choice('动作','pose',asOptions(C.poses),a.pose)+
   '<button type="button" data-action="pose-studio" class="wide" id="stand-pose">'+A.icon('move')+' 动作编排 · 自由摆姿势</button>'+choice('盔甲','suit',{'':'保持搭配',none:'无盔甲',...C.armors},'')+
   '<div class="line">'+['right','left'].map(side=>{
    const id=a[side],gem=id==='item/mace'&&a.hands[side].amethyst3d;
    const title=id==='none'?'空手':gem?'紫晶重锤':id.startsWith('file-')?'本地模型':C.resourceName(id);
    return `<button class="cut" data-action="hand" data-val="${side}">${side==='right'?'右手':'左手'} · ${esc(title)}</button>`;
   }).join('')+'</div>';
  if(C.isStageBlock(a)){
   return choice('方块形状','blockCut',C.blockCuts,a.blockCut||'full')+A.note('可以把玩家或生物放到方块顶面，拖动方块时会一起移动。');
  }
  if(Object.hasOwn(C.mobs,a.id)){
   const looks=C.mobLooks(a.id);
   return (Object.keys(looks).length>1?choice('外观','mobLook',looks,a.mobLook):'')+
    choice('动作','mobPose',C.mobMoves(a.id),a.mobPose)+choice('状态','mobState',C.mobStates(a.id),a.mobState);
  }
  return '';
 }
 function change(e){
  const k=e.target.dataset.setting,v=e.target.value,a=subject();if(!k||!a||!canEdit())return;
  d.history.flush();
  if(k==='pose')C.changePose(a,v);
  else if(k==='skin')C.setSkin(a,{skin:v,player:'',slim:C.skinSlim(v),outer:true});
  else if(k==='suit'){if(v)a.armor=C.armorSet(v)}
  else a[k]=v;
  stack();controls();draw();
 }
 on($('lens'),'change',change);
 browse();showTrack();
 return {
  paint,seed,remove,close(){controller.abort()},id:()=>id,
  addLayer:layer=>create(layer),
  update(){controls();draw();showTrack();d.history.schedule();view.focus()},
  select(v){id=v;hover=null;showTrack()},
  show(maker){
   const options=visible(d),p=stand(),a=subject(),mob=a?.uid;
   $('lens').innerHTML=`<section class="stand-pane">
    <div class="stand-title"><b>点方块放置</b><small>${d.stands.length} 个已定位</small></div>
    <label>当前对象<select id="stand-person" aria-label="布景对象">${options.map(a=>`<option value="${esc(getID(a))}" ${id===getID(a)?'selected':''}>${esc(title(a))}${stand(getID(a))?' · 已放置':''}</option>`).join('')||'<option>点地面添加人物</option>'}</select></label>
    <div class="line"><button id="stand-new">${A.icon('plus')} 新增玩家</button>${a?'<button id="stand-copy">复制</button>':''}</div>
    <div id="stand-point"></div>
    ${p?'<div class="line"><button id="stand-frame">拉近主体</button><button id="stand-third">留出右侧</button>'+(prior?'<button id="stand-back">返回</button>':'')+'</div>'+
      maker('朝向 (°)','stand-heading',0,360,p.heading)+
      (mob?maker('大小 (%)','stand-scale',Math.ceil(30/C.stageScale(a)),Math.floor(1600/C.stageScale(a)),p.height*100/C.stageScale(a)):maker('身高 (格)','stand-height',.5,8,p.height,.01))+
      maker('悬空 (格)','stand-raise',-8,48,p.raise||0,.05)+
      '<div class="line"><button id="stand-face">面向镜头</button><button id="stand-flip">转身 180°</button></div>':''}
    ${styling(a)}
    ${a&&(p||d.newIDs.includes(id))?'<button class="wide" id="stand-detach">'+(d.newIDs.includes(id)?'从场景移除':'移回 2D 画布')+'</button>':''}
    <p class="caption">${p?.on?'已站在方块上。拖动到地面可分开。':''}左键放置或拖动，右键转镜头。按 Alt 点选下方地面。文字和特效保留在 2D 画布。</p>
   </section>`;
   $('stand-person').onchange=e=>changeSelection(e.target.value);
   click('stand-new',()=>add());
   click('stand-copy',()=>{
    const copy=structuredClone(a);
    if(a.uid)copy.uid=C.uid();else{copy.id='actor-'+C.uid();copy.name=copy.name.slice(0,48)+' 副本'}
    delete copy.mask;create(copy);
   });
   click('stand-face',()=>p.heading=C.lookAtCamera(cam(),d.data.origin,p));
   click('stand-flip',()=>p.heading=C.turn(p.heading+180));
   click('stand-frame',()=>frame(0));click('stand-third',()=>frame(-240));
   click('stand-back',()=>{d.opt=prior;prior=null;refresh()});
   click('stand-detach',remove);
   last='';paint();
  },
  set(k,v){
   const p=stand();if(!p)return;
   if(k==='stand-heading')p.heading=v;
   if(k==='stand-height')p.height=v;
   if(k==='stand-scale')p.height=C.clamp(v*C.stageScale(subject())/100,.3,16);
   if(k==='stand-raise')p.raise=v;
   stack();
  }
 };
};
})();
