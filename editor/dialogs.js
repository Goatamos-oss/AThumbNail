(() => {
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon,esc,btn,option,search,thumb,note,line,section,card}=A;
let timer,pickerRole='',itemMax=64;
const cleanText=(value,limit=52)=>value.replace(/[<>]/g,'').trim().slice(0,limit);
A.toast=(message,warn=false)=>{
 clearTimeout(timer);
 const t=$('toast');
 t.textContent=message;t.hidden=false;t.className=warn?'warn':'';
 timer=setTimeout(()=>{t.hidden=true},warn?6200:2800);
};
A.warn=issue=>{
 const msg=typeof issue==='string'?issue:issue.message||'操作没有完成，请重试';
 if(A.space&&$('find-status')){
  $('find-status').textContent=msg;A.toast(msg,true);return;
 }
 if($('modal').open){
  let note=$('dialog-error');
  if(!note){note=document.createElement('p');note.id='dialog-error';note.className='error';note.role='alert';$('modal-body').append(note)}
  note.textContent=msg;note.scrollIntoView({block:'nearest'});
 }else if(A.projectHome?.visible)A.projectHome.alert(msg);
 else A.toast(msg,true);
};
A.busy=message=>{
 $('busy').textContent=message;$('busy').hidden=!message;
 $('editor').inert=!!message;$('command').inert=!!message;$('host').inert=!!message;
};
function disposePanel(){
 const dispose=A.disposePanel;A.disposePanel=null;dispose?.();
}
// Replacing a focused slot or disabling the last Undo button can send
// keyboard events to body even though the draft dialog is still open.
A.draftKeys=(signal,handle)=>{
 const modal=$('modal');
 document.addEventListener('keydown',e=>{
  if(!modal.open||e.defaultPrevented||e.isComposing)return;
  if(modal.contains(e.target)||e.target===document.body&&!document.querySelector('dialog[open]:not(#modal)'))handle(e);
 },{signal});
};
A.modal=(title,body,buttons='',width=450)=>{
 disposePanel();A.stopFinder(!!A.space);const m=$('modal');
 m.style.width=width+'px';$('modal-name').textContent=title;$('modal-body').innerHTML=body;$('modal-body').scrollTop=0;
 $('modal-actions').innerHTML=buttons;
 if(!m.open)m.showModal();
 A.previews(m);
};
A.close=()=>{disposePanel();A.stopFinder($('modal').open&&!!A.space);$('modal').close();$('modal-body').replaceChildren();$('modal-actions').replaceChildren()};
$('modal').addEventListener('cancel',e=>{e.preventDefault();A.close()});
$('modal').addEventListener('click',e=>{if(e.target!==$('modal'))return;const r=$('modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)A.close()});
A.pick=(accept,run,opts={})=>{
 const input=$('file');input.value='';input.accept=accept;input.multiple=!!opts.multiple;input.webkitdirectory=!!opts.directory;
 input.onchange=()=>{
  const files=Array.from(input.files||[]);input.value='';
  if(files.length)Promise.resolve().then(()=>run(files)).catch(A.warn);
 };
 input.click();
};
const activePlayer=A.currentPlayer;
A.prepareHand=async(side,key,panel)=>{
 const scene=A.space,a=activePlayer(),gem=key==='amethyst',pack=C.pack;
 if(!a||!['left','right'].includes(side))return;
 if(gem)key='item/mace';
 await C.prepareItems([key]);
 if(panel&&!panel.isConnected||scene!==A.space||scene?.loading||pack!==C.pack||a!==activePlayer())return;
 const apply=()=>{
  if(a[side]!==key)C.equipHand(a,side,key);
  if(key==='item/mace')a.hands[side].amethyst3d=gem;
 };
 if(panel)A.close();
 if(!scene)A.hand=side;
 A.editPlayer(a,apply,false);
};
function itemPicker(key){
 const pov=key==='pov';
 if(!pov&&!activePlayer())return A.toast('先选中玩家。');
 pickerRole=key;
 const extra=pov?'':btn('import-item','导入 PNG','export',key)+(A.space?btn('mod-library','导入模型','box',key):btn('local-models','本地模型','box',key));
 A.modal(pov?'第一人称 · 手持物品':key==='right'?'右手持有':'左手持有',search('搜名称、拼音或英文 ID，例如 钻石','', 'item-q')+
  `<div id="item-choice"></div>`,btn('choose-item','空手','close','none')+extra+'<span class="fill"></span>'+btn('close','完成','','','primary'),733);
 updateItems();$('item-q').focus();
}
function updateItems(){
 const query=$('item-q').value.toLowerCase().trim(),fav=C.defaultItems.map(k=>'item/'+k);
 const pool=[...new Set([...fav.filter(k=>C.texSrc(k)||k==='item/shield'),...C.paletteItems])];
 const items=C.findElements(pool.map(C.searchResource),query).map(d=>d.id);
 const actor=activePlayer(),gem='紫晶重锤',wrapper=$('item-choice');
 const pov=pickerRole==='pov'?A.selected().obj:null;
 const current=pov?(pov.povGem?'amethyst':pov.resource):actor?.[pickerRole]==='item/mace'&&actor.hands[pickerRole].amethyst3d?'amethyst':actor?.[pickerRole];
 if((gem+' amethyst mace 立体模型').includes(query))items.splice(query?0:2,0,'amethyst');
 wrapper.innerHTML=section(query?'找到 '+items.length+' 件':'常用物品优先 · '+items.length+' 件')+
  `<div class="tilegrid items">${items.slice(0,itemMax).map(k=>card('choose-item',k,thumb('item',k,64,64),k==='amethyst'?gem:C.resourceName(k),current===k)).join('')}</div>`+
  (items.length>itemMax?btn('more-items','显示更多','down','','wide'):'');
 A.previews(wrapper);
}
A.updateItemFilter=()=>{itemMax=64;updateItems()};
function packDialog(){
 const V=C.vanilla,extra=C.pack.custom,english=C.i18n?.english;
 const t=(zh,en)=>english?en:zh;
 const current=V.isClassic(extra?.preset)?extra.preset:C.pack.version;
 const vers=Object.fromEntries([...V.versions,...V.historic.slice().reverse()].map(k=>[k,'Java · '+k]));
 const title=t('原创材质风格','Original texture styles');
 const styles={'':t('沿用原版材质','Use vanilla textures'),classic8:t('复古像素','Retro pixels'),
  classic12:t('柔和像素','Soft pixels'),modern21:t('鲜明像素','Vivid pixels')};
 A.modal('材质包',
  section(t('Java 版原版材质','Vanilla Java textures'))+`<select id="version" aria-label="Java 版材质版本">${option(vers,current)}</select>`+
  '<div id="pack-info"></div><div id="pack-styles">'+section(title)+
  '<select id="pack-edition" aria-label="'+title+'">'+option(styles,Object.hasOwn(C.packEd.sets,extra?.preset)?extra.preset:'')+'</select>'+
  '<div id="edition-preview"></div></div>'+section('我的资源包')+
  (extra&&!extra.preset?`<p class="note">当前已叠加 ${esc(extra.name)} · ${Object.keys(extra.assets).length} 张贴图</p>`:'')+
  btn('import-pack','导入资源包 ZIP 或客户端 JAR','folder','','wide')+
  '<div style="margin-top:10px">'+note(t('也可以选择本机的 1.8.9.jar 或 1.12.2.jar。仅读取贴图，原存档不变。自定义资源包缺少的贴图沿用基础包。',
   'You can also select a local 1.8.9.jar or 1.12.2.jar. Only textures are read. Missing textures fall back to the base pack.'))+'</div>',
  btn('close','取消')+btn('apply-pack','应用材质包','check','','primary'),480);
 const info=$('pack-info'),edition=$('pack-edition'),preview=$('edition-preview'),select=$('version');
 const samples=['block/grass_block_side','block/oak_log','block/stone_bricks','block/cobweb','block/diamond_block','block/obsidian',
  'item/diamond_sword','item/diamond_pickaxe','item/diamond_helmet','item/diamond_chestplate','block/lever','block/piston_top'];
 const swatches=(keys,url)=>'<div class="swatches">'+keys.filter(k=>url(k)).map(k=>'<img style="width:100%;image-rendering:pixelated;border-radius:3px" alt="'+k+'" title="'+k+'" src="'+url(k)+'">').join('')+'</div>';
 function sample(){
  const p=C.packEd.preset(edition.value);
  preview.textContent='';
  if(!p)return;
  const tiles=['stone','cobblestone','oak_planks','bricks','grass_block_side','diamond_ore','red_wool','netherrack'];
  const n=Object.keys(p.assets).length;
  preview.innerHTML=swatches(tiles,k=>p.assets['block/'+k])+note(t(n+' 张 AThumbNail 原创贴图，未覆盖的沿用基础包。',
    n+' original AThumbNail tiles. Missing textures use the base pack.'));
 }
 edition.onchange=sample;sample();
 let serial=0;
 const apply=$('modal').querySelector('[data-action="apply-pack"]');
 const refresh=async()=>{
  const version=select.value,classic=V.isClassic(version),ticket=++serial;
  $('pack-styles').hidden=classic;
  if(classic){edition.value='';sample()}
  apply.disabled=true;
  info.innerHTML=note(t('正在读取 Java '+version+'…','Reading Java '+version+'…'));
  try{
   const pack=classic?(await V.classic(version)).assets:await V.load(version);
   if(ticket!==serial||!info.isConnected)return;
   const paths=Object.keys(pack),count=prefix=>paths.filter(p=>p.startsWith(prefix)).length;
   const n=count('block/'),m=count('item/');
   info.innerHTML=section(t(n+' 张方块贴图 · '+m+' 张物品贴图',n+' block textures · '+m+' item textures'))+
    swatches(samples,k=>classic?pack[k]:C.local.pool[pack[k]])+
    note(classic?t('已核对 Java '+version+' 原版贴图。旧版没有的方块和物品使用 Java '+C.pack.version+' 材质。模型和配方沿用基础版。',
     'Verified Java '+version+' textures. Newer assets, models and recipes use the Java '+C.pack.version+' base pack.'):
     t('Mojang 原版资源，已核对 SHA-256。首次使用联网获取，随后从本机读取。','Verified Mojang textures. Cached locally after the first download.'));
   apply.disabled=false;
  }catch{
   if(ticket!==serial||!info.isConnected)return;
   info.innerHTML=note(t('无法取得 Java '+version+'。请在下方导入本机的 '+version+'.jar，或检查网络后重试。当前材质保持不变。',
    'Could not load Java '+version+'. Import your local '+version+'.jar below or retry with an internet connection. The current pack is unchanged.'));
  }
 };
 select.onchange=refresh;refresh();
}
function usePackSelection(){
 const version=$('version').value;
 return C.vanilla.isClassic(version)?switchPack(C.pack.version,{preset:version}):switchPack(version,C.packEd.preset($('pack-edition').value));
}
async function switchPack(version,custom=null){
 if($('modal').open)A.close();
 if(A.space)return A.changeStagePack(A.space,version,custom);
 A.busy('正在更新材质…');
 const prev=C.pack,before=A.snapshot();
 try{
  await C.selectPack(version,custom);
  const missing=A.s.labels.find(d=>Object.hasOwn(C.mobs,d.id)&&!C.mobAvailable(d.id));
  if(missing)throw Error('工程中的'+C.mobs[missing.id][0]+'在此版本没有材质，已保留原材质包。');
  await C.prepareActors(A.s);
  A.sceneThumbs.clear();
  const b=A.s.background;
  if(b.kind==='scene'){
   const newImg=await A.rasterScene(b.scene,b.view);
   const depthFile=newImg.depth?await C.saveDepth(newImg):b.depthFile;
   await A.setBackground(newImg,{...b,depthFile,kind:'scene'},true,before);
  }else if(b.kind==='world'&&A.worldData?.frames.has(b.file)){
   const base=C.buildField.baseData(A.worldData.data);
   await C.prepareVolume(base.world);
   const data=await C.buildField.bake(base,b.view?.build);
   const worker=C.makeRayWorker();
   try{
    const image=await worker.render(data.world,b.view.cam,b.view.width||1920,{...b.view.light,captureDepth:C.captureZ(b.view,A.s.look)});
    const depthFile=image.depth?await C.saveDepth(image):b.depthFile;
    const next=await A.setBackground(image,{...b,depthFile},true,before);A.worldData.data=data;A.worldData.file=next.file;A.worldData.frames.add(next.file);
   }finally{worker.stop()}
  }else A.commitPack(before);
  A.toast('材质已切换 · '+(C.pack.custom?.name||version));
 }catch(e){
  await C.selectPack(prev.version,prev.custom);await C.prepareActors(A.s);throw e;
 }finally{A.busy('')}
}
const saveButtons=(action,title='确认')=>btn('close','取消')+btn(action,title,'check','','primary');
function chooseExport(){
 const s=A.s,sel=A.selected(),formats={cover:'完整封面',background:'仅背景',people:'全部人物 · 透明 PNG'};
 if(s.army.show)formats.army='仅人群 · 透明 PNG';
 if(s.weather2D?.enabled){
  formats['@weather-far']='天气远景 · 透明 PNG';
  formats['@weather-near']='天气前景 · 透明 PNG';
 }
 if(!s.actors.some(a=>a.visible))delete formats.people;
 if(sel.kind==='actor'&&sel.obj.visible)formats[sel.obj.id]='当前人物 · 透明 PNG';
 if(sel.kind==='label')formats.label='当前元素 · 透明 PNG';
 A.modal('导出封面',`<canvas class="export-check" id="out-check" width="640" height="360"></canvas>
 <div class="ctrl"><span>导出内容</span><select id="out-type" aria-label="导出内容">${option(formats,'cover')}</select></div>
 ${A.outputSettings()}
 <div id="out-models"></div>
 <p class="caption" id="out-caption"></p>`,btn('publish-artwork','发作品','upload')+'<span class="fill"></span>'+btn('close','取消')+btn('save-image','保存图片','download','','primary'),500);
 function change(){
  const part=$('out-type').value,label=part==='label',allow=['cover','background'].includes(part);
  $('modal-actions').querySelector('[data-action="publish-artwork"]').hidden=part!=='cover';
  A.syncOutput(allow,label);
  const missing=C.missingModels(s,part);
  $('out-models').innerHTML=missing.length?note('未载入的手持模型会在导出时留空 · '+missing.map(C.modelName).join('、'))+btn('local-models','补齐本地模型','box','right'):'';
  const c=$('out-check'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
  if(label){
   const img=C.labelPNG(sel.obj,525,{anchors:A.frame.anchors,light:s.light}),scale=Math.min(558/img.width,310/img.height);g.drawImage(img,(640-img.width*scale)/2,(360-img.height*scale)/2,img.width*scale,img.height*scale);
  }else{
   const out=C.platformCrop(C.exportCanvas(s,A.background,640,part,C.multiCast(s)?C.castThumbnail:undefined),s);
   g.drawImage(out,(640-out.width)/2,0);
  }
  for(const opt of $('out-width').options){
   const h=Math.round(Number(opt.value)*9/16);
   opt.textContent=C.platformWidth(s.platformRatio,h)+' × '+h;
  }
  $('out-caption').textContent=part==='@weather-near'?'放在人物上方，保留面部避让。':
   part==='@weather-far'?'放在背景与人物之间，保留雾气、夜色和闪电。':
   label?'去除周围空白，单独保存透明图片。':'预览辅助线、选框和时长不会导出。背景细节取决于原始分辨率。';
 }
 if(s.renderWidth)$('out-width').value=s.renderWidth;
 $('out-type').onchange=change;$('out-format').onchange=()=>A.syncOutput();change();
}
async function saveImage(){
 const type=$('out-type').value,settings=A.readOutput(),w=settings.width,s=A.s;
 const heavy=C.workerExport(s,w,type);
 const task=new AbortController(),{signal}=task;
 let bar;
 const cancel=()=>{if(bar&&!bar.isConnected)task.abort()};
 const report=(done,total)=>{
  cancel();signal.throwIfAborted();
  if(!bar)return;
  bar.value=done;bar.max=total;
  $('cast-status').textContent=done===total?'正在编码图片…':'绘制人物 · '+done+' / '+total;
 };
 A.close();A.busy('正在导出图片…');
 try{
  await new Promise(done=>setTimeout(done,25));
  if(type==='label')return exportLabel();
  if(heavy){
   A.modal('正在导出封面','<div class="world-load"><strong id="cast-status" role="status">准备图层…</strong>'+
    '<progress id="cast-progress" aria-label="人物绘制进度" value="0"></progress></div>',btn('close','停止导出'),390);
   bar=$('cast-progress');
   $('modal').addEventListener('close',cancel,{signal});
  }
  const c=C.platformCrop(await C.exportAsync(s,A.background,w,type,report,signal),s);
  const suffix=({background:'-背景',army:'-人群',cover:'','@weather-near':'-weather-front','@weather-far':'-weather-back'})[type]??'-人物';
  const filename=C.filename(s.name).slice(0,50)+suffix+'-'+w+'.'+settings.ext;
  const blob=await C.encodeExport(c,settings,()=>signal.aborted);
  cancel();signal.throwIfAborted();
  window.athUsage?.edited();C.download(blob,filename);A.toast('已生成 '+filename+' · '+C.outputSize(blob.size));
 }catch(e){
  if(e.name==='AbortError')A.toast('已停止导出');else throw e;
 }finally{
  if(bar?.isConnected)A.close();
  task.abort();A.busy('');
 }
}
async function exportLabel(){
 const layer=A.selected().obj;
 C.download(await C.toBlob(C.labelPNG(layer,1280,{anchors:A.frame.anchors,light:A.s.light})),C.filename(C.byLabel[layer.id]?.name||'元素')+'.png');
}
A.parseProjectFile=async file=>{
 if(file.size>145*1024*1024)throw Error('单个工程不能超过 145 MB');
 let data;
 try{data=JSON.parse(await file.text())}catch{throw Error('无法解析工程，请打开 .athumb 文件')}
 if(!data?.project||!['athumbnail','cutecube-cover'].includes(data.format)||data.version!==1)throw Error('请选择 AThumbNail 工程文件 .athumb');
 return data;
};
const openFile=async file=>restore(await A.parseProjectFile(file));
function project(){
 A.modal('封面工程',btn('project-home','项目库','library','','wide')+line(btn('save-project','保存工程','save','','primary','Ctrl+S'),btn('save-project-as','工程另存为','copy','','','Ctrl+Shift+S'),btn('open-project','打开工程','folder'))+btn('project-settings','工程设置 · '+(A.s.platformRatio||'16:9')+' · 调整画幅','tune','','wide')+section('本机方案')+btn('variants','保存当前方案或对比其他版本','layers','','wide')+(A.desktop?btn('desktop','桌面与打开方式','info','','wide'):'') +btn('publish-template','将当前构图投稿到工坊','export','','wide')+section('本机草稿')+
  note('调整会自动保存在本机。用工程文件长期保留皮肤、自选图片、元素和参数。内置背景通过编号引用，换电脑时需带上同一套本地背景资源。')+
  (A.previous?`<div style="margin-top:14px">${btn('draft','继续上次的「'+A.previous.project.name.slice(0,18)+'」','undo','','wide')}</div>`:''),
  btn('help','操作说明','info','','flat')+'<span class="fill"></span>'+btn('close','完成'));
}

async function restore(data,options={}){
 const before=A.snapshot();
 if(!A.space)A.close();
 A.busy('读取工程…');
 try{
  await A.flushDraft();
  const project=await C.restore(data);
  const card=options.card||await A.projects.associate(data);
  await A.replace(project,true,before,{card,keepUndo:!card&&!A.projects.session.link&&!A.projectHome.visible});
  if(card)try{await A.projects.select(card)}catch(e){A.warn(e)}
  // A built-in 3D project has everything needed to resume the working
  // camera. A Java archive is external, so keep its saved shot available
  // until the user wants to reconnect the ZIP.
  const b=project.background,stage=b.view?.workspace==='3d';
  if(stage&&b.kind==='scene'&&A.s===project){
   try{await A.viewActions.reframe()}
   catch(e){A.warn(e);return}
  }
  if(data.customName&&!data.custom)A.toast('草稿使用了自定义材质，请重新导入 '+data.customName);
  else if(stage&&b.kind==='world')A.toast('已打开保存的画面。点「重新取景」选择原存档，继续搭建。');
  else A.toast('工程已打开，可继续编辑');
 }catch(e){
  if(C.pack.version!==before.pack.version||C.pack.custom!==before.pack.custom){
   await C.selectPack(before.pack.version,before.pack.custom);await C.prepareActors(before.state);A.refresh();
  }
  throw e;
 }finally{A.busy('')}
}
A.openSavedScene=restore;
const playerId=()=>A.space?'stage-player':'player';
function skinFor(actor,key,player='',slim=C.detectSlim(C.images.get(key)),source=''){
 if(!A.pickPlayerSkin(actor,{skin:key,player,slim,outer:true},player)){C.discardImage(key);return}
 if(!player){
  const en=C.i18n.english;
  A.modal(en?'Choose skin model':'选择皮肤模型',
   '<p>'+(en?'Skin applied. Choose a model.':'皮肤已导入，请选择人物模型。')+'</p>',
   ['Steve','Alex','Kid'].map((name,i)=>'<button type="button" data-skin-model="'+i+'" aria-pressed="'+(i===(actor.childModel?2:slim?1:0))+'">'+name+' · '+(en?['Classic','Slim','Child']:['标准','细手臂','小孩'])[i]+'</button>').join(''),460);
  for(const b of $('modal-actions').querySelectorAll('[data-skin-model]'))b.onclick=()=>{
   const model=+b.dataset.skinModel;
   A.close();
   A.editPlayer(actor,a=>{a.slim=model===2?slim:model===1;a.childModel=model===2});
  };
  return;
 }
 const message='已将'+(player?' '+player+' ':'')+'皮肤套用到「'+actor.name+'」';
 A.toast(source?message+' · '+source:message);
 const status=$(playerId()+'-status');
 if(source&&status)status.textContent=source+' · 已套用 '+player;
}
let lookup=null;
A.cancelPlayer=()=>{
 if(!lookup)return;
 const {controller,input,status}=lookup;
 controller.abort();lookup=null;
 if(input.isConnected){input.readOnly=false;input.nextElementSibling.textContent='获取';status.textContent='已取消查询'}
};
async function getPlayer(recent){
 const name=playerId(),input=$(name),actor=activePlayer(),status=$(name+'-status'),scene=A.space;
 if(lookup){
  const same=lookup.input===input;A.cancelPlayer();if(same)return;
 }
 if(!input||!actor||!status)return;
 const ctl=new AbortController();
 lookup={controller:ctl,input,status};
 const stale=()=>ctl.signal.aborted||scene!==A.space||activePlayer()!==actor||!input.isConnected;
 input.readOnly=true;input.nextElementSibling.textContent='取消';
 input.removeAttribute('aria-invalid');status.classList.remove('error');
 const report=msg=>status.textContent=msg;
 try{
  const info=recent||await C.lookupPlayerSkin(input.value,ctl.signal,report);
  if(stale())return;
  const id=await C.registerImage(info.uri,'skin');
  if(stale()){C.discardImage(id);return}
  const slim=info.slim??C.detectSlim(C.images.get(id));
  lookup=null;
  if(!recent&&!info.source.startsWith('本机'))C.rememberSkin(info,slim);
  skinFor(actor,id,info.name,slim,info.source||'本机记录');
 }catch(e){
  if(ctl.signal.aborted)return;
  status.classList.add('error');report(e.message);
  input.setAttribute('aria-invalid','true');
 }finally{
  if(lookup?.controller===ctl)lookup=null;
  if(input.isConnected&&lookup?.input!==input){input.readOnly=false;input.nextElementSibling.textContent='获取'}
 }
}
// Only consume user-initiated image paste/drop events. Text paste stays with the focused input.
const pictures='image/png,image/jpeg,image/webp';
async function usePicture(file,kind){
 if(kind==='trace')return A.traceLayer.importFile(file);
 const actor=A.actor(),role=kind==='card'?'label':kind==='skin'&&!actor?'background':kind;
 const id=await C.imageFile(file,role);
 if(role==='skin')return skinFor(actor,id);
 if(role==='label'){
  const layer={id:'file',file:id,x:640,y:356,width:404,angle:0,uid:C.uid(),visible:true,opacity:100,bind:'',color:'#ffffff',flip:false,behind:false};
  if(kind==='card'){
   const frame=C.platformBounds(A.s),im=C.images.get(id);
   const aspect=im.width/im.height;
   layer.picture=C.pictures.style({...C.pictures.defaults},'card');
   // Start in the lower left of the current export frame, not the master
   // canvas. A very tall screenshot can be reframed without losing pixels.
   if(aspect<.2)layer.picture.ratio='9:16';
   const ratio=C.pictures.ratio(im,layer.picture);
   layer.width=Math.round(Math.min(frame.width*.54,381*ratio));
   layer.x=Math.round(frame.x+frame.width*.05+layer.width/2);
   layer.y=Math.round(639-layer.width/ratio/2);
  }
  A.addLabel(layer);
  return;
 }
 await A.setBackground(id,{kind:'image',name:cleanText(file.name||'粘贴的图片',100)});
}
let dropped=null;
function clearDropped(){if(dropped){URL.revokeObjectURL(dropped.url);dropped=null}}
$('modal').addEventListener('close',clearDropped);
async function offerPicture(file){
 if(!A.s||$('modal').open||!$('busy').hidden)return;
 if(!file||!pictures.split(',').includes(file.type))throw Error('拖入 PNG、JPG 或 WebP。存档可从「换背景」里的「存档取景」打开。');
 if(!file.size||file.size>=32*1024*1024)throw Error('文件为空或超过 32 MB');
 const url=URL.createObjectURL(file);
 let pic;
 try{pic=await C.loadImage(url)}catch(e){URL.revokeObjectURL(url);throw e}
 if($('modal').open||!$('busy').hidden){URL.revokeObjectURL(url);return}
 const skin=A.actor()&&file.type==='image/png'&&pic.width<=1024&&pic.width%64===0&&(pic.width===pic.height||pic.width===pic.height*2);
 const options=[['background','换背景','mountain'],['label','加为元素','sticker'],['card','封面卡片','image'],['trace','对照图','layers']];
 if(skin)options.push(['skin','套到人物','user']);
 const preferred=skin&&A.step==='actors'?'skin':A.step==='elements'?'label':'background';
 dropped={url,file};
 A.modal('要把这张图用在哪里？',`<img src="${url}" class="export-check" alt="导入的图片">`+section(pic.width+' × '+pic.height)+
  '<div class="picture-import">'+options.map(([k,n,i])=>btn('apply-drop',n,i,k,k===preferred?'primary':'')).join('')+'</div>','',548);
}
const dropZone=$('stage');
document.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return;
 e.preventDefault();e.dataTransfer.dropEffect='copy';
 if(!$('modal').open)dropZone.classList.add('drop-target');
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)dropZone.classList.remove('drop-target')});
document.addEventListener('drop',async e=>{
 dropZone.classList.remove('drop-target');
 if(!e.dataTransfer.types.includes('Files'))return;
 e.preventDefault();
 const files=Array.from(e.dataTransfer.files),first=files[0];
 if(A.s&&!A.projectHome.visible&&!A.space?.loading&&$('busy').hidden&&!$('modal').open&&files.some(C.modelFile)){
  A.openBlockbench(files).catch(A.warn);return;
 }
 if(A.s&&!A.projectHome.visible&&!A.space?.loading&&$('busy').hidden&&!$('modal').open&&
    files.some(f=>/\.(zip|cube)$/i.test(f.name))){
  const current=A.s,scene=A.space;
  const look=await C.isLookDrop(files);
  if(current!==A.s||scene!==A.space||A.space?.loading||!$('busy').hidden||$('modal').open||A.projectHome.visible)return;
  if(look){A.openLookFiles(files);return}
 }
 if(A.space||!A.s||!$('busy').hidden||$('modal').open&&!$('world-load-size'))return;
 if(A.projectHome.visible&&(!A.projectHome.canImport()||files.length!==1||!/[.]athumb$/i.test(first?.name)))return;
 if(files.length===1&&/\.athumb$/i.test(first.name)){
  if(!$('modal').open)openFile(first).catch(A.warn);
  return;
 }
 if(!$('modal').open&&files.length===1&&/\.jar$/i.test(first.name)){
  try{
   const pack=await C.vanilla.importClassic(first);
   if(pack)await switchPack(C.pack.version,pack);else await A.openMod(first);
  }catch(err){A.warn(err)}
  return;
 }
 if(files.length===1&&/\.(zip|mcworld)$/i.test(first.name)){
  A.readWorld(files).catch(A.warn);return;
 }
 if($('world-load-size')||!first||!pictures.split(',').includes(first.type)){
  if(!$('world-load-size'))A.worldIntro();
  A.warn('请拖入一个 .mcworld 或 ZIP 存档。文件夹需要先压缩成 ZIP。');return;
 }
 offerPicture(first).catch(A.warn);
});
document.addEventListener('paste',e=>{
 if(A.projectHome?.visible||e.defaultPrevented||e.target.closest?.('input,textarea,[contenteditable]')||$('modal').open||A.space)return;
 const file=Array.from(e.clipboardData?.files||[]).find(f=>pictures.split(',').includes(f.type));
 if(file){e.preventDefault();offerPicture(file).catch(A.warn)}
});
A.dialogActions={
 close:A.close,project,export:chooseExport,'save-image':saveImage,
 'export-label':exportLabel,pack:packDialog,
 'apply-pack':usePackSelection,
 'retry-players':async()=>{
  A.busy('正在重新读取玩家皮肤…');
  try{
   await C.vanilla.loadPlayers();
   await C.selectPack(C.pack.version,C.pack.custom);
   await C.prepareActors(A.space?.draft||A.s);
   if(A.space)A.space.staging.update();else A.refresh();
   const count=C.vanilla.missing().length;
   A.toast(count?'还有 '+count+' 张皮肤暂时不可用':'已取得全部玩家皮肤',!!count);
  }finally{A.busy('')}
 },
 'import-pack':()=>{
  const version=C.vanilla.isClassic($('version').value)?C.pack.version:$('version').value||C.local.defaultVersion;
  A.pick('.zip,.jar',async([file])=>{
   A.busy('正在读取资源包…');
   try{
    const jar=/\.jar$/i.test(file.name),classic=jar&&await C.vanilla.importClassic(file);
    if(classic){await switchPack(C.pack.version,classic);return}
    if(!jar&&await C.isLookDrop([file])){A.close();A.openLookFiles([file]);return}
    const client=jar&&await C.vanilla.importClient(file,{allowPack:true});
    if(client)await switchPack(client);
    else await switchPack(version,await C.packFromZip(file));
   }finally{A.busy('')}
  });
 },
 'save-project':()=>A.saveDocument(),
 'save-project-as':()=>A.saveDocument(true),
 'open-project':()=>A.projectFiles.open(),
 draft:()=>restore(A.previous),
 rename:()=>{
  A.modal('重命名封面',`<input type="text" maxlength="52" id="doc-name" value="${esc(A.s.name)}" aria-label="封面名称">`,saveButtons('rename-ok','保存名称'),360);
  $('doc-name').select();
 },
 'rename-ok':()=>{const name=cleanText($('doc-name').value);if(!name)throw Error('请输入名称');A.close();A.change(()=>A.s.name=name)},
 hand:key=>{itemMax=64;itemPicker(key)},
 'pov-item':()=>{itemMax=64;itemPicker('pov')},
 'choose-item':key=>$('item-choice')&&(pickerRole==='pov'?A.preparePovItem(key,$('item-choice')):A.prepareHand(pickerRole,key,$('item-choice'))),
 'more-items':()=>{itemMax+=88;updateItems()},
 'import-item':key=>{
  const side=key||A.hand||'right',a=activePlayer();if(!a)return;
  A.pick('image/png',async([file])=>{
   const item=await C.imageFile(file,'item');
   if(a!==activePlayer()){C.discardImage(item);return}
   if(!A.space)A.hand=side;
   A.close();if(!A.editPlayer(a,()=>C.equipHand(a,side,item),false))C.discardImage(item);
  });
 },
 'import-armor':()=>A.modal('导入盔甲材质',note('使用 Java 版 64×32 或等比 PNG。护腿使用第二层图。')+
  section('应用部位')+`<select id="armor-slot" aria-label="应用部位">${option(C.gearSlots,'chest')}</select>`,saveButtons('armor-file','选择贴图')),
 'armor-file':()=>{
  const slot=$('armor-slot').value,a=activePlayer();if(!a)return;
  A.pick('image/png',async([file])=>{
   const id=await C.imageFile(file,'armor');
   if(a!==activePlayer()){C.discardImage(id);return}
   A.close();if(!A.editPlayer(a,()=>a.armor[slot]=id))C.discardImage(id);
  });
 },
 'army-upload':()=>A.pick('image/png',async files=>{
  if(files.length>24)throw Error('一次最多导入 24 张队员皮肤');
  const skins=[];
  try{
   for(const file of files)skins.push(await C.imageFile(file,'skin'));
  }catch(e){for(const id of skins)C.removeImage(id);throw e}
  if(!skins.length)return;
  A.change(()=>{
   const g=A.s.army;
   g.customSkins=[...skins,...g.customSkins||[]].slice(0,24);
   g.skins=skins;g.skin=skins[0];g.show=true;
  });
 },{multiple:true}),
 'upload-skin':()=>{
  const actor=activePlayer();if(!actor)return;
  A.cancelPlayer();A.pick('image/png',async([file])=>skinFor(actor,await C.imageFile(file,'skin')));
 },
 player:()=>getPlayer(),
 'recent-skin':index=>{A.cancelPlayer();const skin=C.recentSkins[index];if(skin)return getPlayer(skin)},
 'clear-skins':async()=>{
  A.cancelPlayer();const saved=C.rememberSkin(null);
  if(A.space)A.space.staging.update();else A.choices();
  A.toast(await saved?'已清空本机查询记录，画面中的皮肤保留':'仅清空了本次使用记录，本机存储不可用');
 },
 'preview-skin':()=>{
  const a=activePlayer();if(!a)return;
  const raw={...C.blankActor(),skin:a.skin,slim:a.slim,childModel:a.childModel,outer:a.outer,pose:'calm',yaw:338};
  A.modal((a.player||a.name)+' · 皮肤预览','<div class="skin-pair"><canvas id="see-skin" width="270" height="430" aria-label="正面"></canvas><canvas id="skin-back" width="270" height="430" aria-label="背面"></canvas></div>'+note('预览暂时隐藏装备。关闭后，封面里的盔甲、手持物和动作都会保留。'),btn('close','完成'));
  C.actorThumb($('see-skin').getContext('2d'),raw,428);
  C.actorThumb($('skin-back').getContext('2d'),{...raw,yaw:158},428);
 },
 image:()=>A.pick(pictures,([file])=>usePicture(file,'background')),
 'image-label':()=>A.pick(pictures,([file])=>usePicture(file,'label')),
 'apply-drop':async role=>{
  if(!dropped)return;
  const file=dropped.file;A.close();A.busy('正在导入图片…');
  try{await usePicture(file,role)}finally{A.busy('')}
 },
 place:()=>{
  const p=C.plateByRef[A.s.background.ref];if(!p)return;
  A.modal('选择脚底位置',note(p.hint)+`<div style="position:relative;margin-top:14px"><img src="${A.photoPath(p)}" style="width:100%;display:block;border-radius:7px" alt="${p.name}">${p.stands.map(([x,y],i)=>`<button class="primary" data-action="put" data-val="${i}" style="position:absolute;left:${x/12.8}%;top:${y/7.2}%;transform:translate(-50%,-84%);border-radius:50%;width:32px;height:32px">${i+1}</button>`).join('')}</div>`,btn('close','取消'),648);
 },
 help:()=>A.modal('AThumbNail · 使用说明',
  '<p>基于 Goatamos-oss 发布的 AThumbNail 修改的 macOS 移植版。<a href="https://github.com/Goatamos-oss/AThumbNail" target="_blank" rel="noopener">原项目</a></p>'+
  section('找功能 · Ctrl+K')+note('两个工作区都能搜索。试着输入「分离手臂」「半砖」或「换天」，按 ↑ ↓ 选择，回车打开。')+
  section('选模板')+note('在左侧按分类选封面，在底部点选要改的图层。点「原封面」可以对比参考图。')+
  section('换背景')+note('可导入图片，或在 3D 布景中打开内置场景、Java 或基岩版存档。先点方块放人物，再取景、调光和天空。回到 2D 后可以从「重新取景」继续改。')+
  section('人物和装备')+note('上传皮肤或查询 Java 版玩家名。点「加站脚平台」输入宽和长，拖青色脚印改变落脚位置。')+
  section('调光与导出')+note('选「光影效果」拖动主光源。按 H 隐藏辅助点，Ctrl+S 保存工程。导出 PNG、JPG 或 WebP 时不会带上控制点。')+
  note('AThumbNail 是独立项目，非 Minecraft 官方产品，未经 Mojang 或 Microsoft 批准，也不隶属于它们。'),
  btn('whats-new','更新公告','info')+btn('credits','素材与许可','info')+btn('close','继续制作','','','primary'),480)
};
})();
