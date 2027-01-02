// Separate actor blocking and output controls from the live view. The
// miniature, guides and hit targets are HTML, never export layers.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine,A=C.app;
const t=(z,e)=>C.i18n?.english?e:z,esc=A.esc;
const btn=(cmd,z,e,attr='')=>'<button type="button" data-dp="'+cmd+'" '+attr+'>'+t(z,e)+'</button>';
const list=(items,id,action)=>'<div class="dp-row" id="pt-'+id+'">'+items.map(([k,z,e])=>btn(action,z,e,'data-k="'+k+'"')).join('')+'</div>';
const section=(title,english,contents,tools='')=>'<section><h3><span>'+t(title,english)+'</span>'+tools+'</h3>'+contents+'</section>';
const check=(id,z,e,active=false)=>'<label class="pt-toggle"><input type="checkbox" id="pt-'+id+'" '+(active?'checked':'')+'><span>'+t(z,e)+'</span></label>';
const options=(o)=>o.map(([v,z,e])=>'<option value="'+v+'">'+t(z,e)+'</option>').join('');
const presets=[['full','全身','Full'],['chest','半身','Medium'],['close','特写','Close'],['low','仰拍','Low'],['above','俯拍','High'],['pair','双人','Two-shot'],['duet','对峙','Face-off'],['shoulder','越肩','Shoulder'],['reverse','反打','Reverse'],['group','合照','Group'],['clear','避障取景','Clear view'],['echo','连拍构图','Fit echoes']];
const groups=[['direct','表演','Act'],['stage','调度','Stage'],['lens','镜头','Lens'],['props','道具','Props'],['look','布光','Light']];
const align=[[-1,'左三分','Left'],[0,'居中','Center'],[1,'右三分','Right']];
const sliders=[
 ['zoom','视场角','FOV',8,116,'°',1],['bank','画面倾斜','Roll',-60,60,'°',1],['pitch','俯仰','Pitch',-85,85,'°',1],
 ['yaw','环绕','Orbit',0,360,'°',1],['distance','机距','Distance',.15,36,'',.05],
 ['side','左右移轴','Shift X',-720,720,'',1],['shiftY','上下移轴','Shift Y',-360,1080,'',1]
];
const slide=([k,z,e,lo,hi,unit,step])=>'<label class="pt-scale"><span>'+t(z,e)+'</span>'+
 '<input data-lens="'+k+'" type="range" min="'+lo+'" max="'+hi+'" step="'+step+'" aria-label="'+t(z,e)+'"><output data-unit="'+unit+'"></output></label>';
