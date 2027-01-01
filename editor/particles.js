/* Static frame sampling for the canvas, 3D billboards and exports. All
   texture pixels come from the user's selected Java client/resource pack.
   Layout units are blocks. No timers, random state or bitmaps enter a file. */
(()=>{
'use strict';
const C=window.CoverStudio,{clamp}=C,TAU=Math.PI*2;
const tiles=new Map(),sheets=new Map();
let version,phantom,area=0;
function reset(){
 if(version===C.pack?.key)return;
 version=C.pack?.key;tiles.clear();sheets.clear();area=0;phantom=null;
}
const randomTiles=/(_leaves$|^enchant$|^sneeze$|^splash$|^rain$|^fishing$|^snowflake$)/;
const defaultTiles={geyser:'geyser_base',noxious_gas_cloud:'noxious_gas'};
// Bound deserialization as well as the sliders. A document cannot request
// unrestricted geometry, read an arbitrary atlas path or install an emitter.
C.particleLimits={particleCount:[1,128],particleNote:[0,24],particleSeed:[0,9999],particleSize:[.03,8],particleSpread:[0,16],
 particleLength:[.1,64],particleLift:[-16,16],particleFrame:[1,240],particleDuration:[1,240],particleRate:[1,60],
 particleTile:[0,128],particleSpin:[-720,720],particleStagger:[0,100],particleGlow:[0,100],particlePath:[-24,24],
 particleGravity:[-16,16],particleFade:[0,100],modelYaw:[-360,360],modelPitch:[-180,180],modelRoll:[-360,360]};
const integers=new Set(['particleNote','particleCount','particleSeed','particleFrame','particleDuration','particleRate','particleTile']);
C.particleValid=d=>C.isParticle(d)&&(d.mineHit==null||C.blockDamage.valid(d))&&(Object.hasOwn(C.particleShapes,d.particleShape)||d.particleShape==='burn'&&d.id==='particle-flame')&&
 Object.entries(C.particleLimits).every(([k,[lo,hi]])=>Number.isFinite(d[k])&&d[k]>=lo&&d[k]<=hi&&(!integers.has(k)||Number.isInteger(d[k])))&&
 Object.hasOwn(C.particleTones,d.particleTone)&&d.particleFrame<=d.particleDuration&&['auto','fixed'].includes(d.particleFit)&&[d.particleColor,d.particleEnd].every(x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))&&
 [d.particleFrom,d.particleTo].every(x=>typeof x==='string'&&/^[\w.-]{0,100}$/.test(x))&&
 [d.particleAnchor,d.particleGoal].every(k=>Object.hasOwn(C.fxPoints,k))&&!d.particleVector&&
 (d.particleBlock===''||C.particleAssets.includes(d.particleBlock)||
  d.id==='particle-dust_pillar'&&typeof d.particleBlock==='string'&&/^block\/[a-z0-9_]{1,84}$/.test(d.particleBlock))&&
 [d.particleX,d.particleY].every(x=>x==null||Number.isFinite(x)&&Math.abs(x)<=4096);
C.particleLine=d=>['ray','stream'].includes(d.particleShape);
C.particleEdit=(d,k,v)=>{
 if(k==='particleChips'||k==='particleCrack'){
  if(d.mineHit?.step)d.mineHit={...d.mineHit,...k==='particleChips'?{noChips:v==='no'}:{step:clamp(Math.round(+v)||1,1,10)}};
  return;
 }
 if(k==='particleBlock'&&d.mineHit&&v.startsWith('block/'))d.mineHit={...d.mineHit,texture:v};
 if(k==='particleFrom'&&v!==d.particleFrom){d.particleX=d.x;d.particleY=d.y}
 if(k==='particleDuration')d.particleFrame=Math.min(d.particleFrame,v);
 if(k==='particleShape'&&v==='burn'&&d.particleShape!=='burn'&&d.id==='particle-flame'){
  Object.assign(d,{particleSize:.92,particleCount:4,particleSpread:.9,particleGlow:0,particleSpin:0,particleLift:0,particleGravity:0});
 }
 d[k]=v;
 if(k==='particleShape'&&d.particleShape!=='single'&&d.particleCount===1)d.particleCount=v==='ray'?7:18;
 if(k==='particleShape'&&!C.particleLine(d))d.particleTo='';
 if(k==='particleFrom'&&d.particleTo===v)d.particleTo='';
};
function chunk(src,seed){
 // Choose a four-texel patch containing actual colour, including irregular
 // silhouettes such as a cobweb or snowball. Use nearest sampling at all DPIs.
 const {width:w,height:h,p}=src,u=Math.max(1,w>>2),v=Math.max(1,h>>2);
 const random=C.random(73933*seed+3);let x=0,y=0;
 for(let i=0;i<32;i++){
  const a=Math.floor(random()*w),b=Math.floor(random()*h);
  if(p[(a+b*w)*4+3]>40){x=clamp(a-(u>>1),0,w-u);y=clamp(b-(v>>1),0,h-v);break}
 }
 return [x,y,u,v];
}
function sample(id,d,m){
 const list=C.particleFrames(id),source=C.debrisSources[id];
 const step=d.particleTile?Math.min(list.length,d.particleTile)-1:
  Math.min(list.length-1,Math.floor((randomTiles.test(id)&&d.particleShape!=='single'?m.noise:m.age)*list.length));
 let key=source?d.particleBlock||source:'particle/'+list[step];
 if(m.fire)key=m.fire;
 if(id==='block'&&d.mineHit&&typeof d.mineHit.texture==='string'&&/^block\/[a-z0-9_]{1,84}$/.test(d.mineHit.texture)&&C.tex(d.mineHit.texture))key=d.mineHit.texture;
 if(!d.particleTile&&defaultTiles[id]&&m.y<.22)key='particle/'+C.particleFrames(defaultTiles[id])[0];
 if(id==='elder_guardian')key='ghost';
 const fragment=source&&id!=='block_marker'?Math.floor(m.noise*31)+1:0;
 const tint=C.particleShade(id,d,m);
 const alpha=Math.round(m.alpha*C.particleShadeAlpha(id,d,m)*24)/24;
 const cacheKey=[key,!!m.mirror,fragment,tint,d.particleGlow,alpha].join('|');
 if(tiles.has(cacheKey))return tiles.get(cacheKey);
 let raw;
 if(id==='elder_guardian'){
  phantom??=C.readPixels(C.mobImage(C.labelLayer('mob-elder-guardian',{mobYaw:5,mobPitch:0}),176));
  raw=phantom;
 }else{
  raw=C.tex(key)||C.tex(source||'particle/'+C.particleFrames(id,null)[step])||C.tex('particle/glint');
 }
 if(!raw)return null;
 const [x,y,u,v]=fragment?chunk(raw,fragment):[0,0,raw.width,raw.height];
 // Bake a modest glow into transparent padding around the actual cutout,
 // preserving the sharp nearest-neighbour core. One atlas for both views.
 if(d.mineHit&&!d.particleGlow&&u<=96&&v<=96&&C.app.space?.performing){
  const tile=C.perform.debrisTile(raw,x,y,u,v,tint,alpha);
  if(tiles.size>=448)tiles.delete(tiles.keys().next().value);
  tiles.set(cacheKey,tile);
  return tile;
 }
 const glow=d.particleGlow,pad=glow?12:0,max=96-2*pad;
 const scale=glow?Math.min(max/Math.max(u,v),Math.max(1,Math.floor(64/Math.max(u,v)))):Math.min(1,max/Math.max(u,v));
 const w=Math.max(1,Math.round(u*scale)),h=Math.max(1,Math.round(v*scale)),core=C.canvas(w,h),g=core.getContext('2d');
 if(m.mirror){g.translate(w,0);g.scale(-1,1)}
 g.imageSmoothingEnabled=false;g.drawImage(raw.image,x,y,u,v,0,0,w,h);
 if(tint!=='#ffffff'||alpha<1){
  const image=g.getImageData(0,0,w,h),p=image.data,rgb=C.rgb(tint);
  for(let j=0;j<p.length;j+=4)if(p[j+3]){
   for(let c=0;c<3;c++)p[j+c]*=rgb[c]/255;
   p[j+3]*=alpha;
  }
  g.putImageData(image,0,0);
 }
 const out=C.canvas(w+2*pad,h+2*pad),bg=out.getContext('2d');
 if(glow){
  bg.globalAlpha=glow/100;C.drawFiltered(bg,'blur(4px) brightness(1.6)',core,pad,pad);
  bg.globalAlpha=1;
 }
 bg.drawImage(core,pad,pad);
 const tile={...C.readPixels(out),sx:out.width/w,sy:out.height/w};
 if(tiles.size>=448)tiles.delete(tiles.keys().next().value);
 tiles.set(cacheKey,tile);
 return tile;
}
C.particleTilePreview=(d,k)=>{
 reset();
 const m={age:(k-1)/Math.max(1,C.particleFrames(C.particleKey(d)).length-1),noise:.58,alpha:1,y:1};
 const tile=sample(C.particleKey(d),{...d,particleGlow:0,particleTile:k},m);
 if(!tile)return '';
 return tile.url??=tile.image.toDataURL();
};
// The fixed seed is independent of the chosen frame, layer order and scale.
// Reuse the local trajectories and sampled tiles of frozen bursts when
// only the camera changes. The contents of the pack are part of the key.
let cachePack,cacheKey;
const bursts=new Map();
C.moteLayout=d=>{
 if(!['burst','shockwave','vortex'].includes(d.particleShape)||d.mineHit)return layout(d);
 if(cachePack!==C.pack||cacheKey!==C.pack?.key){
  bursts.clear();cachePack=C.pack;cacheKey=C.pack?.key;
 }
 const key=JSON.stringify([d.id,d.particleShape,...Object.keys(C.particleLimits).map(k=>d[k]),d.particleTone,d.particleColor,d.particleEnd,d.particleBlock,d.flip,d.particleShape==='vortex'&&!!C.tex('entity/trident_riptide')]);
 let cached=bursts.get(key);
 if(!cached){
  cached=layout(d);
  if(bursts.size>=128)bursts.delete(bursts.keys().next().value);
  bursts.set(key,cached);
 }
 // A 2D preview can sort its copy without touching the shared layout.
 return cached.slice();
};
// Unwrap the four side faces of a spin-attack sleeve into camera-independent
// texel centres. Use an imported pack's atlas, including HD versions. The
// built-in fallback uses short broken streaks on the same square cross section.
function spinSleeves(d,age){
 const tex=C.tex('entity/trident_riptide'),pattern=[],random=C.random(d.particleSeed);
 if(tex?.p&&tex.width>=16&&tex.height>=16){
  for(let row=0;row<32;row++)for(let u=0;u<64;u++){
   const xx=Math.floor((u+.5)*tex.width/64),yy=Math.floor((row+16.5)*tex.height/64);
   const i=4*(yy*tex.width+xx);
   if(tex.p[i+3]>32)pattern.push([u,row,tex.p[i],tex.p[i+1],tex.p[i+2],tex.p[i+3]]);
  }
 }
 if(!pattern.length){
  for(let i=0;i<10;i++){
   const start=Math.floor(i*64/13),y=2+Math.floor(random()*21),n=6+Math.floor(random()*5);
   for(let j=0;j<n;j++){
    const h=y+Math.floor(j*.78),x=(start+j)%64;
    pattern.push([x,h,211,235,234,255]);
     if(j&&j<n-1&&y+Math.floor((j+1)*.78)>h)pattern.push([x,h+1,211,235,234,245]);
   }
  }
 }
 const list=[],pixels=new Map(),cap=Math.min(pattern.length,Math.max(1,d.particleCount*2));
 const angle=Math.atan2(d.particleLift,d.particleLength),sin=Math.sin(angle),cos=Math.cos(angle);
 const bias=d.particleTone==='custom'?C.rgb(d.particleColor):[255,255,255];
 const tick=d.particleSpin*Math.PI/180;
 for(let k=0;k<3;k++){
  const theta=(age-.5)*tick*(k+1)+k*1.26,ct=Math.cos(theta),st=Math.sin(theta);
  const radius=d.particleSpread*(.89+.15*k),alpha=(1-d.particleFade*.01)*[.98,.8,.64][k];
   const sheets=new Map();
   // Four continuous faces per sleeve. The same sample points are also
   // used by the flat particle thumbnails and the layer inspector.
   const point=(side,t,v)=>{
    const q=[t,1,-t,-1][side],h=[1,-t,-1,t][side];
    const x=radius*(ct*q-st*h),up=radius*(st*q+ct*h);
    return [x,up*cos+v*d.particleLift,v*d.particleLength-up*sin];
   };
  for(let i=0;i<cap;i++){
   const [u,v,r,g,b,a]=pattern[Math.floor(i*pattern.length/cap)];
    const side=u>>4;
    const [x,y,z]=point(side,(u%16+.5)/8-1,.5-(v+.5)/32);
   const px=[r,g,b].map((n,j)=>Math.round(n*bias[j]/255/8)*8);
   const key=[...px,Math.round(a*alpha/32)].join(',');
   let tile=pixels.get(key);
   if(!tile){
    const out=C.canvas(1,1),g=out.getContext('2d');
    g.fillStyle='rgba('+px.join(',')+','+a*alpha/255+')';g.fillRect(0,0,1,1);
    tile=C.readPixels(out);pixels.set(key,tile);
   }
    if(!sheets.has(side)){
     const sheet=C.canvas(16,32);
     sheets.set(side,{g:sheet.getContext('2d'),wall:{corners:[point(side,-1,.5),point(side,1,.5),
      point(side,-1,-.5),point(side,1,-.5)]}});
    }
    const {g:plane,wall}=sheets.get(side);
    const width=Math.min(5,d.particleSize*16);
    plane.drawImage(tile.image,u%16,v,Math.max(1,Math.round(width)),Math.max(1,Math.round(width)));
    list.push({x,y,z,turn:0,w:d.particleSize,h:d.particleSize,tile,wall});
  }
   for(const {g,wall} of sheets.values())wall.tile=C.readPixels(g.canvas);
  }
 return list;
}
// Motion is a pure function of the tick, so scrubbing back is lossless.
function layout(d){
 reset();
 const id=C.particleKey(d),mode=d.particleShape,one=mode==='single',line=C.particleLine(d);
 const age=(d.particleFrame-1)/Math.max(1,d.particleDuration-1),spread=d.particleSpread;
 const stagger=d.particleStagger*.01,vector=d.particleVector||[d.particleLength,0,0];
 if(mode==='vortex'&&id==='splash')return spinSleeves(d,age);
 const span=d.particleVector&&mode==='ray'&&d.particleFit==='auto'?Math.hypot(...vector):0;
 const limit=span?Math.max(3,Math.round(span/Math.max(.08,d.particleSize*.65))+1):128;
 const random=C.random(d.particleSeed),count=one?1:Math.min(d.particleCount,limit),list=[];
 for(let i=0;i<count;i++){
  const row=count===1?.5:i/(count-1),noise=random(),r=random(),q=random(),s=random(),f=random();
  const theta=TAU*(i/count+(q-.5)*.68/count),c=Math.cos(theta),sn=Math.sin(theta);
  let a=age,x=0,y=0,z=0,turn=0,alpha=1,size=d.particleSize*(one||mode==='ray'?1:.72+.53*r);
  // One stack of fire tiles faces the camera like the entity fire overlay.
  // Start at the sole, alternate the two atlas cuts, taper towards the head.
  if(mode==='burn'){
   const phase=age*(.8+stagger*.6)+row*.43+q*.12;
   const side=(i+Math.floor(phase*4))%2,fire='block/fire_'+side;
   size=d.particleSize*Math.pow(.9,Math.min(6,i))*(1+.048*Math.sin(TAU*phase));
   y=size*.5+row*spread;
   x=(f-.5)*d.particleSize*.08;
   const m={x,y:y+age*d.particleLift-age*age*d.particleGravity,z:0,age,noise,alpha:1-d.particleFade*.01*age*age,
    fire:C.tex(fire)?fire:null,mirror:!!((i>>1)%2),front:d.particleSize*(.39-.08*row)};
   const tile=sample(id,d,m);
   if(tile)list.push({...m,tile,turn:d.particleSpin*Math.PI/180*age,w:size*tile.sx,h:size*tile.sy});
   continue;
  }
  if(line){
   // Distinct timing and sheet indices across the wavefront. In single
   // mode the timeline maps one-to-one onto the underlying sheet.
   const signal=id==='vibration'||id==='vault_connection';
   const phase=signal?clamp(age-(1-row)*stagger*.44):mode==='ray'?row:clamp(row+age*(1-row)*.43);
   a=clamp(age+(1-row)*stagger*.58);
   if(mode==='stream'&&id==='effect')a=clamp(a+.43*f);
   const wobble=spread*Math.sin(Math.PI*row);
   x=phase*vector[0];y=phase*vector[1]+(s-.5)*wobble;z=phase*vector[2]+(q-.5)*wobble;
   y+=d.particlePath*4*phase*(1-phase);
   if(span)size=Math.min(size,span/Math.max(1,count-1)*1.11);
   if(signal){turn=age*TAU*.55;size*=.85+.15*Math.sin(age*TAU)}
   else size*=mode==='ray'?.55+.65*row:.32+.86*row;
  }else if(mode==='burst'){
   a=clamp(age*(1+stagger*.26)-stagger*s*.26);
   const dist=spread*(.05+.95*a*(1.7-.7*a))*(.47+.53*f);
   x=dist*c;y=dist*sn;z=(q-.5)*dist*1.7;
   if(id==='firework'||id==='totem_of_undying')y+=spread*(a-a*a)*.88;
  }else if(mode==='shockwave'){
   a=clamp(age+(q-.5)*stagger*.57);
   const radius=spread*(.28+.72*f)*(.4+a*.6);
   x=radius*c;z=radius*sn;y=.025+r*.18;
   turn=s*TAU;size*=.6+.6*f;
  }else if(mode==='vortex'){
   // A spatial corkscrew along the actor's forward axis. Give the two
   // strands opposite phases and keep their tips close to the shaft.
   const u=(i>>1)/Math.max(1,Math.ceil(count/2)-1);
   const t=u*d.particleSpin*Math.PI/180+Math.PI*(i%2)+age*TAU;
   const radius=spread*(1-.61*u)*(.94+.12*r);
   const slope=Math.atan2(d.particleLift,d.particleLength);
   const lateral=Math.cos(t)*radius,normal=Math.sin(t)*radius;
   a=clamp(age+(q-.5)*stagger);
   x=lateral;y=normal*Math.cos(slope)+d.particleLift*(u-.5);
   z=d.particleLength*(u-.5)-normal*Math.sin(slope);
   size*=.65+.52*Math.sin(Math.PI*u);turn=t;
  }else if(mode==='ring'){
   const r=spread*(.4+.6*age),t=TAU*i/count;x=r*Math.cos(t);y=r*Math.sin(t);
   a=clamp(age+(q-.5)*stagger*.15);
  }else if(mode==='column'||mode==='drift'||mode==='helix'||mode==='jet'){
   a=stagger?(age+row*stagger)%1:age;
   const r=spread*(mode==='helix'?.36:mode==='drift'?.64:mode==='jet'?.4*a:.12+.1*a)*(.6+.4*f);
   const t=theta+(mode==='helix'?a*TAU*1.45:a*1.2);
   x=r*Math.cos(t);z=r*Math.sin(t);
   y=spread*(mode==='drift'?.5-a:mode==='jet'?4*a*(1-a):a);
   if(mode==='drift'&&id!=='rain')turn=(a+s)*Math.PI;
   if(id==='shriek'){x=z=0;size*=.38+.66*a;alpha=.94-a*.51}
   if(id==='portal'){x*=1.3-a;z*=1.3-a}
   if(id==='reverse_portal'){x*=.48+a;z*=.48+a;y=spread*(1-a)}
   if(id==='current_down')y=spread*(1-a);
   if(id==='flame'||id.endsWith('_flame'))size*=1-.43*a;
   if(/smoke|geyser/.test(id))size*=.5+.7*a;
  }else if(mode==='cloud'){
   a=stagger?(age+row*stagger)%1:age;
   x=spread*(r-.5);z=spread*(s-.5);y=spread*((f-.5)*.8+.23*(age-.5));
   if(id==='firefly')alpha=.24+.76*Math.sin(Math.PI*a);
   if(id==='dolphin')y*=.24;
   if(/explosion|gust/.test(id)){
    if(id==='gust'){
     a=clamp(age+stagger*(s-.5)*.61);
     const reach=spread*(.16+.51*a)*(.45+.55*f);
     x=c*reach;z=sn*reach;y=spread*(.045+.32*q)-.15;
    }else{
     const ring=spread*(.1+.49*a)*(.5+.5*f);
     x=c*ring;y=sn*ring;z=(s-.5)*ring;
    }
   }
  }else if(/^falling/.test(id))y=-age*age*d.particleSize;
  else if(id.startsWith('dripping')){size*=.69+.3*age;y=-age*d.particleSize*.22}
  else if(id.startsWith('landing'))alpha=1-age*.85;
  else if(id==='sculk_charge'||id==='sculk_charge_pop')turn=age*TAU;
  else if(id==='flash'){alpha=.26+.71*Math.sin(age*Math.PI);size*=.55+.61*age}
  else if(id==='elder_guardian'){alpha=.13+.51*Math.sin(age*Math.PI);size*=.86+.18*age}
  else if(/^(heart|note|angry_villager|happy_villager|damage_indicator|goldheart)$/.test(id))y=(age-.5)*d.particleSize*.65;
  if(mode!=='vortex')y+=(line?row:a)*d.particleLift;
  y-=a*a*d.particleGravity;
  if(mode!=='vortex'&&d.particleSpin){
   const t=d.particleSpin*Math.PI/180*age,co=Math.cos(t),si=Math.sin(t);
   if(!line)[x,y]=[x*co-y*si,x*si+y*co];
   turn+=t;
  }
  if(d.particleFade)alpha*=1-d.particleFade*.01*a*a;
  if(alpha<=.02)continue;
  const m={x,y,z,age:a,alpha,noise},tile=sample(id,d,m);
  if(tile)list.push({...m,turn,w:size*tile.sx,h:size*tile.sy*(id==='shriek'?.44:1),tile});
 }
 return list;
}
// Use a fixed film aperture, not a tight bounding box per tick. Otherwise
// a growing explosion appears to stay the same size, and a beam will swim.
function aperture(d){
 const r=d.particleSpread,size=d.particleSize,pad=size*(d.particleGlow?1.04:.77);
 let x=0,y=0,w=.01,h=.01;
 switch(d.particleShape){
 case 'ray':case 'stream':
  x=d.particleLength/2;w=d.particleLength;h=r+Math.abs(d.particlePath)*2;break;
 case 'shockwave':case 'ring':case 'burst':w=h=2*r;break;
  case 'vortex':w=h=d.particleLength+Math.abs(d.particleLift)+2*r;break;
 case 'burn':w=size*.2;h=r+.48*size;y=(size+r)*.47;break;
 case 'column':case 'jet':case 'helix':
  w=r*(d.particleShape==='column'?.5:.85);h=r;y=r/2;break;
 case 'cloud':case 'drift':w=h=r*1.34;break;
 case 'single':h=size*.52;if(d.id.startsWith('particle-falling')){h=size;y=-size*.5}break;
 }
 if(!C.particleLine(d)&&d.particleSpin){w=h=Math.max(w,h+2*Math.abs(y));y=0}
 h+=Math.abs(d.particleLift)+Math.abs(d.particleGravity);
 y+=(d.particleLift-d.particleGravity)*.5;
 return {x,y,w:w+pad*2,h:h+pad*2};
}
C.particleImage=(d,width)=>{
 reset();
 const box=aperture(d),scale=Math.min(clamp(Math.ceil(width),36,3200)/box.w,3200/box.h,Math.sqrt(5000000/(box.w*box.h)));
 const key=JSON.stringify([Math.round(scale*box.w),Math.round(scale*box.h),d.id,...Object.keys(C.particleLimits).map(k=>d[k]),d.particleTone,d.particleColor,d.particleEnd,d.particleShape,d.particleFit,d.particleBlock,d.mineHit?.texture]);
 if(sheets.has(key))return sheets.get(key);
 const out=C.canvas(box.w*scale,box.h*scale),g=out.getContext('2d');g.imageSmoothingEnabled=false;
 for(const m of C.moteLayout(d).sort((a,b)=>a.z-b.z)){
  g.save();g.translate(out.width/2+scale*(m.x-box.x),out.height/2-scale*(m.y-box.y));
  if(m.turn)g.rotate(-m.turn);
  g.drawImage(m.tile.image,-m.w*scale/2,-m.h*scale/2,m.w*scale,m.h*scale);g.restore();
 }
 const size=out.width*out.height;
 while(sheets.size&&(area+size>6700000||sheets.size>=150)){
  const first=sheets.keys().next().value,item=sheets.get(first);
  area-=item.width*item.height;sheets.delete(first);
 }
 if(size<3000000){sheets.set(key,out);area+=size}
 return out;
};
C.releaseParticle=(d,marks)=>{
 const {x,y,width,angle}=C.particleAnchored(d,marks);
 Object.assign(d,{particleFrom:'',particleTo:'',x:clamp(x,-4096,4096),y:clamp(y,-4096,4096),width:clamp(width,1,3600),angle});
};
C.particleAnchored=(d,actors)=>{
 if(!actors)return d;
 const point=(id,kind)=>{
  const p=actors.get(id);return p?.[kind]||p?.center||p?.head||p?.feet;
 };
 const a=point(d.particleFrom,d.particleAnchor),b=point(d.particleTo,d.particleGoal);
 if(!a&&!b)return d;
 const [x,y]=a?[a[0]+d.x-(d.particleX??d.x),a[1]+d.y-(d.particleY??d.y)]:[d.x,d.y],line=C.particleLine(d);
 const box=aperture(d);
 const angle=line&&b?Math.atan2(b[1]-y,b[0]-x):d.angle*Math.PI/180;
 const width=line&&b?clamp(Math.hypot(b[1]-y,b[0]-x)*box.w/d.particleLength,1,5200):d.width;
 const scale=width/box.w,co=Math.cos(angle),si=Math.sin(angle);
 return {...d,angle:angle*180/Math.PI,width,x:x+scale*(co*box.x+si*box.y),y:y+scale*(si*box.x-co*box.y)};
};
})();
