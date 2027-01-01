/* The project wall opens into the cover image. Land on its real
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
  const w=Math.max(box.width,box.height*16/9),h=w*9/16;
  const dx=box.left+(box.width-w)*x-start.left,dy=box.top+(box.height-h)*y-start.top;
  const fit='translate3d('+dx+'px,'+dy+'px,0) scale('+w/start.width+')';
  const clip='inset('+Math.max(0,box.top)+'px 0 '+Math.max(0,innerHeight-box.bottom)+'px 0)';
  const pan='cubic-bezier(.32,.05,.15,1)';
  // Bring the feathered horizon inside the frame as the photo settles.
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
  if(!node)return;
  const distance=node.classList.contains('showcase')?'0 0':intro?'0 16px':'0 17px';
  tween(node,[{opacity:intro?0:.08,translate:distance},{opacity:1,translate:'0 0'}],
   intro?645:460,delay,'ath-arrive');
 }
 function enter(shared=false){
  if(root.hasAttribute('data-discovery')||reduced.matches||document.hidden||scrollY>8||location.hash||performance.getEntriesByType('navigation')[0]?.type==='back_forward'){
   stop();return;
  }
  const joined=root.hasAttribute('data-portal-arrival');
  if(joined)dock(shared?260:0);
  else tween(landscape,[{scale:1.045},{scale:1}],1280,0,'ath-arrive');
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
