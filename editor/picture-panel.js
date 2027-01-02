// The crop editor owns a temporary copy. Applying a drag creates a single
// normal history entry regardless of how many pointer moves it took.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.pictures,A=C.app,{$,btn,details,line,option,esc,note}=A;
const path='o.picture.';
const current=()=>{
 const {kind,obj}=A.selected();
 return kind==='label'&&obj.id==='file'?obj:null;
};
function change(edit){
 const d=current();if(!d)return;
 A.change(()=>{d.picture=edit(P.settings(d))},true);
}
function recipeButtons(list,action,kind){
 return '<div class="photo-presets '+kind+'" data-picture-tools>'+Object.entries(list).map(([id,[name]])=>
  `<button type="button" data-action="${action}" data-val="${id}"><span aria-hidden="true"></span><b>${esc(name)}</b></button>`).join('')+'</div>';
}
A.picturePanel=(d,formFields)=>{
 const style=P.settings(d),data=formFields(k=>style[k.slice(path.length)],'field');
 const slider=(label,key,step=1)=>data.slide(label,path+key,...P.limits[key],step);
 const pick=(label,key)=>data.select(label,path+key,P.choices[key]);
 const color=(label,key)=>data.color(label,path+key);
 const reset=(name,group)=>btn('picture-reset',name,'undo',group,'wide');
 const rows=line(btn('picture-crop','裁切取景','focus'),d.pixelArt?btn('pixel-edit','编辑像素画','pixel'):btn('picture-replace','更换图片','image'));
 const frame=recipeButtons(P.styles,'picture-style','frames')+slider('圆角 (%)','radius',.5)+slider('边框 (%)','border',.1)+color('边框颜色','ink');
 const light=slider('阴影强度 (%)','shadow')+color('阴影颜色','shadowColor')+slider('柔和度 (%)','soft',.1)+
  slider('水平偏移 (%)','dx',.1)+slider('垂直偏移 (%)','dy',.1)+reset('移除投影','shadow');
 const look=recipeButtons(P.presets,'picture-grade','grades')+slider('亮度','brightness')+slider('对比度','contrast')+
  slider('饱和度','saturation')+slider('色相 (°)','hue')+slider('模糊 (%)','blur',.1)+
  color('叠色','tintColor')+slider('叠色强度 (%)','tint');
 const composite=pick('混合模式','blend')+pick('缩放采样','sampling')+data.toggle('上下翻转',path+'flipY');
 return rows+A.screenControls(d)+A.floatPanel(d,formFields)+details('圆角与边框',frame,true,'image')+
  details('图片投影',light,false,'sun')+details('图片调色',look,false,'paint')+
  details('混合与翻转',composite,false,'layers')+reset('重置图片效果','all');
};
function crop(){
 const layer=current(),im=layer&&C.pictureSource(layer);
 if(!im)return;
 const p=P.settings(layer),controller=new AbortController();
 const control=(label,key)=>`<label class="ctrl"><span>${label}</span><select data-photo="${key}">${option(P.choices[key],p[key])}</select></label>`;
 const range=(name,key)=>A.range(name,key,...P.limits[key],p[key],1,'photo');
 A.modal('裁切取景',`<div id="picture-crop">
  <div><div class="photo-board"><div id="crop-frame" tabindex="0" role="group" aria-label="拖动调整画面">
    <canvas id="crop-image"></canvas><div class="photo-thirds"></div></div></div>
    <div class="photo-caption"><span>${layer.placeholder?.w??im.width} × ${layer.placeholder?.h??im.height}</span>${note('拖动图片改变取景，滚轮缩放，双击居中。')}</div>
  </div>
  <div class="photo-fields">${control('裁切比例','ratio')}<div id="crop-custom">${range('宽高比 (%)','aspect')}</div>
    ${control('适配方式','fit')}${range('放大 (%)','zoom')}${range('水平取景','panX')}${range('垂直取景','panY')}
    <button id="crop-center" type="button">居中</button>
  </div></div>`,
  '<button id="crop-reset" type="button">恢复原图比例</button><span class="fill"></span>'+
  btn('close','取消')+'<button id="crop-apply" type="button" class="primary">应用裁切</button>',948);
 const box=$('picture-crop'),frame=$('crop-frame'),view=$('crop-image'),board=frame.parentNode;
 const ctx=view.getContext('2d');
 let raf=0,drag=null;
 const fields=Array.from(box.querySelectorAll('[data-photo]'));
 function sync(key){
  for(const el of fields)if(!key||el.dataset.photo===key){
   const val=p[el.dataset.photo];el.value=val;
   if(el.type==='range')A.synchronise(el,val);
  }
 }
 function paint(){
  raf=0;
  const mapped=P.framed(layer,p),aspect=P.ratio(im,mapped),w=Math.max(1,Math.min(board.clientWidth-36,(board.clientHeight-36)*aspect)),h=w/aspect;
  frame.style.width=w+'px';frame.style.height=h+'px';
  const q=Math.min(2,window.devicePixelRatio||1);
  const image=P.render(im,mapped,Math.ceil(w*q),P.smooth(layer,im));
  view.width=image.width;view.height=image.height;ctx.drawImage(image,0,0);
  const visible=P.layout(im,p,w,h);
  for(const el of fields)if(['panX','panY'].includes(el.dataset.photo))el.disabled=(el.dataset.photo==='panX'?visible.rx:visible.ry)<.01;
 }
 function update(){
  $('crop-custom').hidden=p.ratio!=='custom';
  if(!raf)raf=requestAnimationFrame(paint);
 }
 function adjust(key,value){
  const [min,max]=P.limits[key];p[key]=C.clamp(Math.round(value),min,max);sync(key);update();
 }
 const center=()=>{p.panX=p.panY=0;sync();update()};
 $('crop-center').onclick=center;
 $('crop-reset').onclick=()=>{P.reset(p,P.cropKeys);sync();update()};
 $('crop-apply').onclick=()=>{
  const next=P.settings(layer);
  for(const k of P.cropKeys)next[k]=p[k];
  A.close();if(current()===layer)A.change(()=>{layer.picture=next},true);
 };
 for(const el of fields){
  const k=el.dataset.photo;
  el.oninput=()=>{
   if(el.tagName==='SELECT'){p[k]=el.value;update();return}
   if(!Number.isFinite(el.valueAsNumber))return;
   p[k]=C.clamp(Math.round(el.valueAsNumber),...P.limits[k]);A.synchronise(el,p[k]);update();
  };
  el.onchange=()=>sync(k);
 }
 frame.ondblclick=center;
 frame.onpointerdown=e=>{
  if(e.button!==0||drag)return;
  e.preventDefault();frame.focus({preventScroll:true});frame.setPointerCapture(e.pointerId);
  const {width,height}=frame.getBoundingClientRect();
  const {rx,ry}=P.layout(im,p,width,height);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:p.panX,oy:p.panY,rx,ry};
  frame.classList.add('moving');
 };
 frame.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.rx>.01)adjust('panX',drag.ox+(e.clientX-drag.x)*100/drag.rx);
  if(drag.ry>.01)adjust('panY',drag.oy+(e.clientY-drag.y)*100/drag.ry*(p.flipY?-1:1));
 };
 frame.onlostpointercapture=frame.onpointerup=frame.onpointercancel=e=>{
  if(e.pointerId===drag?.id){drag=null;frame.classList.remove('moving')}
 };
 frame.onwheel=e=>{
  e.preventDefault();if(!drag)adjust('zoom',p.zoom-Math.sign(e.deltaY)*(e.shiftKey?1:5));
 };
 frame.onkeydown=e=>{
  const move={ArrowLeft:['panX',-1],ArrowRight:['panX',1],ArrowUp:['panY',p.flipY?1:-1],ArrowDown:['panY',p.flipY?-1:1]}[e.key];
  if(!move)return;e.preventDefault();adjust(move[0],p[move[0]]+move[1]*(e.shiftKey?1:5));
 };
 const observer=new ResizeObserver(update);observer.observe(board);
 A.draftKeys(controller.signal,e=>{
  if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();$('crop-apply').click()}
 });
 A.disposePanel=()=>{observer.disconnect();controller.abort();cancelAnimationFrame(raf)};
 sync();update();
}
const pinned=(s,d)=>s.frame?.anchors.some(a=>a.id===d.uid)||!!C.placedStand(s.background,d);
function replace(d,scene=A.space){
 if(!d||d.id!=='file'||d.pixelArt)return;
 const owner=scene?.draft??A.s;
 const valid=()=>A.space===scene&&!scene?.loading&&(scene?.draft??A.s)===owner&&owner.labels.includes(d)&&
  !(scene?C.sceneLocked(scene,d.uid):A.locked(d.uid));
 if(!valid())return;
 A.pick('image/png,image/jpeg,image/webp',async([file])=>{
  if(!valid())return;
  const key=await C.imageFile(file,'label');
  if(!valid()){C.discardImage(key);return}
  const swap=()=>{
   if(scene||pinned(owner,d)){
    const old=C.pictureSource(d),p=d.placeholder;
    if(!d.panelSize&&old)d.panelSize=[p?.w??old.width,p?.h??old.height];
   }else if(d.placeholder&&d.floatPanel?.glass===100)d.floatPanel.glass=67;
   d.file=key;delete d.placeholder;
  };
  if(!scene){A.change(swap,true);return}
  scene.history.flush();swap();scene.motionCast.reset();scene.staging.update();scene.history.flush();
 });
}
A.pictureCommands=(key,scene=null)=>{
 const state=scene?.draft??A.s;
 const d=state.labels.find(v=>v.uid===key&&v.id==='file'&&!v.pixelArt);
 if(!d||!scene&&!pinned(state,d)&&!d.placeholder)return [];
 const disabled=scene?C.sceneLocked(scene,key):A.locked(key);
 return [['replace-picture',C.i18n.english?'Replace image':'替换图片','image',()=>replace(d,scene||A.space),disabled]];
};
A.openPictureMenu=(e,key,scene=null)=>{
 if(scene&&Array.isArray(key?.at))return scene.staging.layoutMenu(e,key);
 const actions=A.pictureCommands(key,scene);
 if(scene)actions.push(...scene.staging.layoutCommands(key));
 if(!actions.length)return;
 A.layerMenu(e,C.i18n.english?'Image':'图片',actions);
};
A.pictureActions={
 'picture-crop':crop,
 'picture-style':id=>change(p=>P.style(p,id)),
 'picture-grade':id=>change(p=>P.grade(p,id)),
 'picture-reset':group=>{
  if(group==='shadow'){change(p=>P.reset(p,['shadow','shadowColor','soft','dx','dy']));return}
  const d=current();if(!d||!d.picture)return;
  A.change(()=>{delete d.picture},true);
 },
 'picture-replace':()=>replace(current())
};
})();
