// Editor-only guides, deliberately outside both the render canvas and the pip.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const button=(cmd,z,e)=>'<button type="button" data-vp="'+cmd+'">'+t(z,e)+'</button>';
const select=(key,z,e,values)=>'<label class="dp-select"><span>'+t(z,e)+'</span><select data-fly="'+key+'">'+
 values.map(([k,cn,en])=>'<option value="'+k+'">'+t(cn,en)+'</option>').join('')+'</select></label>';
const toggle=(key,z,e)=>'<label class="pt-toggle"><input type="checkbox" data-fly="'+key+'"><span>'+t(z,e)+'</span></label>';
const range=(k,z,e,lo,hi,unit='%',step=1)=>'<label class="pt-scale"><span>'+t(z,e)+'</span>'+
 '<input type="range" data-fly="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'"><output data-unit="'+unit+'"></output></label>';
const items=[['auto','跟随手持','From hand'],['arrow','箭矢','Arrow'],['spectral_arrow','光灵箭','Spectral arrow'],
 ['trident','三叉戟','Trident'],['ender_pearl','末影珍珠','Ender pearl'],['snowball','雪球','Snowball'],
 ['egg','鸡蛋','Egg'],['wind_charge','风弹','Wind charge'],['fire_charge','火焰弹','Fire charge']];
P.flightShelf=()=>'<div id="pt-props" hidden>'+P.markShelf()+'<div id="pt-trajectory"><section><h3>'+t('空中定格','Mid-flight')+'</h3>'+
 select('item','投出','Item',items)+
 select('potion','箭矢','Arrow type',[['auto','跟随装备','From hand'],['none','普通箭','Plain'],['flame','火矢','Flame'],
  ...Object.entries(P.arrowTints).map(([id,[z,e]])=>[id,z,e])])+
 select('origin','起点','Origin',[['auto','自动选手','Auto hand'],['eyes','视线','Eye line'],['right','右手','Right hand'],['left','左手','Left hand'],['face','面部','Face']])+
 select('target','瞄准','Aim',[['look','正前方','Along gaze'],['lens','输出镜头','Output lens'],['screen','画面落点','Picked point']])+
 '<div class="dp-actions">'+button('pick','点选落点','Pick target')+button('air','空中定点','In the air')+'</div>'+
 '<small id="pt-aim-hint" hidden></small>'+
 '<div class="dp-actions">'+button('place','放入画面','Place prop')+button('remove','移除','Remove')+'</div>'+
 button('release','摆出手势并投出','Pose and release')+
 '<small id="pt-v-note" aria-live="polite"></small></section>'+
 '<section><h3>'+t('飞行进度','Flight')+'</h3>'+
 range('step','位置','Progress',1,100)+
 '<div class="dp-row">'+button('start','出手','Release')+button('mid','途中','Midway')+button('end','终点','End')+'</div>'+
 range('span','射程','Range',1,48,t(' 格',''),.5)+range('scale','大小','Size',35,240)+
 toggle('collide','停在首个方块或角色前','Stop at blocks and actors')+
 toggle('trail','保留粒子尾迹','Particle trail')+toggle('sparks','命中点迸溅','Burst at impact')+
 '<label class="pt-toggle"><input type="checkbox" id="pt-route" checked><span>'+t('预览弹道（不导出）','Guide (preview only)')+'</span></label></section>'+
 '<details id="pt-spread"><summary>'+t('多重射击','Multishot')+'</summary><section>'+
 select('fan','数量','Count',[[1,'单发','Single'],[3,'三发','Triple'],[5,'五发','Five'],[7,'七发','Seven']])+
 select('plane','排列','Spread', [['view','沿画面展开','Facing camera'],['level','世界水平','Horizontal']])+
 range('spread','间隔','Spacing',1,30,'°')+range('delay','前后差','Stagger',-24,24)+
 '<small>'+t('外侧弹道独立碰撞。前后差为正时，两侧的投射物会落在后面。','Each prop collides separately. Positive stagger holds the outer shots back.')+'</small></section></details>'+
 '<details><summary>'+t('微调弹道','Fine-tune arc')+'</summary><section>'+
 range('roll','戟刃旋转','Fork roll',-180,180,'°')+range('speed','速度','Speed',15,170)+range('gravity','重力','Gravity',0,250)+
 range('offsetX','水平','Yaw',-90,90,'°')+range('offsetY','俯仰','Pitch',-90,90,'°')+
 button('reset','还原弹道','Reset arc')+'</section></details><small>'+
 t('定格后调整，继续走位即可留下当前道具。应用后在场景中分别编辑物品和粒子。','Resume to leave this shot in place. After Apply, edit the prop and particles separately.')+'</small></div></div>';
