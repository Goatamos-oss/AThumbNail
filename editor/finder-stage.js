// Staging uses an editable draft. Cancelling never moves the 2D layers.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc}=A;
const qualityKey='athumbnail.viewfinder.quality';
const levels={auto:'自动',full:'完整',three:'3/4',half:'1/2',quarter:'1/4'};
const factors={full:1,three:.75,half:.5,quarter:.25};
C.previewQuality=(el,select,readout)=>{
 const cores=navigator.hardwareConcurrency||4,memory=navigator.deviceMemory||0;
 const tier=cores<=2||memory&&memory<=2?2:cores<8||memory&&memory<6?1:0;
 const full=()=>C.clamp(Math.ceil(el.clientWidth*(devicePixelRatio||1)/16)*16,480,1280);
 const steps=[1,.75,.5,.375,.25],names=['完整','3/4','1/2','3/8','1/4'];
 let auto=tier,requested='auto',slow=0,fast=0,average=0,first=true,gpu=null;
 try{const value=localStorage.getItem(qualityKey);if(Object.hasOwn(levels,value))requested=value}catch{}
 select.innerHTML=A.option(levels,requested);
 const factor=()=>factors[requested]||steps[auto];
 let still=100;
 let pilotWidth=256,late=0,early=0;
 const width=(live,pilot=false)=>{
  const w=full();
  const regular=Math.round(w*(live?factor():still/100));
  return pilot&&live&&gpu===false&&requested==='auto'?Math.min(regular,pilotWidth):regular;
 };
 const describe=()=>{
  const label=requested==='auto'?names[auto]:'';
  if(label!==readout.textContent)readout.textContent=label;
  const help='移动时 '+width(true)+' px · 静止 '+width(false)+' px · '+cores+' 个逻辑处理器'+(memory?' · 可用内存分档 '+memory+' GB':'')+
   (average?' · 最近帧耗时 '+Math.round(average)+' ms':'')+'。仅在本机测量，不影响导出。';
  if(readout.title!==help)readout.title=select.title=help;
 };
 function moving(value){
  requested=Object.hasOwn(levels,value)?value:'auto';select.value=requested;
  slow=fast=average=0;
  try{localStorage.setItem(qualityKey,requested)}catch{}
  describe();
 }
 select.onchange=()=>{moving(select.value);el.focus({preventScroll:true})};
 describe();
 return {width,moving,still:n=>{still=n;describe()},backend(accelerated){
  if(gpu===accelerated)return;
  gpu=accelerated;
  // A cold CPU preview must not queue a full-size ray trace on the first
  // drag. Start from a small pixel budget until hardware is ready.
  const maxWidth=[480,360,256][tier];
  auto=gpu?tier:steps.findIndex((s,i)=>full()*s<=maxWidth||i===steps.length-1);
  slow=fast=average=0;first=true;describe();
 },record(ms,backend=gpu,piloting=false){
  if(backend!==gpu)return;
  if(piloting&&!gpu&&requested==='auto'){
   late=ms>23?late+1:0;early=ms<12?early+1:0;
   if(late>=2){pilotWidth=Math.max(192,pilotWidth-32);late=early=0}
   if(early>=30){pilotWidth=Math.min(320,pilotWidth+32);late=early=0}
   return;
  }
  pilotWidth=256;late=early=0;
  if(first){first=false;return}
  average=average?.7*average+.3*ms:ms;
  if(requested==='auto'){
   slow=average>(piloting?17:38)?slow+1:0;fast=average<(piloting?8:14)?fast+1:0;
   if(slow>=3&&auto<steps.length-1){
    auto=Math.min(steps.length-1,auto+(average>90?2:1));slow=fast=average=0;
   }else if(fast>=(piloting?90:12)&&auto>0){auto--;slow=fast=average=0}
  }
  if(!piloting)describe();
 }};
};
const visible=d=>C.stageSubjects(d.draft).filter(a=>a.visible);

const getID=C.subjectId;
const choice=(name,k,options,value)=>`<label class="stand-pair"><span>${esc(name)}</span>
 <select data-setting="${k}" aria-label="${esc(name)}">${A.option(options,value)}</select></label>`;
