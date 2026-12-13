/* World-space sky for stills. A single sampler runs both locally and inside
   the ray worker. Its only inputs are numeric data and decoded pack pixels. */
(()=>{
'use strict';
const C=window.CoverStudio;
const moons={full_moon:'满月',waning_gibbous:'亏凸月',third_quarter:'下弦月',waning_crescent:'残月',new_moon:'新月',waxing_crescent:'娥眉月',first_quarter:'上弦月',waxing_gibbous:'盈凸月'};
const weather={clear:'晴朗',overcast:'阴天',rain:'下雨',storm:'雷雨',snow:'下雪'};
const clouds={volume:'方块云',soft:'柔云',flat:'平面云',off:'关闭'};
const bodies={auto:'跟随时段',sun:'太阳',moon:'月亮',off:'隐藏'};
const bounds={height:[-128,512],thickness:[1,24],cell:[4,48],coverage:[0,100],opacity:[0,100],east:[-2048,2048],south:[-2048,2048],
 disc:[15,350],stars:[0,100],amount:[0,100]};
C.newSky=(d,prior={})=>{
 const normal=d.data.place?.dim==='minecraft:overworld'||!d.data.place;
 const sky={weather:'clear',cloud:normal?'volume':'off',height:d.data.place?192:84,thickness:4,cell:12,coverage:50,opacity:82,
  east:0,south:0,body:normal?'auto':'off',moon:'full_moon',disc:100,stars:70,amount:68};
 for(const [key,[lo,hi]] of Object.entries(bounds))if(Number.isFinite(prior?.[key]))sky[key]=C.clamp(prior[key],lo,hi);
 for(const [k,items] of Object.entries({weather,cloud:clouds,body:bodies,moon:moons}))if(Object.hasOwn(items,prior?.[k]))sky[k]=prior[k];
 if(prior?.lookClouds===false)sky.lookClouds=false;
 return sky;
};
C.validSky=s=>{
 if(s===undefined)return true;
 if(!s||typeof s!=='object'||Array.isArray(s)||s.lookClouds!=null&&typeof s.lookClouds!=='boolean')return false;
 return Object.entries(bounds).every(([k,[lo,hi]])=>Number.isFinite(s[k])&&s[k]>=lo&&s[k]<=hi)&&
  Object.entries({weather,cloud:clouds,body:bodies,moon:moons}).every(([k,v])=>typeof s[k]==='string'&&Object.hasOwn(v,s[k]));
};
C.environmentTiles=async()=>{
 const keys=['clouds','snow','rain','celestial/sun',...Object.keys(moons).map(k=>'celestial/moon/'+k)];
 const out={};
 await Promise.all(keys.map(async path=>{
  const tile=await C.loadTexture('environment/'+path);
  if(!tile)return;
  const {width:w,height:h,p}=tile;
  if(path==='clouds'){
   // Some packs use transparency, others encode coverage in grayscale.
   const alpha=new Uint8Array(w*h);let min=255,max=0;
   for(let i=0;i<alpha.length;i++){const x=p[4*i+3];min=Math.min(min,x);max=Math.max(max,x)}
   for(let i=0;i<alpha.length;i++)alpha[i]=max-min>100?p[i*4+3]:p[i*4];
   out.clouds={w,h,alpha};
  }else out[path.split('/').at(-1)]={w,h,p};
 }));
 return out;
};
C.skyPanel=(d,maker,commit)=>{
 const {esc,option,$,btn,line}=C.app,s=d.sky;
 const packClouds=d.draft.look?.kind==='iris'&&d.draft.look.amount;
 const sel=(key,text,values,choice=s[key])=>`<label class="stand-pair"><span>${esc(text)}</span><select data-sky="${key}" aria-label="${esc(text)}">${option(values,choice)}</select></label>`;
 const slide=(key,name)=>maker(name,'sky-'+key,...bounds[key],s[key]);
 const panel=(name,body)=>`<section class="sky-group"><b>${name}</b>${body}</section>`;
 const visible=s.body==='moon'||s.body==='auto'&&d.lights[d.weather].night;
 $('lens').innerHTML=panel('天气',sel('weather','天气',weather)+
    (['rain','snow','storm'].includes(s.weather)?slide('amount','强度 (%)'):''))+
  panel('云层',sel('cloud','云样式',packClouds?{pack:'跟随光影包',...clouds}:clouds,packClouds&&s.lookClouds!==false&&s.cloud!=='off'?'pack':s.cloud)+(s.cloud!=='off'?
   slide('height','云底高度 Y')+(s.cloud!=='flat'?slide('thickness','厚度 (格)'):'')+slide('coverage','云量 (%)')+
   slide('opacity','不透明度 (%)')+slide('cell','云格大小')+
   `<details class="cloud-move" ${d.cloudMove?'open':''}><summary>移动云层</summary>${slide('east','东西偏移')+slide('south','南北偏移')}</details>`:''))+
  panel('日月与星空',sel('body','天体',bodies)+(visible?sel('moon','月相',moons):'')+
   (s.body==='off'?'':slide('disc','大小 (%)')+
    maker('方位 (°)','azimuth',-180,180,d.tune.azimuth,.1)+maker('高度 (°)','altitude',5,88,d.tune.altitude,.1)+
    line(btn('sky-frame','移入画面','focus'),btn('finder-pane','调光影','sun','light')))+
   (d.lights[d.weather].night?slide('stars','星光 (%)'):''))+
  line(btn('sky-reset','重置天空','undo'));
 for(const el of $('lens').querySelectorAll('[data-sky]'))el.onchange=()=>{
  if(el.dataset.sky==='cloud'&&packClouds){
   if(el.value==='pack'){s.cloud='volume';delete s.lookClouds;commit();return}
   s.lookClouds=false;
  }
  s[el.dataset.sky]=el.value;commit();
 };
 const more=$('lens').querySelector('.cloud-move');if(more)more.ontoggle=()=>{if(more.isConnected)d.cloudMove=more.open};
};
C.frameSun=d=>{
 // Prefer visible sky. A fixed screen coordinate often lands on a tree.
 const {cam,pic}=d.frame||{};
 if(!cam||!pic?.depth)return;
 const w=pic.width,h=pic.height,margin=Math.min(154,Math.max(33,cam.f*.068*d.sky.disc/100));
 let best=Infinity,angle,pitch;
 const blocked=(x,y)=>pic.depth[Math.floor(y*h/720)*w+Math.floor(x*w/1280)]>0;
 for(let y=28;y<550;y+=14)for(let x=30;x<1260;x+=15){
  if(blocked(x,y))continue;
  const pos=C.unprojectPoint(cam,x,y,1),v=pos.map((n,i)=>n-cam.pos[i]);
  const p=Math.atan2(v[1],Math.hypot(v[0],v[2]))*180/Math.PI;
  if(p<5||p>88)continue;
  let score=((x-902)*.7)**2+(y-154)**2;
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const u=x+i*margin,t=y+j*margin;
   if(u<0||u>=1280||t<0||t>=720||blocked(u,t))score+=30000;
  }
  if(score<best){best=score;angle=Math.atan2(v[0],v[2])*180/Math.PI;pitch=p}
 }
 if(!Number.isFinite(best)){C.app.toast('这台机位看不到足够的天空，先抬高视角。');return}
 d.tune.azimuth=angle;d.tune.altitude=pitch;
};
C.cloudClimate=(d,light)=>{
 if(!d.sky)return light;
 const sky=d.sky,wet=sky.weather!=='clear';
 const normal=d.weather==='default'||d.weather==='day';
 if(normal&&d.style==='vanilla'){
  light.sky=[120,168,255];light.air=[192,216,255];light.light=[1,1,1];
 }
 if(wet){
  const amount=sky.weather==='storm'?.83:sky.weather==='snow'?.48:sky.weather==='rain'?.68:.44;
  const grey=d.lights[d.weather].night?[30,36,54]:sky.weather==='storm'?[65,77,93]:sky.weather==='snow'?[206,221,235]:[149,162,178];
  const mix=v=>v.map((x,i)=>x+(grey[i]-x)*amount);
  light.air=mix(light.air||[200,220,255]);light.sky=mix(light.sky||[110,165,255]);
  light.haze=Math.min(1.3,light.haze+amount*.58);light.shadow*=1-amount*.86;
  light.cloudCover=amount;light.exposure*=1-.24*amount;
 }
 light.atmosphere={...sky,origin:[...d.data.origin]};
 return light;
};
// Self-contained for worker serialization. A ray crosses at most the cloud
// slab, then steps horizontally only at cell boundaries until its first hit.
C.createSky=(V,cam,l,hash)=>{
 const s=l.atmosphere,env=V.environment||{},tile=env.clouds,origin=s.origin||[0,0,0];
 const ox=cam.pos[0]+origin[0]-s.east,oy=cam.pos[1]+origin[1],oz=cam.pos[2]+origin[2]-s.south;
 const base=s.height,top=base+(s.cloud==='flat'?.01:s.thickness),cell=s.cell;
 const sun=l.sun,night=!!l.night,rain=l.cloudCover||0;
 const opacity=s.opacity/100;
 const density=Math.min(1,s.coverage/100+rain*.4),radius=65*cell;
 const body=s.body==='auto'?(night?'moon':'sun'):s.body;
 const tex=body==='sun'?env.sun:env[s.moon];
 const r0=Math.hypot(sun[0],sun[2])||1;
 const ux=sun[2]/r0,uz=-sun[0]/r0,px=-sun[1]*sun[0]/r0,py=r0,pz=-sun[1]*sun[2]/r0;
 const wrap=(i,n)=>(i%n+n)%n;
 const clamp=x=>Math.min(1,Math.max(0,x));
 const cellFilled=(x,z)=>{
  if(!density)return false;
  let raw=tile?tile.alpha[wrap(z,tile.h)*tile.w+wrap(x,tile.w)]>96:hash(x>>1,z>>1,6)>.67;
  if(density===.5)return raw;
  const detail=hash(x>>1,z>>1,652);
  if(density<.5)return raw&&detail<density*2;
  return raw||detail<(density-.5)*2;
 };
 // An optional, world-locked cloud bank for settings that request soft
 // clouds. Coarse shapes and their finer edges use the same seed in stills
 // and moving frames, independent of camera resolution.
 const smooth=t=>t*t*(3-2*t);
 function noise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
  return (hash(i,j,seed)*(1-a)+hash(i+1,j,seed)*a)*(1-b)+
    (hash(i,j+1,seed)*(1-a)+hash(i+1,j+1,seed)*a)*b;
 }
 function field(x,y){
  return .57*noise(x,y,782)+.25*noise(x*2.21,y*2.21,787)+
    .12*noise(x*5.67,y*5.67,792)+.06*noise(x*12.38,y*12.38,813);
 }
 const result=[0,0,0];
 function sky(dx,dy,dz,r,g,b){
  const dist=Math.hypot(dx,dy,dz),elevation=dy/dist;
  if(night&&elevation>.01&&s.stars){
   const x=Math.floor(dx/dist*329),y=Math.floor(elevation*329),z=Math.floor(dz/dist*329);
   const light=hash(x,y,z,3);
   if(light>.997){
    const q=(light-.997)*620*s.stars*(1-rain);
    r+=q;g+=q;b+=q;
   }
  }
  if(body!=='off'){
   const near=(dx*sun[0]+dy*sun[1]+dz*sun[2])/dist;
   if(near>.4){
    const u=(dx*ux+dz*uz)/dist/near,v=(dx*px+dy*py+dz*pz)/dist/near;
    const scale=(body==='moon'?.42:.52)*s.disc*.01;
    const x=u/scale+.5,y=.5-v/scale;
    const glow=(body==='moon'?18:54)*Math.exp(-7*(u*u+v*v)/(scale*scale))*(1-rain);
    r+=glow;g+=glow*.92;b+=glow*.72;
    if(x>=0&&y>=0&&x<1&&y<1){
     if(tex){
      const k=((y*tex.h|0)*tex.w+(x*tex.w|0))*4,m=tex.p[k+3]/255*(1-rain);
      r+=tex.p[k]*m;g+=tex.p[k+1]*m;b+=tex.p[k+2]*m;
     }else if(Math.max(Math.abs(x-.5),Math.abs(y-.5))<.135){
      r+=210*(1-rain);g+=210*(1-rain);b+=206*(1-rain);
     }
    }
   }
  }
  if(s.cloud!=='off'&&opacity&&density&&Math.abs(dy)>.00001){
   const start=Math.max(0,(dy>0?base-oy:top-oy)/dy);
   const end=Math.min(radius/dist,(dy>0?top-oy:base-oy)/dy);
   if(end>start&&s.cloud==='soft'){
    const t=start+(end-start)*.36;
    const x=(ox+dx*t)/(cell*5),z=(oz+dz*t)/(cell*5);
    const n=field(x,z),q=clamp((n-.79+density*.65)*6.1);
    if(q>0){
     const m=opacity*smooth(q)*clamp((radius-dist*t)/(radius*.41));
     const scale=.09+s.thickness*.018;
     const slope=n-field(x+sun[0]*scale,z+sun[2]*scale);
     const cross=Math.max(0,(dx*sun[0]+dy*sun[1]+dz*sun[2])/dist);
     const light=(.82+clamp(.4+slope*3)*.24-.15*q+.31*cross**7)*(1-rain*.48);
     const rim=(1-q)*cross**12*62;
     const R=light*(152+l.air[0]*.49)+rim,G=light*(162+l.air[1]*.39)+rim*.7,B=light*(185+l.air[2]*.25)+rim*.47;
     r+=(R*(night?.28:1)-r)*m;g+=(G*(night?.35:1)-g)*m;b+=(B*(night?.5:1)-b)*m;
    }
   }else if(end>start){
    let t=start,x=Math.floor((ox+dx*t)/cell),z=Math.floor((oz+dz*t)/cell),face=dy>0?.86:1;
    const sx=dx>0?1:-1,sz=dz>0?1:-1;
    let tx=((x+(sx>0?1:0))*cell-ox)/dx,tz=((z+(sz>0?1:0))*cell-oz)/dz;
    const vx=Math.abs(cell/dx),vz=Math.abs(cell/dz);
    for(let n=0;n<80&&t<end;n++){
     if(cellFilled(x,z)){
      const m=opacity*clamp((radius-dist*t)/(radius*.38));
      const brightness=face*(1-rain*.44),shade=night?.33:1;
      r+=((210+l.air[0]*.19)*brightness*shade-r)*m;
      g+=((210+l.air[1]*.19)*brightness*(night?.4:1)-g)*m;
      b+=((211+l.air[2]*.18)*brightness*(night?.54:1)-b)*m;
      break;
     }
     if(tx<tz){t=tx;x+=sx;tx+=vx;face=.69}
     else{t=tz;z+=sz;tz+=vz;face=.77}
    }
   }
  }
  result[0]=r;result[1]=g;result[2]=b;return result;
 }
 const snow=s.weather==='snow',drops=snow?env.snow:env.rain;
 const active=drops&&s.amount&&['snow','rain','storm'].includes(s.weather);
 // Project vertical sheets into the same camera. The depth test prevents
 // distant precipitation showing through a wall, even under a roof.
 function weather(dx,dy,dz,t){
  const r=Math.hypot(dx,dz);if(r<.12)return 0;
  const angle=Math.atan2(dx,dz)/Math.PI*.5;
  let value=0;
  for(let n=0;n<3;n++){
   const depth=(2.4+n*4.35)/r;
   if(t&&depth>=t)continue;
   const ix=Math.floor(cam.pos[0]+dx*depth),iz=Math.floor(cam.pos[2]+dz*depth),y=cam.pos[1]+dy*depth;
   if(ix>=0&&iz>=0&&ix<V.width&&iz<V.depth&&V.canopy&&y<V.canopy[ix+iz*V.width])continue;
   const repeat=snow?5+n*7:8+n*11;
   const u=wrap(Math.floor((angle*repeat+n*.36)*drops.w),drops.w);
   const v=wrap(Math.floor((n*.217-(y+origin[1])/(snow?8:6))*drops.h),drops.h);
   const k=(v*drops.w+u)*4;
   value+=drops.p[k+3]/255*(.78-.21*n);
  }
  return clamp(value*s.amount*.013);
 }
 return {sky,weather:active?weather:null,snow};
};
})();
