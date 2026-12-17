/* Two decorative layers behind the editor. The village is drawn once at
 * pixel-art resolution. Only the transparent snow surface runs on a timer. */
(()=>{
 'use strict';
 const root=document.querySelector('.cover'),switcher=document.getElementById('toggleSnow');
 if(!root||!switcher)return;
 const snowfall=document.getElementById('snowfall'),canvas=document.getElementById('treeLine');
 const snow=snowfall.getContext('2d'),art=canvas.getContext('2d'),lights=document.getElementById('festoon');
 if(!snow||!art)return;
 const saved='ath.winter.snow',motion=matchMedia('(prefers-reduced-motion: reduce)');
 let width=0,height=0,flakes=[],visible=true,enabled=false,request=0,last=0,preference=null;
 try{preference=localStorage.getItem(saved)}catch{}
 function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 }
 function village(){
  const density=width<700?2:2.7,w=canvas.width=Math.ceil(width/density),h=canvas.height=65,r=random(651);
  const rect=(x,y,b,t,c)=>{art.fillStyle=c;art.fillRect(Math.floor(x),Math.floor(y),Math.ceil(b),Math.ceil(t))};
  const ground=x=>h-6-Math.round(2.2*Math.cos(x/35)+2.4*Math.sin(x/27));
  // Each tier has flat, offset caps that catch the light from the snow.
  const pine=(x,y,size,far=false,lit=false)=>{
   const step=Math.max(1,size/19),ink=far?'#164c48':'#042a29',a=far?'#36746b':'#075040',b=far?'#408178':'#14805d';
   rect(x-step,y-size,step*2,size,ink);
   for(let i=3;i>=0;i--){
    const top=y-size+Math.round(size*i*.185),l=Math.round((i+2)*step*1.15);
    for(let j=0;j<=4;j++){
     const d=Math.round((j+1)*l/5),row=top+j*step;
     rect(x-d,row,d*2,step+1,ink);
     if(j!==4){rect(x-d,row,d*2-1,step,j<2?b:a);rect(x,row,d,step,ink)}
     if(j===0||j===3){
      rect(x-d-1,row-1,d*2+2,step,far?'#6ca39a':'#a6d6d1');
      if(!far)rect(x-d-1,row-1,d+1,Math.max(1,step*.55),'#fff9e5');
     }
    }
    if(lit)for(let j=-i;j<=i;j+=2){
     const bulb=['#ffdf82','#ff6270','#fefff4'][(i+j)%3];
     rect(x+j*step*1.3-1,top+step*2,1.4,1.4,bulb);
    }
   }
   if(lit){rect(x-2,y-size-2,5,1,'#f9b642');rect(x,y-size-4,1,5,'#ffe49a');rect(x,y-size-2,1,1,'#fff')}
  };
  art.globalAlpha=.5;
  for(let x=-4;x<w+5;x+=2){
   const y=ground(x)-3-Math.round(2.5*Math.cos(x/8));
   rect(x,y,2,h-y,'#3a786e');
   if(r()<.42)pine(x,y+1,5+Math.floor(r()*13),true);
  }
  art.globalAlpha=1;
  for(let x=0;x<w;x+=2){
   const y=ground(x);
   rect(x,y,2,h-y,'#72aba8');rect(x,y,2,2,'#c2e4da');
   if(r()<.18)rect(x,y+3,2,1,'#518a92');
  }
  const house=x=>{
   const y=ground(x)+1;
   rect(x-12,y-10,24,11,'#092928');rect(x-11,y-9,22,10,'#87302a');
   for(let i=0;i<3;i++)rect(x-11,y-7+i*3,22,1,'#ad5234');
   rect(x+5,y-18,3,7,'#592426');rect(x+4,y-19,5,2,'#e3f6e6');
   for(let i=0;i<8;i++){
    const k=14-i;
    rect(x-k,y-9-i,2*k,2,'#0a3030');rect(x-k,y-10-i,2*k,1,'#6cb3b0');
    rect(x-k,y-11-i,2*k,1,'#f5ffec');
   }
   rect(x-3,y-6,6,7,'#221e24');
   art.shadowColor='#ffb239';art.shadowBlur=5;
   for(const shift of [-8,6]){rect(x+shift,y-6,4,4,'#ffb242');rect(x+shift+1,y-6,2,4,'#ffe7a1')}
   art.shadowBlur=0;
   for(const shift of [-8,6]){rect(x+shift+2,y-6,1,4,'#843922');rect(x+shift,y-4,4,1,'#843922')}
   rect(x-14,y+1,26,1,'#f1fbeb');rect(x+1,y-3,1,1,'#ffd967');
  };
  const corner=width<720;
  const cabin=Math.floor(w*(corner?.5:.344));
  house(cabin);
  for(const [f,n,lit] of [[.005,37],[.038,20],[.093,13],[.144,9],[.25,16],[.286,11],[.4,34,true],[.422,22],[.526,12],[.75,13],[.87,18],[.947,28],[.984,43,true],[1,31]]){
   const x=Math.floor(f*w);if(Math.abs(x-cabin)<16)continue;
   pine(x,ground(x)+1,corner?Math.min(n,26):n,false,lit);
  }
 };
 function garland(){
  const ns='http://www.w3.org/2000/svg',count=Math.max(2,Math.round(width/325)),span=width/count;
  const small=width<650,drop=small?16:25;
  const add=(type,attrs)=>{
   const el=document.createElementNS(ns,type);
   for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
   lights.append(el);return el;
  };
  lights.replaceChildren();
  for(let i=0;i<count;i++){
   add('path',{d:'M'+span*i+' -5q'+(span/2)+' '+2*drop+' '+span+' 0',stroke:'#031c1b','stroke-width':2.5,fill:'none'});
   const n=Math.max(4,Math.round(span/(small?36:48)));
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,x=(i+t)*span,y=4*t*(1-t)*drop-5;
    const c=['#ffcd66','#ff5260','#96e7ca','#fff3b8'][(i*n+j)%4];
    const node=add('g',{transform:'translate('+x+' '+y+') rotate('+(t*28-14)+') scale('+(small?.77:1)+')',stroke:'none'});
    for(const [d,fill] of [['M-2 -1h4v6h-4z','#0d3228'],['M-3 4h6v2h1v5h-2v2h-4v-2h-2V6h1z',c],['M-2 5h2v4h-2z','#fff7ce']]){
     const b=add('path',{d,fill});node.append(b);
    }
    node.style.setProperty('--bulb',c);
    node.style.animationDelay=(-.77*(j+2*i))+'s';
   }
  }
 }
 function size(){
  const w=root.clientWidth,h=root.clientHeight;if(!w||!h||w===width&&h===height)return;
  width=w;height=h;
  const ratio=Math.min(1.5,devicePixelRatio||1);
  snowfall.width=Math.round(width*ratio);snowfall.height=Math.round(height*ratio);
  snow.setTransform(ratio,0,0,ratio,0,0);
  village();garland();
  const r=random(817),count=Math.max(46,Math.min(178,Math.round(w*h/5800)));
  flakes=Array.from({length:count},(_,i)=>{
   const z=r();
   return {x:r()*w,y:r()*h,s:1+Math.floor(z*3.2),speed:12+z*36,drift:4+z*10,phase:6.28*r(),alpha:.28+z*.61,star:i%14===1};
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
   snow.globalAlpha=f.alpha*Math.min(1,(f.y+6)/30);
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
