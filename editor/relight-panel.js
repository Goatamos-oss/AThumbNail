/* Retouch a portrait at a useful size. All changes stay in this window
   until Apply. Background and actor masks are preserved during composition. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{icon,esc}=A,{clamp}=C,tool=C.relight;
const modes={light:['提亮','sun','#ffe5b0'],shade:['压暗','eye','#152343'],tint:['染色','paint','#9340ff'],erase:['橡皮','erase','#ffffff']};
const colors=['#ffffff','#ffe5b0','#ff984a','#ff4773','#a36aff','#6de9ff','#70efb1','#152343'];
const tips={light:'沿迎光的边缘轻刷，给盔甲和武器加高光。',shade:'压低暗部，保留皮肤纹理。',tint:'为人物添加周围环境的反光颜色。',erase:'擦除局部补光，保留原来的皮肤和装备。'};
const button=(id,label,ic)=>`<button class="icon" id="brush-${id}" aria-label="${label}" title="${label}">${icon(ic)}</button>`;
const row=(key,label,min=0,max=100,step=1)=>`<label class="brush-row"><span>${label}</span><output for="brush-${key}"></output>
 <input id="brush-${key}" aria-label="${label}" data-pen="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
A.openRelight=()=>{
 if(A.space||!A.s||document.getElementById('brush-dialog'))return;
 const actor=A.actor();
 if(!actor?.visible)return A.toast('请先选择一个可见人物');
 const job=C.coverJobs(A.s,1120).find(j=>j.a.id===actor.id&&!j.a.stageLabel);
 if(!job)return A.toast('请先选择一个可见人物');
 const target=job.a;
 const original=C.actorRender(target,Math.min(980,Math.max(650,job.height)),job.light);
 const angle=(target.rotation||0)*Math.PI/180;
 const panel=document.createElement('dialog');
 panel.id='brush-dialog';panel.setAttribute('aria-labelledby','brush-name');
 const userName=!/^(主角|角色\s*\d+|人物\s*\d+)$/.test(actor.name);
 panel.innerHTML=`<header><h2 id="brush-name">${icon('brush')}局部补光</h2><span ${userName?'translate="no"':''}>${esc(actor.name)}</span>
  <div class="fill"></div>${button('undo','撤销','undo')}${button('redo','重做','redo')}${button('close','关闭','close')}</header>
  <div class="brush-layout">
   <div class="brush-stage">
    <div class="brush-wrap"><canvas id="brush-image" tabindex="0" aria-label="在人物上绘制补光"></canvas>
     <i id="brush-cursor" hidden></i><p id="brush-msg" role="status" hidden></p></div>
    <div class="brush-bar">
     <button id="brush-before">${icon('eye')}<span>补光前</span></button>
     <button id="brush-scene">${icon('image')}<span>查看封面</span></button>
     <div class="fill"></div>${button('out','缩小','minus')}<button class="flat" id="brush-fit" title="适应窗口"></button>${button('in','放大','plus')}
    </div>
   </div>
   <div class="brush-config scroll">
    <div class="brush-modes">${Object.entries(modes).map(([id,[label,ic]])=>`<button data-brush="${id}">${icon(ic)}${label}</button>`).join('')}</div>
    <p id="brush-tip"></p>
    <section id="brush-color-box">
     <label><span>笔刷颜色</span><input id="brush-color" type="color" aria-label="笔刷颜色"></label>
     <div id="brush-palette">${colors.map(c=>`<button data-dye="${c}" title="${c}" aria-label="${c}"><i style="background-color:${c}"></i></button>`).join('')}</div>
    </section>
    <section>${row('size','笔刷大小',.25,20,.25)+row('soft','柔边')+row('power','笔触强度',1)}</section>
    <p class="brush-keys">滚轮缩放，右键拖动画面。按住 Alt 点击取色。</p>
    <p>笔触跟随人物移动、旋转和缩放，换动作后请检查位置。</p>
   </div>
  </div><footer><button class="flat" id="brush-reset">${icon('trash')}清空笔触</button>
   <span class="fill"></span><button id="brush-cancel">取消</button><button class="primary" id="brush-apply">${icon('check')}<span>应用到画布</span></button></footer>`;
 const q=sel=>panel.querySelector(sel),each=(sel,fn)=>panel.querySelectorAll(sel).forEach(fn);
 const canvas=q('#brush-image'),g=canvas.getContext('2d',{willReadFrequently:true}),cursor=q('#brush-cursor');
 const cfg={mode:'light',color:modes.light[2],size:4,soft:72,power:58},prior=actor.relight||[];
 const undo=[],redo=[],portraits=new Map(),paints=Object.fromEntries(Object.entries(modes).map(([k,v])=>[k,v[2]]));
 let strokes=prior.slice(),active=null,before=false,scene=false,disposed=false;
 let zoom=1,panX=0,panY=0,drag=null,redraw=0,timer=0,scale=1,space=false;
 const bounds=original.bounds||{left:0,top:0,w:original.w,h:original.h};
 const cx=bounds.left+bounds.w*.5,cy=bounds.top+bounds.h*.5;
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const fit=()=>Math.min((canvas.width-20)/(Math.abs(cs)*bounds.w+Math.abs(sn)*bounds.h),
  (canvas.height-20)/(Math.abs(cs)*bounds.h+Math.abs(sn)*bounds.w))*.92;
 const message=text=>{
  const el=q('#brush-msg');el.textContent=text;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{el.hidden=true},2300);
 };
 const sync=()=>{
  each('[data-brush]',b=>b.setAttribute('aria-pressed',String(b.dataset.brush===cfg.mode)));
  each('[data-dye]',b=>b.setAttribute('aria-pressed',String(b.dataset.dye===cfg.color)));
  q('#brush-color-box').hidden=cfg.mode==='erase';q('#brush-color').value=cfg.color;
  q('#brush-tip').textContent=tips[cfg.mode];
  q('#brush-before').setAttribute('aria-pressed',String(before));q('#brush-scene').setAttribute('aria-pressed',String(scene));
  q('#brush-fit').textContent=Math.round(zoom*100)+'%';
  for(const k of ['in','out','fit'])q('#brush-'+k).disabled=scene;
  q('#brush-reset').disabled=!strokes.length;
  q('#brush-undo').disabled=!undo.length;q('#brush-redo').disabled=!redo.length;
  each('[data-pen]',el=>{
   el.value=String(cfg[el.dataset.pen]);
   el.closest('label').querySelector('output').value=el.value+(el.dataset.pen==='size'?'':'%');
  });
  canvas.classList.toggle('show-scene',scene);canvas.classList.toggle('pan',space||!!drag?.pan);
  if(scene||before||space||drag?.pan)cursor.hidden=true;
 };
 function model(job){
  if(!portraits.has(job.a.id))portraits.set(job.a.id,C.multiCast(A.s)?C.castThumbnail(job):C.actorRender(job.a,job.height,job.light));
  return portraits.get(job.a.id);
 }
 const picture=C.canvas(912,513);
 function draw(){
  if(disposed||!panel.open)return;
  g.clearRect(0,0,canvas.width,canvas.height);
  scale=fit()*zoom;
  if(scene){
   const state={...A.s,actors:A.s.actors.map(a=>a===actor?{...a,relight:before?null:strokes}:a)};
   C.drawCover(picture,state,A.background,picture.width,'',false,model);
   const output=C.platformCrop(picture,state);
   const s=Math.min((canvas.width-24)/output.width,(canvas.height-24)/output.height);
   g.drawImage(output,(canvas.width-output.width*s)*.5,(canvas.height-output.height*s)*.5,output.width*s,output.height*s);
   return;
  }
  const view=before?original:tool.preview(original,strokes,active);
  g.save();g.translate(canvas.width*.5+panX,canvas.height*.5+panY);g.rotate(angle);g.scale(scale,scale);
  g.imageSmoothingEnabled=scale<1.6;g.drawImage(view.img,-cx,-cy);g.restore();
 }
 function queue(){
  cancelAnimationFrame(redraw);redraw=requestAnimationFrame(draw);
 }
 function commit(next){
  undo.push(strokes);if(undo.length>tool.maxStrokes)undo.shift();
  redo.length=0;strokes=next;before=false;sync();queue();
 }
 function history(back){
  if(drag)return;
  const from=back?undo:redo,to=back?redo:undo;
  if(!from.length)return;
  to.push(strokes);strokes=from.pop();before=false;sync();queue();
 }
 const limits=()=>{
  panX=clamp(panX,-canvas.width*zoom*.53,canvas.width*zoom*.53);
  panY=clamp(panY,-canvas.height*zoom*.53,canvas.height*zoom*.53);
 };
 function zoomAt(n,x=canvas.width/2,y=canvas.height/2){
  if(scene||active)return;
  const next=clamp(n,1,6),factor=next/zoom;
  panX=next===1?0:(x-canvas.width*.5)*(1-factor)+panX*factor;
  panY=next===1?0:(y-canvas.height*.5)*(1-factor)+panY*factor;
  zoom=next;limits();cursor.hidden=true;sync();queue();
 }
 function cursorAt(e){
  const rect=canvas.getBoundingClientRect(),ratio=canvas.width/rect.width;
  const x=(e.clientX-rect.left)*ratio,y=(e.clientY-rect.top)*canvas.height/rect.height;
  if(!space&&!scene&&!before&&!drag?.pan){
   cursor.hidden=false;cursor.style.width=cfg.size*original.sc*scale/ratio+'px';
   cursor.style.left=(e.clientX-rect.left)+'px';cursor.style.top=(e.clientY-rect.top)+'px';
  }
  return {x,y};
 }
 function append(x,y){
  const a=(x-canvas.width*.5-panX)/scale,b=(y-canvas.height*.5-panY)/scale;
  const points=active.points,n=points.length;
  const unit=t=>Math.round(clamp(t/original.sc,-512,512)*64)/64;
  const u=unit(a*cs+b*sn+cx-original.anchors.feet[0]),v=unit(-a*sn+b*cs+cy-original.anchors.feet[1]);
  if(n&&Math.hypot(u-points[n-2],v-points[n-1])<Math.min(.38,cfg.size*.14))return;
  if(n/2>=drag.remaining){if(!drag.full)message('已达到笔触上限，可撤销部分笔触');drag.full=true;return}
  points.push(u,v);queue();
 }
 function mode(k){
  if(drag)return;
  cfg.mode=k;cfg.color=paints[k];before=scene=false;sync();queue();
 }
 function color(c){
  paints[cfg.mode]=cfg.color=c;sync();
 }
 canvas.onwheel=e=>{e.preventDefault();const {x,y}=cursorAt(e);zoomAt(zoom*(e.deltaY>0?.85:1/.85),x,y)};
 canvas.onpointerdown=e=>{
  if(drag||e.button>2)return;
  if(scene||before){scene=before=false;sync();queue();return}
  const {x,y}=cursorAt(e);
  if(e.altKey&&cfg.mode!=='erase'){
   const c=g.getImageData(x,y,1,1).data;
   if(c[3])color('#'+Array.from(c.slice(0,3),n=>n.toString(16).padStart(2,'0')).join(''));
   return;
  }
  const pan=space||e.button!==0,remaining=tool.maxDabs-tool.count(strokes);
  if(!pan&&(remaining===0||strokes.length>=tool.maxStrokes)){message('已达到笔触上限，可撤销部分笔触');return}
  canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
  drag={id:e.pointerId,pan,remaining,x,y,ox:panX,oy:panY};
  if(!pan){active={...cfg,points:[]};append(x,y)}
  sync();
 };
 canvas.onpointermove=e=>{
  const {x,y}=cursorAt(e);
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.pan){append(x,y);return}
  panX=drag.ox+x-drag.x;panY=drag.oy+y-drag.y;limits();queue();
 };
 canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  if(active){const {x,y}=cursorAt(e);append(x,y)}
  drag=null;
  if(active){const finished=active;active=null;commit([...strokes,finished])}
  if(e.pointerType==='touch')cursor.hidden=true;
  sync();
 };
 canvas.onpointerleave=()=>{cursor.hidden=true};
 canvas.onlostpointercapture=canvas.onpointercancel=e=>{
  if(drag?.id!==e.pointerId)return;
  active=drag=null;sync();queue();
 };
 q('#brush-in').onclick=()=>zoomAt(zoom*1.5);
 q('#brush-out').onclick=()=>zoomAt(zoom/1.5);
 q('#brush-fit').onclick=()=>zoomAt(1);
 q('#brush-undo').onclick=()=>history(true);
 q('#brush-redo').onclick=()=>history(false);
 q('#brush-reset').onclick=()=>commit([]);
 q('#brush-before').onclick=()=>{before=!before;sync();queue()};
 q('#brush-scene').onclick=()=>{scene=!scene;before=false;sync();queue()};
 each('[data-brush]',b=>b.onclick=()=>mode(b.dataset.brush));
 each('[data-dye]',b=>b.onclick=()=>color(b.dataset.dye));
 each('[data-pen]',el=>el.oninput=()=>{cfg[el.dataset.pen]=el.valueAsNumber;sync()});
 q('#brush-color').oninput=e=>color(e.target.value);
 panel.addEventListener('keydown',e=>{
  e.stopPropagation();
  const key=e.key.toLowerCase();
  if(key==='escape'){e.preventDefault();panel.close();return}
  if(e.ctrlKey||e.metaKey){
   if(['z','y','s'].includes(key))e.preventDefault();
   if(key==='z'||key==='y')history(key==='z'&&!e.shiftKey);
   return;
  }
  if(e.code==='Space'&&e.target===canvas){e.preventDefault();space=true;sync()}
  if(drag||e.target.matches('input'))return;
  if(key==='e')mode('erase');
  if(key==='b')mode('light');
  if(key==='['||key===']'){cfg.size=clamp(cfg.size+(key==='['?-.5:.5),.25,20);sync()}
 });
 panel.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;sync()}});
 const release=()=>{space=false;sync()};
 window.addEventListener('blur',release);
 q('#brush-cancel').onclick=q('#brush-close').onclick=()=>panel.close();
 q('#brush-apply').onclick=()=>{
  if(!tool.valid(strokes))throw Error('局部补光参数无效');
  if(JSON.stringify(prior)!==JSON.stringify(strokes))A.change(()=>{
   if(strokes.length)actor.relight=strokes;else delete actor.relight;
  });
  panel.close();
 };
 const resize=new ResizeObserver(()=>{
  if(disposed)return;
  const dpi=clamp(window.devicePixelRatio,1,1.75);
  canvas.width=Math.max(64,Math.round(canvas.clientWidth*dpi));canvas.height=Math.max(64,Math.round(canvas.clientHeight*dpi));
  limits();queue();
 });
 panel.onclose=()=>{
  disposed=true;window.removeEventListener('blur',release);resize.disconnect();clearTimeout(timer);cancelAnimationFrame(redraw);portraits.clear();panel.remove();
 };
 document.body.appendChild(panel);panel.showModal();resize.observe(q('.brush-wrap'));sync();
};
})();
