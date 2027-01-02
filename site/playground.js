// Four small, editable scenes made by the desktop renderer. Nothing from
// the user's disk is read or sent to the server.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const {titleFor,tr,glyph}=window.athSite,scenes=window.athScenes;
 const W=1280,H=720,canvas=$('artwork'),ctx=canvas.getContext('2d');
 const players=$('people'),frame=$('frame'),bench=$('bench'),poster=$('scene');
 // The community can open before these deferred homepage images finish.
 const assets=new URL('.',document.currentScript?.src||document.baseURI);
 const toggles=[...document.querySelectorAll('button[data-mask]')],choose=$('chooseScene'),options=$('sceneOptions');
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const bitmapCache=new Map(),opacity=new WeakMap();
 const fresh=s=>s.actors.map(()=>({x:0,y:0,scale:1}));
 const projects=scenes.map(s=>({mask:7,moves:fresh(s)}));
 const current=()=>projects[index];
 let index=0,serial=0,draft=null,drag=null,selected=-1,raf=0;
 let comparing=false,compareSerial=0,noticeTimer=0,interacted=false;
 const scene=()=>scenes[index];
 const theatre=document.createElement('dialog');
 theatre.id='theatre';theatre.setAttribute('aria-label','AThumbNail');
 document.body.append(theatre);
 const isExpanded=()=>theatre.open;
