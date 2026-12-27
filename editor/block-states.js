/* Serializable, pack-independent construction states. A project stores only
   explicit deviations from the default, never meshes or resource URLs.
   Unspecified fence/rail/wire connections are resolved at bake time. */
(()=>{
'use strict';
const C=window.CoverStudio,index=C.blockIndex;
const horizontal=['north','east','south','west'];
const directions={north:[0,0,-1],east:[1,0,0],south:[0,0,1],west:[-1,0,0],up:[0,1,0],down:[0,-1,0]};
const empty=n=>n==='air'||n==='cave_air'||n==='void_air';
const invisible=n=>n==='barrier'||n==='structure_void'||n==='light';
const carrier=n=>/^(?:sticky_)?piston$/.test(n);
// Intermediate travel is editor metadata. The endpoints retain exact
// vanilla state strings so old 0% / 100% projects round-trip unchanged.
const piston=n=>carrier(n)||n==='piston_head';
const partial=v=>/^[1-9][0-9]?$/.test(v);
function travel(row){
 if(!row||!piston(row.name))return 0;
 return row.name==='piston_head'||row.props.extended==='true'?Number(row.props.extension||100):0;
}
function setTravel(row,amount){
 const n=Math.min(100,Math.max(0,Math.round(Number(amount)||0)));
 if(!carrier(row.name))return encode(row.name,row.props,row.manual);
 return encode(row.name,{...row.props,extended:String(n>0),extension:String(n)});
}
const layers=n=>/^(?:glow_lichen|resin_clump|sculk_vein|vine)$/.test(n);
const technical=n=>invisible(n)||n==='moving_piston'||n==='piston_head'||n==='end_gateway'||n==='end_portal';
const base=m=>m?.split(/[@\[]/,1)[0];
const activeVer=ver=>ver==='1.21.11'?1:ver==='26.3'?3:2;
const fields=name=>index.get(name)?.props;
const available=(name,ver=C.pack?.version)=>index.get(name)?.since<=activeVer(ver)&&!empty(name);
const ids=(ver=C.pack?.version)=>[...index.keys()].filter(n=>available(n,ver));
const defaults=new Map();
function standard(name){
 const fields=index.get(name)?.props;
 if(!fields)return null;
 if(!defaults.has(name)){
  const p=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[0]]));
  // Decoration defaults must have at least one visible surface.
  if(layers(name))p['down' in p?'down':'north']='true';
  if(name==='lever')p.face='floor';
  defaults.set(name,Object.freeze(p));
 }
 return defaults.get(name);
}
function connectors(name){
 if(/(?:_fence|_pane|_bars)$/.test(name)||name==='redstone_wire'||name==='tripwire')return horizontal;
 if(name.endsWith('_wall'))return [...horizontal,'up'];
 if(name.endsWith('_stairs')||/(?:^|_)rail$/.test(name))return ['shape'];
 return null;
}
// Prevent states with no renderable part. Utility blocks are allowed to be
// invisible, but an accidental empty wall or detached leaf is not a block.
function hasShape(name,p){
 if(name.endsWith('_wall'))return p.up!=='false'||horizontal.some(k=>['low','tall'].includes(p[k]));
 if(name==='pitcher_crop')return p.half!=='upper'||Number(p.age)>=3;
 if(layers(name))return Object.keys(directions).some(k=>p[k]==='true');
 return true;
}
function encode(name,props={},manual=false){
 const schema=fields(name),d=standard(name);
 if(!schema)return name;
 const forced=manual?connectors(name):null,set=[];
 // A saved upper flower turned back into a sprout, or the last wall side
 // removed. Keep the remaining age, water and connection settings.
 if(!hasShape(name,{...d,...props})){
  if(name==='pitcher_crop')props={...props,half:'lower'};
  else if(layers(name))props={...props,['down' in d?'down':'north']:'true'};
  else props={...props,up:'true'};
 }
 for(const [k,domain] of Object.entries(schema)){
  const v=String(props[k]);
  if(domain.includes(v)&&(d[k]!==v||forced?.includes(k)))set.push(k+'='+v);
 }
 if(piston(name)&&partial(props.extension)&&(name==='piston_head'||String(props.extended)==='true'))set.push('extension='+props.extension);
 return set.length?name+'['+set.join(',')+']':name;
}
function parse(material){
 if(typeof material!=='string'||material.length>352)return null;
 const cut=material.indexOf('['),name=cut<0?material:material.slice(0,cut);
 const props=standard(name);
 if(!props)return null;
 if(cut<0)return {name,props,manual:false};
 if(!material.endsWith(']')||empty(name))return null;
 const schema=fields(name),row={...props},seen=new Set(),links=connectors(name);
 let manual=false;
 for(const raw of material.slice(cut+1,-1).split(',')){
  const i=raw.indexOf('='),k=raw.slice(0,i),v=raw.slice(i+1);
  if(i<=0||seen.has(k))return null;
  if(k==='extension'){
   if(!piston(name)||!partial(v))return null;
  }else if(!Object.hasOwn(schema,k)||!schema[k].includes(v))return null;
  if(links?.includes(k))manual=true;
  row[k]=v;seen.add(k);
 }
 if(seen.has('extension')&&(carrier(name)?row.extended!=='true':row.short==='true'))return null;
 return hasShape(name,row)?{name,props:row,manual}:null;
}
function fromPalette(palette){
 const [key,water]=palette.split('~'),[,,state]=key.split('@');
 if(!state)return null;
 const [name,...list]=state.split(',');
 if(!index.has(name))return null;
 const p={...standard(name),...Object.fromEntries(list.map(row=>row.split('=')))};
 if(water)p.waterlogged='true';
 if(name==='water')p.level=String(8-Number(water||8));
 return encode(name,p,!!connectors(name));
}
const descriptor=(name,p)=>[name,...Object.keys(p).sort().map(k=>k+'='+p[k])].join(',');
function material(name,props){
 if(empty(name))return 'air';
 const src={Name:name,Properties:props};
 if(name==='water')return 'mc:water'+(+props.level>0&&+props.level<8?'~'+(8-Number(props.level)):'');
 if(name==='bubble_column')return 'mc:water@@bubble_column,drag='+props.drag+'~8';
 const [,shape]=C.worldMaterial(src).split('@');
 const wet=props.waterlogged==='true'?'~8':'';
 return 'mc:'+name+'@'+(shape||'')+'@'+descriptor(name,props)+wet;
}
function mate(info){
 if(!info)return null;
 const {name,props:p}=info;
 let n=name,direction,step=1,q;
 if(carrier(name)&&p.extended==='true'){
  direction=p.facing;n='piston_head';q={facing:direction,type:name==='sticky_piston'?'sticky':'normal',short:'false'};
 }else if(name==='piston_head'){
  direction=p.facing;step=-1;n=p.type==='sticky'?'sticky_piston':'piston';q={extended:'true',facing:direction};
 }else if(p.half==='lower'||p.half==='upper'){
  if(name==='pitcher_crop'&&+p.age<3)return null;
  direction='up';step=p.half==='lower'?1:-1;
  q={...p,half:step===1?'upper':'lower'};
 }else if(name.endsWith('_bed')){
  direction=p.facing;step=p.part==='foot'?1:-1;
  q={...p,part:step===1?'head':'foot'};
 }else if(name.endsWith('chest')&&(p.type==='left'||p.type==='right')){
  direction=horizontal[(horizontal.indexOf(p.facing)+1)%4];step=p.type==='left'?1:-1;
  q={...p,type:step===1?'right':'left'};
 }else return null;
 if(piston(name)&&p.extension)q.extension=p.extension;
 return {offset:directions[direction].map(v=>v*step),value:encode(n,q),name:n,props:q};
}
function paired(other,expected){
 if(!other||!expected||other.name!==expected.name)return false;
 return ['facing','half','part','type','extended','extension','hinge'].every(k=>other.props[k]===expected.props[k]);
}
const neighbor=(at,offset)=>[at[0]+offset[0],at[1]+offset[1],at[2]+offset[2]];
const similar=(v,n)=>n.endsWith('_fence')?v.endsWith('_fence')&&(v==='nether_brick_fence')===(n==='nether_brick_fence'):
 n.endsWith('_wall')?v.endsWith('_wall'):/_(?:pane|bars)$/.test(v);
