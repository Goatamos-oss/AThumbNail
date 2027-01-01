// Multiple exposure for a single still. Store joint measurements and
// displacement in the lead actor's frame. Never embed a bitmap, gear,
// player name, terrain or an absolute position in an exposure.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(z,e)=>C.i18n?.english?e:z;
const ranges={count:[1,5],step:[1,8],spread:[25,220],power:[5,100],fade:[0,100],mix:[0,100],line:[0,8]};
const basic={count:3,step:3,spread:100,power:57,fade:80,mix:56,line:1,color:'#6ee6ff',glow:false};
const presets={
 ice:{...basic},
 fire:{...basic,step:2,color:'#ff913c',line:2,fade:76,power:68,mix:61,glow:true},
 violet:{...basic,count:4,step:2,color:'#ce84ff',line:2,fade:73,mix:74,power:53},
 solid:{...basic,count:2,step:5,line:0,mix:0,power:100,fade:0}
};
const vector=x=>Array.isArray(x)&&x.length===3&&x.every(n=>Number.isFinite(n)&&Math.abs(n)<=64);
const ok=(v,lim)=>Number.isFinite(v)&&Math.abs(v)<=lim;
function valid(a){
 const b=a.exposureSet;
 if(b==null)return true;
 const {rows,v,style:o,from}=b;
 if(v!==1||!o||!['steps','pins'].includes(from)||typeof o.glow!=='boolean'||
    typeof o.color!=='string'||!/^#[0-9a-f]{6}$/i.test(o.color)||!Array.isArray(rows)||!rows.length||rows.length>(from==='pins'?4:40))return false;
 if(!Object.entries(ranges).every(([k,[lo,hi]])=>Number.isInteger(o[k])&&o[k]>=lo&&o[k]<=hi))return false;
 if(a.uid&&!Object.hasOwn(C.mobs,a.id))return false;
 let last=0;
 for(const row of rows){
  if(!row||!vector(row.shift)||!ok(row.yaw,180)||!Number.isInteger(row.age)||row.age<=last||row.age>48)return false;
  last=row.age;
  if(a.uid){
   const m=row.pose;
   if(!Array.isArray(m)||m.length!==4||!Object.hasOwn(C.mobMoves(a.id),m[0])||
     !ok(m[1],100)||m[1]<0||!ok(m[2],65)||!ok(m[3],95))return false;
  }else{
   if(row.pose?.name!=='still'||row.pose.clipFrame)return false;
   try{C.readPose(row.pose)}catch{return false}
  }
 }
 return true;
}
P.validExposure=valid;
const real=p=>[p.at[0],p.at[1]+(p.raise||0),p.at[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function prepare(a,p,java){
 const base=real(p),axes=C.stageBasis(p,java);
 return (actor,at,age)=>{
  const delta=real(at).map((d,i)=>(d-base[i])/p.height);
  const shift=axes.map(u=>dot(u,delta));
  if(!vector(shift))return null;
  const pose=a.uid?[actor.mobPose,actor.phase,actor.headNod,actor.headTurn]:C.capturePose(actor,'still');
  if(pose.clipFrame)delete pose.clipFrame;
  return {shift,yaw:E.delta(p.heading,at.heading),age,pose};
 };
}
// Spacing is measured in simulation ticks. Missing samples during a still
// period are never filled with identical copies of the same exposure.
function select(b){
 const {style:o,rows,from}=b,chosen=[];
 let last=0;
 for(const row of rows)if(from==='pins'||row.age-last>=o.step){
  chosen.push(row);if(chosen.length===o.count)break;last=row.age;
 }
 if(!chosen.length&&rows.length)chosen.push(rows.at(-1));
 return chosen;
}
P.exposureRows=select;
P.makeExposures=({d,draft,current,moments,blocking,previous,canEdit,dirty,draw})=>{
 const subject=r=>draft[r.bucket][r.slot];
 const read=()=>subject(current()).exposureSet;
 function commit(b,key=''){
  const r=current(),a={...subject(r)};
  if(b){
   a.exposureSet=b;
   if(!valid(a))throw Error(t('这组姿势无法用于残影。','Unable to expose these poses.'));
   const used=[...draft.actors,...draft.labels].reduce((n,l)=>n+(l!==subject(r)&&l.exposureSet?select(l.exposureSet).length:0),0);
   if(used+select(b).length>15)throw Error(t('每个场景可保留 15 道残影，先减少其他角色的数量。','Keep up to 15 echoes in a scene.'));
  }else delete a.exposureSet;
  return blocking.edit(key?'expose-'+r.p.id+'-'+key:'',()=>{
   draft[r.bucket][r.slot]=a;r.edited=true;dirty();draw();
  });
 }
 function sample(from,style=basic){
  if(!canEdit())throw Error(t('请先定格。','Freeze first.'));
  const r=current(),a=subject(r),at=draft.stands[r.index];
  const snap=prepare(a,at,!!d.data.place);
  let rows;
  if(from==='pins'){
   rows=blocking.bank().map(({pose:v,id})=>snap(v.actor,v.stand,id+1));
  }else{
   rows=moments.preceding(40).map(({s,age})=>{
    const v=previous(s);
    return snap(v.actor,v.at,age);
   });
  }
  rows=rows.filter(Boolean);
  if(!rows.length)throw Error(from==='pins'?t('用 K 暂存不同的姿势。','Save poses with K first.'):
   t('移动或挥手后立刻定格，或使用暂存姿势。','Move or swing, then freeze. Or use saved poses.'));
  return commit({v:1,from,style:{...style},rows});
 }
 return {read,sample,presets,defaults:basic,
  adjust(style,key){const b=read();if(!b)return false;return commit({...b,style:{...b.style,...style}},key)},
  remove(){return !!read()&&commit(null)}};
};
// A copy uses the same projection, gear, hidden-object policy, sky light,
// block depth and screen crop as its source. Its ID is local to this pass.
P.exposurePair=(actor,p,row,o,java)=>{
 const axes=C.stageBasis(p,java),gain=p.height*o.spread/100,at=real(p);
 for(let j=0;j<3;j++)for(let k=0;k<3;k++)at[j]+=axes[k][j]*row.shift[k]*gain;
 const point={...p,at,heading:E.turn(p.heading+row.yaw),tilt:0,raise:0};
 for(const key of ['pin','grid','on','offset','poseAxes','legacyLift'])delete point[key];
 const a={...actor,shadow:0,mobCast:false,gazeTarget:'',angle:0,roll:0,rotation:0,trail:0,relight:null};
 delete a.exposureSet;
 if(a.uid){
  [a.mobPose,a.phase,a.headNod,a.headTurn]=row.pose;
  a.mobRoll=a.bodyPitch=0;
 }else{
  a.hands={right:{...a.hands.right},left:{...a.hands.left}};
  C.applyPose(a,row.pose,{grip:true});
 }
 return {actor:a,point};
};
function echo(actor,p,row,o,index,b,java,from){
 const {actor:a,point}=P.exposurePair(actor,p,row,o,java);
 const scene={actors:actor.uid?[]:[a],labels:actor.uid?[a]:[]};
 const view={...b.view,stage:[point]};
 const [copy]=C.sceneActors(scene,'',{...b,view});
 if(!copy?.sceneLens)return null;
 const scale=1-index*o.fade*.01/Math.max(1,o.count);
 const alpha=(copy.stageAlpha??100)*.01*o.power*scale;
 const label=from==='pins'?'ABCD'[row.age-1]:'−'+Math.round(1000*row.age/E.HZ)+' ms';
 return {...copy,id:'~echo'+index+'-'+p.id,name:t('残影 ','Echo ')+label,echoPrint:{ink:o.color,tint:o.mix,glow:o.glow,index},
  outline:o.line,stroke:o.color,shadow:0,stageAlpha:alpha,trail:0,layerShadow:null,depthBlur:0};
}
P.appendExposures=(s,b,list)=>{
 if(!b.view?.stage?.length||s.background.inMotion)return;
 let total=0;
 for(const actor of C.stageSubjects(s)){
  const strip=actor.exposureSet;
  if(!actor.visible||!strip||!strip.style?.power)continue;
  const p=C.placedStand(b,actor);
  if(!p||!C.stageIncluded(b.view,actor,p))continue;
  const rows=select(strip);
  for(let i=rows.length-1;i>=0;i--){
   const copy=echo(actor,p,rows[i],strip.style,i,b,!!b.view.cam.java,strip.from);
   if(copy){list.push(copy);if(++total>=15)return}
  }
 }
};
P.exposureWash=(img,o)=>{
 if(!o.tint)return img;
 // Do not tint the shared worker sprite. Two hands can hold the exact
 // same pose with different grades and both can be present in one export.
 const c=C.canvas(img.width,img.height),g=c.getContext('2d');
 g.drawImage(img,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=o.ink;
 g.globalAlpha=o.tint/100;g.fillRect(0,0,c.width,c.height);
 return c;
};
})();
