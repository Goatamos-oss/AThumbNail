// A pose is a set of local joint controls. Mixing it must not replace
// the character, location, held item IDs, mask, camera or custom skin.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(z,e)=>C.i18n?.english?e:z,d=Math.PI/180;
const pairs={ra:'la',la:'ra',rl:'ll',ll:'rl',head:'head',body:'body'};
const groups={all:Object.keys(pairs),upper:['head','body','ra','la'],arms:['ra','la'],right:['ra'],left:['la'],legs:['rl','ll'],head:['head'],body:['body']};
const blend=(a,b,f)=>a+(b-a)*f;
function quat(v){
 const [a,b,c]=v.map(n=>n*d*.5);
 const sx=Math.sin(a),sy=Math.sin(b),sz=Math.sin(c),cx=Math.cos(a),cy=Math.cos(b),cz=Math.cos(c);
 return [sx*cy*cz-cx*sy*sz,cx*sy*cz+sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz];
}
function euler([x,y,z,w]){
 const v=E.clamp(2*(w*y-z*x),-1,1);
 if(Math.abs(v)>1-1e-10)return [2*Math.atan2(x,w)/d,90*Math.sign(v),0];
 return [Math.atan2(2*(w*x+y*z),1-2*(x*x+y*y))/d,Math.asin(v)/d,Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))/d];
}
// Shortest rotation on the unit sphere. Interpolating Euler coordinates
// directly sends the wrist the long way around across a 180 degree seam.
function rotate(a,b,f){
 if(!f||a.every((v,i)=>v===b[i]))return a.slice();
 if(f===1)return b.slice();
 const q=quat(a),r=quat(b),dot=q.reduce((v,n,i)=>v+n*r[i],0);
 const h=Math.acos(Math.min(1,Math.abs(dot))),s=Math.sin(h);
 const u=h<1e-5?1-f:Math.sin(h*(1-f))/s,v=(dot<0?-1:1)*(h<1e-5?f:Math.sin(h*f)/s);
 const p=q.map((n,i)=>n*u+r[i]*v),norm=Math.hypot(...p);
 return euler(p.map(n=>n/norm)).map(n=>Math.round(n*1000)/1000);
}
function mix(actor,pose,{part='all',percent=100,mirror=false}={}){
 if(!Object.hasOwn(groups,part)||!Number.isFinite(percent)||actor.uid)throw Error(t('先选择人物。','Select a player first.'));
 const target=C.readPose(pose),angles=C.actorAngles(actor),mods={},f=E.clamp(percent/100,0,1);
 const f1=C.flexOf(actor),f2=C.flexOf(target);
 for(const key of groups[part]){
  const src=mirror?pairs[key]:key;
  const offset=C.jointOffset(actor,key),next=C.jointOffset(target,src);
  const x=target.angles[src].map((v,i)=>mirror&&i?-v:v);
  const mod=mods[key]={rot:rotate(angles[key],x,f),
   offset:offset.map((v,i)=>blend(v,mirror&&!i?-next[i]:next[i],f))};
  if(Object.hasOwn(C.flexJoints,key))mod.flex=blend(f1[key]||0,f2[src]||0,f);
  if(key.endsWith('a')){
   mod.scale=blend(actor[key+'Scale']??100,target[src+'Scale']??100,f);
   const side=key==='ra'?'right':'left',hand=target.hands[src==='ra'?'right':'left'];
   mod.wrist={twist:blend(actor.hands[side].twist||0,hand.twist*(mirror?-1:1),f),
    armWidth:blend(actor.hands[side].armWidth??100,hand.armWidth,f)};
  }
 }
 return mods;
}
P.makeMixer=({draft,current,blocking,stamp,draw,canEdit})=>{
 const actor=r=>draft[r.bucket][r.slot];
 const capture=(name,r=current())=>C.capturePose(actor(r),name);
 function bake(data,options){
  if(!canEdit())return false;
  const r=current();if(r.source.uid||options.percent===0)return false;
  const patch=mix(actor(r),data,options);
  return blocking.edit('',()=>{
   const next={...r.sculpt};
   for(const [key,values] of Object.entries(patch))next[key]={...next[key],...values};
   r.sculpt=next;stamp(false,r);draw();
  });
 }
 return {capture,bake,actor,preview:(data,opt)=>P.sculptLayer(actor(current()),mix(actor(current()),data,opt)),
  save:async name=>{
   if(!canEdit()||current().source.uid)throw Error(t('请先定格一位人物。','Freeze a player pose first.'));
   const data=capture(name),id=C.uid();
   await C.writePersonalPose(id,data);
   return {id,data};
  }};
};
P.mixTools=()=>'<details id="pt-mixer"><summary>'+t('我的动作与混合','My poses & blend')+'</summary>'+
 '<div class="pt-store"><input id="pt-pose-name" type="text" maxlength="30" autocomplete="off" aria-label="'+t('动作名称','Pose name')+'" placeholder="'+t('当前姿势名称','Name current pose')+'">'+
 '<button type="button" id="pt-save-pose">'+t('存入动作库','Save pose')+'</button></div>'+
 '<select id="pt-source" aria-label="'+t('动作来源','Pose source')+'"></select>'+
 '<div class="pt-mix-sample"><canvas id="pt-ghost" width="196" height="242"></canvas>'+
 '<div><select id="pt-part" aria-label="'+t('混合部位','Pose region')+'">'+
 [['all','全身','Whole body'],['upper','上半身','Upper body'],['arms','双臂','Both arms'],['right','右臂','Right arm'],['left','左臂','Left arm'],['legs','双腿','Legs'],['head','头部','Head'],['body','躯干','Torso']].map(([v,z,e])=>'<option value="'+v+'">'+t(z,e)+'</option>').join('')+'</select>'+
 '<label class="pt-toggle"><input type="checkbox" id="pt-mirror"><span>'+t('左右互换','Mirror')+'</span></label>'+
 '<button type="button" id="pt-remix">'+t('应用混合','Apply blend')+'</button></div></div>'+
 '<label class="pt-scale"><span>'+t('混合','Blend')+'</span><input id="pt-amount" type="range" min="0" max="100" value="100"><output>100%</output></label>'+
 '<small id="pt-mix-note"></small></details>';
