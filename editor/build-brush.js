/* Pick the live voxel grid, not a reprojected, potentially stale preview.
   Distances are in the same forward-depth units as scene-stage. */
(()=>{
'use strict';
const C=window.CoverStudio,F=C.buildField,S=C.blockStates;
const delta=(a,b)=>a.map((n,i)=>n-b[i]);
const point=(a,r,t)=>a.map((n,i)=>n+r[i]*t);
const inside=(n,a,b)=>n>=a&&n<b;
const planeAxes=axis=>[0,1,2].filter(i=>i!==axis);
const cut=m=>m?.endsWith('@lower')?'lower':m?.endsWith('@upper')?'upper':'full';
// Half-height construction cuts (stone@lower) predate the registered
// slabs. A true slab keeps its own ID and a type of bottom, top or double.
function slab(m){
 if(!m?.includes('_slab'))return null;
 const row=S.parse(m);
 return row?.name.endsWith('_slab')&&row.props.type!=='double'?row:null;
}
function facePart(m){
 const row=slab(m);
 return row?row.props.type==='top'?'upper':'lower':cut(m);
}
const boxes={
 full:[[0,0,0,1,1,1]],lower:[[0,0,0,1,.5,1]],upper:[[0,.5,0,1,1,1]]
};
function rayAt(field,cam,x,y){
 const pos=cam.pos.map((v,i)=>v+field.lo[i]);
 return {pos,ray:delta(C.unprojectPoint(cam,x,y,1),cam.pos)};
}
function modelHit(local,ray,b,m){
 // Thin planes have equal bounds. Give just the picker a small tolerance.
 const lo=b.slice(0,3),hi=b.slice(3,6);
 for(let i=0;i<3;i++)if(lo[i]===hi[i]){lo[i]-=.015;hi[i]+=.015}
 if(!m)return C.buildRayBox(local,ray,lo,hi);
 const apply=(v,origin)=>[0,4,8].map(i=>m[i]*v[0]+m[i+1]*v[1]+m[i+2]*v[2]+(origin?m[i+3]:0));
 const f=C.buildRayBox(apply(local,true),apply(ray,false),lo,hi);
 if(!f)return null;
 const row=f.axis*4,normal=Array.from(m.subarray(row,row+3),a=>a*f.sign);
 const axis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
 return {t:f.t,axis,sign:Math.sign(normal[axis])};
}
function hit(field,{pos,ray},action,stands,maxDepth=4096){
 const v=field.data.world,lo=field.lo,hi=field.hi;
 let start=.026,end=maxDepth,object=null;
 for(const p of stands){
  if(!p.cut||p.dim!==field.dim)continue;
  const face=C.pickBlockFace(pos,ray,p);
  if(face&&face.t<end){end=face.t;object={...face,object:p}}
 }
 for(let i=0;i<3;i++){
  if(Math.abs(ray[i])<1e-10){if(!inside(pos[i],lo[i],hi[i]))return object;continue}
  const a=(lo[i]-pos[i])/ray[i],b=(hi[i]-pos[i])/ray[i];
  start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b));
 }
 if(end<start)return object;
 const cell=point(pos,ray,start+1e-6).map(Math.floor);
 const step=ray.map(n=>n<0?-1:1);
 const inc=ray.map(n=>Math.abs(n)<1e-10?Infinity:1/Math.abs(n));
 const edge=ray.map((n,i)=>inc[i]===Infinity?Infinity:(cell[i]+Number(step[i]>0)-pos[i])/n);
 for(let n=0;n<v.width+v.depth+hi[1]-lo[1]+3&&field.within(cell);n++){
  const surface=action==='support';
  const m=surface?undefined:field.editAt(cell),id=field.sourceID(cell);
  const deleted=S.empty(m);
  const deco=v.models?.[id]===1||v.models?.[id]===2||v.decals?.[id];
  if(surface?id&&!deco&&v.transparent[id]!==4:m!==undefined?!deleted||action==='restore':id&&(!deco||action!=='add')){
   const world=m!==undefined?field.settled?.():v;
   const index=m!==undefined&&world?world.cells[field.index(cell)]:id;
   const list=world?.geometry?.[index]?.length?world.geometry[index]:boxes[facePart(m)];
   const local=delta(pos,cell);let closest=null;
   for(const [j,b] of list.entries()){
    const face=modelHit(local,ray,b,world?.transforms?.[index]?.[j]);
    if(face&&face.t<=end+.00001&&(!closest||face.t<closest.t))closest=face;
   }
   if(closest)return surface?{...closest,id,cell}:{...closest,cell,material:field.lookup(cell)};
  }
  const i=edge[0]<=edge[1]&&edge[0]<=edge[2]?0:edge[1]<=edge[2]?1:2;
  if(edge[i]>end+1e-6)break;
  cell[i]+=step[i];edge[i]+=inc[i];
 }
 return object;
}
// The face chosen at pointer-down fixes the whole drawing plane. Looking
// across an existing row must not advance the brush one block per frame.
function target(field,cam,x,y,settings,stands=[]){
 if(!inside(x,0,1280)||!inside(y,0,720))return null;
 const vector=rayAt(field,cam,x,y),{pos,ray}=vector;
 const {anchor,action}=settings;
 let at,axis=1,sign=1,plane,source;
 const onSurface=anchor==='surface'||action!=='add';
 if(onSurface){
  source=hit(field,vector,action,stands);
  if(!source)return null;
  ({axis,sign}=source);
  const touch=point(pos,ray,source.t);
  if(action==='damage')source.contact=touch;
  if(source.object){
   at=touch.map(Math.floor);at[axis]=Math.floor(touch[axis]+sign*.001);
  }else{
   at=source.cell.slice();
   if(action==='add'){
    const half=facePart(source.material),part=slab(source.material);
    const combine=axis===1&&(half==='lower'&&sign===1||half==='upper'&&sign===-1)&&
     (settings.cut!=='full'&&source.material.split('@')[0]===settings.block||
      part&&part.name===slab(settings.state||settings.block)?.name);
    if(!combine)at[axis]+=sign;
   }
  }
  plane=touch[axis];
 }else if(anchor==='air'){
  // A fixed camera plane follows the cursor even over empty sky.
  const p=point(pos,ray,settings.distance);
  at=p.map(Math.floor);axis=ray.map(Math.abs).indexOf(Math.max(...ray.map(Math.abs)));
  sign=ray[axis]>0?-1:1;plane=p[axis];
 }else{
  const t=(settings.level-pos[1])/ray[1];
  if(!Number.isFinite(t)||t<.03||t>4096)return null;
  at=point(pos,ray,t).map(Math.floor);at[1]=settings.level;plane=settings.level;
 }
 if(action==='add'&&settings.plane!=='auto'&&anchor!=='level'){
  const a=Number(settings.plane);
  if(axis!==a){axis=a;plane=at[axis]+.5;sign=axis===1?1:ray[axis]>0?-1:1}
 }
 return {at,axis,sign,plane,source};
}
function endpoint(field,cam,start,x,y,snap,shape){
 const {pos,ray}=rayAt(field,cam,x,y),{at,axis,plane}=start;
 const t=(plane-pos[axis])/ray[axis];
 if(!Number.isFinite(t)||t<.03||t>4096)return null;
 const v=point(pos,ray,t).map((n,i)=>C.clamp(Math.floor(n),field.lo[i],field.hi[i]-1));
 v[axis]=at[axis];
 if(snap){
  const [a,b]=planeAxes(axis).sort((a,b)=>Math.abs(v[b]-at[b])-Math.abs(v[a]-at[a]));
  v[b]=shape==='rect'||shape==='frame'?C.clamp(at[b]+(v[b]<at[b]?-1:1)*Math.abs(v[a]-at[a]),field.lo[b],field.hi[b]-1):at[b];
 }
 return v;
}
function line(a,b,visit){
 const dist=Math.max(...delta(b,a).map(Math.abs));
 if(!dist){visit(a);return}
 for(let i=0;i<=dist;i++)visit(a.map((n,k)=>n+Math.round((b[k]-n)*i/dist)));
}
// A diagonal corner isn't a connection. Rasterise a dust stroke by the
// grid faces crossed, resolving ties identically in either drag direction.
function dustLine(a,b,visit){
 if(a[1]!==b[1])return line(a,b,visit);
 const dx=b[0]-a[0],dz=b[2]-a[2],x=Math.abs(dx),z=Math.abs(dz);
 let i=0,j=0;visit(a);
 while(i<x||j<z){
  const next=(2*i+1)*z-(2*j+1)*x;
  if(next<0||next===0&&dx>0)i++;
  else j++;
  visit([a[0]+i*Math.sign(dx),a[1],a[2]+j*Math.sign(dz)]);
 }
}
function gesture(start,settings){
 const {axis,sign,at}=start,[a,b]=planeAxes(axis),{shape,action,thickness}=settings;
 let last=at,overflow=false;
 const cells=new Map();
 const add=p=>{
  if(cells.size>F.stroke){overflow=true;return}
  cells.set(F.key(p),p);
 };
 function extend(end){
  if(!end)return;
  if(shape!=='brush'){cells.clear();overflow=false}
  if(shape==='rect'||shape==='frame'){
   const l=Math.min(at[a],end[a]),r=Math.max(at[a],end[a]),t=Math.min(at[b],end[b]),u=Math.max(at[b],end[b]);
   for(let x=l;x<=r&&!overflow;x++)for(let y=t;y<=u&&!overflow;y++){
    if(shape==='frame'&&x!==l&&x!==r&&y!==t&&y!==u)continue;
    const p=at.slice();p[a]=x;p[b]=y;add(p);
   }
  }else{
   const path=settings.block==='redstone_wire'&&(action==='add'||action==='replace')?dustLine:line;
   path(shape==='brush'?last:at,end,add);
  }
  last=end;
 }
 extend(at);
 return {start,extend,get tip(){return last},points(){
  const count=action==='add'?thickness:1;
  if(overflow||cells.size*count>F.stroke)return null;
  if(count===1)return [...cells.values()];
  const out=[];
  for(const p of cells.values())for(let i=0;i<count;i++){
   const q=p.slice();q[axis]+=sign*i;out.push(q);
  }
  return out;
 }};
}
// A door, bed, piston or double chest is one brush action. Never displace
// an unrelated neighbour and never leave an orphan when a part is removed.
const pairedBlock=/^(?:sticky_piston|piston|piston_head|chest|trapped_chest|.*_chest|.*_door|.*_bed|tall_seagrass|sunflower|lilac|rose_bush|peony|tall_grass|large_fern|pitcher_crop|pitcher_plant|small_dripleaf)(?:\[|$)/;
function linked(field,batch,props,fail,action){
 if(!batch.length||action==='add'&&!pairedBlock.test(batch[0].value))return batch;
 const occupied=at=>props.length&&C.occupiedCell({id:'',dim:field.dim,at:[at[0]+.5,at[1],at[2]+.5],heading:180,height:2,cut:'full'},props);
 const out=new Map();
 for(const edit of batch){
  const {at,value}=edit,k=F.key(at);
  if(out.has(k))continue;
  const old=field.lookup(at),source=value===null?field.original(at):value;
  const next=pairedBlock.test(source)&&S.mate(S.parse(source));
  const prev=pairedBlock.test(old)&&S.mate(S.parse(old));
  const there=next&&S.neighbor(at,next.offset),was=prev&&S.neighbor(at,prev.offset);
  const rows=[edit];
  const prior=was&&field.within(was)&&S.paired(S.parse(field.lookup(was)),prev);
  if(there){
   const key=F.key(there),neighbor=field.lookup(there);
   const own=prior&&key===F.key(was);
   if(!field.within(there)){fail(at,'第二格超出搭建范围');continue}
   if(out.has(key)||occupied(there)||!own&&!S.empty(neighbor)&&!(value===null&&field.editAt(there)===undefined)){
    fail(at,'第二格已被占用');continue
   }
   rows.push({at:there,value:value===null?null:next.value,part:'full'});
  }
  if(prior&&(!there||F.key(was)!==F.key(there))&&!out.has(F.key(was))){
   rows.push({at:was,value:value===null?null:'air',part:'full'});
  }
  if(out.size+rows.length>F.stroke){fail(at,'单笔最多 '+F.stroke+' 格');continue}
  for(const item of rows)out.set(F.key(item.at),item);
 }
 return [...out.values()];
}
function candidates(field,draw,settings,stands=[]){
 const points=draw.points(),{action,block}=settings;
 const batch=[],rejects=new Map();
 let reason='',missed=0;
 if(!points)return {batch,missed,reason:'单笔最多 '+F.stroke+' 格，请缩小范围或分笔画'};
 const v=field.data.world,props=stands.filter(p=>p.cut&&p.dim===field.dim);
 const fail=(at,msg)=>{
  reason||=msg;missed++;if(rejects.size<8)rejects.set(F.key(at),{at,msg});
 };
 const chosen=settings.cut==='full'?(settings.state||block):block+'@'+settings.cut;
 for(const at of points){
  if(!field.within(at)){fail(at,'超出已读取区域，可扩大范围或调近距离');continue}
  const k=F.key(at),edit=field.editAt(at),current=edit??field.original(at),id=field.sourceID(at);
  const replaceable=edit===undefined&&(v.models?.[id]===1||v.models?.[id]===2||v.decals?.[id]);
  if(action!=='add'&&draw.start.source?.object){fail(at,action==='erase'?'独立方块请按 Esc，选中后按 Delete 删除':'这是独立道具，请用选择工具调整');continue}
  if(action==='restore'&&edit===undefined){fail(at,'这里已是原地形');continue}
  if((action==='erase'||action==='replace')&&current==='air'){fail(at,'此处没有方块');continue}
  let value=action==='erase'?'air':action==='restore'?null:chosen;
  if(action==='add'&&current!=='air'&&!replaceable){
   const old=slab(current),next=old&&slab(chosen);
   if(next&&old.name===next.name&&(old.props.type!==next.props.type||
      draw.start.source?.cell&&F.key(draw.start.source.cell)===k)){
    value=S.encode(old.name,{...old.props,type:'double',waterlogged:'false'});
   }else if(cut(current)!=='full'&&settings.cut!=='full'&&current.split('@')[0]===block){
    if(cut(current)!==settings.cut||draw.start.source?.cell&&F.key(draw.start.source.cell)===k)value=block;
    else{fail(at,'半砖已占用');continue}
   }else{fail(at,'已有方块，换材质请选「替换」');continue}
  }
  if(action==='replace'){
   // A material swap preserves the existing half, even on an imported slab.
   const part=cut(current);value=part!=='full'&&F.canCut(block)?block+'@'+part:chosen;
   if(value===current){fail(at,'材质相同');continue}
  }
  if(props.length&&action==='add'&&C.occupiedCell({id:'',dim:field.dim,at:[at[0]+.5,at[1],at[2]+.5],heading:180,height:2,cut:cut(value)},props)){
   fail(at,'这里已有独立方块');continue
  }
  batch.push({at,value,part:facePart(value===null?field.original(at):value==='air'?current:value)});
 }
 const linkedBatch=linked(field,batch,props,fail,action);
 const first=points[0],bounds=first?[first.slice(),first.slice()]:null;
 for(const p of points)for(let i=0;i<3;i++){
  bounds[0][i]=Math.min(bounds[0][i],p[i]);bounds[1][i]=Math.max(bounds[1][i],p[i]);
 }
 if(!linkedBatch.length&&rejects.size===1)reason=rejects.values().next().value.msg;
 return {batch:linkedBatch,missed,reason,bounds};
}
// The colour/depth buffers describe what is visible *through* glass.
// Placement needs the first solid face, even when the sky is behind it.
// Reuse traversal for the baked volume so no build-plan expansion occurs.
const supportFields=new WeakMap();
function transparentSurface(v,cam,x,y,depth){
 if(!v?.transparent||!v.cells||!cam?.pos)return null;
 let field=supportFields.get(v);
 if(!field){
  const {width:w,depth:d,height:h,cells}=v;
  field={data:{world:v},lo:[0,0,0],hi:[w,h,d],
   sourceID:p=>cells[p[0]+w*(p[2]+d*p[1])],
   within:p=>p[0]>=0&&p[1]>=0&&p[2]>=0&&p[0]<w&&p[1]<h&&p[2]<d};
  supportFields.set(v,field);
 }
 const limit=depth>.04?Math.min(4096,depth+.002):4096;
 const p=hit(field,rayAt(field,cam,x,y),'support',[],limit);
 return p&&v.transparent[p.id]>0&&v.transparent[p.id]<4?p:null;
}
C.buildBrush={rayAt,hit,target,endpoint,line,gesture,candidates,cut,transparentSurface};
})();
