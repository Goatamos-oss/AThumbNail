/* Content is visible by default, including with disabled JS, restored scroll or a deep link. */
(()=>{
 'use strict';
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 if(!Element.prototype.animate||reduce.matches||location.hash||performance.getEntriesByType('navigation')[0]?.type==='back_forward')return;
 const enter=()=>{
  if(scrollY>8||location.hash||reduce.matches)return;
  const playing=new Set();
  let observer;
  function appear(node,delay=0,intro=false){
   if(reduce.matches||document.hidden||node.matches(':focus-within')||node.getBoundingClientRect().bottom<0)return;
   const animation=node.animate([{opacity:intro?0:.08,translate:intro?'0 16px':'0 19px'},{opacity:1,translate:'0 0'}],
    {id:'ath-arrive',duration:intro?540:450,delay,easing:'cubic-bezier(.2,.73,.24,1)',fill:'backwards'});
   playing.add(animation);
   animation.onfinish=animation.oncancel=()=>playing.delete(animation);
  }
  const stop=()=>{observer?.disconnect();for(const a of playing)a.cancel();playing.clear()};
  const copy=document.querySelectorAll('.hero-copy > *');
  copy.forEach((node,i)=>appear(node,54*i,true));
  if('IntersectionObserver' in window){
   observer=new IntersectionObserver(entries=>{
    let delay=0;
    for(const e of entries){
     if(!e.isIntersecting)continue;
     observer.unobserve(e.target);
     if(e.boundingClientRect.top<0||e.target.closest(':target'))continue;
     appear(e.target,Math.min(120,delay));delay+=60;
    }
   },{rootMargin:'0px 0px -4% 0px'});
   for(const n of document.querySelectorAll('#featured .section-title,#front-picks,.demo-intro,.showcase,#templates .section-title,#gallery,.walkthrough,.screens,.appshot,#updates .section-title,.news-columns,#faq,.download-row,footer .wrap')){
    observer.observe(n);
   }
  }
  reduce.addEventListener('change',stop,{once:true});
  window.addEventListener('pagehide',stop,{once:true});
  window.addEventListener('hashchange',stop,{once:true});
  document.addEventListener('focusin',e=>{for(const a of playing)if(a.effect?.target?.contains(e.target))a.finish()});
 };
 const picker=document.querySelector('#site-language');
 if(picker?.open)picker.addEventListener('close',enter,{once:true});else enter();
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
  snow.clearRect(0,0,width,height);
  snow.fillStyle='#fffdf2';
  for(const f of flakes){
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
  const running=enabled&&visible&&!document.hidden;
  if(!running){cancelAnimationFrame(request);request=last=0}
  else if(!request)request=requestAnimationFrame(tick);
  root.classList.toggle('winter-still',!running);
 }
 function update(){
  enabled=preference==='on'||preference!=='off'&&!motion.matches;
  switcher.setAttribute('aria-pressed',String(enabled));
  snowfall.hidden=!enabled;
  sync();
 }
 switcher.addEventListener('click',()=>{
  preference=enabled?'off':'on';
  try{localStorage.setItem(saved,preference)}catch{}
  update();
 });
 switcher.hidden=false;
 motion.addEventListener('change',update);
 document.addEventListener('visibilitychange',sync);
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(root);
 if('ResizeObserver' in window)new ResizeObserver(size).observe(root);
 else window.addEventListener('resize',size,{passive:true});
 size();update();
})();
