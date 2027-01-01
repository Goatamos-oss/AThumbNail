// One reversible positioning pass for existing 2D layers. The preview is
// disposable. Returning without confirmation never edits the project.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,t=(z,e)=>C.i18n?.english?e:z;
const b=(k,z,e,attr='')=>'<button type="button" data-proof="'+k+'" '+attr+'>'+t(z,e)+'</button>';
P.proofUI=({q,modal,el,on,focus,refresh})=>{
 const sheet=document.createElement('dialog'),api=q.proof;
 const title=t('2D 联看','2D proof');
 sheet.id='pt-proof';sheet.setAttribute('aria-label',title);
 sheet.innerHTML='<div class="pf-all"><header><strong>'+title+'</strong><div>'+
  b('both','看成图','Composite')+b('split','滑动对照','Split')+b('scene','看布景','Scene')+
  '</div>'+b('close','返回','Back')+'</header>'+
  '<p id="pt-proof-status" role="status"></p>'+
  '<div class="pf-work" hidden><div class="pf-stage"><div id="pt-proof-paper"><canvas id="pt-proof-pic" tabindex="0" aria-label="'+
   t('拖动 2D 图层或用方向键微调','Drag a 2D layer or nudge with the arrow keys')+'"></canvas><div id="pt-proof-outline"></div>'+
   '<div id="pt-proof-line"></div></div></div>'+
  '<aside><h3>'+t('小图检查','Feed size')+'</h3>'+
  '<div class="pf-feed"><div><canvas id="pt-proof-tiny"></canvas><span>12:34</span></div></div>'+
  '<div class="pf-toggles">'+b('bw','黑白','B&W','aria-pressed="false"')+b('bg','浅色背景','Light','aria-pressed="false"')+
  b('time','时长','Time','aria-pressed="true"')+'</div>'+
  '<h3>'+t('移动 2D 图层','Place a 2D layer')+'</h3>'+
  '<select id="pt-proof-layer" aria-label="'+t('2D 图层','2D layer')+'"></select>'+
  '<div class="pf-align">'+b('left','左侧','Left')+b('center','居中','Center')+b('right','右侧','Right')+'</div>'+
  '<details id="pt-front"><summary>'+t('＋ 添加前景角色','＋ Foreground cast')+'</summary><div>'+
  '<select id="pt-front-src" aria-label="'+t('角色来源','Cast source')+'"></select>'+
  '<select id="pt-front-look" aria-label="'+t('前景姿势','Foreground pose')+'">'+
  [['still','沿用定格','Current pose'],['half','半身入镜','Portrait'],['close','脸部特写','Close-up'],['full','全身入镜','Full figure'],['surprise','惊讶','Surprise'],['point','指向远方','Point']].map(([k,z,e])=>'<option value="'+k+'">'+t(z,e)+'</option>').join('')+'</select>'+
  '<select id="pt-front-side" aria-label="'+t('前景摆位','Place foreground')+'">'+
  [['auto','自动让位','Open side'],['left','靠左','Left'],['right','靠右','Right']].map(([k,z,e])=>'<option value="'+k+'">'+t(z,e)+'</option>').join('')+'</select>'+
  b('front','加入画面','Add to frame')+'</div></details>'+
  '<p id="pt-proof-note"></p>'+
  '<label class="pf-cut">'+t('分界','Split')+'<input type="range" min="0" max="100" value="50" id="pt-proof-cut"></label></aside></div>'+
  '<footer>'+b('undo','撤销','Undo')+b('redo','重做','Redo')+b('reset','重置位置','Reset')+
  '<span id="pt-proof-count"></span>'+b('ok','应用位置','Apply layout')+'</footer></div>';
 modal.append(sheet);
 const status=el('proof-status'),stage=el('proof-paper'),work=sheet.querySelector('.pf-work');
 const picture=el('proof-pic'),mini=el('proof-tiny'),picker=el('proof-layer'),outline=el('proof-outline'),divider=el('proof-line');
 const extra=el('front'),source=el('front-src'),pose=el('front-look'),edge=el('front-side');
 const cut=el('proof-cut'),get=k=>sheet.querySelector('[data-proof="'+k+'"]');
 const toggle=(k,on)=>get(k).setAttribute('aria-pressed',String(on));
 let owner=0,layout=null,plate=null,latest=null,mode='both',drag=null,raf=0,trail=[],next=[];
 function profiles(){
  const mob=source.selectedOptions[0]?.dataset.mob==='1';
  for(const v of pose.options)v.disabled=mob&&['point','surprise'].includes(v.value);
  if(pose.selectedOptions[0]?.disabled)pose.value='still';
 }
 function refreshGroups(preferred=''){
  picker.replaceChildren();
  for(const g of layout.groups)picker.add(new Option(g.name,g.id));
  if(layout.groups.some(g=>g.id===preferred))picker.value=preferred;
  if(!layout.groups.length)picker.add(new Option(t('没有可移动的 2D 图层','No movable 2D layers'),''));
  el('proof-note').textContent=layout.groups.length?
   t('拖动或按方向键移动，Shift 加快。锁定与绑定图层保持原位。','Drag or use arrow keys. Hold Shift to nudge faster. Locked and attached layers stay put.'):
   t('展开「添加前景角色」，可以把定格人物或另一位玩家放在镜头前。','Open Foreground cast to add the current pose or another character.');
 }
 function tools(){
  const has=!!layout,num=layout?.changes().length||0;
  get('ok').disabled=get('reset').disabled=!num;
  get('undo').disabled=!trail.length;get('redo').disabled=!next.length;
  const n=layout?.front.created.length||0;
  el('proof-count').textContent=num?t('已调整 '+num+' 层',num+' edited'):'';
  get('ok').textContent=n?t('应用构图','Apply layout'):t('应用位置','Apply layout');
  const box=layout?.centers.get(picker.value);
  picker.disabled=!has||!layout.groups.length||mode!=='both';
  for(const k of ['left','center','right'])get(k).disabled=picker.disabled||!box;
  for(const k of ['scene','both','split']){get(k).disabled=!has;toggle(k,k===mode)}
  const split=mode==='split';
  cut.closest('label').hidden=!split;divider.hidden=!split;
  stage.classList.toggle('pf-comparing',split);
  outline.hidden=!box||picker.disabled;
  if(box&&!outline.hidden){
   const {x,width}=layout.area;
   Object.assign(outline.style,{left:(box.x-x)*100/width+'%',top:box.y*100/720+'%',width:box.w*100/width+'%',height:box.h*100/720+'%'});
  }
 }
 function draw(){
  if(!latest||!layout)return;
  // The interactive draft uses a smaller raster. Keep the displayed
  // canvas size constant or the next pointer event changes coordinates.
  if(picture.width!==plate.width||picture.height!==plate.height){picture.width=plate.width;picture.height=plate.height}
  const g=picture.getContext('2d'),w=picture.width,h=picture.height;
  g.clearRect(0,0,w,h);g.drawImage(mode==='scene'?plate:latest,0,0,w,h);
  if(mode==='split'){
   const n=w*cut.valueAsNumber/100;
   g.save();g.beginPath();g.rect(0,0,n,h);g.clip();g.drawImage(plate,0,0,w,h);g.restore();
   divider.style.left=cut.value+'%';cut.style.setProperty('--progress',cut.value+'%');
  }
  mini.height=90;mini.width=Math.min(160,Math.round(90*w/h));
  const m=mini.getContext('2d');m.imageSmoothingQuality='high';m.drawImage(latest,0,0,mini.width,90);
  tools();
 }
 function render(fast=false){
  cancelAnimationFrame(raf);raf=0;
  if(!layout)return;
  latest=layout.paint(fast);draw();
 }
 function queue(){
  if(!raf)raf=requestAnimationFrame(()=>render(true));
 }
 function remember(v=layout.store()){
  trail.push(v);if(trail.length>40)trail.shift();next=[];
 }
 function undo(redo=false){
  const from=redo?next:trail,to=redo?trail:next;
  if(!from.length||!layout)return;
  to.push(layout.store());layout.restore(from.pop());refreshGroups(picker.value);render();
 }
 function align(f){
  const box=layout?.centers.get(picker.value);if(!box)return;
  const {x,width}=layout.area;
  const offset=f<0?x+width*.055-box.x:f>0?x+width*.945-box.x-box.w:x+width*.5-box.x-box.w*.5;
  remember();layout.start(picker.value)(offset,0);render();
 }
 function close(){
  owner++;api.interrupt();cancelAnimationFrame(raf);raf=0;
  if(sheet.open)sheet.close();
  trail=[];next=[];layout=latest=plate=drag=null;picker.replaceChildren();source.replaceChildren();extra.open=false;
  mini.width=picture.width=1;focus();
 }
 async function open(){
  if(sheet.open||!q.locked)return;
  const tag=++owner;
  mode='both';work.hidden=true;status.hidden=false;cut.value='50';tools();
  status.textContent=t('正在合成 2D 图层与布景…','Composing the scene with your 2D layers…');sheet.showModal();
  try{
   const result=await api.render();if(tag!==owner)return;
   if(!result)throw Error(t('布景已变化，请重新打开。','Scene changed. Reopen the proof.'));
   ({layout,plate}=result);
   refreshGroups();
   for(const [id,label,mob] of layout.front.choices){
    const option=new Option(label,id);option.dataset.mob=mob?'1':'0';
    source.add(option);if(id===q.selected)source.value=id;
   }
   edge.value='auto';pose.value='still';profiles();
   render();work.hidden=false;status.hidden=true;picture.focus();
  }catch(err){if(tag===owner){status.hidden=false;status.textContent=err.message}}
 }
 on(sheet,'click',e=>{
  const key=e.target.closest('[data-proof]')?.dataset.proof;
  if(!key)return;
  try{
   if(key==='close'){close();return}
   if(!layout)return;
   if(key==='ok'){api.commit(layout.changes(),layout.front.exported());close();refresh();return}
   if(key==='front'){
    const saved=layout.store(),id=layout.front.add(source.value,pose.value,edge.value);
    try{mode='both';refreshGroups(id);render()}catch(e){layout.restore(saved);refreshGroups();render();throw e}
    remember(saved);tools();status.hidden=true;picture.focus({preventScroll:true});return;
   }
   if(['scene','split','both'].includes(key)){mode=key;draw();return}
   if(key==='undo'||key==='redo'){undo(key==='redo');return}
   if(key==='reset'){remember();layout.reset();refreshGroups(picker.value);render();return}
   if(['left','center','right'].includes(key)){align(['left','center','right'].indexOf(key)-1);return}
   if(['bg','bw','time'].includes(key)){
    const on=sheet.classList.toggle('pf-'+key);toggle(key,key==='time'?!on:on);
   }
  }catch(error){status.hidden=false;status.textContent=error.message}
 });
 on(source,'change',profiles);
 on(cut,'input',draw);on(picker,'change',()=>{tools();picture.focus()});
 const world=e=>{
  const rect=picture.getBoundingClientRect();
  const u=(e.clientX-rect.x)/rect.width,v=(e.clientY-rect.y)/rect.height;
  return [layout.area.x+u*layout.area.width,v*720,C.clamp(Math.round(u*100),0,100)];
 };
 on(picture,'pointerdown',e=>{
  if(!layout||mode==='scene'||e.button!==0||drag||!e.isPrimary)return;
  const [x,y,n]=world(e);picture.focus({preventScroll:true});
  if(mode==='split'){drag={split:true};cut.value=n;draw()}
  else{
   const id=layout.pick(x,y);if(!id)return;
   picker.value=id;drag={x,y,move:layout.start(id),before:layout.store()};tools();
  }
  e.preventDefault();drag.pointer=e.pointerId;picture.setPointerCapture(e.pointerId);
 });
 on(picture,'pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;
  const [x,y,n]=world(e);
  if(drag.split){cut.value=n;draw();return}
  drag.move(x-drag.x,y-drag.y);queue();
 });
 function finish(e){
  if(!drag||drag.pointer!==e.pointerId)return;
  const v=drag;drag=null;
  if(!v.split){
   if(e.type==='pointerup'){
    const [x,y]=world(e);v.move(x-v.x,y-v.y);
   }
   if(e.type==='pointercancel')layout.restore(v.before);
   else if(JSON.stringify(v.before)!==JSON.stringify(layout.store()))remember(v.before);
   render();
  }
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])on(picture,event,finish);
 on(sheet,'keydown',e=>{
  e.stopPropagation();if(!layout||drag)return;
  if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();undo(e.shiftKey||e.code==='KeyY');return}
  if(e.target!==picture||mode!=='both'||!picker.value)return;
  const v={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
  if(!v)return;
  e.preventDefault();if(!e.repeat)remember();
  const step=e.shiftKey?10:1;layout.start(picker.value)(v[0]*step,v[1]*step);
  if(e.repeat)queue();else render();
 });
 on(picture,'keyup',e=>{if(e.key.startsWith('Arrow')&&layout)render()});
 on(sheet,'cancel',e=>{e.preventDefault();e.stopPropagation();close()});
 return {open,close,get opened(){return sheet.open}};
};
})();
