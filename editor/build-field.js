/* Edits belong to a thumbnail, never to an archive. Keep one immutable
   source region and an ordered, sparse set of changed world coordinates.
   Identical cells along X share a run in projects and in the undo stack. */
(()=>{
'use strict';
const C=window.CoverStudio,S=C.blockStates;
const dimensions=['local','minecraft:overworld','minecraft:the_nether','minecraft:the_end'];
const validDimension=id=>typeof id==='string'&&id.length<=80&&(id==='local'||/^[a-z0-9_.-]+:[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*$/.test(id)&&!id.includes('..'));
const dyes='white light_gray gray black brown red orange yellow lime green cyan light_blue blue purple magenta pink'.split(' ');
const woods='oak spruce birch jungle acacia dark_oak mangrove cherry pale_oak'.split(' ');
const blocks=new Set([...C.handBlocks,...C.platformBlocks,
 ...'glass tinted_glass water stone andesite polished_diorite polished_granite cobbled_deepslate deepslate deepslate_bricks deepslate_tiles blackstone gilded_blackstone smooth_basalt calcite chiseled_stone_bricks mossy_cobblestone mud_bricks packed_mud mud rooted_dirt coarse_dirt terracotta crying_obsidian purpur_block nether_wart_block soul_soil bone_block copper_block cut_copper hay_block bookshelf jack_o_lantern shroomlight honeycomb_block slime_block honey_block dried_kelp_block lapis_ore gold_ore copper_ore diamond_ore redstone_ore emerald_ore iron_ore coal_ore coal_block netherite_block ancient_debris'.split(' '),
 ...woods.flatMap(k=>['planks','leaves','log'].map(s=>k+'_'+s)),
 ...dyes.flatMap(k=>['wool','concrete','terracotta','stained_glass'].map(s=>k+'_'+s))]);
const max=1048576,stroke=65536,maxRows=131072;
const key=at=>at.join(',');
function goodMaterial(m){
 if(typeof m!=='string'||m.length>352)return false;
 if(!m.includes('@'))return blocks.has(m)||C.blockIndex.has(m)||!!S.parse(m);
 const [name,cut,...other]=m.split('@');
 return blocks.has(name)&&!other.length&&(cut==='lower'||cut==='upper');
}
function valid(plan){
 if(!Array.isArray(plan)||plan.length>maxRows)return false;
 let size=0,prev=null;
 for(const r of plan){
  if(!Array.isArray(r)||r.length!==6||!validDimension(r[0])||!goodMaterial(r[5]))return false;
  const [,x,y,z,count]=r;
  if(![x,y,z,count].every(Number.isSafeInteger)||Math.abs(x)>60000000||Math.abs(z)>60000000||Math.abs(y)>65536||
    count<1||x+count>60000001||(size+=count)>max)return false;
  if(prev&&(compare(prev,r)>=0||prev[0]===r[0]&&prev[2]===y&&prev[3]===z&&prev[1]+prev[4]>x))return false;
  prev=r;
 }
 return true;
}
function compare(a,b){
 if(a[0]!==b[0])return dimensions.indexOf(a[0])-dimensions.indexOf(b[0])||(a[0]<b[0]?-1:1);
 return a[2]-b[2]||a[3]-b[3]||a[1]-b[1];
}
// One lookup per Y/Z row. For a filled area the number of allocations
// scales with its edges, never with the volume of the whole project.
const lane=(y,z)=>y*120000001+z;
function find(row,x){
 if(!row)return;
 let lo=0,hi=row.length;
 while(lo<hi){
  const mid=(lo+hi)>>>1,r=row[mid];
  if(x<r[1])hi=mid;
  else if(x>=r[1]+r[4])lo=mid+1;
  else return r[5];
 }
}
// Overlay a single sorted list of point changes on disjoint source runs.
// Never mutate a row already owned by a project or its undo snapshot.
function overlay(dim,y,z,row,updates){
 const out=[],xs=Array.from(updates.keys()).sort((a,b)=>a-b);
 const append=(x,n,m)=>{
  if(!n||m===undefined)return;
  const prev=out[out.length-1];
  if(prev&&prev[5]===m&&prev[1]+prev[4]===x)prev[4]+=n;
  else out.push([dim,x,y,z,n,m]);
 };
 let i=0;
 for(const r of row){
  let x=r[1];const end=x+r[4];
  while(i<xs.length&&xs[i]<x){const j=xs[i++];append(j,1,updates.get(j))}
  while(i<xs.length&&xs[i]<end){
   const j=xs[i++];append(x,j-x,r[5]);append(j,1,updates.get(j));x=j+1;
  }
  append(x,end-x,r[5]);
 }
 while(i<xs.length){const j=xs[i++];append(j,1,updates.get(j))}
 return out;
}
const lower=(n,a,b)=>n>=a&&n<b;
// Bind a material to a particular pack and input snapshot. Connected shapes
// are derived only where an edited row intersects the current camera volume.
function painter(field){
 const memo=new Map();
 function resolve(m){
  if(memo.has(m))return memo.get(m);
  const row=S.parse(m);
  let result;
  if(S.empty(m))result='air';
  else if(!row||blocks.has(m)&&m!=='water'&&!Object.keys(row.props).length)result='mc:'+m;
  else if(!row.manual&&S.connectors(row.name)){
   const variants=new Map(),{name}=row;
   result=at=>{
    const props=S.connect(row,at,field.lookup);
    const id=S.connectors(name).map(k=>props[k]).join('.');
    if(!variants.has(id))variants.set(id,S.material(name,props));
    return variants.get(id);
   };
  }else result=S.material(row.name,row.props);
  memo.set(m,result);return result;
 }
 return resolve;
}
function trim(name){
 if(!name)return 'air';
 const state=S.fromPalette(name);
 if(state)return state;
 const [base,shape]=name.split('~')[0].split('@');
 const k=base.startsWith('mc:')?base.slice(3):C.baseBlockName(base);
 return k+(shape==='lower'||shape==='upper'?'@'+shape:'');
}
const originals=new WeakMap(),snapshots=new WeakMap();
const baseData=data=>originals.get(data)||data;
// History can revisit different construction states using the same save.
// In that case use the saved depth image until the right volume is loaded.
const matches=(data,plan)=>!!data&&(snapshots.get(data)||'[]')===JSON.stringify(plan||[]);
function field(raw,plan){
 const data=baseData(raw),v=data.world,[ox,oy,oz]=data.origin,w=v.width,d=v.depth,dim=C.sceneDimension(data);
 // Flat saves can end one layer above the grass. Grow the volume upwards
 // on demand without changing its origin, existing cameras or foot anchors.
 const limit=Math.min(Math.max(v.height,512),Math.floor(30000000/(w*d)));
 const within=([x,y,z])=>lower(x,ox,ox+w)&&lower(y,oy,oy+limit)&&lower(z,oz,oz+d);
 const index=([x,y,z])=>x-ox+w*(z-oz+d*(y-oy));
 const sourceID=at=>within(at)?v.cells[index(at)]||0:0;
 const palette=[];
 for(const [k,i] of Object.entries(v.ids))palette[i]=k;
 const originalNames=palette.map(trim);
 const original=at=>originalNames[sourceID(at)]||'air';
 let lines,other,size;
 function reset(rows){
  lines=new Map();other=[];size=0;
  for(const row of rows||[]){
   const [where,,y,z,n]=row;
   size+=n;
   if(where!==dim){other.push(row);continue}
   const k=lane(y,z);
   let list=lines.get(k);
   if(!list){list=[];lines.set(k,list)}
   list.push(row);
  }
 }
 reset(plan);
 const editAt=([x,y,z])=>find(lines.get(lane(y,z)),x);
 function lookup(at){return editAt(at)??original(at)}
 function apply(batch){
  const dirty=new Map();
  let count=size;
  for(const {at,value} of batch){
   if(!within(at)||!at.every(Number.isInteger)||value!=null&&!goodMaterial(value))throw Error('超出当前可搭建范围');
   const [x,y,z]=at,k=lane(y,z);
   let info=dirty.get(k);
   if(!info){info={y,z,row:lines.get(k)||[],updates:new Map()};dirty.set(k,info)}
   const {row,updates}=info;
   const before=updates.has(x)?updates.get(x):find(row,x);
   const next=value==null||value===original(at)?undefined:value;
   count+=Number(next!==undefined)-Number(before!==undefined);
   updates.set(x,next);
  }
  if(count>max)throw Error('本工程最多修改 '+max+' 格，请先还原部分方块');
  const next=new Map(lines);
  for(const [k,{y,z,row,updates}] of dirty){
   const runs=overlay(dim,y,z,row,updates);
   if(runs.length)next.set(k,runs);else next.delete(k);
  }
  const output=other.slice();
  for(const line of next.values()){
   if(output.length+line.length>maxRows)throw Error('零散方块过多，请合并相邻区域或还原部分方块');
   for(const r of line)output.push(r);
  }
  lines=next;size=count;
  return output.length?output.sort(compare):undefined;
 }
 return {data,dim,within,index,sourceID,original,editAt,lookup,apply,reset,
  get size(){return size},
  low:oy,high:oy+limit-1,lo:[ox,oy,oz],hi:[ox+w,oy+limit,oz+d]};
}
// The cache key in the ray and navigation workers is the volume object.
// Publish a fresh one only after all cells, textures and light are ready.
// No pointermove writes to this buffer, including while dragging a wall.
async function bake(raw,plan){
 const base=baseData(raw);
 if(!plan?.length)return base;
 const f=field(base,plan),paint=painter(f),v=base.world,w=v.width,d=v.depth,stride=w*d;
 const dirty=new Uint8Array(stride),writes=[];
 const [ox,oy,oz]=base.origin;
 let height=v.height;
 // Intersect runs with the visible crop before doing any per-voxel work.
 for(const [dim,x,y,z,n,m] of plan){
  if(dim!==f.dim||y<f.low||y>f.high||z<oz||z>=oz+d)continue;
  const from=Math.max(x,ox),to=Math.min(x+n,ox+w);
  if(from>=to)continue;
  height=Math.max(height,y-oy+1);
  const col=from-ox+w*(z-oz),i=col+stride*(y-oy);
  dirty.fill(1,col,col+to-from);
  const shade=paint(m);
  if(typeof shade==='string'){writes.push([i,shade,to-from]);continue}
  let last;
  for(let j=from;j<to;j++){
   const ink=shade([j,y,z]);
   if(ink===last)writes[writes.length-1][2]++;
   else{writes.push([i+j-from,ink,1]);last=ink}
  }
 }
 if(!writes.length)return base;
 const cells=new Uint16Array(stride*height);cells.set(v.cells);
 const world={...v,height,cells,ids:Object.assign(Object.create(null),v.ids),palette:v.palette.slice(),
  packKey:null,cap:null,ceiling:null,canopy:v.canopy.slice(),sunMap:null,sunKey:'',estimatedSky:null,blockLight:null};
 const top=base.top.slice(),heights=base.heights.slice();
 for(const [i,m,n] of writes){
  const id=C.volumeId(world,m);
  if(m!=='air'&&world.ids[m]!==id)throw Error('该区域的方块种类过多，请缩小取景范围');
  cells.fill(id,i,i+n);
 }
 if(v.edge)world.edge=v.edge.slice();
 for(let k=dirty.indexOf(1);k>=0;k=dirty.indexOf(1,k+1)){
  let y=height-1;
  while(y>=0&&!cells[y*stride+k])y--;
  top[k]=y<0?0:cells[y*stride+k];heights[k]=world.canopy[k]=y+1;
  if(v.edge)world.edge[k]=Math.max(v.edge[k],Math.ceil(v.fadeWidth||0)+1);
 }
 // A saved section may contain lighting for blocks we can't simulate.
 // Preserve those samples outside the edit. Newly added sky is open air.
 if(v.skyLight){
  const sky=world.skyLight=new Uint8Array(Math.ceil(cells.length/2));sky.fill(255);sky.set(v.skyLight);
  const lightAt=i=>((v.skyLight[i>>1]??255)>>((i&1)*4))&15;
  const pass=new Set(Object.entries(world.ids).filter(([name])=>/glass|ice|leaves|water|@lower|@upper/.test(name)).map(([,i])=>i));
  for(let k=dirty.indexOf(1);k>=0;k=dirty.indexOf(1,k+1)){
   const x=k%w,z=Math.floor(k/w);
   let ceiling=15,changed=false;
   for(let i=k+stride*(world.canopy[k]>v.canopy[k]?world.canopy[k]-1:v.canopy[k]-1);i>=0;i-=stride){
    const id=cells[i],previous=v.cells[i]||0;
    if(id!==previous)changed=true;
    if(!changed){ceiling=lightAt(i);continue}
    const solid=id&&!pass.has(id)&&!v.models[id];
    const side=Math.max(x?lightAt(i-1):0,x+1<w?lightAt(i+1):0,z?lightAt(i-w):0,z+1<d?lightAt(i+w):0)-1;
    ceiling=solid?0:Math.max(0,ceiling===15?15:ceiling-1,side);
    const shift=(i&1)*4;
    sky[i>>1]=(sky[i>>1]&~(15<<shift))|(ceiling<<shift);
    if(solid&&id===previous)changed=false;
   }
  }
 }
 if(v.blockLight){
  world.blockLight=new Uint8Array(cells.length);
  world.blockLight.set(v.blockLight);
 }
 await C.prepareVolume(world,v);
 if(v.blockLight)await C.relightEdits(world,writes);
 const data={...base,world,canopy:world.canopy,top,heights,edge:world.edge||base.edge};
 originals.set(data,base);snapshots.set(data,JSON.stringify(plan));
 return data;
}
C.buildField={max,maxRows,stroke,baseData,matches,field,bake,key,valid,goodMaterial,validDimension,
 canCut:k=>blocks.has(k)&&!['water','lava'].includes(k),
 materials:()=>[...new Set([...blocks].filter(k=>S.available(k)).concat(S.ids()))]};
// A stroke is synchronous for picking/history. Only the most recent snapshot
// may enter a worker. Coalesce consecutive clicks and never bake on drag.
// One scratch buffer per editing session. Keep the imported volume and
// project history immutable. A revision is published only after every material
// is available. A full bake remains authoritative on exit, undo or export.
const editVersions=new WeakMap(),edits=new WeakMap();
let serial=0;
C.editVersion=v=>{
 if(!v)return 0;
 if(!editVersions.has(v))editVersions.set(v,++serial);
 return editVersions.get(v);
};
C.editPatch=(from,v)=>{
 const delta=edits.get(v);
 return delta&&delta.parent===from?delta:null;
};
function editBuffer(data){
 const v=data.world;
 if(!v.cells||!v.models||!v.canopy||!v.packKey||!v.shadeCanopy)return;
 const sky=new Uint8Array(Math.ceil(v.cells.length/2)).fill(255);
 if(v.skyLight||v.estimatedSky)sky.set(v.skyLight||v.estimatedSky);
 // All large allocations happen once, when the brush is activated.
 const world={...v,cells:v.cells.slice(),canopy:v.canopy.slice(),edge:v.edge?.slice(),
  skyLight:sky,estimatedSky:null,shadeCanopy:v.shadeCanopy.slice(),
  blockLight:v.blockLight?.slice()||new Uint8Array(v.cells.length),sunMap:null,sunKey:'',cap:null,ceiling:0};
 return {current:v,view:{...data,world,canopy:world.canopy,top:data.top.slice(),heights:data.heights.slice(),edge:world.edge||data.edge}};
}
function propagate(w,roots,dirty){
 const {width:X,depth:Z,cells,blockLight,skyLight}=w;
 const stride=X*Z,n=cells.length;
 const {emit,solid}=C.liveMasks(w);
 const skyKind=C.liveSky(w);
 const queue=Array.from(roots.keys()),scheduled=new Set(queue);
 const val=i=>skyLight[i>>1]>>((i&1)*4)&15;
 const around=new Int32Array(6);
 for(let pos=0;pos<queue.length;pos++){
  // Unusually large changes fall back to the normal full bake.
  if(pos>=80000||dirty.size>24000)return false;
  const i=queue[pos],m=cells[i],x=i%X,z=Math.floor(i/X)%Z;
  scheduled.delete(i);
  let count=0;
  if(x)around[count++]=i-1;
  if(x+1<X)around[count++]=i+1;
  if(z)around[count++]=i-X;
  if(z+1<Z)around[count++]=i+X;
  if(i>=stride)around[count++]=i-stride;
  if(i+stride<n)around[count++]=i+stride;
  const dark=skyKind[m]===2,source=emit[m]||0;
  const opaque=!!solid[m]||!!source;
  let sky=dark?0:i+stride>=n?15:0,light=source;
  for(let k=0;k<count;k++){
   const j=around[k],other=cells[j];
   if(!dark&&skyKind[other]!==2){
    const b=val(j);
    sky=Math.max(sky,b===15&&j===i+stride&&!skyKind[m]?15:b-1);
   }
   if(!opaque)light=Math.max(light,blockLight[j]-1);
  }
  const old=val(i),prior=blockLight[i];
  if(old===sky&&prior===light&&!roots.has(i))continue;
  const shift=(i&1)*4;
  skyLight[i>>1]=(skyLight[i>>1]&~(15<<shift))|(sky<<shift);
  blockLight[i]=light;dirty.add(i);
  if(old===sky&&prior===light)continue;
  for(let k=0;k<count;k++){
   const j=around[k],other=cells[j];
   if((skyKind[other]!==2||!solid[other])&&!scheduled.has(j)){queue.push(j);scheduled.add(j)}
  }
 }
 return true;
}
function newTiles(prev,next,ids){
 const from=prev.palette.length;
 const delta={from,ids};
 for(const k of ['palette','tex','geometry','regions','transforms','models','decals','transparent'])delta[k]=next[k].slice(from);
 if(next.water)delta.water={tile:prev.water?null:next.water.tile,flow:next.water.flow,levels:next.water.levels.slice(from)};
 return delta;
}
const tileKeys=['ids','palette','tex','geometry','regions','transforms','models','decals','transparent','environment','water'];
async function applyCells(f,buffer,plan,changes,current){
 const data=buffer.view,prev=buffer.current,w=data.world,paint=painter(f);
 const {width:X,height:Y,depth:Z,cells}=w,stride=X*Z;
 if(prev.packKey!==C.pack.key||!current())return;
 const write=new Map(),materials=new Map(),coords=new Map();
 const targets=new Map();
 for(const at of changes.values()){
  if(f.index(at)>=cells.length)return;
  targets.set(f.index(at),at);
  for(const dir of Object.values(S.directions)){
   const pt=S.neighbor(at,dir),value=f.editAt(pt);
   if(value&&f.within(pt)&&S.connectors(S.base(value)))targets.set(f.index(pt),pt);
   // The other end of an uphill connection is diagonally adjacent, not
   // among the six touching cells. Its arm must also be redrawn on erase.
   if(!dir[1])for(const dy of [-1,1]){
    const q=[pt[0],pt[1]+dy,pt[2]],m=f.editAt(q);
    if(m&&f.within(q)&&/^(?:redstone_wire|(?:\w+_)?rail)(?:\[|$)/.test(m))targets.set(f.index(q),q);
   }
  }
 }
 for(const [i,at] of targets){
  const value=f.editAt(at);
  if(value===undefined){write.set(i,f.sourceID(at));continue}
  const ink=paint(value),key=typeof ink==='string'?ink:ink(at);
  if(key==='air'||w.ids[key])write.set(i,w.ids[key]||0);
  else materials.set(i,key);
 }
 let model=null,added;
 if(materials.size){
  added=Object.create(null);
  model={...w,packKey:null,ids:Object.assign(Object.create(null),w.ids),palette:w.palette.slice()};
  for(const [i,key] of materials){
   const id=C.volumeId(model,key);
   if(id!==model.ids[key])throw Error('Block palette full');
   write.set(i,id);added[key]=id;
  }
  if(w.missingRules)return;
  await C.prepareVolume(model,w,true,added);
  if(model.packKey!==prev.packKey||model.missingRules)return;
 }
 if(!current()||prev.packKey!==C.pack.key)return;
 let tiles;
 if(model){
  tiles=newTiles(w,model,added);
  for(const k of tileKeys)w[k]=model[k];
 }
 for(const [i,newID] of write){
  if(i>=cells.length)return;
  cells[i]=newID;coords.set(i%stride,1);
 }
 const columns=new Uint32Array(coords.size*4);
 let a=0;
 for(const k of coords.keys()){
  let j=Y-1;
  while(j>=0&&!cells[j*stride+k])j--;
  data.top[k]=j<0?0:cells[j*stride+k];w.canopy[k]=data.heights[k]=j+1;
  while(j>=0){
   const id=cells[j*stride+k];
   if(id&&!w.transparent[id]&&![1,2,4].includes(w.models[id]))break;
   j--;
  }
  w.shadeCanopy[k]=j+1;
  if(w.edge)w.edge[k]=Math.max(w.edge[k],Math.ceil(w.fadeWidth||0)+1);
  columns[a++]=k;columns[a++]=w.canopy[k];columns[a++]=j+1;columns[a++]=w.edge?.[k]||0;
 }
 const dirty=new Set(write.keys());
 if(!propagate(w,write,dirty))return;
 const samples=new Uint32Array(dirty.size*2);a=0;
 for(const i of dirty){
  const sky=(w.skyLight[i>>1]>>((i&1)*4))&15;
  samples[a++]=i;samples[a++]=cells[i]|(sky|w.blockLight[i]<<4)<<16;
 }
 const world={...w,cap:null,ceiling:0,sunMap:null,sunKey:''};
 C.updateLightBins?.(prev,world,write);
 const next={...data,world};
 const delta={parent:C.editVersion(prev),samples,columns,tiles};
 edits.set(world,delta);buffer.current=world;
 originals.set(next,f.data);snapshots.set(next,JSON.stringify(plan||[]));
 return next;
}
C.attachBuildField=(d,initial,notify)=>{
 const f=field(d.data,initial);
 let live=null,journal=new Map();
 let revision=0,ready=0,task=null,timer,closed=false;
 f.settled=()=>ready===revision?d.data.world:null;
 d.buildPlan=initial;d.buildRevision=0;
 async function settle(){
  clearTimeout(timer);
  while(!closed&&ready!==revision){
   if(!task){
    const expected=revision;
    const session=live,plan=d.buildPlan;
    const current=()=>!closed&&revision===expected&&live===session;
    const change=async()=>{
     if(session&&journal.size&&journal.size<=512){
      const result=await applyCells(f,session,plan,journal,current);
      if(result||!current())return result;
     }
     return bake(f.data,plan);
    };
    task=change().then(data=>{
     if(closed||revision!==expected)return;
     if(!data)return;
     if(!edits.has(data.world))live=null;
     journal.clear();
     ready=expected;d.buildRevision=ready;
     notify(data);
    }).finally(()=>{task=null});
   }
   await task;
  }
 }
 function enqueue(plan){
  d.buildPlan=plan;revision++;
  clearTimeout(timer);
  timer=setTimeout(()=>settle().catch(e=>{if(!closed)C.app.warn(e)}),live?16:85);
 }
 return {
  field:f,
  async retexture(){
   // Do not mutate the original world. Its palette is still in use by
   // the previous 2D frame, the recovery copy and/or outstanding workers.
   await settle();
   if(closed)return;
   const base={...f.data,world:{...f.data.world,packKey:null}};
   await C.prepareVolume(base.world);
   const data=await bake(base,d.buildPlan);
   if(closed)return;
   live=null;journal.clear();f.data=base;
   ready=++revision;d.buildRevision=ready;notify(data);
  },
  warm(){
   if(!closed&&!live&&ready===revision)live=editBuffer(d.data);
  },
  finishLive(){
   if(live&&(edits.has(d.data.world)||ready!==revision)){
    live=null;journal.clear();enqueue(d.buildPlan);
   }
   live=null;
  },
  commit(batch,keepEffects=false){
   const plan=f.apply(batch);
   if(!keepEffects)C.blockDamage?.dropCracks?.(d,batch);
   if(live)for(const row of batch)journal.set(key(row.at),row.at.slice());
   enqueue(plan);
  },
  restore(plan){
   if(JSON.stringify(plan)===JSON.stringify(d.buildPlan))return;
   live=null;journal.clear();f.reset(plan);enqueue(plan);
  },
  settle,get pending(){return ready!==revision},get version(){return revision},
  close(){clearTimeout(timer);closed=true;live=null;journal.clear()}
 };
};
})();
