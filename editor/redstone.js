/* Static redstone for a cover. One topology feeds the renderer and the
   signal preview. No background ticks, timers, block pushing or save writes. */
(()=>{
'use strict';
const C=window.CoverStudio,S=C.blockStates;
const H=S.horizontal,D=S.directions,dirs=Object.values(D),plus=S.neighbor;
const wire='redstone_wire';
const output=/^(?:redstone_lamp|piston|sticky_piston|.*_trapdoor|.*_door|.*_fence_gate)$/;
const switchable=/^(?:lever|.*_button|.*_pressure_plate|redstone_(?:torch|wall_torch|block)|daylight_detector|lightning_rod|target|tripwire_hook|trapped_chest|lectern|sculk_sensor|calibrated_sculk_sensor)$/;
const diode=n=>n==='repeater'||n==='comparator'||n==='observer';
const component=n=>n===wire||diode(n)||switchable.test(n)||output.test(n);
const opposite=k=>H[(H.indexOf(k)+2)%4];
const ascend=(p,dy)=>[p[0],p[1]+dy,p[2]];
const stepable=k=>S.solid(k)||k?.endsWith('_slab')||k?.endsWith('_stairs');
const accepts=(v,back)=>v?.name===wire&&(!v.manual||v.props[back]!=='none');
const through=k=>!S.solid(k)||/(?:^|_)glass$/.test(k);
function route(row,at,read){
 const p={...row.props};
 if(row.manual)return p;
 const open=through(S.base(read(plus(at,D.up))));
 const ends=[],links=[];
 for(const k of H){
  const target=plus(at,D[k]),back=opposite(k);
  const raw=read(target),n=S.base(raw);
  let link='none';
  if(n===wire){
   if(accepts(S.parse(raw),back))link='side';
  }else if(diode(n)){
   const facing=S.parse(raw)?.props.facing;
   if(facing===k||n!=='observer'&&facing===back)link='side';
  }else if(switchable.test(n))link='side';
  else if(open&&stepable(n)&&accepts(S.parse(read(ascend(target,1))),back))link='up';
  else if(through(n)&&accepts(S.parse(read(ascend(target,-1))),back))link='side';
  else if(output.test(n)&&(!S.carrier(n)||S.parse(raw)?.props.facing!==back))ends.push(k);
  if(link!=='none')links.push(k);
  p[k]=link;
 }
 // A run passing a lamp must stay straight. At its endpoint turn into a
 // single adjacent load, including a piston at right angles to the run.
 if(!links.length){
  for(const k of ends.length?ends:H){p[k]='side';links.push(k)}
 }else if(links.length===1&&ends.length===1){
  p[ends[0]]='side';links.push(ends[0]);
 }
 if(links.length===1)p[opposite(links[0])]='side';
 return p;
}
// Return the neighbour reached by an actual wire arm. Resolve the reverse
// edge too, so a manual cap or a covered stair cannot conduct indirectly.
function edge(at,k,links,read){
 if(links[k]==='none')return;
 const p=plus(at,D[k]),n=read(p);
 if(links[k]==='up'){
  if(stepable(n?.name)&&through(read(plus(at,D.up))?.name))return ascend(p,1);
 }else if(n?.name===wire)return p;
 else if(through(n?.name)&&read(ascend(p,-1))?.name===wire)return ascend(p,-1);
}
const powerOf=(v,dir)=>{
 if(!v)return 0;
 const {name,props:p}=v;
 if(name==='redstone_block'||/^redstone_(?:wall_)?torch$/.test(name)&&p.lit==='true')return 15;
 if(diode(name))return p.facing===dir&&p.powered==='true'?15:0;
 return switchable.test(name)?p.powered==='true'?15:Number(p.power)||0:0;
};
const tooLarge=()=>Error(C.i18n?.english?'Divide the redstone circuit into smaller sets.':'红石线路过大，请分段布置。');
// Seed both sides of an edit, including disconnected arms of a removed
// junction. Only the connected component and immediate neighbours are read.
function resolve(field,batch,blocked=()=>false){
 const key=C.buildField.key;
 const changed=batch.filter(({at,value})=>{
  const before=S.base(field.lookup(at)),after=S.base(value);
  if(component(before)||component(after))return true;
  // Covering either end of a step can open or sever a circuit even
  // though the changed cell is an ordinary building material.
  if(stepable(before)===stepable(after)&&through(before)===through(after))return false;
  return [D.up,D.down].some(d=>S.base(field.lookup(plus(at,d)))===wire);
 });
 if(!changed.length)return batch;
 const edits=new Map(batch.map(r=>[key(r.at),r])),memo=new Map();
 const value=at=>{
  if(!field.within(at))return 'air';
  const entry=edits.get(key(at));
  return entry?entry.value??field.original?.(at)??'air':field.lookup(at);
 };
 function read(at){
  const k=key(at);
  if(!memo.has(k))memo.set(k,S.parse(value(at)));
  return memo.get(k);
 }
 function put(at,v){
  const k=key(at);
  if(!field.within(at))return;
  if(v===field.lookup(at))edits.delete(k);
  else edits.set(k,{at,value:v});
  memo.delete(k);
 }
 const dust=new Map(),loads=new Map(),queue=[],starts=[];
 function include(at){
  const k=key(at);
  if(dust.has(k))return dust.get(k);
  const row=read(at);
  if(row?.name===wire){
   if(dust.size>=320)throw tooLarge();
   const node={at,row,links:route(row,at,value),power:0,neighbors:[]};
   dust.set(k,node);queue.push(node);return node;
  }
  if(output.test(row?.name))loads.set(k,{at,row});
 }
 for(const r of changed){
  include(r.at);
  for(const dir of dirs){
   const p=plus(r.at,dir);include(p);
   if(!dir[1]){
    for(const dy of [-1,1]){
     const step=ascend(p,dy);
     if(read(step)?.name===wire)include(step);
    }
   }
  }
 }
 for(let j=0;j<queue.length;j++){
  const node=queue[j],{at,links}=node;
  for(const [k,dir] of Object.entries(D)){
   const p=plus(at,dir),part=read(p);
   if(output.test(part?.name))loads.set(key(p),{at:p,row:part});
   if(dir[1]||links[k]==='side')node.power=Math.max(node.power,powerOf(part,k));
   if(dir[1])continue;
   const n=edge(at,k,links,read);
   if(n&&read(n)?.name===wire){
    const other=include(n),back=edge(n,opposite(k),other.links,read);
    if(back&&key(back)===key(at))node.neighbors.push(other);
   }
  }
  if(node.power)starts.push(node);
 }
 for(let j=0;j<starts.length;j++){
  const {power,neighbors}=starts[j];if(power<2)continue;
  for(const next of neighbors)if(next.power<power-1){next.power=power-1;starts.push(next)}
 }
 for(const {at,row,power} of dust.values())put(at,S.encode(wire,{...row.props,power:String(power)},row.manual));
 for(const {at,row} of loads.values()){
  const {name,props}=row;
  const on=Object.entries(D).some(([k,dir])=>{
   if(S.carrier(name)&&k===props.facing)return false;
   const p=plus(at,dir),source=read(p);
   if(source?.name!==wire)return powerOf(source,k)>0;
   if(!Number(source.props.power))return false;
   if(dir[1])return k==='up';
   return (dust.get(key(p))?.links||route(source,p,value))[opposite(k)]==='side';
  });
  if(name==='redstone_lamp'){put(at,S.encode(name,{...props,lit:String(on)}));continue}
  if(S.carrier(name)){
   if(props.extended===String(on))continue;
   const extended=S.setTravel(row,100),other=S.mate(S.parse(on?extended:value(at)));
   if(!other)continue;
   const end=plus(at,other.offset);
   if(!field.within(end))continue;
   if(on){
    if(!S.empty(value(end))||blocked(end))continue;
    put(at,extended);put(end,other.value);
   }else if(S.paired(read(end),other)){
    put(at,S.setTravel(row,0));put(end,'air');
   }
   continue;
  }
  if(props.powered===String(on))continue;
  const state=o=>S.encode(o.name,{...o.props,open:String(on),powered:String(on)},o.manual);
  put(at,state(row));
  const mate=S.mate(row);
  if(mate){
   const next=plus(at,mate.offset),other=read(next);
   if(S.paired(other,mate))put(next,state(other));
  }
 }
 return [...edits.values()];
}
C.redstone={route,resolve,component,source:n=>switchable.test(n)||diode(n)};
})();
