// Source keys correspond to the public thumbnail studies in duel-studies.js.
// A seam has exactly one path. Use it for the art, hit tests and both clips.
(()=>{
'use strict';
const C=window.CoverStudio;
const types=C.splitCuts={auto:'跟随背景',solid:'单色',duo:'双色细边',neon:'发光',curve:'弧形',bolt:'电弧'};
const presets=C.cutPresets={
 solid:{line:'#ffffff',width:10},
 dark:{line:'#080612',width:13},
 duo:{line:'#0d0719',width:11,railA:'#ffb22b',railB:'#993cff'},
 neon:{line:'#fcfdff',width:6,railA:'#4ce7ff',shine:68},
 curve:{line:'#ffffff',width:28,railA:'#ee0719',swing:36,shine:33},
 bolt:{line:'#fffaff',width:4,railA:'#bd3bff',swing:25,shine:83},
 auto:{}
};
// Scale a real split proof for each swatch. Keep the stroke broad enough
// to see both rails at 1x. No uploaded image or actor is cached here.
const samples=new Map();
C.paintCutSample=(g,name)=>{
 if(!samples.has(name)){
  const widths={solid:35,dark:48,duo:52,neon:21,curve:44,bolt:17};
  const [style,left,right,a]=({
   solid:['embers','#ff7107','#ba112d',14],
   dark:['frost','#02aeef','#ed2132',16],
   duo:['nebula','#ee6102','#7726d9',-16],
   neon:['vapor','#117697','#33136c',24],
   curve:['vapor','#721e2a','#235eaa',14],
   bolt:['vapor','#4b1395','#781235',10]
  })[name];
  const d={...C.defaultDuel(),style,left,right,tint:78,sparks:22,angle:a};
  C.setSplitCut(d,0,name);d.width=widths[name];
  if(name==='curve')d.swing=82;
  if(name==='bolt')d.swing=93;
  if(name==='duo')d.railA='#ffb500';
  const c=C.canvas(384,216),b=c.getContext('2d');
  b.scale(.3,.3);C.drawDuel(b,d);
  const vignette=b.createRadialGradient(640,320,29,640,340,701);
  vignette.addColorStop(0,'#08060e00');vignette.addColorStop(1,'#040418b0');
  b.fillStyle=vignette;b.fillRect(0,0,1280,720);
  C.duelSeam(b,d);samples.set(name,c);
 }
 g.drawImage(samples.get(name),0,0,g.canvas.width,g.canvas.height);
};
const fields=C.splitFields=['cut','railA','railB','swing','shine'];
C.copySeam=(to,from)=>{
 for(const key of fields)if(from[key]!=null)to[key]=from[key];else delete to[key];
 return to;
};
C.validCut=(o,range,color)=>(o.cut==null||Object.hasOwn(types,o.cut))&&
 ['railA','railB'].every(k=>o[k]==null||color(o[k]))&&
 ['swing','shine'].every(k=>o[k]==null||range(o[k],0,100));
const zig=Array.from({length:73},(_,i)=>{
 const rand=C.random(i*397+131);return Math.sin(i*Math.PI/36)*(1+rand()*.28)+Math.sin(i*.75)*.44+(rand()-.5)*.93;
});
const offset=(line,i)=>{
 if(i<=0||i>=72||i===36||!line.swing)return 0;
 if(line.cut==='curve')return -Math.sin(i*Math.PI/36)*line.swing*1.1;
 if(line.cut==='bolt')return zig[i]*line.swing*.72;
 return 0;
};
const curved=l=>!!l?.swing&&(l.cut==='curve'||l.cut==='bolt');
const at=(d,y)=>d.center*12.8+(360-y)*Math.tan(d.angle*Math.PI/180);
C.seamX=(line,y)=>{
 const raw=at(line,y);
 if(!curved(line)||y<=0||y>=720)return raw;
 const a=y/10,i=Math.floor(a);
 return raw+offset(line,i)*(1-a+i)+offset(line,i+1)*(a-i);
};
function trace(path,l,reverse=false,dx=0){
 if(curved(l))for(let row=1;row<72;row++){
  const y=reverse?720-row*10:row*10;
  path.lineTo(C.seamX(l,y)+dx,y);
 }
 const y=reverse?0:720;
 path.lineTo(C.seamX(l,y)+dx,y);
}
C.clipLane=(g,d,side)=>{
 const i=C.splitSides(d).indexOf(side);if(i<0)return;
 const all=C.splitLines(d),a=all[i-1],b=all[i];
 g.beginPath();g.moveTo(a?C.seamX(a,0):0,0);g.lineTo(b?C.seamX(b,0):1280,0);
 if(b)trace(g,b);else g.lineTo(1280,720);
 g.lineTo(a?C.seamX(a,720):0,720);
 if(a)trace(g,a,true);
 g.closePath();g.clip();
};
C.splitOverlap=(d,margin=0)=>{
 const lines=C.splitLines(d);if(lines.length<2)return false;
 const step=lines.some(curved)?10:720;
 for(let y=0;y<=720;y+=step){
  let prev=-Infinity;
  for(const l of lines){
   const x=C.seamX(l,y);if(x-prev<=margin||x<0||x>1280)return true;
   prev=x;
  }
 }
 return false;
};
// Limit only the edited seam. Sampling every vertex covers every possible
// crossing of these piecewise linear curves, including a zigzag near a corner.
C.boundSeam=(d,i,key,before)=>{
 if(!d.dividers?.length||!C.splitOverlap(d))return;
 const line=C.splitLines(d)[i],end=line[key];
 let lo=0,hi=1,best=before;
 for(let j=0;j<14;j++){
  const t=(lo+hi)*.5;
  line[key]=Math.round((before+t*(end-before))*10)*.1;
  if(C.splitOverlap(d))hi=t;else{lo=t;best=line[key]}
 }
 line[key]=Number(best.toFixed(2));
};
C.setSplitCut=(d,i,kind)=>{
 const line=C.splitLines(d)[i];
 if(!line||!Object.hasOwn(presets,kind))return;
 C.copySeam(line,{});
 Object.assign(line,presets[kind],{cut:kind==='dark'?'solid':kind});
 if(line.swing)C.boundSeam(d,i,'swing',0);
};
C.cutBounds=(d,i)=>{
 const [a,b]=C.sideBounds(d,i,0),[l,r]=C.sideBounds(d,i,720);
 let min=Math.min(a,l),max=Math.max(b,r);
 const lines=C.splitLines(d);
 if(curved(lines[i])||curved(lines[i-1]))for(let y=10;y<720;y+=10){
  const edges=C.sideBounds(d,i,y);min=Math.min(min,edges[0]);max=Math.max(max,edges[1]);
 }
 return [Math.max(0,min),Math.min(1280,max)];
};
function fork(path,line){
 const rand=C.random(4135);
 for(const j of [9,19,30,40,51,63]){
  let y=j*10,x=C.seamX(line,y);path.moveTo(x,y);
  const dir=rand()<.5?-1:1,up=rand()<.4?-1:1;
  for(let n=0;n<7;n++)path.lineTo(x+=dir*(4+rand()*9),y+=up*(rand()*18-5));
 }
}
C.paintSplitCut=(g,l)=>{
 if(!l.width)return;
 const k=Math.hypot(g.getTransform().a,g.getTransform().b),w=l.width;
 const aura=l.railA||l.line,power=(l.shine??63)/100,dx=w*.54/Math.cos(l.angle*Math.PI/180);
 function stroke(path,width,color,a=1,blur=0){
  g.save();g.strokeStyle=color;g.lineWidth=width;g.globalAlpha*=a;
  if(blur){g.shadowBlur=blur*k;g.shadowColor=aura}
  g.stroke(path);g.restore();
 }
 function shape(x){
  // Pin the end vertices to the same y=0 and y=720 path used by both
  // masks. Extending the final zigzag segment tilts it away from the join.
  const path=new Path2D();
  path.moveTo(C.seamX(l,-50)+x,-50);
  path.lineTo(C.seamX(l,0)+x,0);
  trace(path,l,false,x);
  path.lineTo(C.seamX(l,770)+x,770);
  return path;
 }
 g.save();g.lineJoin='round';g.lineCap='round';
 const main=shape(0);
 if(l.cut==='duo'){
  const edge=Math.max(1.3,w*.26);
  stroke(shape(-dx),edge,l.railA||'#ffb22b');stroke(shape(dx),edge,l.railB||'#993cff');
 }else if(['neon','bolt','curve'].includes(l.cut)){
  const bolt=l.cut==='bolt',curve=l.cut==='curve';
  if(power){
   stroke(main,w*(curve?1.35:1.8),aura,power,Math.max(7,w*1.85));
   stroke(main,w*1.25,aura,power,Math.max(3,w*.87));
  }
  stroke(main,w*(curve?1.33:1.17),aura,curve?1:.72);
  if(bolt){
   const arcs=new Path2D();fork(arcs,l);
   if(power)stroke(arcs,w*.77,aura,power,13);
   stroke(arcs,Math.max(1,w*.38),l.line,.88);
  }
 }
 stroke(main,w,l.line);
 g.restore();
};
})();
