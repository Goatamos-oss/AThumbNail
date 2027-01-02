/* Read Blockbench projects locally. Keep the source, paths, animation
   expressions and plugin data out of saved covers. The only result is a
   bounded set of textured faces, editable joints and a raster texture atlas. */
(()=>{
'use strict';
const C=window.CoverStudio,MB=1024*1024;
const check=(ok,message='Blockbench 模型数据有误')=>{if(!ok)throw Error(message)};
const sides=['north','south','east','west','up','down'],zero=[0,0,0],one=[1,1,1];
const plus=(a,b)=>a.map((n,i)=>n+b[i]),minus=(a,b)=>a.map((n,i)=>n-b[i]),mul=(a,b)=>a.map((n,i)=>n*b[i]);
const round=n=>Math.round(n*1e6)/1e6;
const number=(x,max=65536)=>Number.isFinite(x)&&Math.abs(x)<=max;
function vec(v,n=3){
 check(Array.isArray(v)&&v.length===n&&v.every(q=>number(q)));
 return v;
}
const clean=s=>String(typeof s==='string'?s:'').split(/[\\/]/).pop().replace(/[\x00-\x1f<>]/g,'').trim().slice(0,64);
const key=s=>clean(s).replace(/\.(png|jpe?g|webp)$/i,'').toLowerCase();
const dimensions=(d,def)=>{
 const n=d??def;
 check(n>0&&number(n));
 return n;
};
// Never follow a path, even if the project includes a local file URL. Only
// decode embedded raster data and files the user actually picked.
async function picture(input){
 const error='贴图需要 16 MB 以内的 PNG、JPG 或 WebP 图片';
 let uri=input;
 if(typeof input!=='string'){
  check(input instanceof Blob&&input.size>0&&input.size<=16*MB,error);
  uri=await C.fileString(input);
 }
 check(uri.length<=23*MB&&/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(uri),error);
 const sizeError='模型贴图请控制在 4096 × 4096 像素以内';
 if(uri.startsWith('data:image/png;')){
  const bytes=Uint8Array.from(atob(uri.slice(22,54)),c=>c.charCodeAt(0)),head=new DataView(bytes.buffer);
  check(bytes.length===24&&head.getUint32(0)===0x89504e47&&head.getUint32(12)===0x49484452,error);
  check(head.getUint32(16)<=4096&&head.getUint32(20)<=4096,sizeError);
 }
 const img=await C.loadImage(uri);
 check(img.width&&img.height&&Math.max(img.width,img.height)<=4096,sizeError);
 const k=Math.min(1,1024/Math.max(img.width,img.height));
 if(k===1)return img;
 const canvas=C.canvas(Math.max(1,Math.round(img.width*k)),Math.max(1,Math.round(img.height*k)));
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
 return canvas;
}
C.blockbenchTexture=picture;
const swatch=i=>{
 const tile=C.canvas(8,8),g=tile.getContext('2d');
 g.fillStyle=['#c6cdd6','#c88a71','#7193ad','#7aab84','#c4a268','#977eaf','#bb7879','#74b5ad'][i%8]||'#c6cdd6';
 g.fillRect(0,0,8,8);
 return tile;
};
C.readBlockbench=async(file,companions=[],signal)=>{
 check(file?.size>0&&file.size<=32*MB,'请选择一个 32 MB 以内的 .bbmodel 文件');
 let raw=await file.text();
 if(raw.startsWith('<lz>'))raw=unpack(raw.slice(4));
 let doc;
 try{doc=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('无法读取 .bbmodel，请用 Blockbench 保存工程后重试。')}
 check(doc?.meta&&Array.isArray(doc.elements)&&doc.elements.length>0&&doc.elements.length<=8192,'需要包含方块或网格的 Blockbench 工程');
 const version=parseFloat(doc.meta.format_version||'4');
 check(version>=3&&version<6,'支持 Blockbench 3.x 到 5.x 的 .bbmodel 文件');
 const res=doc.resolution||{};
 const width=dimensions(res.width,16),height=dimensions(res.height,16);
 const textures=doc.textures||[],images=companions.filter(f=>/\.(png|webp|jpe?g)$/i.test(f.name));
 check(Array.isArray(textures)&&textures.length<=32,'每个模型最多使用 32 张贴图。');
 // Entity models generally face north in Blockbench, while Java items
 // and display models are authored looking towards positive Z.
 const entity=/^(modded_entity|bedrock(?:_old)?|optifine_entity|geckolib|animated_java|entity|skin)$/.test(doc.meta.model_format);
 const slots=[],ids=new Map(),warnings=new Set();
 const add=(t,i,img,name,plain=false)=>{
  const w=dimensions(t.uv_width,width),h=dimensions(t.uv_height,height);
  const lit=/\b(screen|display|emissive)\b|屏幕|显示内容|自发光/i.test(key(name).replace(/_/g,' '))||t.render_mode==='emissive';
  const slot={name,image:img||swatch(i),w,h,lit,missing:!plain&&!img};
  for(const v of [t.uuid,t.id])if(v!=null)ids.set(String(v),slot);
  slots.push(slot);return slot;
 };
 for(const [i,t] of textures.entries()){
  signal?.throwIfAborted();
  check(t&&typeof t==='object');
  const name=clean(t.name)||clean(t.path)||('Texture '+(i+1));
  const extra=images.find(f=>[name,t.path,t.relative_path].some(k=>key(k)&&key(f.name)===key(k)))||
   (images.length===1&&textures.length===1?images[0]:null);
  let img=null;
  if(extra)img=await picture(extra);
  else if(typeof t.source==='string'&&t.source.startsWith('data:image/')){
   try{img=await picture(t.source)}catch{warnings.add('部分内嵌贴图无法读取，请手动匹配。')}
  }
  add(t,i,img,name);
 }
 const plain=new Map();
 const texture=(id,index)=>{
  if(id!==false&&id!=null){
   const k=typeof id==='number'?id:String(id).replace(/^#/,'');
   const slot=typeof k==='number'?slots[k]:ids.get(k)||(/^\d+$/.test(k)?slots[Number(k)]:null);
   if(slot)return slot;
  }
  if(textures.length&&(id!==false||entity&&textures.length===1))return slots[0];
  const i=Number.isInteger(index)?Math.abs(index)%8:0;
  if(!plain.has(i)){
   check(slots.length<32,'每个模型最多使用 32 张贴图。');
   plain.set(i,add({},i,images.length&&slots.length===0?awaitedImage:swatch(i),'Color '+(i+1),true));
  }
  return plain.get(i);
 };
 const awaitedImage=!textures.length&&images.length?await picture(images[0]):null;
 const root=hierarchy(doc,warnings);
 const clips=animations(doc,version,warnings);
 const pack={name:clean(file.name).replace(/\.bbmodel$/i,'')||'Blockbench',slots,root,clips,warnings,
  texture,front:entity?180:0,box:!!doc.meta.box_uv,display:doc.display||{}};
 // Materialize untextured color slots before opening the texture panel.
 for(const e of doc.elements){
  if(!e||!['cube','mesh',undefined].includes(e.type))continue;
  for(const f of Object.values(e.faces||{}))if(f&&f.texture!==null)texture(f.texture,e.color);
  if(!e.faces||Object.keys(e.faces).length===0)texture(undefined,e.color);
 }
 return pack;
};
function hierarchy(doc,warnings){
 const ids=new Map(),groups=new Map(),seen=new Set();
 const list=doc.outliner||[],props=doc.groups||[];
 check(Array.isArray(list)&&Array.isArray(props)&&props.length<=4096);
 for(const [i,e] of doc.elements.entries()){
  check(e&&typeof e==='object');
  const k=e.uuid??i;
  check(!ids.has(k));ids.set(k,e);
 }
 for(const g of props){
  check(g&&typeof g.uuid==='string'&&!groups.has(g.uuid));groups.set(g.uuid,g);
 }
 const roots=[];let n=0;
 function visit(item,parent,depth){
  check(depth<=48&&++n<=16384,'模型层级过深或包含循环引用');
  const ref=typeof item==='object'?item?.uuid:item;
  if(ref!=null){
   check(!seen.has(ref),'模型层级包含重复引用');
   seen.add(ref);
  }
  if(ids.has(ref)){parent.push({e:ids.get(ref)});return}
  if(typeof item!=='object'&&!groups.has(ref)){warnings.add('已跳过找不到的部件。');return}
  const g=groups.get(ref)||item;
  check(g&&typeof g==='object');
  const children=item?.children??g.children??[];
  check(Array.isArray(children));
  const node={g,children:[]};parent.push(node);
  for(const child of children)visit(child,node.children,depth+1);
 }
 for(const item of list)visit(item,roots,0);
 for(const [id,e] of ids)if(!seen.has(id))roots.push({e});
 return roots;
}
function animations(doc,version,warnings){
 let count=0;
 const clips=[];
 check(!doc.animations||Array.isArray(doc.animations)&&doc.animations.length<=512);
 for(const clip of doc.animations||[]){
  const tracks=new Map();
  let duration=0;
  for(const [id,anim] of Object.entries(clip.animators||{})){
   const track={position:[],rotation:[],scale:[]};
   if(!Array.isArray(anim?.keyframes))continue;
   for(const k of anim.keyframes){
    check(++count<=100000,'动画关键帧过多，请先删除不用的动画。');
    const c=k?.channel;
    if(!Object.hasOwn(track,c)||!number(k.time,86400)||!k.data_points?.[0])continue;
    const frames=[];
    for(const p of [k.data_points[0],k.data_points.at(-1)]){
     const xyz=['x','y','z'].map((axis,i)=>{
      const v=p?.[axis]??(c==='scale'?1:0);
      const n=typeof v==='string'?Number(v):v;
      const neg=version<5&&(c==='rotation'&&i<2||c==='position'&&i===0);
      return number(n)?(neg?-n:n):NaN;
     });
     if(xyz.every(Number.isFinite))frames.push(xyz);
    }
    if(frames.length!==2){warnings.add('已跳过表达式关键帧。');continue}
    if(k.interpolation==='bezier')warnings.add('贝塞尔动画按直线插值预览。');
    duration=Math.max(duration,k.time);
    track[c].push({in:frames[0],out:frames[1],time:k.time,mode:k.interpolation});
   }
   for(const points of Object.values(track))points.sort((a,b)=>a.time-b.time);
   if(Object.values(track).some(points=>points.length))tracks.set(id,track);
  }
  if(tracks.size)clips.push({name:clean(clip.name)||'Animation '+(clips.length+1),tracks,
   duration:Math.max(duration,number(clip.length,86400)?clip.length:0),fps:C.clamp(Math.round(+clip.snapping||20),1,120)});
 }
 return clips;
}
function sample(keys,time,def){
 if(!keys?.length)return def;
 const i=keys.findIndex(k=>k.time>time);
 if(i===0)return keys[0].in;
 if(i<0)return keys.at(-1).out;
 const a=keys[i-1],b=keys[i],t=(time-a.time)/(b.time-a.time);
 if(a.mode==='step')return a.out;
 return a.out.map((v,j)=>{
  const w=b.in[j];
  if(a.mode!=='catmullrom'&&b.mode!=='catmullrom')return v+(w-v)*t;
  const u=keys[i-2]?.out[j]??v,z=keys[i+1]?.in[j]??w;
  return .5*(2*v+(w-u)*t+(2*u-5*v+4*w-z)*t*t+(3*v-u-3*w+z)*t*t*t);
 });
}
const rotate=angles=>{
 const [x,y,z]=angles.map(v=>v*Math.PI/180);
 const c=Math.cos(x),s=Math.sin(x),a=Math.cos(y),b=Math.sin(y),d=Math.cos(z),e=Math.sin(z);
 return ([i,j,k])=>{
  const y=j*c-k*s,t=j*s+k*c,x=i*a+t*b;
  return [x*d-y*e,x*e+y*d,t*a-i*b];
 };
};
const halfway=(a,b)=>a.map((q,i)=>(b[i]+q)/2);
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const affine=(parent,node,clip,time)=>{
 const pivot=vec(node.origin??zero),t=clip?.tracks.get(node.uuid);
 const delta=sample(t?.position,time,zero),scale=sample(t?.scale,time,one);
 const r=rotate(plus(vec(node.rotation??zero),sample(t?.rotation,time,zero)));
 const p=plus(pivot,delta);
 const f=v=>parent(plus(p,r(mul(minus(v,pivot),scale))));
 // Collapse the branch, so each vertex costs a single affine transform.
 const o=f(zero),[x,y,z]=axes.map(a=>minus(f(a),o));
 return q=>o.map((v,i)=>v+x[i]*q[0]+y[i]*q[1]+z[i]*q[2]);
};
// Geometry is stored in the imported frame, including any clip sampled
// at import. Conjugate each edit into those axes, then apply the parent's
// transform once. Returning affine maps keeps vertex cost depth-independent.
C.modelFrames=rig=>{
 const frames=[],linear=(cols,v)=>[0,1,2].map(j=>cols[0][j]*v[0]+cols[1][j]*v[1]+cols[2][j]*v[2]);
 for(const b of rig.bones){
  const parent=frames[b.parent],basis=axes.map(rotate(b.bind));
  const anchor=parent?.transform?parent.transform(b.pivot):b.pivot;
  const world=basis.map(v=>parent?.matrix?linear(parent.matrix,v):v);
  // Offset follows the parent in the bone's bind axes. Rotation stays
  // centred on that translated pivot and children inherit it only once.
  const shifted=b.offset?.some(Boolean);
  const point=shifted?plus(anchor,linear(world,b.offset)):anchor;
  let matrix=parent?.matrix||(shifted?axes:null);
  if(b.angles.some(Boolean)){
   const [x,y,z]=b.angles,turn=rotate([x,y,-z]);
   matrix=axes.map(v=>linear(world,turn(basis.map(axis=>dot(axis,v)))));
  }
  const transform=matrix?v=>plus(point,linear(matrix,minus(v,b.pivot))):null;
  frames.push({point,anchor,world,matrix,transform});
 }
 return frames;
};
function boxUV(e){
 const [w,h,d]=minus(e.to,e.from).map(Math.abs);
 const offset=vec(e.uv_offset||[0,0],2);
 const faces=[[d,d,d+w,d+h],[2*d+w,d,2*d+2*w,d+h],[0,d,d,d+h],[d+w,d,2*d+w,d+h],[d+w,d,d,0],[d+2*w,0,d+w,d]];
 if(e.mirror_uv){
  for(const uv of faces)[uv[0],uv[2]]=[uv[2],uv[0]];
  [faces[2],faces[3]]=[faces[3],faces[2]];
 }
 return faces.map(f=>f.map((n,j)=>n+offset[j%2]));
}
function build(pack,{clip=-1,time=0,includeHidden=false}={}){
 const blocks=[],triangles=[],materials=new Map(),lo=zero.map(()=>Infinity),hi=zero.map(()=>-Infinity);
 const bones=[],boxes=[],tris=[],weights=[];
 const bounds=p=>vec(p).forEach((n,i)=>{lo[i]=Math.min(lo[i],n);hi[i]=Math.max(hi[i],n)});
 const mat=(f,e,points)=>{
  const slot=pack.texture(f?.texture,e.color);
  if(!materials.has(slot))materials.set(slot,{slot,i:materials.size,lo:[Infinity,Infinity],hi:[-Infinity,-Infinity]});
  const m=materials.get(slot);
  const uv=points.map(v=>vec(v,2).map((n,j)=>{
   const u=n/(j?slot.h:slot.w);
   m.lo[j]=Math.min(m.lo[j],u);m.hi[j]=Math.max(m.hi[j],u);return u;
  }));
  return {m,uv};
 };
 const triangle=(p,q,r,surface,indices)=>{
  if(Math.hypot(...minus(q,p))<1e-8||Math.hypot(...minus(r,p))<1e-8)return;
  check(triangles.length<4096,'网格超过 4096 个三角面，请先在 Blockbench 简化模型。');
  [p,q,r].forEach(bounds);
  triangles.push({xyz:[p,q,r],m:surface.m,uv:indices.map(i=>surface.uv[i])});
 };
 function mesh(e,transform){
  check(e.vertices&&e.faces);
  const o=vec(e.origin||zero);
  for(const f of Object.values(e.faces)){
   if(!f||f.texture===null||f.enabled===false||!Array.isArray(f.vertices)||f.vertices.length<3)continue;
   const ids=f.vertices;
   check(ids.length<=256);
   const xyz=ids.map(id=>transform(plus(o,vec(e.vertices[id]))));
   const surface=mat(f,e,ids.map(id=>f.uv?.[id]??[0,0]));
   for(let j=2;j<ids.length;j++)triangle(xyz[0],xyz[j-1],xyz[j],surface,[0,j-1,j]);
  }
 }
 function cube(e,transform){
  const from=vec(e.from),to=vec(e.to),center=halfway(from,to),pivot=transform(center),inflate=e.inflate??0;
  check(number(inflate));
  const extent=mul(minus(to,center).map(n=>Math.max(0,Math.abs(n)+inflate)),vec(e.stretch??one));
  const bf=minus(center,extent),bt=plus(center,extent);
  const box=(e.box_uv??pack.box)||!e.faces?boxUV(e):null;
  const uv=sides.map((name,i)=>{
   const f=e.faces?.[name];
   if(f===null||f?.texture===null||f?.enabled===false||!f&&!box)return null;
   const coords=vec(box?.[i]||f?.uv||[0,0,16,16],4);
   const rot=f?.rotation??0;
   check(Number.isInteger(rot)&&rot%90===0);
   return {...mat(f,e,[coords.slice(0,2),coords.slice(2)]),rot:(rot%360+360)%360};
  });
  if(!uv.some(Boolean))return;
  const corners=Array.from({length:8},(_,n)=>transform(bf.map((v,j)=>n&(1<<j)?bt[j]:v)));
  const o=transform(zero),basis=axes.map(p=>minus(transform(p),o)),lengths=basis.map(p=>Math.hypot(...p));
  const dirs=basis.map((p,i)=>p.map(v=>v/(lengths[i]||1)));
  const [a,b,c]=dirs;
  const handed=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  if(handed<.999999||Math.abs(dot(a,b))+Math.abs(dot(a,c))+Math.abs(dot(b,c))>1e-6){
   // Non-uniform scaling above a rotated child can shear its faces.
   // Convert just those faces to triangles instead of reboxing the child.
   const indexes=[[3,2,0,1],[6,7,5,4],[7,3,1,5],[2,6,4,0],[2,3,7,6],[4,5,1,0]];
   uv.forEach((f,i)=>{
    if(!f)return;
    const [p,q,r,s]=indexes[i].map((_,j)=>corners[indexes[i][(j+f.rot/90)%4]]);
    const [[u,v],[U,V]]=f.uv,face={m:f.m,uv:[[u,v],[U,v],[U,V],[u,V]]};
    triangle(p,q,r,face,[0,1,2]);triangle(p,r,s,face,[0,2,3]);
   });
   return;
  }
  corners.forEach(bounds);
  const angles=C.modelIO.angles(p=>zero.map((_,i)=>p[0]*a[i]+p[1]*b[i]+p[2]*c[i]));
  const size=mul(extent,lengths);
  check(blocks.length<1024,'模型超过 1024 个方块，请先在 Blockbench 简化模型。');
  blocks.push({from:minus(pivot,size),to:plus(pivot,size),angles,pivot,uv});
 }
 function branch(nodes,parent,owner=-1){
  for(const {e,g,children} of nodes){
   const node=e||g;
   if(!includeHidden&&(node.visibility===false||node.export===false))continue;
   if(e&&e.type&&!['cube','mesh'].includes(e.type)){
    pack.warnings.add('已跳过定位点、相机等非几何部件。');continue;
   }
   const f=affine(parent,node,pack.clips[clip],time);
   if(g){
    const start=blocks.length+triangles.length,index=bones.length;
    const origin=f(zero),dirs=axes.map(axis=>minus(f(axis),origin));
    // Derive the local axes at the sampled animation frame. Keep scale
    // baked into the vertices so an edit never scales a child twice.
    const unit=dirs.map(v=>v.map(x=>x/(Math.hypot(...v)||1)));
    const bind=C.modelIO.angles(p=>axes.map((_,i)=>dot(p,unit.map(v=>v[i]))));
    bones.push({name:clean(g.name)||'Bone '+(index+1),parent:owner,pivot:f(vec(g.origin??zero)),bind,angles:[0,0,0]});
    branch(children,f,index);
    if(blocks.length+triangles.length===start)bones.pop();
   }else{
    if(e.type==='mesh')mesh(e,f);else cube(e,f);
    while(boxes.length<blocks.length)boxes.push(owner);
    while(tris.length<triangles.length)tris.push(owner);
   }
  }
 }
 if(pack.meshFaces){
  // General meshes use world units. Fit before applying the editor's
  // coordinate limits, keeping proportions and local UV seams intact.
  const a=[Infinity,Infinity,Infinity],b=a.map(()=>-Infinity);
  for(const t of pack.meshFaces)for(const p of t.xyz)for(let j=0;j<3;j++){
   a[j]=Math.min(a[j],p[j]);b[j]=Math.max(b[j],p[j]);
  }
  const span=Math.max(...minus(b,a));check(span>0,'模型没有可见表面。');
  const scaled=p=>p.map((x,j)=>(x-a[j])*16/span);
  for(const bone of pack.joints||[])bones.push({...bone,pivot:scaled(bone.pivot)});
  for(const t of pack.meshFaces){
   const points=t.xyz.map(scaled);
   triangle(...points,mat({texture:t.material.index},{},t.uv),[0,1,2]);
   if(bones.length&&triangles.length>tris.length){
    const common=t.skin?.[0]?.[0],rigid=t.skin?.every(v=>v.length===2&&v[0]===common);
    tris.push(rigid?common:-1);
    weights.push(rigid||!t.skin?null:t.skin);
   }
  }
 }else branch(pack.root,p=>p);
 const dim=Math.max(...minus(hi,lo));
 check(dim>.00001,'没有可显示的模型表面，请检查隐藏部件和贴图。');
 const center=halfway(lo,hi),fit=p=>p.map((x,i)=>round(8+(x-center[i])*16/dim));
 let rig;
 if(bones.length){
  const fitted=bones.map(b=>({...b,pivot:fit(b.pivot)}));
  if(fitted.length<=4096&&fitted.every(b=>b.pivot.every(v=>Number.isFinite(v)&&Math.abs(v)<=1024)))
   rig={bones:fitted,boxes,tris,base:fit(lo)[1]-8,...(weights.some(Boolean)?{weights}:{})};
  else pack.warnings.add('骨骼数量或轴心偏移过大，仅导入当前姿势。');
 }
 return {blocks,triangles,materials:[...materials.values()],fit,rig};
}
// Pack used textures only. If a model intentionally tiles a UV outside
// 0..1, repeat that material in its own rectangle instead of sampling its
// neighbours. A replacement is fitted to the same tile on every face.
function layout(materials,warnings){
 for(const m of materials){
  m.offset=m.lo.map(x=>Math.floor(x+1e-7));
  m.repeat=m.hi.map((x,j)=>Math.max(1,Math.ceil(x-1e-7)-m.offset[j]));
  if(m.repeat.some(n=>n>8)){
   m.repeat=[1,1];warnings.add('超过 8 次的贴图重复已限制。');
  }
 }
 for(let factor=1;factor>=1/128;factor*=.8){
  for(const m of materials){
   const {image}=m.slot;
   m.w=Math.max(1,Math.round(image.width*factor))*m.repeat[0];m.h=Math.max(1,Math.round(image.height*factor))*m.repeat[1];
  }
  let x=0,y=0,line=0,width=0;
  for(const m of [...materials].sort((a,b)=>b.h-a.h||b.w-a.w)){
   if(x+m.w>1024){x=0;y+=line;line=0}
   m.rect=[x,y,m.w,m.h];x+=m.w;line=Math.max(line,m.h);width=Math.max(width,x);
  }
  if(width<=1024&&y+line<=1024)return C.canvas(width,y+line);
 }
 throw Error('贴图过多，请缩小贴图尺寸。');
}
function paint(canvas,surface,img){
 const [x,y,w,h]=surface.rect,[nx,ny]=surface.repeat??[1,1];
 const g=canvas.getContext('2d');
 g.clearRect(x,y,w,h);
 g.imageSmoothingEnabled=img.width>w/nx||img.height>h/ny;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)g.drawImage(img,x+i*w/nx,y+j*h/ny,w/nx,h/ny);
}
C.retextureModel=(geometry,base,slot,img)=>{
 const {surfaces}=C.checkGeometry(geometry),surface=surfaces[slot];
 check(surface&&base&&base.width<=1024&&base.height<=1024);
 const canvas=C.canvas(base.width,base.height);canvas.getContext('2d').drawImage(base,0,0);
 paint(canvas,surface,img);return canvas;
};
C.blockbenchAsset=(pack,options={})=>{
 const {materials,blocks,triangles,fit,rig}=build(pack,options);
 const image=layout(materials,pack.warnings);
 const surfaces=materials.map(m=>{
  const {slot,rect,repeat}=m,surface={name:slot.name,rect,lit:slot.lit};
  if(repeat.some(n=>n>1))surface.repeat=repeat;
  paint(image,surface,slot.image);return surface;
 });
 const map=({m,uv})=>uv.flatMap(p=>p.map((n,j)=>{
  const t=C.clamp((n-m.offset[j])/m.repeat[j],0,1);
  // A constant UV on an edge must resolve to a pixel inside this tile.
  const pixel=m.rect[j]+(m.hi[j]===m.lo[j]?C.clamp(t*m.rect[j+2],.5,m.rect[j+2]-.5):t*m.rect[j+2]);
  return round(pixel*16/(j?image.height:image.width));
 }));
 const hand=(raw,limit=16)=>{
  const d=C.modelIO.headDisplay(raw);
  if(!d)return [zero,zero,one];
  return [d.rotation,d.translation.map(x=>C.clamp(x,-limit,limit)),d.scale.map(x=>C.clamp(x,-2,2))];
 };
 const {thirdperson_righthand:r,thirdperson_lefthand:l,head}=pack.display;
 const cuboids=C.checkGeometry({bb:1,surfaces,front:pack.front,rig,
  right:hand(r),left:hand(l||r),...(head?{head:hand(head,80)}:{}),
  blocks:blocks.map(b=>[fit(b.from),fit(b.to),b.angles,fit(b.pivot),false,
   ...b.uv.map(f=>f?[...map(f),f.rot,f.m.i]:null)]),
  triangles:triangles.map(t=>[...t.xyz.flatMap(fit),...map(t),t.m.i])
 });
 return {image,cuboids};
};
// Older compressed files use a stream of 15-bit storage words followed
// by 0x8000 or 0x8001. Decode one local project with a hard output bound.
// Wire format: https://github.com/rotemdan/lzutf8.js
function unpack(s){
 const msg='压缩工程无效或解压后超过 32 MB';
 const marker=s.charCodeAt(s.length-1);
 check(marker===0x8000||marker===0x8001,msg);
 const length=Math.floor((s.length-1)*15/16)*2-(marker&1);
 check(length>0,msg);
 const packed=new Uint8Array(length);
 let bits=0,word=0,p=0;
 for(let i=0;i<s.length-1;i++){
  const v=s.charCodeAt(i);
  check(v<32768||v===32770,msg);
  word=(word<<15)|(v===32770?0:v);
  bits+=15;
  if(bits>=16){
   bits-=16;
   packed[p++]=word>>>(bits+8);packed[p++]=word>>>bits;
   word&=(1<<bits)-1;
  }
 }
 let out=new Uint8Array(Math.min(32*MB,Math.max(p,1024))),n=0;
 for(let i=0;i<packed.length;i++){
  const b=packed[i],pointer=b>=192&&packed[i+1]<128,size=pointer?b&31:1;
  check(size&&n+size<=32*MB,msg);
  if(n+size>out.length){
   const larger=new Uint8Array(Math.min(32*MB,2*out.length));larger.set(out);out=larger;
  }
  if(!pointer){out[n++]=b;continue}
  const offset=b>=224?packed[++i]*256+packed[++i]:packed[++i];
  check(offset>0&&offset<=n,msg);
  for(let j=0;j<size;j++,n++)out[n]=out[n-offset];
 }
 return new TextDecoder('utf-8',{fatal:true}).decode(out.subarray(0,n));
}
})();
