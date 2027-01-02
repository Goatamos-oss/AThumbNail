/* Local Java item models for still artwork. Only look up resources in the
   selected archive. Never evaluate pack code, open URLs or unpack to disk. */
(()=>{
'use strict';
const C=window.CoverStudio;
const MiB=1024*1024,decode=new TextDecoder(),hop='model/civilization/item/tools/';
const check=(test,msg='模型缺少有效的几何数据或贴图')=>{if(!test)throw Error(msg)};
const nameOK=str=>typeof str==='string'&&str.length<221&&/^[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*$/.test(str)&&!str.split('/').some(p=>p==='.'||p==='..');
const resource=value=>{
 check(typeof value==='string');
 const key=value.includes(':')?value.replace(':','/'):'minecraft/'+value;
 check(nameOK(key));
 return key;
};
const number=(x,lim=96)=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=lim;
const vec=(a,d=3,lim=96)=>Array.isArray(a)&&a.length===d&&a.every(q=>number(q,lim));
const own=(obj,id)=>Object.hasOwn(obj,id)?obj[id]:null;
const faces=['north','south','east','west','up','down'];
const norm=[[0,0,-1],[0,0,1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]];
C.isLocalModel=k=>typeof k==='string'&&k.startsWith('model/');
C.validLocalModel=k=>C.isLocalModel(k)&&nameOK(k)&&/^model\/[^/]+\/(?:item|custom|items)\//.test(k);
C.hopliteRoot=hop;
C.modelName=key=>{
 const short=key.startsWith(hop)?key.slice(hop.length):key.replace(/^model\/[^/]+\/(?:item|items|custom)\//,'');
 return short.replace(/\/default$/,'').replace(/\/normal$/,'').replace(/_/g,' ').replace(/\//g,' · ').replace(/\b[a-z]/g,c=>c.toUpperCase());
};
// Alternate launchers can keep an isolated game directory. Only inspect
// matching Java cache entries in the directory chosen by the user.
C.findHopliteFile=async (files,valid=()=>true)=>{
 const cache=/^(?:downloads\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}|server-resource-packs)\/[a-f0-9]{40}$/i;
 const candidates=files.filter(f=>f.size>0&&f.size<=48*MiB&&cache.test(f.webkitRelativePath))
  .sort((a,b)=>b.lastModified-a.lastModified).slice(0,220);
 check(candidates.length,'请直接选择游戏目录下的 downloads 或 server-resource-packs 文件夹。');
 for(const file of candidates){
  if(!valid())return null;
  try{
   const path='assets/civilization/models/item/';
   const index=await C.zipEntries(file,n=>n==='pack.mcmeta'||n===path+'glider/hoplite/normal.json'||
     n===path+'tools/midas_sword/normal.json'||n===path+'tools/poseidon_trident/normal/default.json');
   const names=new Set(index.map(e=>e.name));
   if(names.size>=3&&names.has('pack.mcmeta')&&names.has(path+'glider/hoplite/normal.json'))return file;
  }catch{ /* Ignore other and incomplete downloads. */ }
 }
 throw Error('所选文件夹没有匹配的 Hoplite 包。也可直接选择你自己的资源包。');
};
C.readModelPack=async file=>{
 check(file instanceof Blob&&file.size>0&&file.size<=160*MiB,'请选择不超过 160 MB 的 Java 资源包');
 const index=new Map(),items=[];
 const entries=await C.zipEntries(file,n=>n.length<320&&/(^|\/)assets\/[a-z0-9_.-]+\/(?:models|textures)\//.test(n)&&/\.(json|png|png\.mcmeta)$/.test(n));
 for(const entry of entries){
  const m=/^(?:[^/]+\/)?assets\/([^/]+)\/(models|textures)\/(.+)\.(json|png|png\.mcmeta)$/.exec(entry.name);
  if(!m||!nameOK(m[1]+'/'+m[3])||(m[2]==='models')!==(m[4]==='json'))continue;
  const id=({json:'model',png:'tex','png.mcmeta':'anim'})[m[4]]+'/'+m[1]+'/'+m[3];
  if(index.has(id))continue;
  index.set(id,entry);
  if(C.validLocalModel(id)&&entry.size<=MiB)items.push(id);
 }
 check(items.length,'未找到 Java 物品模型。请选择包含 assets/命名空间/models/item 的资源包。');
 const priority=k=>k.startsWith(hop)?/\/(?:pulling|projectile|previews|compass_|arrow|loaded|cast|[0-9]+\.?)/.test(k)?2:0:1;
 items.sort((a,b)=>priority(a)-priority(b)||a.localeCompare(b,'en'));
 const hoplite=items.some(k=>k.startsWith(hop));
 const ids=items.slice(0,4096);
 return {file,index,ids,hoplite,models:new Map(),parents:new Map(),textures:new Map(),pending:new Map(),failures:new Set(),pixels:0};
};
async function resolveModel(pack,id,chain=[]){
 check(chain.length<12&&!chain.includes(id),'模型父级循环或嵌套过深');
 if(pack.parents.has(id))return pack.parents.get(id);
 const entry=pack.index.get(id);
 check(entry&&entry.size<=MiB,'缺少模型文件 '+id);
 const obj=JSON.parse(decode.decode(await entry.read()));
 check(obj&&typeof obj==='object'&&!Array.isArray(obj));
 let parent={},base=obj.parent;
 if(base){
  const next='model/'+resource(base);
  if(pack.index.has(next))parent=await resolveModel(pack,next,[...chain,id]);
 }
 const data={elements:obj.elements??parent.elements,textures:{...parent.textures,...obj.textures},
  display:{...parent.display,...obj.display},base:parent.base||base||''};
 if(pack.parents.size>180)pack.parents.clear();
 pack.parents.set(id,data);
 return data;
}
async function readTexture(pack,key){
 if(pack.textures.has(key)){
  const item=pack.textures.get(key);
  if(pack.evict){pack.textures.delete(key);pack.textures.set(key,item)}
  return item;
 }
 const entry=pack.index.get('tex/'+key);
 check(entry&&entry.size<=4*MiB,'图包内缺少贴图 '+key);
 const bytes=await entry.read(),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 check(bytes.length>=33&&dv.getUint32(0)===0x89504e47&&dv.getUint32(4)===0x0d0a1a0a&&dv.getUint32(12)===0x49484452,'不是 PNG 贴图');
 const w=dv.getUint32(16),h=dv.getUint32(20);
 check(w>0&&h>0&&w<=2048&&h<=16384&&w*h<=4194304,'单张模型贴图尺寸过大');
 const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
 try{
  let width=w,height=h,ox=0,oy=0;
  const meta=pack.index.get('anim/'+key);
  if(meta&&meta.size<65536){
   const a=JSON.parse(decode.decode(await meta.read())).animation;
   if(a){
    width=a.width??(a.height?w:Math.min(w,h));height=a.height??(a.width?h:Math.min(w,h));
    check(Number.isInteger(width)&&width>0&&Number.isInteger(height)&&height>0&&w%width===0&&h%height===0);
    const first=a.frames?.[0],frame=first?.index??first??0;
    check(Number.isInteger(frame)&&frame>=0&&frame<w*h/(width*height));
    ox=frame*width%w;oy=Math.floor(frame*width/w)*height;
   }
  }
  const scale=Math.min(1,512/Math.max(width,height));
  const thumb=C.canvas(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))),g=thumb.getContext('2d');
  g.imageSmoothingEnabled=false;g.drawImage(bitmap,ox,oy,width,height,0,0,thumb.width,thumb.height);
  if(pack.textures.has(key))return pack.textures.get(key);
  const pixels=thumb.width*thumb.height;
  // The mod picker flattens an imported asset before closing, so a
  // previously previewed tile can be re-read if it is ever needed again.
  if(pack.evict)while(pack.pixels+pixels>12*MiB&&pack.textures.size){
   const [name,old]=pack.textures.entries().next().value;
   pack.textures.delete(name);pack.pixels-=old.width*old.height;
  }
  check(pack.pixels+pixels<=12*MiB,'本地模型已经占用较多内存，请重新打开资源包再试');
  const texture=C.readPixels(thumb);
  pack.pixels+=pixels;pack.textures.set(key,texture);return texture;
 }finally{bitmap.close()}
}
// The mod browser has its own short-lived asset index. These readers
// consume only bounded JSON and PNG entries, never classes or scripts.
C.modelIO={resolveModel,readTexture};
function display(data){
 const {rotation=[0,0,0],translation=[0,0,0],scale=[1,1,1]}=data||{};
 check(vec(rotation,3,360)&&vec(translation,3,80)&&vec(scale,3,4));
 return {rotation,translation,scale};
}
// A bad optional head transform must not break a usable held model.
function headDisplay(data){
 if(!data)return null;
 try{
  const parsed=display(data);
  if(parsed.scale.some(v=>v===0))return null;
  return parsed;
 }catch{return null}
}
C.modelIO.headDisplay=headDisplay;
async function compile(pack,id){
 const m=await resolveModel(pack,id),used=new Map();
 check(!m.base||typeof m.base==='string');
 const lookup=async value=>{
  check(typeof value==='string');
  for(let i=0;value.startsWith('#')&&i<16;i++){
   value=own(m.textures,value.slice(1));check(typeof value==='string');
  }
  const key=resource(value);
  if(used.has(key))return used.get(key);
  check(used.size<24,'单个模型贴图数量过多');
  const tex=await readTexture(pack,key);used.set(key,tex);return tex;
 };
 if(!m.elements?.length){
  const sprite=await lookup('#layer0');
  return {id,sprite,handheld:m.base.includes('handheld'),head:headDisplay(m.display?.head)};
 }
 check(Array.isArray(m.elements)&&m.elements.length<=384,'此模型包含太多方块');
 const resolved=new Map();
 for(const e of m.elements)for(const name of faces){
  const key=e?.faces&&own(e.faces,name)?.texture;
  if(key&&!resolved.has(key))resolved.set(key,await lookup(key));
 }
 return buildElements(m,id,key=>resolved.get(key));
}
function buildElements(m,id,lookup,allowMesh=false){
 const parts=[];
 for(const [partIndex,e] of m.elements.entries()){
  check(vec(e.from)&&vec(e.to)&&e.faces);
  const [x,y,z]=e.from,[X,Y,Z]=e.to;
  const r=e.rotation??{},rot=[0,0,0],o=r.origin??[8,8,8];
  check(vec(o));
  if(r.angle!=null){
   const j=['x','y','z'].indexOf(r.axis);
   check(j>=0&&number(r.angle,360));rot[j]=r.angle;
  }else for(const [j,k] of ['x','y','z'].entries()){
   if(r[k]!=null){check(number(r[k],360));rot[j]=r[k]}
  }
  const regions=[
   [[X,Y,z],[x,Y,z],[X,y,z],[16-X,16-Y,16-x,16-y]],
   [[x,Y,Z],[X,Y,Z],[x,y,Z],[x,16-Y,X,16-y]],
   [[X,Y,Z],[X,Y,z],[X,y,Z],[16-Z,16-Y,16-z,16-y]],
   [[x,Y,z],[x,Y,Z],[x,y,z],[z,16-Y,Z,16-y]],
   [[x,Y,z],[X,Y,z],[x,Y,Z],[x,z,X,Z]],
   [[x,y,Z],[X,y,Z],[x,y,z],[x,16-Z,X,16-z]]
  ],sides=[];
  for(const [i,name] of faces.entries()){
   const face=own(e.faces,name);
   if(!face?.texture)continue;
   const [A,B,D,def]=regions[i],corners=[A,B,B.map((q,j)=>q+D[j]-A[j]),D];
   const uv=face.uv??def,n=(face.rotation??0)/90;
   check(vec(uv,4,256)&&Number.isInteger(n)&&n>=0&&n<4);
   const src=lookup(face.texture),s=src.width/16,t=src.height/16;
   const coords=[uv[0]*s,uv[1]*t,(uv[2]-uv[0])*s,(uv[3]-uv[1])*t];
   sides.push({points:[corners[n],corners[(n+1)%4],corners[(n+3)%4]],normal:norm[i],src,uv:coords,lit:face.lit});
  }
  if(sides.length)parts.push({rot,origin:o,rescale:!!r.rescale,sides,partIndex});
 }
 check(parts.length||allowMesh);
 const right=display(m.display.thirdperson_righthand),left=m.display.thirdperson_lefthand?display(m.display.thirdperson_lefthand):right;
 return {id,parts,right,left,gui:display(m.display.gui),head:headDisplay(m.display.head)};
}
let active=null,restore=null;
// The workshop format contains only geometry, UVs and bounded transforms.
// A single separately supplied atlas replaces every texture reference.
const atlasCache=new WeakMap(),meshCache=new WeakMap();
C.atlasPixels=image=>{
 if(!atlasCache.has(image))atlasCache.set(image,C.readPixels(image));
 return atlasCache.get(image);
};
const flattenDisplay=d=>{
 const {rotation,translation,scale}=display(d);
 return [rotation,translation,scale];
};
C.javaGeometry=model=>{
 check(Array.isArray(model?.elements)&&model.elements.length&&model.elements.length<=96,'需要包含 1 到 96 个长方体的 Java 模型 JSON。请先展开父模型。');
 const used=new Set(),d=model.display||{};
 const blocks=model.elements.map(e=>{
  check(vec(e?.from,3,32)&&vec(e.to,3,32)&&e.faces);
  const r=e.rotation||{},origin=r.origin||[8,8,8],rot=['x','y','z'].map(k=>r[k]??0);
  if(r.angle!=null){const i=['x','y','z'].indexOf(r.axis);check(i>=0);rot[i]=r.angle}
  return [e.from,e.to,rot,origin,!!r.rescale,...faces.map(name=>{
   const f=own(e.faces,name);if(!f||f.texture==null)return null;
   let key=f.texture;check(typeof key==='string');
   for(let i=0;i<16&&key.startsWith('#');i++){
    const next=own(model.textures||{},key.slice(1));if(typeof next!=='string')break;
    key=next;
   }
   used.add(key);
   check(used.size<=1,'模型使用多张贴图。请先在建模软件中合并到一张图集。');
   const uv=f.uv;check(uv==null||vec(uv,4,64));
   return [...(uv||[]),f.rotation??0];
  })];
 });
 const right=flattenDisplay(d.thirdperson_righthand),head=headDisplay(d.head);
 return C.checkGeometry({blocks,right,left:d.thirdperson_lefthand?flattenDisplay(d.thirdperson_lefthand):right,...(head?{head:flattenDisplay(head)}:{})});
};
C.checkGeometry=data=>{
 const bb=data?.bb===1,meta={};
 const slot=i=>Number.isInteger(i)&&i>=0&&i<meta.surfaces.length;
 if(bb){
  check(Array.isArray(data.surfaces)&&data.surfaces.length>0&&data.surfaces.length<=32);
  meta.bb=1;
  if(data.front===180)meta.front=180;
  meta.surfaces=data.surfaces.map(({name,rect,lit,repeat})=>{
   check(typeof name==='string'&&name.length<=72&&vec(rect,4,1024)&&rect.every(v=>Number.isInteger(v)&&v>=0)&&typeof lit==='boolean');
   check(rect[2]>0&&rect[3]>0&&rect[0]+rect[2]<=1024&&rect[1]+rect[3]<=1024);
   if(repeat!=null)check(vec(repeat,2,8)&&repeat.every((x,i)=>Number.isInteger(x)&&x>0&&rect[2+i]%x===0));
   return {name,rect,lit,...(repeat?{repeat}:{})};
  });
  check(Array.isArray(data.triangles)&&data.triangles.length<=4096);
  for(const t of data.triangles)check(vec(t,16,32)&&slot(t[15])&&t.slice(9,15).every(x=>x>=0&&x<=16));
  meta.triangles=data.triangles;
 }
 check(Array.isArray(data?.blocks)&&(bb||data.blocks.length>0)&&data.blocks.length<=(bb?1024:192),'无效的模型体素数量');
 let count=bb?meta.triangles.length:0;
 for(const b of data.blocks){
  check(Array.isArray(b)&&b.length===11&&vec(b[0],3,32)&&vec(b[1],3,32)&&vec(b[2],3,360)&&vec(b[3],3,32)&&typeof b[4]==='boolean');
  for(const p of [b[0],b[1],b[3]])check(p.every(v=>v>=-16&&v<=32));
  for(const face of b.slice(5))if(face!==null){
   if(bb)check(vec(face,6,270)&&face.slice(0,4).every(x=>x>=0&&x<=16)&&[0,90,180,270].includes(face[4])&&slot(face[5]));
   else check(Array.isArray(face)&&(face.length===1||face.length===5)&&vec(face.slice(0,-1),face.length-1,64)&&[0,90,180,270].includes(face.at(-1)));
   count++;
  }
 }
 check(count>0,'模型至少要有一个可见面。');
 if(data.rig!=null){
  const {bones,boxes,tris,base}=data.rig,depth=[];
  check(Array.isArray(bones)&&bones.length>0&&bones.length<=4096&&Number.isFinite(base)&&Math.abs(base)<=32,'无效的骨骼数据');
  for(const [i,b] of bones.entries()){
   check(typeof b?.name==='string'&&b.name.length<=64&&Number.isInteger(b.parent)&&b.parent>=-1&&b.parent<i&&
    vec(b.pivot,3,1024)&&vec(b.bind,3,360)&&vec(b.angles,3,180)&&(b.offset===undefined||vec(b.offset,3,32)),'无效的骨骼、偏移或旋转角度');
   depth[i]=b.parent<0?1:depth[b.parent]+1;check(depth[i]<=48,'骨骼层级过深');
  }
  const owners=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(i=>Number.isInteger(i)&&i>=-1&&i<bones.length);
  check(owners(boxes,data.blocks.length)&&owners(tris,meta.triangles?.length||0),'骨骼与模型表面不匹配');
  meta.rig={bones,boxes,tris,base};
  if(data.rig.weights!=null){
   const {weights}=data.rig;
   const valid=w=>{
    if(!Array.isArray(w)||w.length>8||w.length%2)return false;
    let sum=0;
    for(let i=0;i<w.length;i+=2){
     if(!Number.isInteger(w[i])||w[i]<0||w[i]>=bones.length||!Number.isFinite(w[i+1])||w[i+1]<0)return false;
     sum+=w[i+1];
    }
    return !w.length||Math.abs(sum-1)<.00001;
   };
   check(Array.isArray(weights)&&weights.length===tris.length&&weights.every(w=>w===null||Array.isArray(w)&&w.length===3&&w.every(valid)),'无效的骨骼权重');
   meta.rig.weights=weights;
  }
 }
 for(const t of [data.right,data.left]){
  check(Array.isArray(t)&&t.length===3&&vec(t[0],3,360)&&vec(t[1],3,16)&&vec(t[2],3,2));
 }
 if(data.head!=null){
  const t=data.head;
  check(Array.isArray(t)&&t.length===3&&vec(t[0],3,360)&&vec(t[1],3,80)&&vec(t[2],3,4));
 }
 return {blocks:data.blocks,right:data.right,left:data.left,...(data.head?{head:data.head}:{}),...meta};
};
C.atlasModel=(geometry,file)=>{
 const img=C.images.get(file);
 if(geometry?.bb===1)check(img&&img.width<=1024&&img.height<=1024,'模型贴图尺寸无效');
 else check(img&&img.width<=512&&img.height<=512,'模型需要 512 像素以内的单张图集。');
 // Pose offsets are applied after decoding; changing a joint must not
 // parse the texture or rebuild the neutral geometry for each pointer move.
 const hash=JSON.stringify(geometry.rig?{...geometry,rig:undefined}:geometry),cached=meshCache.get(img);
 if(cached?.hash===hash)return cached.model;
 const {blocks,right,left,head,triangles,surfaces}=C.checkGeometry(geometry),src=C.atlasPixels(img);
 for(const {rect:[x,y,w,h]} of surfaces||[])check(x+w<=img.width&&y+h<=img.height,'模型贴图尺寸无效');
 const hand=([rotation,translation,scale])=>({rotation,translation,scale});
 const m={display:{thirdperson_righthand:hand(right),thirdperson_lefthand:hand(left),head:head&&hand(head)},
  elements:blocks.map(([from,to,[x,y,z],origin,rescale,...uv])=>{
   const side={};
   for(const [i,f] of uv.entries())if(f)side[faces[i]]={texture:'#atlas',rotation:f.length===1?f[0]:f[4],uv:f.length>=5?f.slice(0,4):undefined,lit:surfaces?.[f[5]]?.lit};
   return {from,to,rotation:{x,y,z,origin,rescale},faces:side};
  })};
 const model=buildElements(m,file,()=>src,triangles?.length);
 if(surfaces){
  model.bb=true;
  model.mesh=triangles.map(t=>{
   const a=t.slice(0,3),b=t.slice(3,6),c=t.slice(6,9);
   const [x,y,z]=b.map((v,i)=>v-a[i]),[X,Y,Z]=c.map((v,i)=>v-a[i]);
   const normal=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];
   const [u,v,U,V,P,Q]=t.slice(9,15).map((q,i)=>q*(i%2?src.height:src.width)/16);
   return {a,b,c,normal,src,triUV:[u,v,U-u,V-v,P-u,Q-v],lit:surfaces[t[15]].lit};
  });
 }
 meshCache.set(img,{hash,model});return model;
};
C.atlasImage=(d,width,light=C.defaultLight)=>{
 const a=Object.assign(C.blankActor('model','模型'),{modelOnly:true,unit:true,pose:'calm',right:d.file,yaw:d.modelYaw,pitch:d.modelPitch,roll:d.modelRoll});
 a.hands.right.cuboids=d.cuboids;
 // Keep the long edge of an unusually large model inside the raster budget.
 const bound=Math.max(16,...d.cuboids.blocks.flatMap(b=>[...b[0],...b[1]].map(v=>Math.abs(v-8)*2)));
 const nominal=C.clamp(width*32/bound,100,1250);
 return C.actorRender(a,nominal,{...light,skipProjection:true}).img;
};
C.modelLibrary=()=>active;
C.modelData=id=>active?.models.get(id);
C.modelArchiveReady=async()=>{
 if(active)return active;
 if(!restore)restore=(async()=>{
  const saved=await C.modelArchive(); // Private to this editor profile.
  if(!saved)return null;
  const lib=await C.readModelPack(saved.file||saved);
  lib.auto=!!saved.auto;
  return active||=lib;
 })().catch(()=>null);
 return restore;
};
C.loadModel=async(id,pack=active)=>{
 if(!pack)pack=await C.modelArchiveReady();
 check(pack&&C.validLocalModel(id)&&pack.index.has(id),'当前资源包缺少 '+C.modelName(id));
 if(pack.models.has(id))return pack.models.get(id);
 if(!pack.pending.has(id)){
  const job=compile(pack,id).then(model=>{
   pack.models.set(id,model);
   return model;
  }).catch(err=>{pack.failures.add(id);throw err}).finally(()=>pack.pending.delete(id));
  pack.pending.set(id,job);
 }
 return pack.pending.get(id);
};
// A project carries paths and wrist settings only. No pack bytes go into
// shareable projects, templates, telemetry or release artifacts.
C.useModelLibrary=async pack=>{
 await C.modelArchive(pack?{file:pack.file,auto:!!pack.auto}:null);
 active=pack;restore=Promise.resolve(pack);
 C.resetRigCache();
};
C.missingModels=(state,part='')=>{
 const actors=state.actors.filter(a=>!part||a.visible&&(part==='cover'||part==='people'||part===a.id));
 return [...new Set(actors.flatMap(a=>[a.right,a.left,a.headItem?.key]).filter(key=>C.isLocalModel(key)&&!C.modelData(key)))];
};

// Per-template art direction. These are public model identifiers and
// relative poses. The original server pack is not part of the app.
const fits={
 T046:[
  {id:'hero',key:'poseidon_trident/normal/default',view:[-24,-25,1],gear:{scale:106,tint:'#43ffff',ownTint:true,glint:true,shine:10,brightness:129,halo:51,z:0.76,y:0.34}},
  {id:'actor2',key:'shadow_blade/normal',view:[-39,-29,3],gear:{scale:108,tint:'#79ad30',ownTint:true,glint:true,shine:49,brightness:84,halo:36,y:0.48,z:1.21}},
  {id:'actor3',key:'ender_bow/normal/default',view:[-45,1,-2],gear:{scale:96,tint:'#f800ea',ownTint:true,glint:true,shine:89,brightness:114,halo:76,x:0.61,y:0.48,z:1.45},approx:true}
 ],
 T085:[
  {id:'actor2',key:'midas_sword/normal',view:[1,77,-4],gear:{scale:109,tint:'#ff9f07',ownTint:true,glint:true,shine:6,brightness:79,halo:53,z:1.28}}
 ],
 T094:[
  {id:'hero',key:'midas_sword/normal',view:[8,-32,-2],gear:{scale:90,brightness:130,z:0.75,y:0.32}}
 ]
};
C.hasModelFit=ref=>Object.hasOwn(fits,ref);
C.modelMatches=state=>(own(fits,state.ref)||[]).flatMap(match=>{
 const actor=state.actors.find(v=>v.id===match.id);
 return actor?[{...match,actor,key:hop+match.key}]:[];
});
C.resolveMatches=async state=>{
 const lib=await C.modelArchiveReady();
 if(!lib?.hoplite)return [];
 const matches=C.modelMatches(state);
 await Promise.all(matches.map(m=>C.loadModel(m.key,lib).catch(()=>null)));
 return matches.filter(m=>C.modelData(m.key));
};
C.applyMatches=matches=>{
 for(const {actor,key,view,gear} of matches){
  actor.right=key;
  const [pitch,yaw,roll]=C.wristRotation(actor,'right',view);
  actor.hands.right=C.handSettings({...gear,pitch,yaw,roll,auto:false});
 }
};
// A template can shed its optional server models without rebuilding
// the scene or undoing the user's edits to the other hand and layers.
C.restoreVanillaHands=state=>{
 const used=C.modelMatches(state).filter(m=>m.actor.right===m.key);
 if(!used.length)return 0;
 const original=C.template(state.ref);
 for(const {actor} of used){
  const source=original.actors.find(a=>a.id===actor.id);
  actor.right=source.right;
  actor.hands.right=source.hands.right;
 }
 return used.length;
};
C.preferLocalModels=async state=>{
 if(!own(fits,state.ref))return;
 const lib=await C.modelArchiveReady();
 if(!lib?.auto)return;
 C.applyMatches(await C.resolveMatches(state));
};

// Build in Java model space first. Each normalized UV rectangle follows
// its own face, including flipped UVs and quarter turns. GUI transforms
// are used only for the library. The actor uses the wrist transform.
C.emitLocalModel=({model,side,at,fn,addFace,extrude,style,s,icon,depth=1,rig})=>{
 const left=side==='left';
 if(model.sprite){
  const orient=fn(model.handheld?55:88,left?24:-24,0);
  const frame=icon?p=>at(p):p=>at(orient(p));
  extrude(frame,model.sprite,addFace,style,icon?16:(model.handheld?14:10)*s,icon?.5:model.handheld?.25:.5,icon?.5:.75,.85*s*depth);
  return;
 }
 const display=icon?model.gui:model[side],{rotation,scale,translation}=display;
 // ItemTransform applies Z first, followed by Y then X. In the left
 // hand Java changes the sign of X translation and Y/Z rotations.
 const sign=left&&!icon?-1:1;
 const zRot=fn(0,0,rotation[2]*sign),yRot=fn(0,rotation[1]*sign,0),xRot=fn(rotation[0],0,0);
 const lift=fn(90,0,0);
 const mount=p=>{
  const v=xRot(yRot(zRot(p.map((q,i)=>(q-8)*scale[i]))));
  const q=v.map((n,i)=>(n+translation[i]*(i===0?sign:1))*s);
  return at(icon?q:lift(q));
 };
 C.emitElementFaces(model,mount,fn,addFace,style,rig);
};
C.emitElementFaces=(model,mount,fn,addFace,style,rig)=>{
 const posed=rig?.bones.some(b=>b.angles.some(Boolean)||b.offset?.some(Boolean))?C.modelFrames(rig):null;
 const attach=index=>posed?.[index]?.transform;
 const surface=lit=>model.bb?{...style,model:true,bb:true,repeat:true,luminous:lit?80:0}:{...style,model:true};
 for(const part of model.parts){
  const {rot,origin,rescale}=part,rotate=fn(...rot),joint=posed&&attach(rig.boxes[part.partIndex]);
  const factor=rescale?Math.min(2,1/Math.max(.5,Math.cos(Math.hypot(...rot)*Math.PI/180))):1;
  const transform=p=>{
   const v=rotate(p.map((x,i)=>x-origin[i]));
   const local=v.map((x,i)=>x*(rot[i]?1:factor)+origin[i]);
   return mount(joint?joint(local):local);
  };
  for(const {points,normal,src,uv,lit} of part.sides){
   const options=surface(lit);
   if(rig)options.rigBone=rig.boxes[part.partIndex];
   addFace(transform,...points,src,uv,normal,options);
  }
 }
 for(const [i,{a,b,c,normal,src,triUV,lit}] of (model.mesh||[]).entries()){
  const options={...surface(lit),triangle:true,triUV,twoSided:true};
  if(rig){options.rigBone=rig.tris[i];options.rigWeights=rig.weights?.[i]}
  const weights=posed&&options.rigWeights;
  if(weights){
   const [p,q,r]=[a,b,c].map((v,j)=>{
    const pairs=weights[j],out=v.slice();
    for(let k=0;k<pairs.length;k+=2){
     const moved=attach(pairs[k])?.(v);
     if(moved)for(let n=0;n<3;n++)out[n]+=(moved[n]-v[n])*pairs[k+1];
    }
    return out;
   });
   const [x,y,z]=q.map((v,k)=>v-p[k]),[X,Y,Z]=r.map((v,k)=>v-p[k]);
   const n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];
   addFace(mount,p,q,r,src,[0,0,src.width,src.height],n,options);
   continue;
  }
  const joint=posed&&attach(rig.tris[i]);
  addFace(joint?p=>mount(joint(p)):mount,a,b,c,src,[0,0,src.width,src.height],normal,options);
 }
};
C.modelPreview=async id=>{
 const model=await C.loadModel(id);
 if(model.sprite)return model.sprite.image;
 const a=Object.assign(C.blankActor('preview','模型','steve'),{modelOnly:true,pose:'calm',unit:true,yaw:0,pitch:0,roll:0,right:id});
 return C.actorRender(a,116,{...C.defaultLight,skipProjection:true}).img;
};
})();