// The presentation sits above the live artboard. Never animate a layer in
 // the export canvas, mutate a user's pose or delay the first pointer event.
 const replay=$('playBuild'),picker=$('site-language');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const canPlay=()=>!!Element.prototype.animate&&!reduce.matches&&!document.hidden;
 const ease='cubic-bezier(.18,.79,.17,1)';
 let run=0,overlay=null,tracks=[],started=false,inView=false;
 const firstVisit=!location.hash&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward';
 function finishBuild(){
  ++run;
  for(const a of tracks)a.cancel();
  tracks=[];
  overlay?.remove();overlay=null;
  delete frame.dataset.building;
 }
 function play(node,steps,duration,delay=0,easing=ease){
  const a=node.animate(steps,{duration,delay,easing,fill:'both',id:'ath-layers'});
  tracks.push(a);
  return a;
 }
 function flash(mask,delay){
  const button=toggles.find(b=>Number(b.dataset.mask)===mask);
  if(button)play(button,[{offset:0,boxShadow:'0 0 0 0 #85f3c100'},
   {offset:.36,boxShadow:'0 0 0 1px #85f3c1ce,0 0 15px #77edb92b'},
   {boxShadow:'0 0 0 1px #85f3c100'}],430,delay,'ease-in-out');
 }
 function snapshot(){
  const still=document.createElement('canvas');still.width=W;still.height=H;
  still.getContext('2d').drawImage(canvas.hidden?poster:canvas,0,0,W,H);
  still.setAttribute('aria-hidden','true');still.className='scene-curtain';
  return still;
 }
 function freezeFrame(){
  if(!draft||comparing||!canPlay())return null;
  // Capture before swapping the poster source, including any moved players.
  return {still:snapshot(),from:draft.index};
 }
 function animateChange(last){
  if(!last){firstBuild();return}
  const {still,from}=last;
  overlay=still;frame.append(still);
  const forward=(index-from+scenes.length)%scenes.length!==scenes.length-1;
  const frames=from===index?[{opacity:1},{opacity:0}]:[
   {clipPath:'inset(0% 0% 0% 0%)',transform:'translate3d(0,0,0)'},
   {clipPath:forward?'inset(0% 100% 0% 0%)':'inset(0% 0% 0% 100%)',
    transform:'translate3d('+(forward?'-4%':'4%')+',0,0)'}];
  const animation=play(still,frames,from===index?190:410,0,'cubic-bezier(.51,.07,.16,1)');
  animation.onfinish=()=>{if(overlay===still)finishBuild()};
 }
 function plates(s,mask){
  const field=s.layers[(mask>>1)&1];
  return Promise.all([load(s.layers[0]),load(field)]);
 }
 async function build(manual=false){
  if(!draft||!canPlay()||draft.index!==index||(frame.getAttribute('aria-busy')==='true'&&manual))return;
  finishBuild();
  const job=run,s=scene(),{mask,people,plate}=draft,{moves}=current();
  const t=performance.now();
  try{
   const [bare,field]=await plates(s,mask);
   if(job!==run||!canPlay()||(!manual&&performance.now()-t>240))return;
   const layer=document.createElement('div');layer.className='build-layer';layer.setAttribute('aria-hidden','true');
   overlay=layer;frame.dataset.building='';
   const add=(original,x=0,y=0,w=W,h=H)=>{
    const pic=original.cloneNode();pic.alt='';pic.draggable=false;
    Object.assign(pic.style,{left:100*x/W+'%',top:100*y/H+'%',width:100*w/W+'%',height:100*h/H+'%'});
    layer.append(pic);return pic;
   };
   frame.append(layer);
   const delay=manual?145:220;
   const base=add(bare);
   play(base,[{transform:'scale(1.09)'},{transform:'scale(1)'}],950,delay,'cubic-bezier(.21,.64,.24,1)');
   if(mask&2){
    const crowd=add(field);
    play(crowd,[{opacity:0,transform:'translateY(3%) scale(1.04)'},{opacity:1,transform:'none'}],480,delay+65);
    flash(2,delay+40);
   }
   const hit=delay+720;
   if(mask&4)play(add(plate),[{opacity:0},{opacity:1}],300,hit-50);
   for(const [i,img] of people.entries()){
    const actor=s.actors[i],move=moves[i],p=actor.poses[Number(!!(mask&4))];
    const [x,y]=transform(actor,move,p.x,p.y);
    const person=add(img,Math.round(x),Math.round(y),Math.round(img.width*move.scale),Math.round(img.height*move.scale));
    const side=actor.pivot[0]<W/2?-1:1,duel=!!s.tips;
    person.style.transformOrigin='50% 55%';
    const start=duel?'translate3d('+side*37+'%,8%,0) rotate('+side*9+'deg) scale(.90)':'translate3d('+side*5+'%,16%,0) scale(.86)';
    play(person,[{transform:start,opacity:0},{offset:.4,opacity:1},{transform:'none',opacity:1}],
     duel?490-i*65:540,delay+230+i*65,'cubic-bezier(.2,.73,.19,1)');
   }
   if(people.length)flash(1,delay+226);
   if(mask&4)flash(4,hit-35);
   // The real composite supplies its screen-blended glow at the moment the
   // swords meet. The same hand-off works for shifted, separated swords.
   const duration=hit+20+(mask&4?290:160);
   const end=play(layer,[{opacity:manual?0:1},{opacity:1,offset:160/duration},
    {opacity:1,offset:(hit+20)/duration,easing:'ease-out'},{opacity:0}],duration,0,'linear');
   end.onfinish=()=>{if(overlay===layer)finishBuild()};
  }catch{if(job===run)finishBuild()}
 }
 function firstBuild(){
  if(started||!firstVisit||!canPlay()||!draft||picker.open||interacted||!inView||location.hash)return;
  started=true;
  build();
 }
 function confirmExport(){
  message('PNG 已生成 · 1280 × 720','PNG ready · 1280 × 720');
  const notice=$('layerStatus');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>{notice.textContent=''},2200);
  if(canPlay())notice.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:240,easing:ease});
 }
 function motionMode(){
  replay.disabled=reduce.matches||!Element.prototype.animate;
  if(replay.disabled)finishBuild();
 }
 motionMode();reduce.addEventListener('change',motionMode);
 picker.addEventListener('close',firstBuild,{once:true});
 replay.addEventListener('click',()=>{
  stopDrag();menu(false);if(comparing)endCompare();
  build(true);
 });
 for(const ev of ['pointerdown','keydown'])bench.addEventListener(ev,()=>{
  started=true;finishBuild();
 },{capture:true,passive:true});
 window.addEventListener('pagehide',finishBuild);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finishBuild()});
 if('IntersectionObserver' in window&&firstVisit&&canPlay()&&!navigator.connection?.saveData){
  const preload=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting)return;
   preload.disconnect();plates(scene(),current().mask).catch(()=>{});
  },{rootMargin:'500px 0px'});
  const watch=new IntersectionObserver(([entry])=>{
   if(entry.intersectionRatio<.42)return;
   watch.disconnect();inView=true;firstBuild();
  },{threshold:.42});
  preload.observe(frame);watch.observe(frame);
 }

 function message(zh,en){
  clearTimeout(noticeTimer);$('layerStatus').textContent=tr(zh,en);
  noticeTimer=setTimeout(()=>{$('layerStatus').textContent=''},4500);
 }
 function load(url){
  if(!bitmapCache.has(url)){
   const pic=new Image();pic.decoding='async';pic.src=new URL(url,assets).href;
   const pending=pic.decode().then(()=>pic).catch(error=>{bitmapCache.delete(url);throw error});
   bitmapCache.set(url,pending);
  }
  return bitmapCache.get(url);
 }
 function handleTools(){
  $('sceneName').textContent=titleFor(scene().id);
  document.querySelector('[data-open-demo]').href='editor/#'+scene().id;
  for(const button of toggles){
   const on=!!(current().mask&Number(button.dataset.mask));
   button.setAttribute('aria-pressed',String(on));
   button.querySelector('.eye use').setAttribute('href',on?'#i-view':'#i-hide');
  }
  for(const [i,opt] of [...options.children].entries()){
   opt.setAttribute('aria-pressed',String(index===i));
   opt.lastChild.textContent=titleFor(scenes[i].id);
  }
  const zoom=$('expand'),full=isExpanded();
  zoom.setAttribute('aria-expanded',String(full));
  zoom.setAttribute('aria-label',full?tr('退出大图','Exit large view'):tr('放大编辑','Expand playground'));
  zoom.querySelector('use').setAttribute('href',full?'#i-fit':'#i-full');
  for(const btn of bench.querySelectorAll('button[aria-label]'))btn.title=btn.getAttribute('aria-label');
  canvas.setAttribute('aria-label',titleFor(scene().id));
  poster.alt=titleFor(scene().id);
 }
 function menu(open){
  options.hidden=!open;choose.setAttribute('aria-expanded',String(open));
  if(open)options.children[index].focus({preventScroll:true});
 }
 for(const [i,s] of scenes.entries()){
  const opt=document.createElement('button'),img=new Image();
  opt.type='button';img.src=new URL('gallery/'+s.id+'.webp',assets).href;img.alt='';img.width=640;img.height=360;img.loading='lazy';
  opt.append(img,document.createElement('span'));
  opt.addEventListener('click',()=>{choose.focus({preventScroll:true});changeScene(i)});
  options.append(opt);
 }
 function point(e){
  const r=frame.getBoundingClientRect();
  return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];
 }
 function transform(a,move,x,y){
  return [a.pivot[0]+move.x+(x-a.pivot[0])*move.scale,a.pivot[1]+move.y+(y-a.pivot[1])*move.scale];
 }
 function bounds(i){
  const a=scene().actors[i],d=current().moves[i];
  const [x,y,w,h]=a.box;
  const [left,top]=transform(a,d,x,y);
  const x1=clamp(left,5,W-6),y1=clamp(top,5,H-6);
  return [x1,y1,clamp(left+w*d.scale,6,W-5)-x1,clamp(top+h*d.scale,6,H-5)-y1];
 }
 function position(btn,i){
  const [x,y,w,h]=bounds(i);
  btn.style.left=100*x/W+'%';btn.style.top=100*y/H+'%';
  btn.style.width=100*w/W+'%';btn.style.height=100*h/H+'%';
  btn.style.setProperty('--scale','"'+Math.round(current().moves[i].scale*100)+'%"');
  btn.classList.toggle('flipped',x+w/2>W/2);
 }
 function select(i){
  selected=i;
  for(const [k,btn] of [...players.children].entries())btn.setAttribute('aria-pressed',String(k===i));
 }
 function touch(){
  interacted=true;$('dragHint').hidden=true;
 }
 function renderPlayers(){
  players.replaceChildren();selected=-1;
  if(!draft||!(draft.mask&1))return;
  scene().actors.forEach((a,i)=>{
   const btn=document.createElement('button'),grip=document.createElement('span');
   btn.className='player';btn.type='button';btn.dataset.index=i;
   btn.setAttribute('aria-label',tr('人物 '+(i+1)+'，方向键移动，加减键缩放，Home 复位','Player '+(i+1)+'. Arrow keys to move, plus and minus to resize, Home to reset.'));
   btn.setAttribute('aria-pressed','false');
   grip.className='grip';grip.setAttribute('aria-hidden','true');grip.append(glyph('resize'));
   btn.append(grip);position(btn,i);
   btn.onfocus=()=>select(i);
   btn.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const move=current().moves[i],steps=e.shiftKey?24:5;
    switch(e.key){
     case 'ArrowLeft':move.x-=steps;break;
     case 'ArrowRight':move.x+=steps;break;
     case 'ArrowUp':move.y-=steps;break;
     case 'ArrowDown':move.y+=steps;break;
     case '+':case '=':move.scale+=.05;break;
     case '-':case '_':move.scale-=.05;break;
     case 'Home':move.x=move.y=0;move.scale=1;break;
     case 'Enter':case ' ':select(i);break;
     default:return;
    }
    e.preventDefault();touch();confine(i);paint();
   });
   players.append(btn);
  });
 }
 // Alpha picking keeps the back player's exposed arm draggable even if
 // the two rectangular bounding boxes touch. Cache a half-size hit mask.
 function opaque(pic,x,y){
  if(x<0||x>=pic.width||y<0||y>=pic.height)return false;
  if(!opacity.has(pic)){
   const c=document.createElement('canvas');c.width=Math.ceil(pic.width/2);c.height=Math.ceil(pic.height/2);
   const g=c.getContext('2d');g.drawImage(pic,0,0,c.width,c.height);
   try{
    const data=g.getImageData(0,0,c.width,c.height).data,alpha=new Uint8Array(c.width*c.height);
    for(let p=0;p<alpha.length;p++)alpha[p]=data[p*4+3];
    opacity.set(pic,{alpha,w:c.width});
   }catch{opacity.set(pic,null)}
  }
  const m=opacity.get(pic);
  return !m||m.alpha[Math.floor(y/2)*m.w+Math.floor(x/2)]>76;
 }
 function pick(x,y){
  if(!draft||draft.index!==index||!(draft.mask&1))return -1;
  for(let i=draft.people.length-1;i>=0;i--){
   const a=scene().actors[i],d=current().moves[i],p=a.poses[+(!!(draft.mask&4))];
   const [u,v]=transform(a,d,p.x,p.y);
   const [l,t,w,h]=bounds(i);
   if(x>=l&&y>=t&&x<=l+w&&y<=t+h&&opaque(draft.people[i],(x-u)/d.scale,(y-v)/d.scale))return i;
  }
  return -1;
 }
 function confine(i){
  const id=scene().id,d=current().moves[i],[x,y]=scene().actors[i].pivot;
  const [minX,maxX,minY,maxY,minS,maxS]={
   P001:[x-180,x+180,y-130,y+150,.73,1.15],
   S001:[104,374,582,697,.65,1.08],
   F017:[185,1095,588,715,.62,1.18],
   T046:[125,1155,560,716,.58,1.32]
  }[id];
  // Pivots can be fractional. Round the offset so Home and inverse
  // keyboard movements restore the exact original pose and poster.
  d.x=clamp(Math.round(d.x),Math.ceil(minX-x),Math.floor(maxX-x));
  d.y=clamp(Math.round(d.y),Math.ceil(minY-y),Math.floor(maxY-y));
  d.scale=clamp(Math.round(d.scale*100)/100,minS,maxS);
 }
 function paint(){
  if(raf){cancelAnimationFrame(raf);raf=0}
  if(!draft||draft.index!==index)return;
  const s=scene(),{moves}=current(),{plate,people,veil,backlight,mask}=draft;
  ctx.drawImage(plate,0,0,W,H);
  ctx.imageSmoothingQuality='high';
  const overlay=img=>{
   if(!img)return;
   ctx.save();ctx.globalCompositeOperation='screen';
   if(s.tips){
    const [[a,b],[c,d]]=s.tips;
    const [[u,v],[x,y]]=s.actors.map((actor,i)=>transform(actor,moves[i],...s.tips[i]));
    ctx.globalAlpha=clamp(1-Math.max(0,Math.hypot(u-x,v-y)-Math.hypot(a-c,b-d))/154,0,1);
    ctx.translate((u+x-a-c)/2,(v+y-b-d)/2);
   }
   ctx.drawImage(img,0,0);ctx.restore();
  };
  overlay(backlight);
  for(const [i,img] of people.entries()){
   const a=s.actors[i],d=moves[i],p=a.poses[+(!!(mask&4))];
   const [x,y]=transform(a,d,p.x,p.y);
   ctx.drawImage(img,Math.round(x),Math.round(y),Math.round(img.width*d.scale),Math.round(img.height*d.scale));
   if(players.children[i])position(players.children[i],i);
  }
  overlay(veil);
  const still=s.id==='P001'&&(!people.length||moves.every(d=>!d.x&&!d.y&&d.scale===1));
  canvas.hidden=still;poster.hidden=!still;
 }
 function stopDrag(){
  if(!drag)return;
  const {pointer}=drag;drag=null;players.classList.remove('moving');
  if(players.hasPointerCapture(pointer))players.releasePointerCapture(pointer);
  paint();
 }
 players.addEventListener('pointerdown',e=>{
  if(drag||!e.isPrimary||e.button!==0||!draft||draft.index!==index||comparing||!options.hidden)return;
  const [x,y]=point(e),sizer=e.target.closest('.grip'),hit=pick(x,y);
  const i=sizer?Number(sizer.parentElement.dataset.index):hit;
  if(i<0){select(-1);return}
  e.preventDefault();touch();
  players.children[i].focus({preventScroll:true});select(i);
  const start={...current().moves[i]},[left,top,w,h]=bounds(i);
  const edge=left+w/2>W/2?left+w:left;
  drag={pointer:e.pointerId,i,x,y,start,sizer,edge,top,span:Math.hypot(edge-x,top-y)};
  players.setPointerCapture(e.pointerId);players.classList.add('moving');
 });
 players.addEventListener('pointermove',e=>{
  if(!draft||draft.index!==index)return;
  const [x,y]=point(e);
  if(!drag){
   if(e.pointerType==='mouse'){
    const hit=pick(x,y);
    players.style.cursor=hit>=0?'grab':'default';
    for(const [k,el] of [...players.children].entries())el.classList.toggle('over',k===hit);
   }
   return;
  }
  if(drag.pointer!==e.pointerId)return;
  const {start,i,edge,top,span}=drag;
  const d=current().moves[i];
  if(drag.sizer)d.scale=start.scale*Math.hypot(edge-x,top-y)/Math.max(1,span);
  else{d.x=start.x+x-drag.x;d.y=start.y+y-drag.y}
  confine(i);if(!raf)raf=requestAnimationFrame(paint);
 });
 players.addEventListener('pointerleave',()=>{for(const el of players.children)el.classList.remove('over')});
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  players.addEventListener(type,e=>{if(drag?.pointer===e.pointerId)stopDrag()});
 }
 const setBusy=busy=>{
  frame.setAttribute('aria-busy',String(busy));$('saveArt').disabled=busy||!draft;
  players.inert=busy||comparing;
 };
 async function render(){
  finishBuild();
  const job=++serial,s=scene(),ix=index,{mask}=current();
  handleTools();setBusy(true);
  const light=!!(mask&4),figure=!!(mask&1),file=new URL('layers/'+mask+'.webp',assets).href;
  const visible=figure?s.actors:[];
  try{
   const [plate,people,veil,backlight]=await Promise.all([
    load(s.layers[mask>>1]),
    Promise.all(visible.map(a=>load(a.poses[+light].src))),
    s.veil&&light&&(s.id!=='P001'||figure)?load(s.veil):null,
    s.backlight&&light&&figure?load(s.backlight):null,
    ix===0?load(file):null
   ]);
   if(job!==serial)return;
   const previous=freezeFrame();
   draft={plate,people,veil,backlight,mask,index:ix};
   if(ix===0)poster.src=file;
   poster.dataset.mask=String(mask);
   frame.dataset.scene=s.id;frame.dataset.layers=String(mask);
   renderPlayers();paint();animateChange(previous);$('dragHint').hidden=interacted||!figure;
   $('layerStatus').textContent='';
  }catch{
   if(job!==serial)return;
   if(draft){index=draft.index;current().mask=draft.mask;handleTools()}
   message('场景未能加载，请点重置重试。','Scene unavailable. Press Reset to retry.');
  }finally{if(job===serial)setBusy(false)}
 }
 function endCompare(){
  compareSerial++;comparing=false;$('compare').setAttribute('aria-pressed','false');
  if(document.activeElement===$('wipe'))$('compare').focus({preventScroll:true});
  $('split').hidden=true;players.inert=frame.getAttribute('aria-busy')==='true';select(-1);
 }
 async function compare(){
  stopDrag();touch();menu(false);
  if(comparing){endCompare();return}
  const job=++compareSerial;comparing=true;players.inert=true;
  $('compare').setAttribute('aria-pressed','true');
  try{
   const bare=await load(scene().layers[0]);
   if(job!==compareSerial)return;
   $('bare').src=bare.src;$('split').hidden=false;
   $('wipe').value=50;$('split').style.setProperty('--x','50%');
   $('wipe').focus({preventScroll:true});
  }catch{
   if(job!==compareSerial)return;
   endCompare();message('底图加载失败，请重试。','Could not load scenery. Try again.');
  }
 }
 function changeScene(n){
  stopDrag();menu(false);endCompare();
  index=(n+scenes.length)%scenes.length;
  render();
 }
 for(const btn of toggles)btn.onclick=()=>{
  stopDrag();menu(false);current().mask^=Number(btn.dataset.mask);render();
 };
 // Immediately after resizing a figure, mobile Chromium can dispatch a
 // complete tap without synthesizing a click. Consume a short, single-
 // finger tap once, retaining native click for mouse and keyboard users.
 const compareButton=$('compare');
 let tapStart=null,tapTime=0;
 compareButton.addEventListener('touchstart',e=>{
  tapStart=e.touches.length===1?e.touches[0]:null;tapTime=e.timeStamp;
 },{passive:true});
 compareButton.addEventListener('touchmove',e=>{
  const pt=e.touches[0];
  if(tapStart&&(!pt||Math.hypot(pt.clientX-tapStart.clientX,pt.clientY-tapStart.clientY)>9))tapStart=null;
 },{passive:true});
 compareButton.addEventListener('touchcancel',()=>{tapStart=null});
 compareButton.addEventListener('touchend',e=>{
  const start=tapStart,end=e.changedTouches[0];tapStart=null;
  if(!start||!end||e.touches.length||start.identifier!==end.identifier||!e.cancelable||e.timeStamp-tapTime>600)return;
  if(Math.hypot(end.clientX-start.clientX,end.clientY-start.clientY)>9)return;
  if(!compareButton.contains(document.elementFromPoint(end.clientX,end.clientY)))return;
  e.preventDefault();compareButton.click();
 },{passive:false});
 compareButton.onclick=compare;
 $('wipe').oninput=e=>$('split').style.setProperty('--x',e.target.value+'%');
 choose.onclick=()=>menu(options.hidden);
 $('backdropNext').onclick=()=>changeScene(index+1);
 $('backdropPrev').onclick=()=>changeScene(index-1);
 $('resetScene').onclick=()=>{
  stopDrag();current().mask=7;current().moves=fresh(scene());changeScene(index);
 };
 $('expand').onclick=()=>{
  stopDrag();menu(false);
  if(theatre.open){theatre.close();return}
  theatre.append(bench);theatre.showModal();handleTools();$('expand').focus({preventScroll:true});
 };
 theatre.addEventListener('close',()=>{
  $('play').append(bench);handleTools();$('expand').focus({preventScroll:true});
 });
 theatre.addEventListener('click',e=>{if(e.target===theatre)theatre.close()});
 document.addEventListener('pointerdown',e=>{
  if(!choose.contains(e.target)&&!options.contains(e.target))menu(false);
  if(!players.contains(e.target))select(-1);
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   if(!options.hidden){e.preventDefault();menu(false);choose.focus({preventScroll:true});return}
   if(drag){
    e.preventDefault();current().moves[drag.i]=drag.start;stopDrag();select(-1);return;
   }
   if(comparing){e.preventDefault();endCompare();return}
   select(-1);
  }
 });
 document.addEventListener('ath-language',()=>{
  handleTools();if(draft&&draft.index===index)renderPlayers();
 });
 document.addEventListener('ath-try',e=>{
  const next=scenes.findIndex(s=>s.id===e.detail);
  if(next<0)return;
  changeScene(next);$('play').scrollIntoView({block:'center'});choose.focus({preventScroll:true});
 });
 $('saveArt').addEventListener('click',()=>{
  if(!draft||draft.index!==index||frame.getAttribute('aria-busy')==='true')return;
  stopDrag();
  const save=document.createElement('canvas');save.width=W;save.height=H;
  save.getContext('2d').drawImage(canvas.hidden?poster:canvas,0,0,W,H);
  const name='AThumbNail-'+scene().id+'.png';
  try{
   save.toBlob(blob=>{
    if(!blob){message('导出失败，请重试。','Export failed. Try again.');return}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
    document.body.append(a);a.click();a.remove();
    confirmExport();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   },'image/png');
  }catch{message('请在官网或本地预览服务器中保存图片。','Save from the website or a local preview server.')}
 });
 render();
})();
