// A personal home screen. The canvas is never part of the project or export.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon}=A;
const L=(zh,en)=>C.i18n.english?en:zh;
const original=location.origin==='https://editor.athumbnail.invalid'?'assets/stormlight.webp':
 location.protocol==='file:'?'../site/art/stormlight.webp':'../art/stormlight.webp';
const defaults=()=>({image:'',position:42,snow:0});
const identity=()=>window.athInterface?.owner()||'';
const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;
let state=defaults(),load=null,release=()=>{},lifetime=0,scope=null;
function prepare(){
 const owner=identity();
 if(owner!==scope){load=null;scope=owner;state=defaults()}
 return load||(load=C.projectBanner().then(record=>{
  if(!record||scope!==owner||identity()!==owner)return;
  if(valid(record.position))state.position=record.position;
  if(valid(record.snow))state.snow=record.snow;
  if(owner&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(record.image)&&record.image.length<2200000)state.image=record.image;
 }).catch(()=>{}));
}
function snow(canvas){
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),g=canvas.getContext('2d');
 let visible=true,raf=0,stamp=0,flakes=[],w=0,h=0;
 const paint=(now=0)=>{
  raf=0;
  if(!state.snow||document.hidden||!visible||!canvas.isConnected)return;
  if(!motion.matches)raf=requestAnimationFrame(paint);
  if(now&&now-stamp<38)return;
  stamp=now;g.clearRect(0,0,w,h);g.fillStyle='#fff';
  const count=Math.min(300,Math.floor(w*h*state.snow/104000));
  for(let i=0;i<count;i++){
   const f=flakes[i],t=motion.matches?0:now/1000;
   const y=(f.y+t*f.v)%(h+18)-9,x=(f.x+t*f.u+12*Math.sin(f.y+t*.56)+w+30)%(w+30)-15;
   g.globalAlpha=f.a;g.beginPath();g.arc(x,y,f.r,0,Math.PI*2);g.fill();
  }
 };
 const start=()=>{
  cancelAnimationFrame(raf);
  canvas.hidden=!state.snow;
  paint();
 };
 const resize=new ResizeObserver(()=>{
  w=canvas.parentElement.clientWidth;h=canvas.parentElement.clientHeight;
  const r=Math.min(2,devicePixelRatio||1);
  canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);g.setTransform(r,0,0,r,0,0);
  let seed=1927;
  const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
  flakes=Array.from({length:300},()=>{
   const z=rand()**2;
   return {x:rand()*(w+30),y:rand()*(h+18),v:11+z*40,u:4+z*15,r:.57+1.7*z,a:.26+.5*rand()};
  });
  start();
 });
 resize.observe(canvas.parentElement);
 const viewport=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()});
 viewport.observe(canvas.parentElement);
 document.addEventListener('visibilitychange',start);motion.addEventListener('change',start);
 return {start,stop(){
  cancelAnimationFrame(raf);resize.disconnect();viewport.disconnect();
  document.removeEventListener('visibilitychange',start);motion.removeEventListener('change',start);
 }};
}
function markup(){
 const title=L('项目库外观','Library appearance');
 return `<div class="projects-sky"><img class="projects-panorama" alt="" src="${original}"></div>
 <canvas id="project-snowfall" aria-hidden="true"></canvas>
 <button type="button" id="project-appearance" title="${title}" aria-label="${title}" aria-expanded="false" aria-controls="project-personal">${icon('paint')}</button>`;
}
function panel(){
 return `<div id="project-personal" hidden>
  <input type="file" id="project-image" accept="image/jpeg,image/webp,image/png" hidden>
  <button type="button" id="project-upload">${icon('image')}${L('更换背景','Change banner')}</button>
  <label for="project-offset">${L('上下取景','Vertical crop')}<input type="range" id="project-offset" min="0" max="100"></label>
  <label for="project-snow">${L('飘雪','Snowfall')}<input type="range" id="project-snow" min="0" max="100"><output for="project-snow"></output></label>
  <button type="button" id="project-reset">${icon('undo')}${L('恢复默认','Reset')}</button>
 </div>`;
}
function close(){
 ++lifetime;release();release=()=>{};
}
function mount(report){
 close();
 const context=lifetime,root=$('project-personal'),sky=$('project-snowfall'),edit=$('project-appearance');
 const preview=sky.previousElementSibling.querySelector('img'),range=$('project-offset'),snowfall=$('project-snow');
 const upload=$('project-upload'),file=$('project-image'),reset=$('project-reset');
  const particles=snow(sky);
  const refresh=()=>{
   const pending=prepare();
   update();
   pending.then(()=>{if(context===lifetime)update()});
  };
  window.addEventListener('ath-appearance-session',refresh);
  release=()=>{particles.stop();window.removeEventListener('ath-appearance-session',refresh)};
 function update(){
  const permitted=identity()&&scope===identity(),image=permitted&&state.image||original;
  upload.disabled=!permitted;
  upload.lastChild.textContent=permitted?L('更换背景','Change banner'):L('更换背景 · 赞助','Change banner · Sponsor');
  preview.parentElement.classList.toggle('personal',image!==original);
  if(preview.getAttribute('src')!==image)preview.src=image;
  preview.style.objectPosition='73% '+state.position+'%';
  range.value=state.position;snowfall.value=state.snow;
  root.querySelector('output').value=state.snow?state.snow+'%':L('关','Off');
  particles.start();
 }
 const failure=()=>{if(context===lifetime)report(L('背景设置未能保存，请检查本机空间。','Could not save your banner. Check device storage.'))};
 const save=()=>scope===identity()?C.projectBanner({...state,image:scope?state.image:''}).catch(failure):Promise.resolve();
 edit.onclick=()=>{
  root.hidden=!root.hidden;edit.setAttribute('aria-expanded',String(!root.hidden));
 };
 update();
 const ready=prepare().then(()=>{if(context===lifetime)update()});
 upload.onclick=()=>{if(identity()){file.value='';file.click()}};
 file.onchange=async()=>{
  const owner=identity();
  if(!owner||!file.files.length)return;
  upload.disabled=reset.disabled=true;report('');
  try{
   const [result]=await Promise.all([window.ATHArtwork.fromFile(file.files[0]),ready]);
   if(context!==lifetime||scope!==owner||identity()!==owner)return;
   state.image=result.image;state.position=50;update();await save();
  }catch{
   if(context===lifetime)report(L('请选择 32 MB 内、可读取的 PNG、JPG 或 WebP 图片。','Choose a readable PNG, JPG or WebP up to 32 MB.'));
  }finally{reset.disabled=false;upload.disabled=!identity()}
 };
 range.oninput=()=>{state.position=+range.value;update()};
 snowfall.oninput=()=>{state.snow=+snowfall.value;update()};
 range.onchange=snowfall.onchange=save;
 reset.onclick=async()=>{
  await ready;if(context!==lifetime)return;
  state=defaults();report('');update();save();
 };
}
A.projectBanner={markup,panel,mount,close};
})();
