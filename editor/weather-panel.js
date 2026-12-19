/* Preview independently of the document. Only Apply creates an undo entry. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{icon}=A;
const slider=(key,label,unit='%')=>{
 const [min,max]=C.weatherBounds[key];
 return `<label class="weather-row"><span>${label}</span><output for="weather-${key}"></output>
  <input type="range" id="weather-${key}" data-weather-key="${key}" data-unit="${unit}" aria-label="${label}" min="${min}" max="${max}" step="1"></label>`;
};
const format=n=>String(n).padStart(3,'0');
const size=864;
// Look for clear sky in the output crop. Use the same alpha-aware hits as
// the canvas, so a raised sword or an empty corner of a pose is not a wall.
function placeStrike(f,frame,region){
 const boxes=frame?.boxes?.filter(b=>b.sprite||b.kind==='label'&&!b.cutout)||[];
 const tilt=Math.sin(f.wind*Math.PI/180),span=region.width/1280;
 let best=Infinity;
 for(let i=4;i<=36;i++){
  const u=i/40,end=Math.round(region.x+u*region.width);
  let cost=Math.min(Math.abs(u-.7),Math.abs(u-.33)+.04);
  for(let j=1;j<=10;j++){
   const v=j/10,mid=end-tilt*(1-v)*f.y*.53;
   for(const side of [-1,0,1]){
    const x=mid+side*Math.max(18,51*span);
    if(x<region.x||x>region.x+region.width||C.pickAt(boxes,x,v*f.y))cost+=side?.34:1;
   }
  }
  if(cost<best){f.x=end;best=cost}
 }
}
A.openWeather=preset=>{
 if(A.space||!A.s||document.getElementById('weather-dialog'))return;
 const saved=A.s.weather2D;
 let f=Object.hasOwn(C.weatherStyles,preset)?C.newWeather2D(preset):saved?structuredClone(saved):C.newWeather2D();
 const panel=document.createElement('dialog');
 panel.id='weather-dialog';
 panel.setAttribute('aria-labelledby','weather-title');
 const {x,width}=C.platformBounds(A.s,size,Math.round(size*9/16)),ratio=width/(size*9/16);
 if(f.flash&&(!saved||preset))placeStrike(f,A.frame,C.platformBounds(A.s));
 const choices=Object.entries(C.weatherStyles).map(([id,name])=>`<button type="button" data-weather="${id}">
   <canvas aria-hidden="true" width="176" height="99"></canvas><span>${name}</span></button>`).join('');
 panel.innerHTML=`
  <header><h2 id="weather-title">${icon('weather')}2D 天气</h2>
   <button id="weather-before" class="flat" aria-pressed="false">${icon('eye')}<span>无天气对照</span></button>
   <button class="icon" id="weather-close" aria-label="关闭">${icon('close')}</button></header>
  <div class="weather-layout">
   <section class="weather-studio">
    <div class="weather-viewport">
     <canvas id="weather-image" width="${width}" height="${size*9/16}" tabindex="0" style="--ratio:${ratio}" aria-label="天气预览"></canvas>
     <div id="weather-warning" hidden></div>
    </div>
    <div class="weather-strip">
     <div class="weather-transport">
      <button id="weather-play" class="icon"></button>
      <input id="weather-frame" aria-label="天气帧" type="range" min="0" max="119" step="1">
      <output for="weather-frame" id="weather-count"></output>
      <button id="weather-roll" title="改变分布" aria-label="改变分布">${icon('dice')}<span>换一组</span></button>
     </div>
     <div class="weather-presets" role="group" aria-label="天气预设">${choices}</div>
    </div>
   </section>
   <div class="weather-options scroll">
    <div class="weather-pair"><strong id="weather-name"></strong><label class="weather-enable"><span>启用天气</span><input id="weather-enable" type="checkbox"></label></div>
    <section class="weather-group" id="weather-drops">
     <h3 id="weather-kind"></h3>
     ${slider('density','密度')+slider('size','大小')+slider('opacity','不透明度')+slider('wind','风向','°')+slider('trail','拖尾')+slider('soft','柔化')}
    </section>
    <section class="weather-group">
     <h3>环境与景深</h3>
     <label class="weather-pair"><span>天气颜色</span><input type="color" id="weather-color" aria-label="天气颜色"></label>
     ${slider('night','夜色')+slider('haze','雾气')+slider('front','前景占比')}
     <label class="weather-pair"><span>避开人物面部</span><input id="weather-shelter" type="checkbox"></label>
    </section>
    <section class="weather-group" id="weather-bolt">
     ${slider('flash','闪电亮度')}
     <p id="weather-hint">拖动画面移动闪电，方向键微调。</p>
    </section>
   </div>
  </div>
  <footer>
   <button id="weather-remove" aria-label="移除天气" title="移除天气" ${saved?'':'hidden'}>${icon('trash')}<span>移除天气</span></button>
   <button id="weather-reset" class="flat" aria-label="重置预设" title="重置预设">${icon('undo')}<span>重置预设</span></button>
   <span class="fill"></span>
   <button id="weather-cancel">取消</button>
   <button id="weather-apply" class="primary" disabled>${icon('check')}<span>应用到画布</span></button>
  </footer>`;
 const q=sel=>panel.querySelector(sel),each=(sel,fn)=>panel.querySelectorAll(sel).forEach(fn);
 const image=q('#weather-image'),g=image.getContext('2d',{willReadFrequently:true});
 const desk=C.canvas(size,size*9/16),warning=q('#weather-warning'),ok=q('#weather-apply'),play=q('#weather-play');
 const actors=new Map();
 // Weather does not change a character model, pose or lighting job.
 const player=job=>{
  const key=job.a.id;
  if(!actors.has(key))actors.set(key,C.multiCast(A.s)?C.castThumbnail(job):C.actorRender(job.a,job.height,job.light));
  return actors.get(key);
 };
 let disposed=false,compare=false,playing=false,tick=0,redraw=0,refine=0,base=null;
 function strip(){
  q('#weather-frame').value=String(f.frame);
  q('#weather-count').value=format(f.frame+1)+' / 120';
 }
 function sync(){
  each('[data-weather]',b=>b.setAttribute('aria-pressed',String(b.dataset.weather===f.preset)));
  q('#weather-name').textContent=C.weatherStyles[f.preset];
  q('#weather-kind').textContent={rain:'雨丝',snow:'雪花',ember:'火星',petal:'花瓣',fog:'雾气'}[f.kind];
  q('#weather-drops').hidden=f.kind==='fog';
  q('#weather-trail').closest('label').hidden=f.kind==='petal';
  q('#weather-bolt').hidden=f.kind!=='rain';
  q('#weather-hint').hidden=!f.flash;
  q('#weather-enable').checked=f.enabled;
  q('#weather-shelter').checked=f.shelter;
  q('#weather-color').value=f.color;
  q('#weather-before').setAttribute('aria-pressed',String(compare));
  image.classList.toggle('can-aim',!!f.flash&&f.enabled&&!compare);
  each('[data-weather-key]',el=>{
   const n=f[el.dataset.weatherKey];el.value=String(n);
   el.closest('label').querySelector('output').value=n+el.dataset.unit;
  });
  strip();
 }
 function draw(fast){
  if(disposed||!panel.open)return;
  try{
   if(compare||!f.enabled){
    if(!base){
     base=C.canvas(size,size*9/16);
     C.drawCover(base,{...A.s,weather2D:null},A.background,size,'',false,player);
    }
   }else C.drawCover(desk,{...A.s,weather2D:f},A.background,size,'',fast,player);
   g.clearRect(0,0,width,image.height);g.drawImage(compare||!f.enabled?base:desk,-x,0);
   warning.hidden=true;ok.disabled=false;
  }catch(error){
   stop();ok.disabled=true;warning.textContent='预览失败，调整参数后重试';warning.hidden=false;A.warn(error);
  }
 }
 function update(fast=false){
  cancelAnimationFrame(redraw);clearTimeout(refine);
  redraw=requestAnimationFrame(()=>draw(fast));
  if(fast&&!playing)refine=setTimeout(()=>draw(false),135);
 }
 function stop(){
  playing=false;clearTimeout(tick);
  play.innerHTML=icon('play');play.setAttribute('aria-label','播放天气');play.title='播放天气';
 }
 function advance(){
  if(!playing||disposed||!panel.open)return;
  const start=performance.now();
  f.frame++;strip();draw(true);
  if(f.frame===119){stop();update();return}
  if(playing)tick=setTimeout(advance,Math.max(16,65-(performance.now()-start)));
 }
 function change(fast=false){
  compare=false;f.enabled=true;sync();update(fast);
 }
 function choose(id,reset=false){
  stop();
  if(reset||id!==f.preset){
   const extra=reset?{}:{frame:f.frame,seed:f.seed,shelter:f.shelter};
   f=C.newWeather2D(id,extra);
   if(f.flash)placeStrike(f,A.frame,C.platformBounds(A.s));
  }
  change();
 }
 play.onclick=()=>{
  if(playing){stop();update();return}
  if(f.frame===119)f.frame=0;
  f.enabled=true;compare=false;playing=true;sync();
  play.innerHTML=icon('pause');play.setAttribute('aria-label','暂停天气');play.title='暂停天气';advance();
 };
 q('#weather-frame').oninput=e=>{stop();f.frame=e.target.valueAsNumber;change(true)};
 q('#weather-before').onclick=()=>{stop();compare=!compare;sync();update()};
 q('#weather-enable').onchange=e=>{stop();compare=false;f.enabled=e.target.checked;sync();update()};
 q('#weather-shelter').onchange=e=>{f.shelter=e.target.checked;change()};
 q('#weather-color').oninput=e=>{f.color=e.target.value;change(true)};
 q('#weather-roll').onclick=()=>{f.seed=(f.seed+Math.floor(Math.random()*65534))%65535+1;change()};
 q('#weather-reset').onclick=()=>choose(f.preset,true);
 each('[data-weather-key]',el=>el.oninput=()=>{f[el.dataset.weatherKey]=el.valueAsNumber;change(true)});
 each('[data-weather]',b=>b.onclick=()=>choose(b.dataset.weather));
 const aim=(ix,iy)=>{
  f.x=C.clamp(Math.round(ix),0,1280);f.y=C.clamp(Math.round(iy),0,720);change(true);
 };
 const drag=e=>{
  const rect=image.getBoundingClientRect();
  aim((x+(e.clientX-rect.left)*width/rect.width)*1280/size,720*(e.clientY-rect.top)/rect.height);
 };
 image.onpointerdown=e=>{
  if(e.button||!image.classList.contains('can-aim'))return;
  image.setPointerCapture(e.pointerId);image.focus({preventScroll:true});drag(e);
 };
 image.onpointermove=e=>{if(image.hasPointerCapture(e.pointerId))drag(e)};
 image.onkeydown=e=>{
  if(!image.classList.contains('can-aim'))return;
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(delta){e.preventDefault();const step=e.shiftKey?10:1;aim(f.x+delta[0]*step,f.y+delta[1]*step)}
 };
 function commit(remove){
  if(disposed)return;
  stop();
  if(remove||JSON.stringify(saved)!==JSON.stringify(f))A.change(()=>{if(remove)delete A.s.weather2D;else A.s.weather2D=structuredClone(f)});
  panel.close();
 }
 panel.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();panel.close()}
  if((e.ctrlKey||e.metaKey)&&['s','z','y'].includes(e.key.toLowerCase()))e.preventDefault();
  if(e.key==='Delete'&&saved&&!e.target.matches('input')){e.preventDefault();commit(true)}
 });
 q('#weather-remove').onclick=()=>commit(true);
 q('#weather-cancel').onclick=q('#weather-close').onclick=()=>panel.close();
 ok.onclick=()=>commit(false);
 panel.onclose=()=>{
  disposed=true;stop();clearTimeout(refine);cancelAnimationFrame(redraw);actors.clear();panel.remove();
 };
 document.body.appendChild(panel);panel.showModal();stop();sync();update();
 q('[data-weather][aria-pressed="true"]').scrollIntoView({block:'nearest',inline:'nearest'});
 // Small previews use the current cover, with the same seeded depth bands.
 const thumb=C.canvas(176,99);
 requestAnimationFrame(()=>{
  if(!panel.open||disposed)return;
  const ctx=thumb.getContext('2d');
  if(!base){
   base=C.canvas(size,size*9/16);
   C.drawCover(base,{...A.s,weather2D:null},A.background,size,'',false,player);
  }
  ctx.drawImage(base,0,0,176,99);
  each('[data-weather]',btn=>{
   const c=btn.querySelector('canvas').getContext('2d'),p=C.newWeather2D(btn.dataset.weather);
   c.drawImage(thumb,0,0);C.paintWeather2D(c,p,false);C.paintWeather2D(c,p,true);
  });
 });
};
})();
