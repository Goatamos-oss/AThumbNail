// Reuse the world renderer's light rig and camera focus. Experiments belong
// to one directing session until Apply. No baked highlights or recolored skins.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z,clone=structuredClone,wrap=a=>((a+540)%360+360)%360-180;
const recipes=P.lookRecipes=[
 // name, profile, clock, key azimuth in frame, elevation, key, ambient,
 // exposure, mist, kick azimuth, tint, power, bloom, vignette, contrast
 ['林间日光','Daylight','hero',740,-40,47,68,86,102,31,118,'#ffe8ba',44,7,10,105],
 ['琥珀逆光','Amber','warm',1068,-139,14,119,74,111,41,51,'#89c7ff',86,19,22,111],
 ['寒月','Moonlit','ice',1220,-38,32,115,94,123,40,109,'#84e3ff',156,18,29,113],
 ['熔岩','Ember','flame',1090,46,19,116,68,108,25,-106,'#ff3f0e',222,24,28,116],
 ['紫电','Prism','violet',1145,51,29,109,76,119,59,-92,'#39dfff',180,26,26,116],
 ['剪影','Silhouette','warm',1096,154,9,148,24,98,57,-153,'#ffd083',149,23,21,126]
];
const select=(l,defaults)=>Object.fromEntries(Object.keys(defaults).map(k=>[k,l[k]??defaults[k]]));
P.makeLook=({d,current,available,output,blocking,refresh,canEdit})=>{
 const match=document.getElementById('match-light');
 const dir=()=>d.data.place?-1:1;
 const cam=()=>({...C.orbitCamera(output.opt),java:!!d.data.place});
 const cameraAngle=()=>cam().yaw;
 let recipe=-1;
 const data={recipe,light:d.draft.light,tune:d.tune,finish:d.finish,style:d.style,profile:d.profile,
  weather:d.weather,syncChanged:d.syncChanged,match:match.checked};
 const save=()=>clone({recipe,light:d.draft.light,tune:d.tune,finish:d.finish,style:d.style,profile:d.profile,
  weather:d.weather,syncChanged:d.syncChanged,match:match.checked,focus:output.focus});
 const initial=save(),boards=new Map();
 function role(){
  if(!canEdit())throw Error(t('先定格再布光。','Freeze before adjusting the light.'));
 }
 const checkFocus=()=>{role();if(output.locked)throw Error(t('输出机位已锁定。','The output camera is locked.'))};
 function set(s){
  recipe=s.recipe;
  d.tune=s.tune;d.finish=s.finish;d.style=s.style;d.profile=s.profile;
  d.weather=s.weather;d.draft.light=s.light;d.syncChanged=s.syncChanged;match.checked=s.match;
  if(!output.locked&&s.focus)output.focus=s.focus;
 }
 // Compose a whole candidate before touching a live field. A failed pick
 // never detaches the previous focus or inserts a phantom history entry.
 const extra={save,restore(v){set(clone(v));refresh()}};
 function edit(label,mutate){
  role();const s=save();
  if(mutate(s)===false)return false;
  return blocking.edit(label,()=>{set(s);refresh()},[],false,extra);
 }
 function aim(s,kind,angle,height){
  if(kind==='sun'){
   s.tune.azimuth=wrap(cameraAngle()+180-dir()*angle);s.tune.altitude=C.clamp(height,0,90);
   s.syncChanged=s.match=true;
  }else if(kind==='kick'){
   Object.assign(s.light,C.kickDefaults,select(s.light,C.kickDefaults),{kickEnabled:true,
    kickAngle:wrap(angle-cameraAngle()*dir()),kickHeight:C.clamp(height,-90,90)});
  }
 }
 const direction=kind=>kind==='sun'?
  [wrap((cameraAngle()+180-d.tune.azimuth)*dir()),d.tune.altitude]:
  [wrap((d.draft.light.kickAngle??105)+cameraAngle()*dir()),d.draft.light.kickHeight??18];
 const steer=(kind,angle,height)=>edit('light-'+kind,s=>aim(s,kind,angle,height));
 function preset(i){
  if(!recipes[i])return false;
  return edit('',s=>{
   const [,,profile,time,az,alt,key,ambient,power,fog,yaw,color,strength,bloom,vignette,contrast]=recipes[i];
   s.recipe=i;s.style='studio';s.profile=profile;
   s.finish={...C.defaultFinish('studio',s.light),key,ambient,bloom,vignette,contrast};
   if(C.environmentRealm(d)==='overworld'){
    s.weather=C.timeLight(time).phase;s.tune.time=time;
   }
   Object.assign(s.tune,{power,fog,shadows:96});
   aim(s,'sun',az,alt);aim(s,'kick',yaw,12);
   Object.assign(s.light,{kickColor:color,kickPower:strength,kickProps:true,kickHard:1.5});
  });
 }
 const touch=(k,v)=>{
  if(k==='amount')checkFocus();
  return edit('light-'+k,s=>{
   if(k==='amount'){
    s.focus=C.newFocus(s.focus);s.focus.amount=C.clamp(v,0,100);
    if(!['subject','point','manual'].includes(s.focus.mode))setSubject(s,current());
   }else if(Object.hasOwn(C.kickDefaults,k)){
    s.light[k]=v;if(k!=='kickEnabled')s.light.kickEnabled=true;
    if(!C.validKick(s.light))return false;
   }else if(['power','fog','shadows'].includes(k)){
    s.tune[k]=v;s.syncChanged=s.match=true;
   }else if(['key','ambient'].includes(k)){
    if(s.style!=='studio')return false;
    s.finish[k]=v;s.syncChanged=s.match=true;
   }else if(['bloom','vignette','contrast','saturation'].includes(k))s.finish[k]=v;
   else return false;
  });
 };
 const focusPlan=()=>C.focusPlan({cam:cam(),focus:output.focus,stage:d.stands,
  origin:d.data.origin,dimension:C.sceneDimension(d.data)},d.draft.look);
 function setSubject(s,r){
  if(!r)throw Error(t('这个角色不可用。','Actor is not available.'));
  const p=blocking.locate(r);
  if(p.body.forward<.1)throw Error(t('角色在镜头后方。','Actor is behind the camera.'));
  s.focus=C.newFocus({mode:'subject',id:d.stands[r.index].id,distance:C.clamp(p.body.forward,.1,4096),amount:s.focus?.amount??48});
 }
 function target(k,id){
  checkFocus();
  return edit(k==='distance'?'light-depth':'',s=>{
   if(k==='subject')setSubject(s,id?available.get(id):current());
   else if(k==='off')s.focus=C.newFocus({mode:'off',amount:s.focus?.amount??42});
   else if(k==='point'){
    const f={frame:d.frame,hitBoxes:d.hitBoxes,focus:C.newFocus(s.focus),data:d.data,stands:d.stands};
    if(!C.pickFocus(f,...id))throw Error(t('这里没有可对焦的方块或角色。','Choose an actor or a block.'));
    s.focus=f.focus;
   }else if(k==='distance'){
    s.focus=C.newFocus({mode:'manual',distance:C.clamp(id,.1,4096),amount:s.focus?.amount??48});
   }else return false;
  });
 }
 const pin=i=>{role();boards.set(i,save())};
 const recall=i=>edit('',s=>boards.has(i)?Object.assign(s,clone(boards.get(i))):false);
 return {get recipe(){return recipe},save,direction,steer,preset,touch,target,focusPlan,pin,recall,boards,
  reset:()=>edit('',s=>Object.assign(s,clone(initial))),
  cancel(){set(data)},
  get refocused(){return !output.locked&&JSON.stringify(initial.focus)!==JSON.stringify(output.focus)},
  get changed(){return JSON.stringify(initial)!==JSON.stringify(save())}};
};
})();