function solid(k){
 return !!k&&!empty(k)&&!C.thinDetail(k)&&!C.plantModel('mc:'+k)&&
  !/(?:_gate|_pane|_fence|_bars|_door|_trapdoor|_carpet|_bed|_wall|_stairs|_slab|_sign|_head|_skull|_banner|_candle|_torch|_bush|_button|_plate|_lantern|_sapling|_rod|_chest)$/.test(k)&&
  !/^(water|bubble_column|lava|structure_void|light|fire|snow|redstone_wire|lever|candle|lantern|torch|grass|chest|vine|ladder|rail|cobweb|iron_chain|chain)$/.test(k);
}
function connect(row,at,read){
 const {name,props:p,manual}=row;
 if(manual||!connectors(name))return p;
 if(name==='redstone_wire')return C.redstone.route(row,at,read);
 const around=(k,y=0)=>{
  const pos=neighbor(at,directions[k]);pos[1]+=y;
  return read(pos);
 };
 const adjacent=horizontal.map(k=>around(k)||'air'),names=adjacent.map(base),copy={...p};
 if(name.endsWith('_stairs')){
  const f=horizontal.indexOf(p.facing);
  for(const s of [0,2]){
   const q=parse(adjacent[(f+s)%4]);
   if(!q?.name.endsWith('_stairs')||q.props.half!==p.half)continue;
   const t=(horizontal.indexOf(q.props.facing)-f+4)%4;
   if(t%2===0)continue;
   const edge=parse(adjacent[(f+t+(s?0:2))%4]);
   if(edge?.name.endsWith('_stairs')&&edge.props.half===p.half&&edge.props.facing===p.facing)continue;
   copy.shape=(s?'inner_':'outer_')+(t===1?'right':'left');break;
  }
 }else if(/(?:^|_)rail$/.test(name)){
  const rail=n=>/(?:^|_)rail$/.test(n);
  const upper=horizontal.map(k=>rail(base(around(k,1))));
  const [n,e,s,w]=horizontal.map((k,i)=>rail(names[i])||upper[i]||rail(base(around(k,-1))));
  const t=upper.indexOf(true);
  if(t!==-1)copy.shape='ascending_'+horizontal[t];
  else if(e||w)copy.shape='east_west';
  if(name==='rail'&&n!==s&&e!==w)copy.shape=(n?'north':'south')+'_'+(e?'east':'west');

 }else{
  const wall=name.endsWith('_wall');
  for(const [i,k] of horizontal.entries()){
   const v=names[i],gate=v.endsWith('_fence_gate')&&horizontal.indexOf(parse(adjacent[i])?.props.facing)%2!==i%2;
   const link=name==='tripwire'?v==='tripwire'||v==='tripwire_hook':gate||similar(v,name)||solid(v);
   copy[k]=wall?(link?'low':'none'):String(link);
  }
  if(wall)copy.up=String(!(copy.north===copy.south&&copy.east===copy.west&&copy.north!==copy.east)||solid(base(around('up'))));
 }
 return copy;
}
C.blockStates={available,ids,fields,base,standard,hasShape,parse,encode,material,descriptor,fromPalette,connect,connectors,technical,
 empty,carrier,travel,setTravel,solid,invisible,mate,paired,neighbor,horizontal,directions};
})();
