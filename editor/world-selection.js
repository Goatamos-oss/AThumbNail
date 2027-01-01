/* Read-only block picker. The viewport is in CSS pixels. Bounds always use
   inclusive absolute game coordinates, independent of zoom and pixel ratio. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon}=A;
const L=(cn,en)=>C.i18n.english?en:cn;
const axes=['X','Y','Z'];
const glyph=d=>`<svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const box=glyph('M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M3 11v2m18-2v2M11 3h2m-2 18h2');
const hand=glyph('M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4');
const input=(id,label)=>`<input type="number" id="cut-${id}" step="1" aria-label="${label}" autocomplete="off">`;
const blockLabel=id=>(id?.split('@')[0]||'air').replace(/^mc:/,'').split('~')[0];
A.cutModes=()=>`<div class="import-method" role="group" aria-label="${L('导入方式','Import mode')}">
 <button type="button" id="world-quick" aria-pressed="true">${icon('camera')}${L('直接取景','Frame world')}</button>
 <button type="button" id="world-select" aria-pressed="false">${box}${L('框选区域','Select region')}</button>
</div>`;
A.enableCutMode=()=>{
 const mode=$('world-select'),quick=$('world-quick');
 if(!mode||!quick)return;
 const set=value=>{
  mode.setAttribute('aria-pressed',String(value));quick.setAttribute('aria-pressed',String(!value));
  $('world-cut-tip').hidden=!value;
 };
 mode.onclick=()=>set(true);
 quick.onclick=()=>set(false);
};
A.chooseWorldRegion=(source,initial,prior)=>new Promise(resolve=>{
 const opts=source.locations,dimensions=opts.filter(p=>p.regionDim);
 const options=list=>list.map(p=>`<option value="${esc(p.key)}">${esc(p.name)}</option>`).join('');
 const side=L('起点','From'),end=L('终点','To');
 const control=(id,content,name)=>`<button type="button" id="cut-${id}" title="${name}" aria-label="${name}">${content}</button>`;
 A.modal(L('框选存档区域','Select a world region'),`<div id="world-cut">
  <div class="cut-row cut-source">
   <strong>${icon('folder')}<span>${esc(source.title)}</span></strong>
   <select id="cut-location" aria-label="${L('定位来源','Location')}">${options(opts.filter(p=>!p.regionDim))}<option value="manual">${L('手动定位','Coordinates')}</option></select>
   <select id="cut-dimension" aria-label="${L('存档维度','Dimension')}">${options(dimensions.map(p=>({key:p.regionDim,name:C.dimensionName(p.regionDim)})))}</select>
   <select id="cut-radius" aria-label="${L('预览区块范围','Preview size')}">${[4,6,8].map(n=>'<option value="'+n+'">'+n*2+' × '+n*2+' '+L('区块','chunks')+'</option>').join('')}</select>
   <label>X${input('cx',L('中心 X','Center X'))}</label><label>Z${input('cz',L('中心 Z','Center Z'))}</label>
   ${control('go',L('定位','Go'),L('读取坐标附近的地形','Load terrain at coordinates'))}
  </div>
  <div class="cut-layout"><div class="cut-left">
   <div class="cut-row cut-tools">
    ${control('select',box+L('框选','Select'),L('拖动框选方块','Drag to select blocks'))}
    ${control('move',hand+L('平移','Pan'),L('平移预览图','Pan the map'))}
    <output id="cut-zoom"></output>
    ${control('out',glyph('M4 12h16'),L('缩小','Zoom out'))}
    ${control('in',glyph('M4 12h16M12 4v16'),L('放大','Zoom in'))}
    ${control('fit',glyph('M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6M8 8h8v8H8Z'),L('适应窗口','Fit to window'))}
   </div>
   <div class="cut-map"><canvas id="cut-canvas" tabindex="0" aria-label="${L('俯视地图，拖动框选或在右侧输入坐标','Map. Drag to select or use the coordinate fields.')}"></canvas>
    <span class="cut-north">↑ ${L('北','N')} · −Z</span><output id="cut-hover"></output></div>
  </div>
  <div class="cut-fields">
   <h3>${L('选区坐标','Selection')}${control('all',L('全选','Select all'),L('选择全部预览方块','Select full preview'))}</h3>
   <div class="cut-axes"><span></span><span>${side}</span><span>${end}</span>${axes.map(a=>'<b>'+a+'</b>'+input(a+'0',a+' '+side)+input(a+'1',a+' '+end)).join('')}</div>
   <div class="cut-actions">${control('surface',L('贴近地表','Surface'),L('地表以下保留 3 层','Fit surface with three blocks below'))}
    ${control('height',L('全部高度','All heights'),L('恢复全部高度','Reset height range'))}</div>
   <div class="cut-summary"><div id="cut-size"></div><small id="cut-volume"></small></div>
   <p class="cut-help">${L('滚轮缩放 · 中键或空格拖动平移 · 包含两端方块','Scroll to zoom · Middle-drag or Space-drag to pan · Both endpoints included')}</p>
   <p class="cut-help">${L('查看室内时，将 Y 上限调到屋顶以下。','Lower the upper Y limit below the roof to see inside.')}</p>
  </div></div>
 </div>`,`<span id="cut-message" role="status"></span>${A.btn('close',L('取消','Cancel'))}<button type="button" id="cut-accept" class="primary">${L('导入选区','Import region')}</button>`,1216);
 const ui=name=>$('cut-'+name),el=$('world-cut'),canvas=ui('canvas'),g=canvas.getContext('2d');
 const life=new AbortController(),{signal}=life;
 let data,minimum,maximum,keys,slice,map,heightKey='',frame=0,sliceFrame=0;
 let mode='select',space=false,drag=null,pointer=null,busy=false,done=false;
 let vw=1,vh=1,zoom=1,fit=1,x0=0,z0=0;
 const from=axes.map(a=>ui(a+'0')),to=axes.map(a=>ui(a+'1'));
 const num=nodes=>nodes.map(n=>n.valueAsNumber);
 const flag=(message='',error=false)=>{ui('message').textContent=message;ui('message').dataset.error=String(error)};
 const current=()=>{
  const a=num(from),b=num(to);
  if(!a.every((n,i)=>Number.isInteger(n)&&Number.isInteger(b[i])&&
    Math.min(n,b[i])>=minimum[i]&&Math.max(n,b[i])<=maximum[i]))return null;
  return {from:a.map((n,i)=>Math.min(n,b[i])),to:a.map((n,i)=>Math.max(n,b[i])),
   center:[minimum[0]+data.radius*16,minimum[2]+data.radius*16]};
 };
 const pos=e=>{
  const rect=canvas.getBoundingClientRect();
  return [e.clientX-rect.left,e.clientY-rect.top];
 };
 const pixel=([u,v])=>[Math.floor((u-x0)/zoom),Math.floor((v-z0)/zoom)];
 const keyAt=(x,z)=>x+z*data.world.width;
 const inside=([x,z])=>x>=0&&z>=0&&x<data.world.width&&z<data.world.depth;
 const readout=()=>{
  if(!slice)return;
  const p=pointer&&pixel(pointer);
  if(!p||!inside(p)){ui('hover').textContent='X '+minimum[0]+' … '+maximum[0]+'   Z '+minimum[2]+' … '+maximum[2];return}
  const [x,z]=p,k=keyAt(x,z),h=slice.heights[k];
  ui('hover').textContent='X '+(minimum[0]+x)+'  Z '+(minimum[2]+z)+'  Y '+(h?minimum[1]+h-1:'—')+'  '+blockLabel(keys[slice.top[k]]);
 };
 function draw(){
  frame=0;
  if(!data||!map||signal.aborted)return;
  const ratio=canvas.width/vw;
  g.setTransform(ratio,0,0,canvas.height/vh,0,0);
  g.clearRect(0,0,vw,vh);
  const w=data.world.width*zoom,h=data.world.depth*zoom;
  g.fillStyle='#5263721c';g.fillRect(x0,z0,w,h);
  g.imageSmoothingEnabled=false;g.drawImage(map,x0,z0,w,h);
  if(zoom>=13){
   g.beginPath();
   for(let x=0;x<=data.world.width;x++){const u=x0+x*zoom;g.moveTo(u,z0);g.lineTo(u,z0+h)}
   for(let z=0;z<=data.world.depth;z++){const v=z0+z*zoom;g.moveTo(x0,v);g.lineTo(x0+w,v)}
   g.strokeStyle='#0a152440';g.lineWidth=.75;g.stroke();
  }
  const area=current();
  if(area){
   const x=x0+(area.from[0]-minimum[0])*zoom,z=z0+(area.from[2]-minimum[2])*zoom;
   const rw=(area.to[0]-area.from[0]+1)*zoom,rh=(area.to[2]-area.from[2]+1)*zoom;
   g.beginPath();g.rect(0,0,vw,vh);g.rect(x,z,rw,rh);
   g.fillStyle='#03112388';g.fill('evenodd');
   g.lineWidth=3;g.strokeStyle='#042836d9';g.strokeRect(x,z,rw,rh);
   g.lineWidth=1.65;g.strokeStyle='#8cffe0';g.strokeRect(x,z,rw,rh);
   if(Math.min(rw,rh)>22){
    g.fillStyle='white';for(const a of [x,x+rw])for(const b of [z,z+rh])g.fillRect(a-2.5,b-2.5,5,5);
   }
  }
  if(pointer&&!drag&&mode==='select'){
   const p=pixel(pointer);
   if(inside(p)){g.strokeStyle='#ffffffda';g.lineWidth=1;g.strokeRect(x0+p[0]*zoom,z0+p[1]*zoom,zoom,zoom)}
  }
  ui('zoom').textContent=Math.round(zoom/fit*100)+'%';
  readout();
 }
 function redraw(){if(!frame&&!signal.aborted)frame=requestAnimationFrame(draw)}
 function limit(){
  const clamp=(a,n,w)=>C.clamp(a,Math.min(34,n*.5)-w,n-Math.min(34,n*.5));
  x0=clamp(x0,vw,data.world.width*zoom);z0=clamp(z0,vh,data.world.depth*zoom);
  redraw();
 }
 function scale(f,x=vw/2,z=vh/2){
  const next=C.clamp(zoom*f,fit,Math.max(fit*32,48));
  x0=x-(x-x0)*next/zoom;z0=z-(z-z0)*next/zoom;zoom=next;
  limit();
 }
 function resize(reset=false){
  if(!data||signal.aborted)return;
  const r=canvas.getBoundingClientRect(),ratio=Math.min(2,window.devicePixelRatio||1);
  if(!r.width||!r.height)return;
  const [x,z,f]=[(vw/2-x0)/zoom,(vh/2-z0)/zoom,zoom/fit];
  vw=r.width;vh=r.height;
  canvas.width=Math.round(vw*ratio);canvas.height=Math.round(vh*ratio);
  fit=Math.min(vw/data.world.width,vh/data.world.depth);
  zoom=reset?fit:fit*f;
  x0=vw/2-(reset?data.world.width/2:x)*zoom;
  z0=vh/2-(reset?data.world.depth/2:z)*zoom;
  limit();
 }
 function update(){
  const a=current(),accept=ui('accept');
  if(!a){
   ui('size').textContent=L('检查坐标','Check bounds');ui('volume').textContent='';
   const invalid=axes.findIndex((k,i)=>[from[i],to[i]].some(n=>!Number.isInteger(n.valueAsNumber)||n.valueAsNumber<minimum[i]||n.valueAsNumber>maximum[i]));
   flag(axes[invalid]+L(' 请输入整数，范围为 ',' must be an integer in ')+minimum[invalid]+' … '+maximum[invalid],true);
   accept.disabled=true;redraw();return;
  }
  const k=a.from[1]+','+a.to[1];
  if(heightKey!==k){
   heightKey=k;slice=C.worldLayer(data,a.from[1],a.to[1]);map=C.worldMap(slice);
  }
  const dims=a.from.map((n,i)=>a.to[i]-n+1);
  ui('size').textContent=dims.join(' × ')+' '+L('格','blocks');
  const volume=dims.reduce((x,y)=>x*y,1);
  ui('volume').textContent=L('选区体积 ','Volume ')+volume.toLocaleString('en-US')+' '+L('格','cells');
  let visible=false;
  for(let z=a.from[2];z<=a.to[2]&&!visible;z++){
   for(let x=a.from[0];x<=a.to[0];x++)if(slice.top[keyAt(x-minimum[0],z-minimum[2])]){visible=true;break}
  }
  accept.disabled=busy||!visible;
  if(!busy)flag(visible?L('本机只读预览，原存档不会改变。','Read-only preview. Your save stays unchanged.'):L('选区内没有方块，请调整坐标或高度','No blocks in the selection. Adjust coordinates or height.'),!visible);
  redraw();
 }
 function assign(a,b){
  for(let i=0;i<3;i++){from[i].value=a[i];to[i].value=b[i]}
  update();
 }
 function pick(e){
  const [x,z]=pixel(pos(e)),[a,b]=drag.start;
  const u=C.clamp(x,0,data.world.width-1),v=C.clamp(z,0,data.world.depth-1);
  from[0].value=minimum[0]+Math.min(a,u);from[2].value=minimum[2]+Math.min(b,v);
  to[0].value=minimum[0]+Math.max(a,u);to[2].value=minimum[2]+Math.max(b,v);
  update();
 }
 function modeUI(){
  canvas.dataset.pan=String(space||mode==='move');
  ui('select').setAttribute('aria-pressed',String(mode==='select'));
  ui('move').setAttribute('aria-pressed',String(mode==='move'));
 }
 function stop(){drag=null;canvas.dataset.drag=''}
 canvas.onpointerdown=e=>{
  if(busy||drag||e.button>1)return;
  const p=pos(e),start=pixel(p),pan=e.button===1||space||mode==='move';
  if(!pan&&!inside(start))return;
  e.preventDefault();canvas.focus({preventScroll:true});
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,pan,p,start,x:x0,z:z0,before:current()};
  canvas.dataset.drag=pan?'move':'select';
  if(!pan)pick(e);
 };
 canvas.onpointermove=e=>{
  pointer=pos(e);
  if(drag&&drag.id===e.pointerId){
   if(!drag.pan)pick(e);
   else{x0=drag.x+pointer[0]-drag.p[0];z0=drag.z+pointer[1]-drag.p[1];limit()}
  }else redraw();
 };
 canvas.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.pan)pick(e);
  stop();redraw();
 };
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{
  if(drag&&!drag.pan&&drag.before)assign(drag.before.from,drag.before.to);
  stop();
 };
 canvas.onpointerleave=()=>{pointer=null;redraw()};
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();if(busy||drag)return;
  const f=Math.pow(1.18,C.clamp(-e.deltaY*(e.deltaMode===1?16:1)/90,-2,2));
  scale(f,...pos(e));
 },{passive:false,signal});
 const onKey=e=>{
  if(e.code==='Space'&&!e.target.matches('input,button,select')&&$('modal').open){
   e.preventDefault();space=e.type==='keydown';modeUI();
  }
 };
 document.addEventListener('keydown',onKey,{signal});
 document.addEventListener('keyup',e=>{if(space&&e.code==='Space'){space=false;modeUI()}},{signal});
 window.addEventListener('blur',()=>{space=false;stop();modeUI()},{signal});
 ui('select').onclick=()=>{mode='select';modeUI();canvas.focus()};
 ui('move').onclick=()=>{mode='move';modeUI();canvas.focus()};
 ui('in').onclick=()=>scale(1.5);
 ui('out').onclick=()=>scale(1/1.5);
 ui('fit').onclick=()=>resize(true);
 ui('all').onclick=()=>{assign(minimum,maximum);resize(true)};
 ui('height').onclick=()=>{from[1].value=minimum[1];to[1].value=maximum[1];update()};
 ui('surface').onclick=()=>{
  const a=current();if(!a)return;
  let lo=Infinity,hi=-Infinity;
  for(let z=a.from[2];z<=a.to[2];z++)for(let x=a.from[0];x<=a.to[0];x++){
   const i=keyAt(x-minimum[0],z-minimum[2]);
   if(!data.canopy[i])continue;
   lo=Math.min(lo,data.heights[i]);hi=Math.max(hi,data.canopy[i]);
  }
  if(!Number.isFinite(lo)){flag(L('这片区域没有地表','No terrain in this area'),true);return}
  from[1].value=minimum[1]+Math.max(0,lo-4);to[1].value=minimum[1]+hi-1;
  update();
 };
 for(const n of [...from,...to]){
  n.oninput=()=>{
   ui('accept').disabled=true;
   if(!sliceFrame)sliceFrame=requestAnimationFrame(()=>{sliceFrame=0;if(!signal.aborted)update()});
  };
  n.onchange=()=>{if(!busy)update()};
 }
 function setLocation(){
  const p=data.place;
  ui('location').value=opts.some(v=>!v.regionDim&&p.key===v.key)?p.key:'manual';
  ui('dimension').value=p.dim;ui('radius').value=data.radius;
  ui('cx').value=minimum[0]+data.radius*16;ui('cz').value=minimum[2]+data.radius*16;
 }
 function show(next,selection){
  data=next;
  const v=data.world;
  minimum=data.origin.slice();maximum=[v.width,v.height,v.depth].map((n,i)=>minimum[i]+n-1);
  keys=[];for(const [k,id] of Object.entries(v.ids))keys[id]=k;
  for(let i=0;i<3;i++)for(const n of [from[i],to[i]]){
   n.min=minimum[i];n.max=maximum[i];
  }
  heightKey='';pointer=null;stop();setLocation();
  if(selection)assign(selection.from,selection.to);
  else assign(minimum,maximum);
  resize(true);
 }
 function loading(value){
  busy=value;el.setAttribute('aria-busy',String(value));
  for(const n of el.querySelectorAll('input,select,button'))n.disabled=value;
  canvas.dataset.disabled=String(value);
  ui('accept').disabled=value;
  if(!value)update();
 }
 async function reload(why){
  if(busy)return;
  const radius=+ui('radius').value,dim=ui('dimension').value;
  const x=ui('cx').valueAsNumber,z=ui('cz').valueAsNumber;
  let place={key:'manual',kind:'manual',dim,x,z};
  if(why==='location'&&ui('location').value==='manual'){ui('cx').focus();return}
  loading(true);flag(L('读取预览…','Loading…'));
  try{
   if(why==='dimension'||why==='location'){
    const key=why==='dimension'?dimensions.find(v=>v.regionDim===dim).key:ui('location').value;
    place=await source.position(key);
   }
   signal.throwIfAborted();
   const next=await source.sample(place.x,place.z,s=>{if(!signal.aborted)flag(s)},{radius,place,signal});
   signal.throwIfAborted();
   await C.prepareVolume(next.world);
   signal.throwIfAborted();
   show(next);loading(false);
  }catch(e){if(!signal.aborted){setLocation();loading(false);flag(e.message,true)}}
 }
 ui('location').onchange=()=>reload('location');
 ui('dimension').onchange=()=>reload('dimension');
 ui('radius').onchange=()=>reload('radius');
 ui('go').onclick=()=>reload('go');
 for(const n of [ui('cx'),ui('cz')])n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();reload('go')}};
 ui('accept').onclick=async()=>{
  const area=current();if(!area||busy||done)return;
  cancelAnimationFrame(sliceFrame);sliceFrame=0;
  loading(true);flag(L('正在读取选区…','Loading selection…'));
  try{
   const result=await C.cropWorld(data,area,signal);
   signal.throwIfAborted();flag(L('载入方块贴图…','Loading block textures…'));
   await C.prepareVolume(result.world);
   signal.throwIfAborted();
   done=true;resolve(result);
  }catch(e){if(!signal.aborted){loading(false);flag(e.message,true)}}
 };
 const observer=new ResizeObserver(()=>resize(false));
 A.disposePanel=()=>{
  life.abort();observer.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(sliceFrame);
  if(!done)resolve(null);
 };
 modeUI();show(initial,prior);observer.observe(canvas);
});
})();
