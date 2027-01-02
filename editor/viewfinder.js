(() => {
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon,btn,note,section,bar,range}=A;
const skyStyles={
 day:{name:'晴天',sky:[71,150,238],air:[209,231,255],light:[1,.98,.91],sun:[-.6,.71,-.38],disc:[860,160],haze:.33,base:.57},
 sunset:{name:'夕阳',sky:[98,62,127],air:[255,173,110],light:[1.19,.88,.74],sun:[.61,.35,-.51],disc:[808,216],haze:.66,base:.56},
 night:{name:'月夜',sky:[17,26,68],air:[103,133,197],light:[.72,.85,1.21],sun:[-.41,.66,-.46],night:true,cloud:false,disc:[793,147],haze:.47,base:.39}
};
const pause=()=>new Promise(done=>setTimeout(done,1));
let jobs=[],processing=false;
const thumbWorker=C.makeRayWorker(1);
A.queueScene=(canvas,key,tag)=>{
 jobs.push({canvas,key,tag});
 if(!processing)consume().catch(err=>A.warn(err));
};
async function consume(){
 processing=true;
 try{
  while(jobs.length){
   const {canvas,key,tag}=jobs.shift();
   if(!canvas.isConnected||tag!==C.pack.key+'-'+key)continue;
   const v=C.sceneBuilder(key);await C.prepareVolume(v.world);
   const pic=await thumbWorker.render(v.world,v.cam,288,v.light);
   if(!pic)continue;
   if(A.sceneThumbs.size>80)A.sceneThumbs.clear();
   A.sceneThumbs.set(tag,pic);
   if(canvas.isConnected)canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height);
   await pause();
  }
 }finally{processing=false;thumbWorker.stop()}
}
A.rasterScene=async(id,customView)=>{
 const scene=C.sceneBuilder(id),renderer=C.makeRayWorker();
 try{
  await C.prepareVolume(scene.world);
  const cam=customView?.cam||scene.cam;
  const light={...(customView?.light||scene.light),captureDepth:C.captureZ(customView,A.s.look)};
  const world=customView?.build?(await C.buildField.bake(mapForScene(scene),customView.build)).world:scene.world;
  return await renderer.render(world,cam,[1280,1920,3840].includes(customView?.width)?customView.width:1920,light);
 }finally{renderer.stop()}
};
A.useScene=async id=>{
 A.busy('正在渲染 '+C.sceneById[id].name+'…');
 try{
  const image=await A.rasterScene(id);
  await A.setBackground(image,{kind:'scene',scene:id,name:C.sceneById[id].name});
 }finally{A.busy('')}
};
A.canReframe=b=>b?.kind==='scene'||b?.kind==='world'&&!!b.view?.opt;
A.worldIntro=(resume=null,intent={})=>{
 const retry=resume&&typeof resume==='object'?resume:null;
 A.modal(retry?'重新取景 · 连接原存档':'从存档取景',
  (retry?note('请重新选择「'+(intent.splitTitle||A.s.background.name||'原存档')+'」的存档文件。机位、光源和天空会一起恢复。'):'')+
  `<div class="world-zip">
   ${retry?'':A.cutModes()}
   <button type="button" class="zip-target" data-action="world-file">
    ${icon('folder')}<b>选择或拖入存档</b><span>Java .zip　·　基岩版 .mcworld / .zip</span>
    <small id="world-cut-tip" class="cut-help" hidden>${C.i18n.english?'Choose a save to preview the map and set Y bounds':'选择存档后可在俯视图中框选，再设置高度'}</small>
   </button>
   <button type="button" id="folder-pick">${icon('folder')}${C.i18n.english?'Read a Java world folder':'读取 Java 版存档文件夹'}</button>
   ${retry||!(window.aThumbDesktop||window.chrome?.webview)?'':`<section id="world-online-maps">
    <button type="button" data-map-enable>${C.i18n.english?'Online maps':'在线地图'} · CurseForge</button>
    <div data-map-panel hidden>
     <header class="map-browser-top"><h2>${C.i18n.english?'Browse Java maps':'浏览 Java 地图'}</h2>
      <button type="button" data-map-back>${C.i18n.english?'Back to local import':'返回本地导入'}</button></header>
     <div class="map-search-row"><input type="search" data-map-query aria-label="${C.i18n.english?'Map name or theme':'地图名或主题'}" placeholder="${C.i18n.english?'Search a name or theme, e.g. Christmas':'搜地图名或主题，例如：圣诞、城堡'}" maxlength="100">
      <button type="button" data-map-search>${C.i18n.english?'Search':'搜索'}</button>
      <button type="button" data-map-cancel hidden>${C.i18n.english?'Cancel':'取消请求'}</button></div>
     <details data-map-settings><summary>${C.i18n.english?'CurseForge connection':'CurseForge 连接设置'}</summary>
      <div class="map-settings-row"><input type="password" data-map-key autocomplete="off" aria-label="CurseForge API key" placeholder="CurseForge API key">
      <button type="button" data-map-key-apply>${C.i18n.english?'Remember key':'保存密钥'}</button>
      <button type="button" data-map-key-clear>${C.i18n.english?'Forget':'清除'}</button></div>
      <a href="https://console.curseforge.com/" target="_blank" rel="noopener noreferrer">${C.i18n.english?'Developer console ↗':'打开开发者控制台 ↗'}</a>
     </details>
     <p class="caption" data-map-status role="status"></p>
     <a data-map-external hidden target="_blank" rel="noopener noreferrer">${C.i18n.english?'Search on CurseForge ↗':'在 CurseForge 官网上搜索 ↗'}</a>
     <div class="map-browser-body"><div data-map-results></div><aside data-map-preview></aside></div>
    </div>
   </section>`}
   <div class="zip-guide">
    <div class="zip-sample"><b>Java 版</b>
     <p>退出世界后，点「编辑 → 打开世界文件夹」。返回上一级，把整个世界文件夹压缩成 ZIP。</p>
     <code>level.dat + region/ (.mca / .mcr)</code>
    </div>
    <div class="zip-sample"><b>基岩版</b>
     <p>在世界设置中选择「导出世界」，直接打开 .mcworld。已有世界文件夹也可压缩成 ZIP。</p>
     <code>level.dat + db/</code>
    </div>
   </div>
   <label class="ctrl"><span>初始取景范围</span><select id="world-load-size"><option value="auto"${retry?.region?'':' selected'}>自动 · 适配地图</option>${A.option({4:'8 × 8 区块 · 快速',6:'12 × 12 区块 · 标准',8:'16 × 16 区块 · 远景'},retry?.region?.radius||'auto')}</select></label>
   <p class="caption">仅在本机读取存档，布景改动保存在工程中。</p>
   ${btn('java-upgrade','另存为新版世界','download')}
  </div>`,btn('close','取消'),594);
 $('world-load-size').resumeView=retry;$('world-load-size').intent=intent;
 A.enableCutMode();
 if(retry?.region?.selection)$('world-load-size').disabled=true;
 $('folder-pick').onclick=async()=>{
  const fallback=()=>A.pick('',files=>A.readWorld(files,{folder:true}),{directory:true,multiple:true});
  if(!window.showDirectoryPicker){fallback();return}
  try{
   const folder=await window.showDirectoryPicker({mode:'read'});
   if($('folder-pick'))await A.readWorld(folder,{folder:true});
  }catch(err){
   if(err.name==='AbortError')return;
   if(err.name==='SecurityError'||err.name==='NotSupportedError')fallback();
   else A.warn(err);
  }
 };
 const maps=$('world-online-maps');if(maps)A.mountMapSearch(maps);
};
let finder=null;
const deg=Math.PI/180,turn=n=>((n%360)+540)%360-180;
const fov=opt=>Math.round(Math.atan(360/opt.f)*2/deg);
const focal=angle=>360/Math.tan(angle*deg/2);
function frameInfo(data,focus){
 const player=C.playerView(data),shots=[0,1,2].map(i=>C.frameWorld(data,focus,i));
 if(data.islandBounds)shots.push(C.islandView(data));
 return player?[player,...shots]:shots;
}
function environment(d){
 if(d.scene)return {default:{...d.scene.light,name:'原场景'}};
 return {};
}
function preset(d){
 const style=d.lights[d.weather],sun=style.sun||[-.53,.66,-.4];
 const facing=d.baseAngle+(d.data.place?-1:1)*24;
 return {azimuth:d.weather==='sunset'||d.weather==='night'?Math.round(turn(facing)):Math.round(Math.atan2(sun[0],sun[2])/deg),
  altitude:d.weather==='sunset'?13:d.weather==='night'?22:Math.round(Math.asin(C.clamp(sun[1],0,1))/deg),
  fog:Math.round(100*(style.haze??.35)),power:100,shadows:100};
}
function sceneLight(d,live=false,cam=camera(d.opt,d)){
 const {azimuth,altitude,fog,power,shadows}=d.tune;
 const x=azimuth*deg,h=altitude*deg,cos=Math.cos(h);
 const outdoor=C.environmentRealm(d)==='overworld';
 const cycle=!outdoor||d.tune.time==null?null:C.timeLight(d.tune.time);
 // A manually moved light or a framed sun should remain visible even
 // when the automatic orbit is just crossing the horizon.
 if(cycle&&(cycle.altitude!==altitude||cycle.azimuth!==azimuth))cycle.directFade=1;
 const lighting=C.renderLight(d,C.terrainFinish(d,{...(outdoor?d.lights[d.weather]:{light:[1,1,1],base:.57}),...cycle,sun:[Math.sin(x)*cos,Math.sin(h),Math.cos(x)*cos],haze:fog/100,
  shadow:shadows/100*(cycle?.directFade??1),exposure:power/100,worldSun:true,soft:true}),live,cam);
 const studio=d.scene?.light;
 if(d.scene?.arena&&d.weather==='default'&&d.style==='studio'&&!cycle){
  lighting.light=studio.light;lighting.noDisc=true;
 }
 if(studio?.studioGrid&&d.weather==='default')Object.assign(lighting,{studioGrid:studio.studioGrid,
  sky:studio.sky,air:studio.air,cloud:false,noDisc:true,night:false,atmosphere:null,glow:null,haze:0,shafts:0});
 return lighting;
}
// Convert a world-space light into the right/up/towards-viewer axes used
// by the character renderer. Only apply it when the user enables sync.
function actorLight(d,cam=camera(d.opt,d),light=sceneLight(d)){
 const a=(d.tune.azimuth-cam.yaw)*deg;
 const angle=Math.atan2(Math.sin(a)*(cam.java?-1:1),-Math.cos(a))/deg;
 const hex=rgb=>'#'+rgb.map(n=>Math.round(C.clamp(n,0,255)).toString(16).padStart(2,'0')).join('');
 const color=light.light||[1,.96,.9],scale=255/Math.max(1,...color);
 return C.finishLamp(d,{id:'custom',source:'sun',angle:Math.round(angle),elevation:d.tune.altitude,
  tint:hex(color.map(n=>n*scale)),fill:hex(light.air),ambient:Math.round(C.clamp(light.base*d.tune.power+12,15,145)),
  key:Math.round(d.tune.power*(light.night ? .52 : .87)),shadow:Math.round(d.tune.shadows*.64)},light);
}
function sceneInfo(scene){
 const cam=scene.cam,dist=cam.distance||48,angle=cam.yaw*Math.PI/180,v=cam.pitch*Math.PI/180;
 const at=[cam.pos[0]+Math.sin(angle)*Math.cos(v)*dist,cam.pos[1]-Math.sin(v)*dist,cam.pos[2]+Math.cos(angle)*Math.cos(v)*dist];
 const opt={at,angle:cam.yaw,elevation:cam.pitch,distance:dist,side:cam.shift[0]-640,f:cam.f,shiftY:cam.shift[1]};
 return [opt,{...opt,elevation:22,side:40,distance:Math.round(dist*1.22),shiftY:356},{...opt,side:169,distance:Math.round(dist*.9),angle:cam.yaw-16,shiftY:275}];
}
function mapForScene(scene){
 const {width:w,depth:d,height:h,cells:B}=scene.world,top=new Uint16Array(w*d),heights=new Uint16Array(w*d);
 for(let i=0;i<top.length;i++)for(let j=h-1;j>=0;j--){
  if(B[i+j*w*d]){top[i]=B[i+j*w*d];heights[i]=j+1;break}
 }
 return {world:scene.world,defaultRealm:scene.realm,top,heights,origin:[0,0,0],highest:h,lowest:0,focus:scene.focus?[Math.round(scene.focus[0]),Math.round(scene.focus[2])]:[128,60]};
}
function camera(opt,d=finder){
 const cam=C.orbitCamera(opt);
 return {...cam,java:!!d?.data.place,extend:d?.extend!==false};
}
function mapArea(data){
 const {width:w,depth:h}=data.world;
 let left=w,right=0,top=h,bottom=0;
 for(let i=0;i<w*h;i++)if(data.heights[i]){
  const x=i%w,z=Math.floor(i/w);
  left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,z);bottom=Math.max(bottom,z+1);
 }
 if(left>=right)return [0,0,w,h];
 const pad=Math.max(1,Math.ceil(Math.max(right-left,bottom-top)*.035));
 return [left-pad,top-pad,right-left+2*pad,bottom-top+2*pad];
}
// Project the same world-space sun vector used by the volume renderer.
// The ring and off-screen arrow are editor guides, never part of a PNG.
function lightGuide(d,cam){
 const marker=$('world-light'),readout=$('view-origin');
 const {azimuth,altitude}=d.tune;
 const a=(azimuth-cam.yaw)*deg,h=altitude*deg,p=cam.pitch*deg;
 const forward=Math.cos(a)*Math.cos(h);
 const depth=forward*Math.cos(p)-Math.sin(h)*Math.sin(p);
 const right=(cam.java?-1:1)*Math.sin(a)*Math.cos(h);
 const up=Math.sin(h)*Math.cos(p)+forward*Math.sin(p);
 const r=(cam.bank||0)*deg,c=Math.cos(r),s=Math.sin(r);
 const dx=cam.shift[0]-640+cam.f*(right*c+up*s)/Math.max(.08,depth);
 const dy=cam.shift[1]-360-cam.f*(up*c-right*s)/Math.max(.08,depth);
 const scale=Math.min(1,585/Math.max(1,Math.abs(dx)),304/Math.max(1,Math.abs(dy)));
 const outside=scale<1||depth<=.08;
 marker.hidden=false;marker.classList.toggle('outside',outside);
 marker.style.left=(50+dx*scale/12.8)+'%';
 marker.style.top=(50+dy*scale/7.2)+'%';
 marker.style.setProperty('--bearing',Math.atan2(dy,dx)+'rad');
 readout.hidden=false;
 delete readout.dataset.coord;
 readout.textContent=(C.environmentRealm(d)==='overworld'&&d.lights[d.weather].night?'月光':'主光')+' · 方位 '+azimuth.toFixed(1)+'°　高度 '+altitude.toFixed(1)+'°'+
  (depth<=.08?'　镜头后方':outside?'　画外':'');
}
function updateMap(){
 const d=finder;
 updateFlightReadout(d);
 if($('map-area').hidden)return;
 const map=$('map'),g=map.getContext('2d');
 const [x0,z0,w,h]=d.area;
 const scale=Math.max(1,Math.min(8,Math.ceil(320/Math.max(w,h))));
 if(map.width!==w*scale||map.height!==h*scale){map.width=w*scale;map.height=h*scale}
 else{g.resetTransform();g.clearRect(0,0,map.width,map.height)}
 g.imageSmoothingEnabled=false;
 g.scale(scale,scale);g.translate(-x0,-z0);g.drawImage(d.map||=C.worldMap(d.data),0,0);
 const c=camera(d.opt),[x,,z]=d.opt.at,[u,,v]=c.pos,unit=Math.max(w,h)/130;
 const point=(x,z,fill,r=4)=>{
  g.beginPath();g.arc(x,z,r*unit,0,Math.PI*2);g.fillStyle=fill;g.fill();g.strokeStyle='#fff';g.lineWidth=unit;g.stroke();
 };
 if(d.pane==='light'){
  const a=d.tune.azimuth*deg,r=Math.min(w,h)*.36,cx=x0+w/2,cz=z0+h/2;
  const sx=cx+r*Math.sin(a),sz=cz+r*Math.cos(a);
  g.lineWidth=unit;g.strokeStyle='#ffefa7dc';g.beginPath();g.arc(cx,cz,r,0,2*Math.PI);g.stroke();
  const facing=c.yaw*deg;
  g.setLineDash([2.5*unit,2*unit]);g.strokeStyle='#9cc4ff';g.lineWidth=unit*1.6;
  g.beginPath();g.moveTo(cx,cz);g.lineTo(cx+r*Math.sin(facing),cz+r*Math.cos(facing));g.stroke();
  g.setLineDash([]);g.strokeStyle='#ffefa7';g.lineWidth=unit*1.25;
  g.beginPath();g.moveTo(cx,cz);g.lineTo(sx,sz);g.stroke();point(sx,sz,'#ffb342',6);point(cx,cz,'#fff3b4',2);
 }else{
  const len=unit*29,alpha=Math.atan(640/c.f),angle=c.yaw*deg;
  g.beginPath();g.moveTo(u,v);g.arc(u,v,len,Math.PI/2-angle-alpha,Math.PI/2-angle+alpha);g.closePath();
  g.fillStyle='#88bbff85';g.fill();g.strokeStyle='#b2dfff';g.lineWidth=unit;g.stroke();
  if(!d.opt.eye&&!d.opt.fly){
   g.beginPath();g.moveTo(x,z);g.lineTo(u,v);g.strokeStyle='#ffebba';g.lineWidth=unit*1.4;g.stroke();
   point(x,z,'#ff7451');
  }
  point(u,v,'#5587ff');
 }
 d.cameras?.map(g,unit);
 if(d.pane==='light')lightGuide(d,c);
}
// The map is hidden during staging and sky edits. The HUD still belongs
// to the active camera, even when no pixels are being painted on the map.
function updateFlightReadout(d){
 if(d.pane==='light')return;
 $('world-light').hidden=true;
 const el=$('view-origin'),p=d.data.place;
 el.hidden=!p&&!d.opt.fly;
 const alt=$('cloud-altitude');
 const y=(d.opt.fly?d.opt.at:alt?camera(d.opt).pos:d.opt.at)[1]+d.data.origin[1];
 const layer=(alt||d.opt.fly)&&C.cloudRelation(d,y);
 if(alt){
  const line='镜头高度 Y '+y.toFixed(1)+(layer?' · '+layer:'');
  if(alt.dataset.value!==line){alt.textContent=line;alt.dataset.value=line}
  alt.nextElementSibling.hidden=!layer||y<d.sky.height-12||y>=512;
 }
 if(!el.hidden){
  const [ox,oy,oz]=d.data.origin;
  const coord=[d.opt.at[0]+ox,d.opt.at[1]+oy-(d.opt.eye?p?.eye||0:0),d.opt.at[2]+oz].map(n=>d.opt.fly?n.toFixed(1):Math.floor(n));
  const label=d.opt.fly?'飞行':d.opt.eye?'玩家视角':p?.kind==='spawn'?'出生点附近':'取景中心';
  const hint=d.opt.fly&&layer&&y>=d.sky.height-2?' · '+layer:'';
  const text=(p?C.dimensionName(p.dim)+' · ':'')+label+'　X '+coord[0]+'　Y '+coord[1]+'　Z '+coord[2]+hint;
  if(el.dataset.coord!==text){el.textContent=text;el.dataset.coord=text}
  if(d.opt.fly&&p){
   if(document.activeElement!==$('world-x'))$('world-x').value=Math.floor(d.opt.at[0]+ox);
   if(document.activeElement!==$('world-z'))$('world-z').value=Math.floor(d.opt.at[2]+oz);
  }
 }
}
function editSpot(op,id){
 const d=finder;if(!d||d.loading)return;
 const lights=d.draft.fx;
 d.nav.release();d.history.flush();
 if(op==='add'){
  if(lights.length>=C.effectLimit)throw Error('最多叠加 '+C.effectLimit+' 个效果');
  const actor=d.draft.actors.find(a=>a.id===d.staging.id()&&d.stands.some(p=>p.id===a.id));
  const box=d.hitBoxes?.find(b=>b.uid===actor?.id);
  const f=C.spotFor(actor&&{...actor,size:box?.h||actor.size});
  d.spotID=f.uid;lights.push(f);
 }else{
  const i=lights.findIndex(f=>C.isSpot(f)&&f.uid===id);
  if(i<0)return;
  if(op==='delete')lights.splice(i,1);
  else lights[i].visible=!lights[i].visible;
 }
 d.pane='light';d.spotOpen=true;
 showControls();renderPeople(d);d.history.flush();
 $('spot-panel')?.scrollIntoView({block:'nearest'});
}
function connectKick(d){
 const root=$('kick-panel');
 root.ontoggle=()=>{if(root.isConnected)d.kickOpen=root.open};
 for(const el of root.querySelectorAll('[data-kick]')){
  const k=el.dataset.kick.slice(2);
  el.oninput=()=>{
   if(finder!==d||d.loading||el.value==='')return;
   let value=el.type==='checkbox'?el.checked:el.value;
   if(C.kickRanges[k]){
    value=C.clamp(+value,...C.kickRanges[k]);A.synchronise(el,value);
   }
   d.draft.light[k]=value;d.history.schedule();
   requestPeople(d);clearTimeout(d.peopleTimer);
   if(!d.preview.active)d.peopleTimer=setTimeout(()=>renderPeople(d),130);
  };
  el.onchange=()=>{
   if(finder!==d||d.loading)return;
   if(el.type!=='checkbox')el.value=d.draft.light[k];
   d.history.flush();renderPeople(d);
  };
 }
}
function connectSpot(d){
 const root=$('spot-panel');if(!root)return;
 const lights=d.draft.fx.filter(C.isSpot);
 const f=lights.find(f=>f.uid===d.spotID)||lights.at(-1);
 root.ontoggle=()=>{if(root.isConnected)d.spotOpen=root.open};
 const select=$('spot-select');
 if(select)select.onchange=()=>{d.spotID=select.value;d.spotOpen=true;showControls()};
 for(const el of root.querySelectorAll('[data-spot]')){
  const k=el.dataset.spot.slice(2);
  el.oninput=()=>{
   if(finder!==d||d.loading||el.value==='')return;
   if(k==='bind')return;
   if(k==='color')f.color=el.value;
   else{f[k]=C.clamp(+el.value,+el.min,+el.max);A.synchronise(el,f[k])}
   d.history.schedule();
   requestPeople(d);clearTimeout(d.peopleTimer);
   if(!d.preview.active)d.peopleTimer=setTimeout(()=>renderPeople(d),130);
  };
  el.onchange=()=>{
   if(finder!==d||d.loading)return;
   if(k==='bind'){
    d.history.flush();
    if(el.value)Object.assign(f,{bind:el.value,anchor:'feet',x:0,y:0});
    else{
     const box=d.hitBoxes?.find(b=>b.uid===f.bind);
     const marks=box?new Map([[f.bind,{feet:[box.x,box.y+box.h*.5]}]]):null;
     C.releaseFx(f,marks);
    }
    d.spotOpen=true;showControls();
   }else el.value=f[k];
   d.history.flush();renderPeople(d);
  };
 }
}
function showControls(){
 const d=finder,opt=d.opt,light=d.pane==='light',p=d.data.place;
 const mode=$('fly-mode'),staging=d.pane==='stage';
 if(d.pane!=='camera')d.picking=false;
 $('worldview').classList.toggle('picking',!!d.picking);
 $('focus-point').hidden=true;
 $('space-dof').setAttribute('aria-pressed',String(!!d.picking));
 $('space-dof').querySelector('span').textContent=d.picking?'取消对焦':'对焦';
 $('space-instruction').textContent=d.picking?'左键点选对焦 · Esc 取消':light?'右键转光 · 滚轮调曝光':staging?'左键放置 · 右键转动镜头':'左键环绕 · 右键转动镜头';
 $('shots').hidden=$('space-shot-info').hidden=d.pane!=='camera';
 d.history?.schedule();
 $('worldview').classList.toggle('placing',staging);
 $('map-area').hidden=staging||d.pane==='sky';
 d.staging.paint();
 d.cameras?.settings();
 mode.hidden=light||!!d.cameras?.piloting();
 d.nav?.syncSpeed();
 $('worldview').setAttribute('aria-label',light?'调光实时画面':'取景实时画面');
 $('camera-keys').hidden=light;$('light-keys').hidden=!light;
 $('worldview').classList.toggle('lighting',light);
 mode.setAttribute('aria-pressed',String(!!opt.fly));
 mode.querySelector('span').textContent=opt.fly?'返回环绕':'自由飞行';
 const maker=(name,k,min,max,val,step=1)=>range(name,k,min,max,/^(?:stand-(?:height|scale|heading|pitch|roll|rotation|ui-angle|prop-roll)|yaw|angle|bank|elevation|height|distance|side|shiftY|fov|azimuth|altitude)$/.test(k)?+val.toFixed(3):step===1?Math.round(val):+val.toFixed(step<.1?2:1),step,'camera');
 $('finder-pane').innerHTML=bar('finder-pane',[['stage','布景'],['camera','摄像机'],['light','光影'],['sky','天空']],d.pane);
 d.outliner?.sync();
 $('map-title').textContent=light?'点击设置光源方向 · 蓝虚线为镜头朝向':'点击地图选择主体';
 if(staging)d.staging.show(maker);
 else if(light){
  $('lens').innerHTML=C.lightPanel(d,maker);
  connectKick(d);
  connectSpot(d);
  const el=$('lens').querySelector('.mood-library');
  el.ontoggle=()=>{if(el.isConnected)d.moodOpen=el.open};
 }
 else if(d.pane==='sky')C.skyPanel(d,maker,()=>{showControls();d.render();lightRefresh(d)});
 else{
  const target=d.cameras?.optics()||d,opt=target.opt;
  const eye=opt.eye||opt.fly,y=d.data.origin[1],height=d.data.world.height;
  const yaw=eye&&p,high=opt.at[1]+y;
  $('lens').innerHTML=maker(opt.fly?'镜头朝向 (°)':eye?'玩家朝向 (°)':'环绕 (°)',yaw?'yaw':'angle',-180,180,yaw?-opt.angle:opt.angle)+
   maker('俯仰 (°)','elevation',eye?-90:Math.min(-35,Math.floor(opt.elevation)),eye?90:Math.max(81,Math.ceil(opt.elevation)),opt.elevation)+
   maker('垂直视野 (°)','fov',Math.min(7,fov(opt)),Math.max(120,fov(opt)),fov(opt))+
   (eye?maker('镜头高度 Y','height',Math.min(y-16,Math.floor(high)-5),Math.max(y+height+96,Math.ceil(high)+5),high):
    maker('远近 (格)','distance',3,d.maxDistance,opt.distance)+maker('目标高度 Y','height',Math.min(y,Math.floor(high)),Math.max(y+height+70,Math.ceil(high)),high))+
   maker('左右移轴','side',-640,640,opt.side||0)+
   maker('上下移轴','shiftY',0,720,opt.shiftY??340)+maker('横滚 (°)','bank',-180,180,opt.bank||0,.1);
  if(d.data.bounds)$('lens').innerHTML+=A.line(btn('turn-lens','转 90°','','90'),btn('turn-lens','看背面','','180'))+
   '<label class="ctrl"><span>延伸蓝图地面</span><input id="extend-ground" type="checkbox" '+(d.extend?'checked':'')+'></label>';
  d.cameras?.lens();
  C.focusPanel(target,maker,showControls,()=>target.remote?d.cameras.changed():renderPeople(d));
  if($('extend-ground'))$('extend-ground').onchange=e=>{target.extend=e.target.checked;if(target.remote)d.cameras.changed();else{preview().catch(A.warn);photos().catch(A.warn)}};
  if(target.owner?.locked)for(const input of $('lens').querySelectorAll('button,input,select'))input.disabled=true;
 }
 C.mountClock(d,()=>motion(d),()=>{
  // Leave the clock and its keyboard focus mounted while refreshing the
  // dependent light controls. Moon phase appears only at night.
  if(d.pane==='sky')C.skyPanel(d,maker,()=>{showControls();d.render();lightRefresh(d)});
  if(d.pane==='light')updateMap();
  lightRefresh(d);d.history?.flush();
 },(key,value)=>{
  if(d.loading)return;
  d.history?.flush();d.sky[key]=value;showControls();d.render();lightRefresh(d);d.history?.flush();
  $(key==='realm'?'realm-select':'nether-type')?.focus({preventScroll:true});
 });
 for(const el of $('shots').querySelectorAll('button'))el.setAttribute('aria-pressed',String(+el.dataset.val===d.selected));
 updateMap();
}
// The fast first frame can precede the pinned vanilla model data.
// Refresh just the palette and workers. Preserve camera, lights, terrain,
// object selection and history even when the user has already moved.
function applyModelDetail(d){
 if(finder!==d||d.loading||!d.detailedWorld)return;
 const next=d.detailedWorld;d.detailedWorld=null;
 d.data.world=next;
 if(d.scene)d.scene.world=next;
 d.presented=d.seq;
 $('retry-blocks').hidden=true;
 d.render();photos().catch(A.warn);
}
async function updateModelDetail(d,retry=false){
 if(finder!==d||d.loading||d.fetchingModels||!d.data.world.missingRules)return;
 if(d.detailedWorld)return applyModelDetail(d);
 const version=C.pack.version,world=d.data.world,button=$('retry-blocks');
 d.fetchingModels=true;button.hidden=true;
 $('find-status').textContent=describe(d);
 try{
  const rules=await (retry?C.vanilla.prepareModels(version):C.vanilla.pendingModels(version));
  if(!rules||finder!==d||C.pack.version!==version)return;
  // Leave the previous palette intact until a complete replacement is
  // available. Swapping the world also invalidates worker-side caches.
  const next={...world,packKey:null};
  await C.prepareVolume(next);
  if(finder!==d||next.missingRules||world!==d.data.world||C.pack.version!==version)return;
  d.detailedWorld=next;applyModelDetail(d);
 }finally{
  d.fetchingModels=false;
  if(finder===d&&d.data.world.missingRules&&!d.detailedWorld){
   button.hidden=false;
   if(!d.loading)$('find-status').textContent=describe(d);
  }
 }
}
function describe(d){
 if(d.data.world.missingRules)return d.fetchingModels?'正在加载方块模型…':'部分方块已简化，可联网重试或导入原版客户端 JAR';
 if(d.pane==='stage'&&d.staging?.hint)return d.staging.hint();
 if(d.pane==='stage')return '';
 const p=d.data.place;
 if(!p)return d.scene?'拖动画面转向，滚轮调整远近':'建筑蓝图 · 点击地图改变取景中心';
 const from=p.notice?p.notice:p.kind==='player'?(p.facing?'已读取玩家位置与朝向':'缺少朝向，默认向南'):p.kind==='spawn'?'已定位世界出生点':p.kind==='manual'?'手动定位':'已定位到已生成的区块';
 return from+' · 已读 '+d.data.chunks+' 个区块'+(d.data.failed?' · '+d.data.failed+' 个未能读取':'');
}
function stopMotion(d){
 clearTimeout(d.settle);cancelAnimationFrame(d.raf);d.raf=0;d.pendingFrame=false;
}
// Only pending inputs are coalesced. Present a finished frame even if the
// pointer has moved again, or a continuous drag would show no frames at all.
async function preview(width,live=false){
 const d=finder;if(!d||d.loading)return;
 if(!live)stopMotion(d);
 width??=d.quality.width(live,!!d.performing?.live);
 const request=++d.seq,buildRevision=d.buildRevision,world=d.data.world;
 if(!live)d.lastStill=request;
 if(!live||!d.mapTime||performance.now()-d.mapTime>60){
  if(!d.performing)updateMap();d.mapTime=performance.now();
 }
 const status=$('find-status');
 if(!live||request===1)status.textContent='更新预览…';
 const t=performance.now();
 const cam=camera(d.opt),light=sceneLight(d,live,cam),lamp=actorLight(d,cam,light);
 d.preview.prepare(d.data.world,cam,light);
 const gpu=d.preview.active,matched=$('match-light').checked?lamp:null;
 const motion=gpu&&live?d.motionCast.plan(cam,light,matched):null;
 const [pic,primed]=await Promise.all([
  d.preview.render(d.data.world,cam,width,{...light,quick:live,captureDepth:true},motion,request),
  request>1&&!motion?d.cast.prime(width,cam,light,matched,live):null
 ]);
 if(!pic||finder!==d||d.loading||world!==d.data.world||request<=d.presented||request<d.lastStill||!live&&request!==d.seq){pic?.bitmap?.close();return}
 d.presented=request;d.frame={pic,cam,light,lamp,live,buildRevision};
 const el=$('worldview');
 if(el.width!==pic.width||el.height!==pic.height){el.width=pic.width;el.height=pic.height}
 if(pic.accelerated){
  d.hitBoxes=pic.boxes;d.teamHits=pic.teamHits||null;
  C.presentView(el,pic,true);
  if(!d.performing){d.staging.paint();C.focusIndicator(d);d.cameras?.paint(true);}
 }else renderPeople(d,live,primed);
 if(live){
  d.quality.record(performance.now()-t,gpu,!!d.performing?.live);
  if(d.performing?.live)return;
  const msg=width<d.quality.width(false)?'预览中':'原分辨率预览';
  if(status.textContent!==msg)status.textContent=msg;
 }else status.textContent=describe(d);
 $('accept-view').disabled=$('save-view').disabled=false;
}
function requestPeople(d){
 if(d.peopleRAF||d.loading||finder!==d)return;
 if(d.preview.active){motion(d);return}
 d.peopleRAF=requestAnimationFrame(()=>{
  d.peopleRAF=0;if(!d.loading)renderPeople(d,true);
 });
}
function renderPeople(d,live=false,primed=null){
 if(finder!==d||!d.frame)return;
 if(d.peopleRAF){cancelAnimationFrame(d.peopleRAF);d.peopleRAF=0}
 if(!live)clearTimeout(d.peopleTimer);
 const {pic,cam,light,lamp}=d.frame;
 if(pic.accelerated){
  if(live)motion(d);else d.render();
  return;
 }
 const view=$('worldview');
 // Compose a moving frame on the actual viewport. Keep the terrain
 // canvas pristine for picking, and offscreen captures independent.
 const joined=C.renderStands(d,pic,cam,light,$('match-light').checked?lamp:null,live,primed,view);
 C.presentView(view,joined,live);
 if(!d.performing){d.staging.paint();C.focusIndicator(d);d.cameras?.paint(live);}
}
function motion(d,immediate=false){
 if(d!==finder||d.loading)return;
 if(d.performing?.live&&!d.preview.active&&d.blocks?.pending&&d.skipEditFrame!==d.blocks.version){d.skipEditFrame=d.blocks.version;return}
 d.history?.schedule();
 d.pendingFrame=true;
 if(!d.raf&&!d.inFlight){if(immediate)motionFrame(d);else d.raf=requestAnimationFrame(()=>motionFrame(d))}
 if(!d.performing&&d.pane==='light')lightRefresh(d);
 clearTimeout(d.settle);
 d.settle=setTimeout(()=>{if(finder===d&&!d.loading)preview().catch(A.warn)},d.performing?.live?520:135);
}
// Keep at most one render and one intent. Read the newest camera values
// after presenting the previous frame, even with high-polling mice.
function motionFrame(d){
 d.raf=0;if(!d.pendingFrame||d!==finder||d.loading)return;
 d.pendingFrame=false;d.inFlight=true;
 // Keep slider focus and capture. Do not touch hidden controls.
 const relight=!d.performing&&d.pane==='light';
 if(!d.performing&&(relight||d.pane==='camera'&&!d.cameras?.remote()))for(const key of relight?['azimuth','altitude','power']:['angle','yaw','elevation','distance','fov','height']){
  const el=$('lens').querySelector('input[type=range][data-camera="'+key+'"]');
  if(!el||el.closest('.slide').contains(document.activeElement))continue;
  const exact=relight?d.tune[key].toFixed(key==='power'?0:1):+(key==='yaw'?-d.opt.angle:key==='fov'?fov(d.opt):key==='height'?d.data.origin[1]+d.opt.at[1]:d.opt[key]).toFixed(3);
  const box=el.closest('.slide').querySelector('input[type=number]');
  if(box){box.value=exact;A.synchronise(box,+box.value)}
 }
 preview(undefined,true).catch(A.warn).finally(()=>{
  d.inFlight=false;
  if(d.pendingFrame)motionFrame(d);
 });
}
async function photos(){
 if(finder)finder.shotsStale=false;
 const d=finder;if(!d||d.loading)return;
 const session=++d.photos;
 for(let i=0;i<d.suggestions.length;i++){
  const cam=camera(d.suggestions[i]);
  const pic=await d.tiles.render(d.data.world,cam,304,sceneLight(d,false,cam));
  if(session!==d.photos||d!==finder)return;
  if(pic)$('shot-'+i).getContext('2d').drawImage(pic,0,0,304,171);
 }
}
// Preview a candidate on a copy. Use the thumbnail worker to avoid a
// third full copy of the world, leaving the live camera untouched.
A.previewSceneLook=async(d,look,width)=>{
 if(!d||finder!==d||d.loading)return null;
 d.photos++;clearTimeout(refreshTimer);
 const temp={...d,draft:{...d.draft,look},frame:null};
 const cam=camera(d.opt,d),light=sceneLight(temp),lamp=actorLight(temp,cam,light);
 const pic=await d.tiles.render(d.data.world,cam,width,{...light,captureDepth:true});
 if(!pic||d!==finder)return null;
 return C.renderStands(temp,pic,cam,light,$('match-light').checked?lamp:null);
};
A.useSceneLook=(d,look)=>{
 if(d!==finder||d.loading)return;
 d.history.flush();
 if(look)d.draft.look=look;else delete d.draft.look;
 d.history.flush();showControls();d.render();lightRefresh(d);
};
A.finishLookPreview=d=>{if(d&&d===finder)lightRefresh(d)};
let refreshTimer;
function lightRefresh(d){
 clearTimeout(refreshTimer);
 refreshTimer=setTimeout(()=>{if(finder===d)photos().catch(A.warn)},230);
}
function pickInMap(e){
 const d=finder;if(!d||d.loading)return;
 const [x0,z0,w,h]=d.area,rect=e.currentTarget.getBoundingClientRect(),ratio=Math.min(rect.width/w,rect.height/h);
 const dx=e.clientX-rect.x-rect.width/2,dz=e.clientY-rect.y-rect.height/2;
 if(d.pane==='light'){
  d.tune.azimuth=Math.round(Math.atan2(dx,dz)/deg);showControls();preview().catch(A.warn);lightRefresh(d);return;
 }
 const x=Math.floor(dx/ratio+w/2+x0),z=Math.floor(dz/ratio+h/2+z0);
 const {width,depth}=d.data.world;
 if(x<0||x>=width||z<0||z>=depth||!d.data.heights[x+z*width]){$('find-status').textContent='这里没有可见方块，请点地图中的有色区域';return}
 d.suggestions=frameInfo(d.data,[x,z]);d.selected=d.suggestions[0].eye?1:0;d.opt=structuredClone(d.suggestions[d.selected]);
 if($('world-x')){$('world-x').value=x+d.data.origin[0];$('world-z').value=z+d.data.origin[2]}
 showControls();preview().catch(A.warn);photos().catch(A.warn);
}
// Scene undo entries keep a small index, never thousands of PNG URLs.
// The pinned vanilla clients can be reloaded locally from the verified cache.
function packRef(pack){
 const custom=pack.custom;
 return {version:pack.version,custom:custom?.preset?{preset:custom.preset}:custom};
}
A.changeStagePack=async(d,version,custom,index=null)=>{
 if(!d||finder!==d||d.loading||d.staging.busy())throw Error('请等待当前操作结束');
 const m=d.materials,before=C.holdPack();
 if(index==null){
  const i=m.list.findIndex(t=>t.version===version&&(t.custom===custom||(!t.custom&&!custom)||custom?.preset&&custom.preset===t.custom?.preset));
  if(i===m.index)return;
  if(i>=0)index=i;
 }
 d.history.flush();d.nav.release();stopMotion(d);d.loading=true;d.seq++;d.photos++;
 A.busy(C.i18n?.english?'Updating textures…':'正在更新材质…');
 try{
  await d.blocks.settle();
  if(finder!==d)return;
  if(index===0&&m.base)C.reactivatePack(m.base);
  else if(!await C.selectPack(version,custom))throw Error('材质已更改，请重试');
  const missing=d.draft.labels.find(q=>Object.hasOwn(C.mobs,q.id)&&!C.mobAvailable(q.id));
  if(missing)throw Error('该材质包缺少'+C.mobs[missing.id][0]+'的材质');
  await C.prepareActors({...d.draft,background:{...d.draft.background,view:{teams:d.teams}}});
  if(finder!==d)return;
  await d.blocks.retexture();
  if(finder!==d)return;
  m.base??=before;
  m.index=index??(m.list.push(packRef(C.pack))-1);
  A.sceneThumbs.clear();d.motionCast.reset();d.cast.close();d.cast=C.stageCast(d);
 }catch(e){
  if(finder===d)C.reactivatePack(before);
  throw e;
 }finally{
  if(finder===d){
   d.loading=false;A.busy('');d.staging.update();showControls();
   d.history.flush();if(d.performing?.worldReady){d.performing.worldReady();return}
   d.render();updateModelDetail(d).catch(A.warn);
   if(d.pane==='camera')photos().catch(A.warn);
  }
 }
};
function showFinder(d,restore=null){
 return d.intent?.splitSide?A.openSplitDraft(d,restore,enterFinder):enterFinder(d,restore);
}
async function enterFinder(d,restore){
 if(restore&&!C.validStage(restore))throw Error('布景机位无法读取，请重新选择场景');
 if(restore?.build)d.data=await C.buildField.bake(d.data,restore.build);
 const p=d.data.place;
 const intent=d.intent||{};
 if(intent.fresh)A.mcp?.disconnect();
 d.draft=intent.draft||structuredClone(intent.fresh?C.emptyProject(false):A.s);
 d.lensFX=structuredClone(restore?restore.lensFX:d.draft.lensFX);
 if(intent.fresh&&intent.platformRatio)d.draft.platformRatio=intent.platformRatio;
 d.newIDs=intent.newIDs||[];
 if(intent.takeTitle)d.draft.name=intent.takeTitle;else if(intent.fresh||intent.splitSide&&!intent.splitReframe)d.draft.name=d.scene?C.sceneById[d.id].name:d.data.title.slice(0,100);
 d.map=null;d.seq=0;d.photos=0;d.presented=0;d.lastStill=0;d.area=mapArea(d.data);
 d.suggestions=d.scene?sceneInfo(d.scene):frameInfo(d.data,d.data.focus);
 d.maxDistance=Math.max(180,Math.ceil(Math.max(...d.suggestions.map(o=>o.distance))*2));d.extend=restore?.cam?.extend??!d.data.selection;
 d.selected=restore?.selected??0;d.opt=structuredClone(restore?.opt||d.suggestions[0]);
 d.lights={...environment(d),...skyStyles};
 d.weather=Object.hasOwn(d.lights,restore?.weather)?restore.weather:Object.keys(d.lights)[0];
 d.baseAngle=d.suggestions[0].angle;d.pane=intent.pane||(['light','stage','sky'].includes(restore?.pane)?restore.pane:'camera');
 d.teams=structuredClone(restore?.teams||[]);
 d.objects=structuredClone(restore?.objects||{});d.solo=new Set();
 d.tune=restore?.tune?{...preset(d),...restore.tune}:preset(d);
 C.initFinish(d,restore||(d.scene?.arena?{style:'studio'}:null));
 if(d.scene?.arena&&!restore){
  Object.assign(d.finish,{key:65,ambient:Math.round(d.scene.light.base/.0081),bloom:7,saturation:104,contrast:102,vignette:6});
  d.tune.power=Math.round(d.scene.light.exposure*100);
 }
 d.focus=C.newFocus(restore?.focus);d.sky=C.newSky(d,restore?.sky);
 const example=!restore&&d.scene?.realm?C.setupRealmExample(d):null;
 d.renderer=C.makeSceneRenderer();d.tiles=C.makeRayWorker(1);
 const title=d.scene?C.sceneById[d.id].name:d.data.title;
 const regions=p?d.source.locations.filter(loc=>loc.regionDim):[];
 const dimensions=Object.fromEntries(regions.map(loc=>[loc.regionDim,C.dimensionName(loc.regionDim)]));
 const sourcePicker=regions.length>1?`<label class="world-source">存档维度<select id="world-dimension" aria-label="存档维度" title="读取这个维度实际保存的区块">${A.option(dimensions,p.dim)}</select></label>`:'';
 const locations=p?Object.fromEntries(d.source.locations.map(loc=>[loc.key,loc.name])):{};
 if(p?.kind==='manual')locations.manual='手动定位';
 const coordinates=p?
  sourcePicker+`<div class="locate-source"><select id="world-place" aria-label="定位来源">${A.option(locations,p.key)}</select>
  <select id="world-radius" aria-label="读取区块范围">${A.option({4:'8 × 8 区块',6:'12 × 12 区块',8:'16 × 16 区块'},d.data.radius)}</select></div>
  <div class="row coords"><input type="number" id="world-x" aria-label="世界 X" value="${Math.floor(p.x)}"><input type="number" id="world-z" aria-label="世界 Z" value="${Math.floor(p.z)}">${btn('go-coordinate','定位')}</div>
  <button type="button" id="cut-choose">${icon('crop')}${d.data.selection?(C.i18n.english?'Edit region':'重新框选')+' · '+d.data.world.width+' × '+d.data.world.height+' × '+d.data.world.depth:(C.i18n.english?'Select region':'框选区域')}</button>`:'';
 const names=d.suggestions[0].eye?['玩家视角','正面','俯瞰附近','留出主角位']:['正面','俯视','留出主角位'];
 if(d.data.islandBounds)names.push('全景');
 if(finder&&finder.materials===d.materials)finder.keepMaterials=true;
 A.mountSpace(d,intent.splitName?intent.splitName+' · '+title:title,`<div class="finder"><div>
  <div class="worldpic">
   <canvas id="worldview" width="800" height="450" tabindex="0" aria-label="取景实时画面" aria-describedby="flight-keys"></canvas>
   <canvas id="stand-markers" width="1280" height="720" aria-hidden="true" hidden></canvas>
   <span id="focus-point" hidden aria-hidden="true"></span>
   <span id="world-light" hidden aria-hidden="true"></span>
   <span id="view-origin" hidden></span>
   <div id="fly-controls">
    <button type="button" id="fly-rate" aria-expanded="false" aria-controls="rate-menu"><span>速度</span><b id="rate-now"></b>▾</button>
    <button type="button" id="fly-mode" aria-pressed="false" title="切换自由飞行和环绕取景">${icon('camera')}<span>自由飞行</span></button>
    <section id="rate-menu" hidden aria-label="飞行速度">
     <div class="row"><b>飞行速度</b><span class="fill"></span><output id="rate-value" for="rate-input"></output></div>
     <input id="rate-input" aria-label="调整飞行速度" type="range" min="0" step="1">
     <div class="rate-presets"><button type="button" data-rate="1.4">室内 0.1×</button><button type="button" data-rate="14">默认 1×</button><button type="button" data-rate="28">快速 2×</button></div>
     <small id="rate-help"></small>
    </section>
   </div>
  </div>
  <div id="shots">${names.map((n,i)=>`<button data-action="shot" data-val="${i}"><canvas id="shot-${i}" width="304" height="171"></canvas><span>${n}</span></button>`).join('')}</div>
  <div id="weather"></div>
  <div id="flight-keys"><div class="flight-keys" id="camera-keys"></div><div class="flight-keys" id="light-keys" hidden></div>
   <button id="flight-config" aria-haspopup="dialog" type="button" title="调整转向灵敏度、移动速度与按键">灵敏度与键位</button></div>
  <div class="finder-foot"><button type="button" id="retry-blocks" hidden title="重新下载当前版本的原版方块模型，无需重开存档">重试方块模型</button><p class="caption" id="find-status" role="status">正在计算机位…</p>
   <div class="preview-tools"><select id="preview-backend" aria-label="移动预览加速"><option value="auto">自动加速</option><option value="cpu">仅 CPU</option></select><label>移动预览 <select id="preview-quality" aria-label="移动预览分辨率"></select><small id="preview-tier"></small></label></div></div></div>
  <div><div id="finder-pane"></div><div id="map-area"><div class="section" id="map-title"></div><canvas id="map" aria-label="区域地图，上方为世界负 Z 方向"></canvas>
  ${coordinates}${p&&A.hasLegacySource(d.source)?btn('java-upgrade','另存为新版世界','download'):''}</div><div id="lens"></div></div></div>`,
  (d.scene?.building||d.source?.building?btn('building-file','保存蓝图','download',d.scene?.building||d.source.building):btn('space-world','换存档','folder'))+'<span class="fill"></span>'+
  `<label class="match-light"><input type="checkbox" id="match-light" ${restore?.match||!restore&&intent.pane==='stage'?'checked':''}>同步角色受光</label>
  <select id="world-output" aria-label="背景分辨率">${A.option({1280:'720p',1920:'1080p',3840:'4K'},restore?.width||1920)}</select>
  <button id="save-view" data-action="save-view" disabled>${icon('download')}保存 PNG</button>
  <button id="accept-view" data-action="use-view" class="primary" disabled>${icon('camera')}<span>回到 2D 画布</span></button>`);
 finder=d;
 if(intent.splitSide){
  A.showSplitGuide(d);
  const apply=$('accept-view'),name='应用到'+intent.splitName;
  apply.title='只更新'+intent.splitName+'，保留其他分屏';
  apply.setAttribute('aria-label',name);
  for(const caption of apply.querySelectorAll('span,b'))caption.textContent=name;
  for(const button of $('space-editor').querySelectorAll('[data-action="space-save"],[data-action="space-save-as"]'))button.title='应用到'+intent.splitName+'并保存整个分屏工程';
 }
 $('map').onclick=pickInMap;
 $('retry-blocks').onclick=()=>updateModelDetail(d,true).catch(A.warn);
 if(p){
  if($('world-dimension'))$('world-dimension').onchange=e=>{
   const region=regions.find(loc=>loc.regionDim===e.target.value);
   if(!region||d.loading)return;
   $('world-place').value=region.key;relocate('place').catch(A.warn);
  };
  $('cut-choose').onclick=()=>relocate('select').catch(A.warn);
  $('world-place').onchange=()=>relocate('place').catch(A.warn);
  $('world-radius').onchange=()=>relocate('radius').catch(A.warn);
 }
 const view=$('worldview');
 const remember=e=>{const section=e.target.closest('[data-section]');if(section)d.recentSection=section.dataset.section};
 $('lens').addEventListener('focusin',remember);$('lens').addEventListener('pointerdown',remember);
 d.render=()=>preview().catch(A.warn);d.performMotion=()=>motion(d,true);d.stopPerformMotion=()=>stopMotion(d);
 d.lensPreview=()=>{
  const worker=C.makeRayWorker(1),original=d.cameras.output();
  let stopped=false;
  return {stop(){stopped=true;worker.stop()},syncWorld(world){
   if(!stopped)worker.syncWorld?.(world);
  },async frame(zoom,width){
   const base=d.performing?.output?{...d.cameras.output(),...d.performing.output}:original;
   const world=base.data.world;
   const scene={...base,...zoom.look,opt:zoom.opt,focus:C.newFocus(zoom.look?.focus||base.focus),lensFX:undefined};
   if(scene.focus.mode==='manual')scene.focus.distance=C.clamp(scene.focus.distance-zoom.travel,.1,4096);
   const cam=camera(scene.opt,scene),light=sceneLight(scene),lamp=actorLight(scene,cam,light);
   let pic;
   if(zoom.monitor&&d.performing){
    const fast=sceneLight(scene,true,cam);
    d.preview.prepare(world,cam,fast);
    pic=await d.preview.monitor(world,cam,width,fast);
    if(stopped||finder!==d||world!==d.data.world)return null;
    pic??=await worker.render(world,cam,width,{...fast,quick:true,captureDepth:true});
   }else pic=await worker.render(world,cam,width,{...light,captureDepth:true});
   if(!pic||stopped||finder!==d||world!==d.data.world)return null;
   const matched=$('match-light').checked?lamp:null;
   if(d.performing)return C.perform.screen(scene,pic,cam,light,matched,d,zoom.channel);
   return fx=>C.renderStands({...scene,lensFX:fx},pic,cam,light,matched);
  }};
 };
 // Ask the compositor to present the opaque view without an extra
 // synchronisation frame. Browsers that don't support it keep normal 2D.
 view.getContext('2d',{alpha:false,desynchronized:true});
 C.initRenderProfiles(d,restore);
 d.quality=C.previewQuality(view,$('preview-quality'),$('preview-tier'));
 d.cast=C.stageCast(d);d.motionCast=C.navigationCast(d);
 d.preview=C.navigationPreview(d,$('preview-backend'),d.render);
 d.cameras=C.setupCameras(d,restore?.cameraRig,{controls:showControls,preview:async scene=>{
  const cam=camera(scene.opt,scene),light=sceneLight(scene),lamp=actorLight(scene,cam,light);
  // A render queue supersedes older requests. Keep the monitor separate
  // from both the editor view and the scene suggestion thumbnails.
  const worker=d.monitorRenderer??=C.makeRayWorker(1);
  const pic=await worker.render(scene.data.world,cam,320,{...light,captureDepth:true});
  if(!pic||finder!==d||d.loading)return null;
  return C.renderStands(scene,pic,cam,light,$('match-light').checked?lamp:null);
 }});
 d.blocks=C.attachBuildField(d,restore?.build,data=>{
  if(finder!==d)return;
  d.data=data;d.detailedWorld=null;if(d.scene)d.scene.world=data.world;
  // Rebuild the overview lazily, only if its pane is actually opened.
  d.map=null;d.presented=d.seq;d.photos++;d.shotsStale=true;
  if(!d.loading){
   if(d.performing?.worldReady){d.performing.worldReady();return}
   d.render();updateModelDetail(d).catch(A.warn);
   if(d.pane==='camera')photos().catch(A.warn);
  }
 });
 d.staging=C.setupStaging(d,restore||example,{view,draw:()=>renderPeople(d),live:()=>requestPeople(d),controls:showControls,cam:()=>camera(d.opt),refresh:d.render});
 $('match-light').onchange=()=>{d.syncChanged=true;renderPeople(d);d.history.schedule()};
 d.outliner=A.mountOutliner(d,showControls);
 d.renderPanel=A.mountRenderPanel(d);
 $('world-output').onchange=()=>{d.history?.schedule();d.renderPanel.sync()};
 d.nav=C.attachFlight(d,{view,mode:$('fly-mode'),motion:()=>{motion(d);window.athUsage?.edited()},refresh:showControls});
 A.studioSpace?.mount(d);
 view.onwheel=e=>{
  e.preventDefault();if(d.loading||!e.deltaY)return;
  if(d.staging.buildWheel(e))return;
  if(d.nav.speedWheel(e))return;
  const delta=Math.sign(e.deltaY)*(d.nav.slow(e)?1:3)*(d.nav.wheel??1);
  if(d.pane==='light'){
   d.tune.power=C.clamp(d.tune.power-delta,45,175);motion(d);return;
  }
  if(d.opt.eye||d.opt.fly)d.opt.f=focal(C.clamp(fov(d.opt)+delta,7,120));
  else d.opt.distance=C.clamp(d.opt.distance+delta,3,d.maxDistance);
  motion(d);
 };
 showControls();
 d.materials??={list:[packRef(C.pack)],index:0,base:null};
 d.restorePack=i=>{
  const target=d.materials.list[i];
  if(!target)throw Error('无法恢复材质');
  return A.changeStagePack(d,target.version,target.custom,i);
 };
 d.history=A.spaceHistory(d,()=>({packIndex:d.materials.index,view:viewSettings(d),selectedIDs:d.staging.ids(),selectedTeam:d.staging.team(),platformRatio:d.draft.platformRatio,cropPosition:d.draft.cropPosition,renderWidth:d.draft.renderWidth,trace:d.draft.trace,light:d.draft.light,look:d.draft.look,actors:d.draft.actors,labels:d.draft.labels,fx:d.draft.fx,newIDs:d.newIDs}),s=>{
  const keep=A.keepDesk(document.querySelector('.space-inspector'),$('space-shelf'),$('space-track'));
  const current=d.cameras.save(),hadTeams=new Set(d.teams.map(g=>g.id));
  for(const k of ['platformRatio','cropPosition','renderWidth','trace'])if(s[k]==null)delete d.draft[k];else d.draft[k]=s[k];
  A.traceLayer.sync();
  d.draft.light=s.light;d.draft.look=s.look;d.draft.actors=s.actors;d.draft.labels=s.labels;d.draft.fx=s.fx;d.newIDs=s.newIDs;
  const t=s.view;
  d.lensFX=t.lensFX;
  d.blocks.restore(t.build);
  d.outputProfile=t.render||C.defaultOutput();d.objects=t.objects||{};
  d.style=t.style;d.profile=t.profile;d.finish=t.finish;d.focus=C.newFocus(t.focus);
  d.stands=t.stage;d.teams=t.teams||[];d.weather=t.weather;d.tune=t.tune;d.sky=t.sky;
  d.extend=t.extend;$('world-output').value=t.width;$('match-light').checked=t.match;
  const rig=t.cameraRig;
  const piloting=current?.editing&&rig?.items.find(k=>k.id===current.editing&&k.id===rig.active&&!k.locked);
  if(current?.editing&&!piloting){d.opt=current.main.opt;d.selected=current.main.selected}
  if(piloting){rig.editing=piloting.id;rig.main={...current.main,extend:t.extend,focus:t.focus,lensFX:t.lensFX}}
  if(s.lensEye)Object.assign(d,s.lensEye);
  d.cameras.load(rig,!!piloting);d.cameras.grid();d.renderPanel.sync();
  d.staging.select(s.focusActor,s.selectedIDs,s.selectedTeam,hadTeams);
  showControls();d.render();lightRefresh(d);keep();
 });
 // Let the first camera take priority over the other angle thumbnails.
 preview(undefined,true).then(()=>{
  if(finder!==d||d.loading)return;
  if(intent.seed&&d.frame){d.staging.seed();d.history.reset()}
  else if(d.seq===1)preview().catch(A.warn);
  updateModelDetail(d).catch(A.warn);
  if(intent.tool&&!document.querySelector('dialog[open]'))A.focusSpaceTool?.(intent.tool);
  photos().catch(A.warn);
 }).catch(A.warn);
}
function viewSettings(d){
 // Keep the volume's world origin, never a save path or directory handle.
 const region=d.data.place?{dim:d.data.place.dim,origin:d.data.origin.join(','),radius:d.data.radius,...(d.data.selection?{selection:structuredClone(d.data.selection)}:{})}:undefined;
 const cam=camera(d.opt,d),light=sceneLight(d);
 return {region,cameraRig:d.cameras?.save(),opt:structuredClone(d.opt),lensFX:d.lensFX,selected:d.selected,pane:d.pane,weather:d.weather,tune:{...d.tune},
  style:d.style,profile:d.profile,finish:{...d.finish},sky:{...d.sky},applied:actorLight(d,cam,light),
  ...C.sceneDraft(d,cam,light,true),build:d.buildPlan,focusActor:d.staging.id(),
  width:Number($('world-output').value),match:$('match-light').checked};
}
async function relocate(mode){
 const d=finder;if(!d||d.loading)return;
 const before=d.data,previous=before.place,radius=Number($('world-radius').value);
 const restoring=mode==='radius',view=viewSettings(d);
 const report=message=>{if(d===finder)$('find-status').textContent=message};
 const lock=value=>{
  d.loading=value;
  if($('world-dimension'))$('world-dimension').disabled=value;
  $('cut-choose').disabled=$('accept-view').disabled=$('save-view').disabled=$('world-place').disabled=$('world-radius').disabled=value;
 };
 try{
  d.nav.release();stopMotion(d);d.seq++;d.photos++;lock(true);report('正在定位…');
  let place=previous;
  if(mode==='place'){
   const key=$('world-place').value;
   if(key!=='manual')place=await d.source.position(key);
  }
  if(mode==='manual'){
   const x=$('world-x').valueAsNumber,z=$('world-z').valueAsNumber;
   if(!Number.isInteger(x)||!Number.isInteger(z))throw Error('请输入整数 X 和 Z 坐标');
   place={x,z,dim:previous.dim,key:'manual',kind:'manual'};
  }
  if(d!==finder)return;
  let data;
  if(mode==='select'){
   const prior=before.selection,center=prior?.center;
   const sample=center?await d.source.sample(...center,report,{place,radius}):C.buildField.baseData(before);
   if(d!==finder)return;
   await C.prepareVolume(sample.world);
   if(d!==finder)return;
   data=await A.chooseWorldRegion(d.source,sample,prior);
   if(d!==finder)return;
   if(!data){lock(false);report(describe(d));return}
   place=data.place;
   if(view.cam)view.cam.extend=false;
   if(data.place.dim!==previous.dim){delete view.build;delete view.weather;delete view.tune;view.sky.realm='auto'}
  }else data=await d.source.sample(place.x,place.z,report,{place,radius});
  if(d!==finder)return;
  await C.prepareVolume(data.world);
  if(d!==finder)return;
  if(restoring){
   // Changing the read radius changes the volume origin, not the camera.
   view.opt.at=view.opt.at.map((n,i)=>n+before.origin[i]-data.origin[i]);
   if(view.opt.fly)view.opt.borders=[0,data.world.width-.01,-16,data.world.height+96,0,data.world.depth-.01];
  }else{
   delete view.opt;delete view.selected;
   if(view.cameraRig){
    const main=frameInfo(data,data.focus)[0];
    view.cameraRig={...view.cameraRig,main:{opt:main,focus:C.newFocus(),origin:data.origin,dim:C.sceneDimension(data),selected:0,extend:d.extend},active:'',editing:''};
   }
   if(place.dim!==previous.dim){delete view.weather;delete view.tune;view.sky.realm='auto'}
  }
  await showFinder({source:d.source,data,reframe:d.reframe,intent:{...d.intent,pane:d.pane,draft:d.draft,newIDs:d.newIDs},projectSession:d.projectSession,materials:d.materials,splitBase:d.splitBase,splitFiles:d.splitFiles,splitZIP:d.splitZIP},view);
 }catch(e){
  if(d===finder){
   lock(false);if($('world-dimension'))$('world-dimension').value=previous.dim;
   $('world-place').value=previous.key;$('world-radius').value=before.radius;
   report(describe(d));updateModelDetail(d).catch(A.warn);throw e;
  }
 }
}
A.stopFinder=(keepSpace=false)=>{
 if(importTask){importTask.abort();importTask=null}
 // ZIP selection and progress are overlays. Keep the current 3D draft,
 // its undo stack and workers alive until a replacement actually opens.
 if(keepSpace){finder?.nav?.release();return}
 clearTimeout(refreshTimer);
 if(!finder)return;
 const f=finder;f.blocks?.close();f.outliner?.close();A.unmountSpace(f);f.nav?.close();f.staging?.close();f.cameras?.close();
 clearTimeout(f.peopleTimer);cancelAnimationFrame(f.peopleRAF);stopMotion(f);
 finder=null;f.seq++;f.photos++;
 if(f.materials?.base&&!f.keepMaterials){
  C.reactivatePack(f.materials.base);A.sceneThumbs.clear();
 }
 if(f.intent?.splitSide)A.releaseSplitDraft(f);
 f.preview?.stop();f.motionCast?.reset();f.cast?.close();f.renderer.stop();f.tiles.stop();f.monitorRenderer?.stop();
};
A.camSlider=(el,n)=>{
 const d=finder;if(!d||d.loading)return;
 const k=el.dataset.camera;A.synchronise(el,n);
 if(d.pane==='camera'&&d.cameras?.remote()){
  const x=d.cameras.optics();
  if(x.owner.locked)return;
  if(k.startsWith('focus-'))x.focus[k.slice(6)]=n;
  else if(k==='height')x.opt.at[1]=n-d.data.origin[1];
  else if(k==='yaw')x.opt.angle=-n;
  else if(k==='fov')x.opt.f=focal(n);
  else x.opt[k]=n;
  x.owner.selected=-1;d.cameras.changed();return;
 }
 if(k.startsWith('stand-')||k==='focus-distance'||k==='focus-amount'){
  d.history.schedule();
  if(k.startsWith('focus-'))d.focus[k.slice(6)]=n;else d.staging.set(k,n);
  requestPeople(d);clearTimeout(d.peopleTimer);
  if(!d.preview.active)d.peopleTimer=setTimeout(()=>renderPeople(d),130);
  return;
 }
 if(k.startsWith('sky-')){d.sky[k.slice(4)]=n;lightRefresh(d)}
 else if(k.startsWith('finish-')){d.finish[k.slice(7)]=n;d.profile=d.profile==='match'?'':d.profile;lightRefresh(d)}
 else if(k==='height')d.opt.at[1]=n-d.data.origin[1];
 else if(k==='yaw')d.opt.angle=-n;
 else if(k==='fov')d.opt.f=focal(n);
 else if(Object.hasOwn(d.tune,k))d.tune[k]=n;
 else d.opt[k]=n;
 motion(d);
};
function finalDraft(d){
 const s=structuredClone(d.draft);
 const keep=a=>!d.newIDs.includes(C.subjectId(a))||d.stands.some(p=>p.id===C.subjectId(a));
 s.actors=s.actors.filter(keep);s.labels=s.labels.filter(keep);
 C.layers.prune(s);
 return s;
}
// Only a selection which belongs to this shot can be handed to the canvas.
// Keep these hints out of the serialized world, especially after isolation.
function canvasSelection(d,view,draft){
 if(d.pane!=='stage'||d.staging.team())return null;
 const visible=new Set(C.stageSubjects(draft).filter(a=>a.visible).map(C.subjectId));
 const ids=d.staging.ids().filter(k=>visible.has(k)&&C.sceneVisible(view,k)&&view.stage.some(p=>p.id===k&&p.dim===view.dimension));
 if(!ids.length)return null;
 const opened=Array.from($('lens').querySelectorAll('.stage-group[open]'),g=>g.dataset.section);
 const last=opened.includes(d.recentSection)?d.recentSection:opened.at(-1);
 const section=({death:'死亡倒地',hurt:'受击变红',orientation:'朝向',
  'particles-time':'动画与定格','particles-path':'发射位置与目标','particles-style':'分布与颜色'})[last];
 return {ids,section};
}
A.saveSpaceOnExit=async()=>{
 const d=finder;
 if(!d||d.loading||d.staging.busy())throw Error('请等待当前操作结束');
 d.history.flush();
 if(d.intent?.fresh||d.intent?.splitSide||d.history.dirty()||d.blocks.pending){
  if(!await finishView('close'))throw Error('3D 工程未保存');
 }
};
async function finishView(downloadOnly){
 const d=finder;if(!d||d.loading)return;
 if(d.staging.busy())return;
 let plan;
 if(downloadOnly==='project'||downloadOnly==='save-as'){
  if(d.choosingFile)return;
  d.choosingFile=true;
  try{plan=await A.projectFiles.prepare(A.projects.stageSession(d),d.intent?.splitSide?A.s.name:d.draft.name,downloadOnly==='save-as')}
  finally{d.choosingFile=false}
  if(!plan||finder!==d||d.loading)return;
  downloadOnly='project';
 }
 d.blocks.finishLive();
 if(d.blocks.pending){
  $('find-status').textContent='正在更新搭建的方块…';
  await d.blocks.settle();
  if(finder!==d||d.loading||d.staging.busy())return;
 }
 d.nav.release();stopMotion(d);d.history.flush();
 const target=d.cameras.output(),view=viewSettings(target),{source,data,id,scene}=d;
 const syncLight=view.match?actorLight(target,view.cam,view.light):C.finishGrade(target);
 const draft=finalDraft(d);
 if(target.lensFX)draft.lensFX=structuredClone(target.lensFX);else delete draft.lensFX;
 view.opt.extend=view.cam.extend;
 const name=scene?C.sceneById[id].name:data.title;
 // Keep the original viewport, undo stack and selection alive until the
 // export has succeeded. A cancelled 4K pass must not lose the draft.
 // Stop late GPU fallbacks from replacing this still in the CPU queue.
 // On Windows a warmed scene can stay resident for the next pose or save.
 d.lastStill=d.seq+1;
 const renderer=A.desktop?.acceleration?.active?d.renderer:C.makeRayWorker(),progress=document.createElement('dialog');
 let cancelled=false,download;
 const temporary=[];
 const project=['project','library','close'].includes(downloadOnly);
 const working=project?'正在保存工程':downloadOnly?'正在生成高清 PNG':'正在渲染 2D 背景';
 progress.className='leave-space space-render';
 progress.innerHTML='<b role="status">'+working+' · '+view.width+' × '+Math.round(view.width*9/16)+'</b>'+
  '<div><button type="button">取消渲染</button></div>';
 const cancel=e=>{e.preventDefault();cancelled=true;renderer.stop()};
 progress.oncancel=progress.querySelector('button').onclick=cancel;
 $('space-editor').append(progress);progress.showModal();
 d.loading=true;$('save-view').disabled=$('accept-view').disabled=true;
 try{
  // Preserve terrain depth for 2D compositing, even in a scene without
  // any characters or a focus effect. A direct PNG needs no extra map.
  const pic=await renderer.render(data.world,view.cam,view.width,{...view.light,captureDepth:downloadOnly!==true||C.captureZ(view,draft.look)});
  if(cancelled||finder!==d)return;
  if(!pic)throw Error('未能完成渲染，请减小分辨率后重试');
  if(downloadOnly===true){
   if(finder===d)C.download(await C.toBlob(C.platformCrop(C.renderStands(target,C.finalizeDepth(pic),view.cam,view.light,syncLight),draft)),name+'-'+view.width+'.png');
   return;
  }
  const depthFile=pic.depth?await C.saveDepth(pic):undefined;
  if(depthFile)temporary.push(depthFile);
  if(cancelled||finder!==d)return;
  const info={...(d.reframe?d.reframe:{}),kind:scene?'scene':'world',scene:id||'',building:scene?.building||source?.building||'',name,view,depthFile};
  if(project||d.intent?.splitSide){
   if(finder!==d)return;
   view.workspace='3d';
   draft.background={...C.backdropDefaults(),...C.backdropTone(draft.background),...info,file:await C.registerImage(pic.toDataURL())};
   temporary.push(draft.background.file);
   C.applyStands(draft);if(syncLight)Object.assign(draft.light,syncLight);
   C.validateScene(draft);
   if(d.intent?.splitSide)return await A.acceptSplitTake(d,draft,progress,()=>cancelled||finder!==d,downloadOnly,plan);
   const snapshot=C.serialise(draft,true);
   if(cancelled||finder!==d)return;
   let result;
   if(plan){
    result=await A.projectFiles.write(plan,snapshot);
    if(!result)return;
    download=result.download;
    if(result.link)A.projects.stageSession(d).link=result.link;
   }
   await A.flushDraft();
   if(cancelled||finder!==d)return;
   const cover=C.renderStands(target,C.finalizeDepth(pic),view.cam,view.light,syncLight);
   await A.projects.saveStage(d,snapshot,cover,result?.link);
   if(result?.link)A.toast((C.i18n.english?'Saved · ':'已保存 · ')+result.link.name);
   if(downloadOnly==='close')return true;
   if(downloadOnly==='library'&&!cancelled&&finder===d){
    const card=A.projects.stageSession(d);
    d.keepMaterials=true;progress.close();A.close();
    await A.replace(draft,false,null,{card});temporary.length=0;
    if(!scene)A.worldData={source,data,file:draft.background.file,frames:new Set([draft.background.file])};
    await A.projectHome.show(true);
   }
   return;
  }
  const file=await C.registerImage(pic.toDataURL('image/png'));
  temporary.push(file);
  if(cancelled||finder!==d)return;
  const desk=canvasSelection(d,view,draft);
  if(d.intent?.fresh){
   await A.flushDraft();
   if(cancelled||finder!==d)return;
   A.switchDocument(A.projects.stageSession(d));
  }
  const base=d.materials.base?.pack;
  const previous=base&&!d.intent?.fresh?{...A.snapshot(),pack:{version:base.version,custom:base.custom}}:null;
  d.keepMaterials=true;progress.close();A.close();
  const b=await A.setBackground(file,info,false,previous,syncLight,[],draft,desk,!!d.intent?.fresh);
  temporary.length=0;
  A.canvasStand.remember(b,scene?data:null);
  if(!scene){
   const frames=A.worldData?.source===source&&C.buildField.baseData(A.worldData.data)===C.buildField.baseData(data)?A.worldData.frames:new Set();
   frames.add(b.file);A.worldData={source,data,file:b.file,frames};
  }
  const focusSection=desk?.section&&desk.ids.length===1;
  let section=focusSection?desk.section:'';
  if(section&&A.desk.active()&&A.selected().kind==='actor'){
   if(section==='朝向')A.playerView='pose';
   if(section==='受击变红'||section==='死亡倒地'){
    section='特殊状态';A.playerView='appearance';
   }
  }
  A.inspector();
  if(section){
   const group=[...$('properties').querySelectorAll('details[data-id]')].find(el=>el.dataset.id===section);
   if(group){group.open=true;group.querySelector('summary').scrollIntoView({block:'center'})}
  }
 }finally{
  // A saved 3D project owns its embedded files. Keep no references to
  // those files in the live editor or the bounded terrain cache.
  for(const id of temporary)if(id!==A.s.background.file&&id!==A.s.background.depthFile)C.discardImage(id);
  if(renderer!==d.renderer)renderer.stop();
  progress.close();progress.remove();
  if(finder===d){
   d.loading=false;$('save-view').disabled=$('accept-view').disabled=false;$('find-status').textContent=describe(d);
   if(d.presented<d.seq||d.frame?.live)d.render();
   d.cameras?.paint();
   updateModelDetail(d).catch(A.warn);
   // Do not signal a completed download while Undo is still blocked by
   // the progress dialog. Offer the file even if local recovery failed.
   if(!cancelled)download?.();
  }
 }
}
// Opening a world is cancellable, including while the picker is enumerating
// entries, decoding a ZIP or preparing the first set of textures.
let importTask=null;
A.readWorld=async(files,options={})=>{
 const select=$('world-select')?.getAttribute('aria-pressed')==='true';
 if(!options.folder&&(files?.length!==1||!/\.(zip|mcworld)$/i.test(files[0]?.name||'')))throw Error('请一次选择一个 .zip 或 .mcworld 存档。');
 const selectedSize=$('world-load-size')?.value||'auto';
 const radius=Number(selectedSize)||6;
 const resume=$('world-load-size')?.resumeView,intent=$('world-load-size')?.intent||{};
 const view=resume&&structuredClone(resume);
 A.modal('正在打开存档',
  '<div class="world-load"><strong role="status" id="world-step">读取存档目录…</strong>'+
  '<progress id="world-progress" aria-label="读取进度" max="1"></progress>'+
  '<div class="caption">仅在本机处理，存档不会上传或被修改。</div></div>',
  btn('close','取消读取'),418);
 const task=importTask=new AbortController(),{signal}=task;
 const report=(text,ratio)=>{
  if(importTask!==task)return;
  $('world-step').textContent=text;
  const meter=$('world-progress');
  if(Number.isFinite(ratio))meter.value=ratio;else meter.removeAttribute('value');
 };
 try{
  const r=await C.openWorld(files,report,signal);
  signal.throwIfAborted();
  const old=view?.region;
  let place,origin;
  if(old&&r.start){
   if(!/^-?\d{1,8},-?\d{1,5},-?\d{1,8}$/.test(old.origin)||![4,6,8].includes(old.radius)||
      !C.buildField.validDimension(old.dim)||!r.locations.some(loc=>loc.regionDim===old.dim))
    throw Error('存档缺少原取景的维度或位置，请选择原来的存档');
   origin=old.origin.split(',').map(Number);
   if(old.selection&&!C.validWorldBox(old.selection))throw Error('原工程选区无效，请重新框选');
   const [x,z]=old.selection?.center||[origin[0]+old.radius*16,origin[2]+old.radius*16];
   place={key:'manual',kind:'manual',dim:old.dim,x,z};
  }else if(view&&Object.hasOwn(view,'region')&&!!old!==!!r.start){
   throw Error('选中的文件类型和原取景不同，请选择原来的存档或蓝图。');
  }
  let data=await r.sample(place?.x??r.x,place?.z??r.z,report,{radius:old?.selection?old.radius:radius,place,auto:!view&&selectedSize==='auto'});
  signal.throwIfAborted();
  if(old?.selection)data=await C.cropWorld(data,old.selection,signal);
  else if(select&&r.start&&!view){
   // The modal takes over cancellation while the selection is being edited.
   report(C.i18n.english?'Loading map colors…':'正在读取地表颜色…');
   await C.prepareVolume(data.world);
   signal.throwIfAborted();
   importTask=null;
   data=await A.chooseWorldRegion(r,data);
   if(!data){task.abort();return}
  }
  if(!options.folder&&(r.legacy||r.version>0&&r.version<=1343))A.keepLegacySource(r,files[0]);
  if(origin){
   view.opt.at=view.opt.at.map((n,i)=>n+origin[i]-data.origin[i]);
   if(view.opt.fly)view.opt.borders=[0,data.world.width-.01,-16,data.world.height+96,0,data.world.depth-.01];
  }
  signal.throwIfAborted();
  report('载入方块贴图…');
  await C.prepareVolume(data.world);
  signal.throwIfAborted();
  importTask=null;
  const oldSide=intent.splitSide&&!intent.splitTake&&finder?.intent?.splitSide===intent.splitSide?finder:null;
  await showFinder({source:r,data,reframe:view&&!intent.fresh&&!intent.splitSide?A.s.background:null,intent,
   ...intent.splitSide?{splitZIP:files[0],splitFiles:oldSide?.splitFiles,splitBase:oldSide?.splitBase,materials:oldSide?.materials}:{}},view);
 }catch(e){
  if(signal.aborted)return;
  if(importTask===task)importTask=null;
  A.worldIntro(resume,intent);
  if(e.name==='NotAllowedError'||e.name==='NotReadableError')throw Error('无法读取文件。请先退出世界，再选择存档文件。');
  throw e;
 }
};
A.openBuilding=id=>C.sceneById[id]?.building&&A.viewActions['scene-view'](id);
A.viewActions={
 'building-file':id=>{
  const b=C.buildings.find(v=>v.id===id);if(b)C.download(C.buildingFile(b),b.id+'.'+b.format);
 },
 'plate-save':async id=>{
  const img=await C.loadPlate(id),canvas=C.canvas(img.width,img.height);
  canvas.getContext('2d').drawImage(img,0,0);
  C.download(await C.toBlob(canvas),C.plateByRef[id].name+'.png');
 },
 world:A.worldIntro,
 'java-upgrade':()=>A.convertWorld(),
 'world-file':()=>A.pick('.zip,.mcworld',files=>A.readWorld(files)),
 'scene-view':async(id,view,intent={})=>{
  A.close();A.busy('加载方块场景…');
  try{
   const scene=C.sceneBuilder(id);await C.prepareVolume(scene.world);await showFinder({id,scene,data:mapForScene(scene),reframe:view&&!intent.fresh&&!intent.splitSide?A.s.background:null,intent},view);
  }finally{A.busy('')}
 },
 reframe:async(options={})=>{
  const intent=typeof options==='object'?options:{};
  const b=A.s.background;
  if(b.kind==='scene')return A.viewActions['scene-view'](b.scene,b.view,intent);
  if(!A.worldData?.frames?.has(b.file))return A.worldIntro(b.view,intent);
  const {source}=A.worldData,data=C.buildField.baseData(A.worldData.data);await C.prepareVolume(data.world);
  await showFinder({source,data,reframe:b,intent},b.view);
 },
 'turn-lens':degrees=>{
  if(!finder)return;
  const x=finder.cameras.optics();if(x.owner?.locked)return;
  x.opt.angle=(x.opt.angle+Number(degrees)+540)%360-180;
  if(x.remote){showControls();finder.cameras.changed();return}
  showControls();return preview();
 },
 'go-coordinate':()=>relocate('manual'),
 'finder-pane':key=>{
  if(!finder||finder.loading)return;
  finder.nav.release();finder.pane=key;showControls();
  if(key==='camera'&&finder.shotsStale)photos().catch(A.warn);
  $('worldview').focus({preventScroll:true});
 },
 'sky-reset':()=>{
  const d=finder;if(!d||d.loading)return;
  d.sky=C.newSky(d);showControls();d.render();lightRefresh(d);
 },
 'sky-above':()=>{
  const d=finder;if(!d||d.loading)return;
  const y=camera(d.opt).pos[1]+d.data.origin[1];
  if(y>=512)return;
  d.history?.flush();
  d.sky.height=Math.min(512,Math.max(192,Math.ceil(y+80)));
  showControls();d.render();lightRefresh(d);d.history?.flush();
 },
 'sky-frame':()=>{
  const d=finder;if(!d||d.loading)return;
  C.frameSun(d);showControls();d.render();lightRefresh(d);
 },
 'spot-add-3d':()=>editSpot('add'),
 'spot-delete-3d':id=>editSpot('delete',id),
 'spot-toggle-3d':id=>editSpot('toggle',id),
 'light-edition':profile=>{
  const d=finder;if(!d||d.loading||!['classic8','classic12','modern21'].includes(profile))return;
  d.history?.flush();d.profile=profile==='modern21'?'':profile;
  $('match-light').checked=true;
  showControls();d.history?.flush();d.render();lightRefresh(d);
 },
 'light-style':style=>{
  const d=finder;if(!d||d.loading)return;
  C.applyLightStyle(d,style);showControls();d.render();lightRefresh(d);
 },
 'light-preset-3d':id=>{
  const d=finder;if(!d||d.loading)return;
  C.applyLightStyle(d,'studio',id);showControls();d.render();lightRefresh(d);
 },
 'save-mood':()=>{if(finder&&!finder.loading&&C.changeMood(finder,'save'))showControls()},
 'forget-mood':id=>{if(finder&&!finder.loading&&C.changeMood(finder,'forget',+id))showControls()},
 'apply-mood':id=>{
  const d=finder;if(!d||d.loading||!C.changeMood(d,'apply',+id))return;
  showControls();d.history.flush();d.render();lightRefresh(d);
 },
 'light-default':()=>{
  const d=finder;if(!d)return;
  Object.assign(d.draft.light,C.kickDefaults);
  const time=d.tune.time;if(C.environmentRealm(d)!=='overworld')d.sky.realmFog=85;d.tune=preset(d);if(time!=null)C.setTime(d,time);
  C.applyLightStyle(d,d.style==='legacy'?'studio':d.style);showControls();preview().catch(A.warn);photos().catch(A.warn);
 },
 weather:key=>{
  const d=finder;if(!d||d.loading)return;
  d.history?.flush();
  if(!C.timePreset(d,key)){
   if(!Object.hasOwn(d.lights,key))return;
   d.weather=key;d.tune=preset(d);
  }
  showControls();preview().catch(A.warn);photos().catch(A.warn);
 },
 shot:k=>{
  const d=finder;if(!d||d.loading)return;
  d.selected=+k;d.opt=structuredClone(d.suggestions[d.selected]);
  if($('world-x')){
   $('world-x').value=Math.floor(d.opt.at[0]+d.data.origin[0]);
   $('world-z').value=Math.floor(d.opt.at[2]+d.data.origin[2]);
  }
  showControls();return preview();
 },
 'space-save':()=>finishView('project'),
 'space-save-as':()=>finishView('save-as'),
 'library-view':()=>finishView('library'),
 'space-world':()=>{
  const d=finder;if(!d||d.loading)return;
  A.worldIntro(null,{draft:finalDraft(d),pane:d.pane,...d.intent?.splitSide?{
   splitSide:d.intent.splitSide,splitName:d.intent.splitName,splitReframe:true}:{}});
 },
 'save-view':()=>finishView(true),
 'use-view':()=>finishView(false)
};
})();
