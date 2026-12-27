/* Keep the 3D composer in the existing effects dialog. It works on a
   private draft until Apply. A live preview never enters project history. */
(()=>{
'use strict';
const C=window.CoverStudio,T=C.type3D,A=C.app,{$,esc,icon}=A;
const t=(zh,en)=>C.i18n.english?en:zh;
const units={yaw:'°',pitch:'°',bank:'°',depth:'%',azimuth:'°',perspective:'%',bevel:'%',border:'%',mix:'%'};
const faces={brick:['方砖像素','Pixel blocks'],heavy:['极粗黑体','Heavy'],impact:['紧凑粗体','Impact'],yahei:['微软雅黑','YaHei'],song:['宋体','Song'],kai:['楷体','Kai'],round:['幼圆','Round']};
const select=(key,name,values)=>`<label>${name}<select id="t3-${key}">${Object.entries(values).map(([id,n])=>`<option value="${id}">${t(...n)}</option>`).join('')}</select></label>`;
const slider=(k,name)=>{const [lo,hi]=T.limits[k]||[0,16];return `<label>${name}<input data-t3-slider="${k}" type="range" min="${lo}" max="${hi}" step="1" aria-label="${name}"><output></output></label>`};
const colour=(k,name)=>`<label><input data-t3-ink="${k}" type="color" aria-label="${name}">${name}</label>`;
T.open=(host,picked,apply,options={})=>{
 const keep=!!picked?.title3d,initial=picked?.text||t('方块世界','BLOCKS');
 let model=T.start(initial),pending=0,drag=null,dead=false;
 if(keep){
  for(const k of ['text','titleFont','border','color','edge','bottom','sideColor','title3d'])
   if(picked[k]!=null)model[k]=structuredClone(picked[k]);
  if(!Object.hasOwn(faces,model.titleFont))model.titleFont='brick';
 }
 const o=model.title3d,original=structuredClone(o);
 if(options.minDepth)o.depth=Math.max(o.depth,options.minDepth);
 host.innerHTML=`<div class="t3-left">
   <div class="t3-stage">
    <canvas id="t3-board" tabindex="0" aria-label="${t('拖动或用方向键旋转标题','Drag or use arrow keys to rotate the title')}"></canvas>
    <div class="t3-hint"><span>${t('拖动旋转','Drag to rotate')}</span>
    <button type="button" data-t3-do="front">${t('正面','Front')}</button><button type="button" data-t3-do="return">${t('重置角度','Reset view')}</button></div>
   </div>
   <label class="t3-words"><input id="t3-text" type="text" maxlength="48" placeholder="${t('输入标题','Enter a title')}" aria-label="${t('标题文字','Title text')}"><span id="t3-count"></span></label>
   <div class="t3-surfaces">${Object.entries(T.presets).map(([k,v])=>`<button type="button" data-t3-paint="${k}" aria-pressed="false"><canvas width="142" height="76"></canvas><span>${t(...v)}</span></button>`).join('')}</div>
   <div class="t3-picks">${select('font',t('字体','Font'),faces)}${select('tile',t('表面','Surface'),T.tiles)}</div>
   <div class="t3-inks">${colour('color',t('上色','Top'))+colour('bottom',t('下色','Bottom'))+colour('sideColor',t('切面','Side'))+colour('edge',t('描边','Outline'))}</div>
  </div>
  <div class="t3-tools">
   <fieldset><legend>${t('镜头','Camera')}</legend>
   ${slider('yaw',t('左右旋转','Yaw'))+slider('pitch',t('俯仰','Pitch'))+slider('bank',t('侧倾','Roll'))+slider('perspective',t('透视','Perspective'))}</fieldset>
   <fieldset><legend>${t('字形与打光','Shape and light')}</legend>
   ${slider('depth',t('厚度','Depth'))+slider('border',t('描边','Outline'))+slider('bevel',t('亮边','Bevel'))+slider('azimuth',t('光源方向','Light angle'))+slider('mix',t('纹理混合','Texture'))}</fieldset>
   ${picked&&!options.applyTitle?`<label class="t3-replace"><input id="t3-replace" type="checkbox" checked> ${t('更新选中标题','Replace selection')}</label>`:''}
   <div class="t3-actions"><button type="button" data-t3-do="png">${icon('download')} PNG</button><button type="button" class="primary" data-t3-do="apply"></button></div>
   <small>${t('PNG 为透明底，添加到画布后仍可改字。','Export a transparent PNG or add editable text.')}</small>
  </div>`;
 const board=$('t3-board'),input=$('t3-text'),tile=$('t3-tile'),font=$('t3-font'),replace=$('t3-replace');
 const submit=host.querySelector('[data-t3-do=apply]'),save=host.querySelector('[data-t3-do=png]');
 const sliders=host.querySelectorAll('[data-t3-slider]'),inks=host.querySelectorAll('[data-t3-ink]'),swatches=host.querySelectorAll('[data-t3-paint]');
 if(options.minDepth)host.querySelector('[data-t3-slider=depth]').min=options.minDepth;
 input.value=model.text;
 const other=()=>{for(const b of swatches)b.setAttribute('aria-pressed',String(false))};
 function sync(){
  for(const el of sliders){
   const k=el.dataset.t3Slider;
   el.value=k==='border'?model.border:o[k];
   el.nextElementSibling.textContent=+el.value+units[k];
   el.disabled=k==='mix'&&o.tile==='plain';
  }
  for(const el of inks)el.value=model[el.dataset.t3Ink];
  font.value=model.titleFont;tile.value=o.tile;
  submit.textContent=options.applyTitle||(replace?.checked?t('更新标题','Update title'):t('添加到画布','Add to canvas'));
  save.disabled=submit.disabled=!model.text.trim()||model.text.length>48;
  $('t3-count').textContent=input.value.length+' / 48';
 }
 function show(c,src,ratio){
  const g=c.getContext('2d'),k=ratio*Math.min(c.width/src.width,c.height/src.height);
  g.clearRect(0,0,c.width,c.height);
  g.drawImage(src,(c.width-src.width*k)/2,(c.height-src.height*k)/2,src.width*k,src.height*k);
 }
 function render(){
  pending=0;if(dead||!board.clientWidth)return;
  const px=Math.min(2,window.devicePixelRatio||1);
  const w=Math.round(board.clientWidth*px),h=Math.round(board.clientHeight*px);
  if(board.width!==w||board.height!==h){board.width=w;board.height=h}
  show(board,T.render(model,Math.max(300,Math.min(1100,w*1.4))),.93);
 }
 const paint=()=>{sync();if(!pending)pending=requestAnimationFrame(render)};
 for(const b of swatches){
  const trial=T.paint(T.start('Aa'),b.dataset.t3Paint);
  trial.text='AB';trial.title3d.yaw=-16;
  show(b.firstElementChild,T.render(trial,149),.93);
  if(!keep&&b.dataset.t3Paint==='quarry')b.setAttribute('aria-pressed','true');
 }
 const resize=new ResizeObserver(()=>{if(!dead&&board.clientWidth)paint()});resize.observe(board);
 host.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.t3Slider,ink=el.dataset.t3Ink;
  if(el===input)model.text=input.value.replace(/[<>]/g,'');
  else if(el===font)model.titleFont=el.value;
  else if(el===tile){o.tile=el.value;other()}
  else if(k==='border')model.border=+el.value;
  else if(k){o[k]=+el.value;if(k==='mix')other()}
  else if(ink){model[ink]=el.value;other()}
  paint();
 });
 const rotate=(yaw,pitch)=>{
  o.yaw=C.clamp(Math.round(yaw),...T.limits.yaw);
  o.pitch=C.clamp(Math.round(pitch),...T.limits.pitch);paint();
 };
 board.onpointerdown=e=>{
  if(drag||!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:o.yaw,pitch:o.pitch};
  board.setPointerCapture(e.pointerId);
 };
 board.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  rotate(drag.yaw+(e.clientX-drag.x)*.34,drag.pitch-(e.clientY-drag.y)*.34);
 };
 board.onpointerup=board.onlostpointercapture=board.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null};
 board.onkeydown=e=>{
  const delta={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
  if(!delta)return;
  e.preventDefault();e.stopPropagation();
  rotate(o.yaw+delta[0]*(e.shiftKey?10:1),o.pitch+delta[1]*(e.shiftKey?10:1));
 };
 host.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  e.stopPropagation();
  const act=b.dataset.t3Do;
  if(b.hasAttribute('data-t3-paint')){
   T.paint(model,b.dataset.t3Paint);other();b.setAttribute('aria-pressed','true');paint();
  }else if(act==='front'){o.bank=0;rotate(0,0)}
  else if(act==='return'){o.bank=original.bank;rotate(original.yaw,original.pitch)}
  else if(act==='apply'&&model.text.trim()){
   apply({...structuredClone(model),text:model.text.trim()},!!replace?.checked);
  }else if(act==='png'&&model.text.trim()){
   save.disabled=true;
   try{
    const draft={...model,text:model.text.trim()};
    const image=T.render(draft,3072),name=C.filename(draft.text).slice(0,48);
    const blob=await C.toBlob(image);
    C.download(blob,name+'-3D.png');
    A.toast('PNG · '+image.width+' × '+image.height);
   }catch(e){A.toast(e.message)}
   finally{if(!dead)sync()}
  }
 });
 paint();
 return ()=>{dead=true;cancelAnimationFrame(pending);resize.disconnect()};
};
})();
