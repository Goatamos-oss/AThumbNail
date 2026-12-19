/* Numeric tracks only. No model, script, texture, expression, link or
   event from an animation file is evaluated or followed. Times are seconds. */
(()=>{
'use strict';
const C=window.CoverStudio,K=C.clips={};
const own=(o,k)=>o&&Object.hasOwn(o,k);
const fail=()=>{throw Error('这个文件没有可用的玩家关键帧')};
const num=(v,max=36000)=>{
 if(typeof v==='string'&&v.length<=32&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim()))v=Number(v);
 if(!Number.isFinite(v)||Math.abs(v)>max)fail();
 return v;
};
const seconds=x=>{x=num(x,600);if(x<0)fail();return x};
const names={head:'head',torso:'body',body:'root',root:'root',hips:'root',waist:'body',
 rightarm:'ra',leftarm:'la',rightleg:'rl',leftleg:'ll',armright:'ra',armleft:'la',legright:'rl',legleft:'ll',
 rightitem:'right',leftitem:'left',righthanditem:'right',lefthanditem:'left'};
const joint=(name,mi=false)=>{
 const key=String(name).toLowerCase().replace(/[\s._-]/g,'');
 return mi&&key==='body'?'body':own(names,key)?names[key]:null;
};
K.cleanName=(s,fallback='')=>(typeof s==='string'?s.replace(/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,55):'')||fallback;
const curveName=x=>K.cleanName(x).toLowerCase().replace(/[_ -]/g,'');
function ease(mode,t){
 if(mode==='step'||mode==='constant'||mode==='instant')return 0;
 if(!mode||mode==='linear')return t;
 const type=mode.replace(/^ease(?:inout|in|out)/,'');
 const start=x=>{
  switch(type){
   case 'sine':return 1-Math.cos(Math.PI*x*.5);
   case 'quad':case 'quadratic':return x*x;
   case 'cubic':return x**3;
   case 'quart':case 'quartic':return x**4;
   case 'quint':case 'quintic':return x**5;
   case 'circ':case 'circular':return 1-Math.sqrt(Math.max(0,1-x*x));
   case 'expo':return x===0?0:2**(10*x-10);
   case 'back':return x*x*(2.70158*x-1.70158);
   default:return x;
  }
 };
 return mode.startsWith('easeinout')?(t<.5?start(2*t)/2:1-start(2-2*t)/2):
  mode.startsWith('easeout')?1-start(1-t):start(t);
}
function track(clip,key,i,time,value,interpolation='',pre=value){
 if(++clip.count>36000)fail();
 time=seconds(time);clip.length=Math.max(clip.length,time);
 ((clip.parts[key]??=[])[i]??=[]).push({time,v:num(value),pre:num(pre),ease:curveName(interpolation)});
}
function readTrack(keys,t){
 let a=0,b=keys.length;
 while(a<b){const m=(a+b)>>1;if(t<keys[m].time)b=m;else a=m+1}
 if(a===0)return keys[0].pre;
 const l=keys[a-1],r=keys[a];
 if(!r||l.time===t)return l.v;
 const k=ease(l.ease,(t-l.time)/(r.time-l.time));
 if(l.ease==='catmullrom'||l.ease==='catmull'){
  const x=keys[a-2]?.v??l.v,y=keys[a+1]?.pre??r.pre;
  return l.v+.5*k*(r.pre-x+k*(2*x-5*l.v+4*r.pre-y+k*(3*(l.v-r.pre)+y-x)));
 }
 return l.v+(r.pre-l.v)*k;
}
K.sample=(clip,t)=>{
 const out={};
 for(const [name,set] of Object.entries(clip.parts)){
  const values=out[name]=[];
  set.forEach((keys,i)=>{values[i]=readTrack(keys,t)});
 }
 return out;
};
function build(type,name,duration,fps,loop){
 return {type,name:K.cleanName(name,'Player'),length:seconds(duration??0),fps,loop:!!loop,parts:Object.create(null),count:0,partial:false};
}
function finish(clip,before=false){
 const times=new Set([0,clip.length]);
 if(!clip.count||!Object.keys(clip.parts).some(k=>!['right','left','root'].includes(k)))fail();
 for(const [part,set] of Object.entries(clip.parts))for(const [axis,keys] of set.entries()){
  if(!keys)continue;
  keys.sort((a,b)=>a.time-b.time);
  // Emotecraft writes absolute pivots. Its first frame is often an
  // end pose, reached from the neutral skeleton at beginTick.
  if(clip.type==='emc'&&keys[0].time>clip.begin){
   const v=({ra:[-5,2,0],la:[5,2,0],rl:[-1.9,12,.1],ll:[1.9,12,.1]})[part]?.[axis-3]||0;
   keys.unshift({time:clip.begin,v,pre:v,ease:'linear'});
  }
  for(let i=0;i<keys.length;i++){
   const p=keys[i];times.add(p.time);
   if(before)p.ease=keys[i+1]?.ease||'';
   if(p.ease&&!/^(?:linear|instant|constant|step|catmull(?:rom)?|ease(?:inout|in|out)(?:sine|quad(?:ratic)?|cubic|quart(?:ic)?|quint(?:ic)?|circ(?:ular)?|expo|back))$/.test(p.ease))clip.partial=true;
  }
 }
 clip.times=[...times].sort((a,b)=>a-b);
 return clip;
}
function mi(data,file){
 if(data.is_model!==true||!Array.isArray(data.keyframes))fail();
 const fps=num(data.tempo??24,1000);if(fps<1||data.keyframes.length>5000)fail();
 const clip=build('mi',file,(data.length??0)/fps,fps,false);
 for(const f of data.keyframes){
  const part=f.part_name?joint(f.part_name,true):'root',v=f.values;
  if(!part){clip.partial=true;continue}
  if(!v||typeof v!=='object'||Array.isArray(v))fail();
  const t=num(f.position,600000)/fps;
  // MI stores a whole pose per part. An omitted property means its
  // neutral value, even if it was present on the preceding keyframe.
  ['ROT_X','ROT_Y','ROT_Z','POS_X','POS_Y','POS_Z','BEND_ANGLE_X','BEND_ANGLE_Y','BEND_ANGLE_Z'].forEach((k,i)=>
    track(clip,part,i,t,v[k]??0,v.TRANSITION));
  if(Object.keys(v).some(key=>/^(?:IK_|SCALE_|PIVOT_)/.test(key)))clip.partial=true;
 }
 return finish(clip);
}
function coords(v){
 const p=v?.vector??v;
 if(!Array.isArray(p)||p.length!==3)fail();
 return p.map(x=>num(x));
}
function bb(name,data){
 const clip=build('bb',name,data.animation_length,20,data.loop===true);
 if(!data.bones||typeof data.bones!=='object')fail();
 for(const [label,bone] of Object.entries(data.bones)){
  const bend=/_bend$/i.test(label),k=joint(label.replace(/_bend$/i,''));
  if(!k||!bone){clip.partial=true;continue}
  for(const [channel,value] of Object.entries(bone)){
   if(!value||(channel!=='position'&&channel!=='rotation')){clip.partial=true;continue}
   const keys=Array.isArray(value)||own(value,'vector')||own(value,'post')?[[0,value]]:Object.entries(value);
   for(const [t,v] of keys){
    const point=coords(v?.post??v),pre=v?.pre?coords(v.pre):point;
    const ease=v?.easing??v?.lerp_mode;
    if(bend){track(clip,k,6,t,point[0],ease,pre[0]);if(point[1]||point[2])clip.partial=true}
    else for(let i=0;i<3;i++)track(clip,k,(channel==='rotation'?0:3)+i,t,point[i],ease,pre[i]);
   }
  }
 }
 // Gecko/PAL places an easing name on the destination key. Bedrock
 // lerp_mode without Gecko easing describes the outgoing segment.
 return finish(clip,!!data.bones&&Object.values(clip.parts).some(part=>part.some(keys=>keys.some(v=>v.ease.startsWith('ease')))));
}
function emc(data,file){
 const em=data.emote,rad=em.degrees===false||em.degrees==='false'?180/Math.PI:1;
 if(!Array.isArray(em.moves)||em.moves.length>16000||[em.nsfw,data.nsfw].some(v=>v===true||v==='true'))fail();
 const clip=build('emc',K.cleanName(data.name,file),num(em.endTick??0,12000)/20,20,em.isLoop===true||em.isLoop==='true');
 clip.begin=seconds(num(em.beginTick??0,12000)/20);
 clip.repeat=seconds(num(em.returnTick??0,12000)/20);
 clip.author=K.cleanName(data.author);
 for(const f of em.moves){
  const t=num(f.tick,12000)/20;
  for(const [bone,channels] of Object.entries(f)){
   if(!channels||typeof channels!=='object')continue;
   const k=(data.version??1)<3&&bone==='torso'?'root':joint(bone);
   if(!k){clip.partial=true;continue}
   ['pitch','yaw','roll','x','y','z','bend','axis'].forEach((name,i)=>{
    if(!own(channels,name))return;
    const v=num(channels[name]);
    track(clip,k,i,t,i<3||i>5?v*rad+360*num(f.turn??0,40):v,f.easing);
   });
   if(channels.axis||Object.keys(channels).some(n=>/^scale/i.test(n)))clip.partial=true;
  }
 }
 return finish(clip,em.easeBeforeKeyframe===true||em.isEasingBefore===true);
}
// Blockbench native projects use group UUIDs. Convert the numeric
// channels of player bones only. Included skin images are not decoded.
function native(data,parse){
 const names=new Map();
 const todo=[...(data.groups||[]),...(data.outliner||[])];
 if(todo.length>12000)fail();
 for(let i=0;i<todo.length;i++){
  const n=todo[i];if(!n||typeof n!=='object')continue;
  if(typeof n.uuid==='string'&&typeof n.name==='string')names.set(n.uuid,n.name);
  if(Array.isArray(n.children)){
   if(todo.length+n.children.length>12000)fail();
   for(const child of n.children)todo.push(child);
  }
 }
 return parse(data.animations,a=>{
  const clip=build('bb',a.name,a.length,num(a.snapping||20,1000),a.loop==='loop');if(clip.fps<1)fail();
  for(const [id,bone] of Object.entries(a.animators||{})){
   const name=names.get(id)||bone.name||'',bend=/_bend$/i.test(name);
   const k=joint(name.replace(/_bend$/i,''));
   if(!k||!Array.isArray(bone.keyframes)){clip.partial=true;continue}
   if(bone.rotation_global||bone.quaternion_interpolation)clip.partial=true;
   for(const f of bone.keyframes){
    if(!['rotation','position'].includes(f.channel)){clip.partial=true;continue}
    if(!Array.isArray(f.data_points)||!f.data_points.length)fail();
    const rot=f.channel==='rotation',p=f.data_points.at(-1),before=f.data_points[0];
    for(const [i,axis] of ['x','y','z'].entries()){
     if(bend&&i!==0)continue;
     const sign=i===0||rot&&i===1?-1:1;
     track(clip,k,bend?6:i+(rot?0:3),f.time,sign*num(p[axis]??0),f.interpolation,sign*num(before[axis]??0));
    }
   }
  }
  return finish(clip);
 });
}
K.decode=(data,name='Player',unsupported)=>{
 const file=K.cleanName(name.split(/[\\/]/).pop().replace(/\.(?:miframes|bbmodel|json)$/i,''));
 if(!data||typeof data!=='object')fail();
 if(data.keyframes)return [mi(data,file)];
 if(data.emote)return [emc(data,file)];
 const raw=data.animations;
 if(!raw||typeof raw!=='object'||Object.keys(raw).length>96)fail();
 // A single file can also contain mobs, controllers or MoLang. A bad
 // track must not discard independent numeric clips beside it.
 const parse=(items,read)=>{
  const all=[];
  for(const item of items)try{all.push(read(item))}catch{
   if(unsupported)unsupported();
  }
  if(!all.length&&!unsupported)fail();
  return all;
 };
 if(Array.isArray(raw))return native(data,parse);
 return parse(Object.entries(raw),([k,v])=>bb(k,v));
};
K.importFiles=async (files,signal)=>{
 const out=[],limit=2*1024*1024;
 let bytes=0,count=0,points=0,skipped=0;
 async function read(name,size,arr){
  signal?.throwIfAborted();
  if(++count>180||out.length>=120||size>limit||(bytes+=size)>12*limit){skipped++;return}
  try{
   const content=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await arr()));
   const prev=skipped;
   const clips=K.decode(content,name,()=>skipped++);
   if(!clips.length&&prev===skipped)fail();
   for(const clip of clips){
    if(out.length>=120||points+clip.count>240000){skipped++;continue}
    out.push(clip);points+=clip.count;
   }
  }catch{skipped++}
 }
 if(!files?.length||files.length>180)throw Error('一次最多选择 180 个文件');
 for(const file of files){
  signal?.throwIfAborted();
  if(/\.(?:zip|jar)$/i.test(file.name)){
   if(file.size>96*1024*1024){skipped++;continue}
   try{
    const entries=await C.zipEntries(file,n=>n.length<280&&!/(?:^|\/)(?:\.{1,2}|__MACOSX|NSFW)(?:\/|$)/i.test(n)&&
     (/\.(miframes|bbmodel)$/i.test(n)||/(?:^|\/)(?:player_animations?|emotes|animations)\/.+\.json$/i.test(n)||/^(?:[^/]+\/)?[^/]+\.json$/i.test(n)),signal);
    if(!entries.length)skipped++;
    for(const entry of entries){
     if(count>=180||out.length>=120){skipped++;break}
     await read(entry.name,entry.size,entry.read);
    }
   }catch(e){if(signal?.aborted)throw e;skipped++}
  }else await read(file.name,file.size,()=>file.arrayBuffer());
 }
 signal?.throwIfAborted();
 return {clips:out,skipped};
};
})();
