/* Deterministic 3D player rig. Faces are textured independently and depth-tested per pixel.
   No GPU, network service, game installation or third-party engine is needed to render. */
(() => {
'use strict';
const C=window.CoverStudio,{clamp}=C;
const DEG=Math.PI/180;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
// Both broad faces use the cut-out back of the elytra. A rectangular
// cuboid rim can then float in empty texels. Trace the same alpha boundary
// once per texture and join collinear edges before making the side walls.
const wingEdges=new WeakMap();
function elytraEdges(src){
 if(wingEdges.has(src))return wingEdges.get(src);
 const m=src.width/64;
 function outline(scale){
  const w=10*scale,h=20*scale,list=[],mask=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=Math.floor((36+(x+.5)/scale)*m),v=Math.floor((2+(y+.5)/scale)*m);
   mask[y*w+x]=src.p[4*(u+v*src.width)+3]>=12;
  }
  for(const vertical of [true,false])for(const sign of [-1,1]){
   const size=vertical?w:h,length=vertical?h:w;
   const inside=(j,k)=>j>=0&&j<size&&k<length&&mask[vertical?k*w+j:j*w+k];
   for(let j=0;j<size;j++){
    let from=-1;
    for(let k=0;k<=length;k++){
     if(inside(j,k)&&!inside(j+sign,k)){if(from<0)from=k;continue}
     if(from<0)continue;
     const edge=(j+(sign>0?1:0))/scale,mid=(j+.5)/scale,start=from/scale,end=k/scale;
     const uv=vertical?[36+mid,2+start,0,end-start]:[36+start,2+mid,end-start,0];
     list.push({vertical,sign,edge,start,end,uv});from=-1;
     if(list.length>256&&scale>1)return outline(1);
    }
   }
  }
  return list;
 }
 const edges=outline(Math.max(1,Math.min(4,Math.round(m))));
 wingEdges.set(src,edges);return edges;
}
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
 if(a.dying&&!a.mob)return fn(0,0,C.deathAngle(a.deathFrame,a.deathSide));
 const setup=C.poseById[a.pose]?.recumbent;
 if(!setup)return null;
 const fall=fn(setup[0]),turn=fn(0,setup[1]);
 return v=>fall(turn(v));
}
// Express an authored display rotation in wrist-local coordinates once on
// equip. Later body or camera rotations never recompute this transform.
C.wristRotation=(a,side,display,shield=false)=>{
 const j=C.actorAngles(a),key=side==='left'?'la':'ra',[lift,turnY,swing]=j[key];
 const arm=fn(lift+C.jointBend(a,key),turnY,swing),body=fn(...j.body);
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
// The GPU mesh, final photo, direct joint handles and attached particles
// share these model-space axes. Applying the authored pitch after camera
// yaw makes a stationary flying player follow every turn of the camera.
function poseBasis([tilt,roll,spin,heading,pitch]){
 // In the authored view roll is counterclockwise in model space, while
 // layer rotation is clockwise in the image. Reconstruct both at once.
 const start=fn(0,heading),incline=fn(tilt+pitch,0,roll-spin);
 const unpitch=fn(-pitch),unturn=fn(0,-heading);
 const [x,y,z]=[[1,0,0],[0,1,0],[0,0,1]].map(v=>unturn(unpitch(incline(start(v)))));
 return ([a,b,c])=>[x[0]*a+y[0]*b+z[0]*c,x[1]*a+y[1]*b+z[1]*c,x[2]*a+y[2]*b+z[2]*c];
}
// Older airborne figures used their pitched camera plane to choose the
// supporting boot edge. Carry that normal into player space once, then
// project it into the current view. The chosen boot never changes on orbit.
function liftedUp(a){
 const [tilt,,spin,heading,pitch]=a.stagePose;
 const up=fn(clamp(pitch+tilt,-180,180),0,-spin)([0,1,0]);
 const local=fn(0,-heading)(fn(-pitch)(up));
 return fn(a.pitch)(fn(0,a.yaw)(local));
}
// The distal transform uses the original limb's local coordinates. Attaching
// the item or the sole to it therefore preserves all existing offsets.
function hinged(upper,delta,centre,yaw=0,roll=0,split=false){
 if(!delta&&!yaw&&!roll&&!split)return upper;
 const turn=t=>{
  const rotate=fn(delta*t,yaw*t,roll*t);
  return ([x,y,z])=>{
   const q=rotate([x,y-centre,z]);
   return upper([q[0],q[1]+centre,q[2]]);
  };
 };
 upper.fold={
  centre,slope:Math.tan(delta*DEG/2),depth:p=>p[2],
  lower:turn(1),turn,
  twistSpan:Math.abs(yaw)/75,steps:yaw||roll||split?2*Math.max(1,Math.ceil(Math.hypot(delta,yaw,roll)/65)):0
 };
 return upper;
}
const distal=bone=>bone.fold?.lower||bone;
function skeleton(a){
 const angles=C.actorAngles(a),arm=a.slim?3:4;
 const yaw=fn(0,a.yaw%360,0),view=fn(a.pitch,0,a.roll),rest=restRotation(a);
 const local=a.stagePose?poseBasis(a.stagePose):null;
 const world=v=>view(yaw(local?local(v):v));
 const child=!!a.childModel&&!a.mob&&!a.viewHand;
 const root=v=>{
  // Keep the soles on the original floor plane while shortening the body.
  if(child)v=[v[0]*.72,(v[1]+12)*.66-12,v[2]*.72];
  if(rest)v=rest(v);
  return world(a.mirror?[-v[0],v[1],v[2]]:v);
 };
 const bone=(parent,key,p)=>part(parent,add(p,C.jointOffset(a,key)),angles[key]);
 const pelvis=bone(root,'body',[0,0,0]);
 const waist=!a.mob&&!a.viewHand?C.jointBend(a,'body'):0;
 const split=k=>[k,k+'Lower'].some(q=>C.partScale(a,q).some(v=>v!==1));
 const body=waist||!a.mob&&!a.viewHand&&split('body')
  ?hinged(v=>pelvis(add(fn(waist)(add(v,[0,-6,0])),[0,6,0])),-waist,6,0,0,split('body')):pelvis;
 const neck=bone(body,'head',[0,12,0]),headScale=(a.headScale??100)*.01*(child?1.34:1);
 const head=headScale===1?neck:v=>neck(v.map(q=>q*headScale));
 // Scale the entire chain from the shoulder, before bending. Sleeve, elbow,
 // cuff, armor, grip, held mesh and tip anchors stay on a single skeleton.
 const chain=(key,x)=>{
  const upper=bone(body,key,[x,10,0]);
  const scale=(a[key+'Scale']??100)*.01;
  return scale===1||a.viewHand?upper:p=>upper(p.map(v=>v*scale));
 };
 const ra=chain('ra',-4-arm/2);
 const la=chain('la',4+arm/2);
 const rl=bone(root,'rl',[-2,0,0]),ll=bone(root,'ll',[2,0,0]);
 if(!a.mob&&!a.viewHand){
  for(const [k,f] of Object.entries({ra,la,rl,ll}))hinged(f,C.jointBend(a,k),k.endsWith('a')?-4:-6,C.flexAngle(a,k,1),C.flexAngle(a,k,2),split(k));
 }
 return {arm,angles,root,world,view,rest,body,head,ra,la,rl,ll};
}
// Control points and Euler rings use the very same parent transforms as
// the textured boxes. No geometry, textures or pixels are made during IK.
C.poseRig=(a,measure=false)=>{
 const s=skeleton(a),joints={};
 if(a.mob){
  const probe={joints,rotate:fn,world:s.world,root:s.root};
  if(measure)probe.box=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  C.mobGeometry(a,s.root,part,()=>{},()=>{},{},probe);
  return probe;
 }
 for(const [key,tip] of Object.entries({body:[0,10,0],head:[0,4.1,3.5],ra:[0,-8.5,0],la:[0,-8.5,0],rl:[0,-11,0],ll:[0,-11,0]})){
  const bone=s[key],center=(key==='body'?distal(bone):bone)([0,0,0]),parent=['head','ra','la'].includes(key)?s.body:s.root;
  const origin=parent([0,0,0]),[,y,z]=s.angles[key],frames=[fn(0,y,z),fn(0,0,z),v=>v];
  const ring=(axis,rad,radius)=>{
   const v=[0,0,0];v[(axis+1)%3]=Math.cos(rad)*radius;v[(axis+2)%3]=Math.sin(rad)*radius;
   return parent(frames[axis](v)).map((x,i)=>x+center[i]-origin[i]);
  };
  const vector=v=>parent(v).map((x,i)=>x-origin[i]);
  const basis=[[1,0,0],[0,1,0],[0,0,1]].map(vector);
  const shift=vector(C.jointOffset(a,key));
  const anchor=center.map((x,i)=>x-shift[i]);
  joints[key]={center,tip:distal(bone)(tip),ring,basis,anchor};
  if(Object.hasOwn(C.flexJoints,key)){
   const y=key==='body'?6:key.endsWith('a')?-4:-6;
   joints[key].hinge=bone([0,y,0]);
   const yaw=C.flexAngle(a,key,1),roll=C.flexAngle(a,key,2);
   const frames=[fn(0,yaw,roll),fn(0,0,roll),v=>v];
   joints[key].hingeRing=(axis,t,r)=>{
    const v=[0,0,0];
    v[(axis+1)%3]=Math.cos(t)*r;v[(axis+2)%3]=Math.sin(t)*r;
    return bone(add(frames[axis](v),[0,y,0]));
   };
  }
 }
 return {joints,root:s.root,world:s.world};
};
// Bake a view-space push into body-local coordinates once. This is a
// composition tool, not a camera constraint. Orbiting later never moves it.
C.pushArm=(actor,key,from,amount=7)=>{
 if(!['ra','la'].includes(key)||actor.mob||actor.viewHand)return;
 const a={...actor,...from},joint=C.poseRig(a).joints[key];
 const [x,y,z]=joint.center;
 const {scene,F}=camera(a,geometry(a));
 const ray=F?[(scene?.sx??a.lensShift??0)-x,(scene?.sy??5)-y,F-z]:[0,0,1];
 const distance=Math.hypot(...ray)||1;
 const step=Math.min(amount,F?Math.max(0,(F-z-7)*.48):amount);
 if(step<=0)return;
 const next=C.jointOffset(actor,key).map((v,i)=>v+step*joint.basis[i].reduce((s,n,k)=>s+n*ray[k],0)/distance);
 // If one axis runs out of travel, stop all three together instead of
 // letting the projected shoulder slide sideways through the chest.
 if(next.some(v=>Math.abs(v)>C.moveLimit))return;
 C.setJointOffset(actor,key,next);
 actor[key+'Scale']=Math.min(190,Math.round((actor[key+'Scale']??100)*1.16));
 return true;
};
// Original bracers. Use the forearm's frame even when the elbow is bent.
// The same mesh runs in the pose window, on the canvas and in a 3D world.
function duelist(a,box,arm,ra,la,body,rl,ll){
 if(!a.duelGear||a.armorOnly||a.unit||a.armor.chest!=='none')return;
 const red=C.swatch(a.duelColor||'#d50b31'),dark=C.swatch('#180e13'),metal=C.swatch('#e3a698');
 const piece=(f,center,size,src)=>box(f,center,size,src,0,0,{repeat:true});
 // A plain outfit accepts tailored accents. The skin underneath and its
 // overlays stay intact. The buttons and stripes follow their own bones.
 if(a.uniform){
  const pearl=C.swatch('#f4d7c2');
  for(const y of [3.23,6.43])piece(body,[.36,y,2.25],[.95,1.01,.16],pearl);
  piece(body,[0,11.39,2.24],[1.42,.95,.2],red);
  for(const [bone,sign] of [[ra,-1],[la,1]]){
   const tilt=fn(0,0,sign*16);
   const shieldArm=a[sign>0?'left':'right']==='item/shield';
   const patch=p=>bone(add(tilt(p),[sign*(arm*.5-(shieldArm?1.94:.96)),shieldArm?-.86:.48,2.24]));
   piece(patch,[0,0,0],[.73,1.61,.1],red);
  }
  if(a.armor.legs==='none')for(const [leg,sign] of [[rl,-1],[ll,1]]){
   piece(p=>leg(p),[sign*1.43,-2.45,2.2],[.29,4.87,.09],red);
  }
 }
 for(const [bone,side] of [[ra,'right'],[la,'left']]){
  const hand=distal(bone),w=arm+.62;
  if(a[side]==='item/shield'){
   // The bright band encircles the middle of the straight forearm. Its
   // bevel is not an elbow. The red end cap is the bottom of the fist.
   const sign=side==='left'?1:-1,span=a.uniform?arm-.81:arm+.52;
   const cx=a.uniform?.25*sign:0,edge=cx-sign*span/2;
   const band=([x,y,z])=>hand([x,y-.19*sign*x,z]);
   const trim=C.swatch('#ffe7d9'),rim={repeat:true,luminous:111};
   box(band,[0,-5.63,0],[w+.49,1.84,4.92],dark,0,0,{repeat:true,cloth:true});
   box(band,[0,-5.63,2.56],[w+.54,1.78,.21],metal,0,0,{repeat:true,cloth:true});
   box(band,[-sign*(w+.54)/2,-5.63,-2.49],[.07,1.84,.07],trim,0,0,{...rim,cloth:true});
   box(band,[-sign*(w+.54)/2,-6.56,-1.84],[.07,.07,1.25],trim,0,0,{...rim,cloth:true});
   piece(hand,[cx,-7.8,0],[span,4.69,4.16],dark);
   piece(hand,[cx,-9.77,0],[span+.03,.87,4.21],red);
   box(hand,[cx,-9.77,2.12],[span+.04,.87,.055],red,0,0,{repeat:true,luminous:146});
   box(hand,[edge,-8.38,2.12],[.055,3.75,.06],trim,0,0,rim);
   box(hand,[edge,-10.23,0],[.06,.055,4.26],trim,0,0,rim);
   piece(hand,[cx,-7.06,2.12],[.91,.94,.1],C.swatch('#0b070a'));
   continue;
  }
  piece(hand,[0,-8.68,0],[w,3.16,4.37],red);
  piece(hand,[0,-7.13,0],[w+.08,.26,4.53],dark);
  for(let i=0;i<4;i++)piece(hand,[(i-1.5)*w/4,-10.27,0],[w*.14,.08,.62],dark);
 }
}
// A swimming or flying body travels with its stand. Measure its rest
// pose once per species, never the changing tips of wings or tentacles.
const suspendedRests=new Map();
function suspendedRest(a){
 if(!a.mob||a.mob==='mob-ender-dragon'||C.mobGroundDefault(a.mob))return null;
 if(suspendedRests.has(a.mob))return suspendedRests.get(a.mob);
 const neutral=C.mobActor({id:a.mob,mobPitch:0,mobYaw:0,mobPose:'idle',phase:0,
  headNod:0,headTurn:0,bodyPitch:0,mobRoll:0,riders:0});
 if(!neutral)return null;
 const [min,max]=C.poseRig(neutral,true).box;
 const y=Number.isFinite(min[1])?min[1]:0;
 const extent=Math.max(max[0]-min[0],max[2]-min[2]);
 const state={y,radius:clamp(Number.isFinite(extent)?extent*.33:5,2.6,13)};
 suspendedRests.set(a.mob,state);
 return state;
}
// Also used by the joint editor and the look-at solver. They must work
// relative to the very same origin as the depth-tested mesh.
C.mobPoseOrigin=(a,bottom,root,view=v=>v)=>{
 if(a.mob==='mob-ender-dragon')return root([0,C.dragonBase,0]);
 const rest=suspendedRest(a);
 return rest?root([0,rest.y,0]):view([0,bottom,0]);
};
// A flat layer is laid out by its raster width. Giving each stroke its own
// tight crop would move and scale the torso even with a fixed world origin.
// Sample the swept envelope in model space, without rasterising extra poses.
const envelopes=new Map();
function motionEnvelope(a){
 if(a.setPiece&&a.unit&&!a.sceneLens){
  const {root}=skeleton(a);
  return C.propEnvelope(a.setPiece,root);
 }
 if(!a.mob||a.sceneLens||a.perspective||a.riders||a.mobPose==='idle'||!suspendedRest(a))return;
 const key=JSON.stringify([a.mob,a.mobPose,a.mobLook,a.mobState,a.yaw,a.pitch,a.roll,a.mirror,
  a.headTurn,a.headNod,a.mobBones,a.mobShape,...Object.keys(C.mobFields).map(k=>a[k])]);
 if(envelopes.has(key))return envelopes.get(key);
 const bounds=[Infinity,Infinity,-Infinity,-Infinity];
 for(let phase=0;phase<100;phase+=5){
  const [min,max]=C.poseRig({...a,phase},true).box;
  for(let i=0;i<2;i++){
   bounds[i]=Math.min(bounds[i],min[i]-.5);
   bounds[i+2]=Math.max(bounds[i+2],max[i]+.5);
  }
 }
 if(!bounds.every(Number.isFinite))return;
 if(envelopes.size>=48)envelopes.delete(envelopes.keys().next().value);
 envelopes.set(key,bounds);
 return bounds;
}
// Connect the exposed corners of the two elbow sections without
// winding the texture around a twisted forearm. Every supporting face
// contains an edge of one rectangle and a vertex of the other.
function elbowHull(points,emit){
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 // Front, back, right, left in the order emitted by box(), twice.
 const next=[3,2,0,1,7,6,4,5],seen=new Set();
 for(let i=0;i<8;i++){
  const p=points[i],u=sub(points[next[i]],p);
  for(let j=i<4?4:0,end=j+4;j<end;j++){
   const normal=cross(u,sub(points[j],p)),len=Math.hypot(...normal);
   if(len<1e-8)continue;
   const eps=len*1e-7,d=dot(p,normal);
   let mask=0,side=0;
   for(let k=0;k<8;k++){
    const dist=dot(points[k],normal)-d;
    if(Math.abs(dist)<=eps)mask|=1<<k;
    else side|=dist<0?1:2;
   }
   if(!side||side===3||seen.has(mask))continue;
   seen.add(mask);
   const n=normal.map(x=>x*(side===1?1:-1)/len);
   const face=[];
   for(let k=0;k<8;k++)if(mask&1<<k)face.push(k);
   if(face.length===3){emit(i,next[i],j,n);continue}
   const center=[0,1,2].map(axis=>face.reduce((r,k)=>r+points[k][axis],0)/face.length);
   const v=cross(n,u),angle=k=>{const a=sub(points[k],center);return Math.atan2(dot(v,a),dot(u,a))};
   face.sort((a,b)=>angle(a)-angle(b));
   for(let l=2;l<face.length;l++)emit(face[0],face[l-1],face[l],n);
  }
 }
}
function geometry(a,mounted=false){
 if(a.motes)return C.particleMesh(a,fn);
 const {arm,view,rest,root,body,head,ra,la,rl,ll}=skeleton(a),base=C.skinTexture(a.skin,a.slim);
 const tex=a.mob?base:C.skinSurface(a,base),legacy=tex.width===tex.height*2;
 // Roll the sleeve around the shoulder-to-hand axis. Grip positions do not move.
 // Scale the actual cuboids before projection, including both UV layers and armor.
 const sleeve=(bone,hand)=>{
  const width=(hand.armWidth??100)*.01;
  if(!hand.twist&&width===1)return bone;
  const twist=fn(0,hand.twist||0,0);
  const shape=([x,y,z])=>twist([x*width,y,z*width]);
  const f=p=>bone(shape(p));
  if(bone.fold)f.fold={...bone.fold,lower:p=>bone.fold.lower(shape(p)),depth:p=>shape(p)[2],
   turn:t=>{const transform=bone.fold.turn(t);return p=>transform(shape(p))}};
  return f;
 };
 const rightArm=sleeve(ra,a.hands.right),leftArm=sleeve(la,a.hands.left);
 const partKeys=new Map([[body,'body'],[head,'head'],[rightArm,'ra'],[leftArm,'la'],[rl,'rl'],[ll,'ll']]);
 const scaled=new Map();
 function meshScale(f,lower=false){
  const key=partKeys.get(f),transform=lower?distal(f):f;
  if(!key||a.mob||a.viewHand)return transform;
  const name=key+(lower?'Lower':'');
  if(!scaled.has(name)){
   const scale=C.partScale(a,name),y=f.fold?.centre??(key==='head'?4:0);
   scaled.set(name,scale.every(v=>v===1)?transform:
    p=>transform([p[0]*scale[0],y+(p[1]-y)*scale[1],p[2]*scale[2]]));
  }
  return scaled.get(name);
 }
 // Use joint depth, not the screen side or the direction of the boot.
 // A mirrored rider exchanges sides. Boots and bent knees share the tag.
 const far=(r,l)=>r([0,0,0])[2]<l([0,0,0])[2]?r:l;
 const farLeg=mounted&&far(rl,ll),farArm=mounted&&far(rightArm,leftArm);
 const numbered=mounted||a.jointDepth||a.pickJoints;
 const jointCode=f=>f===head?2:f===rightArm?3:f===leftArm?4:f===rl?5:f===ll?6:1;
 const faces=[],contacts=[{bottom:0},{bottom:0}];
 const addFace=(f,A,B,D,src,uv,normal,options)=>{
  const p=f(A),p1=f(B),p2=f(D),p3=options.triangle?p.slice():p1.map((v,i)=>v+p2[i]-p[i]);
  const origin=f([0,0,0]);
  const n=f(normal).map((v,i)=>v-origin[i]);
  if(options.side||options.cloth||a.mobShape||options.bendStrip||options.miter){
   // Compression across the diagonal makes the basis non-orthogonal.
   // Use the actual plane normal for lighting and backface culling.
   const u=p1.map((x,i)=>x-p[i]),v=p2.map((x,i)=>x-p[i]);
   const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const dir=options.bendStrip?(a.mirror?1:-1):cross[0]*n[0]+cross[1]*n[1]+cross[2]*n[2]<0?-1:1;
   for(let i=0;i<3;i++)n[i]=cross[i]*dir;
  }
  const len=Math.hypot(...n);if(!len)return;
  for(let i=0;i<3;i++)n[i]/=len;
  faces.push({p,p1,p2,p3,src,uv,n,...options});
  if(options.twoSided)faces.push({p,p1,p2,p3,src,uv,n:n.map(v=>-v),...options});
 };
 function box(f,m,size,src,u=0,v=0,options={}){
  const [w,h,d]=size,[mx,my,mz]=m,e=options.pad||0;
  const x=mx-w/2-e,X=mx+w/2+e,y=my-h/2-e,Y=my+h/2+e,z=mz-d/2-e,Z=mz+d/2+e;
  const flip=options.mirror;
  // Only leg meshes participate in locating the visible sole. A long prop
  // below the knee must not move the whole character.
  const contact=f===rl?contacts[0]:f===ll?contacts[1]:null;
  // Miter the two halves on their shared angle bisector. The cut is
  // different for each atlas layer (skin, sleeve, trim, armor). At extreme
  // thickness a slight taper keeps the inside from folding through itself.
  const hinge=f.fold;
  const fold=hinge&&y<hinge.centre&&Y>hinge.centre?hinge:null;
  const rigid=meshScale(f,!!hinge&&Y<=hinge.centre);
  let taper=1;
  let band;
  // Keep both halves of a twisted arm rigid, with their own UVs
  // and closed ends. The grip and the forearm share the same pivot.
  const joint=fold?.steps&&(f===rightArm||f===leftArm)&&!options.faces;
  if(fold?.steps&&!joint){
   // A single miter only meets its other half for a pure X bend. Sweep
   // a narrow band of texels at the joint through the full rotation.
   // Each section is shared by both adjacent panels, including at a
   // twisted sleeve or a change of thickness. Wrists and soles stay rigid.
   const {centre,steps}=fold,key=partKeys.get(f),top=C.partScale(a,key),bottom=C.partScale(a,key+'Lower');
   const radius=Math.min(1+fold.twistSpan,(Y-centre)*.8,(centre-y)*.8);
   band=Array.from({length:steps+1},(_,i)=>{
    const t=i/steps,level=centre+radius*(1-2*t);
    if(!i||i===steps)return {level,map:meshScale(f,!!i)};
    const scale=top.map((v,j)=>v+(bottom[j]-v)*t),turn=fold.turn(t);
    return {level,map:p=>turn([p[0]*scale[0],centre+(p[1]-centre)*scale[1],p[2]*scale[2]])};
   });
  }else if(fold&&!joint){
   const depth=Math.max(Math.abs(fold.depth([X,0,z])),Math.abs(fold.depth([X,0,Z])));
   taper=Math.min(1,(h/2-.2)/(Math.abs(fold.slope)*depth||1));
  }
  const ends=joint?[]:null;
  const face=(name,A,B,D,U,V,W,H,axis)=>{
   if(options.faces&&!options.faces.includes(name))return;
   const uv=options.tiles?(options.tiles[name]||options.tiles.side).slice():options.repeat?[0,0,src.width,src.height]:[U,V,W,H];
   // In the Java head atlas the front edge of the underside touches
   // the *last* texture row. The base, outer layer and helmet agree.
   if(f===head&&name==='bottom'&&!options.repeat&&!options.tiles){uv[1]+=uv[3];uv[3]*=-1}
   if(flip){uv[0]+=uv[2];uv[2]*=-1}
   const meta={name,contact,head:f===head,arm:f===rightArm||f===leftArm,...options};
   if(mounted&&(f===farLeg||f===farArm))meta.farLimb=true;
   if(numbered)meta.jointCode=jointCode(f);
   if(!fold||axis[1]){
    addFace(fold&&axis[1]<0?meshScale(f,true):rigid,A,B,D,src,uv,axis,meta);
    return;
   }
   const seam=(p,sign)=>[p[0]*taper,fold.centre+sign*fold.slope*fold.depth(p)*taper,p[2]*taper];
   const [tu,tv,tw,th]=uv,half=th*(Y-fold.centre)/(Y-y);
   if(joint){
    const level=fold.centre,core={...meta,elbow:true};
    const upper=rigid,lower=meshScale(f,true);
    const from=[A[0],level,A[2]],to=[B[0],level,B[2]];
    addFace(upper,A,B,from,src,[tu,tv,tw,half],axis,core);
    addFace(lower,from,to,D,src,[tu,tv+half,tw,th-half],axis,core);
    const row=tv+half;
    ends.push({p:upper(from),q:lower(from),tex:[tu+tw*.5,row-.01,0,0],core});
    if(name==='front'){
     // Close the two ends with adjacent texels of the current layer.
     addFace(upper,[x,level,Z],[X,level,Z],[x,level,z],src,[tu,row-.01,tw,0],[0,-1,0],{...core,name:'bottom'});
     addFace(lower,[x,level,z],[X,level,z],[x,level,Z],src,[tu,row+.01,tw,0],[0,1,0],{...core,name:'top'});
    }
    return;
   }
   if(band){
    const row=level=>tv+(Y-level)*th/(Y-y);
    const start=band[0],end=band.at(-1),tile={...meta,triangle:true};
    const edge=(p,r)=>[p[0],r.level,p[2]];
    addFace(start.map,A,B,edge(A,start),src,[tu,tv,tw,row(start.level)-tv],axis,meta);
    let a=start.map(edge(A,start)),b=start.map(edge(B,start)),v0=row(start.level);
    const identity=p=>p;
    for(let i=1;i<band.length;i++){
     const r=band[i],c=r.map(edge(A,r)),d=r.map(edge(B,r)),v1=row(r.level);
     // Both triangles shade as one strip. Keep their actual normals for
     // occlusion, picking and shadows, even on the inside of a sharp bend.
     const mid=fold.turn((i-.5)/fold.steps),origin=mid([0,0,0]);
     const normal=mid(axis).map((v,j)=>v-origin[j]),len=Math.hypot(...normal);
     tile.bendStrip=normal.map(n=>n/len);
     addFace(identity,a,b,c,src,[tu,v0,tw,v1-v0],axis,tile);
     addFace(identity,d,c,b,src,[tu+tw,v1,-tw,v0-v1],axis,tile);
     a=c;b=d;v0=v1;
    }
    addFace(end.map,edge(A,end),edge(B,end),D,src,[tu,v0,tw,tv+th-v0],axis,meta);
    return;
   }
   const strip=(bone,a,b,c,d,start,span)=>{
    const tile=[tu,start,tw,span];
    if(taper===1&&a[1]===b[1]&&c[1]===d[1]){
     addFace(bone,a,b,c,src,tile,axis,meta);return;
    }
    // A side panel becomes a trapezoid. Both renderers draw the same
    // triangle pair, reversing the UVs at the opposite corner.
    const tri={...meta,triangle:true,miter:true};
    addFace(bone,a,b,c,src,tile,axis,tri);
    addFace(bone,d,c,b,src,[tu+tw,start+span,-tw,-span],axis,tri);
   };
   strip(meshScale(f),A,B,seam(A,-1),seam(B,-1),tv,half);
   strip(meshScale(f,true),seam(A,1),seam(B,1),D,[B[0],D[1],B[2]],tv+half,th-half);
  };
  face('front',[x,Y,Z],[X,Y,Z],[x,y,Z],u+d,v+d,w,h,[0,0,1]);
  face('back',[X,Y,z],[x,Y,z],[X,y,z],u+d+w+d,v+d,w,h,[0,0,-1]);
  face('right',[x,Y,z],[x,Y,Z],[x,y,z],flip?u+d+w:u,v+d,d,h,[-1,0,0]);
  face('left',[X,Y,Z],[X,Y,z],[X,y,Z],flip?u:u+d+w,v+d,d,h,[1,0,0]);
  face('top',[x,Y,z],[X,Y,z],[x,Y,Z],u+d,v,w,d,[0,1,0]);
  face('bottom',[x,y,Z],[X,y,Z],[x,y,z],u+d+w,v,w,d,[0,-1,0]);
  if(ends?.length===4){
   const points=[...ends.map(e=>e.p),...ends.map(e=>e.q)];
   elbowHull(points,(i,j,k,n)=>{
    const {tex,core}=ends[i%4];
    addFace(p=>p,points[i],points[j],points[k],src,tex,n,{...core,triangle:true,bridge:true});
   });
  }
 }
 const unroll=fn(0,0,-a.roll),unpitch=fn(-a.pitch,0,0);
 const unview=p=>unpitch(unroll(p));
 // For non-player models align the centre of the base in world space.
 // Picking the lowest projected corner makes mobs slide as the camera orbits.
 const subjectMesh=(anchors={})=>{
  const all=faces.flatMap(f=>[f.p,f.p1,f.p2,f.p3]);
  if(!all.length)throw Error('无法预览此模型');
  const foot=all.reduce((l,r)=>l[1]<=r[1]?l:r),low=foot[1];
  if(!a.sceneLens&&a.mob&&a.mobFeet){
   // A forefoot can look lower just because it is nearer the camera.
   // Identify support faces in the unpitched pose, then project their
   // corners with the same camera as the body. Feet in mid-stride can lift.
   let floor=Infinity;
   for(const v of all)floor=Math.min(floor,unview(v)[1]);
   const soles=[];
   for(const q of faces){
    if(unview(q.n)[1]>=-.18)continue;
    const quad=[q.p,q.p1,q.p3,q.p2];
    if(quad.some(p=>unview(p)[1]<=floor+1.25))soles.push(quad);
   }
   if(soles.length)return {view,unview,contacts,faces,all,low,soles,axes:{},anchors};
  }
  if(!a.sceneLens)return {view,unview:v=>v,contacts,faces,all,low,soles:[[foot]],axes:{},anchors};
  let y=Infinity;
  for(const v of all)y=Math.min(y,unview(v)[1]);
  // Mobs are modelled around the centre line of the torso. Imported
  // geometry and item atlases may instead have an offset origin.
  // The wing tips, neck and tail may dip under the feet. In flight
  // the dragon's torso must not jump upwards with every wing stroke.
  const rest=suspendedRest(a);
  let sole=C.mobPoseOrigin(a,y,root,view);
  if(!a.mob){
   const points=all.map(unview),centre=k=>{
    let min=Infinity,max=-Infinity;
    for(const v of points){min=Math.min(min,v[k]);max=Math.max(max,v[k])}
    return (min+max)*.5;
   };
   // A Blockbench asset is already centred in its local space. Taking
   // the centre of a rotated bounding box again would slide asymmetric
   // shapes (e.g. a keyboard in front of a monitor) as the camera orbits.
   sole=a.setPiece?root([0,0,0]):a.inFlight?view([0,0,0]):view(a.modelOnly&&a.hands?.right?.cuboids?.bb?[0,y,0]:[centre(0),y,centre(2)]);
  }
  // Size the receiver from the low part of the posed mesh. Large horns,
  // raised wings and outstretched arms should not inflate a foot shadow.
  let groundRadius;
  if(a.mob){
   let r=0;
   for(const v of all){
    const [x,h,z]=unview(v),dy=h-y;
    if(dy<6)r=Math.max(r,Math.hypot(x,z)*(1-dy*.105));
   }
   groundRadius=a.mob==='mob-ender-dragon'?14:rest?rest.radius:Math.max(2.6,Math.min(24,r*1.08+1.35));
  }
  return {view,unview,contacts,faces,all,low,soles:[[sole]],axes:{},anchors,groundRadius};
 };
 if(a.sheet){
  const src=C.floatPlanes.panelTile(a.sheet),aspect=src.aspect??src.width/src.height;
  const x=16*Math.min(1,aspect),y=16*Math.min(1,1/aspect);
  // The centre of a suspended screen is the world anchor. A bottom corner
  // would slide with tilt or when the projected low point changes.
  addFace(root,[-x,y,0],[x,y,0],[-x,-y,0],src,[0,0,src.width,src.height],[0,0,1],
   {atlas:src.width,luminous:80,panel:true,twoSided:true});
  const center=root([0,0,0]);
  return {...subjectMesh({center,head:root([0,y,0]),feet:root([0,-y,0])}),soles:[[center]]};
 }
 if(a.setPiece){
  C.emitSetProp({shape:a.setPiece,root,box,fn});
  return subjectMesh();
 }
 if(a.stageBlock){
  const tiles=C.handBlock(a.stageBlock),main=C.tex(a.stageBlock);
  const h=['lower','upper'].includes(a.stageBlockCut)?8:16;
  for(const [i,names] of [['front','back','left','right'],['top'],['bottom']].entries()){
   const uv=i?[0,0,16,16]:[0,a.stageBlockCut==='lower'?8:0,16,h];
   box(root,[0,h/2,0],[16,h,16],tiles?.[i]||main,0,0,{tiles:{side:uv},atlas:16,faces:names});
  }
  return subjectMesh();
 }
 if(a.modelOnly||a.crystalOnly){
  if(a.modelPivot){
   // Measure the unposed model once in object space. The same base point
   // must stay on the stand when a claw or a wing becomes the lowest point.
   C.heldModel({a,side:'right',arm:v=>v,sign:-1,box,addFace,fn,add});
   if(!faces.length)throw Error('无法预览此模型');
   const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
   for(const f of faces)for(const v of [f.p,f.p1,f.p2,f.p3])for(let i=0;i<3;i++){
    lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);
   }
   const {cuboids,scale}=a.hands.right;
   const pivot=cuboids.rig?[0,cuboids.rig.base*clamp(scale/100,.2,2.6),0]:
    cuboids.bb?[0,lo[1],0]:[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];
   const point=v=>root([v[0]-pivot[0],v[1]-pivot[1],v[2]-pivot[2]]);
   const all=[],feet=[0,0,0];
   let low=Infinity;
   for(const f of faces){
    f.n=root(f.n);
    for(const k of ['p','p1','p2','p3']){
     const v=f[k]=point(f[k]);all.push(v);low=Math.min(low,v[1]);
    }
   }
   return {view,unview,contacts,faces,all,low,soles:[[feet]],motionOrigin:feet,axes:{},
    anchors:{feet,center:point(lo.map((v,i)=>(v+hi[i])/2))}};
  }
  if(a.crystalOnly)C.emitCrystal({at:root,box,fn,phase:a.crystalPhase});
  else if(a.headItem)C.emitHeadItem({a,model:C.headModel(a.headItem),head:root,box,addFace,fn,add,preview:true});
  else C.heldModel({a,side:'right',arm:root,sign:-1,box,addFace,fn,add});
  return subjectMesh();
 }
 if(a.mob&&Object.hasOwn(C.mobs,a.mob)){
  // Transform the passengers' real mesh into the mount's frame so that
  // all bodies share depth, camera, shadow map and the same click target.
  const passengers=(mount=root)=>{
   const count=clamp(a.riders||0,0,4),sc=clamp(a.riderScale??58,35,100)/400;
   const loc=count===1?[[0,0]]:count===2?[[-2.36,1],[2.36,-1]]:
     count===3?[[-3.6,1.7],[0,-2],[3.6,1.7]]:[[-3,3],[3,3],[-3,-3],[3,-3]];
   for(const [i,[x,z]] of loc.entries()){
    if(i>=count)break;
    const rider=Object.assign(C.blankActor('rider','乘员',a.riderSkin),{pose:'calm',yaw:i%2?-8:11,pitch:0,unit:true,
     armor:C.armorSet(a.riderArmor),angles:{head:[8,i%2?4:-5,0],ra:[0,0,-5],la:[0,0,5]}});
    const mesh=geometry(rider);
    const attach=p=>mount([x+p[0]*sc,16.08+(p[1]-mesh.low)*sc,z+p[2]*sc]);
    for(const q of mesh.faces)faces.push({...q,contact:null,p:attach(q.p),p1:attach(q.p1),p2:attach(q.p2),p3:attach(q.p3),n:mount(q.n).map((v,i)=>v-mount([0,0,0])[i])});
   }
  };
  const markers={};
  C.mobGeometry(a,root,part,box,passengers,markers);
  return subjectMesh(markers);
 }
 let hatLayer;
 function skinBox(part,mid,sz,base,outer,flip=false){
  // Invisibility keeps the equipped meshes and their joint anchors. Omitting
  // the skin here also removes it from depth, silhouettes and cast shadows.
  if(a.armorOnly)return;
  // A plain costume belongs to this scene. It does not change the skin
  // resource, the head layers, held items, or any armor fitted on top.
  if(a.uniform&&part!==head){
   box(part,mid,sz,C.swatch(a.uniformColor),0,0,{repeat:true,base:true,pad:part===body?.205:.19});return;
  }
  box(part,mid,sz,tex,...base,{base:true,mirror:flip});
  if(a.outer&&(!legacy||part===head)){
   // A shot can use a separate hat or hair layer without changing the
   // player's face, base skin, arm UV or the account shown in the library.
   if(part===head&&a.headOverlay==='none')return;
   const hat=part===head&&a.headOverlay&&a.headOverlay!=='skin'&&C.skinInfo(a.headOverlay);
   const layer=hat?C.presetSkin(hat.id,hat.slim)||tex:tex;
   if(part===head)hatLayer=layer;
   box(part,mid,sz,layer,...outer,{pad:part===head?.47:.225});
  }
 }
 // The camera hand has a real skin sleeve and a depth-tested item, but no
 // rest of the body. Keep its grip at the origin even when the wrist moves.
 if(a.viewHand){
  const left=a.viewHand==='left',bone=left?leftArm:rightArm,pivot=bone([0,-8.6,.35]);
  const wrist=p=>bone(p).map((n,i)=>n-pivot[i]);
  if(!a.hideSleeve||a[a.viewHand]==='none'){
   skinBox(wrist,[0,-4,0],[arm,12,4],left&&!legacy?[32,48]:[40,16],left?[48,48]:[40,32],left&&legacy);
  }
  const grip=C.heldModel({a,side:a.viewHand,arm:wrist,sign:left?1:-1,box,addFace,fn,add});
  return subjectMesh({grip});
 }
 skinBox(body,[0,6,0],[8,12,4],[16,16],[16,32]);
 skinBox(head,[0,4,0],[8,8,8],[0,0],[32,0]);
 if(a.motionFrame)C.motion.bites(a,head,box);
 const headModel=a.headItem&&C.headModel(a.headItem);
 if(headModel){
  const start=faces.length;
  C.emitHeadItem({a,model:headModel,head,box,addFace,fn,add,hatLayer});
  for(let i=start;i<faces.length;i++)faces[i].headPiece=true;
 }
 if(!headModel&&a.helmetBand&&a.armor.helmet!=='none'){
  const band=C.swatch(a.hatColor),h=a.brimDepth??.52;
  // Four thin sides leave both ends open, like a ribbon over the shell.
  for(const side of [-1,1]){
   box(head,[side*4.81,a.brimHeight,0],[.06,h,9.68],band,0,0,{repeat:true});
   box(head,[0,a.brimHeight,side*4.81],[9.56,h,.06],band,0,0,{repeat:true});
  }
 }
 if(!headModel&&!a.armorOnly&&a.brim>0&&a.armor.helmet==='none'){
  const w=9+2*a.brim;
  const hat=C.swatch(a.hatColor);
  if(a.capHeight>0)box(head,[0,a.brimHeight+a.capHeight*.5,0],[9.07,a.capHeight,9.07],a.capColor?C.swatch(a.capColor):hat,0,0,{repeat:true});
  box(head,[0,a.brimHeight,0],[w,a.brimDepth??.52,w],hat,0,0,{repeat:true});
 }
 // Trim only the section enclosed by a shield gauntlet, so the normal
 // skin and both layers resume at the same wrist when it is unequipped.
 for(const [bone,side,base,outer,flip] of [[rightArm,'right',[40,16],[40,32],false],[leftArm,'left',legacy?[40,16]:[32,48],[48,48],legacy]]){
  const cut=a.duelGear&&a.uniform&&a.armor.chest==='none'&&!a.unit&&a[side]==='item/shield'?4.33:0;
  skinBox(bone,[0,-4+cut/2,0],[arm,12-cut,4],base,outer,flip);
 }
 skinBox(rl,[0,-6,0],[4,12,4],[0,16],[0,32]);
 skinBox(ll,[0,-6,0],[4,12,4],legacy?[0,16]:[16,48],[0,48],legacy);
 duelist(a,box,arm,rightArm,leftArm,body,rl,ll);
 // Armor follows the same transforms as the body parts. A custom atlas uses the Java two-layer layout.
 for(const [slot,key] of Object.entries(a.armor)){
  if(!key||key==='none'||slot==='helmet'&&headModel)continue;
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
   if(!a.capeCurve)box(cape,[0,-8,-.5],[10,16,1],cloth,0,0,{tiles});
   else{
    // Build one continuous cloth in body space. Every row is one atlas texel
    // long, and the two sides share their seam vertices from collar to hem.
    const wave=a.capeCurve/100,angle=-a.capeSwing*.72;
    let top=[0,11.78,mount-.16];
    for(let row=0;row<16;row++){
     const t=(row+.5)/16;
     const bend=a.capeLift+wave*(-51*Math.cos(t*Math.PI)+7*Math.sin(2*Math.PI*t));
     const wind=fn(clamp(bend,5,146),angle,0)([0,-1,0]);
     const flat=fn(a.capeLift,0,a.capeSwing)([0,-1,0]);
     const dir=flat.map((v,i)=>v+(wind[i]-v)*wave);
     const step=dir.map(v=>v/(Math.hypot(...dir)||1));
     const frame=([x,y,z])=>body(add(top,add(step.map(v=>-y*v),[x,-z*.51*wave,z*(1-.82*wave)])));
     const strip=(key,A,B,D,n)=>addFace(frame,A,B,D,cloth,
      [tiles[key][0],1+row,tiles[key][2],1],n,{name:key,cloth:true});
     strip('front',[-5,0,0],[5,0,0],[-5,-1,0],[0,0,1]);
     strip('back',[5,0,-1],[-5,0,-1],[5,-1,-1],[0,0,-1]);
     strip('left',[5,0,0],[5,0,-1],[5,-1,0],[1,0,0]);
     strip('right',[-5,0,-1],[-5,0,0],[-5,-1,-1],[-1,0,0]);
     if(row===0)addFace(frame,[-5,0,-1],[5,0,-1],[-5,0,0],cloth,tiles.top,[0,1,0],{name:'top',cloth:true});
     if(row===15)addFace(frame,[-5,-1,0],[5,-1,0],[-5,-1,-1],cloth,tiles.bottom,[0,-1,0],{name:'bottom',cloth:true});
     top=add(top,step);
    }
   }
  }
 }
 if(a.elytra){
  const wings=C.tex('entity/equipment/wings/elytra');
  if(wings)for(const side of [-1,1]){
   const spread=a.wingSpread*.01;
   const wing=part(body,[side*5,11.8,-2.75],[14+9*spread,0,side*(15+66*spread)]);
   // Vanilla supplies the outer wing on the back UV. The inner side
   // shares its silhouette, as on a double-sided in-game surface.
   const tiles={front:[46,2,-10,20],back:[36,2,10,20]};
   box(wing,[-side*5,-10,-1.08],[10,20,2],wings,22,0,{mirror:side<0,glint:a.glint,tiles,faces:['front','back'],wing:true});
   const at=(u,v,z)=>[-side*u,-v,z],rim={glint:a.glint,wing:true,wingEdge:true};
   for(const {vertical,sign,edge,start,end,uv} of elytraEdges(wings)){
    if(vertical)addFace(wing,at(edge,start,-.08),at(edge,start,-2.08),at(edge,end,-.08),wings,uv,[-side*sign,0,0],rim);
    else addFace(wing,at(start,edge,-.08),at(end,edge,-.08),at(start,edge,-2.08),wings,uv,[0,-sign,0],rim);
   }
  }
 }
 // For a recumbent figure find downward-facing surfaces across the whole
 // rig. Evaluate the normals before camera pitch. Props never prop up the body.
 const surfaces=rest?faces.filter(q=>(q.base||q.slot)&&unview(q.n)[1]<-.18):null;
 // Keep the waist above the stand while a motion is playing or frozen.
 // A swinging boot is a contact candidate, never the root of a stride.
 const pad=a.armor.boots&&a.armor.boots!=='none'?.64:a.outer&&!legacy?.225:0;
 const motionOrigin=!rest&&a.motionFrame&&!a.viewHand?root([0,-12-pad,0]):null;
 const soles=surfaces?.length?surfaces
    .map(q=>[q.p,q.p1,q.p3,q.p2]):[rl,ll].map(bone=>{
  const e=2+pad;
  return [[-e,-e],[e,-e],[e,e],[-e,e]].map(([x,z])=>distal(bone)([x,-12-pad,z]));
 });
 const low=Math.min(...soles.flat().map(v=>v[1]));
 const hands={},axes={};
 for(const [side,arm,sign] of [['right',distal(ra),-1],['left',distal(la),1]]){
  const start=faces.length;
  const grip=hands[side]=C.heldModel({a,side,arm,sign,box,addFace,fn,add});
  if(!a.unit&&faces.length>start){
   // Only the solid edge strips of a pixel model count. Transparent
   // corners of its broad quad must never displace a lighting anchor.
   let radius=0,tip=grip;
   for(let i=start;i<faces.length;i++){
    const q=faces[i];if(q.broad)continue;
    for(const pt of [q.p,q.p1,q.p2,q.p3]){
     const d=(pt[0]-grip[0])**2+(pt[1]-grip[1])**2+(pt[2]-grip[2])**2;
     if(d>radius+1e-5){radius=d;tip=pt}
    }
   }
   hands[side+'Tip']=tip.map((n,i)=>n*.96+grip[i]*.04);
  }
  const pivot=arm([0,0,0]);
  axes[side]=[[1,0,0],[0,1,0],[0,0,1]].map(axis=>{
   const p=arm(axis);return [p[0]-pivot[0],pivot[1]-p[1]];
  });
 }
 const all=faces.flatMap(v=>[v.p,v.p1,v.p2,v.p3]);
 // Even an entirely empty outfit must have finite projection bounds.
 if(!all.length)all.push(...soles.flat(),head([0,8,0]));
 const airUp=a.stagePose?.[5]&&!rest?liftedUp(a):null;
 return {view,unview,recumbent:!!rest,airUp,motionOrigin,fallPivot:a.dying?root([0,-12,0]):null,contacts,faces,all,low,soles,axes,anchors:{center:body([0,5,0]),head:head([0,8.8,0]),face:head([0,4,4.5]),feet:[0,low,0],...hands}};
}
// A studio preview reads the very same geometry as the final renderer.
// Unit and model transforms remain private to this isolated copy.
C.skinMesh=a=>geometry({...a,paintScan:true,paintFile:null,faceParts:null});
// Pinhole projection, in model units. A virtual film plane through the
// pelvis keeps the scale near the reference value as the lens is changed.
function camera(a,data){
 if(a.sceneLens){
  // Locate the feet before perspective projection. A shift in the
  // camera's principal point must not change the planted world position.
  const q=a.sceneLens,{forward,horizontal,vertical,unit}=q;
  const feet=data.soles.flat(),pitch=a.pitch*Math.PI/180;
  const up=data.airUp||[0,Math.cos(pitch),Math.sin(pitch)];
  const height=p=>up[0]*p[0]+up[1]*p[1]+up[2]*p[2];
  let low=Infinity;
  for(const p of feet)low=Math.min(low,height(p));
  const support=feet.filter(p=>height(p)<low+2.25-1e-8);
  // Falling is a rotation around the planted feet. Keep their horizontal
  // pivot fixed even when an arm becomes the new supporting surface.
  const pivot=data.fallPivot||[0,1,2].map(i=>support.reduce((s,v)=>s+v[i],0)/support.length);
  const drop=height(pivot)-low,origin=data.motionOrigin||pivot.map((v,i)=>v-up[i]*drop);
  const near=.04/unit,d=(q.reference??forward)/unit,F=forward/unit+origin[2],sx=origin[0]-horizontal/unit,sy=origin[1]-vertical/unit;
  const project=([x,y,z])=>{
   const k=d/Math.max(near,F-z);
   return [(x-sx)*k+sx,(y-sy)*k+sy,z];
  };
  const visible=q=>q.n[0]*(sx-q.p[0])+q.n[1]*(sy-q.p[1])+q.n[2]*(F-q.p[2])>.00001&&
    Math.min(q.p[2],q.p1[2],q.p2[2],q.p3[2])<F-near;
  const axes={};
  for(const hand of Object.keys(data.axes)){
   const r=d/Math.max(near,F-data.anchors[hand][2]);
   axes[hand]=data.axes[hand].map(([x,y])=>[x*r,y*r]);
  }
  return {project,visible,soles:data.soles.map(points=>points.map(project)),low:origin[1],cx:origin[0],axes,F,scene:{sx,sy,F,unit,origin,d,near}};
 }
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
 const xs=support.map(p=>p[0]),cx=data.fallPivot?project(data.fallPivot)[0]:(Math.min(...xs)+Math.max(...xs))/2;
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
const cache=new Map();let pixelsUsed=0,cacheGeneration=0;
C.rigGeneration=()=>cacheGeneration;
C.resetRigCache=()=>{cacheGeneration++;cache.clear();plans.clear();envelopes.clear();pixelsUsed=0;C.dropCastPreview?.()};
// Keep the visible hand ID in the depth pass. A blocked item cannot glow
// through the chest. Filter on a smaller grid and composite in scene space.
// Picking, feet, occlusion bounds and outline are taken from the solid mesh.
function handBloom(pixels,actor,sprite){
 const {w,h,sc}=sprite,step=Math.max(1,Math.ceil(sc/6)),pad=30;
 const W=Math.ceil(w/step)+2*pad,H=Math.ceil(h/step)+2*pad;
 const out=C.canvas(W,H),g=out.getContext('2d');
 let painted=false;
 const regions=[[1,'right'],[2,'left']];
 if(actor.eyeLit)regions.push([4,'eyes']);
 for(const [id,side] of regions){
  const hand=id===4?{glint:true,ownTint:true,tint:actor.eyeInk,halo:actor.eyeGlow}:actor.hands[side];if(!hand.glint||!hand.halo)continue;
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
   g.globalAlpha=Math.min(1,weight*hand.halo*.01);
   C.drawFiltered(g,'blur('+Math.max(.5,sc/step*radius)+'px)',c,0,0);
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
 if(light.titleParts||light.mountParts||a.jointDepth||a.pickJoints)proj.parts=new Uint8Array(w*h);
 if(light.mountParts||a.jointDepth||a.pickJoints)proj.joints=true;
 if(a.jointDepth)proj.ranks=[-128,...a.jointDepth];
 if(light.orbs?.length){
  // Intersect the screen ray with the plane of the bound hand, in the
  // same model coordinates as the actual illuminated surfaces.
  const sx=lens.scene?.sx??(a.lensShift||0),sy=lens.scene?.sy??5;
  proj.orbs=light.orbs.map(o=>{
   const point=data.anchors[o.anchor]||data.anchors.center;
   let z=(point?.[2]??0)+(o.back?-1:1)*(o.anchor?2.5:6);
   if(lens.F)z=Math.min(z,lens.F-(lens.scene?.near||1));
   const k=lens.F?(lens.F-z)/(lens.scene?.d||lens.F):1;
   const radius=Math.max(.01,o.radius*k);
   return {x:sx+(lens.cx+o.x-sx)*k,y:sy+(lens.low+o.y-sy)*k,z,
    falloff:1/(radius*radius),rgb:o.tint.map(ch=>ch*o.strength*.0049)};
  });
 }
 if(lens.scene){
  const {sx,sy,F,near,d}=lens.scene;
  proj.clip={sx,sy,F,unit:lens.scene.unit,near,f:d*sc,cx:sx*sc-l,cy:-sy*sc-u};
 }
 // A 12-sample cap is visible as stair steps on a close-up. Only spend
 // the extra samples on large stills. Drag previews, crowds and the 3D
 // viewport keep the small maps and their existing frame budget.
 const still=!lens.scene&&!a.motes&&!a.unit&&size>416;
 const close=still&&light.self>0;
 const map=!a.motes&&!a.unit&&!light.vanilla&&size>=55?
  C.shadowMap(data,light.dir,C.clamp(sc*.85,3.8,close?48:12),close?1664:800):null;
 if(map)map.smooth=close;
 // Look through the visor at an angle and the inside of the helmet
 // becomes visible behind the cheek. Keep the atlas cutouts and depth
 // test, so the rim pass cannot light the gap as empty background.
 for(const q of data.faces){
  if(lens.visible(q))C.drawRigFace(q,buf,zBuf,w,h,proj,light,map,a,lens.F,emission);
  else if(q.slot==='helmet')C.drawRigFace({...q,interior:true,glint:a.armorOnly&&q.glint},buf,zBuf,w,h,proj,light,null,a,lens.F,emission);
 }
 if(!a.motes)C.ambientOcclusion(buf,zBuf,w,h,sc,light.occlusion);
 const helmet=data.faces.find(q=>q.slot==='helmet');
 let bounds;
 if(helmet&&(a.rim||a.rimWrap)){
  const points=data.faces.filter(q=>q.slot==='helmet').flatMap(q=>[q.p,q.p1,q.p2,q.p3].map(proj));
  const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
  bounds=[Math.max(0,Math.floor(Math.min(...x))),Math.max(0,Math.floor(Math.min(...y))),
    Math.min(w,Math.ceil(Math.max(...x))),Math.min(h,Math.ceil(Math.max(...y)))];
 }
 if(!a.motes&&!light.vanilla)C.lightRim(buf,zBuf,w,h,sc,a,light,bounds);
 if(still)C.resolveRigEdges(buf,zBuf,w,h);
 return {buf,emission,map,contacts:data.contacts,depth:a.sceneLens?zBuf:null,parts:proj.parts};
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
 const {all,soles,axes,anchors,contacts,fallPivot,airUp,motionOrigin}=data;
 // Face vertices already contain each emitter's position. A worker only
 // needs the small visibility and projection record, never the layer list.
 if(params.a.moteBatch){
  const {moteBatch,...a}=params.a;
  params={...params,a};
 }
 return {params,data:{all,soles,axes,anchors,contacts,faces,fallPivot,airUp,motionOrigin},glint};
}
function receiveActor({data:{params,data,glint}}){
 try{
  C.tex=key=>glint[key];
  const result=raster(C,params,data,camera(params.a,data));
  const transfer=[result.buf.buffer];
  if(result.parts)transfer.push(result.parts.buffer);
  if(result.depth)transfer.push(result.depth.buffer);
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
  outerWidth:ignoreSecondWidth,outerStroke:ignoreSecondColor,
  trail:ignoreTrail,trailAngle:ignoreTrailAngle,trailLength:ignoreTrailLength,mask:ignoreMask,relight:ignorePaint,targetX:ignoreTargetX,targetY:ignoreTargetY,facing:ignoreFacing,...appearance}=a;
 return JSON.stringify([appearance,light]);
}
// Behind-the-subject effects are composited before any actor pixels are
// requested from the render queue. Project the relevant bones only once.
const plans=new Map();
C.planMarks=(a,drop=0)=>{
 const key=signatureOf(a,null)+'|'+(C.pack?.key||'');
 let local=plans.get(key);
 if(!local){
  const data=geometry(a),lens=camera(a,data);
  local=Object.entries(data.anchors).map(([id,p])=>{
   const [x,y]=lens.project(p);
   return [id,id==='feet'?0:x-lens.cx,id==='feet'?0:lens.low-y];
  });
  if(plans.size>=48)plans.delete(plans.keys().next().value);
  plans.set(key,local);
 }
 const angle=(a.rotation||0)*DEG,co=Math.cos(angle),si=Math.sin(angle),sc=a.size/32;
 return Object.fromEntries(local.map(([id,x,y])=>{
  const u=x*sc,v=y*sc+drop;
  return [id,[a.x+u*co-v*si,a.y+u*si+v*co]];
 }));
};
// Measure the authored pose once, before changing from a per-layer lens
// to a shared pinhole. Coordinates include layer spin around the boot
// anchor. Keep actual joints and item tips, not the sprite's padded box.
C.poseFilm=a=>{
 const mesh=geometry(a),lens=camera(a,mesh),roll=fn(0,0,-(a.rotation||0));
 const {joints}=C.poseRig(a),points=[];
 const add=(key,v)=>{
  const [u,w]=lens.project(v),[x,y]=roll([u-lens.cx,w-lens.low,0]);
  points.push({key,p:roll(v),x:a.x+x*a.size/32,y:a.y-y*a.size/32});
 };
 for(const [k,v] of Object.entries(mesh.anchors))if(k!=='feet')add(k,v);
 for(const [k,j] of Object.entries(joints)){
  add(k+'.center',j.center);add(k+'.tip',j.tip);
  if(j.hinge)add(k+'.hinge',j.hinge);
 }
 const eye=lens.F?roll([a.lensShift||0,5,lens.F]):[0,0,1];
 const [hx,hy]=roll([(a.lensShift||0)-lens.cx,5-lens.low,0]);
 const shift=[a.x+hx*a.size/32,a.y-hy*a.size/32];
 return {points,eye,shift,f:lens.F*a.size/32,boots:mesh.soles.flat().map(roll)};
};
// Moving shots use the same articulated skin, equipment, item geometry
// and support footprint as the full-resolution still renderer.
C.navigationModel=actor=>{
 const a={...actor,yaw:0,pitch:0,roll:0,sceneLens:{horizontal:0,vertical:0,forward:16,unit:1/16}};
 const mesh=geometry(a),{origin}=camera(a,mesh).scene;
 return {faces:mesh.faces,origin,anchors:mesh.anchors,groundRadius:mesh.groundRadius};
};
C.actorKey=(a,nominal,light)=>sizeOf(nominal)+'|'+signatureOf(a,light);
// Used on explicit camera framing only. Include all attachments, including
// passengers. A synthetic far lens selects the same foot as the 3D pass.
C.mobShotPoints=pose=>{
 const a={...pose,sceneLens:{forward:1000,horizontal:0,vertical:0,unit:1}};
 const mesh=geometry(a),{origin}=camera(a,mesh).scene;
 return mesh.all.map(v=>v.map((q,i)=>q-origin[i]));
};
// Measure projected geometry, including long tools and wings. No pixel
// buffers are allocated and sampling a clip doesn't fill the sprite cache.
C.poseBounds=actors=>{
 let x=Infinity,y=x,X=-x,Y=-y;
 for(const a of actors){
  const mesh=geometry(a),lens=camera(a,mesh);
  for(const point of mesh.all){
   const [u,v]=lens.project(point);
   x=Math.min(x,u);X=Math.max(X,u);y=Math.min(y,v);Y=Math.max(Y,v);
  }
 }
 return {center:[(x+X)*.5,(y+Y)*.5],width:Math.max(X-x,17),height:Math.max(Y-y,23)};
};
C.actorRender=(a,nominal=420,light=C.defaultLight,interactive=false,lane=null,remember=!lane)=>{
 // Nominal height is fixed at 32 model units so pose edits keep the feet planted.
 const size=sizeOf(nominal),signature=signatureOf(a,light),key=size+'|'+signature;
 if(interactive&&!cache.has(key)){
  for(const [id,image] of cache)if(image.sc*32>=size&&id.endsWith(signature))return image;
 }
 if(cache.has(key)){const entry=cache.get(key);cache.delete(key);cache.set(key,entry);return entry}
 const data=geometry(a,light.mountParts);let sc=size/32;
 const lens=camera(a,data),screen=data.all.map(lens.project);
 if((a.mob||a.headItem||a.viewHand)&&!lens.scene){
  // Long tails or an offset wing must not allocate an oversized bitmap.
  let x=Infinity,y=x,X=-x,Y=-y;
  for(const v of screen){x=Math.min(x,v[0]);X=Math.max(X,v[0]);y=Math.min(y,v[1]);Y=Math.max(Y,v[1])}
  sc=Math.min(sc,5400/Math.max(1,X-x,Y-y),Math.sqrt(13500000/Math.max(1,(X-x)*(Y-y))));
 }
 let xs=screen.map(p=>p[0]),ys=screen.map(p=>-p[1]);
 const envelope=motionEnvelope(a);
 if(envelope){
  xs.push(envelope[0],envelope[2]);ys.push(-envelope[1],-envelope[3]);
 }
 if(lens.scene){
  const vp=a.sceneLens.viewport;
  if(vp){
   const [x0,y0,x1,y1]=vp;
   let left=lens.cx+x0,right=lens.cx+x1,top=y0-lens.low,bottom=y1-lens.low;
   if(!data.all.some(v=>lens.F-v[2]<=lens.scene.near)){
    left=Math.max(left,Math.min(...xs));right=Math.min(right,Math.max(...xs));
    top=Math.max(top,Math.min(...ys));bottom=Math.min(bottom,Math.max(...ys));
   }
   // An offscreen caster can still shade scenery. Retain a small,
   // transparent raster and its light-space map in this case.
   if(right<left||bottom<top){right=left+1;bottom=top+1}
   xs=[left,right];ys=[top,bottom];
   const w=Math.max(1,right-left),h=Math.max(1,bottom-top);
   sc=Math.min(sc,5400/Math.max(w,h),Math.sqrt(11500000/(w*h)));
  }else{
   const extent=screen.reduce((v,p)=>Math.max(v,Math.abs(p[0]-lens.cx),Math.abs(p[1]-lens.low)),1);
   sc=Math.min(sc,Math.min(2048,size*2.8)/extent);
  }
 }
 const l=Math.floor(Math.min(...xs)*sc)-3,u=Math.floor(Math.min(...ys)*sc)-3;
 const w=Math.ceil(Math.max(...xs)*sc)-l+3,h=Math.ceil(Math.max(...ys)*sc)-u+3;
 if(w*h>22000000||w>8100||h>8100)throw Error('角色过大，请先减小角色或道具尺寸');
 const eyes=a.mob==='mob-phantom'&&a.eyeLight>0;
 const lit=!!(eyes||!a.unit&&(a.eyeLit&&a.eyeGlow||Object.values(a.hands).some(d=>d.glint&&d.halo)));
 const params={a,light,size,sc,w,h,l,u,lit},generation=cacheGeneration;
 if(lane)return lane.run(params,data).then(result=>{
  if(result===false)return null;
  // Old engines without workers still use the same shading path.
  return finish(result||raster(C,params,data,lens));
 });
 return finish(raster(C,params,data,lens));
 function finish({buf,emission,map,contacts,depth,parts}){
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
   const edge=data.recumbent||a.mobFeet?0:contacts[i].bottom;
   const expected=Math.min(...group.map(p=>p[1]));
   const delta=edge?-(edge+u)/sc-expected:0;
   return group.map(([x,y,z],j)=>[x-lens.cx,y+delta,z,heights[i][j]-floor]);
  });
  const low=Math.min(...soles.flat().map(p=>p[1]));
  anchors.feet=[lens.cx*sc-l,-(lens.scene?lens.low:low)*sc-u];
  const sprite={img:c,w,h,anchors,fragments,alpha:buf,soles,low,sc,axes:lens.axes,groundX:lens.cx,recumbent:data.recumbent,projection:{l,u,F:lens.F,floor}};
  if(a.mobFeet)sprite.mobFeet=soles[0].length===4;
  if(parts)sprite.parts=parts;
  if(eyes){
   // Derive the glow from the visible eye pixels, never from the bounding
   // rectangle. Turning away or covering an eye removes that light.
   const glow=C.canvas(w,h),g=glow.getContext('2d'),frame=g.createImageData(w,h);
   for(let i=0;i<emission.length;i++)if(emission[i]===3){
    frame.data[i*4+1]=224;frame.data[i*4+2]=137;frame.data[i*4+3]=255;
   }
   g.putImageData(frame,0,0);ctx.save();ctx.globalCompositeOperation='lighter';
   ctx.globalAlpha=Math.min(1,a.eyeLight*.009);
   for(const r of [.62,1.31])C.drawFiltered(ctx,'blur('+Math.max(sc*r,.45)+'px)',glow,0,0);
   ctx.restore();
  }else if(emission)handBloom(emission,a,sprite);
  if(!a.unit){
   let left=w,right=0,top=h,bottom=0;
   for(let y=0;y<h;y++)for(let x=0,k=y*w;x<w;x++,k++)if(buf[4*k+3]>63){
    left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);
   }
   if(left<right)sprite.bounds={left,top,w:right-left,h:bottom-top};
  }
  if(lens.scene){
   sprite.scene=lens.scene;sprite.surface=depth;sprite.sceneShadow=map;
   if(data.groundRadius)sprite.groundRadius=data.groundRadius;
  }else if(!a.unit&&!light.skipProjection){
   sprite.ground=C.projectGround(data,lens,light,sc,map);
   sprite.ground.offsetY+=low-lens.low;
  }
  if(a.unit&&a.castUnit)sprite.unitGround=C.groundMask(C.shadowMap(data,[0,.64,-.7683749085],2.6),data.low);
  // A worker may finish after a pack switch, or two identical actors may
  // finish together. Never restore an obsolete entry or double-count area.
  if(remember&&generation===cacheGeneration&&w*h<5500000&&!cache.has(key)){
   const budget=C.app?.desktop?.acceleration?.plan?.actorPixels||10500000;
   while(cache.size&&(pixelsUsed+w*h>budget||cache.size>160)){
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
 C.drawFiltered(g,soft?'blur('+soft+'px)':'none',stroke,0,0);
 g.globalAlpha=1;g.drawImage(sprite.img,n,n);
 const entry={id,img:result,pad:n};strokeCache.set(sprite,entry);return entry;
};
C.actorThumb=(ctx,a,sz,light=C.defaultLight)=>{
 const result=C.actorRender(a,Math.round(sz*.9),{...light,skipProjection:true}),w=ctx.canvas.width,h=ctx.canvas.height;
 const b=result.bounds||{left:0,top:0,w:result.w,h:result.h};
 const sc=Math.min(w*.93/b.w,h*.94/b.h);
 ctx.clearRect(0,0,w,h);ctx.drawImage(result.img,b.left,b.top,b.w,b.h,(w-b.w*sc)/2,(h-b.h*sc)/2,b.w*sc,b.h*sc);
};
})();
