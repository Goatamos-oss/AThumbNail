/* Convert local static meshes to the same editable texture atlas and
   triangle representation as the Blockbench importer. No WebGL required. */
(()=>{
'use strict';
const C=window.CoverStudio,T=ATMesh,MB=1024*1024;
const assert=(ok,msg='模型数据不完整或格式不支持')=>{if(!ok)throw Error(msg)};
const extensions=/\.(?:obj|fbx|glb|gltf|blend)$/i;
C.modelFile=f=>/\.bbmodel$/i.test(f.name)||extensions.test(f.name);
const basename=name=>{
 let value=String(name||'').split(/[?#]/)[0];
 try{value=decodeURIComponent(value)}catch{}
 return value.split(/[\\/]/).pop().normalize('NFC').toLowerCase();
};
const raster=/\.(png|webp|jpe?g)$/i;
const colorMap=(r,g,b)=>new T.Color(r,g,b).getStyle();
async function mtl(files){
 const out=new Map();
 for(const f of files.filter(f=>/\.mtl$/i.test(f.name))){
  assert(f.size<=4*MB,'MTL 文件过大');let m;
  for(const line of (await f.text()).split(/\r?\n/)){
   const [key,...args]=line.trim().split(/\s+/);
   if(key==='newmtl'){m={name:args.join(' ')};out.set(m.name,m)}
   if(!m)continue;
   if(key==='Kd'&&args.length>=3)m.color=colorMap(...args.slice(0,3).map(Number));
   if(key==='map_Kd')m.filename=args.join(' ').replace(/^(?:-\w+\s+(?:(?:on|off|[-.\d]+)\s+)+)+/i,'').replace(/^"|"$/g,'');
   if(key==='d')m.alpha=Number(args[0]);
  }
 }
 return out;
}
async function loadTree(file,bytes,assets,emit,warnings,signal){
 const manager=new T.LoadingManager(),urls=new Map(),owned=new Set();
 const type=file.name.split('.').pop().toLowerCase(),obj=type==='obj';
 let loading=false,done,notify;
 manager.onStart=()=>{loading=true};
 const ready=new Promise(resolve=>notify=resolve);
 manager.onLoad=()=>{done=true;notify()};
 manager.onError=()=>warnings.add('有外部贴图未找到，可在预览中补充。');
 manager.setURLModifier(url=>{
  if(/^data:(?:image\/(?:png|jpeg|webp)|application\/(?:octet-stream|gltf-buffer));base64,/i.test(url))return url;
  if(url.startsWith('blob:')){owned.add(url);return url}
  const name=basename(url),asset=assets.get(name);
  if(!asset||!/\.(?:bin|png|jpe?g|webp)$/i.test(name)){
   if(raster.test(name)){warnings.add('缺少外部贴图，请同时选择图片。');return 'data:image/png;base64,'}
   throw Error('请同时选择模型引用的 .bin 和贴图文件');
  }
  if(!urls.has(name)){const blob=URL.createObjectURL(asset);urls.set(name,blob);owned.add(blob)}
  return urls.get(name);
 });
 let tree;
 try{
  const overrides=obj?await mtl([...assets.values()]):new Map();
  if(obj){
   const text=new TextDecoder().decode(bytes);
   if(/^mtllib\s+/im.test(text)&&!overrides.size)warnings.add('未选择 MTL 材质，使用基础色。');
   tree=new T.OBJLoader(manager).parse(text);
  }else if(type==='fbx'){
   tree=new T.FBXLoader(manager).parse(bytes,'');
   if(loading&&!done)await ready;
  }else{
   const container=type==='glb',view=new DataView(bytes);
   if(container)assert(view.byteLength>=20&&view.getUint32(0,true)===0x46546c67&&view.getUint32(4,true)===2,'需要 GLB 2.0 文件');
   const json=JSON.parse(new TextDecoder().decode(container?new Uint8Array(bytes,20,view.getUint32(12,true)):new Uint8Array(bytes)));
   assert(json?.asset?.version?.startsWith('2.'),'需要 glTF 2.0 文件');
   for(const r of [...json.buffers||[],...json.images||[]])if(r.uri){
    assert(!/^(?:blob|javascript|https?|file):/i.test(r.uri),'仅支持内嵌数据和同时选择的本地附件。');
    if(!r.uri.startsWith('data:')&&raster.test(r.uri)&&!assets.has(basename(r.uri)))warnings.add('缺少外部贴图，请同时选择图片。');
   }
   const exts=json.extensionsRequired||[];
   assert(!exts.some(e=>/draco|meshopt|basisu/i.test(e)),'请导出不含 Draco、Meshopt 或 KTX2 压缩的模型。');
   assert((json.nodes?.length||0)<30000&&(json.accessors||[]).every(a=>Number.isSafeInteger(a.count)&&a.count>=0&&a.count<=1600000),'glTF 网格过大，请先简化。');
   tree=(await new T.GLTFLoader(manager).parseAsync(bytes,'')).scene;
  }
  signal?.throwIfAborted();
  assert(tree,'找不到模型场景');tree.updateMatrixWorld(true);
  const materials=new Map(),joints=[],seen=new Map();
  // Preserve the bind pose sampled by getVertexPosition. Bone transforms
  // act on that pose in the same world space as the imported vertices.
  const joint=(node,depth=0)=>{
   if(seen.has(node))return seen.get(node);
   if(!node||depth>=48||joints.length>=4096)return -1;
   let ancestor=node.parent;
   while(ancestor&&!ancestor.isBone)ancestor=ancestor.parent;
   const parent=ancestor?joint(ancestor,depth+1):-1;
   if(joints.length>=4096)return -1;
   const m=node.matrixWorld.elements,id=joints.length;
   const columns=[0,4,8].map(i=>{
    const n=Math.hypot(m[i],m[i+1],m[i+2])||1;
    return [m[i]/n,m[i+1]/n,m[i+2]/n];
   });
   const bind=C.modelIO.angles(([x,y,z])=>columns[0].map((v,i)=>x*v+y*columns[1][i]+z*columns[2][i]));
   joints.push({name:String(node.name||'Bone '+(id+1)).slice(0,64),parent,pivot:[m[12],m[13],m[14]],bind,angles:[0,0,0]});
   seen.set(node,id);return id;
  };
  tree.traverseVisible(mesh=>{
   if(!mesh.isMesh)return;
   const g=mesh.geometry,index=g.index,uv=g.getAttribute('uv'),pos=g.getAttribute('position');
   if(!pos)return;
   const groups=Array.isArray(mesh.material)?g.groups:[{start:0,count:index?.count??pos.count,materialIndex:0}];
   const instances=mesh.isInstancedMesh?mesh.count:1;
   assert(instances<=4096,'实例过多，请先合并模型');
   const ids=g.getAttribute('skinIndex'),weights=g.getAttribute('skinWeight');
   const order=mesh.isSkinnedMesh&&ids&&weights?mesh.skeleton.bones.map(node=>joint(node)):null;
   if(mesh.isSkinnedMesh)mesh.skeleton.update();
   const influences=k=>{
    const pairs=[];let sum=0;
    for(const field of ['getX','getY','getZ','getW']){
     const id=order[ids[field](k)],value=weights[field](k);
     if(id>=0&&value>0&&Number.isFinite(value)){pairs.push(id,value);sum+=value}
    }
    for(let i=1;i<pairs.length;i+=2)pairs[i]/=sum;
    return pairs;
   };
   for(let j=0;j<instances;j++){
    const transform=mesh.matrixWorld.clone();
    if(mesh.isInstancedMesh){const m=new T.Matrix4();mesh.getMatrixAt(j,m);transform.multiply(m)}
    for(const group of groups){
     const source=Array.isArray(mesh.material)?mesh.material[group.materialIndex]:mesh.material;
     if(!source||source.visible===false||source.opacity===0)continue;
     const map=source.map;map?.updateMatrix();
     if(!materials.has(source)){
      const mat=overrides.get(source.name)||{name:source.name||mesh.name,color:source.color?.getStyle(),alpha:source.opacity,image:map?.image};
      if(!map&&!mat.filename&&obj&&assets.size<6){
       const images=[...assets.values()].filter(f=>raster.test(f.name));
       if(!overrides.size&&images.length===1)mat.file=images[0];
      }
      materials.set(source,mat);
     }
     const mat=materials.get(source);
     const last=Math.min(group.start+group.count,index?.count??pos.count);
     for(let i=group.start;i+2<last;i+=3){
      const xyz=[],tex=[],skin=order?[]:null;
      for(let a=i;a<i+3;a++){
       const k=index?index.getX(a):a;
       assert(k>=0&&k<pos.count);
       xyz.push(mesh.getVertexPosition(k,new T.Vector3()).applyMatrix4(transform).toArray());
       if(order)skin.push(influences(k));
       const v=uv?new T.Vector2().fromBufferAttribute(uv,k):new T.Vector2(.5,.5);
       if(map)v.applyMatrix3(map.matrix);
       tex.push([v.x,map?.flipY===false?v.y:1-v.y]);
      }
      emit(mat,xyz,tex,skin);
     }
    }
   }
  });
  if(joints.length)return joints;
 }finally{for(const url of owned)URL.revokeObjectURL(url)}
}
function decimate(input,warnings){
 if(input.length<=4096)return input;
 // Collapse vertices within a 3D grid. Keep UVs per corner and material
 // boundaries separate, never discard a suffix of the triangle stream.
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
 for(const f of input)for(const p of f.xyz)for(let i=0;i<3;i++){
  lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);
 }
 const extent=Math.max(...hi.map((v,i)=>v-lo[i]));
 for(let steps=48;steps>=2;steps=Math.floor(steps*.72)){
  const out=[],cells=new Map(),seen=new Set(),unit=steps/extent;
  const key=p=>Math.round((p[0]-lo[0])*unit)*4096+Math.round((p[1]-lo[1])*unit)*64+Math.round((p[2]-lo[2])*unit);
  for(const face of input){
   const [a,b,c]=face.xyz.map(key);
   if(a===b||a===c||b===c)continue;
   const id=face.material.index+':'+[a,b,c].sort((x,y)=>x-y).join('/');
   if(seen.has(id))continue;
   seen.add(id);
   // Collapsed vertices must share their weights as well as their position.
   const verts=[a,b,c].map((k,j)=>{
    if(!cells.has(k))cells.set(k,{p:face.xyz[j],skin:face.skin?.[j]||[]});
    return cells.get(k);
   });
   out.push({...face,xyz:verts.map(v=>v.p),skin:face.skin?verts.map(v=>v.skin):null});
   if(out.length>4096)break;
  }
  if(out.length&&out.length<=4096){
   warnings.add('已简化网格 '+input.length+' → '+out.length+' 个三角面。');
   return out;
  }
 }
 throw Error('网格过密，请先在建模软件中减面。');
}
async function swatch(m,files){
 let image=m.image,missing=false;
 const file=m.file||files.get(basename(m.filename));
 if(file){
  try{image=await C.blockbenchTexture(file)}catch{missing=true}
 }else if(m.filename&&!image)missing=true;
 const w=image?.width||16,h=image?.height||16;
 assert(w*h<=4096*4096,'贴图像素过大，请缩小后再导入');
 const k=Math.min(1,1024/Math.max(w,h)),canvas=C.canvas(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));
 const g=canvas.getContext('2d');
 if(image)g.drawImage(image,0,0,canvas.width,canvas.height);
 else {g.fillStyle=m.color||'#b6bfcc';g.fillRect(0,0,w,h)}
 if(image&&m.color&&!['rgb(255,255,255)','#ffffff'].includes(m.color)){
  g.globalCompositeOperation='multiply';g.fillStyle=m.color;g.fillRect(0,0,canvas.width,canvas.height);
  g.globalCompositeOperation='destination-in';g.drawImage(image,0,0,canvas.width,canvas.height);
 }
 if(m.alpha>=0&&m.alpha<1){g.globalCompositeOperation='destination-in';g.fillStyle='rgba(0,0,0,'+m.alpha+')';g.fillRect(0,0,canvas.width,canvas.height)}
 return {image:canvas,name:basename(m.name||m.filename||'Material '+(m.index+1)).slice(0,70),lit:false,missing,w:1,h:1};
}
C.readMeshModel=async(file,companions=[],signal)=>{
 assert(extensions.test(file.name)&&file.size>0&&file.size<=64*MB,'请选择一个 64 MB 以内的模型文件');
 const warnings=new Set(),files=new Map(),materials=new Map(),faces=[];
 let bytes=file.size;
 for(const f of companions){
  if(f===file||!/\.(?:mtl|bin|png|jpg|jpeg|webp)$/i.test(f.name))continue;
  bytes+=f.size;const key=basename(f.name);
  assert(bytes<=144*MB&&files.size<128&&!files.has(key),'附件过多或文件名重复，请检查所选文件');
  files.set(key,f);
 }
 const emit=(material,xyz,uv,skin)=>{
  assert(faces.length<250000,'模型超过 25 万个三角面，请先简化');
  assert(xyz.every(p=>p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e10))&&uv.every(p=>p.every(Number.isFinite)));
  if(!materials.has(material)){material.index=materials.size;materials.set(material,material.index)}
  assert(materials.size<=32,'单个模型最多支持 32 个材质，请先合并材质');
  faces.push({material,xyz,uv,skin});
 };
 const input=await file.arrayBuffer();signal?.throwIfAborted();
 let joints;
 if(/\.blend$/i.test(file.name))C.readBlendMeshes(input,emit,warnings);
 else joints=await loadTree(file,input,files,emit,warnings,signal);
 assert(faces.length,'未找到可显示的静态三角面');
 const meshFaces=decimate(faces,warnings);
 const slots=[];
 for(const material of materials.keys()){
  signal?.throwIfAborted();slots.push(await swatch(material,files));
 }
 return {name:file.name.replace(/\.[^.]+$/,'').slice(0,72),format:file.name.split('.').pop().toUpperCase(),
  meshFaces,joints,slots,texture:i=>slots[i],warnings,front:0,clips:[],display:{}};
};
})();
