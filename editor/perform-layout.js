// Reconstruct one still from separate flat-canvas lenses. All input
// targets are read from live, editable layers. No reference image,
// template-specific landmark or pre-rendered sprite is attached.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine,A=C.app;
const {clamp}=C,rad=Math.PI/180,clone=structuredClone;
const t=(zh,en)=>C.i18n?.english?en:zh;
const fail=(zh,en)=>{throw Error(t(zh,en))};
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,s)=>a.map(x=>x*s),norm=a=>Math.hypot(...a);
const median=l=>l.slice().sort((a,b)=>a-b)[Math.floor(l.length/2)];
const wrap=x=>((x%360+540)%360)-180;
const camera=(d,o)=>({...C.orbitCamera(o),java:!!d.data.place,extend:d.extend});
const players=d=>{
 const {hidden,locked}=C.layers.index(d.draft),dim=C.sceneDimension(d.data);
 const list=[];
 for(const a of d.draft.actors){
  const k=a.id,p=d.stands.find(q=>q.id===k);
  if(!a.visible||a.viewHand||hidden.has(k)||p&&p.dim!==dim||!C.sceneVisible({objects:d.objects},k))continue;
  const layer=!d.newIDs.includes(k)&&(!p||!C.placedStand(d.draft.background,a));
  const fixed=!!p||!layer||a.canvasLocked||locked.has(k)||C.sceneLocked(d,k)||
   d.draft.labels.some(v=>v.bind===k&&v.id==='platform'&&(v.canvasLocked||locked.has(v.uid)));
  if(!p&&(fixed||!C.sceneVisible(C.sceneFlags(d,false),k)))continue;
  list.push({a,p,layer});
 }
 return list;
};
// Minimize actual pixel reprojection error over yaw, inclination and
// distance. For each trial solve horizontal and vertical translation
// analytically. The fit never adjusts a limb, item transform or scale.
function fitPerson({a,film},cam){
 const {points,eye}=film,[cx,cy]=cam.shift,f=cam.f;
 const D=32*f/a.size;
 const dx=(a.x-cx)/f,dy=(cy-a.y)/f+12/D;
 const start=[-Math.atan(dx)-Math.atan2(eye[0],eye[2]),-Math.atan2(dy,Math.hypot(1,dx))-Math.atan2(eye[1],eye[2]),0];
 const count=points.length,buf=new Float64Array(3*count);
 const goal=points.map(({x,y,key})=>[x-cx,cy-y,
  /^(?:right|left)Tip$/.test(key)?3.3:/^(?:head|face|right|left|[rl]l.tip)$/.test(key)?2:1]);
 const weights=goal.reduce((s,g)=>s+g[2],0);
 const sample=([yaw,pitch,ds])=>{
  if(Math.abs(ds)>.55||Math.abs(pitch)>1.54||Math.abs(yaw)>2.3)return;
  const c=Math.cos(pitch),s=Math.sin(pitch),r=Math.cos(yaw),t=Math.sin(yaw);
  const depth=D*Math.exp(ds);
  let l=0,h=0,v=0;
  for(let i=0;i<count;i++){
   const [x,y,z]=points[i].p;
   const w=z*c-y*s,den=depth-w*r+x*t;
   if(den<2)return;
   const scale=f/den,u=goal[i][0]-scale*(x*r+w*t),j=goal[i][1]-scale*(y*c+z*s);
   buf[3*i]=scale;buf[3*i+1]=u;buf[3*i+2]=j;
   const wt=goal[i][2];l+=wt*scale*scale;h+=wt*scale*u;v+=wt*scale*j;
  }
  h/=l;v/=l;
  let error=0;
  for(let i=0;i<buf.length;i+=3)error+=goal[i/3][2]*((buf[i+1]-h*buf[i])**2+(buf[i+2]-v*buf[i])**2);
  // Near-planar or occluded actors can otherwise flip to a rear view.
  const cost=error/weights+(a.size*.012)**2*((yaw-start[0])**2+(pitch-start[1])**2+ds**2);
  return {h,v,depth,cost,param:[yaw,pitch,ds]};
 };
 let best=sample(start)||sample([0,0,.4]);
 if(!best)return;
 for(let step=.16;step>.0001;step*=.5){
  for(let j=0;j<5;j++){
   const seed=best;
   for(let axis=0;axis<3;axis++)for(const dir of [-step,step]){
    const b=best.param.slice();b[axis]+=dir;
    const q=sample(b);if(q&&q.cost<best.cost)best=q;
   }
   if(best===seed)break;
  }
 }
 return best;
}
function worldPose({a},fit,cam,dim){
 const [turn,look]=fit.param;
 const p={id:a.id,dim,height:1.84,heading:C.stageHeading(cam,a.yaw+turn/rad),
  groundShadow:Math.max(132,a.shadow||0),tilt:a.pitch-look/rad,poseAxes:[C.turn(a.yaw),look/rad],raise:0};
 // Origin is the exact support point used by both preview and still.
 const {origin}=C.navigationModel(C.navigationSubject(a,p));
 const axes=C.stageBasis(p,cam.java),unit=p.height/32;
 const pivot=C.unprojectPoint(cam,cam.shift[0]+fit.h*cam.f/fit.depth,cam.shift[1]-fit.v*cam.f/fit.depth,fit.depth*unit);
 const relative=sub(pivot,cam.pos).map((v,j)=>v+unit*axes.reduce((s,n,i)=>s+origin[i]*n[j],0));
 return {p,relative,air:!!a.elytra||/^(?:glide|jump|leap|fly|dive|float)$/.test(a.pose)};
}
function groupLayout(rows,cam,dim){
 const big=Math.max(...rows.map(({a})=>a.size));
 const lenses=rows.map(r=>r.film.f).filter(k=>k>0);
 const lower=clamp(big*1.22,680,4800);
 const start=clamp(lenses.length?median(lenses):big*4,lower,4200);
 // A close-up often has a principal point well to one side, while
 // secondary figures use a much longer lens. Try the leading subjects'
 // actual principal points before a bounded search around the best fit.
 const ranked=rows.slice().sort((a,b)=>b.a.size-a.a.size);
 const primary=ranked.slice(0,4),tested=new Set();
 let best;
 const test=(f,x=cam.shift[0],y=cam.shift[1])=>{
  f=Math.round(clamp(f,lower,5800));x=Math.round(clamp(x,-400,1680));y=Math.round(clamp(y,-90,500));
  const key=[f,x,y].join();if(tested.has(key))return;
  tested.add(key);
  const trial={...cam,f,shift:[x,y]};
  const fits=primary.map(r=>fitPerson(r,trial));
  if(fits.some(r=>!r))return;
  const score=fits.reduce((s,r)=>s+r.cost,0)+
   3*Math.log(f/start)**2+((x-cam.shift[0])/170)**2+((y-310)/105)**2;
  if(!best||score<best.score)best={cam:trial,fits,score};
 };
 for(const f of [start,.82*start,1.2*start,1.65*start,Math.max(1250,big*4)])test(f);
 for(const r of primary.slice(0,2)){
  if(!r.film.f)continue;
  const [x,y]=r.film.shift;
  test(r.film.f,x,y);
  test(r.film.f,(x+cam.shift[0])*.5,(y+310)*.5);
 }
 if(best&&best.score>2)for(let step=320;step>7;step*=.5){
  const {f,shift:[x,y]}=best.cam;
  for(const n of [-1,1]){
   test(f,x+n*step,y);
   test(f,x,y+n*step*.43);
   test(f*(1+n*step/1230),x,y);if(best.score>24){test(f,x+n*step,y+n*step*.4);test(f,x+n*step,y-n*step*.4)}
  }
 }
 if(!best)fail('原画中有过于贴近镜头的人物，请缩小后再试。','A subject is too close to the lens. Reduce its size and try again.');
 const poses=rows.map(r=>{
  const fit=best.fits[primary.indexOf(r)]||fitPerson(r,best.cam);
  if(!fit)fail('人物太靠近镜头，请先缩小画面。','Reduce the size of the closest subject.');
  return worldPose(r,fit,best.cam,dim);
 });
 return {cam:best.cam,rows:poses};
}
// Search near the patch of terrain the user is looking at, using the
// same solid boxes, glass, stair treads and world origin as walking.
const fieldOf=d=>E.terrain(d.data,d.stands,d.extend);
function clear(field,eye,at){
 const v=sub(at,eye),n=Math.ceil(norm(v)/.24);
 if(n>1024)return false;
 for(let j=1;j<n;j++){
  const pt=add(eye,mul(v,j/n));
  if(field.solid(pt[0],pt[1]-.03,pt[2],.03,.06))return false;
 }
 return true;
}
function locate(d,cast,cam,pass=0){
 const field=fieldOf(d),{data,frame}=d,from=frame.cam;
 const dir=C.unprojectPoint(cam,cam.shift[0],cam.shift[1],1);
 const centre=cast.reduce((v,r)=>add(v,mul(r.relative,1/cast.length)),[0,0,0]);
 const aim=[centre[0],0,centre[2]],depth=norm(aim);
 const origin=data.origin,allAir=cast.every(r=>r.air);
 let best=null;
 const attempt=(site,penalty)=>{
  const delta=sub(site,aim),rows=[];
  let height=-Infinity,score=penalty;
  for(const {relative,p,air} of cast){
   const [x,,z]=add(delta,relative);
   const floor=field.floor(x,z,.195,Math.max(field.voidY,site[1]-8),site[1]+2.15);
   if(!floor)return;
   const y=floor.level;
   if(!air)score+=Math.abs(y-site[1])*2;
   height=Math.max(height,y-relative[1]);
   rows.push({p,air,relative,at:[x,y,z]});
  }
  const eye=[delta[0],height+(allAir?.46:0),delta[2]];
  if(field.solid(eye[0],eye[1]-.075,eye[2],.075,.15))return;
  const stands=[];
  for(const row of rows){
   const {p,at,air,relative}=row;
   let rise=eye[1]+relative[1]-at[1];
   // A shallow difference between two grounded figures is perspective,
   // not an invitation to float a heel. Uniformly scale about the eye so
   // every pixel is retained. Never clamp a leaping pose onto the floor.
   const factor=(at[1]-eye[1])/relative[1];
   let k=1;
   if(!air&&rise>.00001&&factor>1&&factor<=1.085){
    const next=add(eye,mul(relative,factor));
    const tread=field.floor(next[0],next[2],.195,at[1]-.01,at[1]+.01);
    if(tread){k=factor;at[0]=next[0];at[2]=next[2];rise=0}
   }
   if(rise>48||rise<-.001||field.solid(at[0],at[1]+rise+.015,at[2],.115*k*p.height,.97*k*p.height))return;
   const spot=[at[0],at[1]+rise,at[2]];
   if(!clear(field,eye,add(spot,[0,.74*k*p.height,0]))||!clear(field,eye,add(spot,[0,.36*k*p.height,0])))return;
   score+=air?0:Math.min(rise,.9)*2;
   stands.push({...p,at,height:p.height*k,raise:Math.max(0,rise)});
  }
  if(!best||score<best.score)best={stands,eye,score};
 };
 const behind=mul(dir,-1);
 for(const x of [640,480,800,320,960,160,1120])for(const y of [566,646,475,699,385,304]){
  const pen=Math.abs(y-566)/560+Math.abs(x-640)/1000;
  if(best&&best.score<=pen)continue;
  const q=C.sceneSupport(frame.pic,from,data,x,y,1.84,true);
  if(q)attempt(q.at,pen);
 }
 if(!best){
  const eye=add(from.pos,origin);
  for(const s of [0,2,-2,4,-4,7,-7])for(const n of [4,7,11,16,24,36]){
   const x=eye[0]-behind[0]*n+s*behind[2],z=eye[2]-behind[2]*n-s*behind[0];
   const floor=field.floor(x,z,.2,field.voidY,Math.min(field.ceiling,eye[1]+3));
   if(floor)attempt([x,floor.level,z],.75+Math.abs(s)/5+n/42);
  }
 }
 // A crowd may reach farther than the loaded region. A uniform similarity
 // around the lens is pixel invariant. Compress only the distant tail,
 // preserving near-to-far order, shape and the player's editable outfit.
 if(!best&&pass<2){
  const limit=pass?6:10,gain=pass?.09:.22;
  const tight=cast.map(r=>{
   const z=C.projectPoint(cam,r.relative).forward;
   if(z<=limit)return r;
   const f=Math.max(.302/r.p.height,(limit+(z-limit)*gain)/z);
   return {...r,relative:mul(r.relative,f),p:{...r.p,height:r.p.height*f}};
  });
  if(tight.some((r,i)=>r!==cast[i])||!pass)return locate(d,tight,cam,pass+1);
 }
 if(!best)fail('找不到能容纳这组人物的空地，请对准开阔地面再试。','Aim at open ground with enough room for this cast.');
 const distance=Math.max(.2,depth),at=add(sub(best.eye,origin),mul(dir,distance));
 return {stands:best.stands,opt:{at,angle:cam.yaw,elevation:0,distance,side:cam.shift[0]-640,f:cam.f,shiftY:cam.shift[1],bank:0}};
}
function fitGroup(d,rows){
 const {x,width}=C.platformBounds(d.draft);
 const cam={pos:[0,0,0],pitch:0,yaw:wrap(d.frame.cam.yaw),shift:[x+width*.5,310],java:!!d.data.place};
 const subjects=rows.map(r=>({...r,film:C.poseFilm(r.a)}));
 const layout=groupLayout(subjects,cam,C.sceneDimension(d.data));
 return locate(d,layout.rows,layout.cam);
}
// Cameras fitted after manual blocking operate on world-space anatomy.
// Naming a hand by actor side keeps a mirrored or rear view unambiguous.
function landmarks(d,{a,p,layer}){
 const rig=C.navigationSubject(a,p),axes=C.stageBasis(p,!!d.data.place);
 const base=add(sub(p.at,d.data.origin),[0,p.raise||0,0]);
 const {origin,anchors,faces}=C.navigationModel(rig);
 const point=v=>base.map((n,j)=>n+p.height/32*axes.reduce((k,b,i)=>k+b[j]*(v[i]-origin[i]),0));
 const points=[],pairs=[];
 for(const face of faces)for(const v of [face.p,face.p1,face.p2,face.p3])points.push(point(v));
 if(layer){
  const {joints}=C.poseRig({...rig,yaw:0,pitch:0,roll:0});
  for(const {key,x,y} of C.poseFilm(a).points){
   const [k,h]=key.split('.'),v=h?joints[k]?.[h]:anchors[k];
   if(v)pairs.push({xyz:point(v),x,y,key});
  }
 }
 return {points,pairs,center:anchors.center?point(anchors.center):add(base,[0,p.height*.5,0])};
}
const recent=new WeakMap();
function signature(d,rows){
 return JSON.stringify([d.data.origin,C.sceneDimension(d.data),d.draft.platformRatio,d.draft.cropPosition,
  rows.map(({a,p})=>[a.id,a.x,a.y,a.size,C.actorKey(a,32,null),p.at,p.raise||0,p.height,p.heading,p.tilt||0,p.poseAxes])]);
}
function savedFraming(d,rows){
 if(rows.some(r=>!r.layer))return;
 const shot=recent.get(d);
 if(shot&&shot.key===signature(d,rows))return clone(shot.opt);
}
function fitCamera(d,rows,seed){
 const field=fieldOf(d),o=d.data.origin;
 const groups=rows.map(r=>landmarks(d,r)),points=groups.flatMap(g=>g.points);
 const safe=opt=>{
  const pos=add(C.orbitCamera(opt).pos,o);
  return !field.solid(pos[0],pos[1]-.06,pos[2],.06,.12)&&groups.every(g=>clear(field,pos,add(g.center,o)));
 };
 const last=savedFraming(d,rows);
 if(last&&safe(last))return last;
 if(!points.length)fail('当前没有可取景的人物。','There is no subject to frame.');
 const {width,x}=C.platformBounds(d.draft);
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(n=>-n);
 for(const p of points)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])}
 const at=mul(add(lo,hi),.5);
 const current=camera(d,d.opt);
 const pairs=[];
 if(groups.every(g=>g.pairs.length)){
  const order=['face','body.center','rl.tip','ll.tip','right','left','rightTip','leftTip','head','ra.center','la.center','ra.hinge','la.hinge','rl.hinge','ll.hinge'];
  for(const k of order)for(const g of groups){
   const pt=g.pairs.find(v=>v.key===k);if(pt&&pairs.length<40)pairs.push(pt);
  }
 }
 const candidates=[];
 // Fit a clean shot even when there is no 2D source (e.g. a newly
 // posed performer). Include gear and mounted geometry in the margin.
 const frame=(angle,elevation,f)=>{
  const opt={at,angle:wrap(angle),elevation,f,side:x+width/2-640,shiftY:360,distance:0,bank:0};
  const cam=camera(d,opt);
  let distance=.4;
  for(const v of points){
   const q=C.projectPoint(cam,v);
   const need=f*Math.max(Math.abs(q.horizontal)/(.436*width),Math.abs(q.vertical)/309);
   distance=Math.max(distance,Math.max(.28,need)-q.forward);
  }
  opt.distance=distance;
  if(distance<=16384)candidates.push(opt);
 };
 const f=clamp(current.f,800,1900),pitch=clamp(current.pitch,-35,35);
 for(const dAngle of [0,-22,22,-60,60,110,-110,180])frame(current.yaw+dAngle,pitch,f);
 frame(current.yaw,28,f);
 frame(current.yaw,6,Math.min(f,680));
 const full=candidates.find(safe);
 if(pairs.length>=2){
  const seeds=[seed,d.opt,candidates[0]].filter(Boolean);
  const h=sub(at,current.pos);
  // Use the actor-facing seed when the editor has flown behind the shot.
  if(norm(h)>.15)seeds.push({at,angle:Math.atan2(h[0],h[2])/rad,
   elevation:-Math.atan2(h[1],Math.hypot(h[0],h[2]))/rad,f,side:0,shiftY:360,distance:norm(h)});
  let best;
  for(const seed of seeds){
   try{
    const q=P.plateFit(seed,pairs,true,!!d.data.place);
    if(q.rms<(best?.rms??42)&&q.opt.distance<=16384&&safe(q.opt))best=q;
   }catch{ /* An orbit may have put a joint behind this seed. */ }
  }
  if(best)return best.opt;
 }
 if(!full)fail('周围有遮挡，请调整人物或机位后重试。','The shot is obstructed. Move closer or reposition the cast.');
 return full;
}
// Insert missing actors relative to an already blocked hero. Keep all
// previously placed transforms (including locked stands) byte-for-byte.
function anchored(d,plan,rows){
 const i=rows.findIndex(r=>r.p);
 if(i<0)return plan;
 const fixed=rows[i].p,source=plan.stands[i],k=fixed.height/source.height;
 const angle=wrap(fixed.heading-source.heading),c=Math.cos(angle*rad),s=Math.sin(angle*rad);
 const pos=p=>add(p.at,[0,p.raise||0,0]);
 const map=v=>{
  const [x,y,z]=mul(sub(v,pos(source)),k);
  return add(pos(fixed),[x*c+z*s,y,z*c-x*s]);
 };
 const {origin}=d.data,field=fieldOf(d);
 const opt={...plan.opt,distance:k*plan.opt.distance,at:sub(map(add(plan.opt.at,origin)),origin),angle:wrap(plan.opt.angle+angle)};
 const eye=add(camera(d,opt).pos,origin);
 const stands=[];
 const error=()=>fail('已摆人物附近没有足够空间。请先移到开阔地面。','The existing cast needs more space. Move it onto open ground.');
 if(field.solid(eye[0],eye[1]-.06,eye[2],.06,.12))error();
 for(const [j,p] of plan.stands.entries()){
  if(rows[j].p)continue;
  const [x,y,z]=map(pos(p)),height=k*p.height;
  const floor=field.floor(x,z,.13*height,Math.max(field.voidY,y-48),y+.025);
  if(!floor||height<.3||height>16||field.solid(x,y+.03,z,height*.12,height*.97)||
   !clear(field,eye,[x,y+height*.7,z]))error();
  stands.push({...p,height,at:[x,floor.level,z],heading:C.turn(p.heading+angle),raise:Math.max(0,y-floor.level)});
 }
 const all=rows.map(r=>r.p?r:{...r,p:stands.find(p=>p.id===r.a.id)});
 return {stands,opt:fitCamera(d,all,opt)};
}
function pendingPlan(d,rows){
 const layers=rows.filter(r=>r.layer);
 if(d.stands.length+layers.filter(r=>!r.p).length>C.stageCapacity)fail('场景对象已满。','The stage is full.');
 return anchored(d,fitGroup(d,layers),layers);
}
// Derive the two commands from the same live selection. No separate
// gallery and no payment, account or network dependency in this flow.
function candidates(d){
 const rows=players(d);
 if(rows.some(r=>r.layer))return rows;
 const {hidden}=C.layers.index(d.draft),dim=C.sceneDimension(d.data);
 // A fully staged composition has no remaining flat player lens. Include visible mobs.
 for(const a of d.draft.labels){
  if(!a.visible||hidden.has(a.uid)||!Object.hasOwn(C.mobs,a.id)||!C.sceneVisible({objects:d.objects},a.uid))continue;
  const p=d.stands.find(v=>v.id===a.uid&&v.dim===dim);
  if(p)rows.push({a,p,layer:false});
 }
 return rows;
}
P.coverTools=(d,cameraTab=false)=>{
 const rows=candidates(d),waiting=rows.filter(r=>!r.p).length;
 if(!rows.length)return '';
 const isCover=rows.some(r=>r.layer),onlyNew=waiting===rows.length;
 const btn=(key,icon,cap,title)=>'<button type="button" id="cover-'+(cameraTab?'camera-':'')+key+'" data-cover-layout="'+key+'" title="'+title+'">'+A.icon(icon)+'<span>'+cap+'</span></button>';
 const place=waiting&&!cameraTab?btn('place','users',t('按封面摆放','Place cast'),
  t('按 2D 构图放入 '+waiting+' 名待放人物，已布景的人物保持原位。','Place '+waiting+' waiting players from the canvas. Existing stands stay put.')):'';
 const shot=btn('shot','camera',isCover?t('匹配封面机位','Match shot'):t('全员取景','Frame cast'),onlyNew?
   t('按封面摆放人物，同时新增独立输出摄像机。','Place the cast and create an independent output camera.'):
   !isCover?t('让已摆放的玩家和生物完整入镜，保留已有机位。','Frame all staged players and mobs without changing existing cameras.'):
   t('为已布景人物新增输出摄像机，保留已有机位。','Create an output camera for the staged cast. Existing cameras are kept.'));
 return '<div class="cover-tools">'+place+shot+'</div>';
};
const pending=new WeakSet();
async function compose(d,shoot){
 if(!d||pending.has(d)||d.loading||d.performing||d.staging.busy())return;
 const report=msg=>{A.$('find-status').textContent=msg;A.notice?.(msg)};
 pending.add(d);
 try{
  d.nav.release();
  const start=performance.now();
  while(!d.frame||d.frame.live||d.presented!==d.seq){
   if(A.space!==d||d.loading||d.performing)return;
   if(performance.now()-start>5000)fail('场景仍在加载，请稍后再试。','Wait for the scene to finish loading.');
   await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  if(A.space!==d||d.performing||d.staging.busy())return;
  const rows=candidates(d),placed=rows.filter(r=>r.p),put=!shoot||!placed.length;
  if(!rows.length||put&&placed.length===rows.length)return;
  const rig=d.cameras.save();
  const before=clone({opt:d.opt,selected:d.selected});
  const plan=put?pendingPlan(d,rows):{opt:fitCamera(d,placed),stands:[]};
  const {opt,stands}=plan;
  // Prepare and validate all results before changing either collection.
  const captures=rig?.items||[],dim=C.sceneDimension(d.data);
  const title=t('封面机位','Cover shot');
  const key=o=>JSON.stringify([o.at,o.angle,o.elevation,o.distance,o.side||0,o.f,o.shiftY??340,o.bank||0]);
  const same=shoot&&captures.find(k=>k.dim===dim&&/^(?:封面机位|Cover shot) \d+$/.test(k.name)&&!k.hidden&&
   k.origin.every((n,i)=>n===d.data.origin[i])&&key(k.opt)===key(opt));
  if(shoot&&!same&&captures.length>=16)fail('已达 16 台摄像机上限，现有机位保持不变。','All 16 cameras are in use. No shot was changed.');
  const main=rig?.main||{origin:d.data.origin.slice(),dim,opt:d.opt,selected:d.selected,focus:d.focus,lensFX:d.lensFX,extend:d.extend};
  let next;
  if(shoot){
   let n=1;while(captures.some(k=>k.name===title+' '+n))n++;
   const item=same||{...clone(main),id:'cam-'+C.uid(),dim,origin:d.data.origin.slice(),name:title+' '+n,locked:false,opt:clone(opt),selected:-1};
   next={main:clone(main),items:same?captures:captures.concat(item),active:item.id,editing:''};
  }else if(rig)next={main:clone(main),items:captures,active:'',editing:''};
  if(!C.validCameraRig(next)||!C.validStage({stage:stands,cam:camera(d,opt),origin:d.data.origin,opt}))
   fail('构图超出场景范围，请移近后再试。','This shot is out of range. Move closer.');
  d.history.flush();
  if(stands.length){
   d.stands.push(...stands);
   C.restack(d.stands,C.stageSubjects(d.draft));
   if(!placed.length&&!d.syncChanged)A.$('match-light').checked=true;
   const cast=players(d).filter(r=>r.p);
   if(cast.every(r=>r.layer))recent.set(d,{key:signature(d,cast),opt:clone(opt)});
  }
  d.picking=false;
  if(next)d.cameras.load(next,true);
  if(!shoot){
   d.opt=clone(opt);d.selected=-1;
   d.staging.choose(stands[0].id,stands.map(p=>p.id),'select');
  }else{
   if(stands.length)d.staging.choose(stands[0].id,stands.map(p=>p.id),'select');
   d.pane='camera';
  }
  d.cameras.showCover();
  if(!shoot)d.history.commitLens(before);
  else d.history.flush();
  const count=stands.length;
  report(shoot?(same?t('已切回匹配机位','Matched camera selected'):
   t((count?'已摆放 '+count+' 名人物 · ':'')+'已新增输出机位，点「进入机位」查看', (count?count+' placed · ':'')+'Output camera ready. Enter it for the full view.')):
   t('已摆放 '+count+' 名人物 · 可一起移动或撤销',count+' placed · Move together or undo.'));
 }catch(e){if(A.space===d)report(e.message)}finally{pending.delete(d)}
}
document.addEventListener('click',e=>{
 const btn=e.target.closest?.('#space-editor [data-cover-layout]');
 if(!btn||btn.disabled)return;
 e.preventDefault();compose(A.space,btn.dataset.coverLayout==='shot');
});
})();
