// Create editable foreground actors from the current still. These are
// ordinary 2D layers, never a texture copy, stage attachment, or extra pilot.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const key=a=>a.uid||a.id,pool=(s,a)=>a.uid?s.labels:s.actors;
const cap=a=>a.uid?120:32;
const name=a=>a.layerName||a.name||C.byLabel[a.id]?.name||a.id;
const overflow=()=>Error(t('前景图层已达上限。','No room for more layers.'));
function sideOf(s,area,frame){
 const scores=[0,0],fixed=new Set(s.background.view.stage.map(a=>a.id));
 for(const b of frame.boxes){
  if(!Number.isFinite(b.x+b.y+b.w+b.h)||b.w>area.width*.9||b.h<6)continue;
  const up=Math.max(0,b.y-b.h*.5),bottom=Math.min(675,b.y+b.h*.5);
  for(let i=0;i<2;i++){
   const x0=area.x+area.width*(i ? .63 : 0),end=x0+area.width*.37;
   scores[i]+=Math.max(0,Math.min(end,b.x+b.w/2)-Math.max(x0,b.x-b.w/2))*Math.max(0,bottom-up)*(fixed.has(b.uid)?1:1.25);
  }
 }
 return scores[0]<=scores[1]?-1:1;
}
P.foregroundDraft=(s,area,groups,currentFrame)=>{
 const cast=new Map(),session=new Map();
 const index=C.layers.index(s),staged=new Set(s.background.view.stage.map(p=>p.id));
 const created=[];
 for(const a of [...s.actors,...s.labels]){
  if(!staged.has(key(a))||a.uid&&!Object.hasOwn(C.mobs,a.id)||!a.visible||a.viewHand||a.canvasLocked||index.locked.has(key(a))||
   index.hidden.has(key(a))||!C.sceneVisible(s.background.view,key(a)))continue;
  cast.set(key(a),a);
 }
 const choices=[...cast].map(([id,a])=>[id,name(a),!!a.uid]);
 for(const id of ['alex','steve'])choices.push(['@'+id,id==='alex'?'Alex':'Steve',false]);
 const remove=()=>{
  for(const g of created){
   const list=pool(s,g.items[0]),at=list.indexOf(g.items[0]),i=groups.indexOf(g);
   if(at>=0)list.splice(at,1);
   if(i>=0)groups.splice(i,1);
  }
  created.length=0;
 };
 function put(a){
  const g={id:key(a),name:a.layerName,items:[a]};
  pool(s,a).push(a);created.push(g);groups.push(g);return g.id;
 }
 function add(id,pose,side){
  const a=cast.has(id)?structuredClone(cast.get(id)):
   ['@alex','@steve'].includes(id)?C.blankActor('study',id==='@alex'?'Alex':'Steve',id.slice(1)):null;
  if(!a)throw Error(t('选择一个出镜的角色。','Choose an on-camera actor.'));
  if(pool(s,a).length>=cap(a)||created.length>=8)throw overflow();
  const original=String(name(a)).trim();
  const label=(t('前景 · ','Front · ')+original).slice(0,38);
  for(const k of ['mask','lane','bind','jointParts','exposureSet','mobRider','depthBlur','tag','gazeTarget','canvasLocked','layerName','zOrder','directMark','layerGroup'])delete a[k];
  a.layerName=label;
  const edge=side==='left'?-1:side==='right'?1:sideOf(s,area,currentFrame());
  const full=pose==='full',wide=Math.min(1,area.width/1000),close=pose==='close';
  const cx=area.x+area.width*(.5+.298*edge);
  if(a.uid){
   Object.assign(a,{uid:'label-'+C.uid(),mobGround:false,mobCast:false,mobYaw:pose==='still'?a.mobYaw:C.turn(edge*23),
    mobPitch:pose==='still'?a.mobPitch:2,opacity:100,angle:0,x:cx,y:full?410:close?431:466,
    width:Math.round(Math.min(area.width*.58,full?450:close?705:538))});
  }else{
   Object.assign(a,{id:'actor-'+C.uid(),x:cx,y:670,shadow:0,rotation:0,facing:'fixed',keepView:true,
    size:Math.round(full?Math.min(595,area.width*1.1):Math.min(1780,(close?1680:1090)*Math.max(.65,wide))),
    perspective:pose==='still'?a.perspective:26,lensShift:0,rim:Math.max(a.rim||0,28)});
   if(pose!=='still'){
    a.mirror=false;
    C.changePose(a,pose==='surprise'||pose==='point'?pose:'calm',true);
    a.yaw=C.turn(pose==='point'?-48:-19);a.roll=pose==='surprise'?-7:0;a.pitch=3;
    // Point into the composition while keeping both eyes on the audience.
    if(pose==='point')a.angles.head=[2,25,2];
    if(edge<0)C.mirrorActor(a);
   }
   // Put the actual head and not the nominal foot pivot in the safe area.
   const marks=C.planMarks(a),tip=marks.head||marks.face,face=marks.face||tip;
   if(!full&&tip&&face){
    a.x+=cx-face[0];a.y+=Math.max(30,close?54:83)-tip[1];
    if(pose==='still'&&Math.abs(marks.feet[1]-tip[1])<a.size*.35)a.y+=161;
   }
   a.x=C.clamp(a.x,-4032,4032);a.y=C.clamp(a.y,-4032,4032);
  }
  // Snapshots store only IDs and positions. Avoid retaining deleted
  // portraits forever when a user auditions many alternatives.
  if(session.size>=64)throw Error(t('请先应用或取消，再继续添加。','Apply or cancel before adding more portraits.'));
  session.set(key(a),a);
  return put({...a});
 }
 function restore(list){
  remove();
  for(const at of list)if(session.has(at.id))put({...session.get(at.id),x:at.x,y:at.y});
 }
 return {choices,add,restore,created,exported:()=>created.map(g=>g.items[0])};
};
// Keep indices of staged actors stable across inserts, undo, additional
// casting and redo. Validate capacity before touching either array.
P.portraitHistory=(s,available,added)=>{
 const ids=new Set(added.map(key));
 const save=()=>[...s.actors,...s.labels].filter(a=>ids.has(key(a)));
 function restore(rows){
  let a=s.actors.length,l=s.labels.length;
  for(const v of save())if(v.uid)l--;else a--;
  for(const v of rows)if(v.uid)l++;else a++;
  if(l>120||a>32)throw overflow();
  for(const list of [s.actors,s.labels])for(let i=list.length-1;i>=0;i--)if(ids.has(key(list[i])))list.splice(i,1);
  for(const v of rows)pool(s,v).push(v);
  if(ids.size)for(const r of available.values())r.slot=s[r.bucket].findIndex(a=>key(a)===r.p.id);
 }
 return {save,restore};
};
})();
