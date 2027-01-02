/* Public copies are projected through the workshop allowlist. Never serialize
   the private project, its history, its file store or local texture pack. */
(()=>{
'use strict';
const C=window.CoverStudio,W=C.workshop;
const lang=(cn,en)=>C.i18n?.english?en:cn;
const changeText={
 skin:['自定义皮肤换成 Steve / Alex','Custom skins → Steve / Alex'],
 photo:['图片换成同尺寸纯色图','Images → same-size solids'],
 art:['局部绘制已移除','Local paint removed'],
 prop:['本地装备或模型已替换','Local equipment or models replaced'],
 name:['绑定名牌换成默认名字','Linked name tags reset'],
 pack:['使用内置材质','Bundled textures only'],
 ref:['对照图与外部光影已移除','References and external lighting removed'],
 scene:['用示例场景预览，保留机位和布景','Sample world with the original shot and layout']
};
const forbidden=new Set(['file','files','originals','trace','player','cookies','packPath','pathOnDisk','localPath',
 'ownerToken','playerToken','customSkins','depthFile','paintFile','access_token','accessToken','refreshToken','custom','cuboids']);
const unsafe=/(?:^file-|(?:https?|file|blob|data|javascript):|[a-z]:[\\/]|\\\\|\/(?:home|Users|var|mnt|data)\/)/i;
function checkPublic(o){
 if(!o)return;
 if(typeof o==='string'&&unsafe.test(o))throw Error(lang('请先删除文字中的网址、本地路径或文件编号。','Remove links, private paths or local file references in the text.'));
 if(typeof o!=='object')return;
 for(const [key,v] of Object.entries(o)){
  if(forbidden.has(key))throw Error(lang('副本仍包含本机资源，请检查后再分享。','A local resource remains. Check the project before sharing.'));
  checkPublic(v);
 }
}
const builtin=id=>!C.isLocalModel(id)&&C.publicItem(id);
W.hasPrivateAssets=s=>!!(s.trace||s.look||C.pack.custom||s.background.view||C.imageReferences(s).size||
 s.actors.some(a=>[a.right,a.left,a.headItem?.key].some(k=>C.isLocalModel(k))));
W.publicPreview=async q=>{
 if(!C.pack.custom)return W.preview(q);
 // A user's private pack can override even an ordinary vanilla item. Only
 // render the sanitized recipe in a fresh document, never switch active packs.
 const frame=document.createElement('iframe');
 frame.hidden=true;
 frame.title=lang('内置材质预览','Bundled texture preview');
 const failed=()=>Error(lang('内置预览不可用，请切回原版材质再试。','Cannot prepare a clean preview. Choose the vanilla pack and retry.'));
 let timer;
 try{
  const loaded=new Promise((resolve,reject)=>{
   frame.onload=resolve;
   frame.onerror=()=>reject(failed());
   frame.src=new URL('index.html?public-copy=1',location.href).href;
   document.body.append(frame);
  });
  const result=async()=>{
   await loaded;
   const work=frame.contentWindow.CoverStudio?.workshop;
   if(!await work?.stockReady)throw failed();
   const image=await work.preview(structuredClone(q));
   const copy=C.canvas(image.width,image.height);
   copy.getContext('2d').drawImage(image,0,0);return copy;
  };
  return await Promise.race([result(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(failed()),45000)})]);
 }finally{clearTimeout(timer);frame.remove()}
};
W.publicCopy=(scene,title,caption='',source={})=>{
 const s=structuredClone(scene),counts={},swatches=[];
 const mark=k=>counts[k]=(counts[k]||0)+1;
 const skin=(id,slim=false)=>{
  if(C.skinStyles.some(item=>item.id===id))return id;
  mark('skin');return slim?'alex':'steve';
 };
 const swatch=(key,background=false)=>{
  const im=source.sizes?source.sizes.get(key):C.images.get(key);
  const p={w:im?.width,h:im?.height,color:background?'#243244':['#7facc5','#92baa4','#bd9c85','#908bbd'][swatches.length%4]};
  if(!C.validSwatch(p))throw Error(lang('找不到原图尺寸，请重新导入这张图片。','Missing image size. Reimport the original image.'));
  swatches.push(p);mark('photo');return p;
 };
 const b=s.background,c=s.army;
 if(source.custom??!!C.pack.custom)mark('pack');
 if(s.trace||s.look){mark('ref');delete s.trace;delete s.look}
 if(!['empty','plate'].includes(b.kind)||b.file||b.view){
  if(b.kind==='scene'||b.kind==='world'||b.view)mark('scene');
  const frame=C.capturePrintFrame(s);
  if(frame)s.frame=frame;
  const placeholder=b.file?swatch(b.file,true):{w:1280,h:720,color:'#243244'};
  s.background={kind:'empty',...C.backdropDefaults(),placeholder};
  if(frame){
   const v=b.view;
   s.background.stageLight=v?C.copyStageLight(v.match!==false&&v.render?.environment!==false?v.light:null)||{style:'manual'}:C.copyStageLight(b.stageLight);
  }
 }
 if(s.ref&&!Object.hasOwn(C.templateById,s.ref)&&!Object.hasOwn(C.plateByRef,s.ref))s.ref='';
 const tag=new Map();
 for(const a of s.actors){
  a.skin=skin(a.skin,a.slim);
  tag.set(a.id,a.skin==='alex'?'Alex':'Steve');
  if(a.paintFile){delete a.paintFile;mark('art')}
  if(a.cape?.startsWith('file-')){a.cape='none';mark('prop')}
  if(a.headItem&&(a.headItem.key?.startsWith('file-')||C.isLocalModel(a.headItem.key))){delete a.headItem;mark('prop')}
  for(const slot of Object.keys(a.armor)){
   if(!['none','tint'].includes(a.armor[slot])&&!Object.hasOwn(C.armors,a.armor[slot])){a.armor[slot]='none';mark('prop')}
  }
  for(const side of ['right','left']){
   if(!builtin(a[side])||a.hands?.[side]?.cuboids){a[side]='none';a.hands[side]=C.handSettings();mark('prop')}
  }
  delete a.player;
 }
 c.skin=skin(c.skin);
 if(c.skins)c.skins=c.skins.map(v=>skin(v));
 delete c.customSkins;
 for(const k of ['item','left'])if(!builtin(c[k])){c[k]='none';mark('prop')}
 for(const d of s.labels){
  if(d.paintFile){delete d.paintFile;mark('art')}
  if(d.riderSkin)d.riderSkin=skin(d.riderSkin);
  if(d.povSkin)d.povSkin=skin(d.povSkin,d.povSlim);
  if(d.playerName&&d.text){d.text=tag.get(d.bind)||'Steve';mark('name')}
  if(d.id==='file'||d.id==='atlas-model'){
   if(d.file){
    d.placeholder=swatch(d.file);
    if(d.panelSize)[d.placeholder.w,d.placeholder.h]=d.panelSize;
   }
   if(d.id==='atlas-model'){d.id='file';mark('prop')}
   for(const k of ['file','pixelArt','name','text','cuboids','resource'])delete d[k];
   const placed=s.frame?.anchors.some(a=>a.id===d.uid);
   for(const k of ['modelYaw','modelPitch','modelRoll'])if(!placed||!Number.isFinite(d[k]))delete d[k];
  }else if(d.id==='platform'&&d.file){delete d.file;mark('prop')}
  if(d.resource&&!builtin(d.resource)){
   d.resource=d.id==='first-person'?'item/diamond_sword':'block/stone';mark('prop');
  }
  for(const slot of d.gui?.slots||[])if(slot.resource&&!C.inventoryIcons.shareable(slot.resource)){slot.resource='';mark('prop')}
 }
 const recipe=W.create('template',title,caption,s);
 checkPublic(recipe);
 const changes=Object.keys(counts).map(k=>lang(...changeText[k])+' × '+counts[k]);
 return {recipe,changes,swatches};
};
// Reading a local .athumb for a post does not open the file as a workspace
// or apply the user's resource pack. Decode only sizes of referenced photos.
W.copyProject=async(file,title,caption='')=>{
 if(!(file instanceof Blob)||!file.size||file.size>128*1024*1024)throw Error(lang('请选择 128 MB 以内的工程。','Choose a project up to 128 MB.'));
 const data=JSON.parse((await file.text()).replace(/^\ufeff/,''));
 if(!['athumbnail','cutecube-cover'].includes(data?.format)||data.version!==1||!data.project)
  throw Error(lang('请选择 .athumb 工程。','Choose an .athumb project.'));
 const s=data.project;
 C.validateScene(s);
 const sizes=new Map(),ids=new Set([s.background.file,...s.labels.map(l=>l.file)]);
 for(const key of ids){
  if(!key)continue;
  const uri=Object.hasOwn(data.files||{},key)&&data.files[key];
  if(typeof uri!=='string'||uri.length>=44500000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(uri))
   throw Error(lang('工程中的图片无效。','Invalid embedded image.'));
  const im=new Image();
  im.src=uri;
  await im.decode();
  sizes.set(key,{width:im.naturalWidth,height:im.naturalHeight});
  im.removeAttribute('src');
 }
 return W.publicCopy(s,W.clean(title)||lang('封面模板','Cover template'),caption,{sizes,custom:!!data.custom});
};
})();
