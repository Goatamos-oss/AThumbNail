(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const names={head:'Head',ra:'Right arm',la:'Left arm',body:'Torso',rl:'Right leg',ll:'Left leg'};
const bone=k=>t(C.joints[k]||C.mobBoneTitle(k),names[k]||k.replace(/[A-Z]/g,c=>' '+c.toLowerCase()));
const btn=(k,z,e)=>'<button type="button" data-jt="'+k+'">'+t(z,e)+'</button>';
P.jointTools=()=>'<div id="pt-j-tools" class="dp-row">'+btn('origin','站位','Blocking')+btn('angle','调关节','Joints')+btn('offset','移关节','Offsets')+btn('trace','对图','Match')+'</div>';
P.jointShelf=()=>'<section id="pt-rig" hidden><h3><span>'+t('定格微调','Joint tuning')+'</span>'+
 btn('reset','复原此处','Reset joint')+'</h3><select id="pt-bone" aria-label="'+t('关节','Joint')+'"></select>'+
 ['x','y','z','bend'].map(k=>'<label class="pt-scale"><span>'+(k==='bend'?t('弯曲','Bend'):k.toUpperCase())+'</span>'+
 '<input type="range" data-pjoint="'+k+'"><output></output></label>').join('')+
 '<small id="pt-j-help"></small><div id="pt-reach"><select aria-label="'+t('对齐目标','Align target')+'" id="pt-reach-where">'+
 [['center','身体','Body'],['face','脸部','Face'],['right','右手','Right hand'],['left','左手','Left hand'],['rightTip','右手物品尖端','R. item tip'],['leftTip','左手物品尖端','L. item tip']].map(([k,z,e])=>'<option value="'+k+'">'+t(z,e)+'</option>').join('')+
 '</select>'+btn('match','对齐对方','Align')+'</div>'+btn('restore','复原本轮关节调整','Reset all joint edits')+'</section>';
P.jointUI=({d,q,el,on,notice,focus,refresh})=>{
 const plate=P.matchUI({d,q,el,on,notice,focus,refresh});
 const rig=q.joints,shelf=el('rig'),marks=el('bones'),select=el('bone'),tools=el('j-tools'),parts=el('bone-pins'),lines=el('bone-lines');
 const act=k=>el('blocking').querySelector('[data-jt="'+k+'"]');
 const channels=Array.from(shelf.querySelectorAll('[data-pjoint]'));
 let mode='origin',signature='',drag=null,selected='ra';
 const move=()=>mode==='offset';
 const enabled=()=>mode!=='origin';
 const selectMode=k=>{mode=k;drag=null;focus();refresh()};
 const attempt=(fun,grab=false)=>{try{fun();refresh()}catch(e){notice(e.message)}if(grab)focus()};
 function sync(show){
  plate.sync(show&&mode==='trace');
  const live=show&&enabled()&&mode!=='trace'&&q.locked;
  shelf.hidden=!live;marks.hidden=!live||q.camera.mode!=='fixed';
  if(!show){drag=null;return}
  for(const b of tools.children)b.setAttribute('aria-pressed',String(mode===b.dataset.jt));
  el('nudge').closest('section').hidden=enabled();
  if(!live)return;
  const f=rig.frame(),keys=f.parts.map(o=>o.k),next=q.selected+'|'+keys.join(':');
  if(next!==signature){
   select.replaceChildren();
   for(const k of keys)select.add(new Option(bone(k),k));
   if(!keys.includes(selected))selected=keys.includes('head')?'head':keys[0];
   signature=next;
  }
  select.disabled=!keys.length;
  if(!keys.length){marks.hidden=true;shelf.hidden=true;return}
  select.value=selected;
  const mob=!!f.rig.mob,shift=move(),limit=shift?(mob?16:C.moveLimit):180;
  const {triplet,bend}=rig.values(selected,shift);
  for(const [i,e] of channels.entries()){
   const bending=i===3;
   const n=bending?bend:triplet[i];
   e.closest('label').hidden=bending&&(bend==null||shift);
   if(n==null)continue;
   e.min=bending?0:-limit;e.max=bending?C.flexLimit:limit;e.step=shift?.05:.1;
   e.value=n;e.nextElementSibling.textContent=Number(n.toFixed(1))+(shift?'':'°');
   e.style.setProperty('--progress',(e.valueAsNumber-Number(e.min))*100/(Number(e.max)-Number(e.min))+'%');
  }
  act('reset').disabled=!q.current.sculpt?.[selected];
  act('restore').disabled=!Object.keys(q.current.sculpt||{}).length;
  el('reach').hidden=q.available.size<2;
  el('j-help').textContent=shift?t('沿画面平移，允许关节分离。Ctrl 吸附像素。','Move in the camera plane. This may detach joints. Ctrl snaps to pixels.'):
   t('在输出机位拖动圆点。Shift 慢调，Ctrl 吸附 15°。','Drag a dot in Output. Shift for precision. Ctrl snaps to 15°.');
  if(marks.hidden)return;
  const used=new Set(),valid=p=>p[2]>.04&&Math.abs(p[0])<1e4&&Math.abs(p[1])<1e4;
  let svg='';
  for(const {k,center,tip,elbow} of f.parts){
   if(!valid(tip)||!valid(center))continue;
   const ink=k===selected?'#ffd594':'#d4f8f0';
   const path=[center,...(elbow&&valid(elbow)?[elbow]:[]),tip].map(p=>p.slice(0,2).map(v=>v.toFixed(2)).join(',')).join(' ');
   svg+='<polyline fill="none" stroke="#0b1423ab" stroke-width="5" points="'+path+'"/><polyline fill="none" stroke="'+ink+'" stroke-width="2" points="'+path+'"/>';
   if(tip[0]<0||tip[1]<0||tip[0]>1280||tip[1]>720)continue;
   let pin=Array.from(parts.children).find(e=>e.dataset.bone===k);
   if(!pin){
    pin=document.createElement('button');pin.type='button';pin.dataset.bone=k;
    pin.title=bone(k);pin.setAttribute('aria-label',pin.title);parts.append(pin);
   }
   used.add(pin);pin.style.left=tip[0]/12.8+'%';pin.style.top=tip[1]/7.2+'%';
   pin.setAttribute('aria-pressed',String(selected===k));
  }
  for(const pin of [...parts.children])if(!used.has(pin))pin.remove();
  lines.innerHTML=svg;
 }
 on(el('blocking'),'click',e=>{
  const key=e.target.closest('[data-jt]')?.dataset.jt;
  if(!key||!q.locked)return;
  if(['origin','offset','angle','trace'].includes(key)){
   if(key!=='origin'&&q.camera.mode!=='fixed'){q.camera.mode='fixed';q.draw()}
   selectMode(key);return;
  }
  attempt(()=>{
   if(key==='reset'||key==='restore')rig.reset(key==='reset'?selected:null);
   if(key==='match'){
    const n=rig.match(selected,el('partner').value,el('reach-where').value,move());
    if(n>7)notice(t('已靠近目标。可以挪近角色或切换移关节。','Closest reach. Move closer or use Offsets.'));
   }
  },true);
 });
 on(select,'change',()=>{selected=select.value;focus();refresh()});
 on(shelf,'input',e=>{
  const key=e.target.dataset.pjoint;
  if(key)attempt(()=>rig.dial(selected,key,e.target.valueAsNumber,move()));
 });
 on(parts,'pointerdown',e=>{
  const pin=e.target.closest('[data-bone]');
  if(!pin||!q.locked||e.button!==0)return;
  e.preventDefault();e.stopPropagation();focus();selected=pin.dataset.bone;
  attempt(()=>{
   const r=el('monitor').getBoundingClientRect();
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,sx:1280/r.width,sy:720/r.height,fn:rig.drag(selected,move())};
   parts.setPointerCapture(e.pointerId);
  });
 });
 on(parts,'pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||!q.locked||!e.buttons)return;
  const factor=e.shiftKey?.18:1;
  drag.dx+=(e.clientX-drag.x)*drag.sx*factor;drag.dy+=(e.clientY-drag.y)*drag.sy*factor;
  drag.x=e.clientX;drag.y=e.clientY;
  attempt(()=>drag.fn(drag.dx,drag.dy,e.ctrlKey));
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])on(parts,event,e=>{if(drag?.id===e.pointerId)drag=null});
 on(parts,'click',e=>{if(!e.detail&&e.target.dataset.bone){selected=e.target.dataset.bone;refresh()}});
 on(parts,'dblclick',e=>{if(e.target.dataset.bone)attempt(()=>rig.reset(e.target.dataset.bone))});
 return {enabled,sync};
};
})();
