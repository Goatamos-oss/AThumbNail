/* A block anchor is saved in the original dimension, never in a sampled
   chunk's local coordinates. One camera serves the ray and mesh renderers.
   Only the projected depth image and the small set of anchors go in a file. */
(()=>{
'use strict';
const C=window.CoverStudio,{clamp}=C,deg=Math.PI/180;
const array=(v,n=3,max=6e7)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=max);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const plus=(a,b)=>a.map((v,i)=>v+b[i]),minus=(a,b)=>a.map((v,i)=>v-b[i]);
const ranges=(a,l,h)=>Number.isFinite(a)&&a>=l&&a<=h;
// Independent player and element layers have separate project budgets.
C.stageCapacity=32+120;
C.validStage=view=>{
 if(view?.build!=null&&!C.buildField.valid(view.build))return false;
 if(!C.validLensFX(view?.lensFX))return false;
 if(view?.objects!=null&&!C.validSceneObjects(view.objects)||view?.working||view?.solo||view?.outputID!=null)return false;
 if(view?.embers!=null&&(!Array.isArray(view.embers)||view.embers.length>8||!view.embers.every(row=>
   Array.isArray(row)&&row.length===4&&row.every((n,i)=>i===3?ranges(n,0,2):ranges(n,-6e7,6e7)))))return false;
 if(view?.render!=null&&!C.validRenderProfile(view.render))return false;
 if(view?.teams!=null&&(!C.validWorldTeams(view.teams)||!Array.isArray(view.stage)))return false;
 if(view?.teamLight!=null&&!C.validTeamLight(view))return false;
 if(view?.cameraRig!=null&&!C.validCameraRig?.(view.cameraRig))return false;
 if(view?.cam?.bank!=null&&!ranges(view.cam.bank,-180,180)||view?.opt?.bank!=null&&!ranges(view.opt.bank,-180,180))return false;
 if(view&&(!C.validFocus(view.focus)||!C.validSky(view.sky)||view.style!=null&&!['studio','vanilla','legacy'].includes(view.style)))return false;
 if(view?.tune){
  if(view.tune.time!=null&&(!Number.isInteger(view.tune.time)||!ranges(view.tune.time,0,1439)))return false;
  for(const k of ['azimuth','altitude','power','shadows','fog']){
   if(view.tune[k]!=null&&!ranges(view.tune[k],-720,720))return false;
  }
 }
 if(view?.opt){
  const o=view.opt;
  if(!array(o.at)||o.borders!=null&&!array(o.borders,6))return false;
  for(const k of ['angle','elevation','distance','side','f','shiftY']){
   if(o[k]!=null&&!ranges(o[k],-65536,65536))return false;
  }
  if(o.f!=null&&!ranges(o.f,60,6500))return false;
 }
 if(view?.stage===undefined)return true;
 const l=view.light;
 if(l?.atmosphere?.origin!=null&&!array(l.atmosphere.origin))return false;
 if(l!=null&&(l.air!=null&&!array(l.air,3,255)||l.light!=null&&!array(l.light,3,10)||
    l.realm!=null&&!['nether','end'].includes(l.realm)||l.skyFloor!=null&&!ranges(l.skyFloor,0,1)||
    l.groundHeat!=null&&!ranges(l.groundHeat,0,1.5)||l.fogStart!=null&&!ranges(l.fogStart,0,96)||l.haze!=null&&!ranges(l.haze,0,3)||l.exposure!=null&&!ranges(l.exposure,0,4)))return false;
 const {cam,stage,origin}=view;
 return Array.isArray(stage)&&stage.length<=C.stageCapacity&&array(origin)&&array(cam?.pos)&&array(cam.shift,2,8192)&&
  ranges(cam.f,60,6500)&&ranges(cam.yaw,-720,720)&&ranges(cam.pitch,-90,90)&&
  new Set(stage.map(p=>p?.id)).size===stage.length&&stage.every(p=>typeof p?.id==='string'&&p.id.length<=100&&array(p.at)&&
   typeof p.dim==='string'&&p.dim.length<81&&ranges(p.height,.3,16)&&ranges(p.heading,-720,720)&&
   (p.groundShadow==null||ranges(p.groundShadow,0,180))&&(p.raise==null||ranges(p.raise,-8,48))&&(p.tilt==null||ranges(p.tilt,-270,270))&&
   (p.poseAxes==null||array(p.poseAxes,2,360)&&ranges(p.poseAxes[1],-90,90))&&
   (p.projectile==null||typeof p.projectile==='boolean')&&
   (p.legacyLift==null||typeof p.legacyLift==='boolean')&&
   (p.offset==null||array(p.offset,2,16))&&
   (p.on==null||typeof p.on==='string'&&p.on!==p.id&&p.on.length<=100)&&
   (p.cut==null||Object.hasOwn(C.blockCuts,p.cut))&&
   (p.grid==null||C.validLightGrid(p.grid))&&
   (p.daylight==null||ranges(p.daylight,0,1))&&
   (p.brightness==null||array(p.brightness,2,15)&&p.brightness.every(x=>x>=0))&&
   (!p.pin||array(p.pin,3,4096)));
};
function basis(cam){
 const y=cam.yaw*deg,p=cam.pitch*deg,s=Math.sin(y),c=Math.cos(y),v=Math.sin(p),u=Math.cos(p),sign=cam.java?-1:1;
 return {right:[sign*c,0,-sign*s],up:[s*v,u,c*v],forward:[s*u,-v,c*u],sign};
}
C.projectPoint=(cam,at)=>{
 const v=minus(at,cam.pos),m=basis(cam);
 const horizontal=dot(m.right,v),vertical=dot(m.up,v),forward=dot(m.forward,v);
 const r=(cam.bank||0)*deg,c=Math.cos(r),s=Math.sin(r);
 return {horizontal,vertical,forward,x:cam.shift[0]+(horizontal*c+vertical*s)*cam.f/forward,y:cam.shift[1]-(vertical*c-horizontal*s)*cam.f/forward};
};
C.unprojectPoint=(cam,x,y,z)=>{
 const {forward,right,up}=basis(cam),a=(x-cam.shift[0])/cam.f,b=(cam.shift[1]-y)/cam.f;
 const r=(cam.bank||0)*deg,c=Math.cos(r),s=Math.sin(r),u=a*c-b*s,v=a*s+b*c;
 return cam.pos.map((a,i)=>a+z*(forward[i]+right[i]*u+up[i]*v));
};
C.sceneDimension=data=>data.place?.dim||'local';
function surfaceDepth(pic,cam,data,x,y){
 const col=Math.floor(x*pic.width/1280),row=Math.floor(y*pic.height/720);
 const z=C.pixelDepth(pic,col,row);
 const solid=C.buildBrush?.transparentSurface(data.world,cam,x,y,z);
 return solid?{x,y,z:solid.t}:{x:(col+.5)*1280/pic.width,y:(row+.5)*720/pic.height,z};
}
C.sceneSupport=(pic,cam,data,x,y,clearance=1.84,free=false,surface)=>{
 if(!pic?.depth&&!pic?.sampleDepth||x<0||y<0||x>=1280||y>=720)return null;
 const {x:px,y:py,z}=surface||surfaceDepth(pic,cam,data,x,y);
 if(!(z>.04&&z<4096))return null;
 const hit=C.unprojectPoint(cam,px,py,z+.00045);
 const [i,j,k]=hit.map(Math.floor),v=data.world;
 // Intersect the exact pointer ray with the chosen tread. A moving
 // low-resolution preview should not quantise movement to rendered pixels.
 const uv=surface=>{
  const ray=minus(C.unprojectPoint(cam,x,y,1),cam.pos),t=(surface-cam.pos[1])/ray[1];
  const at=Number.isFinite(t)&&t>0?ray.map((n,j)=>cam.pos[j]+t*n):hit;
  return [clamp(at[0]-i,.001,.999),clamp(at[2]-k,.001,.999)];
 };
 const {width:w,height:h,depth:d,cells,geometry,models}=v;
 const block=t=>t<0||t>=h||i<0||i>=w||k<0||k>=d?0:cells[i+w*(k+d*t)];
 let bottom=j,id=block(j);
 if(!id&&cam.extend!==false&&v.plane&&Math.abs(hit[1]-v.plane.height)<.05){
  const [u,w]=free?uv(v.plane.height):[.5,.5];
  return {at:plus([i+u,v.plane.height,k+w],data.origin),dim:C.sceneDimension(data)};
 }
 if(!id)return null;
 // Ignore a flower or blades of grass. For partial blocks, use the top
 // of the actual support under the block centre (slabs, stairs, paths).
 const decoration=id=>models?.[id]===1||models?.[id]===2||v.decals?.[id];
 while(id&&decoration(id)&&bottom>0)id=block(--bottom);
 if(!id||decoration(id))return null;
 let height=1,ux=.5,uz=.5;
 if(models?.[id]===3||models?.[id]===4){
  const boxes=geometry[id]||[];
  // Select the actual tread of a step. The exact centre can intersect
  // both halves even when the cursor is clearly on the lower one.
  if(models[id]===3&&boxes.length>1&&boxes[0][4]===.5){
   ux=hit[0]-i<.5?.25:.75;uz=hit[2]-k<.5?.25:.75;
  }
  if(free){ux=clamp(hit[0]-i,.001,.999);uz=clamp(hit[2]-k,.001,.999)}
  const supports=boxes.filter(b=>b[0]<=ux&&b[2]<=uz&&b[3]>=ux&&b[5]>=uz);
  if(!supports.length)return null;
  height=Math.max(...supports.map(b=>b[4]));
 }
 if(free){
  const [u,w]=uv(bottom+height);
  const supports=geometry?.[id];
  if(!(models?.[id]===3||models?.[id]===4)||supports?.some(b=>b[4]===height&&b[0]<=u&&b[3]>=u&&b[2]<=w&&b[5]>=w)){
   ux=u;uz=w;
  }
 }
 // A lower slab beneath an upper slab two cells up leaves two full
 // blocks of headroom. Use the solid bounds, including the underside.
 const top=height+clamp(clearance,.01,16)-1e-5;
 for(let offset=1;offset<top;offset++){
  const above=block(bottom+offset);
  if(!above||decoration(above))continue;
  if(models?.[above]===3||models?.[above]===4&&!v.transforms?.[above]){
   const overlaps=b=>b[1]+offset<top&&b[0]<ux+.28&&b[2]<uz+.28&&b[3]>ux-.28&&b[5]>uz-.28;
   if(!geometry[above]?.some(overlaps))continue;
  }
  return null;
 }
 return {at:plus([i+ux,bottom+height,k+uz],data.origin),dim:C.sceneDimension(data)};
};
C.lookAtCamera=(cam,origin,p)=>C.turn(Math.atan2(cam.pos[0]+origin[0]-p.at[0],cam.pos[2]+origin[2]-p.at[2])/deg);
function crop(b){
 const scale=b.zoom*.01+b.blur*4/1280,sy=b.zoom*.01+b.blur*4/720;
 const x=640*(1-b.zoom*.01),y=360*(1-b.zoom*.01);
 return {scale,sy,x:x+clamp(b.dx,x,-x)-b.blur*2,y:y+clamp(b.dy,y,-y)-b.blur*2};
}
C.stageHeading=(cam,yaw)=>C.turn(180+cam.yaw-(cam.java?-1:1)*yaw);
// Model right, up and forward in the world's coordinate convention.
C.stageBasis=(p,java)=>{
 const c=Math.cos(p.heading*deg),s=Math.sin(p.heading*deg),sign=java?-1:1;
 return [[-sign*c,0,sign*s],[0,1,0],[s,0,c]];
};
// Freeze the view that authored a 2D pose. It is a basis relative to
// the stand, never the camera currently orbiting or monitoring it.
C.stageAxes=(cam,p)=>[C.turn((cam.java?-1:1)*(180+cam.yaw-p.heading)),cam.pitch];
C.restoreStagePose=(a,p,cam)=>{
 if(!a||a.uid||p.poseAxes||!cam)return;
 if(p.tilt==null&&p.pin&&Number.isFinite(a.pitch))p.tilt=a.pitch-cam.pitch;
 if(!p.tilt&&!a.roll&&!a.rotation)return;
 p.poseAxes=C.stageAxes(cam,p);
 // Old airborne poses used the saved camera's tilted support plane.
 // Retain its pivot on migration, without changing any world coordinates.
 if(p.raise>0&&(p.tilt||a.rotation))p.legacyLift=true;
};
// A flying item rotates around its centre in world space. Existing display
// props continue to use the original inventory grip and floor anchor.
C.flightItem=k=>/^item\/(?:arrow|spectral_arrow|trident|egg|snowball|ender_pearl|wind_charge|fire_charge)$/.test(k);
C.worldRig=(a,p)=>{
 if(p?.projectile&&a?.modelOnly&&C.flightItem(a.right)){
  const right={...a.hands.right,pitch:0,yaw:0,roll:a.modelRoll??a.roll??0,scale:100};
  return {...a,stagePose:[p.tilt||0,0,0,0,0],inFlight:true,roll:0,rotation:0,shadow:0,hands:{...a.hands,right}};
 }
 // This override belongs to the stand. A flat cutout may have been
 // intentionally shadowless against a painted backdrop.
 if(a&&p?.groundShadow!=null)a={...a,shadow:p.groundShadow};
 // Imported props have a stand, not a wrist. Resolve their tilt and bank
 // before applying the world heading and the independent camera pitch.
 if(p&&a?.modelOnly&&a.stageLabel&&a.hands.right.cuboids)
  return {...a,modelPivot:true,stagePose:[p.tilt||0,a.roll||0,0,0,0],roll:0};
 if(!p||!a||a.motes||a.stageBlock||a.modelOnly||a.crystalOnly)return a;
 const tilt=p.tilt||0,roll=a.roll||0,spin=a.rotation||0;
 if(!tilt&&!roll&&!spin)return a;
 const stagePose=[tilt,roll,spin,...(p.poseAxes||[0,0])];
 if(p.legacyLift&&p.raise>0&&!a.uid&&!a.mob)stagePose.push(true);
 return {...a,stagePose,roll:0,rotation:0};
};
// The anchor can be behind the eye while a wing, a limb or a held
// object is still in front of it. Cull a conservative pose envelope
// against planes, not the 2D projection of the foot.
const radii=new Map();
function radiusOf(a,p){
 if(!a)return 1.8; // crowd / handles without a rig
 if(C.isParticle(a)){
  const line=C.particleLine(a)?(a.particleVector?Math.hypot(...a.particleVector):a.particleLength):0;
  return 1+line+2*(a.particleSize+a.particleSpread)+Math.abs(a.particlePath)+Math.abs(a.particleLift)+Math.abs(a.particleGravity);
 }
 if(!a.uid&&!a.angles&&!a.hands)return 2;
 let model=C.navigationSubject(a,p);
 if(!model)return 3;
 // Rotating around the stand preserves a model's bounding sphere.
 if(model.modelPivot)model={...model,stagePose:null};
 const key=C.rigGeneration()+'|'+C.actorKey({...model,yaw:0,pitch:0,roll:0,sceneLens:null},32,null);
 if(radii.has(key))return radii.get(key);
 const {origin,faces}=C.navigationModel(model);
 let r=0;
 for(const f of faces)for(const p of [f.p,f.p1,f.p2,f.p3])r=Math.max(r,Math.hypot(...minus(p,origin)));
 if(radii.size>=192)radii.delete(radii.keys().next().value);
 const radius=Math.max(1.05,r/32+.12);
 radii.set(key,radius);return radius;
}
C.stageProjection=(b,p,a)=>{
 const view=b.view,{cam,origin}=view;
 const pos=minus(p.at,origin);
 pos[1]+=(p.raise||0)+(p.cut==='upper'?p.height*.25:0);
 const q=C.projectPoint(cam,pos),unit=p.height/32,c=b.printCrop||crop(b);
 const {horizontal,vertical,forward}=q;
 const f=cam.f*c.scale,bank=(cam.bank||0)*deg,co=Math.cos(bank),si=Math.sin(bank);
 const u=horizontal*co+vertical*si,v=vertical*co-horizontal*si;
 const cx=c.x+cam.shift[0]*c.scale,cy=c.y+cam.shift[1]*c.sy;
 // A positive virtual film distance conditions the projection without
 // changing a vertex's true depth or the principal point.
 const reference=Math.max(.04,forward,p.height*f/2320,Math.max(Math.abs(u),Math.abs(v))*f/2800);
 const x=cx+u*f/reference,y=cy-v*cam.f*c.sy/reference;
 const size=p.height*f/reference;
 const sign=cam.java?-1:1,yaw=C.turn(sign*(180+cam.yaw-p.heading));
 let hidden=view.dimension!==p.dim;
 if(!hidden&&(forward<=.04||x<0||x>1280||y<0||y>720)){
  const R=p.height*(p.id&&!a?5:radiusOf(a,p));
  const outside=(dist,edge)=>dist*f>edge*forward+R*Math.hypot(f,edge);
  hidden=forward+R<=.04||outside(-u,cx)||outside(u,1280-cx)||outside(v,cy)||outside(-v,720-cy);
 }
 const sceneLens={unit,horizontal,vertical,forward};
 if(reference!==forward)sceneLens.reference=reference;
 if(size>360||reference!==forward||a?.id==='mob-ender-dragon'||C.isParticle(a)){
  // Visible film rectangle in the local (unbanked) image, with a rim margin.
  const spin=a?.uid&&!C.isScenePanel(a)&&!Object.hasOwn(C.mobs,a.id)?a.angle||0:0;
  const r=(spin+(cam.bank||0))*deg,cs=Math.cos(r),sn=Math.sin(r);
  const dx=640-x,dy=360-y,w=Math.abs(640*cs)+Math.abs(360*sn)+14,h=Math.abs(640*sn)+Math.abs(360*cs)+14;
  const X=dx*cs+dy*sn,Y=dy*cs-dx*sn,k=32/size;
  sceneLens.viewport=[(X-w)*k,(Y-h)*k,(X+w)*k,(Y+h)*k];
 }
 return {x,y,size,yaw,pitch:clamp(cam.pitch+(p.tilt||0),-180,180),sceneLens,hidden};
};
C.subjectId=a=>a.uid||a.id;
C.blockCuts={full:'整块',lower:'下半砖',upper:'上半砖'};
C.isStageBlock=a=>a?.id==='resource-icon'&&a.resource?.startsWith('block/');
// Intersect the near face in local coordinates. Projected bounds alone cannot
// distinguish a block's top from its walls, especially with a tilted camera.
const unitAxes=[[1,0,0],[0,1,0],[0,0,1]];
function rayBox(pos,ray,lo,hi){
 let enter=-Infinity,exit=Infinity,axis=-1,sign=0;
 for(let i=0;i<3;i++){
  if(Math.abs(ray[i])<1e-9){if(pos[i]<lo[i]||pos[i]>hi[i])return null;continue}
  const a=(lo[i]-pos[i])/ray[i],b=(hi[i]-pos[i])/ray[i];
  const t=Math.min(a,b);
  if(t>enter){enter=t;axis=i;sign=a<b?-1:1}
  exit=Math.min(exit,Math.max(a,b));
  if(exit<enter)return null;
 }
 return axis>=0&&enter>.025?{axis,sign,t:enter}:null;
}
C.buildRayBox=rayBox;
function blockShape(p){
 const r=p.height*.25,h=(p.heading-180)*deg,c=Math.cos(h),s=Math.sin(h);
 const axes=[[c,0,-s],[0,1,0],[s,0,c]],half=[r,!p.cut||p.cut==='full'?r:r/2,r];
 const centre=plus(p.at,[0,(p.raise||0)+(p.cut==='upper'?r:0)+half[1],0]);
 return {centre,axes,half};
}
const basisDot=(axes,v)=>axes.map(axis=>dot(axis,v));
C.pickBlockFace=(pos,ray,p)=>{
 const b=blockShape(p);
 const hit=rayBox(basisDot(b.axes,minus(pos,b.centre)),basisDot(b.axes,ray),b.half.map(n=>-n),b.half);
 if(!hit)return null;
 const normal=b.axes[hit.axis].map(v=>v*hit.sign);
 const axis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
 return {axis,sign:Math.sign(normal[axis]),t:hit.t};
};
const spanOn=(shape,axis)=>dot(basisDot(shape.axes,axis).map(Math.abs),shape.half);
function attachFace(base,next,face){
 const normal=base.axes[face.axis],move=blockShape(next);
 const step=(base.half[face.axis]+spanOn(move,normal))*face.sign;
 const at=minus(plus(base.centre,normal.map(n=>step*n)),minus(move.centre,next.at));
 // Placing slabs side by side preserves their cell floor, even for different cuts.
 if(face.axis!==1)at[1]=base.floor-(next.raise||0);
 return {at,dim:next.dim};
}
// Additional stage blocks are not baked into the world's depth map.
// Resolve the closest face before using the terrain behind it. A side
// face blocks the brush too, so a hidden row cannot be painted by accident.
C.teamSurface=(pic,cam,data,x,y,stands,height)=>{
 if(!pic?.depth&&!pic?.sampleDepth||x<0||x>=1280||y<0||y>=720)return null;
 const surface=surfaceDepth(pic,cam,data,x,y),depth=surface.z;
 const ray=minus(C.unprojectPoint(cam,x,y,1),cam.pos),pos=plus(cam.pos,data.origin);
 let limit=depth>.04?depth+.002:Infinity,onBlock;
 for(const p of stands){
  if(!p.cut||p.dim!==C.sceneDimension(data))continue;
  const {axes,centre,half}=blockShape(p);
  const face=rayBox(basisDot(axes,minus(pos,centre)),basisDot(axes,ray),half.map(n=>-n),half);
  if(!face||face.t>=limit)continue;
  limit=face.t;
  onBlock=face.axis===1&&face.sign>0?[Math.floor(pos[0]+limit*ray[0])+.5,centre[1]+half[1],Math.floor(pos[2]+limit*ray[2])+.5]:null;
 }
 return onBlock===undefined?C.sceneSupport(pic,cam,data,x,y,height,false,surface)?.at||null:onBlock;
};
// Rasterize small footprints once per stroke, including raised and
// turned platforms. Treat partial overlaps as obstacles at shoulder height.
C.teamPlatforms=(stands,dim)=>{
 const map=new Map();
 for(const p of stands){
  if(!p.cut||p.dim!==dim)continue;
  const {axes,centre:c,half:h}=blockShape(p),bound=h[0]*Math.SQRT2+.29;
  const reach=.28*(Math.abs(axes[0][0])+Math.abs(axes[0][2]));
  for(let x=Math.floor(c[0]-bound);x<=c[0]+bound;x++)for(let z=Math.floor(c[2]-bound);z<=c[2]+bound;z++){
   const u=x+.5-c[0],v=z+.5-c[2],local=basisDot(axes,[u,0,v]);
   const margin=h[0]-Math.max(Math.abs(local[0]),Math.abs(local[2]));
   if(margin< -reach||Math.max(Math.abs(u),Math.abs(v))>h[0]*(reach/.28)+.28)continue;
   const key=x+','+z;
   if(!map.has(key))map.set(key,[]);
   map.get(key).push({lo:c[1]-h[1],hi:c[1]+h[1],support:margin>=.09});
  }
 }
 return map;
};
C.blockNeighbour=(cam,origin,x,y,p,next)=>{
 const pos=plus(cam.pos,origin),ray=minus(C.unprojectPoint(cam,x,y,1),cam.pos);
 const base=blockShape(p);base.floor=p.at[1]+(p.raise||0);
 const start=basisDot(base.axes,minus(pos,base.centre)),dir=basisDot(base.axes,ray);
 const face=rayBox(start,dir,base.half.map(n=>-n),base.half);
 if(!face)return null;
 return attachFace(base,next,face);
};
C.worldNeighbour=(pic,cam,data,x,y,next)=>{
 if(!pic?.depth&&!pic?.sampleDepth||x<0||y<0||x>=1280||y>=720)return null;
 const {x:px,y:py,z}=surfaceDepth(pic,cam,data,x,y);
 if(!(z>.04&&z<4096))return null;
 const ray=minus(C.unprojectPoint(cam,px,py,1),cam.pos);
 const cell=cam.pos.map((n,i)=>Math.floor(n+ray[i]*(z+.00045)));
 const [i,j,k]=cell,{width:w,height:h,depth:d,cells,geometry,models,decals}=data.world;
 if(i<0||j<0||k<0||i>=w||j>=h||k>=d)return null;
 const id=cells[i+w*(k+d*j)];
 if(!id||models?.[id]===1||models?.[id]===2||decals?.[id])return null;
 const boxes=geometry?.[id]?.length?geometry[id]:[[0,0,0,1,1,1]];
 const start=minus(cam.pos,cell);
 for(const box of boxes){
  const lo=box.slice(0,3),hi=box.slice(3,6),face=rayBox(start,ray,lo,hi);
  if(!face||Math.abs(face.t-z)>.004)continue;
  // Tops go through sceneSupport to retain stair, headroom and free placement.
  if(face.axis===1&&face.sign>0)return null;
  const centre=plus(cell,data.origin).map(n=>n+.5),half=[.5,.5,.5];
  const axis=face.axis;
  centre[axis]+=(hi[axis]+lo[axis]-1)*.5;half[axis]=(hi[axis]-lo[axis])*.5;
  return attachFace({centre,half,axes:unitAxes,floor:data.origin[1]+j},next,face);
 }
 return null;
};
C.blockOutline=p=>{
 const box=blockShape(p),corners=[];
 for(let j=0;j<8;j++){
  let v=box.centre;
  for(let i=0;i<3;i++)v=plus(v,box.axes[i].map(n=>n*box.half[i]*(j&(1<<i)?1:-1)));
  corners.push(v);
 }
 return corners;
};
C.occupiedCell=(p,blocks)=>{
 const a=blockShape(p);
 return blocks.some(b=>{
  if(!b.cut||b.id===p.id||p.dim!==b.dim)return false;
  const s=blockShape(b),v=minus(s.centre,a.centre);
  return [...a.axes,s.axes[0],s.axes[2]].every(ax=>Math.abs(dot(v,ax))<spanOn(a,ax)+spanOn(s,ax)-1e-5);
 });
};
C.blockTop=(p,a)=>{
 const at=p.at.slice();at[1]+=(p.raise||0)+p.height*(a.blockCut==='lower'?.25:.5);
 return {at,dim:p.dim,on:p.id};
};
// Single-level supports deliberately cannot form a cycle. Moving, raising
// or resizing a support keeps the subject's feet on its actual upper face.
C.restack=(stage,subjects)=>{
 const base=new Map();
 for(const a of subjects)if(C.isStageBlock(a)){
  const p=stage.find(p=>p.id===a.uid);
  if(p){delete p.on;p.cut=a.blockCut||'full';base.set(p.id,C.blockTop(p,a))}
 }
 for(const p of stage)if(p.on){
  const hit=base.get(p.on);
  if(hit){
   p.at=hit.at.slice();p.dim=hit.dim;
   if(p.offset){p.at[0]+=p.offset[0];p.at[2]+=p.offset[1]}
  }else{delete p.on;delete p.offset}
 }
};
C.isSpatial=d=>C.isParticle(d)||d.type==='mob'||d.id==='platform'||d.id==='floating-crystal'||d.id==='atlas-model'||d.solid===true;
C.spatialLabel=d=>C.isParticle(d)||C.isScenePanel(d)||Object.hasOwn(C.mobs,d.id)||d.id==='floating-crystal'||d.id==='atlas-model'||
 d.id==='resource-icon'&&(d.resource?.startsWith('item/')||d.resource?.startsWith('block/'));
C.spatialChoices=()=>[...new Set([...C.handBlocks,...C.platformBlocks])].map(k=>'block/'+k).filter(k=>C.handBlock(k));
C.stageScale=a=>C.isScenePanel(a)?1.4:({'mob-ghast':8,'mob-happy-ghast':8,'mob-phantom':2.6,'mob-giant':12,'mob-elder-guardian':4.7,'mob-cave-spider':1.4,'mob-wither-skeleton':2.4,'mob-bee':1.2,'mob-wither':3.8,'mob-slime':4,'mob-magma':4,'floating-crystal':3}[a.id]||2);
C.stageLift=a=>C.isScenePanel(a)?1.06:C.isParticle(a)?1.25:({'mob-ghast':2.5,'mob-happy-ghast':2.5,'mob-phantom':3,'mob-blaze':.5,'mob-bee':1,'mob-bat':1.5,'mob-allay':.95,'mob-vex':1,'mob-breeze':.15,'mob-ender-dragon':4,'mob-parrot':a.mobPose==='perch'?0:.68,'floating-crystal':.65}[a.id]||0);
const pin=a=>[a.x,a.y,a.uid?a.width:a.size];
C.placedStand=(b,a)=>{
 const p=b?.view?.stage?.find?.(q=>q.id===C.subjectId(a));
 if(!p||a.uid&&!C.spatialLabel(a)||p.pin&&pin(a).some((v,i)=>Math.abs(v-p.pin[i])>.001))return null;
 return p;
};
C.stageSubjects=s=>[...s.actors,...s.labels.filter(C.spatialLabel)];
const orient=d=>d.id==='floating-crystal'?['crystalYaw','crystalPitch']:Object.hasOwn(C.mobs,d.id)?['mobYaw','mobPitch']:['modelYaw','modelPitch'];
C.stageOrient=orient;
// An off-centre stand sees a different ray from the optical axis. Match
// that ray to the original 2D lens, including its principal point. Solve
// in world space once. Orbit, camera switches and dragging an existing
// stand must never re-aim its limbs or rebake an equipped wrist.
C.placeFromLayer=(a,p,cam,origin)=>{
 if(C.isStageBlock(a)||C.isParticle(a))return;
 const at=minus(p.at,origin),unit=p.height/32;
 at[1]+=p.raise||0;
 if(a.uid){
  const [h,v]=orient(a),yaw=a[h]||0;
  at[1]+=C.isScenePanel(a)?0:p.height*.5;
  const [x,y,z]=minus(at,cam.pos);
  p.heading=C.stageHeading({...cam,yaw:Math.atan2(x,z)/deg},yaw);
  p.tilt=clamp((a[v]||0)+Math.atan2(y,Math.hypot(x,z))/deg,-75,75);
  return;
 }
 const film=C.poseFilm(a),{eye:[u,v,w],boots}=film,len=Math.hypot(u,v,w),span=Math.hypot(v,w);
 if(!boots.length||span<1e-6)return;
 const {horizontal,vertical,forward}=C.projectPoint(cam,at);
 const co=Math.cos(cam.pitch*deg),si=Math.sin(cam.pitch*deg);
 const ray=[-horizontal/unit,(-vertical*co+forward*si)/unit,(forward*co+vertical*si)/unit];
 // The world anchor is the centre of the supporting boot edge, not
 // the pelvis. At close range include that offset in the sight line.
 let pivot=[0,-14,0],turn=0,look=0;
 for(let i=0;i<4;i++){
  const [x,y,z]=plus(ray,pivot);
  look=clamp(Math.asin(clamp(y*len/(Math.max(1e-6,Math.hypot(x,y,z))*span),-1,1))-Math.atan2(v,w),-Math.PI/2,Math.PI/2);
  const c=Math.cos(look),s=Math.sin(look);
  turn=Math.atan2(x,z)-Math.atan2(u,w*c-v*s);
  const up=([,y,z])=>y*c+z*s;
  const low=Math.min(...boots.map(up)),touch=boots.filter(t=>up(t)<low+2.25-1e-8);
  let px=0,pz=0;
  for(const [bx,by,bz] of touch){px+=bx;pz+=bz*c-by*s}
  const r=Math.cos(turn),t=Math.sin(turn);
  pivot=[(r*px+t*pz)/touch.length,low,(r*pz-t*px)/touch.length];
 }
 // A strong wide-angle lens stretches objects near the border. Compare
 // the projected joints after removing just image translation and uniform
 // zoom. Keep the better of the central and sight-line solutions, then
 // refine only the two world angles around it. No mesh per trial.
 const points=film.points,n=points.length;
 const meanX=points.reduce((s,v)=>s+v.x,0)/n,meanY=points.reduce((s,v)=>s+v.y,0)/n;
 const bank=(cam.bank||0)*deg,cb=Math.cos(bank),sb=Math.sin(bank);
 function score(theta,angle){
  if(Math.abs(angle)>Math.PI/2)return -Infinity;
  const r=Math.cos(theta),t=Math.sin(theta),u=Math.cos(angle),v=Math.sin(angle);
  let low=Infinity;
  for(const b of boots)low=Math.min(low,b[1]*u+b[2]*v);
  let ax=0,az=0,count=0;
  for(const [x,y,z] of boots)if(y*u+z*v<low+2.25-1e-8){ax+=x;az+=z*u-y*v;count++}
  ax/=count;az/=count;
  let su=0,sv=0,s2=0,corr=0;
  for(const pt of points){
   const [x,y,z]=pt.p,w=z*u-y*v-az;
   const dy=y*u+z*v-low,dz=w*r-(x-ax)*t;
   const d=forward/unit-dy*si-dz*co;
   if(d<=.04/unit)return -Infinity;
   const h=(horizontal/unit+(x-ax)*r+w*t)/d,k=(vertical/unit+dy*co-dz*si)/d;
   const X=h*cb+k*sb,Y=h*sb-k*cb;
   su+=X;sv+=Y;s2+=X*X+Y*Y;
   corr+=(pt.x-meanX)*X+(pt.y-meanY)*Y;
  }
  return corr>0?corr*corr/Math.max(1e-12,s2-(su*su+sv*sv)/n):-Infinity;
 }
 let quality=score(turn,look);
 const consider=(y,x)=>{
  const next=score(y,x);
  if(next>quality){turn=y;look=x;quality=next}
 };
 consider(0,cam.pitch*deg);
 for(let step=.12;step>.0006;step*=.5){
  const yaw=turn,pitch=look;
  for(const dir of [-step,step]){consider(yaw+dir,look);consider(turn,pitch+dir)}
 }
 p.heading=C.stageHeading(cam,a.yaw+turn/deg);
 p.tilt=a.pitch-look/deg;
 p.poseAxes=[C.turn(a.yaw),look/deg];
};
// A 2D position edit releases a world anchor. A turn updates the saved
// heading, so the next orbit keeps the same world-facing direction.
C.syncStands=s=>{
 const b=s.background;if(!b.view?.stage?.length)return;
 const lookup=new Map(C.stageSubjects(s).map(a=>[C.subjectId(a),a]));
 b.view.stage=b.view.stage.filter(p=>{
  const a=lookup.get(p.id);
  if(!a||a.bind||!C.placedStand(b,a))return false;
  const yaw=a.uid?a[orient(a)[0]]:a.yaw;
  if(Number.isFinite(yaw)&&!C.stageProjection(b,p,a).hidden){
   const cam=b.view.cam;
   p.heading=C.stageHeading(cam,yaw);
   const pitch=a.uid?a[orient(a)[1]]:a.pitch;
   const max=a.uid?75:180;
   if(Number.isFinite(pitch)&&pitch!==clamp(cam.pitch+(p.tilt||0),-max,max)){
    p.tilt=pitch-cam.pitch;
    if(!a.uid)p.poseAxes=C.stageAxes(cam,p);
   }
  }
  return true;
 });
 C.restack(b.view.stage,Array.from(lookup.values()));
};
// Keep 2D controls and the saved anchor in sync when the user crops a
// world image. A crop must never reset a pose or re-bind a released layer.
C.applyStands=(s,cropping=false)=>{
 const b=s.background;
 if(!b.view?.stage?.length)return;
 C.restack(b.view.stage,C.stageSubjects(s));
 for(const a of C.stageSubjects(s)){
  const p=b.view.stage.find(p=>p.id===C.subjectId(a));
  if(!p||cropping&&!C.placedStand(b,a))continue;
  const q=C.stageProjection(b,p,a),{yaw,pitch,hidden}=q;
  const x=clamp(q.x,-4095,4095),y=clamp(q.y,-4095,4095),size=clamp(q.size,1,2400);
  if(!hidden){
   if(a.uid){
    const [h,v]=orient(a),ratio=(C.byLabel[a.id]?.width||200)/435;
    if(a.id==='resource-icon'){a.solid=true;a.modelRoll??=0}
    if(C.isScenePanel(a)){
     const image=C.floatPlanes.panelTile(a);
     Object.assign(a,{x,y,width:clamp(size*Math.min(1,image.aspect??image.width/image.height),1,3600)});
    }else Object.assign(a,{x,y:clamp(y-size*.45,-4096,4096),width:clamp(size*ratio,1,3600)});
    if(!cropping)Object.assign(a,{bind:'',[h]:yaw,[v]:clamp(pitch,-75,75)});
   }else{
    Object.assign(a,{x,y,size});
    if(!cropping)Object.assign(a,{yaw,pitch,facing:'fixed',keepView:true});
   }
  }
  p.pin=pin(a);if(b.keptFeet)delete b.keptFeet[p.id];
 }
};
function renderProxy(d,q){
 const a=Object.hasOwn(C.mobs,d.id)?C.mobActor(d):C.blankActor();
 if(!a)return null;
 const [yaw,pitch]=orient(d);
 Object.assign(a,q,{id:d.uid,stageLabel:true,stageAlpha:d.opacity,visible:d.visible,lane:d.lane,rotation:d.angle||0,mirror:!!d.flip,
  mask:d.mask,depthBlur:d.depthBlur||0,exposure:d.exposure??100,pose:'calm',rim:10,yaw:d[yaw]??q.yaw,pitch:d[pitch]??q.pitch});
 if(C.isSetProp?.(d)){
  Object.assign(a,{setPiece:C.propShape(d),roll:d.modelRoll,rim:0,outline:0,glint:false});
 }else if(C.isParticle(d)){
  Object.assign(a,{motes:d,shadow:0,roll:d.modelRoll,rim:0,outline:0,glint:false});
 }else if(C.isScenePanel(d)){
  // Public copies have no file key. Forward the swatch to both the
  // viewport and the cover renderer so the panel keeps its original shape.
  const {id,file,placeholder,picture,gui,floatPanel,panelSize}=d;
  Object.assign(a,{sheet:{id,file,placeholder,picture,gui,floatPanel,panelSize},shadow:0,rim:0,outline:0,glint:false});
 }else if(d.id==='atlas-model'){
  Object.assign(a,{right:d.file,modelOnly:true,roll:d.modelRoll});
  a.hands.right.cuboids=d.cuboids;
 }else if(d.id==='floating-crystal'){
  Object.assign(a,{crystalOnly:true,crystalPhase:d.crystalPhase});
 }else if(d.id==='resource-icon'){
  const k=d.resource;
  if(k.startsWith('block/')&&(C.handBlock(k)||C.tex(k))){a.stageBlock=k;a.stageBlockCut=d.blockCut}
  else if(k.startsWith('item/')&&(C.tex(k)||k==='item/shield')){
   a.modelOnly=true;a.right=k;a.modelRoll=d.modelRoll;
   const h=a.hands.right;h.y=8.6;h.z=-.35;h.yaw=68;h.pitch=-24;
   if(k==='item/arrow'&&d.arrowTint)h.arrowTint=d.arrowTint;
  }else return null;
 }
 return a;
}
C.navigationSubject=(d,p)=>C.worldRig(d.uid?renderProxy(d,{}):d,p);
C.solidResourceImage=(d,width,light=C.defaultLight,gunwales=false)=>{
 const a=renderProxy(d,{yaw:d.modelYaw??328,pitch:d.modelPitch??17});
 if(gunwales&&d.id==='row-boat')a.setPiece.gunwales=true;
 if(!a)return C.resourceIcon(d.resource);
 a.unit=true;a.roll=d.modelRoll||0;
 return C.actorRender(a,C.clamp(width*2,100,1580),{...light,skipProjection:true}).img;
};
// Public templates keep the optical projection, but never a user's world,
// absolute coordinates, build, camera list, light grid or depth map. A
// projected particle is still a set of 3D sprites, not a resized 2D sheet.
const frameKeys=new Set(['lens','crop','anchors','depth','cast']);
const anchorKeys=new Set(['id','at','height','heading','tilt','poseAxes','legacyLift','cut','pin','hidden','daylight']);
const only=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.has(k));
const asCamera=([f,yaw,pitch,bank,java,x,y])=>({pos:[0,0,0],f,yaw,pitch,bank,java:!!java,shift:[x,y]});
// Store only bounded photometric settings. Do not copy world names,
// dimensions, terrain samples, camera paths or the original sky texture.
C.copyStageLight=l=>{
 if(!l||!['vanilla','studio','manual'].includes(l.style))return;
 const light={style:l.style};
 if(l.style==='manual')return light;
 for(const [k,min,max] of [['daylight',.01,1],['exposure',0,4],['cloudCover',0,1],['skyFloor',0,1]]){
  if(Number.isFinite(l[k]))light[k]=clamp(l[k],min,max);
 }
 if(Array.isArray(l.light)&&l.light.length===3&&l.light.every(n=>ranges(n,0,10)))light.light=l.light.slice();
 if([8,12,21].includes(l.voxelEra))light.voxelEra=l.voxelEra;
 if(l.night===true)light.night=true;
 return light;
};
const frameLighting=b=>C.copyStageLight(b.stageLight)??{style:'vanilla',daylight:.86,exposure:1,voxelEra:21};
C.frameBase=(s,rows)=>{
 const ids=new Set(s.actors.filter(a=>a.visible).map(a=>a.id));
 const origin=rows.find(p=>!p.hidden&&ids.has(p.id))||rows.find(p=>!p.hidden);
 if(!origin)return;
 const centre=origin.at.slice();
 if(s.labels.some(l=>l.uid===origin.id&&C.isScenePanel(l)))centre[1]-=origin.height*.5+1;
 return centre;
};
// One ray plane for the shared preview. It uses the actual shot lens,
// including bank and off-axis crops. No save, resource download or WebGL.
C.printGround=s=>{
 const {frame,background:b}=s,base=C.frameBase(s,frame.anchors);
 if(!base)return C.pictureSource(b);
 const cam=asCamera(frame.lens),[sx,sy,cx,cy]=frame.crop;
 const light=frameLighting(b),night=light.night||light.daylight<.55;
 const sky=night?[25,33,63]:[113,169,235],haze=night?[100,117,153]:[202,225,246];
 const grass=night?[49,75,66]:[111,157,74];
 const w=960,h=540,c=C.canvas(w,h),g=c.getContext('2d'),im=g.createImageData(w,h);
 const ray=(x,y)=>C.unprojectPoint(cam,(x*1280/w-cx)/sx,(y*720/h-cy)/sy,1);
 const start=ray(.5,.5),du=minus(ray(1.5,.5),start),dv=minus(ray(.5,1.5),start);
 const surface=Math.min(-.12,base[1]),data=im.data;
 for(let y=0,k=0;y<h;y++){
  let rx=start[0]+dv[0]*y,ry=start[1]+dv[1]*y,rz=start[2]+dv[2]*y;
  for(let x=0;x<w;x++,rx+=du[0],ry+=du[1],rz+=du[2]){
   const z=ry<0?surface/ry:Infinity;
   let rgb=sky,blend=Math.min(1,Math.max(0,ry*2.5)),shade=1;
   if(z<128){
    const u=rx*z-base[0]+.5,v=rz*z-base[2]+.5,i=Math.floor(u),j=Math.floor(v);
    let n=Math.imul(Math.floor(u*16),73856093)^Math.imul(Math.floor(v*16),19349663);
    n=Math.imul(n^(n>>>13),1274126177);
    const pattern=((i+j)&1)*.035+((n>>>25)-64)*.0012*Math.max(0,1-z/24);
    shade=.97+pattern-(u-i<.016||v-j<.016?.085:0);
    rgb=grass;blend=Math.max(0,(1-z/128)/(1+z*z*.0024));
   }
   for(let i=0;i<3;i++)data[k++]=haze[i]+(rgb[i]*shade-haze[i])*blend;
   data[k++]=255;
  }
 }
 g.putImageData(im,0,0);return c;
};
// A shared frame contains camera-relative coordinates only. Translate the
// whole shot once and reflect the world X axis across Java/local views.
C.layoutPlacement=(s,at,data)=>{
 const frame=s.frame;
 if(!frame?.anchors?.length||!C.validPrintFrame(frame)||!array(at))throw Error('请选用含 3D 布景的工程。');
 const view=C.printBackdrop({...s,background:{...s.background,view:null}}).view;
 const items=new Map(C.stageSubjects(s).filter(a=>a.visible).map(a=>[C.subjectId(a),a]));
 const rows=view.stage.filter(p=>items.has(p.id)&&!p.hidden);
 const base=C.frameBase(s,rows);
 if(!base)throw Error('工程中没有可放置的 3D 对象。');
 const dim=C.sceneDimension(data),cam=view.cam;
 const sign=!!cam.java===!!data.place?1:-1;
 const convert=a=>[sign*a[0],a[1],a[2]];
 const eye=minus(at,convert(base)),origin=data.origin;
 const stands=rows.map(row=>{
  const {id,height,tilt,poseAxes,cut,heading}=row;
  return {id,at:plus(eye,convert(row.at)),height,heading:sign*heading,tilt,poseAxes:poseAxes?.slice(),cut,dim,raise:0};
 });
 const [sx,sy,x,y]=frame.crop;
 const opt={at:minus(eye,origin),angle:sign*cam.yaw,elevation:cam.pitch,bank:cam.bank,
  f:cam.f*sx,side:cam.shift[0]*sx+x-640,shiftY:cam.shift[1]*sy+y,distance:0,fly:true,extend:true};
 const lens={...C.orbitCamera(opt),java:!!data.place};
 if(!C.validStage({origin,cam:lens,opt,stage:stands}))throw Error('布景或机位超出可用范围。');
 const keys=new Set(stands.map(p=>p.id)),filter=a=>keys.has(C.subjectId(a));
 return {opt,stands,actors:s.actors.filter(filter),labels:s.labels.filter(filter)};
};
C.validPrintFrame=frame=>{
 if(frame==null)return true;
 if(!only(frame,frameKeys)||(frame.cast!=null&&typeof frame.cast!=='boolean')||typeof frame.depth!=='boolean'||!array(frame.lens,7,8192)||![0,1].includes(frame.lens[4])||!array(frame.crop,4,8192)||
   !ranges(frame.crop[0],.1,16)||!ranges(frame.crop[1],.1,16)||!Array.isArray(frame.anchors)||frame.anchors.length>C.stageCapacity)return false;
 const stage=[];
 for(const p of frame.anchors){
  if(!only(p,anchorKeys)||!array(p.at,3,100000)||!array(p.pin,3,4096)||p.pin[2]<=0||
    typeof p.hidden!=='boolean'||!/^[-_a-zA-Z0-9]{1,100}$/.test(p.id))return false;
  stage.push({...p,dim:'local'});
 }
 return C.validStage({origin:[0,0,0],cam:asCamera(frame.lens),stage});
};
C.capturePrintFrame=s=>{
 const b=s.background,v=b.view;
 if(!v?.stage?.length)return s.frame&&structuredClone(s.frame);
 const {cam,origin}=v,c=crop(b),anchors=[];
 for(const a of C.stageSubjects(s)){
  const p=C.placedStand(b,a);
  if(!p)continue;
  const at=minus(minus(p.at,origin),cam.pos);
  at[1]+=p.raise||0;
  const hidden=p.dim!==v.dimension||!C.stageIncluded(v,a,p)||!array(at,3,100000);
  const point={id:p.id,at:hidden?[0,0,0]:at,hidden,height:p.height,heading:p.heading,pin:pin(a)};
  for(const k of ['tilt','poseAxes','legacyLift','cut'])if(p[k]!=null)point[k]=structuredClone(p[k]);
  if(v.match!==false&&p.daylight!=null)point.daylight=p.daylight;
  anchors.push(point);
 }
 if(!anchors.length)return;
 const cast=v.render?.cast!==false&&(v.light?.style!=='vanilla'||v.match===false);
 return {cast,lens:[cam.f,cam.yaw,cam.pitch,cam.bank||0,+!!cam.java,...cam.shift],crop:[c.scale,c.sy,c.x,c.y],depth:!!(b.depthFile||b.liveDepth),anchors};
};
// Resolve a virtual camera only for rendering. The copy has no linked world
// and stays draggable in the 2D editor. Offsets are always measured from the
// saved pin so repeated saves, previews and exports cannot accumulate drift.
C.printBackdrop=s=>{
 const b=s.background,frame=s.frame;
 if(b.view?.stage?.length||!frame?.anchors?.length)return b;
 const [scale,sy,x,y]=frame.crop,cam=asCamera(frame.lens),stage=[];
 const view={origin:[0,0,0],dimension:'local',cam,stage,render:{fog:false,cast:frame.cast,contact:false}};
 if(b.placeholder)view.light=frameLighting(b);
 const projection={view,printCrop:{scale,sy,x,y},printDepth:frame.depth};
 const subjects=new Map(C.stageSubjects(s).map(a=>[C.subjectId(a),a]));
 for(const row of frame.anchors){
  const a=subjects.get(row.id);
  if(!a||a.bind)continue;
  const [px,py,size]=pin(a),[ox,oy,base]=row.pin;
  const p={...row,pin:[px,py,size],dim:row.hidden?'hidden':'local'};
  stage.push(p);
  if(row.hidden)continue;
  const [h,v]=a.uid?orient(a):['yaw','pitch'];
  const q=C.stageProjection(projection,p,a);
  if(Number.isFinite(a[h])&&Math.abs(a[h]-q.yaw)>1e-7)p.heading=C.stageHeading(cam,a[h]);
  const max=a.uid?75:180;
  if(Number.isFinite(a[v])&&a[v]!==clamp(q.pitch,-max,max)){
   p.tilt=a[v]-cam.pitch;
   if(!a.uid)p.poseAxes=C.stageAxes(cam,p);
  }
  if(size===base&&px===ox&&py===oy)continue;
  const ratio=clamp(size/base,.001,1000);
  const destX=px+(q.x-ox)*ratio,destY=py+(q.y-oy)*ratio;
  const z=q.sceneLens.forward;
  if(z>.04&&!q.sceneLens.reference){
   p.at=C.unprojectPoint(cam,(destX-x)/scale,(destY-y)/sy,z/ratio);
   if(p.cut==='upper')p.at[1]-=p.height*.25;
  }
 }
 return projection;
};
C.sceneActors=(s,solo,b=C.printBackdrop(s))=>{
 if(!b.view?.stage?.length)return s.actors;
 return C.stageSubjects(s).flatMap(a=>{
  let p=C.placedStand(b,a);if(!p)return a.uid?[]:a;
  if(C.isParticle(a))({a,p}=C.stageEmitter(a,b.view,p,s));
  if(!C.stageIncluded(b.view,a,p))return [];
  const q=C.stageProjection(b,p,a);
  if(q.hidden)return solo&&!a.uid?a:[];
  const actor=C.worldRig(a.uid?renderProxy(a.gazeTarget?C.lookMob(a,b.view,p):a,q):{...a,x:q.x,y:q.y,size:q.size,sceneLens:q.sceneLens},p);
  if(!actor)return [];
  // Authored label angles describe the last 2D crop. The world heading
  // and camera projection win for a still, including a turn beyond 75°.
  if(a.uid){actor.yaw=q.yaw;actor.pitch=q.pitch}
  if(actor.stagePose)actor.pitch=b.view.cam.pitch;
  if(b.view.cam.bank)actor.rotation=(actor.rotation||0)+b.view.cam.bank;
  return actor;
 });
};
// Depth is stored separately from the background. A compact lossless RGB
// image survives re-opening without a world archive or a second ray pass.
const cache=new WeakMap();
// The PNG-only route uses the very same 24-bit depth precision as the
// saved project, so an edge shadow does not round differently after a save.
const quantize=z=>clamp(Math.round(z*4096),0,16777215);
C.finalizeDepth=pic=>{
 if(pic.depth)for(let i=0;i<pic.depth.length;i++)pic.depth[i]=quantize(pic.depth[i])/4096;
 return pic;
};
C.saveDepth=async pic=>{
 const w=Math.min(pic.width,3840),h=Math.round(w*9/16),c=C.canvas(w,h),g=c.getContext('2d');
 const image=g.createImageData(w,h),bytes=image.data;
 for(let y=0;y<h;y++){
  const line=Math.floor((y+.5)*pic.height/h)*pic.width;
  for(let x=0,i=y*w*4;x<w;x++,i+=4){
   const v=quantize(pic.depth[line+Math.floor((x+.5)*pic.width/w)]);
   bytes[i]=v>>16;bytes[i+1]=(v>>8)&255;bytes[i+2]=v&255;bytes[i+3]=255;
  }
 }
 g.putImageData(image,0,0);
 return C.registerImage(c.toDataURL(),'depth');
};
function depthOf(b){
 if(b.liveDepth)return b.liveDepth;
 const img=C.images.get(b.depthFile);
 if(!img||img.width>3840||img.height>2160)return null;
 if(!cache.has(img)){
  const {width,height}=img,raw=C.readPixels(img).p,depth=new Float32Array(width*height);
  for(let k=0,i=0;i<depth.length;i++,k+=4)depth[i]=(raw[k]*65536+raw[k+1]*256+raw[k+2])/4096;
  cache.set(img,{width,height,depth});
 }
 return cache.get(img);
}
C.stageDepth=depthOf;
C.stageCrop=crop;
// A pasted actor has no world coordinates. Recover the receiving plane
// under its feet from the saved camera. Only the shadow is clipped here.
// Do this before blurring so a soft penumbra cannot spill past the ledge.
const receiverCache=new WeakMap();
C.clipStageShadow=(g,b,a,layered,live=false)=>{
 const v=b.view,cam=v?.cam;
 if(!cam||a.autoShadow===false||!a.shadow)return;
 const c=crop(b),x=a.x,y=a.y+(a.shadowDrop||0);
 if(x<0||x>=1280||y<0||y>=720)return;
 // User-placed blocks have exact projected top faces, independent of
 // preview resolution. Include coplanar neighbours but never their sides.
 const tops=[];
 let support=-Infinity;
 for(const p of v.stage||[]){
  if(!p.cut||p.dim!==v.dimension||p.tilt||!layered.has(p.id))continue;
  const pts=C.blockOutline(p),h=pts[2][1];
  if(h>=cam.pos[1]+v.origin[1])continue;
  const corners=[2,3,7,6].map(i=>C.projectPoint(cam,minus(pts[i],v.origin)));
  if(corners.some(q=>q.forward<.025))continue;
  const ring=corners.map(q=>[c.x+q.x*c.scale,c.y+q.y*c.sy]);
  if(C.pointInPolygon(ring,x,y))support=Math.max(support,h);
  tops.push({ring,h});
 }
 if(Number.isFinite(support)){
  g.beginPath();
  for(const {ring,h} of tops)if(Math.abs(support-h)<.002){
   g.moveTo(...ring[0]);for(let i=1;i<4;i++)g.lineTo(...ring[i]);g.closePath();
  }
  g.clip();return;
 }
 const map=depthOf(b);
 if(!map)return;
 const {width:w,height:h,depth}=map;
 const u=(x-c.x)/c.scale,t=(y-c.y)/c.sy;
 const px=Math.floor(u*w/1280),py=Math.floor(t*h/720);
 if(px<0||py<0||px>=w||py>=h)return;
 const bank=(cam.bank||0)*deg,pitch=cam.pitch*deg;
 const dx=Math.sin(bank)*Math.cos(pitch)/cam.f,dy=-Math.cos(bank)*Math.cos(pitch)/cam.f;
 const base=-Math.sin(pitch)-dx*cam.shift[0]-dy*cam.shift[1];
 const wx=1280/w,wy=720/h;
 // The row's y coordinate is affine in screen space before multiplying
 // by the camera-forward depth. Use native depth pixel centres.
 const sample=(i,j)=>base+dx*(i+.5)*wx+dy*(j+.5)*wy;
 const values=[];
 for(let j=Math.max(0,py-1);j<=Math.min(h-1,py+1);j++)for(let i=Math.max(0,px-1);i<=Math.min(w-1,px+1);i++){
  const z=depth[j*w+i];
  if(z>.025&&z<4095)values.push(z*sample(i,j));
 }
 if(values.length<3){g.beginPath();g.clip();return}
 const level=values.sort((a,b)=>a-b)[values.length>>1];
 const height=Math.round(level*32)/32;
 const step=Math.max(1,Math.floor(w/(live?800:1920)));
 const key=[height,step,cam.pitch,cam.bank,cam.f,...cam.shift].join('/');
 let record=receiverCache.get(map);
 if(!record){record=new Map();receiverCache.set(map,record)}
 let path=record.get(key);
 if(!path){
  path=new Path2D();
  // Merge adjacent spans vertically. Flat worlds generally need just a
  // handful of rectangles, even at 4K.
  let prev=null,from=0;
  const flush=j=>{
   if(prev)for(let t=0;t<prev.length;t+=2)path.rect(prev[t],from,prev[t+1]-prev[t],j-from);
  };
  for(let j=0;j<h;j+=step){
   const runs=[],line=j*w,y0=base+dy*(j+.5)*wy;
   let inside=false;
   for(let i=0;i<w;i+=step){
    const z=depth[line+i],ok=z>.025&&z<4095&&Math.abs((y0+dx*(i+.5)*wx)*z-height)<.072;
    if(ok!==inside){runs.push(i);inside=ok}
   }
   if(inside)runs.push(w);
   if(!prev||prev.length!==runs.length||prev.some((n,i)=>n!==runs[i])){flush(j);prev=runs;from=j}
  }
  flush(h);
  if(record.size>=6)record.delete(record.keys().next().value);
  record.set(key,path);
 }
 const matrix=g.getTransform();
 g.translate(c.x,c.y);g.scale(wx*c.scale,wy*c.sy);g.clip(path);g.setTransform(matrix);
};