const arrow=(cmd,z,e,glyph)=>'<button type="button" data-dp="nudge" data-k="'+cmd+'" aria-label="'+t(z,e)+'" title="'+t(z,e)+'">'+glyph+'</button>';
P.blockingTabs=()=>list(groups,'pages','page');
P.blockingShelf=cap=>'<div id="pt-blocking" hidden>'+P.jointTools()+P.jointShelf()+P.matchShelf()+
 section('候选姿势','Pinned poses','<div id="pt-takes"></div>'+
 check('pose-only','只换动作，保留站位和道具','Keep place and gear')+
 '<small>'+t('每位角色可暂存四个。退出扮演后只保留应用的姿势。','Four per character for this session. Only the applied pose is saved.')+'</small>'+P.mixTools(),
 btn('pin','暂存','Pin','title="'+esc(cap('savePose'))+'"'))+
 section('视线','Eye line','<select id="pt-partner" aria-label="'+t('对手角色','Partner')+'"></select>'+
 list([['lens','看镜头','Camera'],['actor','看对方','Partner'],['pair','对视','Mutual'],['all','都看我','All eyes on me']],'faces','face')+
 check('head-only','只转头','Head only'))+
 section('骑乘','Mounted poses',
  list([['saddle','乘骑','Ride'],['charge','冲锋','Charge'],['archer','骑射','Archery'],['backshot','回身射','Back shot']],'seats','seat')+
  check('saddle-gear','匹配武器','Match weapon',true)+
  '<div id="pt-saddle-options">'+list([['frame','骑战机位','Frame'],['drive','操控坐骑','Steer'],['split','解除联动','Detach']],'seat-actions','mount')+
  '<details><summary>'+t('调整坐姿','Adjust seat')+'</summary>'+
  [['lift','高度','Lift'],['forward','前后','Depth'],['turn','转腰','Twist']].map(([k,z,e])=>{
   const max=k==='turn'?180:8;
   return slide(['seat-'+k,z,e,-max,max,k==='turn'?'°':' /16',k==='turn'?1:.25]).replace('data-lens="seat-','data-seat="');
  }).join('')+'</details><small id="pt-seat-note"></small></div>')+
 section('双人对戏','Partner poses',list([['clash','交锋','Clash'],['shield','格挡','Block'],['strike','挥击','Strike'],['mace','重击','Smash'],['pass','交接','Pass']],'cues','cue')+
  '<small id="pt-gap"></small><details><summary>'+t('对戏选项','Pose options')+'</summary>'+
  check('auto-block','自动对位主角','Move lead into reach',true)+check('kit','替换动作所需装备','Match equipment',true)+
  check('burst','添加接触粒子','Contact particles',true)+'</details>')+
 section('站位','Position','<div class="dp-steps" id="pt-steps">'+[1,2,4,8,16].map(n=>btn('step',n===16?'1 格':n+'/16',n===16?'1':n+'/16','data-k="'+n+'" title="'+(n===16?'1':n+'/16')+t(' 格',' block')+'"')).join('')+'</div>'+
 '<div id="pt-nudge">'+arrow('far','远离镜头','Away from camera','↖ '+t('远','Far'))+arrow('up','抬高','Up','↑')+arrow('near','靠近镜头','Toward camera',t('近','Near')+' ↘')+
 arrow('left','向左','Left','←')+arrow('down','降低','Down','↓')+arrow('right','向右','Right','→')+'</div>'+
 btn('floor','落到脚下的方块','Drop to surface')+check('snap','横移时贴地','Follow ground')+
 '<small>'+t('正对输出机位，拖动圆点调整站位。升降不吸附。','Drag a marker in Output view. Lift without snapping.')+'</small>')+
 '</div><div id="pt-lens" hidden>'+
 P.shotEntry()+section('输出取景','Output framing','<div id="pt-optics-note" hidden>'+t('输出摄像机已锁定。','This camera is locked.')+'</div>'+
 list(presets,'framing','framing')+list(align,'alignment','align')+
 check('eye-line','将视线对齐上三分线','Align eyes to upper third')+
 '<select id="pt-grid" aria-label="'+t('构图辅助','Framing guides')+'">'+
 options([['off','无辅助线','No guides'],['thirds','三分线','Thirds'],['center','中心十字','Center'],['safe','标题安全区','Title safe'],['video','视频时长遮挡','Duration badge']])+'</select>'+
 '<small id="pt-warning"></small>',
 btn('original','复原','Restore'))+
 section('镜头参数','Lens',sliders.map(slide).join(''))+
 '</div>'+P.flightShelf()+P.lookShelf();
P.blockingLayer=()=>P.matchLayer()+'<svg id="pt-guides" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true"></svg>'+
 '<div id="pt-aim-pick" hidden></div><div id="pt-focus-pick" hidden></div><div id="pt-marks" hidden></div><div id="pt-bones" hidden><svg id="pt-bone-lines" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true"></svg><div id="pt-bone-pins"></div></div>';
P.directHistory=()=>'<div class="pt-take-history">'+
 '<button type="button" data-dp="undo" title="'+t('撤销定格调整','Undo pose')+' (Ctrl+Z)" aria-label="'+t('撤销调整','Undo adjustment')+'">↶</button>'+
 '<button type="button" data-dp="redo" title="'+t('重做定格调整','Redo pose')+' (Ctrl+Y)" aria-label="'+t('重做调整','Redo adjustment')+'">↷</button></div>';