C.sceneDraft=(d,cam,light,save=false)=>{
 const grid=C.stageIrradiance(d,save),render=C.renderPrefs(d,save);
 const axes=p=>p.poseAxes?.slice()||(save&&d.draft.actors.some(a=>a.id===p.id&&(p.tilt||a.roll||a.rotation))?[0,0]:undefined);
 return {
 ...C.sceneFlags(d,save),
 embers:C.localEmitters(d,save),teamLight:C.teamIrradiance(d,save),
 targets:!save&&d.draft?.labels.some(a=>a.gazeTarget?.startsWith('cam-'))?d.cameras?.list():undefined,
 cam,light,render,teams:d.teams?.length?d.teams:undefined,focus:C.newFocus(d.focus),style:d.style,weather:d.weather,match:$('match-light').checked,stage:(!save&&!d.delivery&&d.performing?C.perform.viewportCast(d):d.stands).map(p=>({id:p.id,at:p.at.slice(),heading:p.heading,tilt:p.tilt||0,poseAxes:axes(p),projectile:p.projectile,legacyLift:p.legacyLift,groundShadow:p.groundShadow,height:p.height,dim:p.dim,raise:p.raise||0,on:p.on,offset:p.offset?.slice(),cut:p.cut,grid:grid(p),brightness:render?.environment===false?[15,0]:C.standLight(d.data,p),daylight:render?.environment===false?1:C.standSun(d.data,p,light)})),
 dimension:C.sceneDimension(d.data),origin:[...d.data.origin]
 };
};
function standState(d,pic,cam,light,personLight,live){
 if(d.coverProof)return d.coverProof;
 const view=C.sceneDraft(d,cam,light);
 const b={...C.backdropDefaults(),kind:'world',liveDepth:pic,view,inMotion:live,teamPicking:d.frame?.pic===pic};
 const l={...C.lightDefaults,...d.draft.light,...C.finishGrade(d),...personLight};
 const shown=new Set(view.stage.map(p=>p.id));
 const placed=list=>list.filter(a=>shown.has(getID(a))&&a.visible).map(a=>({...C.sampleActor(d,a)}));
 const s={background:b,look:d.draft.look,lensFX:d.lensFX,actors:placed(d.draft.actors),army:{show:false},light:l,
  fx:(d.draft.fx||[]).filter(f=>f.visible&&(C.isSpot(f)||(!live&&C.perform.stillFX(f)))),labels:placed(d.draft.labels)};
 // Number only the selected player's preview pixels. No extra render
 // targets for crowds, and no editor state in the saved layer.
 if(d.pane==='stage'&&d.staging?.mode()==='pose'){
  const player=s.actors.find(a=>a.id===d.staging.id());
  if(player)player.pickJoints=true;
 }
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
 async function primeActors(width,cam,light,personLight,live){
  if(closed||busy||!limit||!d.stands.length&&(live||!d.teams?.length))return null;
  const s=standState(d,null,cam,light,personLight,live);
  const jobs=C.coverJobs(s,width,'',live).filter(q=>q.height>=55&&q.height<=1100).sort((a,b)=>b.height-a.height);
  if(!live)jobs.push(...C.teamSpriteJobs(s,width));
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
    const sprite=await C.actorRender(a,job.height,job.light,live,lane,!live&&!job.unit);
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
 const stripes=C.teamLanes();
 async function prime(width,cam,light,personLight,live=true){
  const actors=primeActors(width,cam,light,personLight,live);
  if(!live||closed||!stripes.active||!d.teams?.some(t=>t.visible&&t.points.length))return actors;
  const state=standState(d,null,cam,light,personLight,true);
  const [cast,team]=await Promise.all([actors,C.prepareTeamStrips(stripes,state,width)]);
  return team?{...cast,team}:cast;
 }
 return {prime,close(){closed=true;stripes.close();for(const lane of pool)lane.close();pool.length=0}};
};
C.renderStands=(d,pic,cam,light,personLight,live=false,primed=null,destination=null)=>{
 if(!d.coverProof&&!d.draft.fx?.some(f=>C.isSpot(f)&&f.visible)&&!C.lensActive(d.lensFX)&&!d.teams?.some(t=>t.visible&&t.points.length)&&!d.draft.look?.amount&&(!d.focus||!d.focus.amount||['off','pack'].includes(d.focus.mode))&&(!d.stands.length||!d.delivery&&d.stands.length===1&&d.performing?.eyeActor===d.stands[0].id)&&!d.finish.bloom&&!d.finish.vignette&&!d.finish.lowerFade&&!d.finish.upperFade&&d.finish.saturation===100&&d.finish.contrast===100){d.hitBoxes=[];d.teamHits=null;return pic}
 const s=standState(d,pic,cam,light,personLight,live);
 // Transient frames can reuse a compositor surface. PNG and project
 // captures own their canvas and never alias the next moving frame.
 const canvas=live?(destination??(d.liveCanvas??=C.canvas(pic.width,pic.height))):C.canvas(pic.width,pic.height);
 const paint=primed&&primed.pack===C.pack?.key?job=>primed.rendered.get(keyOf(job))||
  C.actorRender(job.a,job.height,job.light,live,null,!live):undefined;
 if(primed?.team)s.background.preparedTeam=primed.team;
 if(!live&&paint)s.background.teamSprites=primed.rendered;
 const result=C.drawCover(canvas,s,pic,pic.width,'',live,paint);
 if(pic===d.frame?.pic){d.hitBoxes=result.boxes;d.teamHits=s.background.teamHits||null}
 return canvas;
};
// Calculate a shot from this particular pose. Use the stand's actual origin
// (feet), so a long tail, spread wing or offset head never shifts the anchor.
C.frameCreature=(d,p,piece,opt,crop)=>{
 const a=C.navigationSubject(piece,p);if(!a)return;
 const unit=p.height/32,java=!!d.data.place,pose={...a,pitch:opt.elevation,roll:0,
  yaw:C.turn((java?-1:1)*(180+opt.angle-p.heading)),mirror:!!piece.flip};
 const points=C.mobShotPoints(pose),bank=(opt.bank||0)*Math.PI/180,bx=Math.cos(bank),by=Math.sin(bank);
 const x=[],y=[],z=[];
 for(const [u,v,w] of points){
  x.push((u*bx+v*by)*unit);y.push((v*bx-u*by)*unit);z.push(w*unit);
 }
 const near=Math.max(...z);
 const {width}=C.platformBounds(d.draft);
 const factor=crop==='close'?1.78:crop==='medium'?1.34:1;
 const targetW=width*.72*factor,targetH=488*factor;
 // Project the real corners. Re-centre for the perspective shift of
 // the nearer end of the model instead of aiming at its bounding sphere.
 let dx=(Math.max(...x)+Math.min(...x))/2,dy=(Math.max(...y)+Math.min(...y))/2;
 let dist=Math.max(.85,near+unit*1.7,p.height*opt.f/2300);
 for(let pass=0;pass<4;pass++){
  dist=Math.max(.85,near+unit*1.7,p.height*opt.f/2300);
  for(let i=0;i<z.length;i++)dist=Math.max(dist,z[i]+2*opt.f*Math.max(Math.abs(x[i]-dx)/targetW,Math.abs(y[i]-dy)/targetH));
  const center=(v,a)=>{
   let lo=Infinity,hi=-Infinity;
   for(let i=0;i<z.length;i++){const d=(v[i]-a)/(dist-z[i]);lo=Math.min(lo,d);hi=Math.max(hi,d)}
   return a+(hi+lo)*.5*(dist-near);
  };
  if(pass<3){dx=center(x,dx);dy=center(y,dy)}
 }
 const camera={...C.orbitCamera({...opt,distance:1}),java};
 opt.at=C.unprojectPoint(camera,camera.shift[0]+dx*opt.f,camera.shift[1]-dy*opt.f,1);
 opt.distance=dist;
};
// A gliding player's body can be more than a block away from the
// upright mid-point. Keep the orbit target in the rig, independent of
// the angle of observation. Only the framing distance depends on the view.
function framePosedPlayer(d,p,a,opt,crop){
 const model=C.navigationSubject(a,p),{anchors,origin,faces}=C.navigationModel(model);
 const java=!!d.data.place,axes=C.stageBasis(p,java),unit=p.height/32;
 const foot=p.at.map((v,i)=>v-d.data.origin[i]+(i===1?p.raise||0:0));
 const point=q=>foot.map((n,i)=>n+unit*((q[0]-origin[0])*axes[0][i]+(q[1]-origin[1])*axes[1][i]+(q[2]-origin[2])*axes[2][i]));
 let focus=anchors.center;
 if(crop!=='full'){
  const neck=C.poseRig({...model,yaw:0,pitch:0,roll:0}).joints.head.center;
  const k=crop==='close'?1:.54;
  focus=focus.map((v,i)=>v+k*((neck[i]+anchors.head[i])*.5-v));
 }
 opt.at=point(focus);
 if(crop!=='full')return;
 const cam={...C.orbitCamera(opt),java},bounds=C.platformBounds(d.draft);
 const halfWidth=.86*Math.max(1,Math.min(cam.shift[0]-bounds.x,1280-bounds.right-cam.shift[0]));
 const halfHeight=720*.405,bank=(opt.bank||0)*Math.PI/180,cs=Math.cos(bank),sn=Math.sin(bank);
 let back=0;
 for(const face of faces)for(const q of [face.p,face.p1,face.p2,face.p3]){
  const {horizontal:x,vertical:y,forward}=C.projectPoint(cam,point(q));
  const need=cam.f*Math.max(Math.abs(x*cs+y*sn)/halfWidth,Math.abs(y*cs-x*sn)/halfHeight);
  back=Math.max(back,Math.max(.12,need)-forward);
 }
 opt.distance+=back;
}
C.frameStanding=(d,p,side=0,crop='full')=>{
 const {origin}=d.data;
 const piece=C.stageSubjects(d.draft).find(a=>getID(a)===p.id);
 const creature=piece?.uid&&C.mobs[piece.id];
 const typical=creature?0:piece?.uid?p.height*(piece.id==='resource-icon'?.5:.79):p.height;
 const upright=!piece?.uid;
 const [centre,pixels]=crop==='close'?(upright?[.813,1180]:[.61,768]):
  crop==='medium'?(upright?[.694,783]:[.56,615]):[.49,472];
 const at=p.at.map((v,i)=>v-origin[i]);at[1]+=typical*centre+(p.raise||0);
 // Orbit around the torso so a horizontal drag keeps it in the chosen third.
 const f=C.clamp(d.opt.f,600,1400),distance=Math.max(.85,typical*f/pixels);
 d.selected=-1;d.opt={at,angle:d.opt.angle,elevation:8,distance,side,shiftY:360,f,extend:d.opt.extend,bank:d.opt.bank||0};
 if(creature)C.frameCreature(d,p,piece,d.opt,crop);
 else if(piece&&!piece.uid&&(piece.elytra||piece.dying||piece.pose==='glide'||C.poseById[piece.pose]?.recumbent||
  p.raise||p.tilt||piece.rotation||piece.roll))framePosedPlayer(d,p,piece,d.opt,crop);
};
C.setupStaging=(d,restore,opts)=>{
 const {view,draw,controls,cam,refresh}=opts;
 const controller=new AbortController(),on=(target,event,fn)=>target.addEventListener(event,fn,{signal:controller.signal,capture:true});
 const actors=visible(d);
 d.stands=(restore?.stage||[]).filter(p=>actors.some(a=>getID(a)===p.id)).map(p=>structuredClone(p));
 for(const p of d.stands)if(restore?.cam){
  const a=actors.find(a=>getID(a)===p.id);
  C.restoreStagePose(a,p,restore.cam);
 }
 const stack=()=>C.restack(d.stands,C.stageSubjects(d.draft));
 stack();
 let id=d.intent?.focus||restore?.focusActor||A.actor()?.id||'',hover=null,last='',grab=null,prior=null,category='player',selectionRun=0;
 if(!actors.some(a=>getID(a)===id))id=getID(actors[0]||{})||'';
 const markers=$('stand-markers'),shelf=$('space-shelf'),track=$('space-track');
 const title=a=>C.sceneTitle(d,a);
 const isShown=k=>C.sceneVisible({objects:d.objects,working:true,solo:d.solo?.size?[...d.solo]:undefined},k);
 const stand=(value=id)=>d.stands.find(p=>p.id===value);
 const subject=()=>visible(d).find(a=>getID(a)===id);
 function locked(k){
  if(C.sceneLocked(d,k))return true;
  // Moving a supporting block must not drag a locked child with it.
  return d.stands.some(s=>{
   if(!s.on||!C.sceneLocked(d,s.id))return false;
   for(let t=s,i=0;t?.on&&i<d.stands.length;i++,t=stand(t.on))if(t.on===k)return true;
   return false;
  });
 }
 const blocked=()=>selection.some(locked);
 const explain=()=>status('所选对象或上层对象已锁定。');
 const project=(pos,c)=>C.projectPoint(c,pos.map((x,i)=>x-d.data.origin[i]));
 // Older projects keep a separate lift above the support surface.
 // Always edit the displayed world height without moving that surface twice.
 const position=p=>p.at.map((n,i)=>i===1?n+(p.raise||0):n);
 const label=p=>position(p).map((n,i)=>'XYZ'[i]+' '+(+n.toFixed(2))).join('　');
 const status=t=>$('find-status').textContent=t;
 const pasted=new WeakSet();
 let copyPreset=null,selection=id?[id]:[],mode=id&&!stand()?'place':'select',snap=true;
 try{snap=localStorage.getItem('athumbnail.stage.grid')!=='free'}catch{}
 const tools=$('stage-tools'),grid=$('stage-snap');
 // The overlay belongs to the editing viewport, never to the rendered shot.
 // Use the same projected axes and CSS pixel drag distances as the canvas.
 const guide=document.createElement('div');
 guide.className='scene-axis-tool';markers.after(guide);
 let axisMode='all',strip=null,graphic='';
 const guideText=(zh,en)=>C.i18n.english?en:zh;
 function axes(){
  if(mode!=='adjust'||d.pane!=='stage'||d.loading||d.performing||d.picking||
    selection.length!==1||!d.frame||!isShown(id)||blocked())return;
  const a=subject(),p=stand();
  if(!a||!p||p.dim!==dim()||C.isParticle(a)&&a.particleTo)return;
  const c=d.frame.cam,point=p.at.slice();
  point[1]+=(p.raise||0)+(C.isScenePanel(a)?0:p.height*(p.cut==='lower'?.125:p.cut==='upper'?.375:p.cut==='full'?.25:.5));
  const q=project(point,c),{width:w,height:h}=view.getBoundingClientRect();
  if(!(q.forward>.04&&w>1&&h>1)||!Number.isFinite(q.x+q.y))return;
  if(!grab?.axis&&(q.x<0||q.x>1280||q.y<0||q.y>720)&&!d.hitBoxes?.some(b=>b.uid===id))return;
  const linear=[0,1,2].map(i=>{
   const v=point.slice();v[i]+=.005;
   const j=project(v,c);
   return [(j.x-q.x)*w/6.4,(j.y-q.y)*h/3.6];
  });
  const layout=C.transformWidget.layout(w,h,[q.x,q.y],linear,true,false,matchMedia('(pointer:coarse)').matches);
  return {a,p,c,layout,depth:q.forward};
 }
 function paintAxes(){
  const visible=mode==='adjust'&&d.pane==='stage'&&!d.performing;
  if(visible&&!strip)strip=C.transformWidget.bar(tools,axisMode,k=>{
   if(grab)return false;
   axisMode=k;paintAxes();view.focus({preventScroll:true});
  });
  if(!visible&&strip){strip.remove();strip=null}
  const g=visible&&axes(),drag=grab?.axis?grab:null;
  const html=g?C.transformWidget.markup(drag&&drag.key[0]==='r'?drag.layout:g.layout,drag?.key,drag?.info,axisMode):'';
  if(graphic!==html){guide.innerHTML=graphic=html}
 }
 on(guide,'pointerdown',e=>{
  const key=e.target.closest('[data-drag]')?.dataset.drag.slice(5);
  if(!key||!e.isPrimary||e.button!==0||grab||!canEdit())return;
  const g=axes();if(!g)return;
  e.preventDefault();e.stopImmediatePropagation();
  d.nav.release();view.focus({preventScroll:true});d.history.flush();
  const {a,p,c,layout,depth}=g,[startX,startY]=coords(e);
  const spinKey=!a.uid?'rotation':a.id==='atlas-model'||p.projectile?'modelRoll':'angle';
  grab={axis:true,key,mode:axisMode,layout,startX,startY,pointer:e.pointerId,depth,c,
   stands:structuredClone(d.stands),base:structuredClone(p),a,spinKey,spin:a[spinKey]};
  view.setPointerCapture(e.pointerId);
  view.style.cursor=axisMode==='rotate'?'ew-resize':'grabbing';
  paintAxes();
 });
 function moveAxis(g,e){
  e.preventDefault();e.stopImmediatePropagation();
  const p=stand();
  if(!p||g.base.id!==id||blocked()){finishGrab(null,true);return}
  const {layout:l,key:k,c,base,a}=g,i='xyz'.indexOf(k[1]);
  const v=C.transformWidget.step(g,...coords(e),e.shiftKey);
  const round=n=>Number(n.toFixed(3));
  const signed=n=>Number(((n%360+540)%360-180).toFixed(1));
  if(k==='scale'){
   p.height=round(C.clamp(base.height*2**(v/130),a.uid?.3:.5,a.uid?16:8));
   stack();g.info=p.height+guideText(' 格',' blocks');
  }else if(k==='xy'||k[0]==='t'){
   let delta=[0,0,0];
   if(k==='xy'){
    const from=C.unprojectPoint(c,g.startX,g.startY,g.depth);
    const to=C.unprojectPoint(c,g.startX+g.dx*1280/l.w,g.startY+g.dy*720/l.h,g.depth);
    delta=to.map((x,j)=>round(x-from[j]));
   }else{
    const rate=Math.max(10,Math.hypot(...l.linear[i]),c.f*l.w/1280/Math.max(.1,g.depth)*.34);
    delta[i]=round(v/rate);
   }
   shift(delta,g.stands);
   g.info=k==='xy'?'XY':'XYZ'[i]+' '+round(p.at[i]+(i===1?p.raise||0:0));
  }else{
   let angle;
   if(i===0){
    const limit=a.uid&&a.id!=='atlas-model'?75:180;
    p.tilt=angle=C.clamp(signed((base.tilt||0)+v),-limit,limit);
    if(!a.uid)p.poseAxes??=[0,0];
   }else if(i===1){
    p.heading=angle=C.turn(signed(base.heading+(c.java?1:-1)*v));
   }else{
    if(!a.uid)p.poseAxes??=C.stageAxes(c,p);
    a[g.spinKey]=angle=signed((g.spin||0)+v);
   }
   g.info='XYZ'[i]+' '+Number(angle.toFixed(1))+'°';
  }
  g.moving=true;
  status(g.info+guideText(' · Shift 微调 · Esc 取消',' · Shift for precision · Esc to cancel'));
  paintAxes();opts.live();
 }
 function endAxis(start,cancel){
  if(cancel&&start.moving){
   const p=stand(start.base.id);
   if(p&&(start.key==='xy'||start.key[0]==='t'))d.cameras.moveLayout(selection,start.base.at.map((v,i)=>v-p.at[i]));
   d.stands=start.stands;
   if(start.spin===undefined)delete start.a[start.spinKey];
   else start.a[start.spinKey]=start.spin;
  }
  if(start.moving){controls();draw();d.history.flush()}
  else paintAxes();
  status(cancel?guideText('已取消调整','Transform cancelled'):hint());
 }
 on(view,'contextmenu',e=>{
  if(grab?.axis){e.preventDefault();e.stopImmediatePropagation();finishGrab(null,true)}
 });
 const addKeys=e=>e.ctrlKey||e.metaKey||e.shiftKey;
 const dim=()=>C.sceneDimension(d.data);
 const modelTurn=C.modelRotation(d,{on,view,project,live:opts.live,draw,controls,status,shift,
  openOrientation:()=>modelFolds.delete('orientation'),
  scrubTarget(el){
   if(d.loading||d.performing||grab||!el)return;
   if(!el.dataset.camera?.startsWith('stand-')&&el.dataset.coord==null){
    if(el.dataset.camera&&d.pane!=='stage'){
     const k=el.dataset.camera,target=d.cameras?.optics()||d;
     if(d.pane==='camera'&&target.owner?.locked)return;
     const o=target.opt,exact=d.pane==='camera'?(k==='height'?o.at[1]+d.data.origin[1]:k==='yaw'?-o.angle:o[k]):d.tune[k];
     return {a:{},p:o,camera:true,exact:Number.isFinite(exact)&&k!=='fov'?exact:null};
    }
    return;
   }
   if(d.pane!=='stage'||selection.length!==1||!id||blocked()||!isShown(id)||!stand()||stand().dim!==dim())return;
   const a=subject();if(a)return {p:stand(),a};
  },
  rollbackMove(p){
   const start=stand(p.id);
   if(start)d.cameras.moveLayout(selection,position(p).map((v,i)=>v-position(start)[i]));
  },
  active(){
   if(d.pane!=='stage'||mode!=='select'||selection.length!==1||d.loading)return;
   const a=subject(),p=stand();
   if(a?.id==='atlas-model'&&p&&p.dim===dim()&&isShown(id)&&!locked(id))return {a,p};
  }
 });
 // A different inspector pane hides the handles, but doesn't deselect
 // the pose tool. Only losing its target should end a pose on undo.
 const poseModel=a=>a?.id==='atlas-model'&&a.cuboids?.rig&&stand()&&selection.length===1&&!locked(id)&&isShown(id);
 const canPoseSubject=a=>a&&(a.uid?Object.hasOwn(C.mobs,a.id):!!stand());
 const posed=()=>d.pane==='stage'&&mode==='pose'&&stand()&&subject()&&!subject().uid&&!locked(id);
 let directId='';
 const mobLayer=()=>directId===id&&mode==='pose'&&d.pane==='stage'&&stand()&&isShown(id)&&!locked(id)&&Object.hasOwn(C.mobs,subject()?.id)?subject():null;
 function previewMob(a=mobLayer()){
  if(!a?.gazeTarget)return a;
  const v={origin:d.data.origin,cam:d.frame.cam,stage:d.stands,dimension:dim(),targets:d.cameras?.list()};
  return C.lookMob(a,v,stand());
 }
 const mobPick=xy=>C.pickModelBone(previewMob(subject()),stand(),d.frame.cam,d.data.origin,xy);
 const pose=A.directPose.create({
  root:view.parentElement,view,actor:()=>posed()?subject():mobLayer()?C.navigationSubject(previewMob(),stand()):null,
  mobPick,mobLayer,
  visible:(x,y)=>C.pickAt(d.hitBoxes||[],x,y)?.uid===id,studio:d.id==='pose-grid',
  box:()=>d.hitBoxes?.find(v=>v.uid===id),start:()=>{d.nav.release();d.history.flush()},
  live:()=>opts.live(),done:()=>{controls();draw();d.history.flush()},
  exit:()=>setTool('select')
 });
 const creature=()=>directId!==id&&d.pane==='stage'&&mode==='pose'&&stand()&&subject()?.uid&&Object.hasOwn(C.mobs,subject().id)?{a:subject(),p:stand()}:null;
 const handles=C.creatureHandles(d,{view,active:creature,locked:()=>locked(id),live:opts.live,
  done:()=>{controls();draw();d.history.flush()},exit:()=>setTool('select')});
 const hint=()=>mode==='adjust'?guideText('拖动箭头移动，拖动圆环旋转 · Shift 微调 · Esc 返回','Drag an arrow or ring · Shift for precision · Esc to exit'):mode==='build'?builder.hint():creature()?'Shift 微调 · Esc 完成':teams.active()?teams.hint():mode==='pose'?'G 移动关节 · Esc 完成':
  mode==='place'?(C.isStageBlock(subject())?'点方块表面放置邻格 · Alt 忽略方块 · Esc 取消':'点击地面放置 · Shift 临时切换吸附 · Esc 取消'):
  selection.length>1?'已选 '+selection.length+' 项 · Ctrl+D 创建副本':
  'Shift 多选 · 右键转动镜头';
 let previousToolbar='';
 function toolbar(){
  const active=d.pane==='stage';
  const actor=subject(),canPose=canPoseSubject(actor);
  if(!canPose&&mode==='pose')mode='select';
  const rig=!!poseModel(actor),editing=rig&&mode==='select'&&modelTurn.bone()>=0;
  const next=[active,mode,!!canPose,!!actor?.uid,snap,C.isStageBlock(actor),rig,editing].join('|');
  if(next===previousToolbar)return;
  previousToolbar=next;
  for(const b of tools.querySelectorAll('[data-stage-tool]')){
   b.setAttribute('aria-pressed',String(active&&b.dataset.stageTool===(editing?'pose':mode)));
   if(b.dataset.stageTool==='pose'){
    b.disabled=!canPose&&!rig;b.title=rig?(C.i18n.english?'Pose model bones (P)':'调整模型骨骼 (P)'):canPose?(actor.uid?'编排生物动作 (P)':'预览中调整动作 (P)'):'先选中人物或生物';
   }
  }
  grid.hidden=!active||mode==='adjust'||mode==='pose'||mode==='build';
  grid.setAttribute('aria-pressed',String(snap));
  grid.querySelector('span').textContent=snap?'整格':'自由';
  view.classList.toggle('placing',active&&(mode==='place'||mode==='build'));
  view.classList.toggle('selecting',active&&mode==='select');
  if(active)$('space-instruction').textContent=mode==='adjust'?guideText('Shift 微调 · Esc 返回','Shift for precision · Esc to exit'):mode==='build'?'R 悬空 · 中键取样':mode==='pose'||editing?'拖动关节':mode==='place'?(C.isStageBlock(actor)?'点方块面搭建':'点地面放置'):canPose||rig?'点肢体选骨骼':'Shift 多选';
 }
 function setTool(tool,direct=false,picked=''){
  if(!canEdit()||grab||modelTurn.busy()||pose.busy()||handles.busy()||teams.busy()||builder.busy())return;
  if(tool==='pose'&&blocked()){explain();return}
  directId=picked?id:'';
  if(tool==='build'){openBuild();return}
  if(tool==='team'){openTeams();return}
  if(tool==='place'&&blocked()){explain();return}
  closeTeams();
  if(poseModel(subject())&&(tool==='pose'||tool==='select'&&modelTurn.bone()>=0)){
   closeBuild();d.nav.release();mode='select';hover=null;last='';d.pane='stage';
   modelFolds.delete('orientation');
   modelTurn.choose(tool==='pose'?Math.max(0,modelTurn.bone()):-1);
   toolbar();paint();view.focus({preventScroll:true});
   $('lens').querySelector('.model-axes')?.scrollIntoView({block:'nearest'});
   return;
  }
  if(tool==='pose'&&subject()?.uid&&Object.hasOwn(C.mobs,subject().id)){if(!direct||!stand()){A.run('pose-studio');return}}
  if(tool==='pose'&&(!subject()||subject().uid&&!direct||!stand())){status('先选择已放置的人物');return}
  if(tool==='select'&&mode==='place'&&!stand()&&d.newIDs.includes(id)){
   remove();return;
  }
  closeBuild();d.nav.release();mode=tool;hover=null;last='';d.pane='stage';
  if(tool!=='select')selection=id?[id]:[];
  controls();showTrack();status(hint());view.focus({preventScroll:true});
  if(posed()||picked)draw();
  if(picked)pose.select(picked);
 }
 function selectLimb(xy){
  if(blocked()||selection.length!==1||!stand())return;
  if(poseModel(subject())){modelTurn.pick(xy);return}
  const a=subject();if(!a)return;
  if(!a.uid){setTool('pose',true);pose.selectAt(xy)}
  else if(Object.hasOwn(C.mobs,a.id)){
   const key=mobPick(xy);
   if(typeof key==='string')setTool('pose',true,key);
  }
 }
 on(tools,'click',e=>{
  const k=e.target.closest('[data-stage-tool]')?.dataset.stageTool;
  if(k==='pose'&&subject()?.uid&&stand()&&!poseModel(subject())){A.run('pose-studio');return}
  if(k)setTool(k);
 });
 on(grid,'click',()=>{
  if(!canEdit())return;
  snap=!snap;hover=null;
  try{localStorage.setItem('athumbnail.stage.grid',snap?'center':'free')}catch{}
  toolbar();paint();status(snap?'整格吸附 · 按住 Shift 临时自由摆放':'自由摆放 · 按住 Shift 临时吸附格心');view.focus({preventScroll:true});
 });
 const placed=()=>selection.map(k=>stand(k)).filter(Boolean);
 const closeRow=(p,key,at)=>{
  const parent=stand(key);
  if(!parent)return false;
  const dx=at[0]-parent.at[0],dz=at[2]-parent.at[2];
  if(Math.max(Math.abs(dx),Math.abs(dz))>parent.height*.25+1e-5)return false;
  p.on=key;p.offset=[dx,dz];return true;
 };
 function shift(delta,base=d.stands,hit=null){
  const startAt=stand()?.at.slice();
  for(const p of placed()){
   const start=base.find(v=>v.id===p.id);
   if(!start||start.dim!==dim())continue;
   if(start.on&&selection.includes(start.on))continue;
   const at=start.at.map((v,i)=>C.clamp(v+delta[i],-6e7,6e7));
   p.at=at;delete p.on;delete p.offset;
   if(hit&&p.id===id){if(hit.on){p.on=hit.on;p.offset=hit.offset}}
   else if(start.on&&Math.abs(delta[1])<1e-6)closeRow(p,start.on,at);
  }
  stack();
  if(startAt&&stand())d.cameras.moveLayout(selection,stand().at.map((x,i)=>x-startAt[i]));
 }
 function adjust(delta){
  if(!stand())return;
  if(blocked()){explain();return}
  d.history.flush();shift(delta,structuredClone(d.stands));controls();draw();d.history.flush();status(label(stand()));
 }
 function copyPacket(silent=false){
  const packet=A.makePacket(d.draft,selection,d.stands,'3d');
  if(!packet.count){status('请先选择对象');return}
  if(!silent){A.clip=packet;status('已复制 '+packet.count+' 项 · Ctrl+V 粘贴')}
  return packet;
 }
 // Import just the visible 3D objects and their shot. Existing scenery,
 // cameras and canvas-only layers in the destination remain independent.
 const L3=(zh,en)=>C.i18n.english?en:zh;
 const layoutBusy=()=>!canEdit()||!d.frame||grab||d.performing||builder.active()||teams.active()||d.picking||d.id==='pose-grid';
 function addLayout(source,hit,reuse=false){
  if(layoutBusy()||hit.dim!==dim())return;
  const packet=C.layoutPlacement(source,hit.at,d.data);
  const group=reuse?{actors:[],labels:[],stands:packet.stands,keys:packet.stands.map(p=>p.id)}:A.materialize(d.draft,packet,true);
  const {actors,labels,stands,keys}=group;
  if(reuse&&keys.some(k=>stand(k)||locked(k)))throw Error(L3('请先解锁未放置的图层。','Unlock the unplaced layers first.'));
  if(d.stands.length+keys.length>C.stageCapacity)throw Error(L3('场景对象数量已达上限。','Too many scene objects.'));
  d.nav.release();d.history.flush();
  d.cameras.addLayout(packet.opt,keys,source.lensFX);
  d.draft.actors.push(...actors);d.draft.labels.push(...labels);
  if(!reuse)d.newIDs.push(...keys);
  d.stands.push(...stands);stack();changeSelection(keys[0],keys,'select');
  d.render();d.history.flush();
  status(L3('已放置 '+keys.length+' 个对象和 1 台摄像机',keys.length+' objects and 1 camera placed'));
 }
 function layoutTarget(){
  if(!d.frame)return null;
  for(const y of [510,590,656,414,350]){
   const hit=C.sceneSupport(d.frame.pic,d.frame.cam,d.data,640,y,1.84,!snap);
   if(hit)return hit;
  }
  return null;
 }
 function layoutPrompt(source,hit,preview){
  if(layoutBusy())return;
  const menu=document.createElement('dialog');
  menu.className='leave-space layout-picker';
  const title=document.createElement('b');title.textContent=source.name;
  const actions=document.createElement('div');
  const button=(label,primary,fn)=>{
   const b=document.createElement('button');b.textContent=label;b.type='button';
   if(primary)b.className='primary';
   b.onclick=()=>{menu.close();fn?.()};actions.append(b);
  };
  menu.setAttribute('aria-label',L3('导入布景','Import layout'));
  button(L3('取消','Cancel'),false);
  button(L3('放置布景和机位','Place with camera'),true,()=>{try{addLayout(source,hit)}catch(e){A.warn(e)}});
  menu.append(title,preview,actions);
  menu.addEventListener('close',()=>menu.remove(),{once:true});
  menu.onkeydown=e=>e.stopPropagation();
  $('space-editor').append(menu);menu.showModal();
 }
 let layoutRun=0;
 function importLayout(hit=layoutTarget()){
  if(layoutBusy())return;
  if(!hit){status(L3('请对准地面，或在地面右键导入。','Aim at the ground or right-click a surface.'));return}
  const token=++layoutRun,owner=d.draft,stamp=d.data;
  const ready=()=>token===layoutRun&&stamp===d.data&&owner===d.draft&&!layoutBusy();
  d.nav.release();A.pick('.athumb,.atwork.json,.atw',async([file])=>{
   if(!ready())return;
   status(L3('读取布景…','Reading layout…'));
   try{
    const W=C.workshop;
    let q;
    if(/\.athumb$/i.test(file.name)){
     q=(await W.copyProject(file,L3('3D 布景','3D layout'))).recipe;
    }else{
     if(!file.size||file.size>12*1024*1024)throw Error(L3('工程文件过大。','Project file too large.'));
     const raw=(await file.text()).trim();
     q=W.decode(raw.startsWith('ATW1:')?raw:JSON.parse(raw).code);
    }
    if(q.type!=='template'||!q.data?.frame?.anchors?.length)throw Error(L3('请选用含 3D 布景的工程。','Choose a project with a 3D layout.'));
    const preview=await W.preview(q);
    if(!ready())return;
    const s=q.data;
    s.actors.forEach(a=>{C.ensureActor(a);C.syncActorFacing(a)});
    await C.prepareActors(s);
    if(ready())layoutPrompt(s,hit,preview);
   }finally{if(ready())status(hint())}
  });
 }
 function layoutMenu(e,hit){
  const act=[];
  if(d.draft.frame?.anchors.some(p=>!p.hidden)&&!d.stands.length)act.push(['place-layout',L3('放置当前布景和机位','Place layout with camera'),'camera',()=>{try{addLayout(d.draft,hit,true)}catch(e){A.warn(e)}}]);
  act.push(['import-picture',L3('在此插入图片…','Add image here…'),'image',()=>choosePicture(hit)]);
  act.push(['import-layout',L3('在此导入布景…','Import layout here…'),'folder',()=>importLayout(hit)]);
  A.layerMenu(e,L3('3D 布景','3D scene'),act);
 }
 const imageTypes='image/png,image/jpeg,image/webp';
 function pictureReady(){
  return !layoutBusy()&&!pose.busy()&&!handles.busy()&&!modelTurn.busy()&&!document.querySelector('dialog[open]');
 }
 async function addPicture(file,hit,token=++selectionRun){
  if(!pictureReady()||!file)return;
  const owner=d.draft,data=d.data,world=dim(),key=await C.imageFile(file,'label');
  let used=false;
  try{
   if(!pictureReady()||owner!==d.draft||data!==d.data||world!==dim()||token!==selectionRun)return;
   const layer={id:'file',file:key,x:640,y:360,width:420,angle:0,uid:C.uid(),visible:true,
    opacity:100,bind:'',color:'#ffffff',flip:false,behind:false};
   if(!create(layer))return;
   used=true;
   if(hit&&hit.dim===world&&place(hit)){
    mode='select';changeSelection(layer.uid);d.history.flush();
   }
  }finally{if(!used)C.discardImage(key)}
 }
 function choosePicture(hit){
  if(!pictureReady())return;
  const token=++selectionRun;
  A.pick(imageTypes,([file])=>addPicture(file,hit,token));
 }
 const pictureFile=f=>f&&imageTypes.split(',').includes(f.type);
 on(view,'drop',e=>{
  const files=e.dataTransfer?.files;
  if(files?.length!==1||!pictureFile(files[0])||!pictureReady())return;
  e.preventDefault();
  // The normal document drop handler clears its highlight and skips 3D.
  const hit=C.sceneSupport(d.frame.pic,d.frame.cam,d.data,...coords(e),1.84,snap===e.shiftKey);
  addPicture(files[0],hit).catch(A.warn);
 });
 let pendingPaste=0;
 const cancelPaste=()=>{clearTimeout(pendingPaste);pendingPaste=0};
 controller.signal.addEventListener('abort',cancelPaste,{once:true});
 on(document,'paste',e=>{
  if(e.defaultPrevented||e.target.closest?.('input,textarea,[contenteditable]')||!pictureReady())return;
  const file=Array.from(e.clipboardData?.files||[]).find(pictureFile);
  if(file){
   cancelPaste();e.preventDefault();d.nav.release();
   addPicture(file,layoutTarget()).catch(A.warn);
  }else if(pendingPaste){
   cancelPaste();e.preventDefault();paste(A.clip);
  }
 });
 function layoutCommands(key){
  const ids=d.cameras?.layoutFor?.(key);
  return ids?.length>1?[['select-layout',L3('选中整组','Select group'),'layers',()=>changeSelection(key,ids)]]:[];
 }
 function paste(packet){
  if(!packet?.count){status('请先复制人物或道具');return}
  if(!d.frame||!canEdit())return;
  let group;
  try{group=A.materialize(d.draft,packet,true)}catch(e){status(e.message);return}
  const {actors,labels,stands,keys}=group;
  if(d.draft.actors.length+actors.length>32){status('最多可添加 32 个独立人物。');return}
  if(d.draft.labels.length+labels.length>120||d.stands.length+keys.length>C.stageCapacity){status('独立元素已达 120 个。批量铺方块请使用搭建工具。');return}
  const c=d.frame.cam,theta=c.yaw*Math.PI/180,dir=c.java?-1:1;
  const step=(1+packet.serial%9)*(snap?1:.45);
  const right=[Math.cos(theta)*dir,0,-Math.sin(theta)*dir];
  const dx=snap?Math.round(right[0]):right[0],dz=snap?Math.round(right[2]):right[2];
  const need=keys.filter(k=>!stands.some(s=>s.id===k&&s.dim===dim()));
  const ground=need.length&&(hover||C.sceneSupport(d.frame.pic,c,d.data,640,565,1.84,!snap)||stand()||d.stands.find(p=>p.dim===dim()));
  if(need.length&&!ground){
   if(keys.length===1){const a=actors[0]||labels[0];pasted.add(a);create(a);return}
   status('请先让镜头对准可落脚的地面');return;
  }
  const ready=stands.filter(s=>s.dim===dim());
  for(const p of ready){p.at[0]+=step*dx;p.at[2]+=step*dz}
  for(const [i,k] of need.entries()){
   const a=[...actors,...labels].find(v=>getID(v)===k),v=i-(need.length-1)/2;
   const at=ground.at.slice();at[0]+=dx*v;at[2]+=dz*v;
   const p={id:k,at,dim:dim(),height:a.uid?C.stageScale(a):1.84,heading:C.isStageBlock(a)?180:C.lookAtCamera(c,d.data.origin,{at}),tilt:0,raise:a.uid?C.stageLift(a):0};
   C.placeFromLayer(a,p,c,d.data.origin);ready.push(p);
  }
  d.history.flush();d.draft.actors.push(...actors);d.draft.labels.push(...labels);d.newIDs.push(...keys);
  d.stands.push(...ready);stack();packet.serial++;mode='select';changeSelection(keys.at(-1),keys);
  draw();d.history.flush();status('已粘贴 '+keys.length+' 项');
 }
 function keys(e){
  const key=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey;
  if(builder.active())return builder.key(e);
  const hot=A.keymap.resolve(e);
  if(hot==='build'){e.preventDefault();if(!e.repeat)openBuild();return true}
  if(teams.active())return teams.key(e);
  if(e.altKey&&!hot||d.pane!=='stage')return false;
  const handled=()=>{e.preventDefault();return true};
  if(modelTurn.busy())return handled();
  if(grab||pose.busy()||handles.busy()){
   if(key==='escape'){pose.cancel();handles.cancel();finishGrab(null,true)}
   return handled();
  }
  if(cmd&&key==='v'&&pictureReady()){
   // Let the browser deliver files. Some desktop webviews send no paste
   // event for an empty system clipboard; keep the scene clipboard working.
   d.nav.release();
   if(e.repeat)e.preventDefault();
   else {
    cancelPaste();
    pendingPaste=setTimeout(()=>{pendingPaste=0;if(pictureReady())paste(A.clip)},180);
   }
   return true;
  }
  if(cmd&&['c','v','x','a','d'].includes(key)){
   e.preventDefault();d.nav.release();if(e.repeat)return true;
   if(key==='a'){
    const ids=d.stands.filter(p=>p.dim===dim()).map(p=>p.id);
    mode='select';changeSelection(ids.at(-1)||'',ids);
   }else if(key==='v')paste(A.clip);
   else if(key==='d')paste(copyPacket(true));
   else if(copyPacket()&&key==='x')remove();
   return true;
  }
  if(cmd&&!hot)return false;
  if(mode==='pose'&&pose.key(e))return true;
  if(hot==='hands'&&selection.length<=1&&A.currentPlayer()){
   if(!e.repeat)A.run('swap-hands');
   return handled();
  }
  if(key==='escape'&&(mode!=='select'||poseModel(subject())&&modelTurn.bone()>=0)){setTool('select');return handled()}
  if(key==='escape'&&selection.length>1){changeSelection('');return handled()}
  if(['select','stand','pose','snap'].includes(hot)){
   if(!e.repeat){
    if(hot==='snap')grid.click();
    else setTool(hot==='stand'?'place':hot);
   }
   return handled();
  }
  const arrows={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]};
  if(arrows[key]&&stand()){
   const [u,v]=arrows[key],theta=d.frame.cam.yaw*Math.PI/180,sign=d.frame.cam.java?-1:1;
   const step=e.shiftKey?.01:snap?1:.1;
   const x=sign*u*Math.cos(theta)+v*Math.sin(theta),z=-sign*u*Math.sin(theta)+v*Math.cos(theta);
   adjust([(snap?Math.round(x):x)*step,0,(snap?Math.round(z):z)*step]);return handled();
  }
  return false;
 }

 // The selection layer has its own surface. Replacing an SVG tree every
 // camera tick makes Chromium invalidate and rasterize the editor UI, and
 // can make the worker wait on the compositor even with an empty world.
 const ink=markers.getContext('2d');
 function marker(point,c,selected,hit=false){
  if(point.dim!==C.sceneDimension(d.data))return;
  if(hit&&C.isStageBlock(subject())){
   const corners=C.blockOutline(blockParameters(point.at)).map(v=>project(v,c));
   ink.beginPath();
   for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit)){
    const a=corners[i],b=corners[i|bit];
    if(a.forward>.025&&b.forward>.025){ink.moveTo(a.x,a.y);ink.lineTo(b.x,b.y)}
   }
   ink.strokeStyle='#13252b';ink.lineWidth=4.5;ink.stroke();
   ink.strokeStyle='#86ffdf';ink.lineWidth=2;ink.stroke();return;
  }
  const [x,y,z]=point.at;
  const positions=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([u,v])=>project([x+u,y+.012,z+v],c));
  if(positions.some(p=>p.forward<.025))return;
  const tint=hit?'#88ffe5':selected?'#ffd486':'#e6f0ff';
  const q=project(point.at,c);
  ink.beginPath();for(const p of positions)ink.lineTo(p.x,p.y);ink.closePath();
  ink.fillStyle=tint;ink.globalAlpha=hit?.28:.1;ink.fill();ink.globalAlpha=1;
  ink.strokeStyle=tint;ink.lineWidth=2.6;ink.stroke();
  ink.beginPath();ink.arc(q.x,q.y,5,0,Math.PI*2);ink.fill();ink.strokeStyle='#101727';ink.lineWidth=2;ink.stroke();
  if(selected&&point.raise){
   const r=project([x,y+point.raise,z],c);
   if(r.forward>.025){
    ink.beginPath();ink.moveTo(q.x,q.y);ink.lineTo(r.x,r.y);ink.strokeStyle=tint;
    ink.setLineDash([5,5]);ink.stroke();ink.setLineDash([]);
   }
  }
 }
 function paint(){
  toolbar();paintAxes();pose.paint();handles.paint();
  builder.visibility();
  if(builder.active()){last='';builder.paint();return}
  if(teams.active()){last='';teams.paint();return}
  const active=d.pane==='stage'&&mode!=='pose';
  if(markers.hidden===active)markers.hidden=!active;
  if(!active){last='';hover=null;return}
  // Hidden handles need neither visibility lookups nor a repaint on camera motion.
  const emitters=new Set(d.draft.labels.filter(a=>C.isParticle(a)).map(a=>a.uid));
  const points=d.stands.filter(p=>(!emitters.has(p.id)||selection.includes(p.id))&&isShown(p.id));
  const boxes=d.hitBoxes?.filter(b=>selection.includes(b.uid))||[];
  const turn=subject()?.id==='atlas-model'?[...modelTurn.key(subject()),stand()?.heading,stand()?.tilt,subject().modelRoll,locked(id)]:null;
  const c=d.frame?.cam||cam(),key=JSON.stringify([c,id,selection,mode,turn,markers.width,points.map(p=>[p.id,p.at,p.raise,p.height,p.dim]),hover?.at,boxes.map(b=>[b.uid,b.x,b.y,b.w,b.h,b.angle])]);
  if(last===key)return;last=key;
  ink.setTransform(markers.width/1280,0,0,markers.height/720,0,0);
  ink.clearRect(0,0,1280,720);
  const posing=mode==='select'&&poseModel(subject())&&modelTurn.bone()>=0;
  for(const point of points)if(!posing||point.id!==id)marker(point,c,selection.includes(point.id));
  if(hover)marker(hover,c,false,true);
  for(const b of boxes){
   if(posing&&b.uid===id)continue;
   ink.save();ink.translate(b.x,b.y);ink.rotate((b.angle||0)*Math.PI/180);
   ink.strokeStyle=b.uid===id?'#ffe2a2':'#75ebd7';ink.lineWidth=1.65;ink.globalAlpha=.9;
   ink.beginPath();ink.roundRect(-b.w/2-5,-b.h/2-5,b.w+10,b.h+10,4);ink.stroke();ink.restore();
  }
  modelTurn.paint(ink,c);
  const el=$('stand-point'),p=stand();
  if(el){
   const q=p?project(p.at,c):null;
   const away=q&&(p.dim!==C.sceneDimension(d.data)||q.forward<.1||q.x<0||q.x>1280||q.y<0||q.y>720);
   const text=hover?'落点　'+label(hover):p?(away?'脚底在画外 · ':'')+label(p):mode==='place'?'点击地面放置':'从左侧挑选素材，或在预览里框选';
   if(el.textContent!==text)el.textContent=text;
  }
 }
 // A suspended object may be visible while its ground marker is behind
 // the camera or off-screen. Use a plane through the picked point. Anchor
 // the ray at pointer-down, so grabbing a corner never centres the block.
 function airPlane(p,xy,c,screen=false){
  const centre=[...p.at];centre[1]+=(p.raise||0)+p.height*(p.cut==='lower'?.125:p.cut==='upper'?.375:p.cut==='full'?.25:.44);
  const depth=project(centre,c).forward;
  if(!(depth>.025&&Number.isFinite(depth)))return null;
  const point=C.unprojectPoint(c,...xy,depth);
  const rise=point[1]-c.pos[1];
  return {c,depth,point,rise,screen:screen||Math.abs(rise)<depth*.07};
 }
 function airMove(plane,xy,base,free){
  const {c,depth,point,rise,screen}=plane;
  const ray=C.unprojectPoint(c,...xy,1);
  // Very close to the horizon a horizontal plane would place the
  // selection kilometres away. Limit travel or use camera-plane dragging.
  const z=screen?depth:rise/(ray[1]-c.pos[1]);
  if(!Number.isFinite(z)||z<.03||z>depth*5)return null;
  const at=C.unprojectPoint(c,...xy,z).map((n,i)=>base.at[i]+n-point[i]);
  if(!screen)at[1]=base.at[1];
  if(!free)for(const i of [0,2])at[i]=Math.floor(at[i])+.5;
  return {at,dim:base.dim};
 }
 function showTrack(){
  d.outliner?.sync();
  const list=visible(d);
  track.innerHTML='<small>'+(selection.length>1?'已选 '+selection.length:'场景 '+d.stands.length)+'</small>'+list.map(a=>{
   const key=getID(a),ready=!!stand(key);
   return `<button data-entry="${esc(key)}" aria-pressed="${!teams.active()&&selection.includes(key)}" title="${esc(title(a))}${ready?'':' · 点地面放置'}" class="${ready?'':'pending'}">
    ${A.icon(a.uid?'box':'user')}<span class="cut">${esc(title(a))}</span>${ready?'':'<small>待放</small>'}</button>`;
  }).join('')+(!list.length?'<small>从左侧选择角色或道具</small>':'');
  for(const t of d.teams)track.insertAdjacentHTML('beforeend',`<button data-team-track="${esc(t.id)}" aria-pressed="${teams.active()&&t.id===teams.selected()}">${A.icon('users')}<span class="cut">${esc(t.name)}</span><small>${t.points.length} 人</small></button>`);
  if(teams.active())return;
  const note=$('space-current'),a=subject();
  note.textContent='';
  if(a&&!stand()&&selection.length===1){
   const label=document.createElement('b');label.textContent=title(a);
   note.append(label,C.isStageBlock(a)?' · 点方块表面或地面放置':' · 点地面放置');
  }else if(!a&&d.draft.labels?.some(v=>!stand(getID(v)))){
   note.textContent='未放置的图层保留在 2D 画布。';
  }
 }
 const coords=e=>{
  const r=view.getBoundingClientRect();
  return [(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height];
 };
 const blockParameters=(at=[0,0,0])=>{
  const p=stand()||(copyPreset?.id===id?copyPreset:null);
  return {at,id,dim:dim(),height:p?.height??2,heading:p?.heading??180,raise:p?.raise||0,cut:subject()?.blockCut||'full'};
 };
 const target=(e,xy=coords(e))=>{
  if(!d.frame)return null;
  const free=snap===e.shiftKey,block=C.isStageBlock(subject());
  const verify=hit=>hit&&(!block||!C.occupiedCell(blockParameters(hit.at),d.stands))?hit:null;
  if(!e.altKey){
   const blocks=d.hitBoxes?.filter(b=>!selection.includes(b.uid)&&C.isStageBlock(d.draft.labels.find(a=>a.uid===b.uid)))||[];
   const found=C.pickAt(blocks,...xy),p=found&&stand(found.uid);
   if(block){
    const next=blockParameters(),{cam,pic}=d.frame;
    if(p)return verify(C.blockNeighbour(cam,d.data.origin,...xy,p,next));
    const beside=C.worldNeighbour(pic,cam,d.data,...xy,next);
    if(beside)return verify(beside);
   }
   if(p){
    const hit=C.blockTop(p,d.draft.labels.find(a=>a.uid===p.id));
    if(free){
     const cam=d.frame.cam,at=C.unprojectPoint(cam,...xy,1),r=at.map((v,i)=>v-cam.pos[i]);
     const t=(hit.at[1]-d.data.origin[1]-cam.pos[1])/r[1];
     if(t>0&&Number.isFinite(t)){
      const max=p.height*.25;
      hit.offset=[0,2].map(i=>C.clamp(cam.pos[i]+t*r[i]+d.data.origin[i]-p.at[i],-max,max));
      hit.at[0]+=hit.offset[0];hit.at[2]+=hit.offset[1];
     }
    }
    return hit;
   }
  }
  const a=subject(),p=stand();
  let height=p?.height??(a?.uid?C.stageScale(a):1.84);
  if(C.isStageBlock(a))height*=a.blockCut==='lower'?.25:.5;
  return verify(C.sceneSupport(d.frame.pic,d.frame.cam,d.data,...xy,height,free));
 };
 function changeSelection(key,keys=key?[key]:[],tool=''){
  directId='';
  closeBuild();closeTeams();
  if(key!==id){A.cancelPlayer?.();expanded.clear();lookSections.clear();d.appearanceTab='skin';d.trimPart='all';d.particleFolds={};const panel=$('lens').closest('.space-inspector');if(panel)panel.scrollTop=0}
  d.nav?.release();id=key;selection=[...new Set(keys)];hover=null;d.pane='stage';
  mode=tool||(id&&!stand()?'place':mode==='adjust'&&id&&selection.length===1?'adjust':'select');view.style.cursor='';
  controls();showTrack();status(hint());
  Array.from(track.querySelectorAll('[data-entry]')).find(b=>b.dataset.entry===id)?.scrollIntoView({block:'nearest',inline:'nearest'});
  view.focus({preventScroll:true});
 }
 const canEdit=()=>!d.loading&&A.space===d;
 function remove(){
  if(builder.active())return;
  if(teams.active())return teams.remove();
  if(!id||!canEdit()||grab||pose.busy()||handles.busy())return;
  if(blocked()){explain();return}
  d.history?.flush();
  const keys=new Set(selection),pending=new Set(d.newIDs.filter(k=>keys.has(k)));
  C.blockDamage?.dropCracks?.(d,selection.map(prop=>({prop})));
  for(const child of d.stands)if(keys.has(child.on)){
   const base=stand(child.on);delete child.on;delete child.offset;
   if(base)child.at=base.at.slice();
  }
  for(const a of d.draft.labels){
   if(keys.has(a.gazeTarget))a.gazeTarget='';
   if(C.isParticle(a)){
    if(keys.has(a.particleFrom))a.particleFrom='';
    if(keys.has(a.particleTo))a.particleTo='';
   }
  }
  d.stands=d.stands.filter(p=>!keys.has(p.id));
  d.newIDs=d.newIDs.filter(k=>!pending.has(k));
  d.draft.actors=d.draft.actors.filter(a=>!pending.has(a.id));
  d.draft.labels=d.draft.labels.filter(a=>!pending.has(a.uid));
  d.draft.fx=d.draft.fx.filter(f=>!C.isSpot(f)||!pending.has(f.bind));
  C.layers.prune(d.draft);
  changeSelection(d.stands.at(-1)?.id||'');
  draw();d.history?.flush();
  status(pending.size===keys.size?'已移除 '+keys.size+' 项 · Ctrl+Z 撤销':'已取消站位，原有图层保留在 2D 画布');
 }
 function create(a){
  if(d.newIDs.includes(id)&&!stand())remove();
  if(a.uid)C.defaultMobGround(a);
  const list=a.uid?d.draft.labels:d.draft.actors,max=a.uid?120:32;
  if(list.length>=max||d.stands.length>=C.stageCapacity){status(a.uid?'独立元素已达 120 个。批量铺方块请使用搭建工具。':'最多可添加 32 个独立人物。');return false}
  d.history?.flush();
  list.push(a);id=getID(a);d.newIDs.push(id);changeSelection(id);
  status((C.isStageBlock(a)?'点地面或方块表面放置「':'点地面放置「')+title(a)+'」');return true;
 }
 function add(skin='steve'){
  const n=d.draft.actors.length;
  const a=C.blankActor(n?'actor-'+C.uid():'hero',n?'人物 '+(n+1):'主角',skin);
  a.pose='calm';a.rim=10;return create(a);
 }
 function place(hit,dragging=false){
  if(!hit){status('这里没有足够的落脚空间，请点地面或台阶。');return false}
  if(!id&&!add())return false;
  if(blocked()){explain();return false}
  let p=stand();const a=subject();if(!a)return false;
  if(dragging&&p&&p.dim===hit.dim&&p.on===hit.on&&p.at.every((n,i)=>n===hit.at[i]))return true;
  if(!p){
   if(d.stands.length>=C.stageCapacity){status('场景对象已满。批量铺方块请使用搭建工具。');return false}
   p={id,...hit,height:a.uid?C.stageScale(a):1.84,heading:a.resource?.startsWith('block/')?180:C.lookAtCamera(d.frame.cam,d.data.origin,hit),raise:a.uid?C.stageLift(a):0};
   if(!d.newIDs.includes(id)||pasted.has(a))C.placeFromLayer(a,p,d.frame.cam,d.data.origin);
   if(copyPreset?.id===id){const {heading,height,raise,tilt,poseAxes,projectile,legacyLift,groundShadow}=copyPreset;Object.assign(p,{heading,height,raise,tilt,poseAxes,projectile,legacyLift,groundShadow});copyPreset=null}
   d.stands.push(p);
  }else{p.at=hit.at;p.dim=hit.dim;p.on=hit.on;p.offset=hit.offset}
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
  if(!dragging){controls();showTrack();draw();status('已放置「'+title(a)+'」')}
  else{d.history.schedule();opts.live()}
  return true;
 }
 let crop='full',third=0;
 function frame(side,shot){
  const p=stand();if(!p||p.dim!==C.sceneDimension(d.data))return;
  if(!prior)prior=structuredClone(d.opt);
  if(shot)crop=shot;
  if(side!=null)third=side;
  const {x,width}=C.platformBounds(d.draft);
  C.frameStanding(d,p,x+width/2-640+third*width/6,crop);refresh();
 }
 function seed(){
  if(d.stands.length||!d.frame)return;
  const studio=d.id==='pose-grid';
  const hit=studio?{dim:dim(),at:[32.5,1,32.5]}:C.sceneSupport(d.frame.pic,d.frame.cam,d.data,623,573);
  if(hit&&add()&&place(hit)){
   if(studio){
    stand().heading=C.turn(stand().heading-32);prior=null;
    setTool('pose',true);refresh();return;
   }
   stand().heading=C.turn(stand().heading+19);mode='select';frame(0);prior=null;controls();
  }else refresh();
 }
 const groups={
  player:['玩家','user'],mob:['生物','users'],team:['人群','users'],block:['方块','box'],item:['道具','sticker'],particle:['粒子','sun']
 };
 const teams=C.setupTeamStudio(d,{...opts,shelf,track,markers,on,coords,status,dim,showTrack,category:()=>category,selectActor:changeSelection,leave:()=>setTool('select')});
 const builder=C.setupBlockBuilder(d,{view,draw,on,coords,markers,shelf,track,status,isShown,active:()=>mode==='build'&&d.pane==='stage',leave:()=>setTool('select')});
 const fixedBlocks=new Set(C.spatialChoices());
 function chooseBlock(k){
  if(!builder.active())openBuild();
  if(builder.active())builder.choose(k);
 }
 function closeBuild(){
  if(mode!=='build')return;
  mode='select';builder.exit();last='';browse();
 }
 function openBuild(anchor,action='add'){
  if(!canEdit()||grab||pose.busy()||handles.busy()||teams.busy()||builder.busy())return;
  if(mode==='place'&&d.newIDs.includes(id)&&!stand())remove();
  selectionRun++;closeTeams();d.nav.release();d.history.flush();
  d.pane='stage';category='block';mode='build';hover=null;last='';
  $('space-search').value='';builder.enter(anchor,action);
  browse();controls();showTrack();status(hint());view.focus({preventScroll:true});
 }
 on($('build-enter'),'click',()=>openBuild());
 on($('build-break'),'click',()=>openBuild(null,'erase'));
 on($('build-prop'),'click',()=>{setTool('select');status('请选择方块')});
 function closeTeams(){
  if(category!=='team')return;
  category='player';teams.resetMode();last='';browse();
 }
 function openTeams(key){
  if(!canEdit()||grab||pose.busy()||handles.busy()||teams.busy())return;
  closeBuild();
  if(mode==='place'&&d.newIDs.includes(id)&&!stand())remove();
  d.nav.release();d.history.flush();d.pane='stage';category='team';mode='select';hover=null;last='';
  $('space-search').value='';
  if(key||!teams.selected())teams.selectId(key);
  browse();controls();showTrack();status(teams.hint());view.focus({preventScroll:true});
 }
 let mobGroup='',particleGroup='',blockGroup='',itemGroup='',limits={},priorQuery='';
 function browse(){
  $('build-switch').hidden=category!=='block';
  builder.markMode();
  $('build-prop').setAttribute('aria-pressed',String(mode!=='build'));
  const building=mode==='build';
  $('space-search').placeholder=building?'搜索搭建材质、拼音或 ID':'跨分类搜名称、拼音或 ID';
  $('space-categories').innerHTML=`<div class="bar">${Object.entries(groups).map(([key,[name]])=>`<button data-shelf="${key}" aria-pressed="${category===key}">${name}</button>`).join('')}</div>`;
  if(category==='team'){teams.palette();return}
  const q=$('space-search').value.trim(),stamp=category+'|'+q;
  if(stamp!==priorQuery){limits={};priorQuery=stamp}
  const data={},catalog=C.searchLibrary();
  const facet={item:itemGroup,block:blockGroup};
  const resources=(key,ids)=>{
   const filter=q?'':facet[key];
   const rows=ids.map(C.searchResource).filter(d=>!filter||C.assetFacet(d)===filter);
   return C.findElements(rows,q).map(d=>[d.id,d.name,key==='block'?(building||!fixedBlocks.has(d.id)?'build-block':'platform-block'):'item',key==='block'?d.id.slice(6):null]);
  };
  if(q&&!building||category==='player')data.player=C.findNamed(C.skinStyles,q).map(s=>[s.id,s.name,'pick-skin']);
  if(q&&!building||category==='mob')data.mob=C.mobFilter(q?'':mobGroup,q).filter(C.mobAvailable).map(k=>[k,C.mobs[k][0],'label']);
  if(q&&!building||category==='particle')data.particle=C.particleRows(q?'':particleGroup,q).map(el=>[el.id,el.name,'label']);
  if(q||category==='block')data.block=resources('block',building||q?builder.materials:C.spatialChoices());
  if(q&&!building||category==='item'){
   data.item=resources('item',C.paletteItems.filter(k=>k.startsWith('item/')));
   if(itemGroup==='panels'||q){
    const list=C.labels.filter(row=>row.type==='game-ui');
    const found=C.findElements(list,/^(悬浮(界面)?|游戏界面|ui|gui|背包|inventory)$/i.test(q)?'':q);
    data.item.unshift(...found.map(r=>[r.id,r.name,'label']));
   }
   const crystal=catalog.byId.get('floating-crystal');
   if(!itemGroup||q)if(crystal&&C.findElements([crystal],q).length)data.item.unshift([crystal.id,crystal.name,'label']);
  }
  const section=(key,rows)=>{
   const n=limits[key]||({particle:160,mob:120}[key]||72);
   const quick=key==='player'?'<button type="button" class="flat" data-edit-player>换当前皮肤</button>':'';
   return A.section((key==='player'?'添加玩家':groups[key][0])+' · '+rows.length,quick)+`<div class="shelf-grid">${rows.slice(0,n).map(([val,name,type,pic])=>
    `<button class="tile" data-kind="${key}" data-add="${esc(val)}" title="${type==='build-block'?'用来搭建':'放入场景'} · ${esc(name)}">${A.thumb(type,pic||val,116,116)}<span class="cut">${esc(name)}</span></button>`).join('')}</div>`+
    (rows.length>n?`<button class="wide shelf-next" type="button" data-shelf-more="${key}">显示更多${groups[key][0]} · 还有 ${rows.length-n} 项</button>`:'');
  };
  const sections=Object.entries(data).filter(([,a])=>a.length);
  if(q){
   const score=([key,rows])=>{
    const [id,name]=rows[0],t=C.searchKey(q);
    return (t===C.searchKey(name)||t===C.searchKey(id.replace(/^(mob-|particle-|block\/|item\/)/,''))?100:0)+(key===category?1:0);
   };
   sections.sort((a,b)=>score(b)-score(a));
  }
  const html=sections.map(([k,rows])=>section(k,rows)).join('');
  const asset=category==='item'||category==='block',title=groups[category][0];
  let picker='';
  if(q)picker=`<button type="button" data-shelf-clear class="wide shelf-clear">${building?'搭建材质':'跨分类搜索'} · 清除${A.icon('close')}</button>`;
  else if(category==='particle')picker=A.particleFilter(particleGroup);
  else if(asset||category==='mob'){
   const opts=asset?Object.fromEntries(C.facetOptions(category==='item'?'物品图标':'方块贴图').map(k=>[k,k||'全部'+title])):{'':'全部生物',...C.mobGroups};
   if(category==='item')opts.panels=C.i18n.english?'Floating panels':'悬浮界面';
   picker=`<label class="mob-cat">分类<select aria-label="${title}分类" id="space-${category}-group">${A.option(opts,asset?facet[category]:mobGroup)}</select></label>`;
  }
  if(!q&&category==='item'){
   picker+='<div class="line stage-plane-tools"><button data-panel-picker aria-pressed="'+(itemGroup==='panels')+'">'+A.icon('screen')+
    (C.i18n.english?'Floating UI':'悬浮界面')+'</button><button data-panel-image>'+A.icon('image')+(C.i18n.english?'Image':'导入图片')+'</button></div>';
  }
  if(!q&&!building&&d.id!=='pose-grid'){
   const use=d.draft.frame?.anchors.some(p=>!p.hidden)&&!d.stands.length;
   const image=category==='item'?'':'<button data-panel-image>'+A.icon('image')+L3('导入图片','Add image')+'</button>';
   picker='<div class="line stage-plane-tools">'+image+
    '<button data-layout-import>'+A.icon('folder')+L3('导入布景','Import layout')+'</button></div>'+
    (use?'<button class="wide" data-layout-place>'+A.icon('camera')+L3('放置当前布景','Place layout')+'</button>':'')+picker;
  }
  shelf.innerHTML=picker+(html||A.blank('没有匹配的素材'));
  const select=shelf.querySelector('.mob-cat select');
  if(select)select.onchange=()=>{
   if(category==='particle')particleGroup=select.value;
   if(category==='mob')mobGroup=select.value;
   if(category==='item')itemGroup=select.value;
   if(category==='block')blockGroup=select.value;
   limits={};browse();
  };
  shelf.scrollTop=0;A.previews(shelf);if(building)builder.mark();
 }
 on($('space-categories'),'click',e=>{
  const key=e.target.closest('[data-shelf]')?.dataset.shelf;if(!key)return;
  if(key==='team'){openTeams();return}
  if(key==='block'){openBuild();return}
  const reset=category==='team'||mode==='build';closeTeams();closeBuild();category=key;$('space-search').value='';browse();
  if(reset){controls();showTrack();status(hint())}
 });
 on($('space-search'),'input',browse);
 on(shelf,'click',e=>{
  if(e.target.closest('[data-layout-import]')){importLayout();return}
  if(e.target.closest('[data-layout-place]')){
   const hit=layoutTarget();
   if(!hit)return status(L3('请在地面右键放置。','Right-click the ground to place.'));
   try{addLayout(d.draft,hit,true);browse()}catch(err){A.warn(err)}
   return;
  }
  if(e.target.closest('[data-panel-picker]')){
   itemGroup=itemGroup==='panels'?'':'panels';limits={};browse();return;
  }
  if(e.target.closest('[data-panel-image]')&&canEdit()){choosePicture();return}
  if(e.target.closest('[data-edit-player]')){
   if(!canEdit())return;
   if(!subject()||subject().uid||selection.length!==1||teams.active()){status('先选中一位玩家，再换皮肤。');return}
   if(d.pane!=='stage')changeSelection(id);
   openWardrobe('skin');return;
  }
  if(e.target.closest('[data-shelf-clear]')){$('space-search').value='';browse();$('space-search').focus();return}
  const more=e.target.closest('[data-shelf-more]')?.dataset.shelfMore;
  if(more){
   const last=shelf.scrollTop;limits[more]=(limits[more]||72)+72;browse();shelf.scrollTop=last;return;
  }
  const tile=e.target.closest('[data-add]');if(!tile||!canEdit())return;
  const {kind,add:key}=tile.dataset,run=++selectionRun;
  if(kind==='block'&&(mode==='build'||!fixedBlocks.has(key))){chooseBlock(key.slice(6));return}
  if(kind==='player'){add(key);return}
  if(C.byLabel[key]?.type==='game-ui'){
   const layer=C.labelLayer(key,{floatPanel:C.floatPlanes.make('flat')});
   C.gameUI.prepare([layer]).then(()=>{
    if(A.space===d&&run===selectionRun&&canEdit())create(layer);
   }).catch(A.warn);
   return;
  }
  if(kind==='mob'||kind==='particle'||key==='floating-crystal'){create(C.labelLayer(key));return}
  C.prepareItems([key]).then(()=>{
   if(canEdit()&&run===selectionRun)create(C.labelLayer('resource-icon',{resource:key,solid:true}));
  }).catch(A.warn);
 });
 on(track,'click',e=>{
  const team=e.target.closest('[data-team-track]')?.dataset.teamTrack;
  if(team){openTeams(team);return}
  const key=e.target.closest('[data-entry]')?.dataset.entry;
  if(!key||!canEdit())return;
  if(addKeys(e)&&stand(key)){toggle(key);return}
  changeSelection(key);
 });
 function toggle(key){
  const ids=selection.filter(k=>stand(k));
  if(ids.includes(key))ids.splice(ids.indexOf(key),1);else ids.push(key);
  mode='select';changeSelection(ids.at(-1)||'',ids);
 }
 on(view,'pointermove',e=>{
  if(d.pane!=='stage'||d.loading||mode==='build'||pose.move(e))return;
  if(grab&&e.pointerId===grab.pointer){
   if(grab.axis){moveAxis(grab,e);return}
   if(!grab.moving&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<4)return;
   grab.moving=true;
   if(grab.marquee){grab.marquee.draw(...coords(e));return}
   const pos=coords(e),base=grab.stands.find(p=>p.id===id);
   if(!base)return;
   let hit=grab.air?airMove(grab.air,pos,base,snap===e.shiftKey):target(e,[pos[0]+grab.dx,pos[1]+grab.dy]);
   if(!hit&&!grab.air&&(pos[0]+grab.dx<0||pos[0]+grab.dx>=1280||pos[1]+grab.dy<0||pos[1]+grab.dy>=720)){
    // The support point just left the viewport. Continue from the last
    // valid contact without projecting through missing terrain pixels.
    const prior=grab.last||grab.start;
    grab.air=airPlane(stand(),prior,d.frame.cam);
    if(grab.air)grab.origin=structuredClone(stand());
   }
   if(grab.air&&grab.origin)hit=airMove(grab.air,pos,grab.origin,snap===e.shiftKey);
   if(hit){
    grab.last=pos;
    shift(hit.at.map((v,i)=>v-base.at[i]),grab.stands,hit);
    hover=null;opts.live();
   }
   return;
  }
  if(e.buttons)return;
  hover=mode==='place'?target(e):null;
  const ring=mode==='select'&&modelTurn.hit(coords(e));
  modelTurn.hover(ring);
  if(mode==='select')view.style.cursor=ring?'crosshair':C.pickAt(d.hitBoxes||[],...coords(e))?'grab':'default';
  else if(mode!=='pose')view.style.cursor='';
  paint();
 });
 on(view,'pointerleave',()=>{if(!modelTurn.busy())modelTurn.hover(null);hover=null;paint()});
 on(view,'pointerdown',e=>{
  if(d.picking&&d.pane==='camera'&&e.button===0&&e.isPrimary&&!d.loading){
   e.preventDefault();e.stopImmediatePropagation();view.focus({preventScroll:true});d.history?.flush();
   if(!C.pickFocus(d,...coords(e))){status('请选择人物或方块对焦');return}
   controls();draw();d.history?.flush();A.revealFocus();
   status(d.focus.mode==='subject'?'跟随目标对焦':'焦点已锁定');return;
  }
  if(d.pane!=='stage'||mode==='build'||e.button!==0||!e.isPrimary||d.loading||grab)return;
  e.preventDefault();e.stopImmediatePropagation();view.focus({preventScroll:true});
  d.nav.release();d.history?.flush();
  const xy=coords(e),found=C.pickAt(d.hitBoxes||[],...xy);
  const ring=mode==='select'&&modelTurn.hit(xy);
  if(ring&&!e.altKey&&(!found||found.uid===id)){modelTurn.down(e,ring,found?xy:null);return}
  if(mode==='pose'){
   if(found&&found.uid!==id&&addKeys(e)){toggle(found.uid);return}
   if(found&&found.uid!==id){
    changeSelection(found.uid);selectLimb(xy);return;
   }
   if(pose.down(e))return;
   if(found&&creature())selectLimb(xy);
   return;
  }
  if(mode==='place'){
   const hit=target(e);
   if(!hit){status(C.isStageBlock(subject())?'这里已被占用或没有着点，请点另一个方块面':'这里没有合适的落点，请点击地面或台阶');return}
   if(place(hit)){mode='select';selection=[id];showTrack();controls();d.history.flush()}
   return;
  }
  if(!found){const t=d.teamHits?.at(...xy);if(t){openTeams(t.id);return}}
  if(found&&addKeys(e)){toggle(found.uid);return}
  if(found){
   const ids=selection.includes(found.uid)?selection:[found.uid];
   changeSelection(found.uid,ids);
   if(blocked()){explain();return}
   const anchor=stand(),p=project(anchor.at,d.frame.cam);
   const floating=!!anchor.raise||p.forward<.025||p.x<0||p.x>=1280||p.y<0||p.y>=720;
   const air=mode==='adjust'||floating||e.altKey?airPlane(anchor,xy,d.frame.cam,mode==='adjust'||e.altKey):null;
   grab={dx:p.x-xy[0],dy:p.y-xy[1],stands:structuredClone(d.stands),air,start:xy,
    limb:mode!=='adjust'&&!e.altKey&&selection.length===1&&(poseModel(subject())||canPoseSubject(subject()))?id:null};
   view.style.cursor='grabbing';status(air?(air.screen?'沿画面移动 · Esc 取消':'保持高度移动 · Alt 拖动可上下调整'):'已选中 '+(selection.length>1?selection.length+' 项':'「'+title(subject())+'」'));
  }else grab={marquee:A.marquee(view.parentElement,xy),original:addKeys(e)?[...selection]:[]};
  Object.assign(grab,{pointer:e.pointerId,x:e.clientX,y:e.clientY});
  view.setPointerCapture(e.pointerId);
 });
 function finishGrab(e,cancel=false){
  if(e&&pose.end(e))return;
  if(!grab||e&&grab.pointer!==e.pointerId)return;
  const start=grab;grab=null;
  if(view.hasPointerCapture(start.pointer))view.releasePointerCapture(start.pointer);
  view.style.cursor='';
  if(start.axis){endAxis(start,cancel);return}
  if(start.marquee){
   const hits=start.marquee.finish(d.hitBoxes||[],cancel);
   if(!cancel){
    const ids=[...new Set([...start.original,...hits])];
    changeSelection(ids.at(-1)||'',ids);
    status(ids.length?'已选中 '+ids.length+' 项':hint());
   }
   return;
  }
  if(start.moving){
   if(cancel)d.stands=start.stands;
   controls();draw();d.history.flush();status(cancel?'已取消移动':'已移动 · '+label(stand()));
  }else if(!cancel&&e?.type==='pointerup'&&start.limb===id&&e.pointerType!=='touch'){
   // A finger selects the subject first. Keep it under the second tap.
   selectLimb(start.start);
  }
 }
 for(const key of ['pointerup','pointercancel','lostpointercapture'])on(view,key,e=>finishGrab(e,key==='pointercancel'));
 const ground=Symbol('ground');
 C.touchMenu(view,e=>{
  if(d.pane!=='stage'||!['select','adjust','pose'].includes(mode)||grab||d.loading||d.performing||d.picking||!d.frame)return;
  return C.pickAt(d.hitBoxes||[],...coords(e))?.uid??(mode==='select'?ground:null);
 },(e,key)=>{
  if(A.space!==d||d.loading||d.performing||d.picking||d.pane!=='stage'||document.querySelector('dialog[open]'))return;
  if(key!==ground){
   if(A.playerCommands?.(key)?.length)A.playerMenu(e,key);
   else d.outliner?.context(e,key);
   return;
  }
  const spot=d.staging?.contextPicture(e);
  if(spot)A.openPictureMenu(e,spot,d);
 },controller.signal);
 on(view,'dblclick',e=>{
  if(d.pane!=='stage'||d.loading||mode!=='select')return;
  const hit=C.pickAt(d.hitBoxes||[],...coords(e));
  const screen=hit&&d.draft.labels.find(v=>v.uid===hit.uid&&v.gui);
  if(screen){changeSelection(screen.uid);A.editGameUI(d,screen);return}
  if(hit?.kind==='actor'||d.draft.labels.some(v=>hit&&v.uid===hit.uid&&(Object.hasOwn(C.mobs,v.id)||v.id==='atlas-model'&&v.cuboids?.rig))){changeSelection(hit.uid);setTool('pose')}
 });
 on($('lens'),'change',e=>{
  if(e.target.dataset.coord===undefined||!stand()||!canEdit())return;
  const index=Number(e.target.dataset.coord),v=e.target.valueAsNumber;
  if(!Number.isFinite(v)||Math.abs(v)>59999999){e.target.value=+position(stand())[index].toFixed(3);return}
  const delta=[0,0,0];delta[index]=v-position(stand())[index];
  adjust(delta);
 });
 const click=(id,fn)=>{const el=$(id);if(el)el.onclick=()=>{if(d.loading)return;d.history?.flush();fn();controls();draw();view.focus({preventScroll:true})}};
 const asOptions=list=>Object.fromEntries(list.map(a=>[a.id,a.name]));
 const skins=()=>asOptions(C.skinStyles);
 function outfit(a){
  if(!a||a.uid)return '';
  const hands=['right','left'].map(side=>{
   const key=a[side],h=a.hands[side],name=side==='right'?'右手':'左手';
   const title=key==='none'?'空手':key==='item/mace'&&h.amethyst3d?'紫晶重锤':h.cuboids?'立体模型':key.startsWith('file-')?'本地物品':C.propNames[key]||C.resourceName(key);
   return `<button data-action="hand" data-val="${side}" title="更换${name}物品 · ${esc(title)}"><small>${name}</small><span class="cut">${esc(title)}</span>${A.icon('next')}</button>`;
  }).join(A.swapButton(a,true));
  return '<div class="stage-hands">'+hands+'</div>';
 }
 const expanded=new Set(),modelFolds=new Set();
 function group(key,name,content){
  return `<details class="stage-group" data-section="${key}" ${expanded.has(key)?'open':''}><summary>${name}</summary>${content}</details>`;
 }
 function objectBar(a,p,options,canEditPose){
  // The outliner already selects placed subjects. Keep the picker available
  // for waiting subjects, other dimensions and a collapsed outliner.
  const ready=p&&options.every(x=>stand(getID(x))?.dim===C.sceneDimension(d.data));
  const button=(key,glyph,name)=>`<button type="button" id="stand-${key}" title="${name}" aria-label="${name}">${A.icon(glyph)}</button>`;
  const names=options.map(x=>`<option value="${esc(getID(x))}" ${id===getID(x)?'selected':''}>${esc(title(x))}${stand(getID(x))?'':' · 待放置'}</option>`);
  const detach=d.newIDs.includes(id);
  const key=a?C.sceneTitle(d,a):'';
  return `<div class="stand-object${ready?' all-placed':''}">
   ${ready?`<strong class="cut" title="${esc(key)}">${esc(key)}</strong>`:''}
   <select id="stand-person" aria-label="布景对象" title="切换布景对象">${id?'':'<option value="">选择对象</option>'}${names.join('')}</select>
   ${canEditPose?'<button type="button" id="stand-pose" data-action="pose-studio">'+A.icon('bone')+(C.i18n.english?'3D Pose studio':'3D 动作编排')+'</button>':''}
   ${a?.uid?'':button('new','plus','新增玩家')}
   ${a?button('copy','copy','复制放置'):''}
   ${a&&(p||detach)?button('detach',detach?'trash':'undo',detach?'从场景移除':'移回 2D 画布'):''}
  </div>`;
 }
 function framing(){
  return group('framing','快速构图',
   '<div class="stage-compose"><button id="stand-third" title="主体居左，右侧留白">靠左</button><button id="stand-frame" title="将主体居中">居中</button><button id="stand-right" title="主体居右，左侧留白">靠右</button></div>'+
   '<div class="line stage-shots"><button id="stand-full">全身</button><button id="stand-medium">半身</button><button id="stand-close">特写</button></div>'+
   (prior?'<button id="stand-back" class="wide" title="返回选构图前的机位">还原机位</button>':''));
 }
 // Do not build the skin gallery while navigating a scene with a closed
 // inspector. Only the pane that is open owns live input and previews.
 const lookSections=new Set();
 function wardrobe(a){
  const title=a.player||C.skinStyles.find(k=>k.id===a.skin)?.name||'本机皮肤';
  return group('appearance','皮肤、装备与纹饰 <small class="cut">'+esc(title)+'</small>',
   '<div data-stage-appearance></div>');
 }
 function fillWardrobe(){
  const a=subject(),root=$('lens').querySelector('[data-stage-appearance]');
  if(!root||!a||a.uid||!root.closest('details').open)return;
  const tab=d.appearanceTab||'skin';
  root.innerHTML='<div class="bar look-tabs" role="group" aria-label="角色外观">'+
   [['skin','皮肤'],['gear','装备'],['trim','纹饰']].map(([key,name])=>
    '<button type="button" data-look-tab="'+key+'" aria-pressed="'+(key===tab)+'">'+name+'</button>').join('')+'</div>'+
   (tab==='skin'?choice('快速切换','skin',{[a.skin]:a.player||'本机皮肤',...skins()},a.skin):'')+
   A.playerPanel(a,tab,d);
  for(const item of root.querySelectorAll('details[data-id]')){
   item.open=lookSections.has(item.dataset.id);
   item.ontoggle=()=>{if(item.isConnected)lookSections[item.open?'add':'delete'](item.dataset.id)};
  }
  A.previews(root);
 }
 function openWardrobe(tab='skin'){
  const node=$('lens').querySelector('[data-section="appearance"]');
  if(!node||!canEdit()||!['skin','gear','trim'].includes(tab))return;
  d.appearanceTab=tab;expanded.add('appearance');node.open=true;fillWardrobe();
  node.querySelector('[data-look-tab="'+tab+'"]')?.focus({preventScroll:true});
  node.scrollIntoView({block:'start'});
 }
 on($('lens'),'click',e=>{
  const tab=e.target.closest('[data-look-tab]')?.dataset.lookTab;
  if(tab)openWardrobe(tab);
 });
 // A gesture is one undo step. Rebuild fields on commit, so pointer
 // capture and typing survive the intermediate previews.
 let editingLook=null;
 function wearInput(e){
  const el=e.target,path=el.dataset.wear,a=subject();
  if(!canEdit()||!a||a.uid||!path||!path.startsWith('a.')||!el.isConnected)return;
  const done=e.type==='change',parts=path.split('.').slice(1),key=parts.pop();
  const dest=parts.reduce((v,k)=>Object.hasOwn(v,k)?v[k]:null,a);
  // A new player and older projects omit these optional properties.
  const optional=dest===a&&['armorOnly','shield','headOverlay'].includes(key)||
   (dest===a.hands.right||dest===a.hands.left)&&['amethyst3d','crystal3d','crystalPhase','coverFx'].includes(key);
  if(!dest||!Object.hasOwn(dest,key)&&!optional)return;
  let value=el.type==='checkbox'?el.checked:el.value;
  if(el.type==='number'||el.type==='range'){
   if(value===''||!Number.isFinite(+value)){if(done){el.value=dest[key];editingLook=null}return}
   const step=+el.step||1;
   value=+C.clamp(Math.round(+value/step)*step,+el.min,+el.max).toFixed(3);
   A.synchronise(el,value);
  }else if(el.type==='text')value=value.replace(/[<>]/g,'').slice(0,el.maxLength);
  if(editingLook!==el){d.history.flush();editingLook=el}
  if(key==='trim'||key==='trimColor')C.setTrim(a,parts[1]||'all',key,value);
  else dest[key]=value;
  if(parts[0]==='hands'){
   if(key==='coverFx')C.perform.tintHand(dest,value);
   if(key==='glint')delete dest.fxGlint;
   if(key==='auto'&&value)C.fitHand(a,parts[1]);
   if(['pitch','yaw','roll','scale','x','y','z'].includes(key))dest.auto=false;
  }
  if(done){
   editingLook=null;
   const keep=A.keepDesk($('lens').closest('.space-inspector'));
   controls();showTrack();d.history.flush();keep();
  }
  draw();
 }
 on($('lens'),'input',wearInput);
 on($('lens'),'change',e=>{
  if(e.target.dataset.list==='stage-trim-part'){
   d.trimPart=e.target.value;fillWardrobe();return;
  }
  wearInput(e);
 });
 function grip(a){
  if(!a||a.uid)return '';
  return ['right','left'].map(side=>{
   if(!a[side]||a[side]==='none')return '';
   const key='hand-'+side,fx=C.perform.itemEffect(a[side]);
   const english=C.i18n.english;
   const effect=(fx?.label||(english?'Enchantment':'附魔'));
   const hand=english?(side==='right'?'Right hand':'Left hand'):(side==='right'?'右手':'左手');
   const value=fx?.options[C.perform.handEffect(a,side)];
   const selected=value&&C.perform.handEffect(a,side)!=='none'?value:english?'Grip':'微调握持';
   return group(key,A.effectBadge(fx,a[side])+esc(hand+' · '+effect)+'<small class="cut">'+esc(selected)+'</small>',
    '<div data-hand-settings="'+side+'">'+(expanded.has(key)?A.handControls(a,side,d):'')+'</div>');
  }).join('');
 }
 let handTarget='';
 const handActors=()=>visible(d).filter(actor=>!actor.uid&&d.stands.some(p=>p.id===actor.id&&p.dim===dim()));
 function handTools(){
  const people=handActors();
  if(!people.length)return '';
  const en=C.i18n.english;
  const target=people.find(a=>a.id===handTarget)||people[0];
  const picker=people.length>1?`<select id="hand-person" aria-label="${en?'Player':'选择玩家'}">${
   A.option(Object.fromEntries(people.map(a=>[a.id,title(a)])),target.id)}</select>`:'';
  return picker+`<div class="line stage-plane-tools">
   <button id="place-left">${en?'At left hand':'放到左手边'}</button><button id="place-right">${en?'At right hand':'放到右手边'}</button></div>`;
 }
 function nearHand(side){
  if(!canEdit()||!C.isScenePanel(subject())||blocked())return;
  const players=handActors(),hero=players.find(a=>a.id===handTarget)||players[0];
  if(!hero)return;
  const actor=d.stands.find(p=>p.id===hero.id),camera=cam();
  const anchor=C.stageAttachment(d.draft,{stage:d.stands,cam:camera,origin:d.data.origin,dimension:dim()},hero.id,side);
  if(!anchor)return;
  const sign=side==='right'?-1:1,h=actor.height;
  const [right,,front]=C.stageBasis(actor,camera.java);
  const shift=anchor.map((n,i)=>n+(sign*.125*right[i]+.18*front[i])*h);
  const raise=C.clamp(shift[1]-actor.at[1]+h*.055,-8,48);
  const at=[shift[0],shift[1]+h*.055-raise,shift[2]];
  d.history.flush();
  if(!stand()&&!place({at,dim:dim()},true))return;
  const p=stand();
  delete p.on;delete p.offset;
  Object.assign(p,{at,dim:dim(),height:C.clamp(h*.56,.3,16),raise,tilt:-9,
   heading:C.turn(C.lookAtCamera(camera,d.data.origin,{at})+sign*24)});
  subject().angle=sign*13;
  mode='select';selection=[id];stack();controls();showTrack();draw();d.history.flush();
  status(C.i18n.english?'Placed beside hand':'已放到手边');
 }
 function planeStyle(a){
  return a.floatPanel??={...C.floatPlanes.make('flat'),mix:0,glow:0,rim:0,sheen:0};
 }
 function styling(a,maker){
  if(!a)return '';
  if(C.isScenePanel(a)){
   const L=(zh,en)=>C.i18n.english?en:zh,o=a.floatPanel;
   return (a.id==='file'&&!a.pixelArt?'<button id="stand-replace" class="wide" '+(locked(id)?'disabled':'')+'>'+A.icon('image')+L('替换图片','Replace image')+'</button>':'')+
    (a.gui?'<button id="stand-gui" class="wide">'+A.icon('screen')+L('编辑界面与槽位','Edit panel')+'</button>':'')+
    (locked(id)?'':handTools())+(stand()?group('screen-style',L('悬浮界面','Floating panel'),
     maker(L('不透明度 (%)','Opacity (%)'),'stand-ui-alpha',0,100,a.opacity)+
     (o?.glass!=null?maker(L('透出背景 (%)','Show backdrop (%)'),'stand-ui-glass',0,100,o.glass):'')+
     maker(L('染色 (%)','Tint (%)'),'stand-ui-mix',0,100,o?.mix||0)+
     maker(L('边缘发光 (%)','Glow (%)'),'stand-ui-glow',0,100,o?.glow||0)+
     maker(L('边框 (%)','Rim (%)'),'stand-ui-rim',0,100,o?.rim||0)+
     maker(L('表面反光 (%)','Reflection (%)'),'stand-ui-sheen',0,100,o?.sheen||0)+
     '<label class="line">'+L('玻璃颜色','Glass colour')+'<input type="color" data-setting="planeTint" value="'+(o?.tint||'#9cdfff')+'"></label>'):'');
  }
  if(a.id==='atlas-model'&&a.cuboids?.bb)return locked(id)?'':A.btn('bb-materials','编辑模型贴图','paint','','wide');
  if(C.isParticle(a))return A.particlePanel(a,d);
  if(C.isStageBlock(a)){
   return choice('方块形状','blockCut',C.blockCuts,a.blockCut||'full')+A.note('点地面或方块表面放置相邻方块。用「复制放置」继续搭建。站在方块上的角色会一起移动。');
  }
  if(Object.hasOwn(C.mobs,a.id)){
   const looks=C.mobLooks(a.id),p=stand(),head=C.mobHasHead(a.id,a.mobPose);
   const slider=(key,name,min,max)=>maker(name,'stand-mob-'+key,min,max,a[key]??C.flightDefaults[a.id]?.[key]??C.mobDefaults[key]);
   const dials=opts=>Object.entries(opts).map(([k,[title,lo,hi]])=>slider(k,title,lo,hi)).join('');
   const target=choice('看向','gazeTarget',C.gazeChoices(d,a),a.gazeTarget||'');
   return (p?'<button type="button" class="wide" id="mob-direct">'+A.icon('move')+(mode==='pose'?'完成摆姿':'画面摆姿')+'</button>':'')+
    A.btn('skin-studio',C.i18n.english?'Appearance & expressions':'外形与表情','paint','mob','wide')+
    (a.id==='mob-warden'&&p?A.btn('attached-particle','添加音波攻击','sun','sonic_boom','wide'):'')+
    (Object.keys(looks).length>1?choice('外观','mobLook',looks,a.mobLook):'')+
    choice('动作','mobPose',C.mobMoves(a.id),a.mobPose)+
    ((C.phaseControls(a.mobPose)||a.id==='mob-ender-dragon')?slider('phase','动作进度 (%)',0,100):'')+
    (head?group('mob-head','头部与视线',(p?target:'')+(p&&a.gazeTarget?A.note('跟随目标。改回手动可以单独转头。'):
     slider('headTurn','转头 (°)',-95,95)+slider('headNod','抬头与低头 (°)',-65,65))):'')+
    (a.id==='mob-ender-dragon'?group('mob-pose','双翼、颈部和尾巴',dials(C.dragonDials)):'')+
    group('mob-light','状态与受光',choice('状态','mobState',C.mobStates(a.id),a.mobState)+
     (a.mobState!=='idle'?slider('mobTint','变色强度 (%)',0,100):'')+
     slider('exposure','亮度 (%)',20,200)+slider('mobLight','受光 (%)',0,160)+slider('mobGlow','自发光 (%)',0,200)+
     (Object.hasOwn(C.eyeLayers,a.id)?slider('eyeLight','眼睛发光 (%)',0,180):'')+
     choice('参与投影','mobCast',{yes:'开启',no:'关闭'},a.mobCast===false?'no':'yes'));
  }
  return '';
 }
 function change(e){
  const k=e.target.dataset.setting,v=e.target.value,a=subject();if(!k||!a||!canEdit())return;
  d.history.flush();
  if(k==='planeTint'&&C.isScenePanel(a))planeStyle(a).tint=v;
  else if(C.isParticle(a)&&k.startsWith('particle'))C.particleEdit(a,k,k==='particleTile'?+v:v);
  else if(k==='pose'){C.pickPose(a,v,false);A.seenPose(v)}
  else if(k==='skin')return A.run('pick-skin',v);
  else if(['hurt','hurtArmor','mobCast','dying','deathRed','deathArmor'].includes(k))a[k]=v==='yes';
  else a[k]=v;
  const keep=A.keepDesk($('lens').closest('.space-inspector'));
  stack();controls();draw();keep();
 }
 on($('lens'),'change',change);
 browse();showTrack();
 return {
  paint,seed,remove,key:keys,hint,ids:()=>selection.slice(),mode:()=>mode,
  cancelTouch(){modelTurn.cancel();finishGrab(null,true)},turning:modelTurn.busy,
  busy:()=>!!grab||modelTurn.busy()||pose.busy()||handles.busy()||teams.busy()||builder.busy(),close(){guide.remove();strip?.remove();A.cancelPlayer?.();builder.close();teams.close();pose.destroy();handles.destroy();controller.abort()},id:()=>id,
  openBuild,chooseBlock,buildWheel:builder.wheel,
  layoutMenu,layoutCommands,
  contextPicture(e){
   if(d.pane!=='stage'||!['select','pose','adjust'].includes(mode)||grab||d.loading||d.performing||d.picking)return;
   const key=C.pickAt(d.hitBoxes||[],...coords(e))?.uid;
   if(key&&A.pictureCommands(key,d).length)return key;
   if(!key&&!layoutBusy()&&mode==='select')return C.sceneSupport(d.frame.pic,d.frame.cam,d.data,...coords(e),1.84,snap===e.shiftKey);
  },
  team:()=>teams.active()?teams.selected():null,openTeams,openWardrobe,
  choose:changeSelection,poseCreature:()=>setTool('pose',true),modelBone:modelTurn.bone,refreshTree:showTrack,frame:()=>frame(0,'full'),
  followHand(){
   // keepDesk captures open sections synchronously before rebuilding the
   // inspector. Follow the held item there as well as in the stored folds.
   const left=$('lens').querySelector('[data-section="hand-left"]');
   const right=$('lens').querySelector('[data-section="hand-right"]');
   if(!!left?.open===!!right?.open)return;
   const next=left?.open?'hand-right':'hand-left';
   expanded.delete(left?.open?'hand-left':'hand-right');
   expanded.add(next);
   for(const el of [left,right])if(el)el.open=el.dataset.section===next;
  },
  addCharacter(a){if(!canEdit()||teams.active())return false;return create(a)},
  stopTransform(){if(mode==='place'&&stand())mode='select';last=''},
  addLayer:layer=>create(layer),addPlayer:add,
  attachParticle(layer){
   const p=stand();
   if(!p||!canEdit()||!create(layer))return;
   if(place({dim:p.dim,at:p.at.slice()})){
    selection=[id];mode='select';controls();showTrack();d.history.flush();
    status('已跟随角色 · 在「发射位置与目标」里可更改绑定');
   }
  },
  sample:on=>on?opts.live():draw(),
  update(){
   const keep=A.keepDesk($('lens').closest('.space-inspector'));
   controls();draw();showTrack();d.history.schedule();keep();
   if(!$('lens').contains(document.activeElement))view.focus({preventScroll:true});
  },
  select(v,keys,team,hadTeams){
   if(category==='team'){
    const exists=d.teams.some(t=>t.id===teams.selected());
    if(!exists||team&&!hadTeams.has(team))teams.resume(team);
   }
   const ids=new Set(visible(d).map(getID)),stay=ids.has(id);
   selection=(stay?selection:keys||[]).filter(k=>ids.has(k));
   if(!stay)id=ids.has(v)?v:selection[0]||'';
   if(id&&!selection.includes(id))selection.push(id);
   if(mode!=='build'&&(!stay||mode==='pose'&&(!stand()||!canPoseSubject(subject()))||mode==='place'&&stand()&&!copyPreset))mode=id&&!stand()?'place':'select';
   hover=null;last='';showTrack()
  },
  show(maker){
   if(builder.active()){builder.show();return}
   if(teams.active()){teams.show();return}
   const options=visible(d),p=stand(),a=subject(),mob=a?.uid;
   const imported=a?.id==='atlas-model';
   const throwable=!!(a?.id==='resource-icon'&&C.flightItem(a.resource));
   const project=throwable?'<button type="button" class="wide" id="stand-flight" aria-pressed="'+!!p?.projectile+'">'+
    (C.i18n.english?(p?.projectile?'Orientation · Flight':'Orientation · Display'):(p?.projectile?'物品朝向 · 飞行':'物品朝向 · 陈列'))+'</button>':'';
   const particle=C.isParticle(a),character=a&&(!mob||Object.hasOwn(C.mobs,a.id)),screen=C.isScenePanel(a);
   const facing=character||screen?'<div class="line"><button id="stand-face">面向镜头</button><button id="stand-flip">转身 180°</button></div>':'';
   if(selection.length>1){
    $('lens').innerHTML='<section class="stand-pane"><div class="stand-title"><b>已选择 '+selection.length+' 个对象</b></div>'+C.perform.coverTools(d)+
     A.line('<button id="stand-copy">复制</button>','<button id="stand-duplicate">创建副本</button>')+
     '<button id="stand-detach" class="wide">批量移出场景</button>'+
     selection.map(k=>'<button class="multi-select wide" data-one="'+esc(k)+'">'+A.icon(k===id?'check':'box')+esc(title(options.find(v=>getID(v)===k)))+'</button>').join('')+'</section>';
    click('stand-copy',()=>copyPacket());click('stand-duplicate',()=>paste(copyPacket(true)));click('stand-detach',remove);
    for(const b of $('lens').querySelectorAll('[data-one]'))b.onclick=e=>addKeys(e)?toggle(b.dataset.one):changeSelection(b.dataset.one);
    last='';paint();return;
   }
   $('lens').innerHTML=`<section class="stand-pane">
    ${objectBar(a,p,options,character||imported&&a.cuboids?.rig?.bones.length)}${C.perform.coverTools(d)}${C.perform.entry(d,a,p)}
    <div id="stand-point"></div>
    ${outfit(a)}${grip(a)}
    ${a&&!mob?'<div class="line stage-actions">'+choice('动作','pose',asOptions(C.quickPoses(a.pose)),a.pose)+'</div>'+
     '<div class="line stage-actions">'+A.btn('pose-browser','浏览动作库','maximize')+A.btn('motion-picker','原版动作定格','play','','mf-open')+'</div>':''}
    ${particle?styling(a,maker):''}
    ${a&&!mob?wardrobe(a):''}
    ${p&&character?framing():''}
    ${p&&imported?group('orientation',C.i18n.english?'Orientation':'朝向与倾斜',modelTurn.panel(p,a)+
      '<div class="line">'+(C.i18n.english?['Front','Right','Back','Left']:['正面','右侧','背面','左侧']).map((n,i)=>'<button id="stand-turn-'+i+'">'+n+'</button>').join('')+'</div>'+
      '<div class="line"><button id="stand-face">'+(C.i18n.english?'Face camera':'面向镜头')+'</button><button id="stand-flip">'+(C.i18n.english?'Turn 180°':'转身 180°')+'</button></div>'):
      p&&!(particle&&a.particleTo)?group('orientation',particle?'发射方向':'朝向与倾斜',facing+project+
      maker('世界朝向 (°)','stand-heading',0,360,p.heading,.1)+
      '<div class="line">'+['正面','右侧','背面','左侧'].map((n,i)=>'<button id="stand-turn-'+i+'">'+n+'</button>').join('')+'</div>'+
      (mob&&Object.hasOwn(C.mobs,a.id)?Object.entries(C.creatureDials).map(([k,[title,lo,hi]])=>maker(title,'stand-mob-'+k,lo,hi,a[k]||0)).join(''):
       maker(screen?(C.i18n.english?'Panel pitch (°)':'界面俯仰 (°)'):'身体俯仰 (°)','stand-pitch',mob?-75:-180,mob?75:180,C.clamp(p.tilt||0,mob?-75:-180,mob?75:180),.1))+
      (throwable&&p.projectile?maker(C.i18n.english?'Axial roll (°)':'轴向旋转 (°)','stand-prop-roll',-180,180,a.modelRoll||0,.5):'')+
      (screen?maker(C.i18n.english?'Panel roll (°)':'界面旋转 (°)','stand-ui-angle',-180,180,a.angle||0,.1):'')+
      (!mob?maker('身体倾斜 (°)','stand-roll',-90,90,a.roll||0,.1)+
       maker('定轴旋转 (°)','stand-rotation',-180,180,a.rotation||0,.1)+
       '<div class="line"><button id="stand-mirror">'+(a.mirror?'还原镜像':'左右镜像')+'</button><button id="stand-straight">重置倾斜</button></div>':'')):''}
    ${a&&!mob?group('hurt','受击变红',choice('受击变红','hurt',{no:'关闭',yes:'开启'},a.hurt?'yes':'no')+
     (a.hurt?maker('变红强度 (%)','stand-hurtStrength',0,100,a.hurtStrength??42)+maker('受击帧','stand-hurtFrame',0,9,a.hurtFrame||0)+A.frameStrip('hurtFrame',0,9)+
      choice('盔甲','hurtArmor',{yes:'同步变红',no:'保持原色'},a.hurtArmor===false?'no':'yes')+A.note('第 0 帧最强，随后逐渐恢复。手持物不变色。'):'')):''}
    ${a&&!mob?group('death','死亡倒地',choice('死亡倒地','dying',{no:'关闭',yes:'开启'},a.dying?'yes':'no')+
     (a.dying?choice('倒地方向','deathSide',{right:'向右倒',left:'向左倒'},a.deathSide)+maker('倒地帧','stand-deathFrame',1,20,a.deathFrame||2)+
      A.frameStrip('deathFrame',1,20)+choice('死亡泛红','deathRed',{yes:'开启',no:'关闭'},a.deathRed===false?'no':'yes')+
      (a.deathRed===false?'':choice('盔甲','deathArmor',{no:'保持原色',yes:'同步泛红'},a.deathArmor?'yes':'no')+(!a.hurt?maker('变红强度 (%)','stand-hurtStrength',0,100,a.hurtStrength??42):''))+
      (p?A.btn('attached-particle','添加死亡白烟','sun','poof','wide'):''):'')):''}
    ${!particle&&mob?styling(a,maker):''}
    ${p?group('transform','位置与大小',
      '<div class="stage-coords">'+position(p).map((n,i)=>'<label><b title="'+A.scrubTitle()+'">'+'XYZ'[i]+'</b><input type="number" aria-label="世界坐标 '+'XYZ'[i]+'" step="0.001" data-coord="'+i+'" value="'+(+n.toFixed(3))+'"></label>').join('')+'</div>'+
      (mob?maker('大小 (%)','stand-scale',Math.ceil(30/C.stageScale(a)),Math.floor(1600/C.stageScale(a)),p.height*100/C.stageScale(a)):maker('身高 (格)','stand-height',.5,8,p.height,.01))+
      (!mob?maker(C.i18n.english?'Ground shadow (%)':'地面投影 (%)','stand-ground-shadow',0,180,p.groundShadow??a.shadow??100):'')+
      (mob?'':maker('头部大小 (%)','stand-head',60,180,a.headScale||100)+
       ['right','left'].map(side=>maker((side==='right'?'右':'左')+'臂粗细 (%)','stand-width-'+side,70,160,a.hands[side].armWidth??100)+
        maker((side==='right'?'右':'左')+'臂扭转 (°)','stand-twist-'+side,-90,90,a.hands[side].twist||0)).join('')+
       '<button id="stand-normal" class="wide">恢复标准比例</button>')):''}
    ${p?.on?'<p class="caption">拖到地面可脱离方块。</p>':''}
   </section>`;
   if(imported&&p){
    for(const section of $('lens').querySelectorAll('[data-section=orientation],[data-section=transform]')){
     section.open=!modelFolds.has(section.dataset.section);
    }
    modelTurn.filter();
    click('model-zero',()=>modelTurn.reset(p,a));
    click('bones-reset',()=>{for(const b of a.cuboids.rig.bones){b.angles=[0,0,0];delete b.offset}});
    click('model-rings',()=>modelTurn.toggle());
   }
   for(const row of $('lens').querySelectorAll('.hand-effect-icon'))A.previews(row);
   for(const section of $('lens').querySelectorAll('.stage-group'))section.ontoggle=()=>{
    if(section.isConnected){
     if(section.dataset.section==='appearance'){
      const holder=section.querySelector('[data-stage-appearance]');
      if(!section.open){A.cancelPlayer?.();holder.replaceChildren()}
      else if(!holder.firstChild){fillWardrobe();section.scrollIntoView({block:'start'})}
     }
     const hand=section.querySelector('[data-hand-settings]');
     if(hand){
      if(!section.open)hand.replaceChildren();
      else if(!hand.firstChild)hand.innerHTML=A.handControls(a,hand.dataset.handSettings,d);
     }
     if(imported&&['orientation','transform'].includes(section.dataset.section)){
      modelFolds[section.open?'delete':'add'](section.dataset.section);return;
     }
     if(section.classList.contains('particle-group'))(d.particleFolds??={})[section.dataset.section]=section.open;
     else expanded[section.open?'add':'delete'](section.dataset.section);
    }
   };
   if(a&&!mob&&expanded.has('appearance'))fillWardrobe();
   $('stand-person').onchange=e=>changeSelection(e.target.value);
   click('stand-new',()=>add());
   if($('stand-replace'))$('stand-replace').onclick=()=>A.pictureCommands(a.uid,d)[0]?.[3]();
   if($('stand-gui'))$('stand-gui').onclick=()=>{if(!d.loading&&subject()===a)A.editGameUI(d,a)};
   if($('hand-person'))$('hand-person').onchange=e=>{handTarget=e.target.value};
   for(const side of ['left','right'])if($('place-'+side))$('place-'+side).onclick=()=>nearHand(side);
   if($('mob-direct'))$('mob-direct').onclick=()=>setTool(mode==='pose'?'select':'pose',true);
   click('stand-copy',()=>{
    const copy=structuredClone(a);
    if(C.isParticle(copy))copy.particleFrom=copy.particleTo='';
    if(a.uid)copy.uid=C.uid();else{copy.id='actor-'+C.uid();copy.name=copy.name.slice(0,48)+' 副本'}
    delete copy.mask;if(create(copy)&&p){copyPreset={id:getID(copy),heading:p.heading,height:p.height,raise:p.raise||0,tilt:p.tilt||0,poseAxes:p.poseAxes?.slice(),projectile:p.projectile,legacyLift:p.legacyLift,groundShadow:p.groundShadow}}
   });
   click('stand-flight',()=>{if(p&&!locked(id))p.projectile=!p.projectile});
   click('stand-face',()=>p.heading=C.lookAtCamera(cam(),d.data.origin,p));
   click('stand-flip',()=>p.heading=C.turn(p.heading+180));
   for(let i=0;i<4;i++)click('stand-turn-'+i,()=>p.heading=C.stageHeading(cam(),i*90));
   click('stand-mirror',()=>{a.mirror=!a.mirror;a.roll=-a.roll;a.rotation=-a.rotation});
   click('stand-straight',()=>{p.tilt=0;delete p.poseAxes;delete p.legacyLift;a.rotation=a.roll=0});
   click('stand-normal',()=>{a.headScale=100;a.hands.left.armWidth=a.hands.right.armWidth=100});
   click('stand-frame',()=>frame(0));click('stand-third',()=>frame(-1));click('stand-right',()=>frame(1));
   for(const shot of ['full','medium','close'])click('stand-'+shot,()=>frame(null,shot));
   click('stand-back',()=>{d.opt=prior;prior=null;third=0;crop='full';refresh()});
   click('stand-detach',remove);
   if(locked(id)){
    if(imported&&$('stand-pose'))$('stand-pose').disabled=true;
    for(const node of $('lens').querySelectorAll('[data-section=orientation] :is(input,button),[data-section=transform] :is(input,button),#stand-face,#stand-flip,#stand-detach'))node.disabled=true;
    $('stand-point').insertAdjacentHTML('beforebegin','<small class="pin-note">变换已锁定</small>');
   }
   last='';paint();
  },
  set(k,v){
   const p=stand();if(!p||locked(id)&&/^stand-(heading|pitch|roll|rotation|height|scale|prop-roll|ground-shadow|ui-angle)$/.test(k))return;
   if(k.startsWith('stand-bone-')){modelTurn.set(k,v);return}
   if(k==='stand-heading')p.heading=C.turn(v);
   if(k==='stand-model-roll'&&subject()?.id==='atlas-model'&&!locked(id))subject().modelRoll=-v;
   if(k==='stand-pitch'){p.tilt=v;if(!subject()?.uid)p.poseAxes??=[0,0]}
   const a=subject();
   if(k==='stand-prop-roll'&&a?.uid&&p.projectile)a.modelRoll=v;
   if(k.startsWith('stand-ui-')&&C.isScenePanel(a)){
    const key=k.slice(9);
    if(key==='angle')a.angle=v;
    else if(key==='alpha')a.opacity=v;
    else if(['rim','mix','glow','sheen','glass'].includes(key))planeStyle(a)[key]=v;
   }
   if(k.startsWith('stand-mob-')&&a?.uid&&Object.hasOwn(C.mobs,a.id)){
    const key=k.slice(10);
    if(locked(id)&&Object.hasOwn(C.creatureDials,key))return;
    if(key==='eyeLight'&&Object.hasOwn(C.eyeLayers,a.id))a.eyeLight=C.clamp(v,0,180);
    else if(Object.hasOwn(C.mobDefaults,key)&&typeof C.mobDefaults[key]==='number')a[key]=v;
    return;
   }
   if(C.isParticle(a)&&k.startsWith('stand-particle')){
    const key=k.slice(6);
    if(key==='particleCrack'||Object.hasOwn(C.particleLimits,key)){
     C.particleEdit(a,key,v);
     if(key==='particleDuration'||key==='particleRate')A.syncParticleStrip($('lens'),a);
    }
    return;
   }
   if(k==='stand-deathFrame')a.deathFrame=v;
   if(k==='stand-hurtStrength')a.hurtStrength=v;
   if(k==='stand-hurtFrame')a.hurtFrame=v;
   if(k==='stand-roll'){a.roll=v;p.poseAxes??=[0,0]}
   if(k==='stand-rotation'){p.poseAxes??=C.stageAxes(cam(),p);a.rotation=v}
   if(k==='stand-head')a.headScale=v;
   if(k.startsWith('stand-width-'))a.hands[k.slice(12)].armWidth=v;
   if(k.startsWith('stand-twist-'))a.hands[k.slice(12)].twist=v;
   if(k==='stand-height')p.height=v;
   if(k==='stand-scale')p.height=C.clamp(v*C.stageScale(subject())/100,.3,16);
   if(k==='stand-ground-shadow'&&!a.uid)p.groundShadow=v;
   stack();
  }
 };
};
})();
