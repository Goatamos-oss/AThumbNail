/* Build a static, instanced cast once. Camera changes then send just the
   camera and light. No skin, voxel data or actor pixels travel per frame. */
(()=>{
'use strict';
const C=window.CoverStudio,rad=Math.PI/180;
const neutral={...C.defaultLight,albedoOnly:true,specular:0,bounce:0};
const stride=1024,limit=2048;
const source=a=>C.actorKey({...a,sceneLens:null,pitch:0,roll:0,yaw:0},32,null);
// Sample each opaque face with the very same texture, UV orientation,
// trim, shield paint, limb and glint rules as the still renderer.
const layoutChanged=Symbol('new rig');
// During a drag or a lighting edit only the transforms and instance lighting
// change. Keep the atlas immutable so the previous frame can still be picked.
function atlasBuilder(previous,reuse){
 const sheets=[],vertices=[],models=new Map(),instances=[];
 let x=0,y=0,line=0;
 const sprites=new Map();
 // Lighting and hurt tint are applied in the preview shader. A moving
 // skin can reuse the previous frame's unlit samples at the same UVs.
 // Metallic surfaces, props and gradients can depend on world height
 // or face orientation, so they still take the exact sampling path.
 const surfaces=a=>a.lowerShade?null:JSON.stringify([a.exposure,a.saturation,a.contrast,a.faceExposure,
  a.headItem?0:a.armor?.helmet==='none'?0:a.visor||0]);
 const push=(f,a,slots,i,prev)=>{
  if(f.mote&&!f.bb){
   // The same animated tile may be used by 128 billboards. Store it once.
   const {width:w,height:h,p:pixels}=f.src;
   if(!sprites.has(f.src)){
    if(x+w>stride){y+=line;line=x=0}
    if(y+h>limit)throw Error('Preview particle budget');
    const texel={x,y,w,h,pixels,source:f.src};
    sheets.push(texel);sprites.set(f.src,texel);
    line=Math.max(line,h);x+=w;
   }
   const tile=sprites.get(f.src);
   // Particle vertices store offsets in the normal slot. Only the centre
   // rotates with the emitter. The quad must still face the moving camera.
   const corner=(p,u,v)=>vertices.push(...p,p[0]-f.mote[0],p[1]-f.mote[1],0,tile.x+w*u,tile.y+h*v,5);
   corner(f.p,0,0);corner(f.p1,1,0);corner(f.p2,0,1);
   corner(f.p2,0,1);corner(f.p1,1,0);corner(f.p3,1,1);
   return tile;
  }
  const m=f.repeat?1:f.src.width/(f.atlas||64);
  const side=n=>C.clamp(Math.ceil(Math.abs(n)*m),1,96);
  if(f.bb){
   // Allocate the model's atlas once. Preserve its actual texel coordinates
   // on every vertex, including freeform UVs and rotated monitor screens.
   const {width:w,height:h,p:pixels}=f.src;
   if(!sprites.has(f.src)){
    if(x+w>stride){y+=line;line=x=0}
    if(y+h>limit||w>stride)throw Error('Preview model budget');
    const tile={x,y,w,h,pixels,source:f.src};
    sheets.push(tile);sprites.set(f.src,tile);
    x+=w;line=Math.max(line,h);
   }
   const tile=sprites.get(f.src),type=(f.luminous?3:0)+C.hurtMix(a,f)*.25;
   const corner=(p,u,v)=>vertices.push(...p,...f.n,tile.x+u,tile.y+v,type);
   const [u,v,s,t,r,b]=f.triUV||f.uv;
   corner(f.p,u,v);
   if(f.triUV){corner(f.p1,u+s,v+t);corner(f.p2,u+r,v+b)}
   else{
    corner(f.p1,u+s,v);corner(f.p2,u,v+t);
    corner(f.p2,u,v+t);corner(f.p1,u+s,v);corner(f.p3,u+s,v+t);
   }
   return tile;
  }
  if(f.panel){
   // Both faces share one rectangular atlas allocation. Retain the aspect
   // and enough texels to read a nine-column inventory while orbiting.
   const {width:W,height:H,p}=f.src,k=Math.min(1,320/Math.max(W,H));
   const w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
   if(!sprites.has(f.src)){
    if(x+w>stride){y+=line;line=x=0}
    if(y+h>limit)throw Error('Preview panel budget');
    const pixels=new Uint8ClampedArray(w*h*4),words=new Uint32Array(pixels.buffer),source=new Uint32Array(p.buffer,p.byteOffset,W*H);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)words[j*w+i]=source[Math.floor((j+.5)*H/h)*W+Math.floor((i+.5)*W/w)];
    const tile={x,y,w,h,pixels,source:f.src};
    sheets.push(tile);sprites.set(f.src,tile);x+=w;line=Math.max(line,h);
   }
   const tile=sprites.get(f.src);
   const corner=(pos,u,v)=>vertices.push(...pos,...f.n,tile.x+.5+(w-1)*u,tile.y+.5+(h-1)*v,3);
   corner(f.p,0,0);corner(f.p1,1,0);corner(f.p2,0,1);
   corner(f.p2,0,1);corner(f.p1,1,0);corner(f.p3,1,1);
   return tile;
  }
  const w=side(f.uv[2]),h=f.side?1:side(f.uv[3]);
  let pixels;
  const plain=slots&&!f.metal&&!f.hand&&!f.glint&&!f.luminous&&!f.triUV&&!f.side&&!f.shield&&!f.slot;
  const saved=plain&&prev?.[i];
  if(saved&&saved.src===f.src&&saved.base===f.base&&saved.head===f.head&&saved.name===f.name&&
    saved.m===m&&saved.uv.every((u,j)=>u===f.uv[j])){
   slots[i]=saved;
   pixels=saved.pixels;
  }else{
   pixels=new Uint8ClampedArray(w*h*4);
   const z=new Float32Array(w*h);z.fill(-Infinity);
   const project=p=>[p===f.p1||p===f.p3?w:0,p===f.p2||p===f.p3?h:0,0];
   // Sample a full rectangle even for the two triangles of a bent joint.
   C.drawRigFace(f.triangle?{...f,triangle:false}:f,pixels,z,w,h,project,neutral,null,a,0,null);
   let has=false;
   for(let j=3;j<pixels.length;j+=4)if(pixels[j]){has=true;break}
   if(!has)pixels=null;
   if(plain)slots[i]={src:f.src,base:f.base,head:f.head,name:f.name,m,uv:f.uv,pixels};
  }
  if(!pixels)return;
  if(x+w>stride){y+=line;line=x=0}
  if(y+h>limit||vertices.length>2600000)throw Error('Preview mesh budget');
  const tile={x,y,w,h,pixels};sheets.push(tile);
  // Pack a constant per-face reaction beside the material code. The
  // instance stride and depth geometry remain unchanged.
  const flash=a.mob==='cave-mob'&&a.mobState==='flash';
  const hurt=a.mob&&(flash||a.mobState==='hurt')?C.clamp((a.mobTint??58)/100):C.hurtMix(a,f);
  const type=(a.stageBlock?2:f.luminous?3:f.slot==='helmet'?4:f.metal?1:0)+hurt*.25+(flash?8:0);
  const corner=(p,u,v)=>{
   vertices.push(p[0],p[1],p[2],...(f.bendStrip||f.n),x+u*w,y+v*h,type);
  };
  corner(f.p,0,0);corner(f.p1,1,0);corner(f.p2,0,1);
  if(!f.triangle){corner(f.p2,0,1);corner(f.p1,1,0);corner(f.p3,1,1)}
  line=Math.max(line,h);x+=w;
  return tile;
 };
 // Retain geometry only for subjects in the last frame. When one pose
 // changes or a burst is added, move the other subjects' baked UVs into
 // this atlas instead of resampling every skin, item and billboard.
 function repack(old){
  const start=vertices.length/9,src=reuse.data.vertices,base=old.start*9,tiles=[];
  for(const {offset,end,tile} of old.tiles){
   const {w,h,pixels,source}=tile;
   let next=source&&sprites.get(source);
   if(!next){
    if(x+w>stride){y+=line;line=x=0}
    if(y+h>limit||w>stride||vertices.length>2600000)throw Error('Preview mesh budget');
    next={x,y,w,h,pixels,source};
    sheets.push(next);if(source)sprites.set(source,next);
    x+=w;line=Math.max(line,h);
   }
   const dx=next.x-tile.x,dy=next.y-tile.y;
   for(let i=base+offset;i<base+end;i+=9)
    vertices.push(src[i],src[i+1],src[i+2],src[i+3],src[i+4],src[i+5],src[i+6]+dx,src[i+7]+dy,src[i+8]);
   tiles.push({offset,end,tile:next});
  }
  return {...old,start,tiles,rows:[]};
 }
 function model(a,last){
  const key=source(a);
  if(models.has(key))return models.get(key);
  if(previous){
   const old=previous.models.get(key);
   if(!old)throw layoutChanged;
   const mesh={...old,rows:[]};models.set(key,mesh);return mesh;
  }
  const prior=reuse?.models.get(key);
  if(prior){
   const mesh=repack(prior);models.set(key,mesh);return mesh;
  }
  const {origin,faces,groundRadius}=C.navigationModel(a),tiles=[];
  const start=vertices.length/9,lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
  const colour=surfaces(a),slots=colour?[]:null,prev=colour===last?.colour?last.slots:null;
  for(let i=0;i<faces.length;i++){
   const f=faces[i],before=vertices.length;
   const tile=push(f,a,slots,i,prev);
   if(vertices.length===before)continue;
   tiles.push({offset:before-start*9,end:vertices.length-start*9,tile});
   for(let k=before;k<vertices.length;k+=9)for(let j=0;j<3;j++){
    const p=vertices[k+j]-=origin[j];
    if(f.mote&&!f.bb){
     const centre=f.mote[j],r=Math.hypot(vertices[k+3],vertices[k+4]);
     lo[j]=Math.min(lo[j],centre-r);hi[j]=Math.max(hi[j],centre+r);
    }else{lo[j]=Math.min(lo[j],p);hi[j]=Math.max(hi[j],p)}
   }
  }
  const radius=Math.hypot(...hi.map((v,i)=>Math.max(Math.abs(lo[i]),Math.abs(v))));
  const receive=a.mob?[(a.mobLight??100)*.01,(a.mobGlow||0)*.01,Number(a.mob==='mob-ender-dragon')]:null;
  const mesh={start,count:vertices.length/9-start,lo,hi,rows:[],radius,groundRadius,receive,motes:!!a.motes,tiles,colour,slots};
  models.set(key,mesh);
  return mesh;
 }
 function finish(){
  // Share the immutable buffer with pending pick tests and the worker
  // only when the entire placement and pixel identity are unchanged.
  const h=previous?.data.h||Math.max(y+line,1);
  const same=h===reuse?.data.h&&sheets.length===reuse.sheets.length&&sheets.every((s,i)=>{
   const old=reuse.sheets[i];
   return s.pixels===old.pixels&&s.x===old.x&&s.y===old.y&&s.w===old.w&&s.h===old.h;
  });
  const pixels=previous?.data.pixels||(same?reuse.data.pixels:new Uint8Array(stride*h*4));
  if(!same)for(const s of sheets)for(let j=0;j<s.h;j++)
   pixels.set(s.pixels.subarray(j*s.w*4,(j+1)*s.w*4),((s.y+j)*stride+s.x)*4);
  const groups=[],fields=[];
  for(const {start,count,rows,receive,motes} of models.values()){
   if(count&&rows.length){
    const team=rows.findIndex(r=>r[15]===0);
    groups.push({start,count,receive,motes,offset:instances.length,n:rows.length,solid:rows[0][15]<0,primary:team===-1?rows.length:team});
    for(const row of rows){instances.push(...row);fields.push(row.grid)}
   }
  }
  groups.sort((a,b)=>+a.motes-+b.motes);
  return {pixels,w:stride,h,vertices:previous?.data.vertices||new Float32Array(vertices),groups,fields:C.lightGridAtlas(fields),instances:new Float32Array(instances)};
 }
 return {model,finish,models,sheets:previous?.sheets||sheets};
}

function build(previous,cast,view,reuse){
 const atlas=atlasBuilder(previous,reuse),subjects=[],members=[];
 // A team point also stores path heading and lighting after XYZ. Keep
 // those fields out of the 16-float instance stride.
 const world=at=>[at[0]-view.origin[0],at[1]-view.origin[1],at[2]-view.origin[2]];
 const group=(mesh,pos,height,heading,tilt,roll,rotation,follow,alpha,shadow,sky,block,sun,raise=0,foot=0)=>{
  mesh.rows.push([...pos,height/32,heading*rad,tilt*rad,roll*rad,rotation*rad,
   follow===false?-1:follow*rad,alpha,shadow,sky/15,block/15,sun,raise,foot]);
 };
 for(const input of cast){
  const p=view.stage.find(p=>p.id===C.subjectId(input));
  if(!p||p.dim!==view.dimension||!input.visible)continue;
  const a=C.navigationSubject(input,p);if(!a)continue;
  // Keep the imported mesh and its texture atlas resident while scrubbing.
  // Shared instance fields carry the two local rotations. A foot radius of
  // -2 distinguishes them from screen-space sprite rotations (-1).
  const local=a.modelPivot,tilt=local?a.stagePose[0]:a.stagePose?0:p.tilt||0,roll=local?a.stagePose[1]:a.roll||0;
  const mesh=atlas.model(local?{...a,stagePose:null}:a,reuse?.subjects[subjects.length]?.mesh);
  if(!mesh.count)continue;
  const pos=world(p.at);
  pos[1]+=(p.raise||0)+(p.cut==='upper'?p.height*.25:0);
  const [sky,block]=p.brightness||[15,0];
  group(mesh,pos,p.height,p.heading,tilt,roll,a.rotation||0,false,
   (a.stageAlpha??100)/100,(a.shadow??100)/100,sky,block,p.daylight??1,p.raise||0,local?-2:a.stageBlock||a.modelOnly||a.motes||a.sheet?-1:mesh.groundRadius||7.8);
  if(view.match!==false&&view.render?.environment!==false)mesh.rows.at(-1).grid=p.grid;
  subjects.push({mesh,pos,p,kind:a.stageLabel?'label':'actor',rotation:a.rotation||0,scale:p.height/32,
   heading:p.heading,tilt,roll,local,follow:false,radius:mesh.radius*p.height/32,hit:{uid:p.id}});
 }
 for(const t of view.teams||[]){
  if(!t.visible||t.dim!==view.dimension||!t.points.length||!C.sceneVisible(view,t.id))continue;
  const follow=t.follow==='camera',target=follow?null:C.teamTarget(t,view);
  const options=C.teamRecipe(t,view);
  // A formation reuses the otherwise unused lift slot for its far
  // cutoff, so moving the camera never rebuilds all 1,600 instances.
  const variants=new Map(),cutoff=C.teamCutoff(view,t);
  for(const [index,p] of t.points.entries()){
   const style=C.memberLook(t,p,target),key=style.skin+'|'+style.mirror;
   if(!variants.has(key)){
    const a=C.guardActor({...options,mirror:style.mirror},style.skin,0,0);
    variants.set(key,atlas.model(a));
   }
   const mesh=variants.get(key),pos=world(p);
   // Team members share a fixed contact opacity. Use that instance slot
   // for terrain heat and the direct-light slot for local occlusion.
   const [ambient,heat]=C.memberIrradiance(view,t,index);
   group(mesh,pos,t.height,style.heading,0,0,0,follow?t.heading:false,1,heat,p[4]??15,p[5]??0,ambient,cutoff);
   members.push({mesh,pos,cutoff,scale:t.height/32,heading:style.heading,follow:follow?t.heading:false,
    tilt:0,roll:0,radius:mesh.radius*t.height/32,hit:{id:t.id,index}});
  }
 }
 // Enclose only individually placed props and actors. Formations use
 // contact shadows so 1,600 far-away instances don't dilute nearby detail.
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
 for(const {mesh,pos,p} of subjects){
  if(mesh.motes)continue;
  const extent=p.height/32*mesh.radius;
  for(let i=0;i<3;i++){
   lo[i]=Math.min(lo[i],pos[i]-extent);
   hi[i]=Math.max(hi[i],pos[i]+extent);
  }
 }
 const shadows=lo[0]<Infinity?[...lo.map((v,i)=>(v+hi[i])*.5),Math.hypot(...lo.map((v,i)=>hi[i]-v))*.5]:null;
 return {data:atlas.finish(),models:atlas.models,sheets:atlas.sheets,subjects,members,shadows};
}
// The worker returns a transferable bitmap without a full-size ID/depth
// readback. On a click, test only triangles on this ray. This also lets the
// user select a team or the visible part of a floating prop before settling.
function cameraBasis(cam){
 const a=cam.yaw*rad,p=cam.pitch*rad,r=(cam.bank||0)*rad;
 const s=Math.sin(a),c=Math.cos(a),sp=Math.sin(p),cp=Math.cos(p),co=Math.cos(r),si=Math.sin(r),sign=cam.java?-1:1;
 const [ox,oy,oz]=cam.pos,[cx,cy]=cam.shift,f=cam.f;
 function root(o){
  const x=o.pos[0]-ox,y=o.pos[1]-oy,z=o.pos[2]-oz,d=s*x+c*z;
  const X=sign*(c*x-s*z),Y=sp*d+cp*y,Z=cp*d-sp*y;
  if(Z+o.radius<=.04)return;
  return [X,Y,Z];
 }
 function axes(o){
  const x=o.pos[0]-ox,z=o.pos[2]-oz;
  const heading=o.follow!==false&&x*x+z*z>1e-6?o.heading-o.follow+Math.atan2(-x,-z)/rad:o.heading;
  const yaw=sign*(180+cam.yaw-heading)*rad,tilt=p+o.tilt*rad,roll=o.roll*rad;
  const u=Math.cos(yaw),v=Math.sin(yaw),j=Math.cos(tilt),k=Math.sin(tilt),l=Math.cos(roll),m=Math.sin(roll);
  if(o.local){
   // The hit test and selection rectangle use exactly the shader's axes.
   const a=Math.cos(o.tilt*rad),b=Math.sin(o.tilt*rad);
   const turn=(x,y,z)=>{
    const h=x*u+z*v,d=z*u-x*v;
    return [h,cp*y-sp*d,sp*y+cp*d];
   };
   return [turn(l,m,0),turn(-m*a,l*a,b),turn(m*b,-l*b,a)];
  }
  // Columns of the worker's turn() matrix (right, up, towards the camera).
  return [[l*u-m*k*v,m*u+l*k*v,-j*v],[-m*j,l*j,k],[l*v+m*k*u,m*v-l*k*u,j*u]];
 }
 return {root,axes,co,si,cx,cy,f};
}
function boxes(subjects,camera){
 const {root,axes,cx,cy,f,co,si}=camera,out=[];
 for(const o of subjects){
  const base=root(o);if(!base)continue;
  const [hx,vy,depth]=base,b=axes(o),{lo,hi}=o.mesh,u=o.scale;
  const r=depth>.1?-o.rotation*rad:0,c=Math.cos(r),s=Math.sin(r);
  const tx=r?hx/depth:0,ty=r?vy/depth:0;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(let i=0;i<8;i++){
   const x=(i&1?lo:hi)[0]*u,y=(i&2?lo:hi)[1]*u,z=(i&4?lo:hi)[2]*u;
   const component=j=>b[0][j]*x+b[1][j]*y+b[2][j]*z;
   const h=Math.max(.04,depth-component(2));
   const a=(hx+component(0))/h-tx,t=(vy+component(1))/h-ty;
   const X=tx+c*a-s*t,Y=ty+s*a+c*t;
   const sx=cx+(X*co+Y*si)*f,sy=cy-(Y*co-X*si)*f;
   left=Math.min(left,sx);right=Math.max(right,sx);top=Math.min(top,sy);bottom=Math.max(bottom,sy);
  }
  if(left>1280||right<0||top>720||bottom<0)continue;
  if(depth<=o.radius){left=Math.max(0,left);right=Math.min(1280,right);top=Math.max(0,top);bottom=Math.min(720,bottom)}
  out.push({uid:o.p.id,kind:o.kind,x:(left+right)*.5,y:(top+bottom)*.5,w:right-left,h:bottom-top,angle:0,z:depth});
 }
 return out.sort((a,b)=>b.z-a.z);
}
function pickMesh(data,mesh,eye,ray,limit,axes){
 if(mesh.motes){
  // Rebuild camera-facing corners in model space, using the exact GPU
  // centre and offsets. The resulting local pick ray is unchanged.
  const src=data.vertices,arr=new Float32Array(mesh.count*9);
  for(let k=0;k<arr.length;k+=9){
   const i=k+mesh.start*9,u=src[i+3],v=src[i+4];
   if(src[i+8]!==5){arr.set(src.subarray(i,i+9),k);continue}
   for(let j=0;j<3;j++){
    arr[k+j]=src[i+j]-src[i+3+j]+axes[j][0]*u+axes[j][1]*v;
    arr[k+j+3]=axes[j][2];
   }
   arr[k+6]=src[i+6];arr[k+7]=src[i+7];arr[k+8]=5;
  }
  return pickMesh({vertices:arr,w:data.w,pixels:data.pixels},{start:0,count:mesh.count},eye,ray,limit);
 }
 const v=data.vertices;
 // Imported meshes can mix single triangles and pairs forming quads.
 // Follow the original face spans, also after an atlas repack.
 let best=limit;
 for(let k=mesh.start*9,end=k+mesh.count*9,n=0,step=54;k<end;k+=step,n++){
  const face=mesh.tiles?.[n];
  step=face?face.end-face.offset:54;
  if(step<27)break;
  const dx=eye[0]-v[k],dy=eye[1]-v[k+1],dz=eye[2]-v[k+2];
  const dot=(x,y,z)=>v[k+3]*x+v[k+4]*y+v[k+5]*z;
  const f=dot(...ray);
  if(Math.abs(f)<1e-9||f>=0&&Math.floor(v[k+8])!==4)continue;
  const t=-dot(dx,dy,dz)/f;
  if(t<.04||t>=best)continue;
  const x=dx+t*ray[0],y=dy+t*ray[1],z=dz+t*ray[2];
  const a=v[k+9]-v[k],b=v[k+10]-v[k+1],c=v[k+11]-v[k+2];
  const i=v[k+18]-v[k],j=v[k+19]-v[k+1],l=v[k+20]-v[k+2];
  const A=a*a+b*b+c*c,B=i*i+j*j+l*l,D=a*i+b*j+c*l,det=A*B-D*D;
  if(det<1e-9)continue;
  const U=a*x+b*y+c*z,V=i*x+j*y+l*z;
  const u=(B*U-D*V)/det,q=(A*V-D*U)/det;
  if(u<0||u>=1||q<0||q>=1||step===27&&u+q>1)continue;
  const col=Math.floor(v[k+6]+u*(v[k+15]-v[k+6])+q*(v[k+24]-v[k+6]));
  const row=Math.floor(v[k+7]+u*(v[k+16]-v[k+7])+q*(v[k+25]-v[k+7]));
  if(data.pixels[(row*data.w+col)*4+3]>11)best=t;
 }
 return best;
}
function bindPicker({subjects,members,data},camera,pic,useDepth){
 const {root,axes,co,si,f,cx,cy}=camera;
 let prevX,prevY,hit;
 function sample(x,y){
  if(x===prevX&&y===prevY)return hit;
  prevX=x;prevY=y;hit=null;
  if(x<0||y<0||x>=1280||y>=720)return null;
  const terrain=C.pixelDepth(pic,Math.floor(x*pic.width/1280),Math.floor(y*pic.height/720));
  let best=useDepth&&terrain>0?terrain+Math.max(.012,.001*terrain):Infinity;
  const ax=(x-cx)/f,ay=(cy-y)/f;
  for(const list of [subjects,members])for(const o of list){
   const at=root(o);if(!at)continue;
   const [X,Y,Z]=at,r=o.radius;
   if(Z-r>best||o.cutoff&&Z>o.cutoff)continue;
   let u=co*ax-si*ay,v=si*ax+co*ay;
   if(o.rotation&&Z>.1){
    const a=o.rotation*rad,c=Math.cos(a),s=Math.sin(a),dx=u-X/Z,dy=v-Y/Z;
    u=X/Z+dx*c-dy*s;v=Y/Z+dx*s+dy*c;
   }
   if(Math.abs(X-u*Z)>r*(1+Math.abs(u))||Math.abs(Y-v*Z)>r*(1+Math.abs(v)))continue;
   const axes3=axes(o),local=(a,b,c)=>axes3.map(row=>(row[0]*a+row[1]*b+row[2]*c)/o.scale);
   const t=pickMesh(data,o.mesh,local(-X,-Y,Z),local(u,v,-1),best,axes3);
   if(t<best){best=t;hit=o.hit}
  }
  return hit;
 }
 for(const box of pic.boxes)box.hitTest=(x,y)=>sample(x,y)?.uid===box.uid;
 if(members.length)pic.teamHits={at(x,y){const found=sample(x,y);return found?.id?found:null}};
}
C.navigationCast=d=>{
 let key='',cache,world,table,revision,serial=0;
 function plan(cam,light,personLight){
  const v=C.sceneDraft(d,cam,light),look=d.draft.look;
  const l=C.lookLight({background:{view:v},look,light:{...C.lightDefaults,...d.draft.light,...C.finishGrade(d),...personLight}});
  const focus=C.focusPlan(v,look),lut=C.previewTable(look);
  const cast=[];
  for(const input of C.stageSubjects(d.draft)){
   if(!input.visible)continue;
   const i=v.stage.findIndex(p=>p.id===C.subjectId(input));
   if(i<0)continue;
   let a=C.sampleActor(d,input);
   if(C.isParticle(a))({a,p:v.stage[i]}=C.stageEmitter(a,v,v.stage[i],d.draft));
   if(C.stageIncluded(v,a,v.stage[i]))cast.push(a.gazeTarget?C.lookMob(a,v,v.stage[i]):a);
  }
  if(l.source==='point'||cast.some(a=>a.mask?.points?.length&&a.mask.enabled!==false||a.disperse>0))return;
  const spots=C.motionSpots(d.draft,v,cast);
  if(spots?.length>8)return;
  if(look?.kind==='cube'&&look.amount&&!lut)return;
  const generation=C.pack?.key+'|'+C.rigGeneration();
  const signature=JSON.stringify([generation,v.dimension,v.origin,v.stage,cast,v.teams,v.teamLight,v.match,v.render?.environment,
    v.teams?.map(t=>[C.sceneVisible(v,t.id),C.teamCutoff(v,t)])]);
  if(signature!==key||world!==d.data.world||lut!==table){
   const previous=revision===generation?cache:null;
   key=signature;world=d.data.world;table=lut;serial++;revision=generation;
   try{
    try{cache=build(previous,cast,v)}
    catch(error){
     if(error!==layoutChanged)throw error;
     cache=build(null,cast,v,previous);
    }
    cache.data.table=lut;
   }catch{cache=null}
  }
  if(!cache)return;
  const lamp=C.lightFor(l),scene=cache,camera=cameraBasis(cam);
  if(lamp.kick)lamp.kick.dir=C.kickDirection(l,cam);
  if(lamp.kickB)lamp.kickB.dir=C.kickDirection(lamp.kickB,cam);
  return {serial,data:scene.data,boxes:boxes(scene.subjects,camera),pick:pic=>bindPicker(scene,camera,pic,v.render?.depth!==false),
   appearance:{lamp,focus,spots,embers:C.eyeLights(v),profile:l.lookGrade,table:lut?look.amount/100:0,match:!!personLight&&v.render?.environment!==false,depth:v.render?.depth!==false,contacts:v.render?.contact!==false,
    shadows:v.render?.cast!==false&&l.shadowMode==='cast'?cache.shadows:null,
    shade:C.rgb(l.shadowColor||'#100e21'),contact:(l.contact??70)/100,shadow:l.shadowMode==='none'?0:l.shadow/100,
    grade:[l.contrast/100,l.saturation/100,l.vignette/100,l.bloom/135],
    fade:[l.upperFade/100,l.lowerFade/100]}};
 }
 return {plan,reset(){key='';cache=world=table=null}};
};
})();