P.flightUI=({d,q,el,on,notice,refresh,focus})=>{
 const root=el('props'),api=q.volley,guide=el('route'),note=el('v-note');
 const fields=Array.from(root.querySelectorAll('[data-fly]')),field=k=>fields.find(i=>i.dataset.fly===k);
 const command=k=>root.querySelector('[data-vp="'+k+'"]');
 const target=field('target'),overlay=el('aim-pick'),hint=el('aim-hint');
 let pick='',point=null;
 function picking(mode){
  pick=mode;overlay.hidden=hint.hidden=!mode;
  for(const key of ['pick','air'])command(key).setAttribute('aria-pressed',String(mode===key));
  if(mode)hint.textContent=mode==='air'?t('点击画面，在出手者所在的深度定格。','Click the frame to set a point at the thrower’s depth.'):
   t('点击方块或角色。按住 Shift 点选空中，再用「位置」回看飞行途中。','Click a block or actor. Shift-click for air. Scrub Progress to see the flight.');
 }
 const cancelPick=()=>{if(pick)picking('')};
 let role='',old=null,ready=false,request=0,loading=false,options='';
 const hints=()=>{
  for(const e of fields)if(e.type==='range'){
   const out=e.nextElementSibling;
   out.textContent=e.value+out.dataset.unit;
   e.style.setProperty('--progress',(e.valueAsNumber-Number(e.min))*100/(Number(e.max)-Number(e.min))+'%');
  }
  field('span').disabled=target.value!=='look';
  for(const key of ['spread','delay','plane'])field(key).disabled=Number(field('fan').value)===1;
 };
 const read=()=>({point:target.value==='screen'?point:null,...Object.fromEntries(fields.map(e=>[e.dataset.fly,e.type==='checkbox'?e.checked:e.type==='range'?e.valueAsNumber:e.value]))});
 function write(o){
  point=o.point||null;
  for(const e of fields){
   const v=o[e.dataset.fly];
   if(e.type==='checkbox')e.checked=v;else e.value=String(v);
  }
  if(!target.value)target.value='look';
  if(field('origin').selectedOptions[0]?.disabled)field('origin').value='eyes';
  hints();
 }
 const brushes=P.markUI({q,el,on,notice,refresh,focus,interrupt});
 function sync(){
  brushes.sync();
  const row=api.slot(),key=q.selected+'|'+q.available.size;
  if(key!==options){
   const last=target.value;
   while(target.options.length>3)target.remove(3);
   for(const o of el('roles').options)if(o.value!==q.selected)target.add(new Option(o.text,o.value));
   target.value=last;if(!target.value)target.value='look';
   for(const el of field('origin').options)el.disabled=!!q.actor.uid&&['right','left'].includes(el.value);
   options=key;
  }
  if(!ready||role!==q.selected||old!==row){
   if(role!==q.selected){request++;loading=false;cancelPick()}
   write(row?.config||api.defaults);ready=true;role=q.selected;old=row;
  }
  for(const k of ['pick','air'])command(k).disabled=loading;
  command('remove').disabled=!row;
  command('release').disabled=loading||!!q.actor.uid;
  command('release').title=t('匹配出手姿势并调整手持物，撤销可恢复。','Switch the pose and grip. Undo restores both.');
  command('place').disabled=loading;
  command('place').textContent=loading?t('载入中…','Loading…'):row?t('重算起点','Re-aim'):t('放入画面','Place prop');
  const shot=row?.route,hit=shot?.hit;
  const area=hit?hit.name||t('方块','Block'):t('空中','Air');
  const item=row?.item||(field('item').value==='auto'?api.choose(q.actor):field('item').value);
  field('roll').closest('label').hidden=item!=='trident';
  field('potion').closest('label').hidden=item!=='arrow';
  const title=items.find(x=>x[0]===item);
  const name=(title?t(title[1],title[2]):'')+(field('fan').value>1?' × '+field('fan').value:'');
  note.textContent=row?name+'  ·  '+row.distance.toFixed(2)+t(' 格',' m')+'  ·  '+(row.time/20).toFixed(2)+' s'+
   (hit?'  ·  '+t('终点 ','End ')+area:''):t('将放入','Ready · ')+name;
 }
 function apply(k=''){
  if(!q.locked||root.hidden)return;
  if(target.value==='screen'&&!point){
   q.camera.mode='fixed';q.draw();picking('pick');return;
  }
  const id=++request;
  const done=()=>{if(id===request){loading=false;refresh()}};
  const fail=e=>{if(id===request){loading=false;ready=false;refresh();notice(e.message)}};
  try{
   const result=k==='release'?api.release(read()):api.place(read(),k);
   if(result?.then){loading=true;sync();result.then(done,fail)}
   else done();
  }catch(e){fail(e)}
 }
 function interrupt(){cancelPick();request++;loading=false;api.interrupt();ready=false}
 on(overlay,'pointerdown',e=>{
  if(!pick||!q.locked||e.button!==0)return;
  e.preventDefault();e.stopPropagation();
  try{
   const a=d.frame?.cam,b=C.orbitCamera(q.output.opt);
   if(!a||Math.abs(a.yaw-b.yaw)>.01||Math.abs(a.pitch-b.pitch)>.01||Math.abs(a.f-b.f)>.01||a.pos.some((n,i)=>Math.abs(n-b.pos[i])>.01))
    throw Error(t('等待机位稳定后再点选。','Let the camera settle before picking.'));
   const box=overlay.getBoundingClientRect();
   point=api.pointAt((e.clientX-box.left)*1280/box.width,(e.clientY-box.top)*720/box.height,pick==='air'||e.shiftKey);
   target.value='screen';field('step').value=100;
   field('offsetX').value=field('offsetY').value=0;
   cancelPick();hints();apply();
  }catch(err){notice(err.message)}
  focus();
 });
 on(root,'input',e=>{
  if(e.target===guide){refresh();return}
  const k=e.target.dataset.fly;
  if(!k)return;
  if(k==='target'){
   if(target.value==='screen'&&!point){q.camera.mode='fixed';q.draw();picking('pick');return}
   cancelPick();
  }
  hints();
  if(api.slot()||loading)apply(k);else sync();
 });
 on(root,'click',e=>{
  const b=e.target.closest('[data-vp]');
  if(!b||!q.locked)return;
  const key=b.dataset.vp;
  if(key==='pick'||key==='air'){
   q.camera.mode='fixed';q.draw();picking(pick===key?'':key);focus();return;
  }
  cancelPick();
  if(key==='remove'){interrupt();api.remove();refresh()}
  else{
   if(key==='reset')write({...read(),roll:58,speed:100,gravity:100,offsetX:0,offsetY:0,span:6});
   if(['start','mid','end'].includes(key))field('step').value={start:7,mid:50,end:100}[key];
   hints();apply(key==='release'?key:'');
  }
  focus();
 });
 function svg(){
  const row=api.slot();
  if(brushes.active||!guide.checked||!row)return '';
  const cam={...C.orbitCamera(q.output.opt),java:!!d.data.place};
  const project=p=>C.projectPoint(cam,p.map((v,i)=>v-d.data.origin[i]));
  const valid=q=>q.forward>.045&&Math.abs(q.x)<2e4&&Math.abs(q.y)<2e4;
  const coord=q=>q.x.toFixed(1)+' '+q.y.toFixed(1);
  const line=row.route.nodes.map(q=>project(q.at));
  let path='',pen='M';
  for(const q of line){
   if(!valid(q)){pen='M';continue}
   path+=pen+coord(q);pen='L';
  }
  const end=line.at(-1),now=project(row.at);
  const branches=(row.extra||[]).map(branch=>{
   const pts=branch.route.nodes.map(n=>project(n.at)).filter(valid);
   if(!pts.length)return '';
   const at=project(branch.at);
   return '<path stroke="#8ee9ce99" stroke-width="1.6" stroke-dasharray="4 9" d="M'+pts.map(coord).join('L')+'"/>'+
    (valid(at)?'<circle stroke="#98d7c7" cx="'+at.x+'" cy="'+at.y+'" r="6"/>':'');
  }).join('');
  const aim=row.config.target==='screen'&&project(row.config.point.at);
  const cross=aim&&valid(aim)?'<path stroke="#fff6d0" transform="translate('+coord(aim)+')" d="M-11 0L0 -11 11 0 0 11Z"/>':'';
  return '<g stroke-linecap="round" fill="none" stroke-width="2">'+branches+cross+'<path stroke="#0b1014b8" stroke-width="4" d="'+path+'"/>'+
   '<path stroke="#a1f3d9" stroke-dasharray="5 8" d="'+path+'"/>'+
   (valid(now)?'<circle stroke="#ecfff9" cx="'+now.x+'" cy="'+now.y+'" r="14"/>':'')+
   (valid(end)?'<g transform="translate('+coord(end)+')" stroke="'+(row.route.hit?'#ffbf77':'#a1f3d9')+'"><circle r="8"/><path d="M0 -14V-4M0 4V14M-14 0H-4M4 0H14"/></g>':'')+'</g>';
 }
 return {sync,interrupt,svg,cancelPick};
};
})();