P.mixUI=({q,el,on,notice,refresh,focus})=>{
 const box=el('mixer'),name=el('pose-name'),amount=el('amount'),source=el('source'),preview=el('ghost'),act=el('remix');
 const mixer=q.mixer,msg=el('mix-note'),part=el('part'),mirror=el('mirror');
 const rows=new Map();
 let signature='',poses=[],pending=0,ticket=0,seen;
 function settings(){return {part:part.value,percent:amount.valueAsNumber,mirror:mirror.checked}}
 function update(){
  cancelAnimationFrame(pending);
  amount.nextElementSibling.textContent=amount.value+'%';
  act.disabled=true;
  if(!box.open||box.hidden)return;
  pending=requestAnimationFrame(()=>{
   if(!q.locked||!box.isConnected||box.hidden||!box.open)return;
   const ctx=preview.getContext('2d');
   try{
    const data=rows.get(source.value)?.(),opt=settings();
    if(!data)return;
    const a=mixer.preview(data,opt);
    const pose={...a,yaw:334,pitch:5,roll:0,rotation:0};
    delete pose.sceneLens;delete pose.stagePose;
    C.actorThumb(ctx,pose,192);
    act.disabled=opt.percent===0;
    msg.textContent=t('只混合关节，保留当前皮肤、装备和站位。','Mix joints, keep skin, gear and position.');
   }catch(e){
    ctx.clearRect(0,0,preview.width,preview.height);msg.textContent=e.message;
   }
  });
 }
 function sources(prefer=''){
  const key=q.selected+'|'+q.blocking.bank().map(p=>p.id).join()+':'+q.available.size;
  const value=prefer||source.value;
  signature=key;rows.clear();source.replaceChildren();
  const option=(id,n,f)=>{rows.set(id,f);source.add(new Option(n,id))};
  const name=t('动作','Pose'),read=a=>C.capturePose(a,name);
  for(const pin of q.blocking.bank())option('pin'+pin.id,t('候选 ','Take ')+'ABCD'[pin.id],()=>read(pin.pose.actor));
  for(const [id,r] of q.available)if(!r.source.uid&&r!==q.current){
   const title=Array.from(el('roles').options).find(v=>v.value===id)?.text||r.name;
   option('cast'+id,t('场内 · ','Cast · ')+title,()=>mixer.capture(name,r));
  }
  for(const entry of poses)option('saved'+entry.id,t('我的 · ','Mine · ')+entry.data.name,()=>entry.data);
  option('self',t('当前姿势','Current pose'),()=>mixer.capture(name));
  option('start',t('扮演前','Before Direct'),()=>read(q.current.source));
  if(rows.has(value))source.value=value;
  else mirror.checked=source.value==='self';
  update();
 }
 async function load(){
  const n=++ticket;
  try{
   const items=await C.personalPoses();
   if(n!==ticket||!box.isConnected||!box.open)return;
   poses=items.filter(e=>e?.data?.name);sources();
  }catch(e){if(box.isConnected)msg.textContent=e.message}
 }
 function sync(){
  box.hidden=!!q.actor.uid;
  if(!box.open||box.hidden||!q.locked)return;
  if(signature!==q.selected+'|'+q.blocking.bank().map(p=>p.id).join()+':'+q.available.size)sources();
  if(seen!==q.actor){seen=q.actor;update()}
 }
 on(box,'toggle',()=>{if(box.open){sources();load()}else{ticket++;cancelAnimationFrame(pending)}});
 for(const e of [part,amount,mirror])on(e,'input',update);
 on(source,'change',()=>{mirror.checked=source.value==='self';update()});
 on(act,'click',()=>{
  try{
   const read=rows.get(source.value);if(!read)return;
   if(mixer.bake(read(),settings())){notice(t('已混合姿势','Blended pose'));refresh();focus()}
  }catch(e){notice(e.message)}
 });
 const save=el('save-pose');
 on(save,'click',async()=>{
  if(save.disabled)return;
  const label=name.value.trim();
  if(!label.replace(/[<>]/g,'').trim()){name.focus();notice(t('给动作取个名字。','Name the pose first.'));return}
  save.disabled=true;
  const before=q.selected;
  try{
   const entry=await mixer.save(label);
   if(!box.isConnected)return;
   ticket++;poses.unshift(entry);
   if(before===q.selected){
    name.value='';mirror.checked=false;sources('saved'+entry.id);
    notice(t('已存入本机「我的动作」','Saved to My poses on this device.'));focus();
   }
  }catch(e){if(box.isConnected)notice(e.message)}
  finally{save.disabled=false}
 });
 return {sync};
};
})();