// Read the two Java light channels at each subject, not at the camera.
 // Air immediately above a bottom slab may still be in the slab's own
 // cell. Sample around the torso and eye to avoid the filled lower half.
C.standLight=(data,p)=>{
 const {width:w,height:h,depth:d,blockLight}=data.world;
 const skyLight=data.world.skyLight||data.world.estimatedSky;
 const canopy=data.world.shadeCanopy||data.world.canopy;
 const [x,y,z]=minus(p.at,data.origin),i=Math.floor(x),k=Math.floor(z);
 if(i<0||i>=w||k<0||k>=d)return p.brightness||[15,0];
 const col=k*w+i;
 let sky=0,block=0;
 for(const frac of [.45,.8]){
  const j=Math.floor(y+(p.raise||0)+p.height*frac);
  if(j>=h||j<0){sky+=15;continue}
  const idx=j*w*d+col;
  if(skyLight){
   const pair=skyLight[idx>>1]??255;
   sky+=idx&1?pair>>4:pair&15;
  }else sky+=canopy?15-clamp((canopy[col]-j)*1.5,0,9):15;
  if(blockLight)block+=blockLight[idx];
 }
 return [sky*.5,block*.5];
};
// Query the actual shape and leaf texels at the subject, not just the
// elevation of the sun. A small cross of samples keeps a single leaf from
// turning a whole person black. Casts and character light share this value.
C.standSun=(data,p,l)=>{
 if(l?.style!=='studio'||!l.sun||!l.shadow||!data.world.cells)return;
 const [x,y,z]=minus(p.at,data.origin),[dx,dy,dz]=l.sun;
 const cam={shift:[640,360],f:780,yaw:Math.atan2(dx,dz)/deg,pitch:-Math.asin(clamp(dy,-1,1))/deg};
 const depth=new Float32Array(1),opt={style:'vanilla',transparentSky:true};
 let reached=0;
 for(const [u,v] of [[0,.89],[0,.64],[0,.29],[-.18,.71],[.18,.71]]){
  cam.pos=[x+u*p.height*dz,y+(p.raise||0)+p.height*v,z-u*p.height*dx];
  C.raycast(data.world,cam,1,1,opt,depth);
  if(!depth[0])reached++;
 }
 return 1-(1-reached/5)*Math.min(1,l.shadow);
};
C.stageLamp=(lamp,cam)=>{
 if(lamp.kick)lamp={...lamp,kick:{...lamp.kick,dir:C.kickDirection(lamp.kick,cam)}};
 if(lamp.kickB)lamp={...lamp,kickB:{...lamp.kickB,dir:C.kickDirection(lamp.kickB,cam)}};
 if(lamp.point)return lamp;
 const [x,y,z]=lamp.dir,p=cam.pitch*deg;
 return {...lamp,dir:[x,y*Math.cos(p)-z*Math.sin(p),y*Math.sin(p)+z*Math.cos(p)]};
};
C.localStageLight=(lamp,v,id)=>{
 const light=v.light;if(!light||v.match===false||v.render?.environment===false)return lamp;
 const stand=v.stage.find(p=>p.id===id),sun=stand?.daylight??1;
 if(id&&stand?.grid===undefined&&v.embers?.length)lamp={...lamp,embers:C.eyeLights(v)};
 const [sky,block]=stand?.brightness||[15,0];
 const q=sky/15,warm=(block/15)**2*.95;
 const daylight=light.daylight??(light.night?.39:light.light?.[2]<.8?.84:1);
 if(light.style==='vanilla'){
  const radiance=Math.max(light.skyFloor||0,(.065+.935*q/(4-3*q))*daylight);
  const value=Math.max(radiance,warm);
  const gain=value/(light.daylight??(light.night?.39:1));
  const lit=warm>radiance;
  const tint=C.voxelSample(C.voxelRamp(light),block,sky,[0,0,0]);
  const axes=C.voxelAxes(v.cam||{});
  return {...lamp,vanilla:true,level:light.exposure??1,blockTint:tint,voxelAxes:axes,
   tint:lit?[255,244,219]:lamp.tint,fill:lit?[255,223,184]:lamp.fill,
   cool:lit?.55:lamp.cool,ambient:lamp.ambient*gain,intensity:lamp.intensity*gain};
 }
 if(light.style!=='studio')return lamp;
 if(light.realm&&lamp.skyReflection){
  const pitch=v.cam.pitch*deg;
  lamp={...lamp,skyAxes:[Math.cos(pitch),Math.sin(pitch)]};
 }
 const backlit=clamp(-lamp.dir[2]);
 if(!lamp.point){
  const glow=(light.packShadow!=null?.52:.23)*backlit*(.22+sun*.78)*(light.night?.42:1);
  lamp={...lamp,intensity:lamp.intensity*(.12+.88*sun),bounce:lamp.bounce+.155*backlit*(.5+.5*sun),edgeGlow:glow};
 }
 if(sky===15&&!block)return lamp;
 const level=Math.max(q,light.skyFloor||0);
 const occlusion=1-.52*(1-level),bounce=stand?.grid===undefined?warm*(1-q*.65):0;
 return {...lamp,ambient:lamp.ambient*occlusion+bounce*.52,
  intensity:lamp.intensity*(.26+level*.74),
  fill:lamp.fill.map((x,i)=>x+([255,187,111][i]-x)*bounce)};
};
C.stageSurface=(sprite,b,a,x,y,scale,occupied)=>{
 const map=b.printCrop?(b.printDepth&&occupied?{width:0,height:0}:null):depthOf(b);
 if(!sprite.scene||!map)return sprite;
 const {w,h,surface,scene:{F,unit}}=sprite,view=b.view,c=b.printCrop||crop(b);
 const pixels=new ImageData(w,h),out=pixels.data;
 const source=new Uint32Array(sprite.alpha.buffer,sprite.alpha.byteOffset,w*h),pixel=new Uint32Array(out.buffer);
 const haze=view.render?.fog===false?0:clamp(view.light?.haze??.35,0,3),fogStart=view.light?.fogStart??7,air=view.light?.air||[206,226,254];
 const col=(x-c.x)*map.width/(1280*c.scale),row=(y-c.y)*map.height/(720*c.sy);
 const u=map.width/(1280*c.scale*scale),v=map.height/(720*c.sy*scale);
 const angle=(a.rotation||0)*deg,co=Math.cos(angle),si=Math.sin(angle);
 const slot=view.match!==false&&view.render?.environment!==false&&view.stage.find(p=>p.id===a.id),grid=slot?.grid;
 const sample=grid&&C.gridSampler(grid,view.cam,c),power=(view.light?.groundHeat??.62)*(a.mobLight??100)/100*(1-.4275*((slot?.brightness?.[1]||0)/15)**2);
 let total=0,kept=0,fogged=false;
 for(let j=0;j<h;j++){
  const line=Math.floor(row+(j+.5)*v);
  for(let i=0,k=j*w;i<w;i++,k++){
   const o=k*4;if(!sprite.alpha[o+3])continue;
   total++;
   let wx=x+(i+.5)/scale,wy=y+(j+.5)/scale;
   if(angle){const dx=wx-a.x,dy=wy-a.y;wx=a.x+dx*co-dy*si;wy=a.y+dx*si+dy*co}
   const px=angle?Math.floor((wx-c.x)*map.width/(1280*c.scale)):Math.floor(col+(i+.5)*u);
   const py=angle?Math.floor((wy-c.y)*map.height/(720*c.sy)):line,z=(F-surface[k])*unit;
   if(px>=0&&px<map.width&&py>=0&&py<map.height){
    const dist=map.depth[py*map.width+px];
    if(view.render?.depth!==false&&dist>0&&dist+Math.max(.012,.001*z)<z)continue;
   }
   if(occupied){
    const u=Math.floor(wx*occupied.k),v=Math.floor(wy*occupied.k);
    if(u>=0&&u<occupied.w&&v>=0&&v<occupied.h){
     const idx=v*occupied.w+u;
     if(occupied.owner[idx]!==occupied.index&&occupied.z[idx]>0&&z>occupied.z[idx]+.0001)continue;
     if(sprite.alpha[o+3]>128&&(a.stageAlpha??100)>=80){
      occupied.z[idx]=z;occupied.owner[idx]=occupied.index;
     }
    }
   }
   // Most staged figures are within seven blocks. Match the zero-fog
   // branch exactly and copy four channels together after depth testing.
   if(!sample&&(z<=fogStart||!haze)){pixel[k]=source[k];kept++;continue}
   fogged=true;
   const fog=!haze||z<=fogStart?0:clamp(1-Math.exp(-(z-fogStart)*haze*.0085),0,.87);
   const lamps=sample?sample(wx,wy,z):null,visibility=1-(lamps?.[0]||0),warmth=(lamps?.[1]||0)*power;
   for(let ch=0;ch<3;ch++){
    const src=sprite.alpha[o+ch];
    const glow=warmth*(1-src/255)*(ch===0?src*.54+78.3:ch===1?src*.21+23.2:src*.05+4.8);
    out[o+ch]=(src*visibility+glow)*(1-fog)+air[ch]*fog;
   }
   out[o+3]=sprite.alpha[o+3];kept++;
  }
 }
 if(kept&&kept===total&&!fogged&&sprite.img&&!sprite.fragments&&a.mob!=='mob-phantom')return sprite;
 const canvas=C.canvas(w,h),g=canvas.getContext('2d');
 g.putImageData(pixels,0,0);
 return {...sprite,img:canvas,alpha:out,hidden:!kept,bloom:kept===total?sprite.bloom:null,fragments:null};
};
// Receive a cast on the foremost visible entity. A second pass is
// essential: the wing casting the shade may be drawn before the player.
// The caster map is the same posed cutout that shadows terrain and roofs.
C.receiveStageShadows=(g,b,l,buffer)=>{
 const casters=buffer?.casters;if(!casters?.length)return;
 buffer.casters=null;
 const {w,h,k,z,owner,lastBlock}=buffer,{cam}=b.view;
 const c=b.printCrop||crop(b),cx=(c.x+cam.shift[0]*c.scale)*k,cy=(c.y+cam.shift[1]*c.sy)*k;
 const fx=1/(k*c.scale*cam.f),fy=1/(k*c.sy*cam.f),roll=(cam.bank||0)*deg,co=Math.cos(roll),si=Math.sin(roll);
 const [red,green,blue]=C.rgb(l.shadowColor||'#100e21');
 let left=w,right=0,top=h,bottom=0;
 for(let j=0,i=0;j<h;j++)for(let x=0;x<w;x++,i++){
  if(owner[i]<=lastBlock)continue;
  left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,j);bottom=j+1;
 }
 if(right<=left)return;
 const surface=C.canvas(right-left,bottom-top),ctx=surface.getContext('2d'),img=ctx.createImageData(surface.width,surface.height);
 let count=0;
 for(let y=top,o=0;y<bottom;y++){
  const dy=(cy-y-.5)*fy;
  for(let x=left,i=y*w+left;x<right;x++,i++,o+=4){
   if(owner[i]<=lastBlock||z[i]<=0)continue;
   const dx=(x+.5-cx)*fx,d=z[i],X=(dx*co-dy*si)*d,Y=(dy*co+dx*si)*d;
   let alpha=0;
   for(let j=0;j<casters.length;j++){
    const {index,m,scene,amount}=casters[j];
    if(owner[i]===index||alpha>=amount)continue;
    const U=scene.sx+X/scene.unit,V=scene.sy+Y/scene.unit,W=scene.F-d/scene.unit;
    const q=(U*m.I[0]+V*m.I[1]+W*m.I[2]-m.l)*m.f-.5;
    if(q<0||q>=m.w-1)continue;
    const r=(U*m.J[0]+V*m.J[1]+W*m.J[2]-m.t)*m.f-.5;
    if(r<0||r>=m.h-1)continue;
    const L=Math.floor(q),T=Math.floor(r),a=q-L,e=r-T,id=T*m.w+L;
    const t=U*m.dir[0]+V*m.dir[1]+W*m.dir[2]+.08;
    const shade=((m.depth[id]>t)*(1-a)+(m.depth[id+1]>t)*a)*(1-e)+
     ((m.depth[id+m.w]>t)*(1-a)+(m.depth[id+m.w+1]>t)*a)*e;
    alpha=Math.max(alpha,amount*shade);
   }
   if(alpha>0){
    img.data[o]=red;img.data[o+1]=green;img.data[o+2]=blue;img.data[o+3]=Math.min(191,alpha*191);
    count++;
   }
  }
 }
 if(count){
  ctx.putImageData(img,0,0);
  g.drawImage(surface,left/k,top/k,surface.width/k,surface.height/k);
 }
 return count;
};
// Reconstruct terrain points from camera depth, test the actor's actual
// light-space silhouette, and shade only receiving surfaces. This keeps a
// shadow on the stair below a foot and off intervening walls and sky.
C.stageShadow=(g,sprite,a,b,l,res,occupied)=>{
 const map=depthOf(b),m=sprite.sceneShadow,prefs=b.view.render||{};
 if(prefs.cast===false&&prefs.contact===false)return;
 const vanilla=b.view.light?.style==='vanilla'&&b.view.match!==false;
 if(!map&&!b.printDepth||vanilla&&prefs.contact===false||!vanilla&&!m||!l.shadow||!a.shadow||l.shadowMode==='none'||vanilla&&(a.stageBlock||a.modelOnly))return;
 const c=b.printCrop||crop(b),{shift,f,pitch}=b.view.cam,{sx,sy,F,unit,origin}=sprite.scene;
 const large=a.mob==='mob-ender-dragon'&&!vanilla;
 const strength=clamp(l.shadow*a.shadow*(a.stageAlpha??100)/1000000,0,1.4),contact=prefs.contact===false?0:(l.contact??70)/100;
 const anchor=b.view.stage.find(p=>p.id===a.id);
 const elevation=anchor?.raise||0;
 const daylight=prefs.cast===false||l.shadowMode==='contact'?0:l.source==='point'||b.view.match===false?1:anchor?.daylight??1;
 if(occupied&&m&&daylight&&!vanilla){
  (occupied.casters??=[]).push({index:occupied.index+1,m,scene:sprite.scene,amount:strength*daylight});
 }
 if(!map)return;
 const sc=Math.min(res,map.width/(1280*c.scale),large?(b.inMotion?.32:1.2):(b.inMotion?(vanilla?205:119):1400)/Math.max(1,a.size*2.8));
 // Bound the receiver in world space. A shadow below a jumping actor
 // may lie completely outside the on-screen rectangle around their boots.
 const size=sprite.groundRadius||(vanilla?7.8:8.3);
 const r=large?2600+Math.abs(a.x)+Math.abs(a.y):a.size*(vanilla?.5:a.dying?2.25:1.65);
 let lx=a.x-r,rx=a.x+r,ty=a.y-r,by=a.y+r;
 if(vanilla&&anchor){
  if(elevation>=2.5)return;
  const pos=minus(anchor.at,b.view.origin),radius=size*unit;
  lx=ty=Infinity;rx=by=-Infinity;
  for(const x of [-radius,radius])for(const z of [-radius,radius])for(const y of [-6*unit,.5*unit]){
   const q=C.projectPoint(b.view.cam,[pos[0]+x,pos[1]+y,pos[2]+z]);
   if(q.forward<=.04){lx=ty=0;rx=1280;by=720;continue}
   const u=c.x+q.x*c.scale,v=c.y+q.y*c.sy;
   lx=Math.min(lx,u-2);rx=Math.max(rx,u+2);ty=Math.min(ty,v-2);by=Math.max(by,v+2);
  }
 }
 lx=Math.max(0,lx);rx=Math.min(1280,rx);ty=Math.max(0,ty);by=Math.min(720,by);
 if(lx>=rx||ty>=by)return;
 const w=Math.ceil((rx-lx)*sc),h=Math.ceil((by-ty)*sc);
 const el=C.canvas(w,h),ctx=el.getContext('2d'),pic=ctx.createImageData(w,h),out=pic.data;
 const [red,green,blue]=C.rgb(l.shadowColor||'#100e21'),st=Math.sin(pitch*deg),ct=Math.cos(pitch*deg);
 const roll=(b.view.cam.bank||0)*deg,co=Math.cos(roll),si=Math.sin(roll);
 const {depth,w:W,h:H,I,J,dir}=m||{};
 for(let j=0;j<h;j++){
  const v=(ty+(j+.5)/sc-c.y)/c.sy,my=Math.floor(v*map.height/720);if(my<0||my>=map.height)continue;
  const vy=(shift[1]-v)/f;
  for(let i=0,k=j*w*4;i<w;i++,k+=4){
   const u=(lx+(i+.5)/sc-c.x)/c.scale,mx=Math.floor(u*map.width/1280);if(mx<0||mx>=map.width)continue;
   let receiver=map.depth[my*map.width+mx];
   if(occupied){
    const px=Math.floor((lx+(i+.5)/sc)*occupied.k),py=Math.floor((ty+(j+.5)/sc)*occupied.k);
    const pixel=py*occupied.w+px,owner=occupied.owner[pixel];
    if(owner){
     if(owner>occupied.lastBlock)continue;
     receiver=occupied.z[pixel];
    }
   }
   const t=receiver/unit;if(!t)continue;
   const vx=(u-shift[0])/f,x=sx+(vx*co-vy*si)*t,y=sy+(vy*co+vx*si)*t,z=F-t;
   const oy=y-origin[1],oz=z-origin[2],height=ct*oy+st*oz;
   if(!vanilla&&(large?height>182||height< -320:height>48||height< -55))continue;
   const dx=x-origin[0],dz=ct*oz-st*oy;
   let factor=0;
   if(Math.abs(height)<.65){
    const dist=dx*dx+dz*dz;
    if(dist<size*size)factor=contact*Math.exp(-3.13*dist/(size*size))*.95;
   }
   if(vanilla){
    const floor=height+elevation/unit,dist=(dx*dx+dz*dz)/(size*size);
    if(floor>.5||floor< -6||dist>1||elevation>2.5)continue;
    const opacity=(1-dist)**.55*(1-elevation/2.5)*strength;
    out[k]=7;out[k+1]=8;out[k+2]=14;out[k+3]=opacity*(158+Math.max(0,1-3*dist)*64);continue;
   }
   const q=(x*I[0]+y*I[1]+z*I[2]-m.l)*m.f-.5,r=(x*J[0]+y*J[1]+z*J[2]-m.t)*m.f-.5;
   if(daylight&&q>=0&&q<W-1&&r>=0&&r<H-1){
    const X=Math.floor(q),Y=Math.floor(r),idx=Y*W+X,U=q-X,V=r-Y;
    const d=x*dir[0]+y*dir[1]+z*dir[2]+.06;
    const shade=((depth[idx]>d)*(1-U)+(depth[idx+1]>d)*U)*(1-V)+((depth[idx+W]>d)*(1-U)+(depth[idx+W+1]>d)*U)*V;
    factor+=shade*(1-factor)*.84*daylight;
   }
   if(factor>0){
    out[k]=red;out[k+1]=green;out[k+2]=blue;out[k+3]=Math.min(204,factor*strength*238);
   }
  }
 }
 ctx.putImageData(pic,0,0);g.drawImage(el,lx,ty,w/sc,h/sc);
};
})();
