/* A nondestructive optical preview. Close or Escape discards all changes.
   Ray tracing stays independent of the working view and the live monitor. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{icon,esc,option}=A;
const names={spin:'旋转模糊',zoom:'变焦模糊',pan:'方向模糊',tilt:'移轴虚化',off:'无模糊'};
const scopes={background:'仅背景',scene:'场景',frame:'整张图'};
const scopeHelp={background:'保留人物、人群和文字的清晰度。',scene:'保留前景文字和贴纸的清晰度。',frame:'连同前景文字和贴纸一起处理。'};
const defaults={spin:[18,32,58,0],zoom:[22,26,54,0],pan:[21,0,0,-14],tilt:[43,23,49,0],off:[0,0,0,0]};
const frameWidth=832;
const row=(key,label,min=0,max=100,unit='%',step=1)=>`<label class="lens-slider"><span>${label}</span>
 <output id="lens-${key}-value" for="lens-${key}"></output><input id="lens-${key}" data-param="${key}" data-unit="${unit}" aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
function selectedPlanes(scene){
 const list=[],cam={...C.orbitCamera(scene.opt),java:!!scene.data.place},dim=C.sceneDimension(scene.data);
 for(const object of C.stageSubjects(scene.draft)){
  const id=C.subjectId(object),p=scene.stands.find(s=>s.id===id&&s.dim===dim);
  if(!p||!object.visible||!C.sceneVisible(C.sceneFlags(scene,false),id))continue;
  const at=p.at.map((n,i)=>n-scene.data.origin[i]);at[1]+=(p.raise||0)+p.height*(p.cut?.25:.6);
  const q=C.projectPoint(cam,at);
  if(q.forward<.1||q.forward>4096)continue;
  list.push({id,name:object.uid?C.elementName(object):object.name,z:q.forward,x:q.x,y:q.y});
 }
 return list;
}
A.applyCoverLens=fx=>A.change(()=>{
 const view=A.s.background.view,rig=view?.cameraRig;
 const k=rig?.items.find(cam=>cam.id===rig.active)||rig?.main;
 for(const obj of [A.s,view,k])if(obj){
  if(C.lensActive(fx))obj.lensFX=structuredClone(fx);else delete obj.lensFX;
 }
});
A.openLens=mode=>{
 const d=A.space;
 if(document.getElementById('lens-dialog')||!A.s&&!d||d?.loading||d?.staging.busy())return;
 if(d?.cameras.remote()?.locked){A.toast('请先解锁输出摄像机');return}
 d?.nav.release();d?.history.flush();
 const scene=d?.cameras.output(),old=d?scene.lensFX:A.s.lensFX;
 const planes=d?selectedPlanes(scene):[],active=d?d.staging.id():A.selection;
 const plane=planes.find(s=>s.id===active)||planes.find(s=>s.id===scene.focus?.id)||planes[0];
 const pt=d?plane:A.frame?.anchors?.get(active)?.center;
 const centre=pt&&(d?[pt.x,pt.y]:pt);
 const canCenter=p=>p&&p[0]>=0&&p[0]<=1280&&p[1]>=0&&p[1]<=720;
 const subjects=d?planes.length:A.s.actors.filter(a=>a.visible).length;
 const fx=C.newLensFX(old||{scope:subjects?'background':'scene',...(mode==='dolly'?{mode:'off',strength:0}:{})});
 if(!old&&subjects===1&&canCenter(centre)){fx.x=Math.round(centre[0]);fx.y=Math.round(centre[1])}
 const initialFX=JSON.stringify(fx);
 const choices=Object.fromEntries(planes.map(({name,z},i)=>['s'+i,name+' · '+z.toFixed(2)]));
 const target=plane?'s'+planes.indexOf(plane):'manual';
 const z0=plane?.z||(scene?.focus?.mode==='manual'?scene.focus.distance:scene?.opt.distance||6);
 const label=d?(d.cameras.list().find(c=>c.id===d.cameras.active())?.name||'主视角'):'2D 画布';
 const panel=document.createElement('dialog');panel.id='lens-dialog';panel.setAttribute('aria-labelledby','lens-heading');
 panel.innerHTML=`<header><h2 id="lens-heading">${icon('camera')}镜头效果</h2><span class="lens-badge">${esc(label)}</span>
  <button type="button" id="lens-close" class="icon" aria-label="关闭">${icon('close')}</button></header>
  <div class="lens-layout">
   <div class="lens-screen"><div class="lens-frame">
    <canvas id="lens-image" width="${frameWidth}" height="${frameWidth*9/16}" tabindex="0" aria-label="拖动设置镜头效果中心"></canvas>
    <div class="lens-guide" aria-hidden="true"><i></i><b></b></div>
    <div class="lens-working" role="status">正在更新预览…</div>
   </div><div class="lens-caption"><span id="lens-hint">拖动画面设置中心，方向键微调</span><span id="lens-xy"></span></div></div>
   <div class="lens-controls scroll">
    ${d?`<nav><button type="button" data-lens-tab="motion">光学效果</button><button type="button" data-lens-tab="dolly">希区柯克变焦</button></nav>`:''}
    <section id="lens-motion">
     <div class="lens-modes">${Object.entries(names).map(([id,n])=>`<button type="button" data-blur="${id}"><i class="lens-symbol ${id}"></i>${n}</button>`).join('')}</div>
     <label class="lens-line"><span>作用范围</span><select id="lens-scope">${option(scopes,fx.scope)}</select></label>
     <p class="lens-tip" id="lens-scope-tip"></p>
     <p class="lens-tip" id="lens-zoom-tip" hidden>变焦模糊只改变画面拖影。要保持主体大小、改变背景透视，请在 3D 布景中使用希区柯克变焦。</p>
     ${row('strength','模糊强度')}${row('angle','方向',-180,180,'°')}${row('radius','清晰范围')}${row('feather','边缘过渡')}
     ${row('fringe','色散')}
     <div class="lens-pair"><button type="button" id="lens-center">画面居中</button>
      <button type="button" id="lens-subject" ${canCenter(centre)?'':'disabled'}>对准主体</button></div>
    </section>
    ${d?`<section id="lens-dolly-page">
     <p class="lens-tip">选好主体，向前推或向后拉。镜头与焦距同步变化，主体所在平面的大小保持不变。</p>
     <label class="lens-line"><span>锁定主体</span><select id="lens-target">${option({...choices,manual:'手动距离'},target)}</select></label>
     <label class="lens-line" id="lens-depth-row"><span>主体距离 (格)</span><input type="number" id="lens-depth" min="0.1" max="4096" step="0.1" value="${+C.clamp(z0,.1,4096).toFixed(2)}"></label>
     ${row('dolly','推拉变焦',-80,200)}
     <div class="lens-pair lens-zooms"><button type="button" data-zoom="-48">推进</button><button type="button" data-zoom="0">原机位</button><button type="button" data-zoom="95">拉远</button></div>
     <div class="lens-readings"><span>主体距离</span><b id="lens-z"></b><span>等效焦距</span><b id="lens-f"></b><span>垂直视野</span><b id="lens-a"></b></div>
     <p class="lens-tip">应用后保存当前机位与焦距。若有方块挡住镜头，可减小推拉幅度。</p>
    </section>`:''}
   </div>
  </div>
  <footer><button type="button" id="lens-before" aria-pressed="false">${icon('split')}对比原图</button>
   <button type="button" id="lens-reset">重置</button><div class="fill"></div><button type="button" id="lens-cancel">取消</button>
   <button type="button" id="lens-apply" class="primary" disabled>应用</button></footer>`;
 const q=sel=>panel.querySelector(sel),each=(sel,fn)=>panel.querySelectorAll(sel).forEach(fn);
 const canvas=q('canvas'),g=canvas.getContext('2d',{willReadFrequently:true}),busy=q('.lens-working');
 const guide=q('.lens-guide'),ok=q('#lens-apply'),reader=d?.lensPreview();
 const raw=C.canvas(canvas.width,canvas.height),original=raw.getContext('2d');
 let ready=false,compare=false,disposed=false,pending=0,timer=0,job=0,redraw=0,refine=0,hide=0;
 let dolly=0,goal=target,manual=C.clamp(z0,.1,4096),currentTab=d&&mode==='dolly'?'dolly':'motion';
 const depth=()=>goal==='manual'?manual:planes[+goal.slice(1)].z;
 const zoom=()=>d?C.dollyZoom(scene.opt,depth(),dolly):null;
 const clear=()=>{
  disposed=true;job++;reader?.stop();cancelAnimationFrame(redraw);
  clearTimeout(timer);clearTimeout(refine);clearTimeout(hide);panel.remove();
 };
 panel.onclose=clear;
 panel.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();panel.close()}
  if((e.ctrlKey||e.metaKey)&&['s','z','y'].includes(e.key.toLowerCase()))e.preventDefault();
 });
 const fail=err=>{if(disposed)return;busy.hidden=false;busy.textContent='预览失败，调整参数后重试';ok.disabled=true;A.warn(err)};
 const actors=new Map();
 const player=job=>{
  const key=job.a.id;
  if(!actors.has(key))actors.set(key,C.multiCast(A.s)?C.castThumbnail(job):C.actorRender(job.a,job.height,job.light));
  return actors.get(key);
 };
 const desk=C.canvas(canvas.width,canvas.height);
 const paint2D=(lensFX,fast=false)=>{
  C.drawCover(desk,{...A.s,lensFX},A.background,desk.width,'',fast,player);return desk;
 };
 let paint=null,originalZoom=null;
 function draw(fast=false){
  if(disposed||!paint)return;
  try{
   if(!ready){original.drawImage(originalZoom||paint(null),0,0,raw.width,raw.height);ready=true}
   g.clearRect(0,0,canvas.width,canvas.height);
   if(compare)g.drawImage(raw,0,0);
   else if(d&&fx.scope!=='background'){
    g.drawImage(originalZoom,0,0,canvas.width,canvas.height);C.lensPass(g,fx,fast);
   }else g.drawImage(paint(fx,fast),0,0,canvas.width,canvas.height);
   if(!pending){ok.disabled=false;busy.hidden=true}
  }catch(err){fail(err)}
 }
 function update(fast=true){
  cancelAnimationFrame(redraw);clearTimeout(refine);
  redraw=requestAnimationFrame(()=>draw(fast));
  if(fast)refine=setTimeout(()=>draw(),140);
 }
 function render(delay=0){
  if(!d){paint=paint2D;update(false);return}
  const ticket=++job;pending=ticket;clearTimeout(timer);ok.disabled=true;busy.hidden=false;busy.textContent='正在更新预览…';
  timer=setTimeout(async()=>{
   try{
    const targetZoom=zoom();
    // The subject slider may have moved before the initial preview loaded.
    // Always compare with the actual starting camera.
    if(!ready&&targetZoom.travel){
     const reference=await reader.frame(C.dollyZoom(scene.opt,depth(),0),frameWidth);
     if(disposed||ticket!==job)return;
     if(!reference)throw Error('请重新打开镜头效果');
     original.drawImage(reference(null),0,0,raw.width,raw.height);ready=true;
    }
    const next=await reader.frame(targetZoom,frameWidth);
    if(disposed||ticket!==job)return;
    if(!next)throw Error('请重新打开镜头效果');
    paint=next;originalZoom=next(null);pending=0;draw();
   }catch(err){if(ticket===job)fail(err)}
  },delay);
}
 function sync(reveal=false){
  const motion=currentTab==='motion';
  q('#lens-motion').hidden=!motion;
  if(d){
   q('#lens-dolly-page').hidden=motion;
   q('#lens-target').value=goal;q('#lens-depth-row').hidden=goal!=='manual';
   const v=zoom();
   q('#lens-z').textContent=depth().toFixed(2)+' → '+v.depth.toFixed(2);
   q('#lens-f').textContent=(v.opt.f*36/1280).toFixed(1)+' mm';
   q('#lens-a').textContent=(Math.atan(360/v.opt.f)*360/Math.PI).toFixed(1)+'°';
   each('[data-lens-tab]',b=>b.setAttribute('aria-pressed',String(b.dataset.lensTab===currentTab)));
   each('[data-zoom]',b=>b.setAttribute('aria-pressed',String(+b.dataset.zoom===dolly)));
  }
  q('#lens-hint').textContent=motion?'拖动画面设置中心，方向键微调':'移动镜头时暂停镜效，停下后恢复';
  q('#lens-xy').textContent=motion?'X '+fx.x+'   Y '+fx.y:'';
  q('#lens-before').setAttribute('aria-pressed',String(compare));
  q('#lens-scope').value=fx.scope;q('#lens-scope-tip').textContent=scopeHelp[fx.scope];
  q('#lens-zoom-tip').hidden=!!d||fx.mode!=='zoom';
  each('[data-blur]',btn=>btn.setAttribute('aria-pressed',String(btn.dataset.blur===fx.mode)));
  each('[data-param]',el=>{
   const key=el.dataset.param;
   const n=key==='dolly'?dolly:fx[key];
   el.value=String(n);q('#lens-'+key+'-value').value=(key==='dolly'&&n>0?'+':'')+n+el.dataset.unit;
   el.closest('label').hidden=key==='angle'?!['pan','tilt'].includes(fx.mode):
    ['strength','radius','feather'].includes(key)&&fx.mode==='off';
  });
  guide.style.left=fx.x/12.8+'%';guide.style.top=fx.y/7.2+'%';
  guide.style.width=(fx.radius*7.2/12.8)+'%';guide.style.rotate=fx.angle+'deg';
  guide.classList.toggle('is-band',fx.mode==='tilt');
  guide.hidden=!motion||compare;
  canvas.classList.toggle('can-aim',motion&&!compare);
  if(reveal){
   clearTimeout(hide);guide.classList.add('aiming');
   hide=setTimeout(()=>guide.classList.remove('aiming'),800);
  }
 }
 function aim(x,y){
  fx.x=C.clamp(Math.round(x),0,1280);fx.y=C.clamp(Math.round(y),0,720);
  compare=false;sync(true);update();
 }
 const drag=e=>{
  const box=canvas.getBoundingClientRect();aim((e.clientX-box.left)*1280/box.width,(e.clientY-box.top)*720/box.height);
 };
 canvas.onpointerdown=e=>{
  if(e.button||currentTab!=='motion'||compare)return;
  canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});drag(e);
 };
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))drag(e)};
 canvas.onkeydown=e=>{
  if(currentTab!=='motion')return;
  const step=e.shiftKey?10:1,dir=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]})[e.key];
  if(!dir)return;
  e.preventDefault();aim(fx.x+step*dir[0],fx.y+step*dir[1]);
 };
 each('[data-param]',el=>el.oninput=()=>{
  const key=el.dataset.param;compare=false;
  if(key==='dolly'){dolly=el.valueAsNumber;sync();render(54)}
  else{fx[key]=el.valueAsNumber;sync(key==='radius'||key==='angle');update()}
 });
 each('[data-lens-tab]',b=>b.onclick=()=>{
  currentTab=b.dataset.lensTab;
  // An unedited demonstration should never smear a new dolly shot.
  if(!old&&currentTab==='dolly'&&JSON.stringify(fx)===initialFX){
   fx.mode='off';fx.strength=0;update(false);
  }
  sync();
 });
 each('[data-blur]',b=>b.onclick=()=>{
  if(fx.mode!==b.dataset.blur){
   fx.mode=b.dataset.blur;
   [fx.strength,fx.radius,fx.feather,fx.angle]=defaults[fx.mode];
  }
  compare=false;sync();update(false);
 });
 each('[data-zoom]',b=>b.onclick=()=>{dolly=+b.dataset.zoom;compare=false;sync();render()});
 if(d){
  q('#lens-target').onchange=e=>{goal=e.target.value;compare=false;sync();if(dolly)render();else update(false)};
  q('#lens-depth').onchange=e=>{
   if(Number.isFinite(e.target.valueAsNumber))manual=C.clamp(e.target.valueAsNumber,.1,4096);
   e.target.value=String(manual);compare=false;sync();if(dolly)render();else update(false);
  };
 }
 q('#lens-scope').onchange=e=>{fx.scope=e.target.value;compare=false;sync();update(false)};
 q('#lens-center').onclick=()=>aim(640,360);
 q('#lens-subject').onclick=()=>{if(canCenter(centre))aim(...centre)};
 q('#lens-before').onclick=()=>{compare=!compare;sync();update(false)};
 q('#lens-reset').onclick=()=>{
  compare=false;dolly=0;Object.assign(fx,C.newLensFX({mode:'off',strength:0}));
  sync();render();
 };
 q('#lens-cancel').onclick=q('#lens-close').onclick=()=>panel.close();
 ok.onclick=()=>{
  const lens=C.lensActive(fx)?fx:undefined;
  if(d&&A.space!==d){panel.close();return}
  if(d)d.cameras.setLens(lens,zoom());else A.applyCoverLens(lens);
  panel.close();
 };
 document.body.appendChild(panel);panel.showModal();sync();render();
};
})();
