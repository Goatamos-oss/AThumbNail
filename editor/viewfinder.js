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
const thumbWorker=C.makeRayWorker();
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
  const cam=customView?.cam||scene.cam,light=customView?.light||scene.light;
  return await renderer.render(scene.world,cam,[1280,1920,3840].includes(customView?.width)?customView.width:1920,light);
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
A.worldIntro=(resume=null)=>{
 const retry=resume&&typeof resume==='object'?resume:null;
 A.modal(retry?'重新取景 · 连接原存档':'从存档取景',note(retry?
  '请重新选择原来的「'+(A.s.background.name||'存档')+'」。工程保留了机位、光源和取景范围，存档本身仍在本机。':
  '选择 Java 版世界，自动定位玩家上次保存的位置和朝向。选好光影就能做背景。')+
  section('完整存档')+A.line(btn('world-dir','打开存档文件夹','folder','','primary'),btn('world-file','选择 ZIP 或 .mca','folder'))+
  '<p class="caption">优先选择包含 level.dat 的世界目录，仅读取附近地形。'+(typeof window.showDirectoryPicker==='function'?' <button type="button" class="flat world-compat" data-action="world-legacy">兼容选择</button>':'')+'</p>'+
  '<label class="ctrl"><span>初始取景范围</span><select id="world-load-size">'+A.option({4:'8 × 8 区块 · 快速',6:'12 × 12 区块 · 标准',8:'16 × 16 区块 · 远景'},retry?.region?.radius||6)+'</select></label>'+
  section('单独的建筑')+btn('world-model','打开 .litematic / .schem / .nbt','box','','wide')+
  '<div class="note" style="margin:14px 0 0">也可以直接拖入存档文件夹、ZIP 或 .mca。只在本机读取。建议先保存并退出世界。</div>'+
  note('支持主世界、下界和末地。实体、半砖、楼梯及特殊模型可能与游戏内不同。超大 ZIP 请先解压。'),
  btn('close','取消')+(retry?'':btn('scene-view','预览自然地形','camera','orchard')),486);
 $('world-load-size').resumeView=retry;
};
let finder=null;
const deg=Math.PI/180,turn=n=>((n%360)+540)%360-180;
const fov=opt=>Math.round(Math.atan(360/opt.f)*2/deg);
const focal=angle=>360/Math.tan(angle*deg/2);
function frameInfo(data,focus){
 const player=C.playerView(data),shots=[0,1,2].map(i=>C.frameWorld(data,focus,i));
 return player?[player,...shots]:shots;
}
function environment(d){
 if(d.scene)return {default:{...d.scene.light,name:'原场景'}};
 if(d.data.place?.dim==='minecraft:the_nether')return {nether:{name:'下界',cloud:false,noDisc:true,sky:[65,12,18],air:[161,44,22],light:[1.22,.82,.69],sun:[.6,.36,-.72],haze:.98,base:.7}};
 if(d.data.place?.dim==='minecraft:the_end')return {end:{name:'末地',cloud:false,noDisc:true,night:true,sky:[19,8,30],air:[69,44,89],light:[1,.8,1.1],sun:[-.3,.69,.67],haze:.48,base:.55}};
 return {};
}
function preset(d){
 const style=d.lights[d.weather],sun=style.sun||[-.53,.66,-.4];
 const facing=d.baseAngle+(d.data.place?-1:1)*24;
 return {azimuth:d.weather==='sunset'||d.weather==='night'?Math.round(turn(facing)):Math.round(Math.atan2(sun[0],sun[2])/deg),
  altitude:d.weather==='sunset'?13:d.weather==='night'?22:Math.round(Math.asin(C.clamp(sun[1],0,1))/deg),
  fog:Math.round(100*(style.haze??.35)),power:100,shadows:100};
}
function sceneLight(d){
 const {azimuth,altitude,fog,power,shadows}=d.tune;
 const x=azimuth*deg,h=altitude*deg,cos=Math.cos(h);
 return {...d.lights[d.weather],sun:[Math.sin(x)*cos,Math.sin(h),Math.cos(x)*cos],haze:fog/100,
  shadow:shadows/100,exposure:power/100,worldSun:true,soft:true};
}
// Convert a world-space light into the right/up/towards-viewer axes used
// by the character renderer. Only apply it when the user enables sync.
function actorLight(d){
 const cam=camera(d.opt,d),light=sceneLight(d),a=(d.tune.azimuth-cam.yaw)*deg;
 const angle=Math.atan2(Math.sin(a)*(cam.java?-1:1),-Math.cos(a))/deg;
 const hex=rgb=>'#'+rgb.map(n=>Math.round(C.clamp(n,0,255)).toString(16).padStart(2,'0')).join('');
 const color=light.light||[1,.96,.9],scale=255/Math.max(1,...color);
 return {id:'custom',source:'sun',angle:Math.round(angle),elevation:d.tune.altitude,
  tint:hex(color.map(n=>n*scale)),fill:hex(light.air),ambient:Math.round(C.clamp(light.base*d.tune.power+12,15,145)),
  key:Math.round(d.tune.power*(light.night ? .52 : .87)),shadow:Math.round(d.tune.shadows*.64)};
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
 return {world:scene.world,top,heights,origin:[0,0,0],highest:h,lowest:0,focus:scene.focus?[Math.round(scene.focus[0]),Math.round(scene.focus[2])]:[128,60]};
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
 const dx=cam.shift[0]-640+cam.f*right/Math.max(.08,depth);
 const dy=cam.shift[1]-360-cam.f*up/Math.max(.08,depth);
 const scale=Math.min(1,585/Math.max(1,Math.abs(dx)),304/Math.max(1,Math.abs(dy)));
 const outside=scale<1||depth<=.08;
 marker.hidden=false;marker.classList.toggle('outside',outside);
 marker.style.left=(50+dx*scale/12.8)+'%';
 marker.style.top=(50+dy*scale/7.2)+'%';
 marker.style.setProperty('--bearing',Math.atan2(dy,dx)+'rad');
 readout.hidden=false;
 readout.textContent=(d.lights[d.weather].night?'月光':'主光')+' · 方位 '+azimuth.toFixed(1)+'°　高度 '+altitude.toFixed(1)+'°'+
  (depth<=.08?'　镜头后方':outside?'　画外':'');
}
function updateMap(){
 const d=finder,map=$('map'),g=map.getContext('2d');
 const [x0,z0,w,h]=d.area;
 const scale=Math.max(1,Math.min(8,Math.ceil(320/Math.max(w,h))));
 if(map.width!==w*scale||map.height!==h*scale){map.width=w*scale;map.height=h*scale}
 else{g.resetTransform();g.clearRect(0,0,map.width,map.height)}
 g.imageSmoothingEnabled=false;
 g.scale(scale,scale);g.translate(-x0,-z0);g.drawImage(d.map,0,0);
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
 if(d.pane==='light'){lightGuide(d,c);return}
 $('world-light').hidden=true;
 const el=$('view-origin'),p=d.data.place;
 el.hidden=!p&&!d.opt.fly;
 if(!el.hidden){
  const [ox,oy,oz]=d.data.origin;
  const coord=[d.opt.at[0]+ox,d.opt.at[1]+oy-(d.opt.eye?p?.eye||0:0),d.opt.at[2]+oz].map(n=>d.opt.fly?n.toFixed(1):Math.floor(n));
  const label=d.opt.fly?'飞行':d.opt.eye?'玩家视角':p?.kind==='spawn'?'出生点附近':'取景中心';
  el.textContent=(p?C.dimensionName(p.dim)+' · ':'')+label+'　X '+coord[0]+'　Y '+coord[1]+'　Z '+coord[2];
  if(d.opt.fly&&p){
   if(document.activeElement!==$('world-x'))$('world-x').value=Math.floor(d.opt.at[0]+ox);
   if(document.activeElement!==$('world-z'))$('world-z').value=Math.floor(d.opt.at[2]+oz);
  }
 }
}
function showControls(){
 const d=finder,opt=d.opt,light=d.pane==='light',p=d.data.place;
 const mode=$('fly-mode');
 mode.hidden=light;
 $('worldview').setAttribute('aria-label',light?'调光实时画面':'取景实时画面');
 $('camera-keys').hidden=light;$('light-keys').hidden=!light;
 $('worldview').classList.toggle('lighting',light);
 mode.setAttribute('aria-pressed',String(!!opt.fly));
 mode.querySelector('span').textContent=opt.fly?'返回环绕':'自由飞行';
 const maker=(name,k,min,max,val,step=1)=>range(name,k,min,max,step===1?Math.round(val):+val.toFixed(1),step,'camera');
 $('finder-pane').innerHTML=bar('finder-pane',[['camera','取景','camera'],['light','光影','sun']],d.pane);
 $('map-title').textContent=light?'点击定光 · 蓝虚线为镜头朝向':'点击地图选择主体';
 if(light){
  const t=d.tune;
  $('lens').innerHTML=maker('光源方位 (°)','azimuth',-180,180,t.azimuth,.1)+maker('光源高度 (°)','altitude',5,88,t.altitude,.1)+
   maker('曝光 (%)','power',45,175,t.power)+maker('投影强度 (%)','shadows',0,150,t.shadows)+maker('雾浓度 (%)','fog',0,130,t.fog)+
   A.line(btn('light-default','重置场景光影','undo'));
 }else{
  const eye=opt.eye||opt.fly,y=d.data.origin[1],height=d.data.world.height;
  const yaw=eye&&p,high=opt.at[1]+y;
  $('lens').innerHTML=maker(opt.fly?'镜头朝向 (°)':eye?'玩家朝向 (°)':'环绕 (°)',yaw?'yaw':'angle',-180,180,yaw?-opt.angle:opt.angle)+
   maker('俯仰 (°)','elevation',eye?-90:Math.min(-35,Math.floor(opt.elevation)),eye?90:Math.max(81,Math.ceil(opt.elevation)),opt.elevation)+
   (eye?maker('视野 (°)','fov',Math.min(30,fov(opt)),Math.max(115,fov(opt)),fov(opt))+
    maker('镜头高度 Y','height',Math.min(y-16,Math.floor(high)-5),Math.max(y+height+96,Math.ceil(high)+5),high):
    maker('远近 (格)','distance',3,d.maxDistance,opt.distance)+maker('目标高度 Y','height',Math.min(y,Math.floor(high)),Math.max(y+height+70,Math.ceil(high)),high))+
   maker('左右构图','side',-440,440,opt.side);
  if(d.data.bounds)$('lens').innerHTML+=A.line(btn('turn-lens','转 90°','','90'),btn('turn-lens','看背面','','180'))+
   '<label class="ctrl"><span>延伸蓝图地面</span><input id="extend-ground" type="checkbox" '+(d.extend?'checked':'')+'></label>';
  if($('extend-ground'))$('extend-ground').onchange=e=>{d.extend=e.target.checked;preview().catch(A.warn);photos().catch(A.warn)};
 }
 $('weather').innerHTML=bar('weather',Object.entries(d.lights).map(([key,v])=>[key,v.name]),d.weather);
 for(const el of $('shots').querySelectorAll('button'))el.setAttribute('aria-pressed',String(+el.dataset.val===d.selected));
 updateMap();
}
function describe(d){
 const p=d.data.place;
 if(!p)return d.scene?'拖动画面转向，滚轮调整远近':'建筑蓝图 · 点击地图改变取景中心';
 const from=p.notice?p.notice:p.kind==='player'?(p.facing?'已读取玩家位置与朝向':'缺少朝向，默认向南'):p.kind==='spawn'?'已定位世界出生点':p.kind==='manual'?'手动定位':'已定位到已生成的区块';
 return from+' · 已读 '+d.data.chunks+' 个区块'+(d.data.failed?' · '+d.data.failed+' 个未能读取':'');
}
function stopMotion(d){
 clearTimeout(d.settle);cancelAnimationFrame(d.raf);d.raf=0;
}
// Only pending inputs are coalesced. Present a finished frame even if the
// pointer has moved again, or a continuous drag would show no frames at all.
async function preview(width=704,live=false){
 const d=finder;if(!d||d.loading)return;
 if(!live)stopMotion(d);
 const request=++d.seq;
 updateMap();
 const status=$('find-status');
 if(!live||request===1)status.textContent='更新预览…';
 const t=performance.now();
 const pic=await d.renderer.render(d.data.world,camera(d.opt),width,{...sceneLight(d),quick:live},live);
 if(!pic||finder!==d||d.loading||request<=d.presented||!live&&request!==d.seq)return;
 d.presented=request;
 const el=$('worldview');
 if(el.width!==pic.width||el.height!==pic.height){el.width=pic.width;el.height=pic.height}
 el.getContext('2d').drawImage(pic,0,0);
 if(live){
  // Keep a short input-to-display time on both slow and fast machines.
  const latency=performance.now()-t;
  if(request>1)d.liveWidth=C.clamp(width+(latency>56?-32:latency<23?32:0),272,528);
  status.textContent='更新预览 · 停止调整后自动精绘';
 }else status.textContent=describe(d);
 $('accept-view').disabled=$('save-view').disabled=false;
}
function motion(d){
 if(d!==finder||d.loading)return;
 if(!d.raf)d.raf=requestAnimationFrame(()=>{
  d.raf=0;if(d!==finder||d.loading)return;
  // Update existing controls without replacing the slider nodes on every
  // mouse event. This also preserves keyboard focus and slider capture.
  const relight=d.pane==='light';
  for(const key of relight?['azimuth','altitude','power']:['angle','yaw','elevation','distance','fov','height']){
   const el=$('lens').querySelector('input[type=range][data-camera="'+key+'"]');
   if(!el||el.closest('.slide').contains(document.activeElement))continue;
   el.value=relight?d.tune[key].toFixed(key==='power'?0:1):Math.round(key==='yaw'?-d.opt.angle:key==='fov'?fov(d.opt):key==='height'?d.data.origin[1]+d.opt.at[1]:d.opt[key]);
   A.synchronise(el,el.value);
  }
  preview(d.liveWidth,true).catch(A.warn);
 });
 if(d.pane==='light')lightRefresh(d);
 clearTimeout(d.settle);
 d.settle=setTimeout(()=>{if(finder===d&&!d.loading)preview().catch(A.warn)},135);
}
async function photos(){
 const d=finder;if(!d||d.loading)return;
 const session=++d.photos;
 for(let i=0;i<d.suggestions.length;i++){
  const pic=await d.tiles.render(d.data.world,camera(d.suggestions[i]),304,sceneLight(d));
  if(session!==d.photos||d!==finder)return;
  if(pic)$('shot-'+i).getContext('2d').drawImage(pic,0,0,304,171);
 }
}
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
function showFinder(d,restore=null){
 const p=d.data.place;
 d.map=C.worldMap(d.data);d.seq=0;d.photos=0;d.presented=0;d.liveWidth=368;d.area=mapArea(d.data);
 d.suggestions=d.scene?sceneInfo(d.scene):frameInfo(d.data,d.data.focus);
 d.maxDistance=Math.max(180,Math.ceil(Math.max(...d.suggestions.map(o=>o.distance))*2));d.extend=restore?.cam?.extend!==false;
 d.selected=restore?.selected??0;d.opt=structuredClone(restore?.opt||d.suggestions[0]);
 d.lights={...environment(d),...skyStyles};
 d.weather=Object.hasOwn(d.lights,restore?.weather)?restore.weather:Object.keys(d.lights)[0];
 d.baseAngle=d.suggestions[0].angle;d.pane=restore?.pane==='light'?'light':'camera';
 d.tune=restore?.tune?{...preset(d),...restore.tune}:preset(d);
 d.renderer=C.makeRayWorker();d.tiles=C.makeRayWorker();
 const title=d.scene?C.sceneById[d.id].name:d.data.title;
 const locations=p?Object.fromEntries(d.source.locations.map(loc=>[loc.key,loc.name])):{};
 if(p?.kind==='manual')locations.manual='手动定位';
 const coordinates=p?
  `<div class="locate-source"><select id="world-place" aria-label="定位来源">${A.option(locations,p.key)}</select>
  <select id="world-radius" aria-label="读取区块范围">${A.option({4:'8 × 8 区块',6:'12 × 12 区块',8:'16 × 16 区块'},d.data.radius)}</select></div>
  <div class="row coords"><input type="number" id="world-x" aria-label="世界 X" value="${Math.floor(p.x)}"><input type="number" id="world-z" aria-label="世界 Z" value="${Math.floor(p.z)}">${btn('go-coordinate','定位')}</div>`:'';
 const names=d.suggestions[0].eye?['玩家视角','正面','俯瞰附近','留出主角位']:['正面','俯视','留出主角位'];
 A.modal((d.reframe?'重新取景 · ':'取景 · ')+title,`<div class="finder"><div>
  <div class="worldpic">
   <canvas id="worldview" width="800" height="450" tabindex="0" aria-label="取景实时画面" aria-describedby="flight-keys"></canvas>
   <span id="world-light" hidden aria-hidden="true"></span>
   <span id="view-origin" hidden></span>
   <button type="button" id="fly-mode" aria-pressed="false" title="切换自由飞行和环绕取景">${icon('camera')}<span>自由飞行</span></button>
  </div>
  <div id="shots">${names.map((n,i)=>`<button data-action="shot" data-val="${i}"><canvas id="shot-${i}" width="304" height="171"></canvas><span>${n}</span></button>`).join('')}</div>
  <div id="weather"></div>
  <div id="flight-keys"><div class="flight-keys" id="camera-keys">
   <span><kbd>右键</kbd> 转向</span><span><kbd>WASD</kbd> 移动</span><span><kbd>空格</kbd> 上升</span><span><kbd>Ctrl</kbd> 下降</span><span><kbd>Shift</kbd> 微调</span>
  </div><div class="flight-keys" id="light-keys" hidden>
   <span><kbd>右键拖动</kbd> 转光</span><span><kbd>A</kbd> <kbd>D</kbd> 左右</span><span><kbd>W</kbd> <kbd>S</kbd> 高度</span><span><kbd>滚轮</kbd> 曝光</span><span><kbd>Shift</kbd> 微调</span>
  </div></div>
  <p class="caption" id="find-status" role="status">正在计算机位…</p></div>
  <div><div id="finder-pane"></div><div class="section" id="map-title"></div><canvas id="map" aria-label="区域地图，上方为世界负 Z 方向"></canvas>
  ${coordinates}<div id="lens"></div></div></div>`,
  (d.scene?.building||d.source?.building?btn('building-file','保存蓝图','download',d.scene?.building||d.source.building):btn('world','换存档','folder'))+'<span class="fill"></span>'+
  `<label class="match-light"><input type="checkbox" id="match-light" ${restore?.match?'checked':''}>同步人物受光</label>
  <select id="world-output" aria-label="背景分辨率">${A.option({1280:'720p',1920:'1080p',3840:'4K'},restore?.width||1920)}</select>
  <button id="save-view" data-action="save-view" disabled>${icon('download')}保存 PNG</button>
  ${btn('close','取消')}<button id="accept-view" data-action="use-view" class="primary" disabled>${icon('camera')}设为背景</button>`,1056);
 finder=d;
 $('map').onclick=pickInMap;
 if(p){
  $('world-place').onchange=()=>relocate('place').catch(A.warn);
  $('world-radius').onchange=()=>relocate('radius').catch(A.warn);
 }
 const view=$('worldview');
 d.nav=C.attachFlight(d,{view,mode:$('fly-mode'),motion:()=>motion(d),refresh:showControls});
 view.onwheel=e=>{
  e.preventDefault();if(d.loading)return;
  const delta=Math.sign(e.deltaY)*(e.shiftKey?1:3);
  if(d.pane==='light'){
   d.tune.power=C.clamp(d.tune.power-delta,45,175);motion(d);return;
  }
  if(d.opt.eye||d.opt.fly)d.opt.f=focal(C.clamp(fov(d.opt)+delta,30,115));
  else d.opt.distance=C.clamp(d.opt.distance+delta,3,d.maxDistance);
  motion(d);
 };
 showControls();
 // Let the first camera take priority over the other angle thumbnails.
 preview(d.liveWidth,true).then(()=>{
  if(finder!==d||d.loading)return;
  if(d.seq===1)preview().catch(A.warn);
  photos().catch(A.warn);
 }).catch(A.warn);
}
function viewSettings(d){
 // Keep the volume's world origin, never a save path or directory handle.
 const region=d.data.place?{dim:d.data.place.dim,origin:d.data.origin.join(','),radius:d.data.radius}:undefined;
 return {region,opt:structuredClone(d.opt),selected:d.selected,pane:d.pane,weather:d.weather,cam:camera(d.opt),tune:{...d.tune},light:sceneLight(d),
  width:Number($('world-output').value),match:$('match-light').checked};
}
async function relocate(mode){
 const d=finder;if(!d||d.loading)return;
 const before=d.data,previous=before.place,radius=Number($('world-radius').value);
 const restoring=mode==='radius',view=viewSettings(d);
 const report=message=>{if(d===finder)$('find-status').textContent=message};
 const lock=value=>{
  d.loading=value;
  $('accept-view').disabled=$('save-view').disabled=$('world-place').disabled=$('world-radius').disabled=value;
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
  const data=await d.source.sample(place.x,place.z,report,{place,radius});
  if(d!==finder)return;
  await C.prepareVolume(data.world);
  if(d!==finder)return;
  if(restoring){
   // Changing the read radius changes the volume origin, not the camera.
   view.opt.at=view.opt.at.map((n,i)=>n+before.origin[i]-data.origin[i]);
   if(view.opt.fly)view.opt.borders=[0,data.world.width-.01,-16,data.world.height+96,0,data.world.depth-.01];
  }else{
   delete view.opt;delete view.selected;
   if(place.dim!==previous.dim){delete view.weather;delete view.tune}
  }
  showFinder({source:d.source,data,reframe:d.reframe},view);
 }catch(e){
  if(d===finder){
   lock(false);$('world-place').value=previous.key;$('world-radius').value=before.radius;
   report(describe(d));throw e;
  }
 }
}
A.stopFinder=()=>{
 if(importTask){importTask.abort();importTask=null}
 clearTimeout(refreshTimer);
 if(!finder)return;
 const f=finder;f.nav?.close();stopMotion(f);finder=null;f.seq++;f.photos++;f.renderer.stop();f.tiles.stop();
};
A.camSlider=(el,n)=>{
 const d=finder;if(!d||d.loading)return;
 const k=el.dataset.camera;A.synchronise(el,n);
 if(k==='height')d.opt.at[1]=n-d.data.origin[1];
 else if(k==='yaw')d.opt.angle=-n;
 else if(k==='fov')d.opt.f=focal(n);
 else if(Object.hasOwn(d.tune,k))d.tune[k]=n;
 else d.opt[k]=n;
 motion(d);
};
async function finishView(downloadOnly){
 const d=finder;if(!d||d.loading)return;
 d.nav.release();stopMotion(d);
 const view=viewSettings(d),{source,data,id,scene}=d;
 const syncLight=view.match?actorLight(d):null;
 view.opt.extend=view.cam.extend;
 const name=scene?C.sceneById[id].name:data.title;
 if(downloadOnly){
  d.loading=true;$('save-view').disabled=$('accept-view').disabled=true;
  $('find-status').textContent='正在生成高清 PNG…';
 }else{A.close();A.busy('生成 '+view.width+' × '+Math.round(view.width*9/16)+' 背景…')}
 const renderer=C.makeRayWorker();
 try{
  const pic=await renderer.render(data.world,view.cam,view.width,view.light);
  if(downloadOnly){
   if(finder===d)C.download(await C.toBlob(pic),name+'-'+view.width+'.png');
   return;
  }
  const b=await A.setBackground(pic,{...(d.reframe?d.reframe:{}),kind:scene?'scene':'world',scene:id||'',building:scene?.building||source?.building||'',name,view},false,null,syncLight);
  if(!scene){
   const frames=A.worldData?.source===source&&A.worldData?.data===data?A.worldData.frames:new Set();
   frames.add(b.file);A.worldData={source,data,file:b.file,frames};
  }
  A.inspector();
 }finally{
  renderer.stop();
  if(!downloadOnly)A.busy('');
  else if(finder===d){
   d.loading=false;$('save-view').disabled=$('accept-view').disabled=false;$('find-status').textContent=describe(d);
  }
 }
}
// Opening a world is cancellable, including while the picker is enumerating
// entries, decoding a ZIP or preparing the first set of textures.
let importTask=null;
async function chooseFolder(){
 if(typeof window.showDirectoryPicker==='function'){
  let folder;
  try{folder=await window.showDirectoryPicker({mode:'read',id:'ath-world'})}
  catch(e){
   if(e.name==='AbortError')return;
   if(!['SecurityError','TypeError','NotSupportedError'].includes(e.name))throw e;
  }
  if(folder){if($('world-load-size'))return A.readWorld(folder);return}
 }
 return pickLegacy();
}
function pickLegacy(){A.pick('',files=>A.readWorld(files),{directory:true})}
A.readWorld=async(files,source=null,at=null)=>{
 const radius=Number($('world-load-size')?.value)||6;
 const resume=$('world-load-size')?.resumeView;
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
  const r=source||await C.openWorld(files,report,signal);
  signal.throwIfAborted();
  const old=view?.region;
  let place,origin;
  if(old&&r.start){
   if(!/^-?\d{1,8},-?\d{1,5},-?\d{1,8}$/.test(old.origin)||![4,6,8].includes(old.radius)||
      !['minecraft:overworld','minecraft:the_nether','minecraft:the_end'].includes(old.dim))
    throw Error('缺少有效的取景位置，请改用「换存档」');
   origin=old.origin.split(',').map(Number);
   const x=origin[0]+old.radius*16,z=origin[2]+old.radius*16;
   place={key:'manual',kind:'manual',dim:old.dim,x,z};
  }else if(view&&Object.hasOwn(view,'region')&&!!old!==!!r.start){
   throw Error('选中的文件类型和原取景不同，请选择原来的存档或蓝图。');
  }
  const data=await r.sample(place?.x??at?.[0]??r.x,place?.z??at?.[1]??r.z,report,{radius,place});
  if(origin){
   view.opt.at=view.opt.at.map((n,i)=>n+origin[i]-data.origin[i]);
   if(view.opt.fly)view.opt.borders=[0,data.world.width-.01,-16,data.world.height+96,0,data.world.depth-.01];
  }
  signal.throwIfAborted();
  report('载入方块贴图…');
  await C.prepareVolume(data.world);
  signal.throwIfAborted();
  importTask=null;
  showFinder({source:r,data,reframe:view?A.s.background:null},view);
 }catch(e){
  if(signal.aborted)return;
  if(importTask===task)importTask=null;
  A.worldIntro(resume);
  if(e.name==='NotAllowedError'||e.name==='NotReadableError')throw Error('没有读取权限。请先退出世界，再选择含 level.dat 的存档目录，或直接选择 ZIP / .mca。');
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
 'world-file':()=>A.pick('.zip,.mca',files=>A.readWorld(files),{multiple:true}),
 'world-dir':chooseFolder,
 'world-legacy':pickLegacy,
 'world-model':()=>A.pick('.schem,.nbt,.litematic',files=>A.readWorld(files)),
 'scene-view':async(id,view)=>{
  A.close();A.busy('加载方块场景…');
  try{
   const scene=C.sceneBuilder(id);await C.prepareVolume(scene.world);showFinder({id,scene,data:mapForScene(scene),reframe:view?A.s.background:null},view);
  }finally{A.busy('')}
 },
 reframe:async()=>{
  const b=A.s.background;
  if(b.kind==='scene')return A.viewActions['scene-view'](b.scene,b.view);
  if(!A.worldData?.frames?.has(b.file))return A.worldIntro(b.view);
  const {source,data}=A.worldData;await C.prepareVolume(data.world);
  showFinder({source,data,reframe:b},b.view);
 },
 'turn-lens':degrees=>{
  if(!finder)return;
  finder.opt.angle=(finder.opt.angle+Number(degrees)+540)%360-180;
  showControls();return preview();
 },
 'go-coordinate':()=>relocate('manual'),
 'finder-pane':key=>{
  if(!finder||finder.loading)return;
  finder.nav.release();finder.pane=key;showControls();
  $('worldview').focus({preventScroll:true});
 },
 'light-default':()=>{
  const d=finder;if(!d)return;
  d.tune=preset(d);showControls();preview().catch(A.warn);photos().catch(A.warn);
 },
 weather:key=>{
  const d=finder;if(!d?.lights[key])return;
  d.weather=key;d.tune=preset(d);showControls();preview().catch(A.warn);photos().catch(A.warn);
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
 'save-view':()=>finishView(true),
 'use-view':()=>finishView(false)
};
})();