function framing(grid,x,w){
  let svg='';
  const line=(a,b)=>'<path fill="none" stroke="#fff9" stroke-width="1.3" d="M'+(x+a*w)+' 0V720M'+x+' '+(720*b)+'h'+w+'"/>';
  if(grid==='thirds')svg+=line(1/3,1/3)+line(2/3,2/3);
  if(grid==='center')svg+=line(.5,.5);
  if(grid==='safe')svg+='<rect fill="none" x="'+(x+w*.075)+'" y="54" width="'+w*.85+'" height="612" stroke="#fff9" stroke-dasharray="6 3" stroke-width="2"/>';
  if(grid==='video')svg+='<g transform="translate('+(x+w-202)+' 618)"><rect width="181" height="83" rx="12" fill="#090b10d9"/><text x="89" y="58" fill="white" font-family="sans-serif" font-weight="bold" font-size="50" text-anchor="middle">12:34</text></g>';
  return svg;
}
P.directUI=({d,q,modal,el,on,notice,choices,focus,refresh,cap})=>{
 const plan=q.blocking,pages=el('pages'),stage=el('blocking'),lens=el('lens'),partner=el('partner');
 const action=k=>modal.querySelector('[data-dp="'+k+'"]');
 const aside=modal.querySelector('.pt-aside'),marks=el('marks');
 const mixer=P.mixUI({q,el,on,notice,refresh,focus});
 const joint=P.jointUI({d,q,el,on,notice,focus,refresh});
 const lighting=el('look'),look=P.lookUI({d,q,el,on,notice,refresh,focus});
 const props=el('props'),flight=P.flightUI({d,q,el,on,notice,refresh,focus});
 const sections=Array.from(aside.children).filter(e=>![pages,stage,lens,props,lighting].includes(e)&&!e.classList.contains('pt-actors'));
 const frames=el('framing'),guides=el('guides'),pinned=el('takes'),nudge=el('nudge');
 const ordinal=k=>'ABCD'[k];
 let panel='direct',step=1,past='',signature='',grid='off',drag=null,dragID=0;
 const target=()=>partner.value;
 const sheet=P.shotUI({d,q,modal,el,on,notice,focus,refresh,target});
 const rate=()=>step/16;
 const hide=()=>modal.classList.contains('pt-cinema');
 const clean=()=>{modal.classList.toggle('pt-cinema');focus();sync()};
 const resetClean=()=>{modal.classList.remove('pt-cinema')};
 const stopDrag=()=>{drag=null;dragID=0};
 function attempt(fn,keep=false){
  try{fn();refresh()}catch(e){notice(e.message)}
  if(!keep)focus();
 }
 function page(id,focusCamera=true){
  if(panel==='props'&&id!==panel)flight.interrupt();
  panel=id;modal.dataset.page=id;
  for(const b of pages.children)b.setAttribute('aria-pressed',String(b.dataset.k===id));
  for(const e of sections)e.hidden=id!=='direct';
  stage.hidden=id!=='stage';lens.hidden=id!=='lens';props.hidden=id!=='props';lighting.hidden=id!=='look';
  aside.scrollTop=0;
  if(id!=='direct'&&focusCamera&&q.camera.mode!=='fixed'){
   q.camera.mode='fixed';q.draw();
  }
  sync();
 }
 function pick(id){
  if(id===q.selected)return;
  q.select(id);choices();stopDrag();past='';
 }
 function next(){
  const keys=[...q.available.keys()];
  if(keys.length===1){notice(t('先添加另一位角色。','Add a second character first.'));return}
  attempt(()=>pick(keys[(keys.indexOf(q.selected)+1)%keys.length]));
 }
 const paint=(v,img)=>{
  const thumb=C.canvas(Math.max(1,Math.round(86*img.width/img.height)),86);
  thumb.getContext('2d').drawImage(img,0,0,thumb.width,86);
  v.image=thumb;delete v.wait;delete v.pending;
 };
 function pin(){
  attempt(()=>{
   const v=plan.pin();
   if(Number(el('output').dataset.revision)===q.revision&&el('error').hidden)paint(v,el('picture'));
   else{
    // A second pose can arrive before the world preview has finished.
    // Render a portrait of the actual pinned joints, never a stale frame.
    const a=C.navigationSubject(v.pose.actor,v.pose.stand);
    if(a){
     const {img}=C.actorRender({...a,yaw:22,pitch:6,roll:0,sceneLens:null},100,{...C.defaultLight,skipProjection:true},false,null,false);
     const tmp=C.canvas(152,86),ctx=tmp.getContext('2d'),k=Math.min(150/img.width,84/img.height);
     ctx.fillStyle='#1f2935';ctx.fillRect(0,0,152,86);
     ctx.drawImage(img,(152-img.width*k)*.5,(86-img.height*k)*.5,img.width*k,img.height*k);
     paint(v,tmp);
    }
    v.wait=q.revision;v.pending=true;
   }
   page('stage',false);
   notice(t('已暂存姿势 ','Pinned pose ')+ordinal(v.id),1050);
   signature='';showBank();
  });
 }
 function ready(img,revision){
  const list=plan.bank().filter(s=>s.pending&&s.wait===revision);
  for(const shot of list)paint(shot,img);
  if(list.length)showBank();
 }
 function showBank(){
  const bank=plan.bank();
  const key=q.selected+':'+bank.map(v=>v.id+'-'+!!v.image+'-'+(v.wait||'')).join(',');
  action('pin').disabled=bank.length>=4;
  if(key===signature)return;
  signature=key;pinned.replaceChildren();
  for(const v of bank){
   const b=document.createElement('div');
   const label=ordinal(v.id);
   b.innerHTML='<button type="button" data-dp="recall" data-k="'+v.id+'" aria-label="'+t('应用候选姿势 ','Recall pose ')+label+'"><span>'+label+'</span></button>'+
    btn('remove','×','×','data-k="'+v.id+'" aria-label="'+t('移除候选姿势 ','Remove pose ')+label+'"');
   if(v.image)b.firstChild.prepend(v.image);
   else b.firstChild.className='dp-wait';
   pinned.append(b);
  }
  if(bank.length<4){
   const b=document.createElement('button');b.type='button';b.className='dp-new';b.dataset.dp='pin';
   b.textContent='+  '+cap('savePose');b.title=t('暂存当前姿势','Pin current pose');pinned.append(b);
  }
 }
 function populate(){
  const previous=target(),old=past;
  if(old===q.selected&&partner.options.length===Math.max(1,q.available.size-1))return;
  past=q.selected;
  partner.replaceChildren();
  for(const option of el('roles').options)if(option.value!==q.selected){
   const prefer=option.value===(previous===q.selected?old:previous);
   partner.add(new Option(option.text,option.value,false,prefer));
  }
  partner.disabled=!partner.options.length;
  if(partner.disabled)partner.add(new Option(t('尚未添加对手','No other actors'),'',true,true));
  for(const b of el('faces').children)b.disabled=partner.disabled&&b.dataset.k!=='lens';
 }
 function cueSettings(){
  const other=q.available.get(target());
  const seat=q.ride.options(target()),group=el('seats');
  group.closest('section').hidden=!seat||joint.enabled();
  if(seat){
   const x=q.ride.active;
   for(const b of group.children)b.setAttribute('aria-pressed',String(!!seat.active&&b.dataset.k===x.style));
   el('saddle-options').hidden=!seat.active;
   if(seat.active){
    const rides=q.current===seat.mount;
    el('seat-actions').querySelector('[data-k=drive]').hidden=rides;
    el('seat-actions').querySelector('[data-k=frame]').disabled=q.output.locked;
    el('seat-note').textContent=rides?t('继续扮演可带骑手移动。应用后两者独立。','Resume to move together. Apply saves two independent poses.'):
     t('切到坐骑可一起移动。单独移动骑手会解除联动。','Pilot the mount to move both. Moving the rider detaches.');
    for(const e of stage.querySelectorAll('[data-seat]')){
     e.value=x.seat[e.dataset.seat];e.nextElementSibling.textContent=e.value+e.nextElementSibling.dataset.unit;
    }
   }
  }
  const row=el('cues').closest('section');
  row.hidden=!other||!!q.actor.uid||joint.enabled();
  if(row.hidden)return;
  for(const b of el('cues').children)b.hidden=!!other.source.uid&&!['mace','strike'].includes(b.dataset.k);
  const last=q.cues.pair;
  el('gap').textContent=last?t('接触间距 ','Contact gap ')+last.gap.toFixed(2)+t(' 格',' m'):
   t('会修改两人的姿势，可撤销。','Changes both poses. Undo supported.');
 }
 function frameSettings(){
  el('optics-note').hidden=!q.output.locked;
  for(const b of lens.querySelectorAll('button,input,select')){
   if(b!==el('grid')&&b.dataset.sheet!=='proof'&&b.dataset.sheet!=='open')b.disabled=q.output.locked||['pair','duet','shoulder','reverse'].includes(b.dataset.k)&&partner.disabled;
  }
  frames.querySelector('[data-k=echo]').disabled=q.output.locked||!q.exposures.read();
  action('original').disabled=q.output.locked||!plan.changed;
  const tuning=plan.tuning();
  for(const e of lens.querySelectorAll('[data-lens]')){
   const v=tuning[e.dataset.lens];
   e.value=v;
   e.nextElementSibling.textContent=(e.dataset.lens==='distance'?v.toFixed(2):Math.round(v))+e.nextElementSibling.dataset.unit;
   e.style.setProperty('--progress',((Number(e.value)-Number(e.min))*100/(Number(e.max)-Number(e.min)))+'%');
  }
  const loc=plan.locate(),warn=el('warning');
  warn.hidden=!loc.off&&!q.hidden&&q.camera.mode==='fixed';
  warn.textContent=q.hidden?t('角色在此机位中隐藏。','Hidden in this camera.'):loc.off?t('角色中心在画面外。','Actor center is out of frame.'):t('调整的是输出机位。','Edits affect the output camera.');
 }
 function placeMarks(){
  const show=panel==='stage'&&!joint.enabled()&&q.camera.mode==='fixed'&&!hide();
  marks.hidden=!show;
  if(!show)return;
  const used=new Set();
  for(const [id,r] of q.available){
   const loc=plan.locate(r),p=loc.body;
   if(p.forward<=.08||p.x<0||p.x>1280||p.y<0||p.y>720||
      !C.sceneVisible({objects:d.objects,outputID:q.output.outputID},id))continue;
   let dot=Array.from(marks.children).find(n=>n.dataset.mark===id);
   if(!dot){
    dot=document.createElement('button');dot.type='button';dot.dataset.mark=id;
    dot.title=Array.from(el('roles').options).find(a=>a.value===id)?.text||r.name;
    dot.setAttribute('aria-label',t('移动 ','Move ')+dot.title);marks.append(dot);
   }
   used.add(dot);dot.style.left=p.x/12.8+'%';dot.style.top=p.y/7.2+'%';
   dot.setAttribute('aria-pressed',String(q.selected===id));
  }
  for(const e of Array.from(marks.children))if(!used.has(e))e.remove();
 }
 function renderGuide(){
  const fixed=q.locked&&q.camera.mode==='fixed'&&!hide();
  guides.hidden=!fixed;
  if(!fixed){guides.style.display='none';return}
  guides.style.display='';
  const {width:w,x,right:r}=C.platformBounds(d.draft);
  const route=panel==='props'?flight.svg():panel==='look'?look.svg():'';
  const key=grid+'|'+w+'|'+x+'|'+route;
  if(guides.dataset.key===key)return;
  guides.dataset.key=key;
  let svg=w<1280?'<path fill="#0009" d="M0 0h'+x+'v720H0ZM1280 0h-'+r+'v720h'+r+'Z"/>':'';
  guides.innerHTML=svg+framing(grid,x,w)+route;
 }
 function sync(){
  modal.classList.toggle('pt-main-output',q.locked&&q.camera.mode==='fixed'&&panel!=='direct');
  if(!q.locked){resetClean();flight.cancelPick();look.sync(false);joint.sync(false);marks.hidden=true;guides.style.display='none';return}
  populate();
  action('undo').disabled=!plan.canUndo;action('redo').disabled=!plan.canRedo;
  for(const b of el('steps').children)b.setAttribute('aria-pressed',String(step===+b.dataset.k));
  if(panel==='stage'){showBank();mixer.sync()}
  if(panel==='lens')frameSettings();
  if(panel==='props')flight.sync();
  if(panel!=='props'||hide()||q.camera.mode!=='fixed')flight.cancelPick();
  look.sync(panel==='look'&&!hide());
  joint.sync(panel==='stage'&&!hide());if(panel==='stage')cueSettings();placeMarks();renderGuide();
 }
 function frame(kind){
  plan.frame(kind,target());
  q.camera.mode='fixed';q.draw();
 }
 function command(k,v){
  switch(k){
   case 'page':page(v);break;
   case 'pin':pin();break;
   case 'undo':plan.undo();break;
   case 'redo':plan.undo(true);break;
   case 'remove':plan.unpin(+v);break;
   case 'recall':plan.recall(+v,el('pose-only').checked);break;
   case 'seat':q.ride.perform(v,target(),el('saddle-gear').checked);break;
   case 'mount':{
    if(!q.ride.active)break;
    if(v==='drive'){pick(q.ride.active.mount.p.id);page('direct',false)}
    else if(v==='frame'){q.ride.frame();q.camera.mode='fixed';q.draw()}
    else q.ride.split();
    break;
   }
   case 'cue':{
    const result=q.cues.perform(v,target(),{place:el('auto-block').checked,gear:el('kit').checked,particles:el('burst').checked});
    if(result?.then)result.then(()=>refresh(),e=>notice(e.message));
    break;
   }
   case 'face':plan.face(v,target(),el('head-only').checked);break;
   case 'step':step=+v;break;
   case 'floor':plan.nudge('floor',0);break;
   case 'nudge':plan.nudge(v,rate(),el('snap').checked);break;
   case 'framing':frame(v);break;
   case 'original':frame('original');break;
   case 'align':plan.align(+v,el('eye-line').checked?'head':'body');break;
  }
 }
 on(modal,'click',e=>{
  const b=e.target.closest('[data-dp]');
  if(b&&q.locked&&!b.disabled)attempt(()=>command(b.dataset.dp,b.dataset.k));
 });
 on(partner,'change',cueSettings);
 on(stage,'input',e=>{
  const k=e.target.dataset.seat;if(k)attempt(()=>q.ride.adjust(k,e.target.valueAsNumber),true);
 });
 on(lens,'input',e=>{
  const k=e.target.dataset.lens;if(k)attempt(()=>plan.lens(k,e.target.valueAsNumber),true);
 });
 function setGrid(value){
  const main=el('grid'),overlay=el('grid-overlay'),{x,width:w}=C.platformBounds(d.draft);
  main.value=value;grid=main.value||'off';main.value=grid;
  overlay.setAttribute('viewBox',x+' 0 '+w+' 720');
  overlay.innerHTML=framing(grid,x,w);
  renderGuide();
 }
 on(el('grid'),'change',e=>{setGrid(e.target.value);attempt(()=>{q.camera.mode='fixed';q.draw()})});
 // Pointer capture belongs to the viewport. A mark can pass outside a
 // narrow platform crop while being dragged without losing the gesture.
 on(marks,'pointerdown',e=>{
  const b=e.target.closest('[data-mark]');
  if(!q.locked||!b||e.button!==0)return;
  e.preventDefault();e.stopPropagation();focus();
  attempt(()=>{
   if(q.selected!==b.dataset.mark)pick(b.dataset.mark);
   const box=el('monitor').getBoundingClientRect(),shift=plan.startDrag();
   dragID=e.pointerId;
   drag=(x,y)=>shift((x-e.clientX)*1280/box.width,(y-e.clientY)*720/box.height,el('snap').checked);
   marks.setPointerCapture(e.pointerId);
  });
 });
 on(marks,'pointermove',e=>{
  if(!drag||e.pointerId!==dragID||!q.locked)return;
  attempt(()=>drag(e.clientX,e.clientY));
 });
 for(const event of ['pointercancel','pointerup','lostpointercapture'])on(marks,event,e=>{if(e.pointerId===dragID)stopDrag()});
 on(marks,'click',e=>{const b=e.target.closest('[data-mark]');if(b&&e.detail===0)attempt(()=>pick(b.dataset.mark))});
 on(modal,'keydown',e=>{
  if(sheet.opened||!q.locked||e.isComposing||!el('gear').hidden||!el('picker').hidden||e.target.matches('input[type=search],input[type=text]'))return;
  if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){
   e.stopImmediatePropagation();e.preventDefault();
   attempt(()=>plan.undo(e.code==='KeyY'||e.shiftKey));
  }
 },{capture:true});
 page('direct',false);
 return {sheet,sync,clean,pin,ready,next,hide,resetClean,page,setGrid};
};
})();
