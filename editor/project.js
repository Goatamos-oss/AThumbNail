(() => {
'use strict';
const C=window.CoverStudio;
const originals=new Map();
const check=(test,reason='工程数据不完整或格式不兼容')=>{if(!test)throw Error(reason)};
C.registerImage=async(uri,role='background')=>{
 check(typeof uri==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(uri),'需要 PNG、JPG 或 WebP 图片');
 check(uri.length<44500000,'单张图片请选 32 MB 以内');
 const im=await C.loadImage(uri);
 check(im.width*im.height<=33554432&&im.width<16385&&im.height<16385,'图片尺寸过大，请换一张较小的图');
 if(role==='skin')check(uri.startsWith('data:image/png;')&&im.width%64===0&&(im.width===im.height||im.width===im.height*2)&&im.width<=1024,'请输入 64×64 或 64×32 的 Java 版 PNG 皮肤，也支持等比高清图');
 if(role==='armor')check(im.width%64===0&&im.width===im.height*2&&im.width<=1024,'盔甲需要 64×32 或等比例的 Java 版装备贴图');
 const id='file-'+C.uid();originals.set(id,uri);C.images.set(id,im);return id;
};
C.imageFile=async(file,role)=>{
 check(file?.size&&file.size<32*1024*1024,'文件为空或超过 32 MB');
 return C.registerImage(await C.fileString(file),role);
};
C.discardImage=id=>{originals.delete(id);C.removeImage(id)};
C.filename=str=>String(str||'AThumbNail').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().slice(0,70)||'AThumbNail';
C.download=(blob,name)=>{
 const a=document.createElement('a'),url=URL.createObjectURL(blob);
 a.href=url;a.download=C.filename(name);a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
};
C.toBlob=(canvas,type='image/png',quality=.96)=>new Promise((yes,no)=>canvas.toBlob(blob=>blob?yes(blob):no(Error('导出图片失败，请降低输出尺寸重试')),type,quality));
C.exportCanvas=(state,bg,width,part='cover')=>{
 const canvas=C.canvas(width,Math.round(width*9/16));
 if(part==='background'){
  const s={...state,actors:[],army:{...state.army,show:false},labels:[],fx:[],light:{...state.light,vignette:0,bloom:0,saturation:100,contrast:100}};
  C.drawCover(canvas,s,bg,width);
 }else if(part==='people'){
  const s={...state,labels:[],fx:[],army:{...state.army,show:false},light:{...state.light,vignette:0,bloom:0,saturation:100,contrast:100}};
  const g=canvas.getContext('2d');
  for(const a of [...s.actors].filter(a=>a.visible).sort((a,b)=>a.y-b.y)){
   const solo=C.canvas(width,canvas.height);
   C.drawCover(solo,s,bg,width,a.id);g.drawImage(solo,0,0);
  }
 }else C.drawCover(canvas,state,bg,width,part==='cover'?'':part);
 return canvas;
};
function references(s){
 const roles=new Map();
 const file=(id,type)=>{if(typeof id==='string'&&id.startsWith('file-'))roles.set(id,type)};
 file(s.background.file,'background');
 for(const a of s.actors){
  file(a.skin,'skin');file(a.right,'item');file(a.left,'item');
  Object.values(a.armor).forEach(k=>file(k,'armor'));
 }
 for(const l of s.labels)file(l.file,'label');
 file(s.army.skin,'skin');file(s.army.item,'item');file(s.army.left,'item');
 for(const id of [...s.army.skins||[],...s.army.customSkins||[]])file(id,'skin');
 return roles;
}
C.releaseUnused=states=>{
 const keep=new Set(states.flatMap(s=>Array.from(references(s).keys())));
 for(const id of originals.keys())if(!keep.has(id))C.discardImage(id);
};
C.serialise=(state,full=false)=>{
 const files=Object.create(null);
 for(const id of references(state).keys()){
  check(originals.has(id),'工程缺少已导入的图片');files[id]=originals.get(id);
 }
 const custom=C.pack.custom;
 return {format:'athumbnail',version:1,project:state,files,pack:C.pack.version,
  custom:full&&custom?{name:custom.name,assets:custom.assets}:null,
  customName:custom?.name||''};
};
function validate(s){
 check(s.version===1&&typeof s.name==='string'&&s.name.length<130);
 check(Array.isArray(s.actors)&&s.actors.length<=32&&Array.isArray(s.labels)&&s.labels.length<=120&&Array.isArray(s.fx)&&s.fx.length<=24);
 const safeID=k=>typeof k==='string'&&/^[\w-]{1,52}$/.test(k);
 const color=k=>typeof k==='string'&&/^#[0-9a-f]{6}$/i.test(k);
 const range=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
 const rect=q=>range(q.x,-4096,4096)&&range(q.y,-4096,4096);
 const limits=(obj,checks)=>{
  for(const [k,[lo,hi]] of Object.entries(checks))if(obj[k]!=null)check(range(obj[k],lo,hi));
 };
 if(s.duel)C.checkDuel(s.duel,check,range,color);
 if(s.ref)check(typeof s.ref==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(s.ref));
 const keys=new Set(['army','bg']);
 const id=k=>{check(safeID(k)&&!keys.has(k));keys.add(k)};
 function guard(obj,depth=0){
  check(depth<=9);
  for(const [k,v] of Object.entries(obj)){
   check(!['__proto__','prototype','constructor'].includes(k));
   if(typeof v==='string')check(v.length<=260&&!v.includes('<')&&!v.includes('>'),'字段过长或包含不支持的符号');
   else if(typeof v==='number')check(range(v,-100000,100000));
   else if(v&&typeof v==='object')guard(v,depth+1);
   else check(v==null||typeof v==='boolean');
  }
 }
 guard(s);
 for(const obj of [...s.actors,s.army,...s.labels]){
  const m=obj?.mask;if(m==null)continue;
  check(['edge','polygon'].includes(m.mode)&&typeof m.enabled==='boolean'&&typeof m.invert==='boolean','蒙版格式有误');
  check(Array.isArray(m.points)&&m.points.length>=(m.mode==='polygon'?3:2)&&m.points.length<=96,'蒙版点数无效');
  for(const [i,p] of m.points.entries()){
   check(Array.isArray(p)&&p.length===2&&range(p[0],0,1280)&&range(p[1],0,720),'蒙版坐标无效');
   if(m.mode==='edge'&&i)check(p[0]>=m.points[i-1][0]);
  }
 }
 for(const a of s.actors){
  id(a.id);if(a.lane)check(['left','right'].includes(a.lane));check(rect(a)&&range(a.size,30,1800)&&range(a.itemScale,20,300)&&range(a.outline,0,32));
  check(typeof a.name==='string'&&typeof a.skin==='string'&&typeof a.left==='string'&&typeof a.right==='string'&&color(a.metal)&&Object.hasOwn(C.poseById,a.pose));
  check(a.armor&&Object.keys(C.gearSlots).every(k=>typeof a.armor[k]==='string'));
  limits(a,{pitch:[-180,180],yaw:[-720,720],roll:[-360,360],rotation:[-360,360],perspective:[0,100],lensShift:[-40,40],
   rimWidth:[0,40],rimSoft:[0,100],rimWrap:[0,100],shadow:[0,180],strokeSoft:[0,64],strokeOpacity:[0,100],exposure:[0,300],contrast:[40,190],saturation:[0,300],glintAmount:[0,250],glintDetail:[0,100],glintWash:[0,100]});
  if(a.hands)for(const side of ['right','left']){
   const h=a.hands[side];check(h&&range(h.scale,20,300)&&['x','y','z'].every(k=>range(h[k],-16,16)));
   check(['pitch','yaw','roll'].every(k=>range(h[k],-360,360))&&(h.shine==null||range(h.shine,0,250)));
   if(h.tint!=null)check(color(h.tint));
   if(h.auto!=null)check(typeof h.auto==='boolean');
   limits(h,{brightness:[0,260],halo:[0,160],profileWidth:[40,150]});
  }
  const material=id=>typeof id==='string'&&(Object.hasOwn(C.trimColors,id)||color(id));
  if(a.trim!=null)check(Object.hasOwn(C.trimStyles,a.trim));
  if(a.trimColor!=null)check(material(a.trimColor));
  if(a.shieldText!=null)check(typeof a.shieldText==='string'&&a.shieldText.length<=3);
  if(a.glintFaces!=null)check(['all','back','edges'].includes(a.glintFaces));
  if(a.facing!=null)check(['fixed','point'].includes(a.facing));
  if(a.facing==='point')check(range(a.targetX,-100000,100000)&&range(a.targetY,-100000,100000));
  if(a.trims)for(const [part,data] of Object.entries(a.trims)){
   check(Object.hasOwn(C.gearSlots,part)&&data&&(data.trim==='inherit'||Object.hasOwn(C.trimStyles,data.trim)));
   check((data.trimColor==='inherit'||material(data.trimColor))&&(!data.glint||['inherit','on','off'].includes(data.glint)));
  }
  for(const k of ['shield','shieldInk','glintColor','stroke','rimColor'])if(a[k])check(color(a[k]));
  for(const [key,v] of Object.entries(a.angles))check(Object.hasOwn(C.joints,key)&&Array.isArray(v)&&v.length===3&&v.every(n=>range(n,-360,360)));
 }
 for(const l of [...s.labels,...s.fx]){
  id(l.uid);check(rect(l)&&range(l.width,1,3600)&&range(l.opacity,0,100)&&range(l.angle,-360,360));
  check(color(l.color)&&(!l.edge||color(l.edge))&&(!l.bracket||color(l.bracket)));
  if(s.fx.includes(l))check(Object.hasOwn(C.fxById,l.id));
  else{
   check(Object.hasOwn(C.byLabel,l.id)||l.id==='file'&&typeof l.file==='string'&&l.file.startsWith('file-'),'所选工程的元素版本不可用');
   if(l.id==='platform'){
    check(C.platformBlocks.includes(l.block)&&typeof l.bind==='string');
    for(const [k,n] of Object.entries(C.platformLimits))check(Number.isInteger(l[k])&&range(l[k],1,n));
    limits(l,{standU:[0,1],standV:[0,1],blockScale:[.001,5000]});
    check(range(l.azimuth,0,89)&&range(l.tilt,-65,75)&&range(l.convergence,0,70)&&range(l.brightness,20,190));
   }
   if(l.cols!=null||l.rows!=null)check(Number.isInteger(l.cols)&&Number.isInteger(l.rows)&&range(l.cols,1,20)&&range(l.rows,1,12));
   if(l.inventory!=null)check(Object.hasOwn(C.inventoryTypes,l.inventory)&&range(l.amount,1,64)&&(!l.slot||range(l.slot,1,9)));
   if(l.border!=null)check(range(l.border,0,70));
   if(l.path)check(typeof l.path==='string'&&l.path===C.byLabel[l.id]?.path);
   check(!l.slant||range(l.slant,-1,1));
  }
 }
 const b=s.background,c=s.army;
 check(['plate','scene','world','image','empty'].includes(b.kind)&&range(b.zoom,100,300)&&range(b.blur,0,40));
 limits(b,{detail:[0,100],night:[0,100],skyX:[-1280,2560],snow:[0,100]});
 if(b.skyColor!=null)check(color(b.skyColor));
 if(b.keptFeet!=null){
  check(typeof b.keptFeet==='object'&&!Array.isArray(b.keptFeet));
  for(const [id,drop] of Object.entries(b.keptFeet))check(s.actors.some(a=>a.id===id)&&range(drop,0,102));
 }
 if(b.kind==='plate')check(C.plateByRef[b.ref],'本机缺少工程引用的背景 '+b.ref);
 else if(b.kind!=='empty')check(typeof b.file==='string'&&b.file.startsWith('file-'));
 check(c&&rect(c)&&Number.isInteger(c.rows)&&Number.isInteger(c.columns)&&range(c.rows,1,120)&&range(c.columns,1,180)&&range(c.size,8,280)&&Object.hasOwn(C.poseById,c.pose));
 for(const pool of [c.skins,c.customSkins])if(pool)check(Array.isArray(pool)&&pool.length<=24&&pool.every(id=>typeof id==='string'));
 if(c.angles)for(const [key,v] of Object.entries(c.angles))check(Object.hasOwn(C.joints,key)&&Array.isArray(v)&&v.length===3&&v.every(n=>range(n,-360,360)));
 for(const key of ['blockRows','blockCols'])if(c[key]!=null)check(Number.isInteger(c[key])&&range(c[key],1,180));
 if(c.shieldText!=null)check(typeof c.shieldText==='string'&&c.shieldText.length<=3);
 if(c.facing)check(['fixed','point','actor'].includes(c.facing));
 if(c.shape)check(['blocks','ranks','crowd','arc','grid','audience'].includes(c.shape));
 if(c.secondArmor!=null)check(['same','tint','none',...Object.keys(C.armors)].includes(c.secondArmor));
 limits(c,{bank:[-400,400],sideDepth:[-40,40],lookUp:[-75,75],scatter:[0,100],direction:[-720,720],targetX:[-4096,4096],targetY:[-4096,4096],top:[-3000,4096],bottom:[-3000,4096],
  pitch:[-90,90],lean:[-45,45],variation:[0,180],depthGap:[0,96],depthCurve:[65,250],farScale:[25,140],visor:[0,100],lowerShade:[0,100],spread:[0,400],perspective:[0,100],cast:[0,100],shieldTurn:[-180,180]});
 if(s.light.source)check(['sun','point'].includes(s.light.source));
 if(s.light.shadowMode)check(['cast','round','contact','none'].includes(s.light.shadowMode));
 limits(s.light,{angle:[-720,720],elevation:[-180,180],shadowLength:[0,300],shadowDepth:[0,120],shadowSoft:[0,80],
  lightX:[-4096,4096],lightY:[-4096,4096],lightZ:[-4096,4096],key:[0,350],ambient:[0,300],bounce:[0,200],skyReflection:[0,150]});
 for(const v of [s.light.fill,s.light.shadowColor,c.shield,c.shieldInk])if(v)check(color(v));
 check(color(s.light.tint));
}
C.restore=async data=>{
 check(['athumbnail','cutecube-cover'].includes(data?.format)&&data.version===1&&data.project,'请选择 AThumbNail 工程文件 .athumb');
 const s=structuredClone(data.project);
 validate(s);
 // Retired procedural scenes still carry the original full-size raster.
 // Keep it as a normal background without offering an invalid camera.
 if(s.background.kind==='scene'&&!Object.hasOwn(C.sceneById,s.background.scene)){
  s.background.kind='image';delete s.background.scene;delete s.background.view;
 }
 // Fill new controls alongside a v1 draft without replacing any saved layout,
 // imported texture, player name, joint override or existing hand assignment.
 s.light={...C.lightDefaults,...s.light};
 s.background={...C.backdropDefaults(),...s.background};
 for(const a of s.actors){
  if((s.renderVersion||1)<3&&a.hands){
   for(const hand of Object.values(a.hands))hand.auto??=false;
  }
  C.ensureActor(a);
  C.syncActorFacing(a);
  // Older versions stored a spare material even on slots that inherited
  // both properties. It was never rendered, so don't turn it into an override.
  if((s.renderVersion||1)<4)for(const t of Object.values(a.trims)){
   if(t.trim==='inherit')t.trimColor='inherit';
  }
 }
 if(s.army.shape==='grid')s.army.shape='ranks';
 if(!s.army.skins)s.army.skins=[s.army.skin||'sol'];
 s.army={...C.newCrowd(),...s.army,direction:C.turn(s.army.direction||0)};
 s.renderVersion=4;
 const remap=new Map();
 try{
  for(const [old,role] of references(s)){
   check(Object.hasOwn(data.files,old),'工程缺少图片');
   remap.set(old,await C.registerImage(data.files[old],role));
  }
  const resolve=(obj,field)=>{if(remap.has(obj[field]))obj[field]=remap.get(obj[field])};
  for(const a of s.actors){for(const k of ['skin','right','left'])resolve(a,k);for(const k in a.armor)resolve(a.armor,k)}
  for(const l of s.labels)resolve(l,'file');
  resolve(s.background,'file');resolve(s.army,'skin');resolve(s.army,'item');resolve(s.army,'left');
  for(const key of ['skins','customSkins'])if(s.army[key])s.army[key]=s.army[key].map(id=>remap.get(id)||id);
  const version=Object.hasOwn(C.local.packs,data.pack)?data.pack:C.local.defaultVersion;
  if(data.custom){
   const {assets,name}=data.custom;check(typeof name==='string'&&name.length<260&&Object.keys(assets).length<5801);
   for(const [k,v] of Object.entries(assets))check(/^[a-z0-9_]+(?:\/[a-z0-9_]+)+$/.test(k)&&v.length<5800000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v));
  }
  if(version!==C.pack.version||data.custom||C.pack.custom)await C.selectPack(version,data.custom||null);
  await C.prepareActors(s);return s;
 }catch(e){for(const id of remap.values()){originals.delete(id);C.removeImage(id)}throw e}
};
let db;
const database=()=>db||(db=new Promise((resolve,reject)=>{
 const r=indexedDB.open('athumbnail-projects',1);
 r.onupgradeneeded=()=>{r.result.createObjectStore('work')};
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
}));
async function stored(key,value){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('work',value===undefined?'readonly':'readwrite'),store=tx.objectStore('work');
  const req=value===undefined?store.get(key):store.put(value,key);
  tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('无法持久保存'));
 });
}
C.offlineOriginals=value=>stored('reference-proofs-v1',value);
C.draft=value=>stored('draft',value);
C.skinHistory=value=>stored('player-skins',value);
})();
