/* Two independent gelled lights supply the actual face shading in
   lighting.js. The optional small edge pass catches the skin silhouette,
   including the cutouts of held objects, at the final camera angle. */
(()=>{
'use strict';
const C=window.CoverStudio;
// Source studies are public videos linked in the inspector.
C.duelLightStudies={
 monitor:['双屏冷暖','Screen bounce','A322','#ff6909',-66,185,'#00c7ff',111,159,58,29,93,23],
 ice:['冰蓝轮廓','Glacial edge','A291','#65baff',-119,150,'#c994ff',121,89,67,24,113,21],
 fire:['熔金逆光','Gold rim','E58','#ffe469',-91,240,'#ff5909',87,137,54,33,126,32],
 royal:['紫色电弧','Violet arcs','D89','#8f39ff',-110,146,'#ff6ae9',121,119,62,24,110,16],
 blade:['冰火交锋','Crossing blades','D47','#00eeff',-84,99,'#f62642',99,146,61,21,84,19],
 pale:['高调银边','Silver edge','A2','#fff0e5',-128,73,'#f8fbff',121,77,80,15,90,13]
};
C.duelLight=(l,key)=>{
 const v=C.duelLightStudies[key];
 if(!v||!Object.hasOwn(C.duelLightStudies,key))return l;
 const [,,,a,az,p,b,bz,q,ambient,bloom,rimGain,rimWidth]=v;
 return Object.assign(l,{kickEnabled:true,kickColor:a,kickAngle:az,kickPower:p,kickHeight:key==='monitor'?8:24,kickHard:1.9,
  kickBEnabled:true,kickBColor:b,kickBAngle:bz,kickBPower:q,kickBHeight:16,kickBHard:1.7,ambient,bloom,rimGain,rimWidth});
};
const cache=new WeakMap();
C.paintDuelRim=(g,sprite,light,settings,angle,x,y,sc,fast,blur=0)=>{
 const {rimGain,rimWidth}=settings;
 if(!rimGain||(!light?.kick&&!light?.kickB))return;
 const src=sprite.img;
 const limit=fast?680:1960,k=Math.min(1,limit/Math.max(src.width,src.height));
 const w=Math.max(1,Math.round(src.width*k)),h=Math.max(1,Math.round(src.height*k));
 const base=32*sprite.sc*k;
 const size=C.clamp(base*rimWidth*.00034,1,54);
 const id=[rimGain,rimWidth,angle,w,h,light.kick?.dir,light.kick?.rgb,light.kickB?.dir,light.kickB?.rgb].join('|');
 let row=cache.get(src);
 if(row?.id!==id){
  const pad=Math.ceil(size*3.5);
  const canvas=C.canvas(w+pad*2,h+pad*2),part=C.canvas(canvas.width,canvas.height);
  const b=canvas.getContext('2d'),t=part.getContext('2d');
  const c=Math.cos(angle),s=Math.sin(angle);
  b.globalCompositeOperation='lighter';
  for(const lamp of [light.kick,light.kickB]){
   if(!lamp)continue;
   const [u,v]=lamp.dir,n=Math.hypot(u,v),strength=Math.max(...lamp.rgb);
   if(n<.001||strength<=0)continue;
   const color='rgb('+lamp.rgb.map(a=>Math.round(a/strength*255)).join(',')+')';
   const dx=(c*u-s*v)*size,dy=(-s*u-c*v)*size;
   t.clearRect(0,0,part.width,part.height);t.globalCompositeOperation='source-over';
   t.drawImage(src,pad,pad,w,h);
   t.globalCompositeOperation='destination-out';t.drawImage(src,pad-dx,pad-dy,w,h);
   t.globalCompositeOperation='source-in';t.fillStyle=color;t.fillRect(0,0,part.width,part.height);
   const alpha=Math.min(1.75,rimGain*.01*Math.sqrt(strength));
   b.globalAlpha=.38*alpha;C.drawFiltered(b,'blur('+size*1.32+'px)',part,0,0);
   b.globalAlpha=.45*alpha;C.drawFiltered(b,'blur('+size*.38+'px)',part,0,0);
   b.globalAlpha=Math.min(1,.76*alpha);b.drawImage(part,0,0);
  }
  row={id,canvas,pad};
  cache.set(src,row);
 }
 const t=row.canvas,a=src.width/(w*sc),b=src.height/(h*sc);
 g.save();g.globalCompositeOperation='screen';
 C.drawFiltered(g,blur?'blur('+blur+'px)':'',t,x-row.pad*a,y-row.pad*b,t.width*a,t.height*b);
 g.restore();
};
})();
