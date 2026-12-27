/* The project wall opens into the winter photograph. Land on its real
   object-fit crop, so the original artwork and the controls stay put. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),root=document.documentElement;
 const picker=$('site-language'),photo=$('arrival-photo'),landscape=$('treeLine');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const active=new Set(),ease='cubic-bezier(.18,.76,.2,1)';
 let observer;
 function stop(){
  delete root.dataset.portalArrival;
  delete root.dataset.portalShared;
  delete root.dataset.portalStage;
  observer?.disconnect();
  for(const a of active)a.cancel();
  active.clear();
 }
 if(!Element.prototype.animate){stop();return}
 function tween(node,frames,duration,delay=0,id='ath-ui',curve=ease){
  if(reduced.matches||document.hidden||!node||(id==='ath-arrive'&&node.matches(':focus-within')))return;
  const a=node.animate(frames,{id,duration,delay,easing:curve,fill:'backwards'});
  active.add(a);
  a.onfinish=a.oncancel=()=>active.delete(a);
  return a;
 }
 function dock(delay){
  const image=photo.firstElementChild,start=image.getBoundingClientRect(),box=landscape.getBoundingClientRect();
  const [x,y]=getComputedStyle(landscape).objectPosition.split(' ').map(p=>parseFloat(p)/100);
  const w=Math.max(box.width,box.height*7/3),h=w*3/7;
  const dx=box.left+(box.width-w)*x-start.left,dy=box.top+(box.height-h)*y-start.top;
  const fit='translate3d('+dx+'px,'+dy+'px,0) scale('+w/start.width+')';
  const clip='inset('+Math.max(0,box.top)+'px 0 '+Math.max(0,innerHeight-box.bottom)+'px 0)';
  const pan='cubic-bezier(.32,.05,.15,1)';
  // Bring the feathered horizon inside the frame as the photo settles.
  // In portrait the star field continues above the tree without a hard cut.
  if(CSS.supports('mask-image','linear-gradient(transparent,black)')){
   photo.dataset.blend='';
   tween(image,[{maskSize:'100% 150%'},{maskSize:'100% 100%'}],255,delay,'ath-arrive');
  }
  const time=delay?720:810;
  tween(image,[{transform:'none'},{transform:fit}],time,delay,'ath-arrive',pan);
  const fly=tween(photo,[{clipPath:'inset(0px 0px 0px 0px)'},{clipPath:clip}],time,delay,'ath-arrive',pan);
  tween(photo,[{opacity:1},{opacity:0}],456,delay+time-456,'ath-arrive','ease-in-out');
  if(fly)fly.onfinish=()=>{active.delete(fly);delete root.dataset.portalArrival;delete root.dataset.portalShared};
  else delete root.dataset.portalArrival;
 }
 function appear(node,delay=0,intro=false){
  const distance=node.classList.contains('showcase')?'0 0':intro?'0 16px':'0 17px';
  tween(node,[{opacity:intro?0:.08,translate:distance},{opacity:1,translate:'0 0'}],
   intro?645:460,delay,'ath-arrive');
 }
 function enter(shared=false){
  if(reduced.matches||document.hidden||scrollY>8||location.hash||performance.getEntriesByType('navigation')[0]?.type==='back_forward'){
   stop();return;
  }
  const joined=root.hasAttribute('data-portal-arrival');
  if(joined)dock(shared?260:0);
  // Move the two matching plates together. Scaling the whole sky would
  // rasterize the snow, glass and all star layers again on the first frame.
  else for(const plate of [landscape,$('winter-light')]){
   tween(plate,[{scale:1.045},{scale:1}],1280,0,'ath-arrive');
  }
  const wait=joined?(shared?525:423):60;
  appear($('top'),wait+25,true);
  appear(document.querySelector('.release'),wait+65,true);
  // A warm, soft-edged reveal keeps the original Fraunces wordmark intact.
  const name=$('headline');
  appear(name,wait+125,true);
  tween(name.firstElementChild,[{clipPath:'inset(-14% 0 100% -12%)',translate:'0 9px'},
   {clipPath:'inset(-14% -10% -15% -12%)',translate:'0 0'}],750,wait+108,'ath-arrive');
  appear(name.lastElementChild,wait+215,true);
  appear(document.querySelector('.lead'),wait+270,true);
  appear(document.querySelector('.hero-actions'),wait+330,true);
  for(const [i,btn] of [...document.querySelectorAll('.hero-actions .btn')].entries())appear(btn,wait+335+i*65,true);
  appear(document.querySelector('.hero-copy .meta'),wait+473,true);
  appear(document.querySelector('.snow-project'),wait+480,true);
  if(!('IntersectionObserver' in window))return;
  observer=new IntersectionObserver(entries=>{
   let offset=0;
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const node=entry.target;observer.unobserve(node);
    if(entry.boundingClientRect.top<0||node.closest(':target'))continue;
    const early=scrollY<8&&node.matches('.film,.social-line>.wrap');
    appear(node,(early?wait+450:0)+Math.min(135,offset));offset+=73;
   }
  },{rootMargin:'0px 0px -3% 0px'});
  for(const node of document.querySelectorAll('.film,.social-line>.wrap,.section-title,.work-grid,.demo-intro,.showcase,#gallery,.walkthrough,.screens,.news-columns,#faq,.download-row,footer .wrap'))observer.observe(node);
 }
 if(picker.open)picker.addEventListener('close',()=>enter(),{once:true});
 else if(window.athCoverReady)window.athCoverReady.then(shared=>{if(root.hasAttribute('data-portal-arrival'))enter(shared)});
 else enter();
 for(const type of ['hashchange','pagehide'])window.addEventListener(type,stop);
 reduced.addEventListener('change',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 for(const type of ['focusin','pointerdown'])document.addEventListener(type,e=>{
  for(const a of active)if(a.effect?.target?.contains(e.target))a.finish();
 },{capture:true,passive:true});
 // A quiet reflection on the existing frosted panels follows the pointer.
 for(const card of document.querySelectorAll('.film')){
  card.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||reduced.matches)return;
   const r=card.getBoundingClientRect();
   card.style.setProperty('--light-x',e.clientX-r.left+'px');
   card.style.setProperty('--light-y',e.clientY-r.top+'px');
  },{passive:true});
 }
 // Start a large preview at the visible crop of the actual thumbnail.
 // Native dialog focus, Escape, scrolling and fast paging are left intact.
 const grid=$('gallery');
 let origin=null;
 document.addEventListener('click',e=>{
  const thumb=e.target.closest('.tile,#zoom,.proof-photo');
  if(thumb&&!reduced.matches){
   const source=thumb.querySelector('.thumb')||thumb;
   origin={rect:source.getBoundingClientRect(),time:performance.now()};
  }
  const star=e.target.closest('.star,#favorites');
  if(star)tween(star.querySelector('svg'),[
   {transform:'scale(.9)'},{offset:.4,transform:'rotate(-14deg) scale(1.24)'},{transform:'none'}
  ],360);
 },true);
 for(const dialog of [$('preview'),$('full')]){
  let opening;
  new MutationObserver(()=>{
   opening?.cancel();
   if(!dialog.open||reduced.matches)return;
   const box=dialog.getBoundingClientRect(),frame=dialog.querySelector('img').getBoundingClientRect();
   const source=origin?.rect,fresh=origin&&performance.now()-origin.time<300;
   origin=null;
   if(!fresh||!source.width||!frame.width||source.bottom<0||source.top>innerHeight)return;
   const dx=frame.left-box.left,dy=frame.top-box.top,k=source.width/frame.width;
   const x=source.left-box.left-dx*k,y=source.top-box.top-dy*k;
   const crop='inset('+dy+'px '+(box.right-frame.right)+'px '+(box.bottom-frame.bottom)+'px '+dx+'px round 11px)';
   opening=tween(dialog,[
    {transform:'translate3d('+x+'px,'+y+'px,0) scale('+k+')',clipPath:crop},
    {transform:'none',clipPath:'inset(0px 0px 0px 0px round 11px)'}
   ],420,0,'ath-focus','cubic-bezier(.19,.74,.15,1)');
  }).observe(dialog,{attributes:true,attributeFilter:['open']});
 }
 grid.addEventListener('pointermove',e=>{
  if(reduced.matches||e.pointerType!=='mouse')return;
  const thumb=e.target.closest('.thumb');
  if(!thumb)return;
  const r=thumb.getBoundingClientRect();
  thumb.style.setProperty('--focus-x',(e.clientX-r.x)*100/r.width+'%');
  thumb.style.setProperty('--focus-y',(e.clientY-r.y)*100/r.height+'%');
 },{passive:true});
 let positions;
 function rememberGrid(){
  if(reduced.matches)return;
  positions=new Map();
  for(const tile of grid.querySelectorAll('.tile')){
   const r=tile.getBoundingClientRect();
   if(r.top>innerHeight)break;
   if(r.bottom>0)positions.set(tile.dataset.id,r);
  }
 }
 $('templates').addEventListener('click',e=>{
  if(e.target.closest('[data-filter],#favorites,#more,.star'))rememberGrid();
 },true);
 $('query').addEventListener('input',rememberGrid,true);
 new MutationObserver(records=>{
  if(picker.open||reduced.matches||document.hidden||!records.some(r=>r.addedNodes.length))return;
  const rect=grid.getBoundingClientRect();
  if(rect.top>innerHeight||rect.bottom<0)return;
  let i=0;
  for(const tile of grid.children){
   const to=tile.getBoundingClientRect();
   if(to.top>innerHeight)break;
   const from=positions?.get(tile.querySelector('.tile').dataset.id);
   if(from){
    const dx=from.x-to.x,dy=from.y-to.y;
    if(Math.abs(dx)+Math.abs(dy)>1)tween(tile,[
     {translate:dx+'px '+dy+'px',opacity:.7},{translate:'0 0',opacity:1}
    ],330);
    continue;
   }
   tween(tile,[{opacity:.52,translate:'0 7px'},{opacity:1,translate:'0 0'}],270,Math.min(i++*22,110));
  }
  positions=null;
 }).observe(grid,{childList:true});
 for(const pic of document.querySelectorAll('#proofImage,#zoom img,#example')){
  pic.addEventListener('load',()=>{
   const r=pic.getBoundingClientRect();
   if(!r.width||r.top>=innerHeight||r.bottom<=0)return;
   tween(pic,[{opacity:.72,scale:'1.012'},{opacity:1,scale:'1'}],310);
  });
 }
 for(const item of document.querySelectorAll('#faq details,#update-details')){
  item.addEventListener('toggle',()=>{
   if(item.open)for(const child of item.children)if(child.tagName!=='SUMMARY')tween(child,[{opacity:.35,translate:'0 -5px'},{opacity:1,translate:'0 0'}],235);
  });
 }
})();
/* The holiday scene is rendered once by tools/winter-set.py. */
(()=>{
 'use strict';
 const root=document.querySelector('.cover'),switcher=document.getElementById('toggleSnow');
 if(!root||!switcher)return;
 const snowfall=document.getElementById('snowfall'),snow=snowfall.getContext('2d');
 if(!snow)return;
 const saved='ath.winter.snow',motion=matchMedia('(prefers-reduced-motion: reduce)');
 let width=0,height=0,flakes=[],visible=true,enabled=false,request=0,last=0,preference=null;
 try{preference=localStorage.getItem(saved)}catch{}
 function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 }
// The light pass uses Solstice's own image coordinates. It shares the
 // photograph's object fit, mask and parallax on desktop and mobile.
 const lights=document.getElementById('winter-light'),glow=lights.getContext('2d');
 const unit=lights.width/1080,skyHeight=lights.height/unit;
 let elapsed=0,litAt=-1,ripple=-10,windX=0,windY=0,wind=0;
 const lamps=[
  [652,152],[671,152],[692,144],[712,146],[710,153],
  [643,183],[659,181],[675,190],[700,178],[723,184],
  [625,211],[635,214],[653,216],[662,221],[671,226],[691,222],[709,213],[729,221],[737,214],
  [617,255],[636,249],[656,256],[677,263],[688,262],[718,249],[737,254],[748,252],
  [597,279],[629,283],[640,287],[661,297],[685,301],[717,288],[728,286],[748,289],
  [632,323],[667,322],[702,335],[725,326],[736,323]
 ];
 // Cache the soft falloff; only the lamp intensities change per frame.
 function halo(rgb){
  const tile=document.createElement('canvas');tile.width=tile.height=96;
  const c=tile.getContext('2d'),grad=c.createRadialGradient(48,48,0,48,48,48);
  for(const [r,a] of [[0,1],[.19,.66],[.5,.22],[1,0]])grad.addColorStop(r,'rgba('+rgb+','+a+')');
  c.fillStyle=grad;c.fillRect(0,0,96,96);return tile;
 }
 const honey=halo('255,172,54'),ice=halo('127,255,230');
 const ridge=new Path2D('M0 0H1080V40L1004 62 965 41 933 81 900 83 885 113 840 115 824 130 768 118 729 144 695 101 680 64 648 134 620 139 565 84 519 96 478 121 441 84 370 80 340 89 273 74 236 99 148 66 0 70Z');
 function bloom(sprite,x,y,r,alpha){
  glow.globalAlpha=Math.max(0,Math.min(1,alpha));
  glow.drawImage(sprite,x-r,y-r,2*r,2*r);
 }
 const pointer=e=>{
  if(!enabled||motion.matches||e.buttons||e.pointerType!=='mouse')return;
  const area=root.getBoundingClientRect(),photo=lights.getBoundingClientRect();
  windX=e.clientX-area.left;windY=e.clientY-area.top;
  wind=Math.max(-26,Math.min(26,wind+e.movementX*.28));
  if(elapsed-ripple<2)return;
  const [ox,oy]=getComputedStyle(lights).objectPosition.split(' ').map(v=>parseFloat(v)*.01);
  const k=Math.max(photo.width/1080,photo.height/skyHeight);
  const x=(e.clientX-photo.x-(photo.width-k*1080)*ox)/k;
  const y=(e.clientY-photo.y-(photo.height-k*skyHeight)*oy)/k;
  if(y>50&&y<360&&Math.abs(x-682)<18+y*.23)ripple=elapsed;
 };
 root.addEventListener('pointermove',pointer,{passive:true});
 function illuminate(step){
  elapsed+=step;
  if(!glow||lights.hidden||elapsed-litAt<.043)return;
  litAt=elapsed;
  const t=elapsed,sin=Math.sin;
  glow.setTransform(unit,0,0,unit,0,0);
  glow.clearRect(0,0,1080,skyHeight);
  glow.save();glow.clip(ridge);
  // A narrow, slowly folding ribbon over the aurora, clipped at the ridge.
  glow.transform(1,0,.45,1,0,0);
  for(let i=-6;i<135;i++){
   const x=i*8,y=61+14*sin(x*.009+t*.41)+6*sin(x*.021-t*.68);
   const a=.5+.25*sin(x*.038+t*.64)+.19*sin(x*.091-t*.88);
   glow.save();glow.translate(x,y);glow.scale(.33,1);
   bloom(ice,0,0,36,.055*a);glow.restore();
  }
  glow.restore();
  const flicker=.72+.18*sin(t*2.1)+.08*sin(t*3.74);
  for(const [x,y] of [[591,343],[837,299],[897,210],[945,298],[986,295]])
   bloom(honey,x,y,46,.19*flicker);
  const wave=t-ripple;
  const star=.5+.5*sin(t*1.53+.4),spark=Math.pow(star,7)+Math.max(0,1-wave*2.5);
  bloom(honey,682,85,44+star*8,.13+spark*.26);
  if(spark>.04){
   glow.fillStyle='#fff8d4';glow.globalAlpha=Math.min(.75,spark*.66);
   for(const [w,h] of [[1,27],[27,1],[3,16],[16,3]])glow.fillRect(682-w,85-h,w*2,h*2);
  }
  for(const [i,[x,y]] of lamps.entries()){
   const chase=Math.max(0,1-Math.abs(wave*285-y+100)/52);
   const shimmer=(.5+.5*sin(t*(1.8+.32*(i%5))+i*2.61))**4;
   bloom(honey,x,y,9+shimmer*5+chase*5,.06+.43*shimmer+.55*chase);
  }
  glow.globalAlpha=1;
 }
 function size(){
  const w=root.clientWidth,h=root.clientHeight;if(!w||!h||w===width&&h===height)return;
  width=w;height=h;
  const ratio=Math.min(1.5,devicePixelRatio||1);
  snowfall.width=Math.round(width*ratio);snowfall.height=Math.round(height*ratio);
  snow.setTransform(ratio,0,0,ratio,0,0);
  const r=random(817),count=Math.max(46,Math.min(222,Math.round(w*h/4250)));
  flakes=Array.from({length:count},(_,i)=>{
   const z=r();
   return {x:r()*w,y:r()*h,s:1+Math.floor(z*2.83),speed:12+z*36,drift:4+z*10,phase:6.28*r(),alpha:.25+z*.5,star:i%36===1};
  });
  if(enabled)paint(0);
 }
 function paint(step){
  illuminate(step);
  snow.clearRect(0,0,width,height);
  wind*=Math.exp(-step*5);
  snow.fillStyle='#fffdf2';
  for(const f of flakes){
   if(Math.abs(wind)>.25){
    const dx=f.x-windX,dy=f.y-windY,close=1-(dx*dx+dy*dy)/18000;
    if(close>0)f.x+=wind*step*close*f.s*2;
   }
   if(f.x<-6)f.x=width+5;
   f.y+=f.speed*step;f.x+=step*(f.drift+10*Math.sin(f.phase+f.y*.018));
   if(f.x>width+6)f.x=-5;
   if(f.y>height+6)f.y=-5;
   const x=Math.round(f.x),y=Math.round(f.y),s=f.s;
   snow.globalAlpha=f.alpha*(width<760?.78:Math.min(1,.34+f.x/width))*Math.min(1,(f.y+6)/30);
   if(f.star){snow.fillRect(x-3,y-1,8,2);snow.fillRect(x,y-4,2,8)}
   else snow.fillRect(x,y,s,s);
  }
 }
 function tick(t){
  if(!last||t-last>=32){paint(last?Math.min(.1,(t-last)/1000):0);last=t}
  request=requestAnimationFrame(tick);
 }
 function sync(){
  const running=enabled&&visible&&!document.hidden&&!document.querySelector('dialog[open]');
  if(!running){cancelAnimationFrame(request);request=last=0}
  else if(!request)request=requestAnimationFrame(tick);
  root.classList.toggle('winter-still',!running);
 }
 function update(){
  enabled=preference==='on'||preference!=='off'&&!motion.matches;
  switcher.setAttribute('aria-pressed',String(enabled));
  snowfall.hidden=!enabled;
  lights.hidden=!enabled||motion.matches;
  sync();
 }
 switcher.addEventListener('click',()=>{
  preference=enabled?'off':'on';
  try{localStorage.setItem(saved,preference)}catch{}
  update();
 });
 switcher.hidden=false;
 const watch=new MutationObserver(sync);
 for(const popup of document.querySelectorAll('dialog'))watch.observe(popup,{attributes:true,attributeFilter:['open']});
 motion.addEventListener('change',update);
 document.addEventListener('visibilitychange',sync);
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(root);
 if('ResizeObserver' in window)new ResizeObserver(size).observe(root);
 else window.addEventListener('resize',size,{passive:true});
 size();update();
})();
