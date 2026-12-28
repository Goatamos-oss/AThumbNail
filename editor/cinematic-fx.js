/* Editable specular streaks and layered, seeded atmospheric scattering.
   Positions in layer space use 1000 units across, independent of export size. */
(()=>{
'use strict';
const C=window.CoverStudio;
// One editable light trail. Both ends lie on the horizontal midline at
// 5% and 95%, so a two-anchor trail can follow moving weapons exactly.
// All off-axis bands use the local normal, including at the ends.
C.trailRecipes={
 sweep:{trailBend:-60,trailTip:68,trailWidth:41,trailFan:57,trailFlares:48,trailGlow:76},
 sprint:{trailBend:10,trailTip:74,trailWidth:29,trailFan:91,trailFlares:16,trailGlow:66},
 beam:{trailBend:0,trailTip:5,trailWidth:32,trailFan:0,trailFlares:0,trailGlow:94},
 bolt:{trailBend:-9,trailTip:19,trailWidth:12,trailFan:51,trailFlares:9,trailGlow:88,trailBolt:75},
 flash:{trailBend:73,trailTip:8,trailWidth:18,trailFan:30,trailFlares:75,trailGlow:57}
};
for(const t of Object.values(C.trailRecipes)){t.trailBolt??=0;t.trailSeed=17}
function ribbon(g,f){
 const arc=f.trailBend/100*227,half=1+f.trailWidth*.47,glow=f.trailGlow/100,taper=f.trailTip/100;
 const h=1000/C.fxById[f.id].ratio,tint=f.color,fan=f.trailFan/100,ice='#fffefd';
 const white=tint.replace(/[0-9a-f]{2}/gi,v=>Math.round(parseInt(v,16)*.24+193).toString(16));
 const hot=(c,a)=>c+Math.round(C.clamp(a,0,1)*255).toString(16).padStart(2,'0');
 // Deterministic filaments. Repainting or re-opening a project cannot
 // advance a simulation or change the spark pattern.
 let seed=184574;
 const roll=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const at=(t,d=0)=>{
  const rise=(1-2*t)*4*arc,n=d/Math.hypot(900,rise);
  return [50+t*900-rise*n,h/2+4*arc*t*(1-t)+900*n];
 };
 const fade=(t,p)=>Math.pow(Math.max(0,Math.sin(t*Math.PI)),p);
 function stroke(u,v,thick,offset,spread,tone,alpha,soft=.5,thin=taper){
  if(alpha<.004||thick<.034)return;
  const segments=64;
  g.beginPath();
  for(let side=1;side>=-1;side-=2)for(let i=0;i<=segments;i++){
   const phase=side===1?i/segments:1-i/segments,t=u+(v-u)*phase;
   const w=thick*fade(phase,soft)*(1-thin*(1-phase**.58));
   const d=offset*fade(phase,.75)+spread*(1-t)**1.4*fade(phase,.34);
   const [x,y]=at(t,d+side*w);
   if(side===1&&!i)g.moveTo(x,y);else g.lineTo(x,y);
  }
  g.closePath();
  const light=g.createLinearGradient(50+u*900,0,50+v*900,0);
  light.addColorStop(0,hot(tone,(1-thin)*.48*alpha));
  light.addColorStop(.26,hot(tone,alpha*(1-thin*.67)));
  light.addColorStop(.75,hot(tone,alpha));
  light.addColorStop(1,hot(tone,.7*alpha));
  g.fillStyle=light;g.fill();
 }
 // Displace along the curve normal instead of jittering screen pixels.
 // Root and end are invariant in both hand-held and two-point modes.
 function electric(){
  const wobble=f.trailBolt/100;
  seed=184574+Math.round((f.trailSeed??17)*65537);
  function branch(p,q,n,size){
   const out=[p];
   function split(a,b,level,noise){
    if(!level){out.push(b);return}
    const t=.34+.32*roll();
    const v=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+noise*(2*roll()-1)];
    split(a,v,level-1,noise*.6);split(v,b,level-1,noise*.6);
   }
   split(p,q,n,size*wobble);return out;
  }
  function spark(points,strength,opacity,isFork){
   const xy=points.map(([t,d])=>at(t,d));
   const path=new Path2D();
   for(let side=1;side>=-1;side-=2)for(let i=0;i<xy.length;i++){
    const j=side===1?i:xy.length-i-1,t=j/(xy.length-1);
    const a=xy[Math.max(j-1,0)],b=xy[Math.min(j+1,xy.length-1)],dx=b[0]-a[0],dy=b[1]-a[1];
    const w=strength*(isFork?1-.96*t:1-taper*(1-t))*(1+.12*Math.sin(j*19));
    const r=side*w/Math.max(1,Math.hypot(dx,dy)),[x,y]=xy[j];
    if(!i&&side===1)path.moveTo(x-r*dy,y+r*dx);else path.lineTo(x-r*dy,y+r*dx);
   }
   path.closePath();g.lineCap='round';g.lineJoin='round';
   for(let i=8;i>=1&&glow;i--){
    g.lineWidth=(strength*1.35+2)*i;
    g.strokeStyle=hot(tint,glow*opacity*.28/(i+.14));
    g.stroke(path);
   }
   g.lineWidth=strength*.8;g.strokeStyle=hot(tint,opacity*.8);g.stroke(path);
   g.fillStyle=hot(white,opacity);g.fill(path);
  }
  const main=branch([0,0],[1,0],6,93);
  for(let i=0;i<12;i++){
   const idx=4+Math.floor(roll()*48),a=main[idx],sign=i%2?1:-1;
   const b=[Math.min(.986,a[0]+.05+roll()*.2),a[1]+sign*(44+roll()*103)*wobble];
   const fork=branch(a,b,4,26),thin=.12+.22*roll();
   const sub=branch(fork[8],[(fork[8][0]+b[0])*.5,b[1]-sign*(42+roll()*52)*wobble],3,17);
   const alpha=C.clamp(fan*12-i,0,1);
   if(alpha>0){
    spark(fork,Math.max(1,half*thin),alpha*.8,true);
    spark(sub,Math.max(.72,half*thin*.61),alpha*.54,true);
   }
  }
  spark(main,Math.max(1.5,half*.71),1,false);
 }
 const dots=f.trailFlares;
 g.save();g.globalCompositeOperation='lighter';
 if(f.trailBolt>0)electric();else{
  for(let i=15;i>0;i--)stroke(0,1,half*(1+.107*i)+2.7*i,0,0,tint,glow*.096/(.75+i*.08),.62);
  stroke(0,1,half*1.3,0,0,tint,.57,.5);
  stroke(0,1,half,0,0,tint,.94,.54);
  stroke(.014,.999,half*.61,0,0,white,.78,.51);
  stroke(.037,.995,half*.31,0,0,ice,.97,.5);
  if(fan>0)for(let i=0;i<10;i++){
   const dir=i%2===0?1:-1,spread=(22+roll()*109)*fan*dir,d=dir*(half*1.23+12*fan*roll());
   const left=roll()*.28,right=.66+roll()*.34,width=(1.5+roll()*5)*fan;
   stroke(left,right,width*2,d,spread,tint,glow*.14);
   stroke(left,right,width,d,spread,tint,.4+.42*roll());
   stroke(left,right,width*.34,d,spread,white,.6);
  }
 }
 for(let i=0;i<Math.round(dots*1.22);i++){
  const phase=.074+.85*roll(),size=(.5+roll()**3*4.5),direction=roll()>.5?1:-1;
  const d=direction*(half+11+roll()**1.5*87)*(.82+fan*.24);
  const [x,y]=at(phase,d),shiny=roll();
  g.save();g.translate(x,y);g.rotate(Math.atan2((1-2*phase)*4*arc,900));
  g.globalAlpha=.33+.67*roll();g.fillStyle=shiny>.77?white:tint;
  if(shiny<.75)g.fillRect(-size,-size*.44,size*(1+roll()*3),size*.88);
  else{
   g.beginPath();g.moveTo(-size*3,0);g.lineTo(0,-size);g.lineTo(size*3,0);g.lineTo(0,size);g.fill();
   g.fillRect(-size*.43,-size*2,size*.86,size*4);
  }
  g.restore();
 }
 g.restore();
}
const defaults={
 'light-trail':C.trailRecipes.sweep,
 'blade-glint':{angle:32,glare:72,streak:54,spikes:27,refraction:22},
 'mist-bank':{mistScale:98,mistDepth:58,mistFocus:32,mistX:46,mistY:39,mistShade:57,mistSeed:284}
};
const range={trailSeed:[0,999],trailBend:[-100,100],angle:[-360,360],mistScale:[30,230],mistSeed:[1,65535]};
C.cinemaDefaults=id=>Object.hasOwn(defaults,id)?defaults[id]:null;
C.cinemaKey=l=>Object.keys(defaults[l.id]).map(n=>l[n]);
C.validCinemaFX=l=>!C.cinemaDefaults(l.id)||Object.keys(defaults[l.id]).every(k=>{
 if(l.id==='light-trail'&&(k==='trailBolt'||k==='trailSeed')&&l[k]===undefined)return true;
 const [min,max]=range[k]||[0,100];
 return Number.isFinite(l[k])&&l[k]>=min&&l[k]<=max&&(!['mistSeed','trailSeed'].includes(k)||Number.isInteger(l[k]));
});
C.cinemaFX=(id,actor,frame,s)=>{
 if(id==='mist-bank')return C.fxLayer(id);
 const f=C.fxLayer(id,{x:Math.round(C.platformBounds(s).x+C.platformBounds(s).width/2),y:346});
 if(!actor?.visible||actor.stageLabel)return f;
 const points=frame?.anchors?.get(actor.id)||C.planMarks(actor,s.background?.keptFeet?.[actor.id]);
 const choice=['right','left'].find(side=>actor[side]&&actor[side]!=='none'&&points?.[side+'Tip']);
 if(!choice)return f;
 const anchor=choice+'Tip',a=points[choice],b=points[anchor];
 if(id==='light-trail'){
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
  return Object.assign(f,{bind:actor.id,anchor,x:0,y:0,width:Math.round(C.clamp(actor.size*.91,285,880)),angle:Math.round(angle)});
 }
 const angle=90+Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
 return Object.assign(f,{bind:actor.id,anchor,x:0,y:0,width:Math.round(C.clamp(actor.size*.86,335,838)),angle:Math.round((angle+270)%180-90)});
};
function gleam(g,f){
 const tint=f.color;
 g.save();g.translate(500,500);
 const light=(x,y,w,h,col,p,shape=0)=>{
  if(p<=0||w<=0||h<=0)return;
  g.save();g.translate(x,y);g.scale(w,h);
  const v=g.createRadialGradient(0,0,0,0,0,1);
  const stops=shape===1?[[0,1],[.09,.9],[.32,.29],[.66,.046],[1,0]]:
   shape===2?[[0,.06],[.65,.1],[.82,.31],[.95,.04],[1,0]]:
   [[0,1],[.08,.54],[.25,.18],[.52,.058],[1,0]];
  for(const [i,a] of stops)v.addColorStop(i,col+Math.round(255*a).toString(16).padStart(2,'0'));
  g.globalAlpha=Math.min(p,1);g.fillStyle=v;g.fillRect(-1,-1,2,2);g.restore();
 };
 const k=f.glare/100,r=f.refraction/100,z=f.streak/100;
 g.globalCompositeOperation='lighter';
 light(0,0,385,385,tint,.79*k);
 light(0,0,158,158,tint,.76*k,1);
 light(0,0,89,89,'#f3f6ff',.74*k);
 const ray=(roll,p)=>{
  g.save();g.rotate(roll);
  light(0,0,494,9+34*z,tint,p*.42);
  light(0,0,476,2.2+6*z,tint,p*.74,1);
  light(0,0,447,1.15+1.3*z,'#f9fbff',p*.94,1);
  light(0,0,118,3.5+8*z,'#ffffff',p);
  g.restore();
 };
 ray(0,1);ray(Math.PI/2,f.spikes*.009);
 if(f.spikes>52){ray(Math.PI*.25,(f.spikes-52)*.009);ray(-Math.PI*.25,(f.spikes-52)*.009)}
 light(-10,3,64,44,'#ecefff',.86,1);
 light(0,0,36,31,'#ffffff',1,1);
 light(0,0,21,21,'#ffffff',1,1);
 light(148,0,44,38,tint,r*.48,2);light(159,0,16,16,'#7dfaff',r*.36,1);
 light(-101,0,11,5,'#ffc0f2',r*.65,1);light(-178,0,29,29,tint,r*.32,2);
 light(288,0,7,6,'#ffffff',r*.74,1);
 g.restore();
}
// Domain-warped value noise, sampled in a bounded grid even for a 4K export.
// Air behind the subject and passing wisps use different continuous fields.
const fields=new Map(),smooth=t=>t*t*(3-2*t),clip=t=>Math.max(0,Math.min(1,t));
function field(seed,scale,w,h){
 const key=[seed,scale,w,h].join('/');
 if(fields.has(key))return fields.get(key);
 const table=new Float32Array(65536);
 let n=seed*16807;
 for(let i=0;i<table.length;i++){n=Math.imul(n,1664525)+1013904223|0;table[i]=(n>>>0)/4294967296}
 const sample=(x,y)=>{
  const u=Math.floor(x),v=Math.floor(y),tx=smooth(x-u),ty=smooth(y-v);
  const a=(v&255)*256,b=((v+1)&255)*256,c=u&255,d=(u+1)&255;
  return (table[a+c]*(1-tx)+table[a+d]*tx)*(1-ty)+(table[b+c]*(1-tx)+table[b+d]*tx)*ty;
 };
 const out=new Float32Array(w*h),k=6.5*100/(w*scale);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const s=x*k,t=y*k;
  let u=s*.84+sample(s*.78,t*.81)*1.6,v=t*1.17+sample(t+.4,s)*1.28,density=0,weight=.48;
  for(let step=0;step<6;step++){
   density+=weight*sample(u,v);
   const a=1.68*u+1.21*v+17.3;v=-1.21*u+1.68*v-1.27;u=a;weight*=.536;
  }
  out[i]=clip((density-.29)*2.26);
 }
 if(fields.size>=8)fields.delete(fields.keys().next().value);
 fields.set(key,out);return out;
}
function mist(g,f,front){
 const w=512,h=288,c=C.canvas(w,h),ctx=c.getContext('2d');
 const image=ctx.createImageData(w,h),data=image.data;
 const a=field(f.mistSeed+(front?1871:0),f.mistScale,w,h);
 const v=parseInt(f.color.slice(1),16),red=v>>16,green=(v>>8)&255,blue=v&255;
 const dark=f.mistShade*.01,focus=f.mistFocus*.01;
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const u=x/w,t=y/h,edge=smooth(clip(Math.min(u,1-u,t*.62,(1-t)*.62)*17));
  const clear=focus?smooth(clip((Math.hypot(u-f.mistX*.01,(t-f.mistY*.01)*.6)-focus*.135)/(focus*.45))):1;
  const height=smooth(clip((t+.06)*1.84));
  const raw=a[i],puff=smooth(raw)*(.56+height*.44);
  const shade=front?.5+.63*puff:1-dark*.93+(dark*.85+.075)*puff;
  data[i*4]=red*shade;data[i*4+1]=green*shade;data[i*4+2]=blue*shade;
  data[i*4+3]=Math.round(255*edge*(front?clear*(.19+.75*puff)*height:(.65+.34*raw)*(.83+.17*clear)));
 }
 ctx.putImageData(image,0,0);
 g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 g.drawImage(c,0,0,1000,562.5);g.restore();
}
C.paintCinemaFX=(g,f)=>f.id==='light-trail'?ribbon(g,f):f.id==='blade-glint'?gleam(g,f):mist(g,f,!!f.frontPass);
C.mistLayer=(f,behind)=>{
 const v=behind?(100-f.mistDepth)*.018:f.mistDepth*.014;
 return {...f,frontPass:!behind,opacity:f.opacity*Math.min(1,v)};
};
})();
