/* Editable specular streaks and layered, seeded atmospheric scattering.
   Positions in layer space use 1000 units across, independent of export size. */
(()=>{
'use strict';
const C=window.CoverStudio;
const defaults={
 'blade-glint':{angle:32,glare:72,streak:54,spikes:27,refraction:22},
 'mist-bank':{mistScale:98,mistDepth:58,mistFocus:32,mistX:46,mistY:39,mistShade:57,mistSeed:284}
};
const range={angle:[-360,360],mistScale:[30,230],mistSeed:[1,65535]};
C.cinemaDefaults=id=>Object.hasOwn(defaults,id)?defaults[id]:null;
C.cinemaKey=l=>Object.keys(defaults[l.id]).map(n=>l[n]);
C.validCinemaFX=l=>!C.cinemaDefaults(l.id)||Object.keys(defaults[l.id]).every(k=>{
 const [min,max]=range[k]||[0,100];
 return Number.isFinite(l[k])&&l[k]>=min&&l[k]<=max&&(k!=='mistSeed'||Number.isInteger(l[k]));
});
C.cinemaFX=(id,actor,frame,s)=>{
 if(id==='mist-bank')return C.fxLayer(id);
 const f=C.fxLayer(id,{x:Math.round(C.platformBounds(s).x+C.platformBounds(s).width/2),y:346});
 if(!actor?.visible||actor.stageLabel)return f;
 const points=frame?.anchors?.get(actor.id)||C.planMarks(actor,s.background?.keptFeet?.[actor.id]);
 const choice=['right','left'].find(side=>actor[side]&&actor[side]!=='none'&&points?.[side+'Tip']);
 if(!choice)return f;
 const anchor=choice+'Tip',a=points[choice],b=points[anchor];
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
C.paintCinemaFX=(g,f)=>f.id==='blade-glint'?gleam(g,f):mist(g,f,!!f.frontPass);
C.mistLayer=(f,behind)=>{
 const v=behind?(100-f.mistDepth)*.018:f.mistDepth*.014;
 return {...f,frontPass:!behind,opacity:f.opacity*Math.min(1,v)};
};
})();
