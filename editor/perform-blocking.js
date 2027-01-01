// Work in world coordinates for marks and editor-camera coordinates for
// composition. Every operation is transient until the single Apply in Direct.
(()=>{
'use strict';
const C=window.CoverStudio,E=C.performEngine,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z,{turn,delta,clamp}=E;
const plus=(a,b)=>a.map((n,i)=>n+b[i]),minus=(a,b)=>a.map((n,i)=>n-b[i]);
const deg=Math.PI/180,clone=structuredClone;
const mid=(r,h=.5)=>{const s=r.state;return plus(s.pos,[0,s.height*(s.crouch?.82:1)*h,0])};
const eyes=r=>plus(r.state.pos,[0,P.eyeHeight(r.source,r.state),0]);
const assert=(ok,z,e)=>{if(!ok)throw Error(t(z,e))};
const aim=(r,to,sign,headOnly=false)=>{
 const s=r.state,[x,y,z]=minus(to,eyes(r)),len=Math.hypot(x,z);
 if(len>.0001){
  const target=turn(Math.atan2(x,z)/deg),amount=delta(s.heading,target);
  const diff=headOnly?clamp(amount,-85,85):clamp(amount,-29,29);
  if(!headOnly)s.heading=turn(target-diff);
  s.gaze=sign*diff;
 }
 s.pitch=clamp(-Math.atan2(y,len)/deg,r.source.uid?-65:-85,r.source.uid?65:85);
};
// The stand height is a scale, not the height of the mesh. In particular
// a pig occupies only part of its nominal stand, while the wing tips of a
// dragon can be much farther away. Measure on demand, never on a live tick.
P.posedVolume=(draft,r,java)=>P.poseBox(draft[r.bucket][r.slot],draft.stands[r.index],java);
P.poseBox=(a,p,java)=>{
 const rig=C.navigationSubject(a,p);
 const axes=C.stageBasis(p,java),base=plus(p.at,[0,p.raise||0,0]);
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
 const points=C.mobShotPoints({...rig,yaw:0,pitch:0,roll:0}).map(([x,y,z])=>base.map((v,i)=>{
  const n=v+(axes[0][i]*x+axes[1][i]*y+axes[2][i]*z)*p.height/32;
  if(n<lo[i])lo[i]=n;if(n>hi[i])hi[i]=n;
  return n;
 }));
 const center=lo.map((n,i)=>(n+hi[i])*.5);
 return {points,lo,hi,center,height:hi[1]-lo[1]};
};
P.makeBlocking=({ride,d,draft,world,current,available,terrain,output,stamp,moments,reframe,markChanged,draw,canEdit})=>{
 const original=structuredClone(output.opt);
 const camera=()=>({...C.orbitCamera(output.opt),java:!!d.data.place});
 const crop=()=>C.platformBounds(d.draft);
 const cn=()=>assert(canEdit(),'请先定格。','Freeze first.');
 const canShoot=()=>{cn();assert(!output.locked,'输出摄像机已锁定。','The output camera is locked.')};
 const subject=r=>draft[r.bucket][r.slot];
 // Pose alternatives keep references to already immutable source imagery.
 // Copy the nine grips and small control state, never a skin or a world.
 function capture(r){
  return {r,state:clone(r.state),posed:r.posed,edited:r.edited,equipped:r.equipped,belt:clone(r.belt),
   actor:subject(r),stand:draft.stands[r.index],sculpt:r.sculpt};
 }
 function restore(v,poseOnly=false){
  const r=v.r;
  r.sculpt=v.sculpt;
  if(!poseOnly){
   r.state=clone(v.state);r.edited=v.edited;r.posed=v.posed;
   r.equipped=v.equipped;r.belt=clone(v.belt);
   draft.stands[r.index]=v.stand;
   const actor=v.actor;
   const target=world.hits.targets.get(actor.uid);
   draft[r.bucket][r.slot]=target?world.hits.decorate({...actor,mobState:target.state,mobTint:target.tint}):actor;
  }else{
   const s=r.state,source=v.state;
   for(const key of ['phase','stride','strength','part','override','crouch','action','gaze','pitch','reach','inward','run','attack','stroke','swingSide','useTicks'])
    s[key]=source[key];
   s.autoEquip=false;stamp(true,r);
  }
 }
 let back=[],ahead=[],merge='',last=0;
 const marks=new Map();
 const bank=()=>{const r=current();if(!marks.has(r))marks.set(r,[]);return marks.get(r)};
 function flush(){back=[];ahead=[];merge=''}
 const snapshot=(roles=[],lens=false,extra)=>({items:(ride?.()?.expand(roles)||roles).map(capture),connection:ride?.()?.active,camera:lens?clone(output.opt):null,frame:moments.cursor,extra,value:extra?.save()});
 function edit(name,fn,roles=[current()],lens=false,extra){
  cn();
  const ms=performance.now(),same=name&&merge===name&&ms-last<550;
  const before=same?null:snapshot(roles,lens,extra);
  const value=fn();
  if(value===false)return false;
  if(!same){back.push(before);if(back.length>48)back.shift()}
  merge=name;last=ms;ahead=[];
  return true;
 }
 function undo(redo=false){
  cn();
  const from=redo?ahead:back,to=redo?back:ahead;
  const v=from.at(-1);
  if(!v)return false;
  const next=snapshot(v.items.map(i=>i.r),!!v.camera,v.extra);
  // Check capacity and restore the prop before changing the history cursor.
  if(v.extra)v.extra.restore(v.value);
  to.push(next);from.pop();merge='';
  for(const item of v.items)restore(item);
  ride?.()?.restore(v.connection);
  if(v.camera)reframe(v.camera);
  moments.indicate(v.frame);
  markChanged();draw();return true;
 }
 function pin(){
  cn();
  const b=bank();
  assert(b.length<4,'已暂存四个姿势，请先移除一个。','Remove one of the four poses first.');
  const id=[0,1,2,3].find(k=>!b.some(v=>v.id===k));
  const entry={id,pose:capture(current())};
  b.push(entry);b.sort((a,b)=>a.id-b.id);return entry;
 }
 function unpin(id){
  cn();const b=bank(),index=b.findIndex(k=>k.id===id);
  if(index>=0)b.splice(index,1);
 }
 function recall(id,keepPosition=false){
  const v=bank().find(s=>s.id===id)?.pose;
  if(!v)return false;
  return edit('',()=>{
   if(!keepPosition&&v.state.pos.some((k,i)=>k!==v.r.state.pos[i]))moments.check(v.state);
   if(keepPosition)moments.check({...v.r.state,crouch:v.state.crouch});
   restore(v,keepPosition);if(!keepPosition)ride?.()?.clear(v.r);moments.indicate(-1);markChanged();draw();
  });
 }
 function face(action,target,headOnly=false){
  const r=current(),next=available.get(target),sign=terrain().sign;
  const roles=action==='pair'?[r,next]:action==='all'?[...available.values()].filter(a=>a!==r):[r];
  if(['actor','pair'].includes(action))assert(next&&next!==r,'请选择另一个角色。','Choose another character.');
  if(action==='all')assert(roles.length,'先添加另一位角色。','Add another character first.');
  return edit('',()=>{
   for(const a of roles){
    const to=action==='lens'?plus(camera().pos,d.data.origin):eyes(a===r?next:r);
    aim(a,to,sign,headOnly);stamp(true,a);
   }
   draw();
  },roles);
 }
 function place(pos,snap=false,label='drag'){
  return edit(label,()=>{
   const r=current(),s=r.state,field=terrain();
   const next=pos.slice();
   if(snap){
    const floor=field.floor(next[0],next[2],s.r,Math.max(field.voidY,next[1]-48),next[1]+1.01);
    assert(floor,'这个位置下方没有落脚点。','No supporting block below this spot.');
    next[1]=floor.level;
   }
   if(next.every((v,i)=>Math.abs(s.pos[i]-v)<1e-6))return false;
   moments.check({...s,pos:next});
   s.pos=next;s.moved=true;s.vx=s.vy=s.vz=0;s.jump=false;s.jumpDelay=0;
   const foot=field.floor(next[0],next[2],s.r,next[1]-.012,next[1]+.004);
   s.grounded=!!foot&&!s.flying;s.momentum=false;s.driving=false;
   if(foot)s.anchor=next.slice();
   stamp(false,r);draw();
  });
 }
 function nudge(direction,distance,snap=false){
  const yaw=camera().yaw*deg,sign=terrain().sign;
  const ax=(direction==='right'?1:direction==='left'?-1:0)*sign;
  const az=direction==='far'?1:direction==='near'?-1:0;
  const ay=direction==='up'?1:direction==='down'?-1:0;
  const vec=[ax*Math.cos(yaw)+az*Math.sin(yaw),ay,-ax*Math.sin(yaw)+az*Math.cos(yaw)];
  return place(plus(current().state.pos,vec.map(n=>n*distance)),direction==='floor'||snap&&!ay,'shift-'+direction);
 }
 function startDrag(){
  cn();const cam=camera(),r=current();
  const pos=r.state.pos.slice(),center=minus(mid(r),d.data.origin),p=C.projectPoint(cam,center);
  assert(p.forward>.08,'当前角色在镜头后方，请先重新取景。','The actor is behind the lens. Reframe first.');
  merge='';
  return (x,y,alongGround=false)=>{
   const loc=C.unprojectPoint(cam,p.x+x,p.y+y,p.forward),offset=minus(loc,center);
   if(alongGround)offset[1]=0;
   return place(plus(pos,offset),alongGround);
  };
 }
 function locate(r=current()){
  const cam=camera(),limits=crop();
  const project=at=>C.projectPoint(cam,minus(at,d.data.origin));
  const head=project(eyes(r)),foot=project(r.state.pos),body=project(mid(r));
  return {head,foot,body,off:body.forward<.08||body.x<limits.x||body.x>limits.x+limits.width||body.y<0||body.y>720};
 }
 const focal=angle=>360/Math.tan(angle*deg/2);
 const fov=opt=>2*Math.atan(360/opt.f)/deg;
 const framing={
  full:[.53,.79,45,8],chest:[.78,1.48,38,3],close:[.86,2.28,33,-3],
  low:[.55,.94,65,-20],above:[.56,.96,53,42],group:[.52,.82,49,6],pair:[.52,.72,48,7],duet:[.73,1.25,40,0]
 };
 // Keep both sides of a shot/reverse-shot on the same side of the
 // action line. The near shoulder and far face need space at very
 // different depths. Measure both after projecting into the active crop.
 function shoulder(first,second,reverse){
  assert(second&&first!==second,'请选择另一个角色。','Choose a partner first.');
  const [near,far]=reverse?[second,first]:[first,second],field=terrain();
  const java=!!d.data.place,{x,width}=crop();
  const front=P.posedVolume(draft,near,java),back=P.posedVolume(draft,far,java);
  const l=near.source.uid?front.center:eyes(near),r=far.source.uid?back.center:eyes(far);
  const [dx,dy,dz]=minus(r,l),span=Math.hypot(dx,dz);
  assert(span>.25,'两位角色靠得太近。','The characters are too close.');
  const axis=Math.atan2(dx,dz)/deg;
  const size=far.source.uid?Math.max(.55,back.height):far.state.height;
  const portrait=width<740,side=reverse?-1:1;
  const safeThird=.5+(portrait?.14:.17)*side;
  const shiftY=far.source.uid?342:214;
  const reach=Math.hypot(front.hi[0]-front.lo[0],front.hi[2]-front.lo[2]);
  // The near actor may be a much larger silhouette. Fit a projected
  // shoulder, not the actor's pivot. Keep it on its side of the eyeline.
  const step=Math.max(1,Math.floor(front.points.length/450));
  const samples=front.points.filter((_,i)=>i%step===0);
  let opt,cost=Infinity;
  for(const extra of [.62,1.18,1.85]){
   const distance=Math.max(span+extra*Math.max(.85,reach*.76),span*.5+size*1.04);
   const fill=Math.min(far.source.uid?.88:1.28,Math.max(.58,width/985));
   const pitch=clamp(Math.atan2(-dy,distance)/deg+4,-54,54);
   const f=clamp(720*fill*distance/size,130,2800);
   for(let amount=7;amount<=82;amount+=2.5){
    const angle=turn(axis-amount*field.sign*side);
    const cam={...C.orbitCamera({at:r,distance,f,angle,elevation:pitch,shiftY,side:x+width*safeThird-640}),java};
    const pt=C.projectPoint(cam,l);
    if(pt.forward<.35)continue;
    let lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity;
    for(const v of samples){
     const p=C.projectPoint(cam,v);
     if(p.forward<.12){lo=-Infinity;hi=Infinity;break}
     const u=reverse?x+width-p.x:p.x-x;
     if(u<lo)lo=u;if(u>hi)hi=u;if(p.y<top)top=p.y;if(p.y>bottom)bottom=p.y;
    }
    const err=Math.abs(hi-width*.395)+.13*Math.abs(pt.y-260)+
     Math.max(0,lo-.11*width)+Math.max(0,top-390)+Math.max(0,280-bottom)+extra*27;
    if(err>=cost||field.safeDistance(r,angle,pitch,distance)<distance-.03)continue;
    cost=err;
    opt={at:minus(r,d.data.origin),distance,f,angle,elevation:pitch,bank:0,side:cam.shift[0]-640,shiftY,eye:false,fly:false};
   }
  }
  assert(opt&&cost<width*.57,'肩后机位被挡住，请换站位或用双人景。','Shoulder camera obstructed. Move the actors or use Two-shot.');
  return opt;
 }
 // Direct the actual output lens. We never copy data from the first-person
 // preview. The master frame stays 1280 by 720, even for a vertical crop.
 function propose(kind,target,third=0,tuning={}){
  cn();
  if(kind==='original')return clone(original);
  if(kind==='clear'||kind==='echo')return P.clearShot({d,draft,r:current(),terrain,output,series:kind==='echo'});
  const values=framing[kind],r=current(),s=r.state;
  if(kind==='shoulder'||kind==='reverse')return shoulder(r,available.get(target),kind==='reverse');
  assert(values,'景别不可用。','Unknown framing.');
  const [ratio,fill]=values,angle=tuning.fov??values[2],pitch=tuning.pitch??values[3],{width,x}=crop();
  const bank=tuning.bank||0,cs=Math.cos(bank*deg),sn=Math.sin(bank*deg);
  const java=!!d.data.place,main=P.posedVolume(draft,r,java);
  const height=r.source.uid?main.height:s.height*(s.crouch?.82:1);
  const anchor=r.source.uid?plus(main.center,[0,height*(ratio-.5),0]):mid(r,ratio),f=focal(angle);
  const points=main.points.slice();
  let yaw=tuning.yaw??camera().yaw,z=height*f/(720*fill);
  let radius=0;
  if(kind==='pair'||kind==='duet'){
   const other=available.get(target);
   assert(other&&other!==r,'请选择另一个角色。','Choose another character.');
   const partner=P.posedVolume(draft,other,java);
   for(const point of partner.points)points.push(point);
   const second=kind==='duet'&&!other.source.uid?mid(other,.73):partner.center,[dx,dy,dz]=minus(second,anchor);
   const span=Math.hypot(dx,dz),g=Math.max(s.height,other.state.height);
   // Shoot across the line of action, on the side nearest the current eye.
   const cross=turn(Math.atan2(-dz,dx)/deg);
   if(span>.01&&!tuning.absolute)yaw=turn(cross+(Math.abs(delta(yaw,cross))>90?180:0)+(tuning.orbit||0));
   for(let i=0;i<3;i++)anchor[i]=(anchor[i]+second[i])/2;
   z=Math.max((span+g*.76)*f/(width*.83),(Math.abs(dy)+g)*f/(720*fill));
   if(kind==='duet')z=Math.max((span+g*.46)*f/(width*.89),(g*.66+Math.abs(dy))*f/680);
   radius=span*.5;
  }else if(kind==='group'){
   // Build an envelope from output-visible actors, not the terrain, gizmos,
   // or items hidden from this camera. Include wings and held tools.
   const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
   points.length=0;
   const scope={objects:d.objects,outputID:output.outputID};
   for(const role of available.values()){
    if(!C.sceneVisible(scope,role.p.id))continue;
    const box=role===r?main:P.posedVolume(draft,role,java);
    for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],box.lo[i]);hi[i]=Math.max(hi[i],box.hi[i])}
    for(const point of box.points)points.push(point);
   }
   assert(points.length,'没有可见角色。','No visible characters.');
   for(let i=0;i<3;i++)anchor[i]=(lo[i]+hi[i])*.5;
   yaw=tuning.yaw??camera().yaw;
  }
  const field=terrain();
  const fit=!['chest','close','duet'].includes(kind);
  const cameraBase={...C.orbitCamera({at:anchor,angle:yaw,elevation:pitch,distance:0}),java};
  const rays=fit?points.map(pt=>{
   const {forward,horizontal:x,vertical:y}=C.projectPoint(cameraBase,pt);
   return {forward,horizontal:x*cs+y*sn,vertical:y*cs-x*sn};
  }):null;
  const dx=width*((radius||!third) ? .44 : .30),dy=360*fill;
  // For a vertex with depth F at the pivot, moving back by D gives
  // screen offset u*f/(F+D). Solve this bound for every visible extremity.
  if(fit){
   z=.3;
   for(const v of rays)z=Math.max(z,.09-v.forward,Math.max(Math.abs(v.horizontal)/dx,Math.abs(v.vertical)/dy)*f-v.forward);
  }
  const safe=field.safeDistance(anchor,yaw,pitch,Math.min(z,72));
  assert(safe>.28,'有方块遮挡，请先挪动角色或换个角度。','A block obstructs the lens. Move the subject or change the angle.');
  let focalFit=f*safe/z;
  if(fit&&safe<z){
   focalFit=f;
   for(const v of rays){
    const bound=Math.max(Math.abs(v.horizontal)/dx,Math.abs(v.vertical)/dy);
    if(bound>.00001)focalFit=Math.min(focalFit,(v.forward+safe)/bound);
   }
   assert(focalFit>=60,'空间太窄，换一个机位再试。','Not enough room for the whole subject. Try another angle.');
  }
  const opt={at:minus(anchor,d.data.origin),distance:safe,angle:yaw,elevation:pitch,bank,eye:false,fly:false,
   f:clamp(focalFit,60,6500),side:x+width/2-640+(radius?0:third*width/6),shiftY:360};
  if(fit&&(tuning.balance||kind==='group')){
   // A mounted pair has overlapping footprints. Their stand midpoint can
   // be far above the visual center. Fit the actual projected silhouette.
   let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
   for(const v of rays){
    const depth=v.forward+safe;
    assert(depth>.05,'空间太窄，换一个机位再试。','Not enough room for the whole subject. Try another angle.');
    const u=v.horizontal/depth,w=v.vertical/depth;
    if(u<l)l=u;if(u>r)r=u;if(w<b)b=w;if(w>t)t=w;
   }
   const fill=tuning.fill||.87,k=Math.min(width/(r-l),720/(t-b))*fill;
   assert(k>=60,'角色相距太远，请缩小间距。','Move the characters closer together.');
   opt.f=Math.min(k,6500);
   opt.side+=-(r+l)*opt.f*.5;opt.shiftY+=(t+b)*opt.f*.5;
  }
  return opt;
 }
 function choose(opt){
  canShoot();
  return edit('',()=>reframe(opt),[],true);
 }
 function frame(kind,target,third=0){return choose(propose(kind,target,third))}
 function tuning(){
  const cam=output.opt;
  return {yaw:turn(cam.angle),pitch:cam.elevation,bank:cam.bank||0,zoom:fov(cam),distance:cam.distance,
   side:cam.side||0,shiftY:cam.shiftY??340};
 }
 function lens(key,v){
  canShoot();
  assert(Number.isFinite(v),'请输入数字。','Use a number.');
  const opt=clone(output.opt);
  const limits={yaw:['angle',0,360],pitch:['elevation',-89,89],bank:['bank',-180,180],side:['side',-1100,1100],
   shiftY:['shiftY',-1600,1600],distance:['distance',.15,160]};
  if(key==='zoom')opt.f=focal(clamp(v,8,116));
  else if(Object.hasOwn(limits,key)){
   const [field,lo,hi]=limits[key];opt[field]=clamp(v,lo,hi);
   if(key==='distance'){opt.eye=false;opt.fly=false;delete opt.orbit;delete opt.borders}
  }else return false;
  return edit('lens-'+key,()=>reframe(opt),[],true);
 }
 function align(third,axis='body'){
  canShoot();
  const {width,x}=crop(),point=locate()[axis],opt=clone(output.opt);
  assert(point.forward>.08,'角色在镜头后方，请先选择景别。','Choose a framing first. The subject is behind the camera.');
  opt.side=clamp((opt.side||0)-point.x+x+width*(.5+third/6),-1100,1100);
  opt.shiftY=clamp((opt.shiftY??340)-point.y+(axis==='head'?240:360),-1600,1600);
  return edit('',()=>reframe(opt),[],true);
 }
 return {capture,restore,undo,edit,flush,pin,unpin,recall,face,place,nudge,startDrag,locate,frame,propose,choose,tuning,lens,align,bank,
  get canUndo(){return !!back.length},get canRedo(){return !!ahead.length},
  get changed(){return JSON.stringify(output.opt)!==JSON.stringify(original)}};
};
})();
