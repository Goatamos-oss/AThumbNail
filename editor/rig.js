/* Deterministic 3D player rig. Faces are textured independently and depth-tested per pixel.
   No GPU, network service, game installation or third-party engine is needed to render. */
(() => {
'use strict';
const C=window.CoverStudio,{clamp,rgb,mix,shade}=C;
const DEG=Math.PI/180;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const fn=(x=0,y=0,z=0)=>{
 const sx=Math.sin(x*DEG),cx=Math.cos(x*DEG),sy=Math.sin(y*DEG),cy=Math.cos(y*DEG),sz=Math.sin(z*DEG),cz=Math.cos(z*DEG);
 return v=>{
  const a=v[1]*cx-v[2]*sx,b=v[1]*sx+v[2]*cx,c=v[0]*cy+b*sy,d=b*cy-v[0]*sy;
  return [c*cz-a*sz,a*cz+c*sz,d];
 };
};
// Express an authored display rotation in wrist-local coordinates once on
// equip. Later body or camera rotations never recompute this transform.
C.wristRotation=(a,side,display,shield=false)=>{
 const j=C.actorAngles(a),arm=fn(...j[side==='left'?'la':'ra']),body=fn(...j.body);
 const sign=a.mirror?-1:1,turn=fn(0,sign*a.yaw,0),view=fn(a.pitch,0,sign*a.roll);
 const basis=[[1,0,0],[0,1,0],[0,0,1]].map(v=>view(turn(body(arm(v)))));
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
 const yaw=fn(0,a.yaw%360,0),view=fn(a.pitch,0,a.roll),root=v=>view(yaw(a.mirror?[-v[0],v[1],v[2]]:v));
 const body=part(root,[0,0,0],angles.body);
 const head=part(body,[0,12,0],angles.head);
 const ra=part(body,[-4-arm/2,10,0],angles.ra);
 const la=part(body,[4+arm/2,10,0],angles.la);
 const rl=part(root,[-2,0,0],angles.rl),ll=part(root,[2,0,0],angles.ll);
 const faces=[],contacts=[{bottom:0},{bottom:0}];
 const addFace=(f,A,B,D,src,uv,normal,options)=>{
  const p=f(A),p1=f(B),p2=f(D),p3=p1.map((v,i)=>v+p2[i]-p[i]);
  const origin=f([0,0,0]);
  const n=f(normal).map((v,i)=>v-origin[i]);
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
 function skinBox(part,mid,sz,base,outer,flip=false){
  box(part,mid,sz,tex,...base,{base:true,mirror:flip});
  if(a.outer&&(!legacy||part===head)){
   box(part,mid,sz,tex,...outer,{pad:part===head?.47:.225});
  }
 }
 skinBox(body,[0,6,0],[8,12,4],[16,16],[16,32]);
 skinBox(head,[0,4,0],[8,8,8],[0,0],[32,0]);
 skinBox(ra,[0,-4,0],[arm,12,4],[40,16],[40,32]);
 skinBox(la,[0,-4,0],[arm,12,4],legacy?[40,16]:[32,48],[48,48],legacy);
 skinBox(rl,[0,-6,0],[4,12,4],[0,16],[0,32]);
 skinBox(ll,[0,-6,0],[4,12,4],legacy?[0,16]:[16,48],[0,48],legacy);
 // Armor follows the same transforms as the body parts. A custom atlas uses the Java two-layer layout.
 for(const [slot,key] of Object.entries(a.armor)){
  if(!key||key==='none')continue;
  const color=key==='tint'?a.metal:(C.metals[key]||C.metals.tint)[1];
  const style=a.trims?.[slot]?.glint;
  const glint=style==='on'||style!=='off'&&a.glint;
  const base=C.customTexture(key)||(key==='tint'?C.armorTexture(slot,color,glint):null);
  const src=C.armorAtlas?.(slot,key,a,base)||base||C.armorTexture(slot,color,glint);
  const armor=(bone,mid,sz,uv,pad,mirror=false)=>{
   box(bone,mid,sz,src,...uv,{pad,mirror,metal:true,glint,slot});
  };
  if(slot==='helmet')armor(head,[0,4,0],[8,8,8],[0,0],.79);
  if(slot==='chest'){
   armor(body,[0,6,0],[8,12,4],[16,16],.68);
   armor(ra,[0,-4,0],[4,12,4],[40,16],.62);
   armor(la,[0,-4,0],[4,12,4],[40,16],.62,true);
  }
  if(slot==='legs')armor(body,[0,6,0],[8,12,4],[16,16],.39);
  if(slot==='legs'||slot==='boots'){
   const extra=slot==='legs'?.37:.64;
   armor(rl,[0,-6,0],[4,12,4],[0,16],extra);
   armor(ll,[0,-6,0],[4,12,4],[0,16],extra,true);
  }
 }
 const soles=[rl,ll].map(bone=>{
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
 const unroll=fn(0,0,-a.roll),unpitch=fn(-a.pitch,0,0);
 return {view,unview:p=>unpitch(unroll(p)),contacts,faces,all,low,soles,axes,anchors:{center:body([0,5,0]),head:head([0,8.8,0]),face:head([0,4,4.5]),feet:[0,low,0],...hands}};
}
const plates=new Map();
C.armorTexture=(slot,color,glint)=>{
 const key=slot+color+(glint?'*':'');if(plates.has(key))return plates.get(key);
 const c=C.canvas(64,32),g=c.getContext('2d');
 const edge=shade(color,.44),mid=shade(color,.77),bright=mix(color,'#ffffff',.54),gleam=mix(color,'#fffff5',.88);
 const r=(x,y,w,h,fill=color)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
 const band=(x,y,w,h)=>{
  r(x,y,w,h,edge);r(x,y+1,w,h-2,mid);r(x,y+1,w,Math.max(1,h-3));
  for(let i=x;i<x+w;i+=4){r(i,y+1,1,h-2,mid);r(i+1,y+1,2,1,bright)}
 };
 if(slot==='helmet'){
  r(8,0,8,8);r(9,1,6,6,bright);r(13,2,2,4);
  band(0,8,32,8);g.clearRect(8,8,8,8);
  r(8,8,8,3,edge);r(8,8,8,2);r(8,8,5,1,bright);r(9,8,2,1,gleam);
  for(const x of [8,15]){r(x,10,1,5,mid);r(x,10,1,3)}
  r(11,9,2,2,bright);r(12,9,1,1,gleam);
  r(5,11,2,3,bright);r(17,11,2,3,bright);
 }else if(slot==='chest'){
  r(20,16,8,4,bright);r(44,16,4,4,bright);
  band(16,20,24,10);band(40,20,16,5);
  r(20,20,8,1,bright);r(22,20,4,1,edge);r(23,21,2,1,edge);
  r(21,23,6,3,bright);r(22,24,5,3);r(21,25,6,1,mid);
  r(23,24,2,2,gleam);r(33,22,6,1,bright);r(34,23,4,1,bright);r(35,24,2,2,edge);
  r(44,21,3,1,gleam);r(44,23,4,1,mid);
 }else if(slot==='legs'){
  band(16,29,24,3);r(23,29,2,2,bright);band(0,20,16,8);r(4,24,4,2,bright);r(5,25,3,1);
 }else{
  band(0,27,16,5);r(8,16,4,4,edge);r(4,29,4,1,bright);r(5,29,2,1,gleam);
 }
 const tex=C.readPixels(c);if(plates.size>80)plates.clear();plates.set(key,tex);return tex;
};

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
 for(const hand of ['right','left']){
  // Inverse Jacobian at a fixed camera depth. UI drag distances stay in
  // screen coordinates, even if one arm is closer to the lens.
  const r=F?(F-data.anchors[hand][2])/F:1;
  axes[hand]=data.axes[hand].map(([x,y])=>[x*r,y*r]);
 }
 return {project,visible,soles,low,cx,axes,F};
}
const cache=new Map();let pixelsUsed=0;
C.resetRigCache=()=>{cache.clear();pixelsUsed=0};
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
C.actorRender=(a,nominal=420,light=C.defaultLight,interactive=false)=>{
 // Nominal height is fixed at 32 model units so that pose edits keep the feet planted.
 const size=Math.max(24,Math.min(3600,Math.round(nominal)));
 const {x:ignoreX,y:ignoreY,id:ignoreId,name:ignoreName,size:ignoreSize,visible:ignoreVisible,rotation:ignoreRotation,shadow:ignoreShadow,outline:ignoreOutline,stroke:ignoreStroke,strokeOpacity:ignoreOpacity,strokeSoft:ignoreSoft,
  mask:ignoreMask,targetX:ignoreTargetX,targetY:ignoreTargetY,facing:ignoreFacing,...appearance}=a;
 const signature=JSON.stringify([appearance,light]),key=size+'|'+signature;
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
 const c=C.canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true}),frame=ctx.createImageData(w,h),buf=frame.data;
 const zBuf=new Float32Array(w*h);zBuf.fill(-Infinity);
 const emission=!a.unit&&Object.values(a.hands).some(d=>d.glint&&d.halo)?new Uint8Array(w*h):null;
 const proj=p=>{const [x,y,z]=lens.project(p);return [x*sc-l,-y*sc-u,z]};
 const map=!a.unit&&size>=55?C.shadowMap(data,light.dir,clamp(sc*.85,3.8,12)):null;
 for(const q of data.faces)if(lens.visible(q))C.drawRigFace(q,buf,zBuf,w,h,proj,light,map,a,lens.F,emission);
 C.ambientOcclusion(buf,zBuf,w,h,sc,light.occlusion);
 C.lightRim(buf,zBuf,w,h,sc,a,light);
 ctx.putImageData(frame,0,0);
 const anchors=Object.fromEntries(Object.entries(data.anchors).map(([k,p])=>[k,proj(p).slice(0,2)]));
 // An outer skin layer is frequently transparent at the ankles. Measure
 // actual raster contacts instead of planting the empty outer cuboid.
 const heights=data.soles.map(group=>group.map(p=>data.unview(p)[1]));
 const floor=Math.min(...heights.flat());
 const soles=lens.soles.map((group,i)=>{
  const edge=data.contacts[i].bottom;
  const expected=Math.min(...group.map(p=>p[1]));
  const delta=edge?-(edge+u)/sc-expected:0;
  return group.map(([x,y,z],j)=>[x-lens.cx,y+delta,z,heights[i][j]-floor]);
 });
 const low=Math.min(...soles.flat().map(p=>p[1]));
 anchors.feet=[lens.cx*sc-l,-low*sc-u];
 const sprite={img:c,w,h,anchors,alpha:buf,soles,low,sc,axes:lens.axes,groundX:lens.cx};
 if(emission)handBloom(emission,a,sprite);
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
 if(w*h<5500000){
  while(cache.size&&(pixelsUsed+w*h>10500000||cache.size>160)){
   const old=cache.keys().next().value,b=cache.get(old);pixelsUsed-=b.w*b.h;cache.delete(old);
  }
  cache.set(key,sprite);pixelsUsed+=w*h;
 }
 return sprite;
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
 const sc=Math.min(w*.93/result.w,h*.94/result.h);
 ctx.clearRect(0,0,w,h);ctx.drawImage(result.img,(w-result.w*sc)/2,(h-result.h*sc)/2,result.w*sc,result.h*sc);
};
})();
