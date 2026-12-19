/* A stage light is one editable layer. Its origin is the middle of the
   footprint. The cone and floor sit behind the cast. The same falloff drives
   the surface shader, so the model keeps its own texture, depth and shadow. */
(()=>{
'use strict';
const C=window.CoverStudio,{clamp}=C,rad=Math.PI/180;
C.spotDefaults={y:596,beam:60,dim:95,spill:92,pool:95,spread:50,soft:52,depth:9,incline:0,dust:22};
const bounded=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
C.validSpot=f=>['beam','dim','spill','pool','spread','soft','dust'].every(k=>bounded(f[k],0,100))&&
 bounded(f.incline,-55,55)&&bounded(f.depth,2,42)&&f.behind===true&&!f.occlusion&&!f.pair&&(!f.bind||f.anchor==='feet');
C.isSpot=f=>f?.id==='spotlight';
C.spotFor=a=>C.fxLayer('spotlight',a?.visible?{bind:a.id,anchor:'feet',x:0,y:0,
 width:clamp(Math.round((a.size||460)*1.86),320,1490)}:{});
C.spots=(s,actors)=>{
 const out=[];
 for(const f of s.fx||[]){
  if(!C.isSpot(f)||!f.visible||!f.opacity)continue;
  if(!f.bind){out.push(f);continue}
  const a=actors.find(a=>a.id===f.bind&&!a.stageLabel&&a.visible);
  if(a)out.push({...f,x:f.x+a.x,y:f.y+a.y+(s.background.keptFeet?.[f.bind]||0)});
 }
 return out;
};
C.fxBox=f=>({x:f.x,y:f.y,w:f.width,h:C.isSpot(f)?Math.max(38,f.width*f.depth*.01):f.width/C.fxById[f.id].ratio,
 angle:f.angle,kind:'fx',uid:f.uid});
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const rgb=(arr,t=0)=>arr.map(n=>Math.round(n+(255-n)*t));
const rgba=(color,a)=>'rgba('+color.join(',')+','+clamp(a)+')';
const cos=Math.cos,sin=Math.sin;
const tilt=f=>Math.tan(rad*f.incline);
C.spotDark=f=>f.dim*f.opacity*.0001;
// The moving viewport needs only uniforms. Never upload a full colour
// buffer, rerasterize the character atlas, or issue a GPU readback per lamp.
C.motionSpots=(draft,view,cast)=>{
 if(!draft.fx?.some(f=>C.isSpot(f)&&f.visible))return;
 const background={...C.backdropDefaults(),kind:'world',view};
 const players=[];
 for(const a of cast)if(!a.uid){
  const p=view.stage.find(t=>t.id===a.id);
  if(p){
   const q=C.stageProjection(background,p,a);
   if(!q.hidden)players.push({id:a.id,x:q.x,y:q.y,visible:true});
  }
 }
 return C.spots({fx:draft.fx,background},players).map(f=>{
  const r=f.width*.5,a=f.angle*rad,c=cos(a),s=sin(a),x=f.flip?-1:1,y=f.flipY?-1:1;
  return {origin:[f.x,f.y,r,Math.max(980,2.35*r)],axes:[c*x,s*x,-s*y,c*y],
   tint:[...C.rgb(f.color).map(v=>v/255),f.opacity*.01],shape:[tilt(f),.06+.0084*f.spread,.043+.0074*f.soft,f.depth*.01],
   strength:[f.beam*.01,f.pool*.01,f.flipY?0:f.spill*.01,C.spotDark(f)]};
 });
};
C.dimStage=(g,strength)=>{
 if(strength<=0)return;
 g.save();g.globalAlpha*=strength;g.fillStyle='#08090f';g.fillRect(0,0,1280,720);g.restore();
};
// This unobtrusive texture is independent of the output size. Each row
// integrates the optical path across a softly feathered volume. Camera and
// lamp movement only change its transform, never the samples.
const beams=new Map();
function shaft(f,tint){
 const key=[f.color,f.spread,f.soft].join();
 if(beams.has(key))return beams.get(key);
 const w=384,h=416,img=C.canvas(w,h),g=img.getContext('2d',{willReadFrequently:true});
 const pixels=g.createImageData(w,h),p=pixels.data;
 const softness=.043+.74*f.soft*.01,narrow=.06+.0084*f.spread;
 const veil=rgb(tint,.79);
 for(let y=0;y<h;y++){
  const v=(h-y-.5)/h;
  const width=Math.max(.015,1-v*narrow*1.84);
  const density=smooth((1-v)*8)*(.51+.44*v+.35*Math.exp(-v*14));
  for(let x=0,j=y*w*4;x<w;x++,j+=4){
   const u=((x+.5)/w-.5)*2.68/width,r=Math.abs(u);
   if(r>1+softness*.42)continue;
   const edge=smooth((1+softness*.42-r)/softness);
   const haze=(1-.46*r*r)*edge*(.97+.017*cos(u*17)+.013*sin(u*35+v*.6)+.007*sin(u*93));
   p[j]=veil[0];p[j+1]=veil[1];p[j+2]=veil[2];p[j+3]=Math.round(clamp(haze*density)*255);
  }
 }
 g.putImageData(pixels,0,0);
 if(beams.size>=8)beams.delete(beams.keys().next().value);
 beams.set(key,img);return img;
}
function halo(g,x,y,rx,ry,col,amount){
 if(amount<=0||!rx||!ry)return;
 g.save();g.translate(x,y);g.scale(rx,ry);
 const grad=g.createRadialGradient(0,0,0,0,0,1);
 for(const [r,a] of [[0,1],[.24,.7],[.56,.23],[.82,.046],[1,0]])grad.addColorStop(r,rgba(col,amount*a));
 g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
}
C.paintSpot=(g,f,dim=true)=>{
 if(!f.opacity||!f.visible)return;
 if(dim)C.dimStage(g,C.spotDark(f));
 const r=f.width*.5,d=r*f.depth*.01,tint=C.rgb(f.color),core=rgb(tint,.89);
 const beam=f.beam*.01,floor=f.pool*.01,soft=f.soft*.01;
 g.save();g.globalAlpha*=f.opacity*.01;g.globalCompositeOperation='screen';
 g.translate(f.x,f.y);g.rotate(f.angle*rad);g.scale(f.flip?-1:1,f.flipY?-1:1);
 if(beam){
  const h=Math.max(980,2.35*r),shift=tilt(f);
  g.save();g.transform(1,0,-shift,1,0,0);
  g.globalAlpha*=beam;
  g.drawImage(shaft(f,tint),-1.34*r,-h,r*2.68,h+.22*d);
  halo(g,0,-h*.39,r*1.18,h*.74,rgb(tint,.77),.32);
  // Fixed dust coordinates keep the still and export identical.
  let seed=0x24ca91;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<f.dust*2;i++){
   const v=rand()*.8,y=-h*v,x=(rand()*2-1)*r*Math.max(.04,1-v*(.12+.0168*f.spread));
   const s=(.35+rand()**3*1.54)*clamp(r/420,.45,2);
   g.fillStyle=rgba(core,.16+rand()*.69);g.beginPath();g.arc(x,y,s,0,Math.PI*2);g.fill();
  }
  g.restore();
 }
 if(floor){
  g.globalAlpha*=floor;
  halo(g,0,-d*.38,r*1.52,d*4.9,tint,.46);
  halo(g,0,0,r*1.3,d*2,tint,.69);
  halo(g,0,0,r*1.9,Math.max(1.6,d*.145),tint,.86);
  g.save();g.scale(r,d);
  const glow=g.createRadialGradient(0,0,0,0,0,1.2);
  glow.addColorStop(0,rgba(core,1));glow.addColorStop((.86-soft*.32)/1.2,rgba(core,1));
  glow.addColorStop((.94-soft*.15)/1.2,rgba(rgb(tint,.73),.96));
  glow.addColorStop(.995/1.2,rgba(tint,.43));glow.addColorStop((1.015+soft*.18)/1.2,rgba(tint,0));
  g.fillStyle=glow;g.fillRect(-1.2,-1.2,2.4,2.4);g.restore();
  halo(g,0,-d*.32,r*.96,2.43*d,core,.82);
 }
 g.restore();
};
C.spotPreview=(f,w,h)=>{
 const c=C.canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.scale(w/1280,h/720);
 C.paintSpot(g,{...f,x:640,y:585,width:907});return c;
};
// Use the dominant key, not one full exposure per lamp. Keep fill, normal
// mapping and materials in the original rig path for worker/serial parity.
C.spotLamp=(lamp,a,lights)=>{
 if(!lights?.length||a.stageBlock||a.motes)return lamp;
 let best=0,key,dir;
 for(const f of lights){
  if(!f.spill||!f.opacity||f.flipY||f.lane&&a.lane&&f.lane!==a.lane)continue;
  const angle=rad*f.angle,c=cos(angle),s=sin(angle),dx=a.x-f.x,dy=a.y-f.y,sz=a.size*.55;
  const u=dx*c+(dy-sz)*s,v=dx*s-(dy-sz)*c,shift=(f.flip?-1:1)*tilt(f);
  const r=Math.max(1,f.width*.5),height=Math.max(980,r*2.35);
  const width=r*Math.max(.16,1-v/height*(.11+.015*f.spread));
  const edge=1.13-Math.abs(u-shift*v)/width;
  const amount=smooth(edge/(.18+.006*f.soft))*smooth(1+(v-sz)/Math.max(64,r*.5))*
   smooth((height-v)/160)*f.opacity*f.spill*.0001;
  if(amount<=best)continue;
  const x=shift*c+s,y=c-shift*s,z=-.24,len=Math.hypot(x,y,z);
  best=amount;key=f;dir=[x/len,y/len,z/len];
 }
 if(!best)return lamp;
 const mix=(a,b)=>a+(b-a)*best;
 const vector=(a,b)=>a.map((v,i)=>mix(v,b[i]));
 const tint=C.rgb(key.color),n=vector(lamp.dir,dir),len=Math.max(.001,Math.hypot(...n));
 const main=n.map(t=>t/len);
 return {...lamp,dir:main,castDir:main,tint:vector(lamp.tint,rgb(tint,.43)),fill:vector(lamp.fill,rgb(tint,.67)),
  intensity:mix(lamp.intensity,.96),ambient:mix(lamp.ambient,.39),bounce:mix(lamp.bounce,.06),cool:mix(lamp.cool,.46),
  shadowLength:mix(lamp.shadowLength??100,45),specular:mix(lamp.specular,.62),spotPower:best,spotRim:tint.map(t=>t*best)};
};
})();
