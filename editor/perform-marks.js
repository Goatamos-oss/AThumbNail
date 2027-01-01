// Fit a still painter's ribbon through past, projected weapon-tip positions.
// The output is a small set of ordinary, editable effects in canvas space.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z,rad=Math.PI/180;
const wrap=a=>((a+540)%360+360)%360-180;
const ids=['blade-glint','light-trail','orb','motion-07','dust-23','motion-10','dust-03'];
P.stillFX=f=>!!f.bind&&f.directMark===true&&ids.includes(f.id);
const len=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)/rad;
function fit(pts){
 const last=pts.at(-1);
 let i=pts.length-2,largest=0,a;
 // A late recovery can double back through the same arc. Cut the trace
 // at the turning point, otherwise two arcs become a straight line.
 for(;i>=0;i--){
  const d=len(pts[i],last);
  if(!Number.isFinite(d)||d>2200||d+8<largest*.92)break;
  if(d>largest){a=i;largest=d}
 }
 if(largest<24)return null;
 const p=pts[a],k=angle(p,last),c=Math.cos(k*rad),s=Math.sin(k*rad);
 let numerator=0,denominator=0;
 for(const q of pts.slice(a+1,-1)){
  const x=q.x-p.x,y=q.y-p.y,u=(x*c+y*s)/largest;if(u<=0||u>=1)continue;
  const weight=4*u*(1-u);
  numerator+=weight*(y*c-x*s);denominator+=weight*weight;
 }
 const width=largest/.90;
 const sag=denominator>.002?numerator/denominator:0;
 return {angle:k,bend:C.clamp(100*sag/(width*.227),-100,100),size:width,count:pts.length-a};
}
P.fitArc=fit;
P.makeMarks=({d,draft,current,output,blocking,moments,previous,canEdit,dirty,draw})=>{
 const initial=d.draft.fx;
 const slot=(side,k)=>current().p.id+'/'+side+'/'+k;
 const rows=new Map();
 const save=()=>({layers:d.draft.fx,rows:[...rows]});
 const restore=v=>{d.draft.fx=v.layers;rows.clear();for(const [key,value] of v.rows)rows.set(key,value)};
 const undo={save,restore};
 const options={side:'right',color:'#87dfff',size:100,power:88,rotation:0,bend:0,behind:false};
 const check=()=>{
  if(!canEdit())throw Error(t('先定格，再加特效。','Freeze the pose first.'));
  if(current().source.uid)throw Error(t('请先选择玩家。','Select a player first.'));
 };
 function measure(side,kind){
  const r=current(),s=r.state,p=draft.stands[r.index],actor=draft.actors[r.slot];
  const cam={...C.orbitCamera(output.opt),java:!!d.data.place};
  const v={cam,origin:d.data.origin,dimension:p.dim};
  const joint=(actor,p,name)=>{
   const world=C.stageAttachment({actors:[actor],labels:[]},{...v,stage:[p]},p.id,name);
   if(!world)return null;
   const q=C.projectPoint(cam,world.map((n,i)=>n-v.origin[i]));
   return q.forward>.1&&Number.isFinite(q.x+q.y)?q:null;
  };
  const anchor=kind==='dust'?'feet':kind==='orb'||!actor[side]||actor[side]==='none'?side:side+'Tip';
  const tip=joint(actor,p,anchor),hand=joint(actor,p,side),root=joint(actor,p,'center');
  if(!tip||!hand||!root)throw Error(t('请先把角色放到镜头前。','Frame the actor before adding a light.'));
  const scale=C.clamp(p.height*cam.f/root.forward,96,1350);
  const k=len(hand,tip)>6?angle(hand,tip):angle(root,hand);
  const path=[];
  if(kind==='slash'||kind==='rush'){
   for(const old of moments.trail(7)){
    const a=previous(old);
    const hit=joint(a.actor,a.at,anchor);if(hit)path.push(hit);
   }
  }
  const arc=path.length?fit([...path,tip]):null;
  return {anchor,scale,k,arc};
 }
 function generate(kind,o,m){
  const {side,power,size,rotation,color,behind,bend}=o,bind=current().p.id;
  const {anchor,scale,k,arc}=m,left=side==='left';
  const layer=(id,width,deg,opacity,extras={})=>C.fxLayer(id,{x:0,y:0,bind,anchor,directMark:true,
   width:Math.round(C.clamp(width*size/100,28,3500)),opacity:Math.round(power*opacity),
   angle:Math.round(wrap(deg+rotation)),behind,color,...extras});
  const flare=(gain=1)=>layer('blade-glint',C.clamp(scale*.81,225,820),k+90,gain,{streak:73,glare:83,refraction:11});
  if(kind==='shine')return [flare()];
  if(kind==='orb')return [layer('orb',C.clamp(scale*.73,185,618),0,1)];
  if(kind==='dust')return [layer('motion-07',scale*1.21,0,.95),layer('dust-23',scale*1.15,0,.9)];
  if(kind==='impact')return [layer('motion-10',scale*.68,k,1),layer('dust-03',scale*.93,k,.86),flare(.83)];
  const rush=kind==='rush',formula=rush?C.trailRecipes.sprint:C.trailRecipes.sweep;
  const base=arc?arc.bend:rush?0:left?64:-64;
  return [layer('light-trail',arc?.size||scale*(rush?1.29:.94),arc?.angle??k+(rush?0:left?43:-43),1,
   {...formula,trailBend:Math.round(C.clamp(base+bend,-100,100))}),flare(rush?.41:.78)];
 }
 function replace(kind,side,o,fields,label=''){
  const key=slot(side,kind),old=rows.get(key);
  const add=fields?generate(kind,o,fields):[];
  const all=d.draft.fx||[];
  if(!old&&!add.length)return false;
  const without=all.filter(f=>!old?.ids.includes(f.uid));
  if(without.length+add.length>C.effectLimit)throw Error(t('效果图层已满，请先移除部分效果。','Effect layer limit reached.'));
  const at=old?all.findIndex(f=>f.uid===old.ids[0]):-1;
  for(const [i,layer] of add.entries())if(old?.ids[i])layer.uid=old.ids[i];
  without.splice(at<0?without.length:at,0,...add);
  return blocking.edit(label,()=>{
   d.draft.fx=without;
   if(fields)rows.set(key,{ids:add.map(a=>a.uid),config:{...o},measure:fields});else rows.delete(key);
   dirty();draw();
  },[],false,undo);
 }
 function place(kind,o,field=''){
  check();const val={...options,...o},key=slot(val.side,kind);
  const row=rows.get(key);
  const data=field&&row?row.measure:measure(val.side,kind);
  return replace(kind,val.side,val,data,field?'brush-'+key+'-'+field:'');
 }
 return {place,options,at:(side,k)=>rows.get(slot(side,k)),
  remove(kind,side){check();return replace(kind,side,null,null)},
  cancel(){d.draft.fx=initial}};
};
})();
