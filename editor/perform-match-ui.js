(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const btn=(k,z,e)=>'<button type="button" data-fit="'+k+'">'+t(z,e)+'</button>';
P.matchShelf=()=>'<section id="pt-fit" hidden>'+
 '<h3><span>'+t('对图摆姿','Match a pose')+'</span>'+btn('clear','清除标点','Clear pins')+'</h3>'+
 '<div class="dp-row">'+btn('file','参考图','Image')+btn('copy','当前画面','Snapshot')+btn('project','工程对照','Overlay')+'</div>'+
 '<input type="file" id="pt-fit-file" accept="image/png,image/jpeg,image/webp" hidden>'+
 '<div id="pt-fit-blend" hidden><select aria-label="'+t('对比模式','Comparison')+'" id="pt-fit-mode">'+
 [['normal','叠放','Overlay'],['difference','差值','Difference'],['split','左右分屏','Wipe']].map(([k,z,e])=>'<option value="'+k+'">'+t(z,e)+'</option>').join('')+
 '</select><input type="range" min="0" max="100" value="48" aria-label="'+t('不透明度或分界线','Opacity or wipe')+'" id="pt-fit-mix">'+btn('remove','移除','Remove')+'</div>'+
 '<small id="pt-fit-info">'+t('参考图仅本次扮演可见。选部位，在成片上标目标位置。','The image stays in this session. Pick a part and mark its target.')+'</small>'+
 '<div id="pt-fit-parts" class="dp-row"></div><div id="pt-fit-actions">'+btn('capture','标记现姿','Trace pose')+btn('delete','删选中点','Unpin')+'</div>'+
 '<label class="pt-toggle"><input type="checkbox" id="pt-fit-orbit"><span>'+t('允许环绕及俯仰','Allow orbit and pitch')+'</span></label>'+
 '<div id="pt-fit-apply">'+btn('camera','匹配机位','Fit camera')+btn('pose','对齐肢体','Pose limbs')+'</div>'+
 '<small id="pt-fit-distance" role="status"></small><small>'+t('一点平移，两点调整大小和倾角，三点以上可匹配视角。虚线连接当前与目标，右键可删点。','One pin shifts. Two add scale and roll. Use three or more to orbit. Right-click a pin to remove it.')+'</small></section>';
P.matchLayer=()=>'<div id="pt-fit-plane" hidden><div id="pt-fit-window" hidden><canvas id="pt-fit-pic"></canvas></div>'+
 '<svg id="pt-fit-map" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true"></svg></div>';
P.matchUI=({d,q,el,on,focus,notice,refresh})=>{
 const panel=el('fit'),plane=el('fit-plane'),map=el('fit-map'),pic=el('fit-pic'),pane=el('fit-window');
 const parts=el('fit-parts'),mix=el('fit-mix'),mode=el('fit-mode'),source=el('fit-file');
 const action=k=>panel.querySelector('[data-fit="'+k+'"]'),reference=()=>document.querySelector('#trace-image img');
 const info=el('fit-distance'),orbit=el('fit-orbit'),colors={head:'#fce497',body:'#a8f6c2',ra:'#88dbff',la:'#ff99bd',rl:'#88dbff',ll:'#ff99bd'};
 const matches=new Map(),bounds=C.platformBounds(d.draft);
 let signature='',marks=new Map(),dest=new Map(),key='',drag,has=false,ticket=0;
 function blend(){
  const {x,width}=bounds;
  pane.style.left=x/12.8+'%';pane.style.width=width/12.8+'%';
  const split=mode.value==='split';
  pane.hidden=el('fit-blend').hidden=!has;
  pane.style.mixBlendMode=mode.value==='difference'?'difference':'normal';
  pane.style.opacity=split?'1':String(mix.valueAsNumber/100);
  pane.style.clipPath=split?'inset(0 '+(100-mix.valueAsNumber)+'% 0 0)':'';
 }
 function put(img,settings,full=false){
  const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
  if(!w||!h||w*h>64000000)throw Error(t('请选择不超过 6400 万像素的图片。','Use an image under 64 megapixels.'));
  const b=bounds,s=settings||{};
  pic.width=Math.round(b.width*1.5);pic.height=1080;
  const g=pic.getContext('2d');g.imageSmoothingQuality='high';
  if(full)g.drawImage(img,w*b.x/1280,0,w*b.width/1280,h,0,0,pic.width,pic.height);
  else{
   const a=pic.width,c=pic.height,k=(s.fit==='cover'?Math.max:Math.min)(a/w,c/h);
   const dx=s.fit==='fill'?a:w*k,dy=s.fit==='fill'?c:h*k;
   g.translate(a*(.5+(s.x||0)/100),c*(.5+(s.y||0)/100));
   g.rotate((s.angle||0)*Math.PI/180);
   const m=(s.scale||100)/100;
   g.scale(s.flip?-m:m,m);g.drawImage(img,-dx/2,-dy/2,dx,dy);
  }
  has=true;blend();
 }
 async function file(){
  const f=source.files?.[0];source.value='';if(!f)return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>24*1024*1024){
   notice(t('请选择 24 MiB 内的 PNG、JPG 或 WebP。','Pick a PNG, JPG or WebP up to 24 MiB.'));return;
  }
  const k=++ticket,image=new Image(),url=URL.createObjectURL(f);
  try{
   image.src=url;await image.decode();
   if(k===ticket&&panel.isConnected)put(image);
  }catch{notice(t('无法加载图片，请选择较小的 PNG、JPG 或 WebP。','Try a smaller PNG, JPEG or WebP.'))}
  finally{URL.revokeObjectURL(url)}
 }
 const pairs=()=>Array.from(dest).flatMap(([k,p])=>{
  const a=marks.get(k);
  return a?[{key:k,x:p.x,y:p.y,xyz:a.xyz,limb:a.limb,err:Math.hypot(a.x-p.x,a.y-p.y)}]:[];
 });
 function render(){
  const dots=pairs();
  action('pose').disabled=!dots.some(p=>p.limb);
  action('camera').disabled=!dots.length||q.output.locked;
  action('delete').disabled=!dest.has(key);
  action('clear').disabled=dest.size===0;action('capture').disabled=!marks.size;
  orbit.disabled=dots.length<3;
  let i=0,svg='',links='';
  for(const [k,p] of marks){
   const color=Object.hasOwn(colors,k)?colors[k]:'#ffce84',goal=dest.get(k),n=++i;
   if(Math.abs(p.x)+Math.abs(p.y)<1e5){
    if(goal)links+='<line x1="'+p.x+'" y1="'+p.y+'" x2="'+goal.x+'" y2="'+goal.y+'" stroke="'+color+'" stroke-width="2" stroke-dasharray="7 5"/>';
    svg+='<circle cx="'+p.x+'" cy="'+p.y+'" r="'+(key===k?11:6)+'" fill="#10222aae" stroke="'+color+'" stroke-width="3"/>';
   }
   if(goal){
    svg+='<g transform="translate('+goal.x+' '+goal.y+')"><circle r="14" fill="'+color+'" stroke="'+(key===k?'#fff':'#071018')+'" stroke-width="3"/><text text-anchor="middle" y="6" font-size="18" font-weight="700" fill="#101920">'+n+'</text></g>';
   }
  }
  for(const [a,b] of [['head','body'],['body','ra'],['body','la'],['body','rl'],['body','ll']]){
   const p=dest.get(a),u=dest.get(b);
   if(p&&u&&marks.has(a)&&marks.has(b))links+='<line x1="'+p.x+'" y1="'+p.y+'" x2="'+u.x+'" y2="'+u.y+'" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>';
  }
  map.innerHTML=links+svg;
  for(const b of parts.children){
   const k=b.dataset.target;
   b.setAttribute('aria-pressed',String(k===key));b.classList.toggle('is-fit',dest.has(k));
  }
  const error=dots.length?Math.sqrt(dots.reduce((a,p)=>a+p.err*p.err,0)/dots.length):0;
  info.textContent=q.output.locked?t('当前机位已锁定，仍可摆姿。','Locked camera. You can still pose.'):
   !marks.size?t('当前镜头内没有可标记的部位。','No visible parts in this view.'):
   t('目标','Target')+' · '+(marks.get(key)?.label||'')+'    '+(dots.length?t('偏差 ','RMS ')+error.toFixed(1)+' px / 720p':t('点画面标记','Tap to pin'));
 }
 function sync(show){
  const live=show&&q.locked;
  panel.hidden=!live;plane.hidden=!live||q.camera.mode!=='fixed';
  if(plane.hidden)drag=null;
  if(!live)return;
  action('project').disabled=!d.draft.trace||!reference()?.naturalWidth;
  const actor=q.selected;
  if(!matches.has(actor))matches.set(actor,new Map());
  dest=matches.get(actor);
  marks=P.plateLandmarks(q);
  const code=actor+'|'+Array.from(marks.keys()).join(',');
  if(code!==signature){
   signature=code;drag=null;key=marks.keys().next().value;
   let n=0;
   const choices=Array.from(marks,([k,p])=>{
    const b=document.createElement('button');
    b.type='button';b.dataset.target=k;b.title=p.label;b.textContent=(++n)+' '+p.label;
    return b;
   });
   parts.replaceChildren(...choices);
  }
  render();
 }
 on(source,'change',file);
 on(mix,'input',blend);on(mode,'change',blend);
 on(parts,'click',e=>{
  const k=e.target.closest('[data-target]')?.dataset.target;
  if(!marks.has(k))return;
  key=k;q.camera.mode='fixed';q.draw();refresh();focus();
 });
 on(panel,'click',e=>{
  const cmd=e.target.closest('[data-fit]')?.dataset.fit;
  if(!cmd||!q.locked)return;
  try{
   if(cmd==='file'){source.click();return}
   if(cmd==='project'){ticket++;put(reference(),d.draft.trace)}
   if(cmd==='copy'){
    if(el('output').dataset.revision!==String(q.revision))throw Error(t('等待右下角机位刷新后再试。','Wait for the camera preview to refresh.'));
    ticket++;put(el('picture'),null,true);
   }
   if(cmd==='remove'){ticket++;pic.width=pic.height=1;has=false;blend()}
   if(cmd==='delete')dest.delete(key);
   if(cmd==='clear')dest.clear();
   if(cmd==='capture'){
    dest.clear();
    for(const [k,p] of marks)if(p.x>=0&&p.x<=1280&&p.y>=0&&p.y<=720)dest.set(k,{x:p.x,y:p.y});
   }
   if(cmd==='camera'){
    const result=P.plateFit(q.output.opt,pairs(),orbit.checked,!!d.data.place);
    q.blocking.choose(result.opt);
   }
   if(cmd==='pose')q.joints.reachTargets(pairs().filter(a=>a.limb));
   if(q.camera.mode!=='fixed'){q.camera.mode='fixed';q.draw()}
   refresh();focus();
  }catch(err){notice(err.message)}
 });
 const cursor=e=>{
  const r=el('monitor').getBoundingClientRect();
  return {x:C.clamp((e.clientX-r.left)*1280/r.width,0,1280),y:C.clamp((e.clientY-r.top)*720/r.height,0,720)};
 };
 on(plane,'contextmenu',e=>{e.preventDefault();e.stopPropagation()});
 on(plane,'pointerdown',e=>{
  if(![0,2].includes(e.button)||!key||!q.locked||drag)return;
  e.preventDefault();e.stopPropagation();focus();
  const point=cursor(e),r=plane.getBoundingClientRect();
  let closest='',limit=17;
  for(const [k,p] of dest){
   if(!marks.has(k))continue;
   const gap=Math.hypot((p.x-point.x)*r.width/1280,(p.y-point.y)*r.height/720);
   if(gap<limit){closest=k;limit=gap}
  }
  if(e.button===2){if(closest)dest.delete(closest);render();return}
  if(closest&&!e.shiftKey)key=closest;
  drag={id:e.pointerId,advance:!closest||e.shiftKey,before:dest.get(key)};
  dest.set(key,point);plane.setPointerCapture(e.pointerId);render();
 });
 on(plane,'pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  dest.set(key,cursor(e));render();
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])on(plane,event,e=>{
  if(e.pointerId!==drag?.id)return;
  if(event==='pointercancel'){
   if(drag.before)dest.set(key,drag.before);else dest.delete(key);
  }else if(drag.advance)key=Array.from(marks.keys()).find(k=>!dest.has(k))||key;
  drag=null;render();
 });
 return {sync};
};
})();
