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
C.attachBuildField=(d,initial,notify)=>{
 const f=field(d.data,initial);
 let revision=0,ready=0,task=null,timer,closed=false;
 f.settled=()=>ready===revision?d.data.world:null;
 d.buildPlan=initial;d.buildRevision=0;
 async function settle(){
  clearTimeout(timer);
  while(!closed&&ready!==revision){
   if(!task){
    const expected=revision;
    task=bake(f.data,d.buildPlan).then(data=>{
     if(closed||revision!==expected)return;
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
  timer=setTimeout(()=>settle().catch(e=>{if(!closed)C.app.warn(e)}),85);
 }
 return {
  field:f,commit:batch=>enqueue(f.apply(batch)),
  restore(plan){
   if(JSON.stringify(plan)===JSON.stringify(d.buildPlan))return;
   f.reset(plan);enqueue(plan);
  },
  settle,get pending(){return ready!==revision},get version(){return revision},
  close(){clearTimeout(timer);closed=true}
 };
};
})();
