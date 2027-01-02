// One desktop direction session owns a private set of pose overrides.
// It commits to ordinary 3D stands and layers in a SINGLE editor transaction.
// Head/body separation adapted from McHorse BBS Mod MobFormRenderer (MIT).
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,E=C.performEngine,{clamp,turn,delta}=E;
const msg=(a,b)=>C.i18n?.english?b:a;
const DIM=d=>C.sceneDimension(d.data);
const key=C.subjectId;
const canPerform=a=>!!a&&(!a.uid||Object.hasOwn(C.mobs,a.id));
const flyer=a=>!!a.uid&&(C.mobGroup[a.id]==='air'||C.mobGroup[a.id]==='water'||
 a.id==='mob-ender-dragon'||a.id==='mob-wither');
const require=(ok,z,h)=>{if(!ok)throw Error(msg(z,h))};
function eligible(d,a,p){
 return p&&canPerform(a)&&a.visible&&p.dim===DIM(d)&&!C.sceneLocked(d,p.id)&&
  C.sceneVisible({objects:d.objects,working:true,solo:d.solo?.size?[...d.solo]:undefined},p.id);
}
function standAnchor(p,field,s){
 const [x,y,z]=s.pos,{heading}=s;
 p.heading=turn(heading);p.at=[x,y,z];p.raise=0;p.tilt=0;
 for(const k of ['poseAxes','legacyLift','pin','offset','on','grid','daylight','brightness'])delete p[k];
 const r=clamp(p.height*.16,.085,1.6);
 const ground=field.floor(x,z,r,y-.012,y+.01);
 // Preserve the exact feet position above a ledge when freezing a jump.
 // Only a direct contact with a separate movable block is parented.
 if(ground&&Math.abs(ground.level-y)<.001&&ground.base){
  const b=ground.base;p.on=b.id;p.offset=[x-b.x,z-b.z];
 }else if(!ground){
  const floor=field.floor(x,z,r,y-47.95,y+.002);
  if(floor&&floor.level<y){p.at[1]=floor.level;p.raise=y-floor.level}
 }
}
// Hand preference changes the controller, never mirrors the character or swaps the equipment.
const rightFirst=Object.freeze(['right','left']),leftFirst=Object.freeze(['left','right']);
let order=rightFirst;
function heldAction(a){
 for(const side of order){
  const key=a[side]||'none',id=key.split('/').pop();
  if(key==='none')continue;
  const use=({shield:'guard',bow:'bow',crossbow:'charge',crossbow_standby:'charge',trident:'trident',
   spyglass:'scope',goat_horn:'horn',brush:'brush'})[id];
  if(id==='totem_of_undying'&&a.hands?.[side]?.coverFx==='totem')return {name:'guard',side};
  if(use&&typeof use==='string')return {name:use,side};
  if(/(?:potion|honey_bottle|milk_bucket)$/.test(id))return {name:'drink',side};
  if(/(?:apple|beef|bread|carrot|melon_slice|potato|cookie|berries|chicken|porkchop|fish|salmon|mutton|cod|rabbit|stew|pie|chorus_fruit)$/.test(id))return {name:'eat',side};
  if(key==='cube'||key.startsWith('block/'))return {name:'place',side};
 }
 return {name:'guard',side:a[order[1]]&&a[order[1]]!=='none'?order[1]:order[0]};
}
function playerPose(a,s){
 const M=C.motion;
 // The editor stores walk amplitude as a fraction of a normal walk.
 // The movement controller already measures the full limb amplitude.
 const step=s.stride>.005?s.run||s.stride>M.walkScale?'run':'walk':'idle';
 const hand=s.swingSide||order[0];
 const hit=s.stroke||(a[hand]==='item/mace'?'mace':a[hand]==='none'?'punch':/_(pickaxe|shovel|hoe)$/.test(a[hand])?'mine':'strike');
 const use=s.action?heldAction(a):null;
 const action=s.override||(s.attack>=0?hit:use?.name||step);
 const v=M.defaults(action);
 v.side=use&&!s.override&&s.attack<0?use.side:action==='guard'?(order.find(k=>a[k]==='item/shield')||order[1]):hand;
 v.posture=s.crouch?'crouch':'stand';v.motion=step;
 const elapsed=s.useTicks||1;
 v.frame=s.override?Math.round(M.frames(action)*s.strength/100):s.attack>=0?Math.max(1,s.attack*4+(s.part==null?2:Math.min(3,Math.round(s.part*4)))):
  !use?0:action==='place'?Math.max(1,(elapsed%6)*4):['eat','drink','brush'].includes(action)?
  ((elapsed-1)%M.ticks(action)+1)*4:Math.min(elapsed*4,M.frames(action));
 if(use&&(action==='eat'||action==='drink'))v.raise=true;
 v.stride=clamp(100*s.stride/(step==='walk'?M.walkScale:1),0,100);
 v.phase=turn(s.phase-90-v.frame*90/(step==='run'?10:16));
 v.lookX=clamp(s.pitch,-85,85);v.lookY=s.gaze;v.crumbs=false;
 a.rotation=0;a.roll=0;a.dying=false;
 if(a.hands)a.hands={...a.hands};
 // Walk with the actor's actual equipment. Only deliberate preset selection
 // fills a missing prop (e.g. a bow), using the editor's native grip solver.
 M.applyPreset(a,v,!!s.override&&s.autoEquip);
 if(s.reach&&!s.override&&!s.action&&s.attack<0){
  a.angles.ra[0]-=s.reach;a.angles.la[0]-=s.reach;
  a.angles.ra[2]+=s.inward;a.angles.la[2]-=s.inward;
 }
}
function mobPose(a,s){
 const choices=C.mobMoves(a.id),first=(...moves)=>moves.find(k=>k&&Object.hasOwn(choices,k))||Object.keys(choices)[0];
 const walk=first(s.run&&'dash','stride','bounce','bank','dash','idle');
 a.mobPose=s.override||(s.attack>=0?first('roar','charge','raise','leap','dive','rear','bounce','dash',walk):
  s.crouch?first('stalk','sit','graze','hide','kneel',walk):
  s.stride>.005?walk:s.flying?first('stride','idle'):s.action?first('look','alert','idle'):first('idle'));
 a.phase=clamp(Math.round(s.override?s.strength:s.attack>=0?s.attack/6*100:s.phase/3.6),0,100);
 a.angle=0;a.mobRoll=0;a.bodyPitch=0;a.gazeTarget='';
 a.headNod=clamp(Math.round(s.pitch),-65,65);a.headTurn=clamp(Math.round(s.gaze),-85,85);
}
function eyeHeight(a,s){
 if(!a.uid)return s.height*(s.crouch?1.27:1.62)/1.84;
 const species=a.id.slice(4);
 // The stand measures the whole animal, not just its trunk. Keep short
 // quadrupeds below a full block and tall bipeds near their eyes.
 const ratio=/^(?:pig|cow|sheep|goat|wolf|cat|fox|rabbit|chicken|mooshroom|panda|hoglin|polar-bear)$/.test(species)?.44:
  /(?:spider|silverfish|endermite|turtle|frog|axolotl)/.test(species)?.24:
  /(?:zombie|villager|player|enderman|creeper|skeleton|piglin|iron-golem|witch|warden)/.test(species)?.83:.61;
 return s.height*ratio*(s.crouch?.8:1);
}
function view(d,s,field,camera,output,actor={},pos=s.pos){
 if(camera.mode==='fixed')return output.opt;
 const [x,y,z]=pos,front=camera.mode==='front',live=camera.live;
 const here=live?(camera.eyeLevel??eyeHeight(actor,s)):s.height*(s.crouch?.46:.55);
 const target=[x,y+here,z];
 const at=target.map((n,i)=>n-d.data.origin[i]);
 const heading=E.aim(s,field.sign);
 const f=live?360/Math.tan(((camera.fov||70)*(1+(camera.boost??0)))*Math.PI/360):805;
 if(camera.mode==='first'){
  return {at,distance:0,angle:heading,elevation:s.pitch,shiftY:360,side:0,f,bank:0,eye:true,fly:false};
 }
 const angle=turn((live?heading:s.heading+camera.azimuth)+(front?180:0));
 const elevation=live?s.pitch*(front?-1:1):camera.pitch;
 const distance=field.safeDistance(target,angle,elevation,live?Math.max(4,2.1*s.height):camera.distance);
 return {at,distance,angle,elevation,shiftY:360,side:0,f,bank:0,eye:false,fly:false};
}
// A working camera may interpolate the pilot between fixed physics ticks.
// Never write interpolated coordinates to a project or the output camera.
function viewportCast(d){
 const {eyeActor,interpolated,passenger}=d.performing;
 if(eyeActor)return d.stands.filter(p=>p.id!==eyeActor&&p.id!==passenger);
 if(!interpolated)return d.stands;
 const {id,delta}=interpolated;
 return d.stands.map(p=>p.id===id||p.id===passenger?{...p,at:p.at.map((v,i)=>v+delta[i])}:p);
}
// Share one immutable terrain image across every revision of the monitor.
// Actor rasterization can run off the UI thread. Capture the cast lists
// before awaiting the worker so a subsequent pose cannot invalidate its job.
function screen(scene,pic,cam,light,matched,viewport,channel){
 let stopped=false,lanes=null;
 const snapshot={...scene,liveCanvas:null};
 // Reuse the same fixed camera and terrain. Moving pictures sample the
 // matching depth at texel centres. A freeze always uses the original.
 const levels=new Map();
 function small(w){
  if(pic.width<=w||!pic.depth)return pic;
  if(levels.has(w))return levels.get(w);
  const h=Math.round(pic.height*w/pic.width),tile=C.canvas(w,h),g=tile.getContext('2d');
  g.imageSmoothingEnabled=false;g.drawImage(pic,0,0,w,h);
  const depth=tile.depth=new Float32Array(w*h);
  for(let j=0,k=0;j<h;j++){
   const row=Math.floor((j+.5)*pic.height/h)*pic.width;
   for(let i=0;i<w;i++)depth[k++]=pic.depth[row+Math.floor((i+.5)*pic.width/w)];
  }
  levels.set(w,tile);return tile;
 }
 let cost=0;
 const compose=async(fx,live,cover=false)=>{
  if(stopped)return null;
  snapshot.lensFX=fx;
  snapshot.stands=scene.stands.slice();
  snapshot.draft={...scene.draft,actors:scene.draft.actors.slice(),labels:scene.draft.labels.slice()};
  // Only the operator's monitor shares actor workers. Auxiliary proofs
  // and contact sheets still own independent, cancellable queues.
  const start=performance.now();
  const budget=viewport?.preview.active?288:224;
  const image=live?small(cost>22?176:cost>13?208:budget):pic;
  if(live)channel?.sample?.(snapshot);
  snapshot.coverProof=cover?C.perform.proofState({...viewport,stands:snapshot.stands,draft:snapshot.draft},snapshot,image,cam,light,matched,fx,live):null;
  const actors=channel?channel.cast(snapshot):(lanes??=C.stageCast(snapshot));
  const primed=await actors.prime(image.width,cam,light,matched,live);
  if(stopped)return null;
  const result=C.renderStands(snapshot,image,cam,light,matched,live,primed);
  if(live)cost=cost*.65+(performance.now()-start)*.35;
  return result;
 };
 compose.proof=fx=>C.perform.proofFrame(viewport,scene,pic,cam,light,matched,fx);
 compose.stop=()=>{stopped=true;lanes?.close();levels.clear()};
 return compose;
}
const presets={
 stand:{},watch:{crouch:true,pitch:31,gaze:0,reach:43,inward:14},reach:{crouch:true,pitch:26,gaze:4,override:'place',strength:33},
 lunge:{run:true,stride:.88,phase:83,attack:1,pitch:12},
 brace:{crouch:true,action:1,gaze:12,pitch:-7},hurry:{run:true,stride:.92,phase:110,pitch:-6}
};
function physical(a,p,field){
 const s=E.spawn(p,field,{flying:flyer(a)});
 const frame=a.motionFrame;
 s.pitch=clamp((a.uid?a.headNod:frame?.lookX)||0,-85,85);
 s.gaze=clamp((a.uid?a.headTurn:frame?.lookY)||0,-85,85);
 s.crouch=frame?.posture==='crouch';s.strength=a.uid?a.phase??50:50;
 s.autoEquip=false;s.override='';s.swingSide=order[0];
 if(frame&&C.motion.valid(frame)){
  const state=C.motion.state(frame);
  s.phase=turn(state.phase*180/Math.PI+90);s.run=state.step==='run';
  s.stride=state.stride;
  if(!C.motion.travel(frame.action)){
   s.swingSide=frame.side||order[0];s.override=frame.action;s.strength=100*frame.frame/C.motion.frames(frame.action);
  }
 }else if(a.uid&&a.mobPose&&Object.hasOwn(C.mobMoves(a.id),a.mobPose))s.override=a.mobPose;
 return s;
}
const cameraDistance=p=>clamp(p.height*2.4,2.6,15);
function begin(d){
 require(!d.performing&&!d.loading,'请先结束当前操作。','Finish the current operation first.');
 order=C.perform.keys?.saved().mainHand==='left'?leftFirst:rightFirst;
 const id=d.staging.id(),subjects=new Map(C.stageSubjects(d.draft).map(a=>[key(a),a]));
 A.cancelPlayer?.();d.nav.release();d.history.flush();d.stopPerformMotion();
 const rig=d.cameras.save(),shot=d.cameras.output();
 const cameraName=rig?.items.find(k=>k.id===shot.outputID)?.name||msg('主视角','Main view');
 const output={opt:structuredClone(shot.opt),focus:shot.focus,lensFX:shot.lensFX,extend:shot.extend,outputID:shot.outputID,name:cameraName};
 output.locked=!!rig?.items.find(k=>k.id===shot.outputID)?.locked;
 const original={actors:d.draft.actors,labels:d.draft.labels,stands:d.stands,newIDs:d.newIDs,opt:d.opt,selected:d.selected,history:d.history,
  lensFX:d.lensFX,focus:d.focus,extend:d.extend,plan:d.buildPlan,objects:d.objects};
 const draft={actors:original.actors.slice(),labels:original.labels.slice(),stands:d.stands.slice(),newIDs:d.newIDs.slice()};
 let field=E.terrain(d.data,d.stands,d.extend!==false);
 const available=new Map();
 function register(a,p,index,added=false){
  const bucket=a.uid?'labels':'actors',slot=draft[bucket].indexOf(a);
  const name=C.sceneTitle(d,a);
  const role={name,p,source:a,slot,index,bucket,added,state:physical(a,p,field),edited:false,posed:false};
  available.set(p.id,role);return role;
 }
 for(const [index,p] of d.stands.entries()){
  const a=subjects.get(p.id);
  if(eligible(d,a,p))register(a,p,index);
 }
 require(available.has(id),'请选择一个已放置、可见且未锁定的角色。','Select a placed, visible, unlocked character.');
 const camera={mode:'first',pilot:'first',live:true,pitch:12,distance:cameraDistance(available.get(id).p),azimuth:0,fov:70};
 let selected=id,locked=false,closed=false,dirty=0,reader=null,outputReady=null,monitor=null;
 // Swap the scene inputs per frame without restarting the actor lanes.
 const inputs={};
 let sharedCast=null,subframe=null,pulse=0;
 const channel={
  // Sample only when the monitor accepts a frame. Interpolate movement
  // between 20 Hz ticks without advancing physics or moving a saved shot.
  sample(scene){
   if(!subframe||locked||subframe.id!==selected)return;
   const {pos,alpha}=subframe,r=current(),s=r.state;
   const delta=pos.map((v,i)=>v-s.pos[i]);
   scene.stands=scene.stands.map(p=>p.id===selected||p.id===ride.passenger?
    {...p,at:p.at.map((v,i)=>v+delta[i])}:p);
   if(!r.posed||s.override||(!s.stride&&s.attack<0))return;
   const actor={...(r.equipped||r.source)},sample=E.sample(s,alpha);
   if(actor.uid)mobPose(actor,sample);else playerPose(actor,sample);
   const layer=scene.draft[r.bucket][r.slot];
   scene.draft[r.bucket][r.slot]={...world.hits.decorate(C.perform.sculptLayer(actor,r.sculpt)),exposureSet:layer.exposureSet};
  },
  cast(scene){
  Object.assign(inputs,scene);
  return sharedCast??=C.stageCast(inputs);
 }};
 const current=()=>available.get(selected);
 const state=()=>current().state;
 const refreshTerrain=()=>{field=E.terrain(d.data,draft.stands,original.extend!==false)};
 const world=C.perform.interactions({d,draft,current,available,original,terrain:()=>field,changed:()=>dirty++,refreshTerrain});
 const moments=C.perform.makeMoments({current,world,terrain:()=>field,locked:()=>locked,stamp,draw,alive:()=>!closed});
 let ride;
 const blocking=C.perform.makeBlocking({ride:()=>ride,d,draft,current,available,terrain:()=>field,output,world,stamp,moments,reframe,
  canEdit:()=>locked&&!closed,markChanged:()=>dirty++,draw});
 ride=C.perform.makeRide({d,draft,current,available,terrain:()=>field,blocking,stamp,draw,markChanged:()=>dirty++,canEdit:()=>locked&&!closed});
 const mixer=C.perform.makeMixer({draft,current,blocking,stamp,draw,canEdit:()=>locked&&!closed});
 const cues=C.perform.makeCues({d,draft,current,available,terrain:()=>field,output,world,blocking,stamp,draw,moments,
  markChanged:()=>dirty++,canEdit:()=>locked&&!closed});
 const volley=C.perform.makeVolley({d,draft,current,available,terrain:()=>field,output,world,blocking,cues,
  canEdit:()=>locked&&!closed,markChanged:()=>dirty++,draw});
 const effects=C.perform.makeEffects({d,draft,current,world,volley,blocking,stamp,draw,moments,
  canEdit:()=>locked&&!closed,terrain:()=>field,markChanged:()=>dirty++});
 const joints=C.perform.makeJoints({d,draft,current,available,output,blocking,stamp,draw});
 const exposures=C.perform.makeExposures({d,draft,current,moments,blocking,previous,canEdit:()=>locked&&!closed,dirty:()=>dirty++,draw});
 const brushes=C.perform.makeMarks({d,draft,current,output,blocking,moments,previous,canEdit:()=>locked&&!closed,dirty:()=>dirty++,draw});
 function previous(s){
  const r=current(),actor={...(r.equipped||r.source)},at={...r.p,heading:s.heading};
  if(s.moved)standAnchor(at,field,s);
  at.tilt=0;delete at.poseAxes;delete at.legacyLift;
  if(actor.uid)mobPose(actor,s);else playerPose(actor,s);
  return {actor:C.perform.sculptLayer(actor,r.sculpt),at};
 }
 const proof=C.perform.makeProof({d,available,output,blocking,canEdit:()=>locked&&!closed,dirty:()=>dirty++,draw});
 const shots=C.perform.makeShots({d,draft,current,output,blocking,available,terrain:()=>field,canEdit:()=>locked&&!closed});
 const grading=C.perform.makeLook({d,current,available,output,blocking,refresh:recompose,canEdit:()=>locked&&!closed});
 function stamp(animate=true,item=current()){
  const {state:s,p,source,index,slot,bucket}=item;
  const exposure=draft[bucket][slot].exposureSet;
  const at={...p,heading:s.heading};
  if(s.moved)standAnchor(at,field,s);
  if(animate||item.posed){
   at.tilt=0;delete at.poseAxes;delete at.legacyLift;
   const a={...(item.equipped||source)};
   if(a.uid)mobPose(a,s);else playerPose(a,s);
   draft[bucket][slot]=world.hits.decorate(C.perform.sculptLayer(a,item.sculpt));
   item.posed=true;
  }else{
   draft[bucket][slot]=world.hits.decorate(C.perform.sculptLayer(item.equipped||source,item.sculpt));
  }
  if(exposure!==draft[bucket][slot].exposureSet){
   const put={...draft[bucket][slot]};if(exposure)put.exposureSet=exposure;else delete put.exposureSet;
   draft[bucket][slot]=put;
  }
  draft.stands[index]=at;item.edited=true;dirty++;ride.after(item);
 }
 function draw(pos,alpha=1){
  if(closed)return;
  if(subframe||camera.live&&pos)pulse++;
  subframe=camera.live&&pos?{pos,alpha,id:selected}:null;
  const fixed=camera.mode==='fixed';
  // The active actor is omitted only in the operator's first-person pass.
  // The miniature and final render share the unfiltered cast.
  const eye=camera.mode==='first'?selected:null;
  const passenger=ride.passenger;
  const rider=passenger&&ride.active.rider;
  const lens=eye&&rider?{...camera,eyeLevel:rider.state.pos[1]-state().pos[1]+eyeHeight(rider.source,rider.state)}:camera;
  const opt=view(d,state(),field,lens,output,current().source,pos);
  d.performing.passenger=passenger;
  const prev=d.opt;
  // An arm swing or slot change does not move the operator's eye.
  if(eye&&eye===d.performing.eyeActor&&world.mode==='off'&&!world.active&&prev.angle===opt.angle&&prev.elevation===opt.elevation&&prev.f===opt.f&&
     prev.at.every((v,i)=>v===opt.at[i]))return;
  d.performing.eyeActor=eye;
  d.performing.interpolated=null;
  if(!eye&&camera.live&&pos){
   const r=current(),s=state(),delta=pos.map((v,i)=>v-s.pos[i]);
   const item={id:selected,delta};
   if(r.posed&&!s.override&&(s.stride||s.attack>=0)){
    // Use a transient sample in the working camera only. Never persist
    // a fractional clock or hand a stale draft to the shot camera.
    const actor={...(r.equipped||r.source)},sample=E.sample(s,alpha);
    if(actor.uid){mobPose(actor,sample);Object.assign(actor,world.hits.decorate(actor))}else playerPose(actor,sample);
    item.actor=C.perform.sculptLayer(actor,r.sculpt);
   }
   d.performing.interpolated=item;
  }
  d.opt=opt;
  d.selected=-1;
  d.focus=fixed?output.focus:C.newFocus();d.lensFX=fixed?output.lensFX:undefined;
  d.extend=fixed?output.extend:original.extend;
  d.performMotion();
 }
 function select(k){
  if(!available.has(k)||k===selected)return;
  world.pin();
  selected=k;moments.begin();blocking.flush();
  // Keep each actor at its chosen frame when another one takes over.
  // Re-selecting an actor must not resume any saved velocity or mouse press.
  Object.assign(state(),{vx:0,vy:0,vz:0,momentum:false,driving:false,jump:false});
  camera.distance=cameraDistance(current().p);camera.azimuth=0;
  draw();
 }
 function reset(){
  const r=current();ride.clear(r);
  draft[r.bucket][r.slot]=world.hits.decorate(r.source);draft.stands[r.index]=r.p;
  moments.clear();world.clear();r.state=physical(r.source,r.p,field);r.edited=r.posed=false;
  delete r.equipped;delete r.belt;delete r.sculpt;blocking.flush();
  dirty++;draw();
 }
 function look(yaw,pitch){
  if(closed||locked||(!yaw&&!pitch))return;
  const s=state();
  E.look(s,field.sign,yaw,pitch);
  stamp(!!pitch);
 }
 function tick(input={}){
  if(closed||locked)return false;
  input=world.update(input);
  if(input.attack&&!input.hand)input.hand=order[0];
  const s=state(),moving=input.forward||input.back||input.left||input.right||input.jump||s.flying&&input.crouch;
  const aiming=input.turn||input.pitch||input.turnRight||input.turnLeft||input.lookUp||input.lookDown;
  // Preserve an authored stance, including airborne poses, until an actual
  // movement or hand action starts. Release transient sneaking and blocking.
  if(!moving&&!input.guard&&!input.attack&&!input.crouch&&!s.momentum&&!s.driving){
   if(aiming)look((input.turn||0)+8*(+!!input.turnRight- +!!input.turnLeft),(input.pitch||0)+4*(+!!input.lookDown- +!!input.lookUp));
   moments.advance();return false;
  }
  if(moving||input.attack||input.guard){s.override='';s.reach=0;delete current().sculpt}
  const start=s.pos.slice(),wasCrouching=s.crouch;
  E.tick(field,s,input);
  s.moved=s.moved||s.pos.some((n,i)=>n!==start[i]);
  s.momentum=!!(s.moved&&!s.grounded&&!s.flying);
  s.driving=!!(s.attack>=0||s.stride||s.vx||s.vz||s.vy||s.action||input.crouch||wasCrouching!==s.crouch);
  stamp();moments.advance();
  return s.lost;
 }
 // Capture the last fractional working frame on Q or Enter. 20 Hz physics
 // keeps running at discrete positions. A still can retain the visible
 // interval between ticks, even at the apex of a jump.
 function holdFrame(previous,fraction){
  const r=current(),s=state();
  if(closed||locked||!r.posed||!previous||s.lost||r.state.override)return;
  const part=E.clamp(fraction,0,1),sample=E.sample(s,part);
  const pos=previous.map((v,i)=>v+(s.pos[i]-v)*part);
  if(s.moved&&!field.solid(...pos,s.r,s.height*(s.crouch?5/6:1))){
   s.pos=pos;
   if(s.grounded&&!field.floor(pos[0],pos[2],s.r,pos[1]-.012,pos[1]+.01))s.grounded=false;
  }
  s.phase=sample.phase;s.part=part;
  stamp();
 }
 function freeze(value=true){
  if(closed||locked===!!value)return;
  locked=!!value;camera.live=!locked;delete camera.eyeLevel;delete camera.boost;
  const s=state();
  s.jump=false;s.jumpDelay=0;
  if(locked){
   world.release();moments.seal();
   camera.pilot=camera.mode;camera.mode=camera.mode==='first'?'front':camera.mode;
   camera.pitch=12;camera.azimuth=0;
  }else{
   moments.continuing();volley.seal();effects.seal();cues.leave();blocking.flush();camera.mode=camera.pilot;
   delete s.part;
   // Keep the pose under review until a new control changes it.
   if(s.driving)s.driving=s.action>0||s.attack>=0||!!s.vx||!!s.vz||!!s.vy;
  }
  draw();
 }
 function setMainHand(side){
  if(closed||side===order[0]||!rightFirst.includes(side))return;
  order=side==='left'?leftFirst:rightFirst;
  world.clear();
  for(const r of available.values()){
   if(r.source.uid||!r.belt)continue;
   const a=r.equipped||r.source,b=r.belt;
   // Retain the user's other shortcuts. Only bind the newly active physical hand.
   const same=b.items.indexOf(a[side]);
   if(same>=0)b.index=same;
   b.items[b.index]=a[side];b.grips[b.index]={...a.hands[side]};
   if(b.blocks)delete b.blocks[b.index];
  }
 }
 function equip(slot,value){
  const r=current();
  if(r.source.uid)return;
  const [primary,secondary]=order,a=r.equipped||r.source;
  const belt=r.belt??=C.perform.makeBelt(a);
  const next={...a,hands:structuredClone(a.hands)};
  if(slot==='offhand'){
   if(!value||value===a[secondary])return;
   moments.clear();C.equipHand(next,secondary,value);
   // The offhand is not a tenth hotbar slot. Keep the main item, active
   // slot and a frozen main-hand pose intact.
   r.equipped=next;
   if(r.state.action&&heldAction(a).side===secondary){
    r.state.action=0;r.state.useTicks=0;
   }
   if(r.state.override&&r.state.autoEquip)r.state.autoEquip=false;
   stamp(true);draw();return;
  }
  if(slot==='swap'){
   C.swapHands(next);
   belt.items[belt.index]=next[primary];
   belt.grips[belt.index]={...next.hands[primary]};
  }else{
   if(!Number.isInteger(slot)||slot<0||slot>=belt.items.length)return;
   if(value!==undefined&&value!==belt.items[slot]){
    belt.items[slot]=value;belt.grips[slot]=null;
   }
   belt.index=slot;
   if(belt.grips[slot]){
    next[primary]=belt.items[slot];next.hands[primary]={...belt.grips[slot]};
   }else{
    C.equipHand(next,primary,belt.items[slot]);
    belt.grips[slot]={...next.hands[primary]};
   }
  }
  moments.clear();r.equipped=next;
  r.state.stroke='';r.state.swingSide=primary;r.state.attack=-1;r.state.action=0;r.state.override='';r.state.autoEquip=false;
  r.state.reach=0;
  stamp(true);draw();
 }
 function adjust(k,v){
  const s=state(),mob=current().source.uid;
  if(k==='flight'){
   s.flying=!!v;s.crouch=false;s.vy=0;s.jumpDelay=0;
   s.grounded=!s.flying&&!!field.floor(s.pos[0],s.pos[2],s.r,s.pos[1]-.014,s.pos[1]+.001);
   s.momentum=!s.flying&&!s.grounded;
   if(!locked){s.driving=true;stamp();draw()}
   return;
  }
  if(k==='pose'||k==='action')delete current().sculpt;
  if(k==='heading')s.heading=turn(v);
  else if(k==='pitch')s.pitch=clamp(v,-85,85);
  else if(k==='gaze')s.gaze=clamp(v,-85,85);
  else if(k==='stride')s.stride=clamp(v*.01,0,1);
  else if(k==='phase')s.phase=turn(v);
  else if(k==='run')s.run=!!v;
  else if(k==='crouch')s.crouch=!!v;
  else if(k==='autoEquip')s.autoEquip=!!v;
  else if(k==='strength')s.strength=clamp(v,0,100);
  else if(k==='action'){
   const options=mob?C.mobMoves(current().source.id):C.motion.actions;
   if(v&&!Object.hasOwn(options,v))return;
   s.swingSide=order[0];s.override=v;s.attack=-1;s.action=0;s.strength=v&&!mob?C.motion.defaults(v).frame/C.motion.frames(v)*100:50;
  }else if(k==='face'){
   const cam=C.orbitCamera(output.opt);
   const target=C.lookAtCamera(cam,d.data.origin,{at:s.pos});
   const [x,y,z]=cam.pos.map((q,i)=>q+d.data.origin[i]-s.pos[i]);
   const turnTo=delta(s.heading,target);
   const offset=clamp(turnTo,-32,32);
   s.heading=turn(target-offset);s.gaze=field.sign*offset;
   s.pitch=clamp(Math.atan2(s.height*(s.crouch?.68:.88)-y,Math.hypot(x,z))*180/Math.PI,-65,65);
  }else if(k==='pose'){
   if(!Object.hasOwn(presets,v))return;
   Object.assign(s,{swingSide:order[0],crouch:false,run:false,action:0,attack:-1,gaze:0,pitch:0,reach:0,inward:0,stride:0,phase:0,override:'',strength:50},presets[v]);
   if(mob)s.override='';
  }else return;
  freeze();stamp(k!=='heading');draw();
 }
 // Instantiate from the same mob/player factories as the scene shelf.
 // A borrowed appearance never inherits a source object's world transform
 // or its selection, attachment or camera-specific visibility.
 function add(kind){
  require(!d.solo?.size,'请先关闭单独显示，再添加角色。','Exit solo view before adding an actor.');
  const isPlayer=kind==='steve'||kind==='alex';
  require(isPlayer||Object.hasOwn(C.mobs,kind)&&C.mobAvailable(kind),'当前材质包没有此生物。','This mob is unavailable in the current pack.');
  require(draft.stands.length<C.stageCapacity&&(isPlayer?draft.actors.length<32:draft.labels.length<120),
   '场景中的角色已达上限。','Scene capacity reached.');
  const a=isPlayer?C.blankActor('actor-'+C.uid(),kind==='steve'?'Steve':'Alex',kind):C.labelLayer(kind);
  if(isPlayer){a.pose='calm';a.rim=10}else C.defaultMobGround(a);
  const s=state(),height=isPlayer?1.84:C.stageScale(a),r=clamp(height*.16,.085,1.6);
  const [x,y,z]=s.pos,rad=Math.PI/180;
  const dir=C.orbitCamera(output.opt).yaw;
  const head=s.heading,marg=Math.max(.95,(r+s.r)*1.65);
  let at;
  for(const m of [1,1.5,2,3])for(const angle of [90,-90,45,-45,135,-135,180,0]){
   if(at)break;
   const u=x+Math.sin((dir+angle)*rad)*marg*m,w=z+Math.cos((dir+angle)*rad)*marg*m;
   const g=field.floor(u,w,r,y-6,y+1.001);
   if(!g&&!flyer(a))continue;
   const base=g?g.level:y;
   const v=base+(a.uid?C.stageLift(a):0);
   if(!field.solid(u,v,w,r,height)&&![...available.values()].some(({state:b})=>Math.hypot(b.pos[0]-u,b.pos[2]-w)<r+b.r))at=[u,v,w];
  }
  require(at,'附近没有落脚点，先换个位置。','Move to an open spot to add an actor.');
  const p={id:key(a),at,dim:DIM(d),height,heading:head};
  standAnchor(p,field,{pos:at,heading:head});
  draft[isPlayer?'actors':'labels'].push(a);
  draft.newIDs.push(p.id);draft.stands.push(p);
  register(a,p,draft.stands.length-1,true);dirty++;select(p.id);
  return p.id;
 }
 function close(apply,aborted=false){
  if(closed)return;
  proof.interrupt();shots.interrupt();clearTimeout(retrace);moments.clear();blocking.flush();closed=true;monitor?.stop();monitor=null;sharedCast?.close();sharedCast=null;reader?.stop();reader=null;outputReady=null;d.stopPerformMotion();
  d.opt=original.opt;d.selected=original.selected;d.history=original.history;
  d.extend=original.extend;d.focus=original.focus;d.lensFX=original.lensFX;
  delete d.performing;
  d.blocks.finishLive?.();
  if(!apply){
   grading.cancel();brushes.cancel();d.objects=original.objects;world.cancel();
   d.stands=original.stands;d.draft.actors=original.actors;d.draft.labels=original.labels;d.newIDs=original.newIDs;
  }
  if(d!==A.space||aborted)return;
  if(apply){
   const destination=d.cameras.remote()||d;
   const adjusted=!output.locked&&blocking.changed;
   if(grading.refocused)destination.focus=structuredClone(output.focus);
   const before=adjusted&&!output.outputID?structuredClone({opt:d.opt,selected:d.selected}):null;
   if(adjusted){
    destination.opt=structuredClone(output.opt);destination.selected=-1;
    if(destination!==d)destination.origin=d.data.origin.slice();
    d.maxDistance=Math.max(d.maxDistance,Math.ceil(destination.opt.distance));
   }
   shots.finish();d.staging.choose(selected);
   if(before)original.history.commitLens(before);else original.history.flush();
   if(adjusted||grading.changed){d.cameras.grid();d.cameras.changed()}
  }
  d.nav.release();d.render();
 }
 d.objects={...original.objects};
 d.performing={savedMain:rig?.main,output,get live(){return camera.live},worldReady(){
  if(closed)return;
  refreshTerrain();
  if(!state().flying)state().momentum=!field.floor(state().pos[0],state().pos[2],state().r,state().pos[1]-.012,state().pos[1]+.01);
  dirty++;clearTimeout(retrace);
  d.renderer.syncWorld?.(d.data.world);
  d.performMotion();startMonitor(true);
 }};
 d.history={...original.history,schedule(){},flush(){},go(){},commitLens(){},dirty:()=>false};
 d.stands=draft.stands;d.newIDs=draft.newIDs;d.draft.actors=draft.actors;d.draft.labels=draft.labels;
 let generation=0,retrace=0;
 function reframe(opt){
  if(output.locked||!locked||closed)return false;
  output.opt=structuredClone(opt);return recompose();
 }
 function recompose(){
  dirty++;
  // Drop a superseded monitor rendering immediately, then coalesce updates
  // from camera sliders. The large working view continues at display rate.
  generation++;monitor?.stop();monitor=null;outputReady=null;
  clearTimeout(retrace);retrace=setTimeout(()=>{if(!closed)startMonitor()},88);
  draw();return true;
 }
 function startMonitor(edit=false){
  // A block edit only changes the fixed camera's terrain. Keep both the
  // operator and the camera workers warm, including across rapid edits.
  monitor?.stop();monitor=null;
  reader??=d.lensPreview();const owner=++generation;
  const version=d.buildRevision;
  const view={opt:output.opt,travel:0,channel,look:{tune:d.tune,finish:d.finish,weather:d.weather,style:d.style,profile:d.profile,focus:output.focus}};
  const current=()=>!closed&&generation===owner;
  const quick=edit&&!locked;
  if(edit)reader.syncWorld?.(d.data.world);
  const camera=reader;
  const load=(fast)=>camera.frame({...view,monitor:fast},fast?(d.preview.active?288:192):384).then(compose=>{
   if(!current()){compose?.stop?.();return null}
   if(!compose)throw Error(msg('摄像机画面已过期。','Camera view expired.'));
   return compose;
  });
  outputReady=load(quick).then(compose=>{
   if(!compose||!current()){compose?.stop?.();return null}
   let refined=null,tracing=null;
   monitor={stop(){compose.stop();refined?.stop()}};
   const render=async(live,cover=false)=>{
    if(!current())return null;
    // Never show the fast tier in a frozen shot, proof or final export.
    if(!live&&quick&&!refined){
     const result=await (tracing??=load(false));
     if(!current()){result?.stop?.();return null}
     refined=result;
    }
    const picture=await (refined||compose)(output.lensFX,live,cover);
    return picture&&current()?C.platformCrop(picture,d.draft):null;
   };
   render.preview=quick;render.buildRevision=version;
   return render;
  }).catch(e=>{if(current())throw e;return null});
  outputReady.catch(()=>{});
 }
 try{startMonitor();draw()}catch(err){close(false,true);throw err}
 return {available,output,camera,world,moments,blocking,volley,effects,joints,cues,grading,shots,proof,brushes,exposures,ride,mixer,select,freeze,holdFrame,draw,look,tick,equip,setMainHand,reset,adjust,add,close,
  refreshEquipment(){if(!closed){dirty++;draw()}},
  get actor(){const r=current();return draft[r.bucket][r.slot]},
  get pulse(){return pulse},get outputReady(){return outputReady},get revision(){return dirty},get current(){return current()},
  get sign(){return field.sign},get selected(){return selected},get locked(){return locked},get state(){return state()},
  get hidden(){return !C.sceneVisible({objects:d.objects,outputID:output.outputID},selected)}
 };
}
C.perform={get mainHand(){return order[0]},get offHand(){return order[1]},get handOrder(){return order},
 ...C.blockItems,...C.blockDamage,screen,viewportCast,eligible,begin,canPerform,view,eyeHeight,heldAction,standAnchor,playerPose,mobPose};
})();
