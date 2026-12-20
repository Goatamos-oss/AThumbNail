/* Texture editing stays in a private draft until the one Apply action.
   Both workspaces, including 3D staging, use the selected entity. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon,esc}=A,canvas=C.skinCanvas;
const L=(zh,en)=>C.i18n.english?en:zh;
const button=(id,label,mark='',text=true)=>`<button type="button" data-sk="${id}" title="${label}" aria-label="${label}">${mark?icon(mark):''}${text?label:''}</button>`;
const options=(list,key)=>list.map(([k,t])=>`<option value="${esc(k)}" ${k===key?'selected':''}>${esc(t)}</option>`).join('');
const at=(el,e)=>{const r=el.getBoundingClientRect();return [(e.clientX-r.x)*el.width/r.width,(e.clientY-r.y)*el.height/r.height]};
const trio=['brow','eyes','mouth'];
const maskList=()=>Object.entries(C.faceMasks).map(([id,o])=>[id,L(o.zh,o.en)]);
const titles=()=>({brow:L('眉毛','Brows'),eyes:L('眼睛','Eyes'),mouth:L('嘴巴','Mouth')});
const presets=['#2d202b','#523532','#a1664c','#e3a87e','#f3d8b8','#fff8f1','#e5929a','#ff3856','#ffae38','#ffed7d','#57dba0','#22bbc8','#3296eb','#7954e9','#d686fe','#384357'];
const rgbHex=arr=>'#'+[...arr].slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
const jointName=key=>L(C.mobBoneTitle(key),key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()));
const axisLabel=()=>[L('宽度','Width'),L('高度','Height'),L('厚度','Depth')];
const adjust=(id,label,lo,hi,step=1)=>`<label class="sk-adjust"><span>${label}</span><input type="range" id="sk-${id}" min="${lo}" max="${hi}" step="${step}"><output></output></label>`;
function content(mob,w,h){
 const fill=L('填充','Fill'),drop=L('吸色','Pick'),radio=L('旋转','Orbit');
 const tab=(key,label)=>`<button type="button" data-skin-tab="${key}">${label}</button>`;
 const palette=Object.keys(C.faceColors).map((key,i)=>`<label><input type="color" data-feature-color="${key}">${[L('轮廓','Ink'),L('高光','White'),L('嘴巴','Lips'),L('眼泪','Tears')][i]}</label>`).join('');
 return `<div id="skin-art" translate="no">
  <div class="sk-view">
   <div class="sk-top"><b>${L('模型','Model')}</b>${button('turn',radio,'move')}${button('model-paint',L('绘制','Paint'),'pencil')}<span class="fill"></span>${button('home',L('回正视角','Reset view'),'focus',false)}</div>
   <div class="sk-stand"><canvas id="sk-actor" aria-label="${L('拖动旋转模型','Drag to orbit')}"></canvas></div>
   <div class="sk-under">${button('closer',L('头部特写','Face'),'user')}${button('full',L('全身','Full body'),'box')}<span class="fill"></span>${button('out',L('缩小','Zoom out'),'minus',false)}${button('in',L('放大','Zoom in'),'plus',false)}</div>
  </div>
  <div class="sk-uv">
   <div class="sk-top"><select id="sk-area" aria-label="${L('绘制区域','Region')}"></select><span class="fill"></span><small>${w} × ${h}</small>${button('grid',L('显示网格','Grid'),'grid',false)}</div>
   <div class="sk-sheet"><canvas id="sk-sheet" aria-label="${L('像素画布','Texture map')}"></canvas></div>
   <div class="sk-under">${button('undo',L('撤销','Undo'),'undo',false)}${button('redo',L('重做','Redo'),'redo',false)}
    <span id="sk-pos"></span><span class="fill"></span>${button('import',L('导入 PNG','Load PNG'),'upload')}
    <input hidden type="file" id="sk-png" accept="image/png,.png">
   </div>
  </div>
  <div class="sk-bar">
   <span class="sk-tools">${button('pencil',L('画笔','Pen')+' (B)','pencil',false)}${button('erase',L('擦除','Erase')+' (E)','erase',false)}${button('restore',L('恢复原像素','Restore pixel')+' (R)','undo',false)}
   ${button('fill',fill+' (G)','paint',false)}${button('pick',drop+' (I)','focus',false)}${button('mirror',L('在当前区域内镜像','Mirror within region'),'mirror',false)}</span>
   <span class="sk-spacer"></span>
   <input id="sk-color" type="color" aria-label="${L('画笔颜色','Brush color')}" value="#fa4468">
   <span id="sk-swatches">${presets.map(c=>`<button type="button" data-swatch="${c}" title="${c}" aria-label="${c}" style="--color:${c}"></button>`).join('')}</span>
   <span class="fill"></span><select id="sk-size" aria-label="${L('笔刷大小','Size')}"><option value="1">1 px</option><option value="2">3 px</option><option value="3">5 px</option></select>
  </div>
  <aside class="sk-controls">
   <div class="sk-tabs">${tab('face',L('表情','Face'))}${tab('paint',L('绘制','Paint'))}${mob?tab('shape',L('外形','Shape')):''}</div>
   <div class="sk-section" id="sk-face-tab">
    <div class="sk-group"><b>${L('五官','Features')}</b>${button('clear-face',L('移除','Remove'),'close')}</div>
    <div id="sk-masks"></div>
    <div id="sk-feature" hidden>
     <div class="sk-group"><b>${L('自由搭配','Mix features')}</b>${button('flip-face',L('翻转','Flip'),'mirror')}</div>
     ${trio.map(key=>`<label class="sk-select">${titles()[key]}<select data-feature="${key}"></select></label>`).join('')}
     <div class="sk-colors">${palette}</div>
     <div class="sk-group"><b>${L('放置','Placement')}</b>${button('center',L('对齐脸部','Fit face'),'focus')}</div>
     <div class="sk-coords">${['X','Y',L('宽','W'),L('高','H')].map((name,i)=>`<label>${name}<input aria-label="${name}" type="number" data-coord="${i}" min="${i>1?1:-2048}" max="2048" step="1"></label>`).join('')}</div>
     <p>${L('拖动虚线框移动五官。其他像素保持透明。','Drag the dashed box to move. Only the features are painted.')}</p>
     ${!mob?button('retouch',L('修去旧眼睛','Clean up old eyes'),'brush'):''}
     ${button('mask-file',L('导出透明五官 PNG','Export transparent face PNG'),'download')}
    </div>
   </div>
   <div class="sk-section" id="sk-paint-tab" hidden>
    <div class="sk-group"><b>${L('绘制目标','Paint on')}</b></div>
    ${!mob?`<select id="sk-layer" aria-label="${L('皮肤层','Skin layer')}">${options([['both',L('可见像素','Visible pixels')],['base',L('基础皮肤','Base only')],['outer',L('外层衣服和帽子','Jacket & hat')]],'both')}</select>`:''}
    <p>${L('在右侧展开图直接画，或在模型上开启「绘制」。右键拖动转身，滚轮缩放，按住 Alt 取色。','Paint on the map, or choose Paint above the model. Right-drag to orbit, scroll to zoom, Alt to sample.')}</p>
    <div id="sk-penlist"></div>
    <p>${L('镜像只在当前绘制区域内生效。恢复笔会露出原来的像素。','Mirroring stays inside the selected region. Restore reveals the original pixel.')}</p>
    ${button('clear-paint',L('清除绘制层','Clear paint'),'erase')}
   </div>
   ${mob?`<div class="sk-section" id="sk-shape-tab" hidden>
    <div class="sk-group"><b>${L('部位','Part')}</b>${button('pair',L('左右联动','Link pairs'),'mirror')}</div>
    <select id="sk-joint" aria-label="${L('生物部位','Body part')}"></select>
    ${axisLabel().map((label,i)=>adjust('axis'+i,label,50,175)).join('')}
    <p>${L('点模型选择部位。缩放会带动相连的关节。','Click the model to pick a part. Scaling moves attached joints.')}</p>
    ${button('reset-part',L('还原部位','Reset part'),'undo')} ${button('clear-shape',L('还原外形','Reset shape'),'undo')}
   </div>`:''}
   <div class="sk-info" role="status" id="sk-info"></div>
  </aside>
 </div>`;
}

A.skinStudio=mob=>{
 const scene=A.space,target=mob?A.mobTarget():A.currentPlayer(),back=scene?.draft||A.s;
 if(!target)return A.toast(L('请先选择要绘制的角色','Select a character first'));
 if(scene?.loading||scene?.staging.busy())return;
 if(!scene&&A.locked(mob?target.uid:target.id))return A.toast(L('请先解锁这个对象','Unlock this object first'));
 const base=mob?C.mobTexture(target.id,target.mobLook):C.skinTexture(target.skin,target.slim);
 if(!base)return A.toast(L('当前资源包没有这个生物的贴图','No texture found for this creature'));
 scene?.history.flush();scene?.nav.release();
 const {width:w,height:h}=base,m=w/64;
 if(w>2048||h>2048)return A.toast(L('请使用不超过 2048 像素的贴图','Use a texture of up to 2048 pixels'));
 const file=target.paintFile&&C.images.get(target.paintFile);
 let ink=file?C.readPixels(file,w,h).p:new Uint8ClampedArray(w*h*4);
 let face=structuredClone(target.faceParts||null),shape=structuredClone(target.mobShape||{});
 let mesh=canvas.build(target,base,mob,shape),region=[0,0,w,h],surface;
 const view={yaw:-21,pitch:7,zoom:1,head:false,layer:'both',mob};
 const name=mob?C.mobs[target.id][0]:target.name;
 const actions=`<button id="sk-export" type="button">${icon('download')}${L('导出 PNG','Export PNG')}</button><span class="fill"></span>
  ${A.btn('close',L('取消','Cancel'))}<button type="button" class="primary" id="sk-apply">${icon('check')}${L('应用','Apply')}</button>`;
 A.modal(mob?L('生物外形与表情','Creature appearance'):L('皮肤绘制与表情','Skin & expressions'),content(mob,w,h),actions,1190);
 const root=$('skin-art'),model=$('sk-actor'),sheet=$('sk-sheet'),area=$('sk-area'),info=$('sk-info'),poses=maskList();
 const el=k=>root.querySelector('[data-sk="'+k+'"]'),press=(e,on)=>e.setAttribute('aria-pressed',String(on));
 const history=[],redo=[],ctrl=new AbortController();
 let modelHit,sheetHit,raf=0,drag=null,group=null,shapeKey=mesh.joints.includes('head')?'head':mesh.joints[0],pendingShape=false;
 let pen='pencil',tab='face',turn=true,mirror=false,grid=true,twin=true,cursor=-1,applying=false;
 const standard=L('只应用到当前对象。原版材质和其他角色不受影响。','Only this object changes. Other characters and the resource pack stay intact.');
 const tell=(text=standard)=>{info.textContent=text};
 const fitRect=([x,y,width,height])=>{
  const X=C.clamp(Math.round(x*m),0,w-1),Y=C.clamp(Math.round(y*m),0,h-1);
  return [X,Y,C.clamp(Math.round(width*m),1,w-X),C.clamp(Math.round(height*m),1,h-Y)];
 };
 function refreshAreas(select){
  const zones=mob?Array.from(mesh.zones,([key,box])=>[key,jointName(key),box]):
   [['head',L('脸部','Face'),[8,8,8,8]],['hair',L('头部外层','Hat'),[40,8,8,8]],['head-all',L('完整头部','Full head'),[0,0,32,16]],
    ['torso',L('身体','Body'),[16,16,24,16]],['arm',L('右臂','Right arm'),[40,16,target.slim?14:16,16]],
    ['leg',L('右腿','Right leg'),[0,16,16,16]],...(h===w?[['arm2',L('左臂','Left arm'),[32,48,target.slim?14:16,16]],['leg2',L('左腿','Left leg'),[16,48,16,16]],['jacket',L('上衣','Jacket'),[16,32,24,16]]]:[])];
  const full=['all',L('整张贴图','Entire texture'),[0,0,64,h/m]];
  const choices=[full,...zones];
  area.innerHTML=options(choices,select);
  const pick=()=>{region=fitRect(choices[area.selectedIndex][2]);cursor=-1;schedule()};
  area.onchange=pick;pick();
 }
 function boxArea(){refreshAreas(mesh.zones.has('head')?'head':'all')}
 function rect(){
  if(!face)return;
  root.querySelectorAll('[data-coord]').forEach((e,i)=>{if(document.activeElement!==e)e.value=Math.round(face.box[i]*m)});
 }
 function selectPen(value){
  pen=value;
  for(const k of ['pencil','fill','pick','restore','erase'])press(el(k),pen===k);
  root.querySelectorAll('[data-brush]').forEach(b=>press(b,b.dataset.brush===pen));
 }
 function mode(next){
  tab=next;
  for(const b of root.querySelectorAll('[data-skin-tab]')){
   const active=b.dataset.skinTab===next;
   press(b,active);$('sk-'+b.dataset.skinTab+'-tab').hidden=!active;
  }
  if(tab==='shape'){turn=true;view.head=false;view.zoom=1}
  if(tab==='paint')turn=false;
  sync();schedule();
 }
 const paintNames={pencil:L('画笔','Pencil'),erase:L('擦除','Eraser'),restore:L('恢复原像素','Restore original'),fill:L('填充','Fill'),pick:L('吸色','Eyedropper')};
 $('sk-penlist').innerHTML=Object.entries(paintNames).map(([k,label])=>`<button type="button" data-brush="${k}">${label}</button>`).join('');
 for(const [key,title] of poses){
  const b=document.createElement('button'),c=C.faceStencil(C.newFace(key,mesh.box));
  b.dataset.mask=key;b.type='button';b.title=title;b.setAttribute('aria-label',title);
  b.append(c);$('sk-masks').append(b);
 }
 const picks=options([['none',L('隐藏','Hide')],...poses],'');
 root.querySelectorAll('[data-feature]').forEach(e=>e.innerHTML=picks);
 if(mob)$('sk-joint').innerHTML=options(mesh.joints.map(k=>[k,jointName(k)]),shapeKey);
 function sync(){
  el('undo').disabled=!history.length;el('redo').disabled=!redo.length;
  el('clear-face').disabled=!face;
  press(el('turn'),turn);press(el('model-paint'),!turn);
  press(el('mirror'),mirror);press(el('grid'),grid);press(el('full'),!view.head);press(el('closer'),view.head);
  model.style.cursor=turn?'grab':'crosshair';sheet.style.cursor=tab==='face'&&face?'move':'crosshair';
  for(const b of root.querySelectorAll('[data-mask]'))press(b,!!face&&trio.every(k=>face[k]===b.dataset.mask));
  $('sk-feature').hidden=!face;
  if(face){
   root.querySelectorAll('[data-feature]').forEach(e=>e.value=face[e.dataset.feature]);
   root.querySelectorAll('[data-feature-color]').forEach(e=>e.value=face.colors[e.dataset.featureColor]);
   press(el('flip-face'),face.flip);rect();
  }
  if(mob){
   press(el('pair'),twin);$('sk-joint').value=shapeKey;
   for(let i=0;i<3;i++){
    const slider=$('sk-axis'+i);slider.value=shape[shapeKey]?.[i]||100;
    slider.disabled=!shapeKey;slider.nextElementSibling.value=slider.value+'%';
   }
  }
 }
 function render(){
  raf=0;if(!root.isConnected)return;
  if(pendingShape){mesh=canvas.build(target,base,mob,shape);pendingShape=false}
  surface??=C.paintBitmap(base,ink,face);
  modelHit=canvas.drawModel(model,mesh,surface,view);
  under();
 }
 function under(){
  if(!surface)return;
  sheetHit=canvas.sheet(sheet,surface,region,grid,cursor,tab==='face'?face?.box:null);
  $('sk-pos').textContent=cursor>=0?(cursor%w)+', '+Math.floor(cursor/w):'';
 }
 function schedule(change=false,modelChanged=false){
  if(change)surface=null;if(modelChanged)pendingShape=true;
  if(!raf)raf=requestAnimationFrame(render);
 }
 function size(){
  for(const c of [model,sheet]){
   const rect=c.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,1.6,880/Math.max(1,rect.width,rect.height));
   c.width=Math.max(1,Math.round(rect.width*scale));c.height=Math.max(1,Math.round(rect.height*scale));
  }
  schedule();
 }
 const snap=()=>({ink,face:structuredClone(face),shape:structuredClone(shape)});
 function record(){
  history.push(snap());redo.length=0;
  while(history.length>48||history.length>2&&new Set(history.map(t=>t.ink)).size*ink.length>32*1024*1024)history.shift();
  group=null;
 }
 function restore(from,to){
  if(!from.length||drag)return;
  to.push(snap());({ink,face,shape}=from.pop());group=null;
  schedule(true,true);sync();
 }
 function changeShape(i,value){
  if(!shapeKey)return;
  for(const k of [shapeKey,...(twin?[C.bonePair(shapeKey)]:[])]){
   if(!mesh.joints.includes(k))continue;
   if(i==null)delete shape[k];
   else{
    (shape[k]??=[100,100,100])[i]=value;
    if(shape[k].every(x=>x===100))delete shape[k];
   }
  }
  sync();schedule(false,true);
 }
 function closer(on){
  view.head=on;view.zoom=1;view.yaw=0;view.pitch=0;sync();schedule();
 }
 async function saveImage(sprite,title){
  try{C.download(await C.toBlob(sprite),C.filename(title).slice(0,60)+'.png')}catch(e){tell(e.message)}
 }
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b||drag||applying)return;
  const {sk:key,mask,swatch,skinTab,brush}=b.dataset;
  if(skinTab){mode(skinTab);return}
  if(mask){
   record();const fresh=!face;
   face={...C.newFace(mask,face?.box||mesh.box),...(face?{flip:face.flip,colors:face.colors}:{})};
   if(fresh){boxArea();closer(true)}
   schedule(true);sync();return;
  }
  if(swatch){$('sk-color').value=swatch;selectPen('pencil');mode('paint');return}
  if(brush||Object.hasOwn(paintNames,key)){selectPen(brush||key);mode('paint');return}
  if(key==='undo')return restore(history,redo);
  if(key==='redo')return restore(redo,history);
  if(key==='turn')turn=true;
  if(key==='model-paint')mode('paint');
  if(key==='full'||key==='closer')closer(key==='closer');
  if(key==='home')Object.assign(view,{yaw:-21,pitch:7,head:false,zoom:1});
  if(key==='out'||key==='in')view.zoom=C.clamp(view.zoom*(key==='in'?1.2:1/1.2),.5,4);
  if(key==='mirror')mirror=!mirror;
  if(key==='grid')grid=!grid;
  if(key==='pair')twin=!twin;
  if(key==='clear-paint'){record();ink=new Uint8ClampedArray(w*h*4)}
  if(key==='retouch'&&!mob){
   record();ink=ink.slice();
   const y=(8+mesh.line)*m;
   // Deliberately separate from the transparent stencil. The user chooses
   // whether to borrow a row of their own cheek pixels for the four eye cells.
   const sample=C.paintBitmap(base,ink,null).p;
   for(const left of [9,13])for(let x=left*m;x<(left+2)*m;x++)for(let v=y;v<y+m;v++){
    const from=((v+m)*w+x)*4;
    ink.set(sample.subarray(from,from+4),(v*w+x)*4);
   }
   tell(L('已用眼睛下方的颜色修底，可撤销。导出的透明表情不包含修底。','Used the pixels below the eyes. Undo is available. Face PNGs exclude this touch-up.'));
  }
  if(key==='clear-face'){record();face=null}
  if(key==='flip-face'&&face){record();face.flip=!face.flip}
  if(key==='reset-part'){record();changeShape(null)}
  if(key==='clear-shape'){record();shape={};pendingShape=true}
  if(key==='center'&&face){record();face.box=mesh.box.slice();boxArea()}
  if(key==='mask-file'&&face)return saveImage(C.faceStencil(face),L('五官','Features')+'-'+name);
  if(key==='import')return $('sk-png').click();
  sync();schedule(true);
 };

 root.addEventListener('input',e=>{
  const q=e.target,d=q.dataset;
  if(q.id==='sk-color'){selectPen('pencil');mode('paint');return}
  if(q.id==='sk-joint'){shapeKey=q.value;sync();return}
  if(q.id==='sk-layer'){view.layer=q.value;schedule();return}
  if(d.coord!=null){
   if(!face||q.value===''||!Number.isInteger(+q.value))return;
   if(group!==q){record();group=q}
   const i=+d.coord;
   face.box[i]=C.clamp(+q.value/m,i>1?Math.max(.125,1/m):-128,128);
  }else if(d.feature||d.featureColor){
   if(!face)return;
   if(group!==q){record();group=q}
   if(d.feature)face[d.feature]=q.value;
   else face.colors[d.featureColor]=q.value;
  }else if(q.id.startsWith('sk-axis')){
   if(group!==q){record();group=q}
   return changeShape(+q.id.slice(-1),+q.value);
  }else return;
  schedule(true);sync();
 });
 root.addEventListener('change',e=>{group=null;if(e.target.dataset.coord!=null)e.target.value=Math.round(face.box[+e.target.dataset.coord]*m)});
 $('sk-png').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
   if(f.type!=='image/png'||f.size>8*1024*1024)throw Error(L('请选择 8 MB 以内的 PNG','Choose a PNG under 8 MB'));
   const im=await C.loadImage(await C.fileString(f));
   if(im.width!==w||im.height!==h)throw Error(L('请选择和贴图尺寸相同的 PNG','Choose a PNG with matching dimensions')+' · '+w+' × '+h);
   if(!root.isConnected)return;
   const pixels=C.readPixels(im).p;
   record();ink=new Uint8ClampedArray(pixels.length);
   for(let k=0;k<ink.length;k+=4){
    if(pixels[k]===base.p[k]&&pixels[k+1]===base.p[k+1]&&pixels[k+2]===base.p[k+2]&&pixels[k+3]===base.p[k+3])continue;
    if(pixels[k+3]<2)ink[k+3]=1;
    else ink.set(pixels.subarray(k,k+4),k);
   }
   tell();sync();schedule(true);
  }catch(e){tell(e.message)}
 };
 function pick(index){
  if(!surface)render();
  const px=surface.p.subarray(index*4,index*4+4);
  if(px[3])$('sk-color').value=rgbHex(px);
  selectPen('pencil');
 }
 function locate(c,e){
  const coords=at(c,e);
  if(c===sheet)return {index:sheetHit(...coords),box:region};
  const hit=modelHit(...coords);
  if(!hit)return {index:-1};
  return {...hit,box:fitRect(hit.box)};
 }
 function touch(e,initial=false){
  const {node,kind,settings}=drag;
  if(kind==='turn'){
   view.yaw=drag.yaw+(e.clientX-drag.x)*.62;
   view.pitch=C.clamp(drag.pitch+(e.clientY-drag.y)*.52,-88,88);
   schedule();return;
  }
  if(kind==='fill'&&!initial)return;
  const {index,box}=locate(node,e);
  if(index==null||index<0){drag.last=-1;return}
  if(!initial&&index===drag.last)return;
  cursor=index;
  if(kind==='move'){
   const [left,top]=drag.offset;
   face.box[0]=C.clamp((index%w-left)/m,-128,128);
   face.box[1]=C.clamp((Math.floor(index/w)-top)/m,-128,128);rect();
  }else{
   const continuous=drag.last>=0&&box.every((n,i)=>n===settings.area[i]);
   settings.area=box;
   canvas.stroke(ink,base,settings,continuous?drag.last:index,index);
  }
  drag.last=index;schedule(true);
 }
 function begin(e){
  if(drag||applying||e.button>2)return;
  const c=e.currentTarget;if(!sheetHit||!modelHit)render();
  const {index,box,joint}=locate(c,e);
  if(tab==='shape'&&c===model&&joint&&e.button===0){shapeKey=joint;sync()}
  const spin=c===model&&(turn||e.button!==0||e.shiftKey||tab==='shape');
  if(!spin){
   if(e.button!==0||index<0){
    if(c===model&&index===-1)tell(L('请点选可绘制的皮肤区域','Choose a paintable area of the skin'));
    return;
   }
   if(pen==='pick'||e.altKey){pick(index);return}
  }
  c.setPointerCapture(e.pointerId);e.preventDefault();
  drag={id:e.pointerId,node:c,last:-1};
  if(spin)Object.assign(drag,{kind:'turn',x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch});
  else if(tab==='face'&&face&&c===sheet){
   record();
   const x=index%w,y=Math.floor(index/w),[X,Y,W,H]=face.box.map(n=>Math.round(n*m));
   const within=x>=X&&y>=Y&&x<X+W&&y<Y+H;
   Object.assign(drag,{kind:'move',offset:within?[x-X,y-Y]:[Math.floor(W/2),Math.floor(H/2)]});
  }else{
   if(tab!=='paint')mode('paint');
   record();ink=ink.slice();tell();
   Object.assign(drag,{kind:pen,settings:{kind:pen,mirror,player:!mob,area:box,color:$('sk-color').value,weight:+$('sk-size').value}});
  }
  touch(e,true);sync();
 }
 function move(e){
  if(drag){if(e.pointerId===drag.id)touch(e);return}
  if(sheetHit&&modelHit){
   const {index}=locate(e.currentTarget,e);
   if(index!==cursor){cursor=index;under()}
  }
 }
 function release(e){
  if(!drag||e.pointerId!==drag.id)return;
  const changed=drag.kind!=='turn';
  drag=null;cursor=-1;
  if(e.type==='pointercancel'&&changed)restore(history,redo);
  else under();
 }
 for(const c of [model,sheet]){
  c.oncontextmenu=e=>e.preventDefault();
  c.onpointerdown=begin;c.onpointermove=move;c.onpointerup=release;c.onlostpointercapture=release;c.onpointercancel=release;
  c.onpointerleave=()=>{if(!drag){cursor=-1;under()}};
 }
 model.addEventListener('wheel',e=>{
  e.preventDefault();view.zoom=C.clamp(view.zoom*Math.exp(-.0018*e.deltaY),.5,4);schedule();
 },{passive:false});
 $('modal').addEventListener('keydown',e=>{
  if(drag||applying||e.isComposing||e.target.matches('input,select'))return;
  const k=e.key.toLowerCase(),meta=e.ctrlKey||e.metaKey;
  if(meta&&['z','y'].includes(k))el(k==='y'||e.shiftKey?'redo':'undo').click();
  else if(!meta&&['b','g','e','i','r'].includes(k))el(({b:'pencil',g:'fill',e:'erase',i:'pick',r:'restore'})[k]).click();
  else return;
  e.preventDefault();e.stopPropagation();
 },{signal:ctrl.signal});
 $('sk-export').onclick=()=>saveImage(C.paintBitmap(base,ink,face).image,name);
 const current=()=>root.isConnected&&A.space===scene&&(mob?back.labels.includes(target):back.actors.includes(target))&&
  back===(A.space?.draft||A.s);
 $('sk-apply').onclick=async()=>{
  if(drag||applying||!current())return;
  applying=true;$('sk-apply').disabled=true;let paintFile='';
  try{
   if(face&&!C.validFace(face)||mob&&!C.validMobShape(shape))throw Error(L('请检查表情或外形设置','Check the expression or shape'));
   if(ink.some(n=>n)){
    const layer=C.canvas(w,h);
    layer.getContext('2d').putImageData(new ImageData(ink,w,h),0,0);
    paintFile=await C.registerImage(layer.toDataURL(),'paint');
   }
   if(!current()){if(paintFile)C.discardImage(paintFile);return}
   const commit=()=>{
    if(paintFile)target.paintFile=paintFile;else delete target.paintFile;
    if(face)target.faceParts=structuredClone(face);else delete target.faceParts;
    if(mob&&Object.keys(shape).length)target.mobShape=structuredClone(shape);else delete target.mobShape;
   };
   if(scene){scene.history.flush();commit();A.close();scene.staging.update();scene.history.flush()}
   else{A.change(commit,true);A.close()}
  }catch(err){
   applying=false;
   if(current()){$('sk-apply').disabled=false;tell(err.message)}
  }
 };
 const observer=new ResizeObserver(size);
 A.disposePanel=()=>{ctrl.abort();observer.disconnect();cancelAnimationFrame(raf)};
 size();observer.observe(sheet);observer.observe(model);tell();selectPen(pen);
 refreshAreas('all');mode('face');
 if(face){boxArea();closer(true)}
};
})();
