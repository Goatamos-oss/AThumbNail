// Static, opt-in interaction with the editor's build volume. Only the
// sub-session draft changes. No game save is opened for writing here.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine,S=C.blockStates,F=C.buildField,B=C.buildBrush;
const msg=(z,e)=>C.i18n?.english?e:z;
const base=v=>S.base(v)||'air',same=(a,b)=>a.every((x,i)=>x===b[i]);
const plus=S.neighbor,id=F.key;
const point=({pos,ray},t)=>pos.map((n,i)=>n+ray[i]*t);
const speeds={wooden:2,stone:4,copper:5,iron:6,diamond:8,netherite:9,golden:12};
const durationFor=(name,item,s={})=>{
 const row=P.digValues.get(name)||P.digValues.get(name.replace(/^.*?_(?=planks$|log$|stairs$|fence$|slab$)/,'oak_'))||[1,'',''];
 const [hardness,tool,allowed]=row;
 if(hardness<0)return Infinity;
 if(!hardness)return 1;
 const held=item?.split('/').pop()||'none';
 const [tier,type]=held.split('_'),shears=held==='shears';
 const harvest=!allowed||allowed.split(' ').includes(held);
 let speed=tool&&type===tool?speeds[tier]||1:1;
 // Tool effectiveness and harvestability are separate. A stone pick can
 // chip obsidian, but the slower divisor still applies. See VoxelMC game.js.
 if(type==='sword'&&/(?:leaves|cactus|pumpkin|melon)$/.test(name))speed=1.5;
 if(shears&&name.endsWith('_wool'))speed=5;
 if(shears&&name.endsWith('_leaves')||name==='cobweb'&&(shears||type==='sword'))speed=15;
 if(s.underwater)speed/=5;
 if(s.grounded===false&&!s.flying)speed/=5;
 return Math.max(1,Math.ceil(hardness*(harvest?30:100)/speed-1e-8));
};
P.breakTicks=durationFor;
const face=(axis,sign)=>[['west','east'],['down','up'],['north','south']][axis][Number(sign>0)];
const options=(action,block,state)=>({action,anchor:'surface',plane:'auto',cut:'full',shape:'brush',thickness:1,block,state});
const lookDir=(ray,full=false)=>{
 const a=full&&Math.abs(ray[1])>Math.max(Math.abs(ray[0]),Math.abs(ray[2]))?1:Math.abs(ray[0])>Math.abs(ray[2])?0:2;
 return face(a,ray[a]);
};
const orient=(name,h)=>{
 const std=S.standard(name);
 if(!std)return name;
 const props={},dir=lookDir(h.vector.ray),outside=face(h.axis,h.sign);
 if('axis' in std)props.axis='xyz'[h.axis];
 if('face' in std)props.face=h.axis!==1?'wall':h.sign>0?'floor':'ceiling';
 if('facing' in std){
  const faceOut=h.axis!==1&&('face' in std||name.endsWith('ladder')||name.includes('wall_'));
  const invert=/piston$|dispenser|dropper|observer|_glazed_terracotta|furnace|chest|barrel|hopper|repeater|comparator/.test(name);
  const facing=lookDir(h.vector.ray,S.fields(name).facing.includes('up'));
  props.facing=faceOut?outside:invert?lookDir(S.directions[facing].map(n=>-n),true):dir;
 }
 const top=h.axis===1?h.sign<0:h.contact[1]-Math.floor(h.contact[1])>.5;
 if('half' in std&&['top','bottom'].includes(std.half))props.half=top?'top':'bottom';
 if(name.endsWith('_slab'))props.type=top?'top':'bottom';
 if('powered' in std)props.powered='false';
 if(name==='redstone_wire')props.power='0';
 return S.encode(name,props);
};
function setOpen(p,on,signal){
 const props={...p.props,open:String(on)};
 if(signal)props.powered=String(on);
 return S.encode(p.name,props,p.manual);
}
// Use the same static connections, slopes and routing as the builder.
const connectBatch=(field,batch,blocked)=>C.redstone.resolve(field,batch,blocked);
P.connectBlocks=connectBatch;
function useBatch(field,at,blocked){
 const row=S.parse(field.lookup(at));if(!row)return;
 const {name,props:p}=row;
 if(name==='lever'||name.endsWith('_button')){
  return connectBatch(field,[{at,value:S.encode(name,{...p,powered:String(p.powered!=='true')})}],blocked);
 }
 if('open' in p&&!/^iron_(trap)?door$/.test(name)){
  const on=p.open!=='true',batch=[{at,value:setOpen(row,on,false)}];
  const mate=S.mate(row);
  if(mate){
   const other=plus(at,mate.offset),part=S.parse(field.lookup(other));
   if(S.paired(part,mate))batch.push({at:other,value:setOpen(part,on,false)});
  }
  return batch;
 }
 let next;
 if(name==='repeater')next={delay:String(Number(p.delay)%4+1)};
 if(name==='comparator')next={mode:p.mode==='subtract'?'compare':'subtract'};
 if(name==='daylight_detector')next={inverted:String(p.inverted!=='true')};
 if(name==='note_block')next={note:String((Number(p.note)+1)%25)};
 if(name==='campfire'||name==='soul_campfire'||name.endsWith('candle'))next={lit:String(p.lit!=='true')};
 if(next)return [{at,value:S.encode(name,{...p,...next})}];
}
P.switchBlocks=useBatch;
const placement=(actor,role)=>{
 if(actor.uid)return null;
 for(const side of P.handOrder){
  // Do not consume an active main-hand use by placing an offhand block.
  if(side===P.offHand&&P.heldAction(actor).side===P.mainHand)return null;
  const k=actor[side]||'none',item=k.split('/').pop();
  const name=side===P.mainHand&&role.belt?.blocks?.[role.belt.index]||(
    k==='cube'?'grass_block':item==='redstone'?'redstone_wire':/^(water|lava)_bucket$/.test(item)?item.slice(0,-7):item);
  if((!k.startsWith('item/')&&!k.startsWith('block/')&&k!=='cube')||
   !S.available(name)||S.technical(name))continue;
  return {side,name};
 }
 return null;
};
P.interactions=({d,draft,current,available,original,terrain,changed,refreshTerrain})=>{
 const field=d.blocks.field;
 let action='off',dig=null,fx=null,time=0,nextHit=0,nextUse=0,pressed=false,rightDown=false;
 let changedWorld=false,count=0,warning='',notifiedAt=0;
 const props=()=>draft.stands.filter(p=>p.cut&&p.dim===field.dim&&
   C.sceneVisible({objects:d.objects,working:true},p.id));
 const here=()=>current().state,actor=()=>draft[current().bucket][current().slot];
 const labels=()=>draft.labels;
 const now=()=>performance.now();
 const alert=s=>{if(!s||warning===s&&now()-notifiedAt<1600)return;notifiedAt=now();warning=s;api.tell?.(s)};
 function reindex(){
  for(const r of available.values()){
   r.index=draft.stands.findIndex(p=>p.id===r.p.id);
   if(r.bucket==='labels')r.slot=labels().findIndex(a=>a.uid===r.p.id);
  }
 }
 function unlink(uid){
  const index=labels().findIndex(a=>a.uid===uid);
  if(index>=0)labels().splice(index,1);
  const k=draft.stands.findIndex(p=>p.id===uid);
  if(k>=0)draft.stands.splice(k,1);
  const n=draft.newIDs.indexOf(uid);
  if(n>=0)draft.newIDs.splice(n,1);
  delete d.objects[uid];
  reindex();changed();
 }
 function detach(cell,prop,keep=null){
  for(const uid of P.crackedOn(labels(),draft.stands,field.dim,cell,prop)){
   if(uid===keep)continue;
   if(uid===fx?.id)fx=dig=null;
   unlink(uid);
  }
 }
 const hits=P.makeHits({d,draft,current,unlink,reindex,changed,alert});
 function clear(){
  dig=null;
  if(fx){unlink(fx.id);fx=null}
 }
 function pin(){
  // Turning to direct a second actor keeps the first actor's debris.
  dig=fx=null;pressed=rightDown=false;nextUse=nextHit=0;
 }
 function paint(surface,level,tick){
  if(level&&!fx)detach(surface.target.cell,surface.target.prop);
  if(!fx&&(labels().length>=120||draft.stands.length>=C.stageCapacity)){
   alert(msg('图层已满，请腾出一层以显示挖掘特效。','Free one layer to display a mining effect.'));return;
  }
  const {label,stand}=P.hitFrame(surface,level,tick,fx?.label);
  if(fx){
   const i=labels().findIndex(o=>o.uid===fx.id),j=draft.stands.findIndex(p=>p.id===fx.id);
   if(i>=0&&j>=0){labels()[i]=label;draft.stands[j]=stand}else throw Error('The impact layer is missing');
  }else{
   labels().push(label);draft.stands.push(stand);draft.newIDs.push(label.uid);
  }
  fx={surface,id:label.uid,label,level,tick};changed();
 }
 function aim(sample=false,players=true){
  const playerOnly=!sample&&action==='off';
  if(playerOnly&&!draft.actors.some(a=>a.attackable!==false&&a.visible&&a.id!==current().p.id))return null;
  const s=here(),eye=s.pos.slice();eye[1]+=P.eyeHeight(actor(),s);
  const at=eye.map((v,i)=>v-d.data.origin[i]);
  const cam={...C.orbitCamera({at,distance:0,angle:E.aim(s,terrain().sign),
   elevation:s.pitch,shiftY:360,side:0,f:514,bank:0,eye:true,fly:false}),java:!!d.data.place};
  const vector=B.rayAt(field,cam,640,360);
  const hit=B.hit(field,vector,'erase',props(),action==='creative'?5:4.5);
  const target=hits.target(vector,Math.min(hit?.t??Infinity,action==='creative'?5:3),players);
  if(playerOnly)return target&&!target.mob.uid?target:null;
  if(target)return target;
  if(!hit)return null;
  if(hit.object){
   const label=labels().find(a=>a.uid===hit.object.id);
   if(!C.isStageBlock(label))return null;
   hit.material=label.resource.slice(6);
  }
  if(!hit.material||S.empty(hit.material))return null;
  return {...hit,cam,vector,contact:point(vector,hit.t),key:hit.object?'stand:'+hit.object.id:id(hit.cell)};
 }
 function blocked(at){
  // Never wall in a performer or overwrite a free-positioned prop.
  for(const role of available.values()){
   const {pos:[x,y,z],height,r,crouch}=role.state;
   if(x+r>at[0]+.001&&x-r<at[0]+.999&&z+r>at[2]+.001&&z-r<at[2]+.999&&
    y<at[1]+.999&&y+height*(crouch?.84:1)>at[1]+.001)return true;
  }
  return !!C.occupiedCell({id:'',dim:field.dim,at:[at[0]+.5,at[1],at[2]+.5],height:2,heading:180,cut:'full'},props());
 }
 function commit(batch){
  if(!batch?.length)return;
  d.blocks.warm?.();
  d.blocks.commit(batch,true);
  for(const {at} of batch)detach(at);
  changedWorld=true;count++;changed();
  // Also start a bake now. The existing field revision guard discards
  // intermediate results when several neighbouring edits arrive together.
  d.blocks.settle().catch(error=>alert(error.message));
  return true;
 }
 function candidate(h,mode,name){
  const what=options(mode,name,name&&orient(name,h));
  const target=mode==='erase'?{at:h.cell.slice(),source:h,axis:h.axis,sign:h.sign}:
   B.target(field,h.cam,640,360,what,props());
  if(!target||target.source?.t>(action==='creative'?5:4.5))return null;
  if(mode==='add'&&target.source?.cell&&!same(target.source.cell,h.cell||[]))return null;
  const result=B.candidates(field,{start:target,points:()=>[target.at]},what,props());
  if(!result.batch.length)alert(result.reason);
  return result.batch;
 }
 function remove(h){
  if(h.object){
   const uid=h.object.id;
   if(C.sceneLocked(d,uid))throw Error(msg('这个方块已锁定。','That block is locked.'));
   // Remove a prop only from the draft. Other characters stay frozen
   // at the original elevation, even if their support disappears.
   detach(null,uid);
   unlink(uid);
   for(let i=0;i<draft.stands.length;i++)if(draft.stands[i].on===uid){
    const copy={...draft.stands[i]};delete copy.on;delete copy.offset;draft.stands[i]=copy;
   }
   refreshTerrain();count++;return true;
  }
  const batch=candidate(h,'erase');
  if(!batch?.length)return false;
  return commit(connectBatch(field,batch,blocked));
 }
 function hitTarget(h,input){
  const s=here(),a=actor(),name=base(h.material),held=a.uid?'none':a[P.mainHand]||'none';
  if(h.object&&C.sceneLocked(d,h.object.id)){alert(msg('这个方块已锁定。','That block is locked.'));return}
  if(action==='creative'&&/(?:_sword|_spear|mace|trident)$/.test(held)){
   alert(msg('创造模式请用空手或工具破坏方块。','Use a free hand or a tool in Creative.'));return;
  }
  const underwater=terrain().material(s.pos[0],s.pos[1]+P.eyeHeight(a,s),s.pos[2])==='water';
  const duration=action==='creative'?1:durationFor(name,held,{grounded:s.grounded,flying:s.flying,underwater});
  if(!Number.isFinite(duration)){alert(msg('生存模式不能破坏此方块。','Unbreakable in Survival.'));return}
  if(!dig||dig.key!==h.key||dig.held!==held||dig.material!==h.material){
   clear();dig={key:h.key,held,material:h.material,progress:0,surface:P.hitPatch(d,h),contact:h.contact,age:0};
  }
  if(dig.contact.some((x,i)=>Math.abs(x-h.contact[i])>.15)){
   dig.surface=P.hitPatch(d,h);dig.contact=h.contact;
  }
  dig.progress=Math.min(1,dig.progress+1/duration);dig.age++;
  input.stroke='mine';input.attack=true;
  if(dig.progress>=1-1e-8){
   const surface=dig.surface;
   if(remove(h)){dig=null;paint(surface,0,0);nextHit=time+5;s.momentum=true}
   else clear();
  }else paint(dig.surface,1+Math.min(9,Math.floor(dig.progress*10)),dig.age);
 }
 function interact(h,input){
  if(!h||h.mob)return;
  let batch,side=P.mainHand,use='punch';
  if(h.cell&&!input.crouch)batch=useBatch(field,h.cell,blocked);
  if(!batch){
   const block=placement(actor(),current());
   if(!block)return;
   let {name}=block;side=block.side;
   if(name==='torch'||name==='redstone_torch'||name==='soul_torch'){
    if(h.axis===1&&h.sign<0)return;
    if(h.axis!==1)name=name.replace('torch','wall_torch');
   }
   batch=candidate(h,'add',name);
   if(!batch?.length)return;
   if(batch.some(({at})=>blocked(at))){
    alert(msg('这里会挡住角色或道具。','A character or prop is in the way.'));return;
   }
   batch=connectBatch(field,batch,blocked);
   use='place';
  }
  if(commit(batch)){
   nextUse=time+4;input.guard=false;input.attack=true;input.stroke=use;input.hand=side;
   if(dig)clear();
  }
 }
 function update(raw){
  const input={...raw},left=!!input.attack,right=!!input.useWorld;
  time++;
  try{
   if(fx&&!dig){
    if(fx.tick>=12)clear();else paint(fx.surface,0,fx.tick+1);
   }
   if(action==='off'){
    // Player contact is per actor. A swing can never mine or place a
    // block while environment interaction is disabled.
    if(left&&!pressed&&!right){
     const h=aim();
     if(h)hits.strike(h,input);
    }
    return input;
   }
   if(!left&&dig)clear();
   if(left&&!right){
    const h=aim();
    if(!h){if(dig)clear()}
    else if(h.mob){
     if(dig)clear();
     if(!pressed){hits.strike(h,input);nextHit=time+5}
    }else if(!pressed||time>=nextHit)hitTarget(h,input);
   }else if(right){
    if(dig)clear();
    const h=aim();
    if(!rightDown||time>=nextUse)interact(h,input);
    else input.guard=false;
   }
  }catch(e){
   if(dig)clear();alert(e.message);
  }finally{pressed=left;rightDown=right}
  return input;
 }
 function set(mode){
  if(!['off','survival','creative'].includes(mode)||action===mode)return;
  action=mode;if(action!=='off')d.blocks.warm?.();clear();pressed=rightDown=false;nextUse=nextHit=0;
 }
 function preview(percent=50){
  const h=aim(true);
  if(!h||h.mob){
   alert(msg('请在走位时先用准星对准方块，再定格。','Aim at a block before freezing.'));return false;
  }
  if(h.object&&C.sceneLocked(d,h.object.id)){
   alert(msg('这个方块已锁定。','That block is locked.'));return false;
  }
  const surface=P.hitPatch(d,h);
  if(!surface.boxes.length){
   alert(msg('此方块没有可贴裂纹的表面。','This block has no solid surface for cracks.'));return false;
  }
  const match=P.crackedOn(labels(),draft.stands,field.dim,h.cell,h.object?.id);
  const previous=labels().find(l=>match.has(l.uid));
  if(!previous&&!fx&&(labels().length>=120||draft.stands.length>=C.stageCapacity)){
   alert(msg('图层已满。','The layer limit has been reached.'));return false;
  }
  if(fx&&fx.id!==previous?.uid)pin();
  if(previous){
   fx={surface,id:previous.uid,label:previous};
   surface.noChips=previous.mineHit.noChips;
   percent=Math.max(1,(previous.mineHit.step-1)*10);
  }
  dig={key:h.key,held:actor()[P.mainHand]||'none',material:h.material,progress:0,surface,contact:h.contact,age:1};
  dig.progress=E.clamp(percent/100,.01,.99);
  paint(surface,1+Math.floor(dig.progress*10),1);return true;
 }
 function chips(show){
  if(!dig||!fx)return;
  dig.surface.noChips=!show;revise(dig.progress*100);
 }
 function revise(percent){
  if(!dig||!fx)return;
  dig.progress=E.clamp(percent/100,.01,.99);
  paint(dig.surface,Math.min(10,1+Math.floor(dig.progress*10)),dig.age);
 }
 function cancel(){
  if(changedWorld)d.blocks.restore(original.plan);
 }
 const api={hits,aim,unlink,shotRay(){const shapes=props();return (pos,ray,len)=>B.hit(field,{pos,ray},'erase',shapes,len)},update,pin,set,preview,chips,revise,clear,cancel,release(){pressed=rightDown=false},
  get mode(){return action},get progress(){return dig?Math.min(99,Math.max(1,Math.round(dig.progress*100))):0},
  get effect(){return fx?.label},get active(){return !!(fx||dig)},
  get changes(){return count},get pending(){return d.blocks.pending},
  settle:()=>d.blocks.settle()};
 return api;
};
})();
