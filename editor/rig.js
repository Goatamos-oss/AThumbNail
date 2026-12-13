/* Deterministic 3D player rig. Faces are textured independently and depth-tested per pixel.
   No GPU, network service, game installation or third-party engine is needed to render. */
(() => {
'use strict';
const C=window.CoverStudio,{clamp}=C;
const DEG=Math.PI/180;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const fn=(x=0,y=0,z=0)=>{
 const sx=Math.sin(x*DEG),cx=Math.cos(x*DEG),sy=Math.sin(y*DEG),cy=Math.cos(y*DEG),sz=Math.sin(z*DEG),cz=Math.cos(z*DEG);
 return v=>{
  const a=v[1]*cx-v[2]*sx,b=v[1]*sx+v[2]*cx,c=v[0]*cy+b*sy,d=b*cy-v[0]*sy;
  return [c*cz-a*sz,a*cz+c*sz,d];
 };
};
// Lying down is a 3D body rotation before yaw and camera transforms.
// Grip angles follow the same basis as the limbs.
function restRotation(a){
 const setup=C.poseById[a.pose]?.recumbent;
 if(!setup)return null;
 const fall=fn(setup[0]),turn=fn(0,setup[1]);
 return v=>fall(turn(v));
}
// Express an authored display rotation in wrist-local coordinates once on
// equip. Later body or camera rotations never recompute this transform.
C.wristRotation=(a,side,display,shield=false)=>{
 const j=C.actorAngles(a),arm=fn(...j[side==='left'?'la':'ra']),body=fn(...j.body);
 const sign=a.mirror?-1:1,turn=fn(0,sign*a.yaw,0),view=fn(a.pitch,0,sign*a.roll);
 const rest=restRotation(a);
 const basis=[[1,0,0],[0,1,0],[0,0,1]].map(v=>view(turn(rest?rest(body(arm(v))):body(arm(v)))));
 const target=fn(...display),tilt=fn(-74,0,0),align=fn(0,side==='left'?-58:58,0);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
 const axes=[[1,0,0],[0,1,0],[0,0,1]];
 let [right,up,forward]=axes.map(target);
 if(shield){
  // Keep the panel on the outer side of the arm even when the elbow is up.
  const b=basis[1],inward=dot(forward,b);
  if(inward>.025){
   forward=unit(forward.map((v,i)=>v-(inward+.055)*b[i]));
   const y=dot(up,forward);up=unit(up.map((v,i)=>v-y*forward[i]));
   right=up.map((v,i)=>up[(i+1)%3]*forward[(i+2)%3]-up[(i+2)%3]*forward[(i+1)%3]);
  }
 }
 const [X,Y,Z]=axes.map(axis=>{
  const [x,y,z]=shield?align(tilt(axis)):axis;
  const dir=right.map((v,i)=>x*v+y*up[i]+z*forward[i]);
  return basis.map(u=>dot(u,dir));
 });
 const y=Math.asin(clamp(-X[2],-1,1)),normal=Math.abs(X[2])<.999999;
 const x=normal?Math.atan2(Y[2],Z[2]):Math.atan2(-Z[1],Y[1]);
 const z=normal?Math.atan2(X[1],X[0]):0;
 return [x,y,z].map(x=>Math.round(x/DEG));
};
function part(transform,origin,angle,offset=[0,0,0]){
 const rot=fn(...angle);
 return point=>transform(add(origin,rot(add(point,offset))));
}
function geometry(a){
 const angles=C.actorAngles(a),tex=C.skinTexture(a.skin,a.slim),arm=a.slim?3:4,legacy=tex.width===tex.height*2;
 const yaw=fn(0,a.yaw%360,0),view=fn(a.pitch,0,a.roll),rest=restRotation(a);
 const root=v=>{
  if(rest)v=rest(v);
  return view(yaw(a.mirror?[-v[0],v[1],v[2]]:v));
 };
 const body=part(root,[0,0,0],angles.body);
 const neck=part(body,[0,12,0],angles.head),headScale=(a.headScale??100)*.01;
 const head=headScale===1?neck:v=>neck(v.map(q=>q*headScale));
 const ra=part(body,[-4-arm/2,10,0],angles.ra);
 const la=part(body,[4+arm/2,10,0],angles.la);
 // Roll the sleeve around the shoulder-to-hand axis. Grip positions do not move.
 // Scale the actual cuboids before projection, including both UV layers and armor.
 const sleeve=(bone,hand)=>{
  const width=(hand.armWidth??100)*.01;
  if(!hand.twist&&width===1)return bone;
  const twist=fn(0,hand.twist||0,0);
  return ([x,y,z])=>bone(twist([x*width,y,z*width]));
 };
 const rightArm=sleeve(ra,a.hands.right),leftArm=sleeve(la,a.hands.left);
 const rl=part(root,[-2,0,0],angles.rl),ll=part(root,[2,0,0],angles.ll);
 const faces=[],contacts=[{bottom:0},{bottom:0}];
 const addFace=(f,A,B,D,src,uv,normal,options)=>{
  const p=f(A),p1=f(B),p2=f(D),p3=p1.map((v,i)=>v+p2[i]-p[i]);
  const origin=f([0,0,0]);
  const n=f(normal).map((v,i)=>v-origin[i]);
  if(options.side){
   // Compression across the diagonal makes the basis non-orthogonal.
   // Use the actual plane normal for lighting and backface culling.
   const u=p1.map((x,i)=>x-p[i]),v=p2.map((x,i)=>x-p[i]);
   const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const dir=cross[0]*n[0]+cross[1]*n[1]+cross[2]*n[2]<0?-1:1;
   for(let i=0;i<3;i++)n[i]=cross[i]*dir;
  }
  const len=Math.hypot(...n);if(!len)return;
  for(let i=0;i<3;i++)n[i]/=len;
  faces.push({p,p1,p2,p3,src,uv,n,...options});
 };
 function box(f,m,size,src,u=0,v=0,options={}){
  const [w,h,d]=size,[mx,my,mz]=m,e=options.pad||0;
  const x=mx-w/2-e,X=mx+w/2+e,y=my-h/2-e,Y=my+h/2+e,z=mz-d/2-e,Z=mz+d/2+e;
  const flip=options.mirror;
  // Only leg meshes participate in locating the visible sole. A long prop
  // below the knee must not move the whole character.
  const contact=f===rl?contacts[0]:f===ll?contacts[1]:null;
  const face=(name,A,B,D,U,V,W,H,axis)=>{
   if(options.faces&&!options.faces.includes(name))return;
   const uv=options.tiles?(options.tiles[name]||options.tiles.side).slice():options.repeat?[0,0,src.width,src.height]:[U,V,W,H];
   if(flip){uv[0]+=uv[2];uv[2]*=-1}
   addFace(f,A,B,D,src,uv,axis,{name,contact,head:f===head,...options});
  };
  face('front',[x,Y,Z],[X,Y,Z],[x,y,Z],u+d,v+d,w,h,[0,0,1]);
  face('back',[X,Y,z],[x,Y,z],[X,y,z],u+d+w+d,v+d,w,h,[0,0,-1]);
  face('right',[x,Y,z],[x,Y,Z],[x,y,z],flip?u+d+w:u,v+d,d,h,[-1,0,0]);
  face('left',[X,Y,Z],[X,Y,z],[X,y,Z],flip?u:u+d+w,v+d,d,h,[1,0,0]);
  face('top',[x,Y,z],[X,Y,z],[x,Y,Z],u+d,v,w,d,[0,1,0]);
  face('bottom',[x,y,Z],[X,y,Z],[x,y,z],u+d+w,v,w,d,[0,-1,0]);
 }
 if(a.modelOnly||a.crystalOnly){
  if(a.crystalOnly){
   const tile=C.tex('entity/end_crystal/end_crystal'),tilt=fn(60),spin=fn(0,a.crystalPhase);
   const align=fn(0,45),undo=fn(0,-45);
   // Each inner part rotates sixty degrees around the x/z diagonal
   // of its parent. Keep the original eight-texel UV rectangles.
   const diagonal=v=>undo(tilt(align(v)));
   const transform=(parent,k)=>v=>parent(diagonal(spin(v.map(n=>n*k))));
   const outer=v=>root(spin(diagonal(v))),inner=transform(outer,.875),core=transform(inner,.875);
   box(core,[0,0,0],[8,8,8],tile,32,0,{luminous:89});
   box(inner,[0,0,0],[8,8,8],tile);
   box(outer,[0,0,0],[8,8,8],tile);
  }else C.heldModel({a,side:'right',arm:root,sign:-1,box,addFace,fn,add});
  const all=faces.flatMap(f=>[f.p,f.p1,f.p2,f.p3]);
  if(!all.length)throw Error('无法预览此模型');
  const foot=all.reduce((l,r)=>l[1]<=r[1]?l:r);
  return {view,unview:v=>v,contacts,faces,all,low:foot[1],soles:[[foot]],axes:{},anchors:{}};
 }
 if(a.mob&&Object.hasOwn(C.mobs,a.mob)){
  // Transform the passengers' real mesh into the mount's frame so that
  // all bodies share depth, camera, shadow map and the same click target.
  const passengers=()=>{
   const count=clamp(a.riders||0,0,4),sc=clamp(a.riderScale??58,35,100)/400;
   const loc=count===1?[[0,0]]:count===2?[[-2.36,1],[2.36,-1]]:
     count===3?[[-3.6,1.7],[0,-2],[3.6,1.7]]:[[-3,3],[3,3],[-3,-3],[3,-3]];
   for(const [i,[x,z]] of loc.entries()){
    if(i>=count)break;
    const rider=Object.assign(C.blankActor('rider','乘员',a.riderSkin),{pose:'calm',yaw:i%2?-8:11,pitch:0,unit:true,
     armor:C.armorSet(a.riderArmor),angles:{head:[8,i%2?4:-5,0],ra:[0,0,-5],la:[0,0,5]}});
    const mesh=geometry(rider);
    const attach=p=>root([x+p[0]*sc,16.08+(p[1]-mesh.low)*sc,z+p[2]*sc]);
    for(const q of mesh.faces)faces.push({...q,contact:null,p:attach(q.p),p1:attach(q.p1),p2:attach(q.p2),p3:attach(q.p3),n:root(q.n)});
   }
  };
  C.mobGeometry(a,root,part,box,passengers);
  const all=faces.flatMap(f=>[f.p,f.p1,f.p2,f.p3]);
  const foot=all.reduce((l,r)=>l[1]<=r[1]?l:r),low=foot[1];
  return {view,unview:v=>v,contacts,faces,all,low,soles:[[foot]],axes:{},anchors:{}};
 }
 function skinBox(part,mid,sz,base,outer,flip=false){
  // A plain costume belongs to this scene. It does not change the skin
  // resource, the head layers, held items, or any armor fitted on top.
  if(a.uniform&&part!==head){
   box(part,mid,sz,C.swatch(a.uniformColor),0,0,{repeat:true,base:true,pad:.19});return;
  }
  box(part,mid,sz,tex,...base,{base:true,mirror:flip});
  if(a.outer&&(!legacy||part===head)){
   box(part,mid,sz,tex,...outer,{pad:part===head?.47:.225});
  }
 }
 skinBox(body,[0,6,0],[8,12,4],[16,16],[16,32]);
 skinBox(head,[0,4,0],[8,8,8],[0,0],[32,0]);
 if(a.brim>0&&a.armor.helmet==='none'){
  const w=9+2*a.brim;
  box(head,[0,a.brimHeight,0],[w,.52,w],C.swatch(a.hatColor),0,0,{repeat:true});
 }
 skinBox(rightArm,[0,-4,0],[arm,12,4],[40,16],[40,32]);
 skinBox(leftArm,[0,-4,0],[arm,12,4],legacy?[40,16]:[32,48],[48,48],legacy);
 skinBox(rl,[0,-6,0],[4,12,4],[0,16],[0,32]);
 skinBox(ll,[0,-6,0],[4,12,4],legacy?[0,16]:[16,48],[0,48],legacy);
 // Armor follows the same transforms as the body parts. A custom atlas uses the Java two-layer layout.
 for(const [slot,key] of Object.entries(a.armor)){
  if(!key||key==='none')continue;
  const style=a.trims?.[slot]?.glint;
  const glint=style==='on'||style!=='off'&&a.glint;
  const base=C.customTexture(key);
  const src=C.armorAtlas(slot,key,a,base);
  if(!src)continue;
  const armor=(bone,mid,sz,uv,pad,mirror=false)=>{
   box(bone,mid,sz,src,...uv,{pad,mirror,metal:true,glint,slot});
  };
  if(slot==='helmet')armor(head,[0,4,0],[8,8,8],[0,0],.79);
  if(slot==='chest'){
   armor(body,[0,6,0],[8,12,4],[16,16],.68);
   armor(rightArm,[0,-4,0],[4,12,4],[40,16],.62);
   armor(leftArm,[0,-4,0],[4,12,4],[40,16],.62,true);
  }
  if(slot==='legs')armor(body,[0,6,0],[8,12,4],[16,16],.39);
  if(slot==='legs'||slot==='boots'){
   const extra=slot==='legs'?.37:.64;
   armor(rl,[0,-6,0],[4,12,4],[0,16],extra);
   armor(ll,[0,-6,0],[4,12,4],[0,16],extra,true);
  }
 }
 if(!a.elytra&&a.cape&&a.cape!=='none'){
  const cloth=C.capeTexture(a);
  if(cloth){
   // Pivot just behind the collar. The visible exterior is the first
   // 10 x 16 region on a Java cloak atlas, facing away from the player.
   const mount=a.armor.chest==='none'?-2.38:-2.85;
   const cape=part(body,[0,11.78,mount],[a.capeLift,0,a.capeSwing]);
   const tiles={back:[1,1,10,16],front:[12,1,10,16],top:[1,0,10,1],bottom:[11,0,10,1],right:[11,1,1,16],left:[0,1,1,16]};
   box(cape,[0,-8,-.5],[10,16,1],cloth,0,0,{tiles});
  }
 }
 if(a.elytra){
  const wings=C.tex('entity/equipment/wings/elytra');
  if(wings)for(const side of [-1,1]){
   const spread=a.wingSpread*.01;
   const wing=part(body,[side*5,11.8,-2.75],[14+9*spread,0,side*(15+66*spread)]);
   // Vanilla supplies the outer wing on the back UV. The inner side
   // shares its silhouette, as on a double-sided in-game surface.
   const tiles={front:[46,2,-10,20],back:[36,2,10,20],top:[24,0,10,2],bottom:[34,0,10,2],side:[34,2,2,20]};
   box(wing,[-side*5,-10,-1.08],[10,20,2],wings,22,0,{mirror:side<0,glint:a.glint,tiles});
  }
 }
 // For a recumbent figure find downward-facing surfaces across the whole
 // rig. Evaluate the normals before camera pitch. Props never prop up the body.
 const unroll=fn(0,0,-a.roll),unpitch=fn(-a.pitch,0,0);
 const unview=p=>unpitch(unroll(p));
 const soles=rest?faces.filter(q=>(q.base||q.slot)&&unview(q.n)[1]<-.18)
    .map(q=>[q.p,q.p1,q.p3,q.p2]):[rl,ll].map(bone=>{
  const pad=a.armor.boots&&a.armor.boots!=='none'?.64:a.outer&&!legacy?.225:0;
  const e=2+pad;
  return [[-e,-e],[e,-e],[e,e],[-e,e]].map(([x,z])=>bone([x,-12-pad,z]));
 });
 const low=Math.min(...soles.flat().map(v=>v[1]));
 const hands={},axes={};
 for(const [side,arm,sign] of [['right',ra,-1],['left',la,1]]){
  hands[side]=C.heldModel({a,side,arm,sign,box,addFace,fn,add});
  const pivot=arm([0,0,0]);
  axes[side]=[[1,0,0],[0,1,0],[0,0,1]].map(axis=>{
   const p=arm(axis);return [p[0]-pivot[0],pivot[1]-p[1]];
  });
 }
 const all=faces.flatMap(v=>[v.p,v.p1,v.p2,v.p3]);
 return {view,unview,recumbent:!!rest,contacts,faces,all,low,soles,axes,anchors:{center:body([0,5,0]),head:head([0,8.8,0]),face:head([0,4,4.5]),feet:[0,low,0],...hands}};
}
// Pinhole projection, in model units. A virtual film plane through the
// pelvis keeps the scale near the reference value as the lens is changed.
function camera(a,data){
 const strength=a.unit?0:clamp(a.perspective||0,0,100);
 const F=strength?data.all.reduce((d,v)=>Math.max(d,v[2]+22),5100/strength):0;
 const sx=a.lensShift||0,sy=5;
 const project=F?([x,y,z])=>{
  const factor=F/(F-z);
  return [(x-sx)*factor+sx,(y-sy)*factor+sy,z];
 }:v=>v;
 const visible=F?q=>q.n[0]*(sx-q.p[0])+q.n[1]*(sy-q.p[1])+q.n[2]*(F-q.p[2])>.00001:q=>q.n[2]>.00001;
 const soles=data.soles.map(points=>points.map(project));
 const low=Math.min(...soles.flat().map(p=>p[1]));
 const support=soles.filter(group=>Math.min(...group.map(p=>p[1]))-low<3.4).flat();
 const xs=support.map(p=>p[0]),cx=(Math.min(...xs)+Math.max(...xs))/2;
 const axes={};
 for(const hand of Object.keys(data.axes)){
  // Inverse Jacobian at a fixed camera depth. UI drag distances stay in
  // screen coordinates, even if one arm is closer to the lens.
  const r=F?(F-data.anchors[hand][2])/F:1;
  axes[hand]=data.axes[hand].map(([x,y])=>[x*r,y*r]);
 }
 return {project,visible,soles,low,cx,axes,F};
}
// Choose a visible side without changing the arm, long axis or image-space
// contact. Resolve in the current camera frame, including mirroring and FOV.
C.itemLook=(a,side,volume)=>{
 const h=a.hands[side],key=a[side];
 if(!C.extrudedItem(key))return;
 if(!volume){Object.assign(h,{depth:100,facet:0,edgeLight:0});return}
 h.depth=162;h.edgeLight=56;
 if(!C.itemAxis(key))return;
 const data=geometry(a),q=data.faces.find(f=>f.hand===side&&f.broad===1);
 if(!q)return;
 const F=camera(a,data).F;
 const ray=F?[a.lensShift||0,5,F].map((v,i)=>v-data.anchors[side][i]):[0,0,1];
 const k=key.endsWith('_spear')?1:-1;
 const slope=q.p.map((v,i)=>k*(q.p1[i]-v)-(q.p2[i]-v));
 const dot=v=>v.reduce((s,t,i)=>s+t*ray[i],0);
 const delta=Math.atan2(dot(slope)/Math.max(1e-6,Math.hypot(...slope)),dot(q.n))/DEG;
 const closest=((delta+450)%180)-90;
 const turn=closest>=0?closest-37:closest+37;
 h.facet=Math.round(((h.facet+turn+270)%180)-90);
};
const cache=new Map();let pixelsUsed=0;
C.resetRigCache=()=>{cache.clear();pixelsUsed=0;C.dropCastPreview?.()};
// Keep the visible hand ID in the depth pass. A blocked item cannot glow
// through the chest. Filter on a smaller grid and composite in scene space.
// Picking, feet, occlusion bounds and outline are taken from the solid mesh.
function handBloom(pixels,actor,sprite){
 const {w,h,sc}=sprite,step=Math.max(1,Math.ceil(sc/6)),pad=30;
 const W=Math.ceil(w/step)+2*pad,H=Math.ceil(h/step)+2*pad;
 const out=C.canvas(W,H),g=out.getContext('2d');
 let painted=false;
 for(const [id,side] of [[1,'right'],[2,'left']]){
  const hand=actor.hands[side];if(!hand.glint||!hand.halo)continue;
  const hue=C.rgb(hand.ownTint?hand.tint:actor.glintColor);
  const c=C.canvas(W,H),ctx=c.getContext('2d');
  const mask=ctx.createImageData(W,H),d=mask.data;
  let count=0;
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
   const at=y*w+x;if(pixels[at]!==id)continue;
   const k=((y/step+pad)*W+x/step+pad)*4;
   const bright=.15+.85*Math.min(1,(sprite.alpha[at*4]+sprite.alpha[at*4+1]+sprite.alpha[at*4+2])/370);
   for(let channel=0;channel<3;channel++)d[k+channel]=hue[channel];
   d[k+3]=Math.round(255*bright);count++;
  }
  if(!count)continue;
  ctx.putImageData(mask,0,0);
  g.globalCompositeOperation='lighter';
  for(const [radius,weight] of [[1.77,.49],[.56,.48],[.15,.16]]){
   g.filter='blur('+Math.max(.5,sc/step*radius)+'px)';
   g.globalAlpha=Math.min(1,weight*hand.halo*.01);g.drawImage(c,0,0);
  }
  painted=true;
 }
 if(painted)sprite.bloom={img:out,pad:pad*step,step};
}
// Break a side of the actual shaded avatar into small squares. Keep the
// seed and the fragment spacing in model space so preview, export and a
// transparent layer all describe the same still at different resolutions.
function scatterPixels(p,w,h,sc,a,emission){
 const rnd=C.random(23519),sign=a.disperseSide==='left'?-1:1;
 const fraction=a.disperse*.01,extent=(a.disperseReach??58)*.01;
 let l=w,r=0,t=h,b=0;
 for(let y=0;y<h;y++)for(let x=0,k=y*w;x<w;x++,k++)if(p[4*k+3]>63){
  l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);
 }
 if(l>=r)return [];
 const step=Math.max(.18,Math.max(w,h)/sc/240),dx=step*sc,cloud=[];
 const nx=Math.ceil((r-l)/dx),ny=Math.ceil((b-t)/dx);
 for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){
  const edge=sign>0?1-(ix+.5)/nx:(ix+.5)/nx;
  const height=iy/ny,noise=rnd(),v=rnd(),u=rnd(),z=rnd();
  const melt=fraction*(.94+.15*Math.sin(11*height)+.06*Math.cos(29*height));
  if(edge>melt||noise>clamp((melt-edge)*5.2))continue;
  const x=Math.round(l+ix*dx),y=Math.round(t+iy*dx);
  const X=Math.min(r,Math.round(l+(ix+1)*dx)),Y=Math.min(b,Math.round(t+(iy+1)*dx));
  if(x>=X||y>=Y)continue;
  const mid=4*(((y+Y-1)>>1)*w+((x+X-1)>>1));
  if(p[mid+3]>100){
   const travel=extent*(3.2+v*v*24)*(.4+.6*height);
   const alpha=.28+.67*(1-v);
   cloud.push([x/sc+sign*travel,y/sc+travel*(u-.63)*.95,step*(.57+z*1.05),
    'rgba('+p[mid]+','+p[mid+1]+','+p[mid+2]+','+alpha.toFixed(2)+')']);
  }
  for(let j=y;j<Y;j++)for(let i=x,k=j*w+x;i<X;i++,k++){
   p[k*4+3]=0;if(emission)emission[k]=0;
  }
 }
 return cloud;
}
// The CPU-heavy, deterministic pixel pass is shared by the foreground
// renderer and isolated workers. The host keeps all canvas and UI objects.
function raster(C,params,data,lens){
 const {a,light,size,sc,w,h,l,u,lit}=params;
 const buf=new Uint8ClampedArray(w*h*4),emission=lit?new Uint8Array(w*h):null;
 const zBuf=new Float32Array(w*h);zBuf.fill(-Infinity);
 const proj=p=>{const [x,y,z]=lens.project(p);return [x*sc-l,-y*sc-u,z]};
 const map=!a.unit&&size>=55?C.shadowMap(data,light.dir,C.clamp(sc*.85,3.8,12)):null;
 for(const q of data.faces)if(lens.visible(q))C.drawRigFace(q,buf,zBuf,w,h,proj,light,map,a,lens.F,emission);
 C.ambientOcclusion(buf,zBuf,w,h,sc,light.occlusion);
 C.lightRim(buf,zBuf,w,h,sc,a,light);
 return {buf,emission,map,contacts:data.contacts};
}
function pixelsOnly(tex){
 if(!tex)return null;
 const {width,height,p,trimMask}=tex;return {width,height,p,trimMask};
}
function workerInput(params,data){
 const textures=new Map();
 const faces=data.faces.map(q=>{
  if(!textures.has(q.src))textures.set(q.src,pixelsOnly(q.src));
  return {...q,src:textures.get(q.src)};
 });
 // Never post DOM images, functions, file handles or the whole resource pack.
 const glint={};
 for(const kind of ['armor','entity','item']){
  const key='misc/enchanted_glint_'+kind;glint[key]=pixelsOnly(C.tex?.(key));
 }
 const {all,soles,axes,anchors,contacts}=data;
 return {params,data:{all,soles,axes,anchors,contacts,faces},glint};
}
function receiveActor({data:{params,data,glint}}){
 try{
  C.tex=key=>glint[key];
  const result=raster(C,params,data,camera(params.a,data));
  const transfer=[result.buf.buffer];
  if(result.emission)transfer.push(result.emission.buffer);
  if(result.map){
   if(params.light.skipProjection)result.map=null;
   else{delete result.map.proj;transfer.push(result.map.depth.buffer)}
  }
  postMessage(result,transfer);
 }catch(err){postMessage({error:err.message||'无法绘制人物'})}
}
// One in-flight job per lane. Each worker retains only shared renderer code.
// Blob workers use the bundled scripts without fetch, including under file://.
C.actorLane=()=>{
 let worker=null,pending=null,noWorker=false,closed=false;
 const stop=()=>{worker?.terminate();worker=null};
 const complete=value=>{
  const resolve=pending;pending=null;resolve?.(value);
 };
 const fail=()=>{stop();noWorker=true;complete(null)};
 function start(){
  const code=["'use strict';",'const clamp='+C.clamp+',C={clamp,rgb:'+C.rgb+'};',
   '('+C.installLighting+')(C);',camera.toString(),raster.toString(),'onmessage='+receiveActor+';'].join('\n');
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  worker.onmessage=e=>{if(e.data.error)fail();else complete(e.data)};
  worker.onerror=worker.onmessageerror=fail;
 }
 return {
  run(params,data){
   if(closed)return Promise.resolve(false);
   if(noWorker)return Promise.resolve(null);
   if(pending)throw Error('绘制队列重复');
   return new Promise(resolve=>{
    pending=resolve;
    try{if(!worker)start();worker.postMessage(workerInput(params,data))}
    catch{fail()}
   });
  },
  get fallback(){return noWorker},
  close(){closed=true;stop();complete(false)}
 };
};
const sizeOf=nominal=>Math.max(24,Math.min(3600,Math.round(nominal)));
function signatureOf(a,light){
 const {x:ignoreX,y:ignoreY,id:ignoreId,name:ignoreName,size:ignoreSize,visible:ignoreVisible,rotation:ignoreRotation,shadow:ignoreShadow,shadowDrop:ignoreDrop,shadowShift:ignoreShift,outline:ignoreOutline,stroke:ignoreStroke,strokeOpacity:ignoreOpacity,strokeSoft:ignoreSoft,
  trail:ignoreTrail,trailAngle:ignoreTrailAngle,trailLength:ignoreTrailLength,mask:ignoreMask,targetX:ignoreTargetX,targetY:ignoreTargetY,facing:ignoreFacing,...appearance}=a;
 return JSON.stringify([appearance,light]);
}
C.actorKey=(a,nominal,light)=>sizeOf(nominal)+'|'+signatureOf(a,light);
C.actorRender=(a,nominal=420,light=C.defaultLight,interactive=false,lane=null)=>{
 // Nominal height is fixed at 32 model units so pose edits keep the feet planted.
 const size=sizeOf(nominal),signature=signatureOf(a,light),key=size+'|'+signature;
 if(interactive&&!cache.has(key)){
  for(const [id,image] of cache)if(image.sc*32>=size&&id.endsWith(signature))return image;
 }
 if(cache.has(key)){const entry=cache.get(key);cache.delete(key);cache.set(key,entry);return entry}
 const data=geometry(a),sc=size/32;
 const lens=camera(a,data),screen=data.all.map(lens.project);
 const xs=screen.map(p=>p[0]*sc),ys=screen.map(p=>-p[1]*sc);
 const l=Math.floor(Math.min(...xs))-3,u=Math.floor(Math.min(...ys))-3;
 const w=Math.ceil(Math.max(...xs))-l+3,h=Math.ceil(Math.max(...ys))-u+3;
 if(w*h>22000000||w>8100||h>8100)throw Error('角色过大，请先减小角色或道具尺寸');
 const eyes=a.mob==='mob-phantom'&&a.eyeLight>0;
 const lit=!!(eyes||!a.unit&&Object.values(a.hands).some(d=>d.glint&&d.halo));
 const params={a,light,size,sc,w,h,l,u,lit};
 if(lane)return lane.run(params,data).then(result=>{
  if(result===false)return null;
  // Old engines without workers still use the same shading path.
  return finish(result||raster(C,params,data,lens));
 });
 return finish(raster(C,params,data,lens));
 function finish({buf,emission,map,contacts}){
  const c=C.canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});
  const frame=new ImageData(buf,w,h);
  const proj=p=>{const [x,y,z]=lens.project(p);return [x*sc-l,-y*sc-u,z]};
  if(a.mob)C.mobReaction(a,buf);
  const fragments=a.disperse&&!a.unit?scatterPixels(buf,w,h,sc,a,emission):null;
  ctx.putImageData(frame,0,0);
  const anchors=Object.fromEntries(Object.entries(data.anchors).map(([k,p])=>[k,proj(p).slice(0,2)]));
  // An outer skin layer is frequently transparent at the ankles. Measure
  // actual raster contacts instead of planting the empty outer cuboid.
  const heights=data.soles.map(group=>group.map(p=>data.unview(p)[1]));
  const floor=Math.min(...heights.flat());
  const soles=lens.soles.map((group,i)=>{
   const edge=data.recumbent?0:contacts[i].bottom;
   const expected=Math.min(...group.map(p=>p[1]));
   const delta=edge?-(edge+u)/sc-expected:0;
   return group.map(([x,y,z],j)=>[x-lens.cx,y+delta,z,heights[i][j]-floor]);
  });
  const low=Math.min(...soles.flat().map(p=>p[1]));
  anchors.feet=[lens.cx*sc-l,-low*sc-u];
  const sprite={img:c,w,h,anchors,fragments,alpha:buf,soles,low,sc,axes:lens.axes,groundX:lens.cx,recumbent:data.recumbent};
  if(eyes){
   // Derive the glow from the visible eye pixels, never from the bounding
   // rectangle. Turning away or covering an eye removes that light.
   const glow=C.canvas(w,h),g=glow.getContext('2d'),frame=g.createImageData(w,h);
   for(let i=0;i<emission.length;i++)if(emission[i]===3){
    frame.data[i*4+1]=224;frame.data[i*4+2]=137;frame.data[i*4+3]=255;
   }
   g.putImageData(frame,0,0);ctx.save();ctx.globalCompositeOperation='lighter';
   ctx.globalAlpha=Math.min(1,a.eyeLight*.009);
   for(const r of [.62,1.31]){ctx.filter='blur('+Math.max(sc*r,.45)+'px)';ctx.drawImage(glow,0,0)}
   ctx.restore();
  }else if(emission)handBloom(emission,a,sprite);
  if(!a.unit){
   let left=w,right=0,top=h,bottom=0;
   for(let y=0;y<h;y++)for(let x=0,k=y*w;x<w;x++,k++)if(buf[4*k+3]>63){
    left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);
   }
   if(left<right)sprite.bounds={left,top,w:right-left,h:bottom-top};
  }
  if(!a.unit&&!light.skipProjection){
   sprite.ground=C.projectGround(data,lens,light,sc,map);
   sprite.ground.offsetY+=low-lens.low;
  }
  if(a.unit&&a.castUnit)sprite.unitGround=C.groundMask(C.shadowMap(data,[0,.64,-.7683749085],2.6),data.low);
  if(!lane&&w*h<5500000){
   while(cache.size&&(pixelsUsed+w*h>10500000||cache.size>160)){
    const old=cache.keys().next().value,b=cache.get(old);pixelsUsed-=b.w*b.h;cache.delete(old);
   }
   cache.set(key,sprite);pixelsUsed+=w*h;
  }
  return sprite;
 }
};
const strokeCache=new WeakMap();
C.actorOutline=(sprite,units,color='#ffffff',a={})=>{
 if(units<=0)return {img:sprite.img,pad:0};
 const soft=Math.min(48,Math.max(0,(a.strokeSoft||0)*sprite.sc/17));
 const n=Math.ceil(units+soft*2),id=[n,units,color,soft,a.strokeOpacity].join('/');
 const cached=strokeCache.get(sprite);
 if(cached?.id===id)return cached;
 const mask=C.canvas(sprite.w,sprite.h),m=mask.getContext('2d');
 m.drawImage(sprite.img,0,0);m.globalCompositeOperation='source-in';m.fillStyle=color;m.fillRect(0,0,mask.width,mask.height);
 const stroke=C.canvas(sprite.w+2*n,sprite.h+2*n),pen=stroke.getContext('2d');
 const steps=Math.max(24,Math.min(96,Math.ceil(units*2)));
 for(let i=0;i<steps;i++){
  const ang=i*2*Math.PI/steps;pen.drawImage(mask,n+Math.cos(ang)*units,n+Math.sin(ang)*units);
 }
 const result=C.canvas(stroke.width,stroke.height),g=result.getContext('2d');
 g.globalAlpha=(a.strokeOpacity??100)*.01;
 if(soft)g.filter='blur('+soft+'px)';
 g.drawImage(stroke,0,0);
 g.filter='none';g.globalAlpha=1;g.drawImage(sprite.img,n,n);
 const entry={id,img:result,pad:n};strokeCache.set(sprite,entry);return entry;
};
C.actorThumb=(ctx,a,sz,light=C.defaultLight)=>{
 const result=C.actorRender(a,Math.round(sz*.9),{...light,skipProjection:true}),w=ctx.canvas.width,h=ctx.canvas.height;
 const b=result.bounds||{left:0,top:0,w:result.w,h:result.h};
 const sc=Math.min(w*.93/b.w,h*.94/b.h);
 ctx.clearRect(0,0,w,h);ctx.drawImage(result.img,b.left,b.top,b.w,b.h,(w-b.w*sc)/2,(h-b.h*sc)/2,b.w*sc,b.h*sc);
};
})();
