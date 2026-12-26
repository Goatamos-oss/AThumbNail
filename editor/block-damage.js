// A mine hit is one normal, editable particle layer, anchored to a 3D stand.
// Its optional bounded local geometry follows that same stand on reload.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.blockDamage={};
const point=(a,len=3)=>Array.isArray(a)&&a.length===len&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=3);
const valid=d=>{
 const t=d.mineHit;
 return d.id==='particle-block'&&t&&!Array.isArray(t)&&Object.keys(t).every(k=>['step','noChips','cell','prop','material','offset','boxes','texture'].includes(k))&&
  Number.isInteger(t.step)&&t.step>=0&&t.step<=10&&
  (t.noChips==null||typeof t.noChips==='boolean')&&
  (t.cell==null||Array.isArray(t.cell)&&t.cell.length===3&&t.cell.every(v=>Number.isInteger(v)&&Math.abs(v)<=30000000))&&
  (t.prop==null||typeof t.prop==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(t.prop))&&
  (t.material==null||typeof t.material==='string'&&/^[a-z0-9_]{1,128}$/.test(t.material))&&
  point(t.offset)&&Array.isArray(t.boxes)&&t.boxes.length<=12&&
  t.boxes.every(b=>point(b,6)&&b.slice(0,3).every((m,i)=>m<b[i+3]))&&
  typeof t.texture==='string'&&/^block\/[a-z0-9_]{1,84}$/.test(t.texture);
};
P.valid=valid;
const tiles=new Map();
let version;
function crack(step){
 if(C.pack?.key!==version){tiles.clear();version=C.pack?.key}
 if(!tiles.has(step)){
  // Prefer the user's resource pack. The bundled fallback is an original
  // progressive pixel pattern and needs no additional downloads.
  const tex=C.tex('block/destroy_stage_'+(step-1));
  const size=tex?C.clamp(tex.width,16,96):16;
  const canvas=C.canvas(size,size),g=canvas.getContext('2d');
  if(tex?.image){
   g.imageSmoothingEnabled=false;g.drawImage(tex.image,0,0,size,size);
   const img=g.getImageData(0,0,size,size),p=img.data;
   for(let i=0;i<p.length;i+=4){
    const tone=(p[i]*.3+p[i+1]*.59+p[i+2]*.11);
    // Neutral grey on a multiplicative crack map leaves the surface intact.
    p[i]=p[i+1]=p[i+2]=tone<128?17:225;
    p[i+3]=Math.min(226,Math.abs(tone-128)*2)*p[i+3]/255;
   }
   g.putImageData(img,0,0);
  }else{
   const veins=[
    [1,7,8,'277667656645343'],[1,8,7,'1122221211'],[2,8,8,'334343234332'],
    [2,7,7,'87878776778'],[3,10,5,'89878787'],[4,5,10,'323431232'],[4,11,10,'11212132'],
    [5,5,5,'44546445'],[5,12,3,'2342343'],[6,3,12,'7878787'],
    [6,9,11,'76765545'],[7,4,4,'21212211'],[7,12,11,'5565555'],
    [8,6,8,'45545454'],[8,9,4,'6656545'],[9,12,7,'113311'],[9,7,12,'5656456']
   ];
   const dir={'1':[1,-1],'2':[1,0],'3':[1,1],'4':[0,1],'5':[-1,1],'6':[-1,0],'7':[-1,-1],'8':[0,-1],'9':[1,-1]};
   const ink=new Set();
   for(const [start,X,Y,s] of veins){
    if(step<start)continue;
    let x=X,y=Y;
    for(const k of s.slice(0,1+Math.ceil((step-start)*1.55))){
     if(x>=0&&x<16&&y>=0&&y<16)ink.add(x+16*y);
     x+=dir[k][0];y+=dir[k][1];
    }
   }
   for(const i of ink){
    const x=i%16,y=i>>4;
    if(!ink.has(i+16)&&(i*37%11)<6){g.fillStyle='rgba(238,228,194,.4)';g.fillRect(x,y+1,1,1)}
    g.fillStyle=(i*23%7)<3?'rgba(17,17,23,.89)':'rgba(31,26,28,.76)';g.fillRect(x,y,1,1);
   }
  }
  tiles.set(step,C.readPixels(canvas));
 }
 return tiles.get(step);
}
P.addFaces=(m,a,rotate)=>{
 const d=a.motes;
 if(!d.mineHit||!valid(d))return m;
 const {step,boxes,offset,noChips}=d.mineHit;
 if(step&&noChips)m.faces.length=0;
 const yaw=rotate(0,a.yaw),view=rotate(a.pitch,0,a.roll);
 const rot=p=>view(yaw(p)),model=p=>rot(p.map(v=>16*v));
 const shift=model(offset);
 for(const f of m.faces){
  for(const k of ['mote','p','p1','p2','p3'])f[k]=f[k].map((v,i)=>v+shift[i]);
 }
 const signs=[-1,1];
 if(step){
  const src=crack(step);
  for(const box of boxes)for(let face=0;face<3;face++)for(const sign of signs){
   const n=[0,0,0];n[face]=sign;
   const u=face===0?2:0,v=face===1?2:1;
   const vertex=(i,j)=>{
    const p=[0,0,0];
    p[face]=box[face+(sign>0?3:0)]+sign*.0035;
    p[u]=box[u+i*3];p[v]=box[v+(1-j)*3];return model(p);
   };
   const uv=[0,0,src.width,src.height];
   m.faces.push({p:vertex(0,0),p1:vertex(1,0),p2:vertex(0,1),p3:vertex(1,1),
    n:rot(n),src,uv,atlas:src.width,bb:true});
  }
 }
 m.all=m.faces.flatMap(f=>[f.p,f.p1,f.p2,f.p3]);
 if(!m.all.length)m.all.push([0,0,0]);
 return m;
};
const blockCentre=p=>[p.at[0],p.at[1]+(p.raise||0)+p.height*(p.cut==='upper'?.375:p.cut==='lower'?.125:.25),p.at[2]];
// Follow a scaled or rotated prop without creating a second draggable block.
P.follow=(prop,p)=>({...p,heading:prop.heading,at:blockCentre(prop),height:prop.height,raise:0});
function patch(d,hit){
 const p=hit.object,dim=C.sceneDimension(d.data);
 const size=p?p.height/2:1,half=p&&p.cut!=='full'?.25:.5;
 const centre=p?blockCentre(p):
  hit.cell.map(x=>x+.5);
 const heading=p?p.heading:180,axes=C.stageBasis({heading},!!d.data.place);
 const local=world=>axes.map(axis=>axis.reduce((s,v,i)=>s+v*(world[i]-centre[i])/size,0));
 const touch=hit.contact.map((x,i)=>x+(i===hit.axis?hit.sign*.075:0));
 const offset=local(touch).map(v=>C.clamp(v,-1,1));
 let boxes=[[-.5,-half,-.5,.5,half,.5]];
 if(!p){
  const v=d.data.world,i=v.cells[d.blocks.field.index(hit.cell)];
  // Preserve the actual bounds of a slab, stair, fence or trapdoor.
  if(!i||v.models[i]===1||v.models[i]===2||v.decals?.[i])boxes=[];
  else if(v.geometry?.[i]?.length){
   boxes=v.geometry[i].slice(0,12).flatMap(b=>{
    if(v.transforms?.[i]?.[v.geometry[i].indexOf(b)]||!b||b.length<6)return [];
    const lo=local(hit.cell.map((x,j)=>x+b[j])),hi=local(hit.cell.map((x,j)=>x+b[j+3]));
    const box=lo.map((x,j)=>Math.min(x,hi[j])).concat(lo.map((x,j)=>Math.max(x,hi[j])));
    return point(box,6)&&box.slice(0,3).every((x,j)=>box[j+3]>x+.005)?[box]:[];
   });
  }else if(/@(?:upper|lower)$/.test(hit.material))boxes[0][hit.material.endsWith('lower')?4:1]=0;
 }
 const name=C.blockStates.base(hit.material);
 const textures=[name,name+'_side',name+'_top',name==='grass_block'?'dirt':'',
  name.replace(/_stairs$|_slab$|_fence$/,'_planks'),'stone'];
 const texture='block/'+(textures.find(k=>k&&/^[a-z0-9_]{1,84}$/.test(k)&&C.tex('block/'+k))||'stone');
 const particleBlock=C.particleAssets.includes(texture)?texture:'block/stone';
 const seed=centre.reduce((s,x)=>((s*73)^Math.floor(x*47))>>>0,137)%10000;
 const target=p?{prop:p.id}:{cell:hit.cell.slice()};
 return {centre,dim,heading,height:2*size,offset,boxes,texture,particleBlock,seed,target:{...target,material:name}};
}
// Crack ownership survives camera changes, project reloads and undo.
P.crackedOn=(labels,stands,dim,cell,prop)=>{
 const ids=new Set();
 for(const l of labels){
  const h=l.mineHit;if(!h?.step)continue;
  const p=stands.find(s=>s.id===l.uid);if(!p||p.dim!==dim)continue;
  if(prop?h.prop===prop:!h.prop&&cell&&cell.every((v,i)=>h.cell?v===h.cell[i]:Math.abs(p.at[i]-v-.5)<.001))ids.add(l.uid);
 }
 return ids;
};
P.dropCracks=(d,changes)=>{
 if(!d.draft?.labels?.some(a=>a.mineHit?.step))return;
 const removed=new Set();
 const cells=new Set(changes.filter(e=>e.at).map(e=>e.at.join(',')));
 const props=new Set(changes.map(e=>e.prop).filter(Boolean));
 for(const l of d.draft.labels){
  const m=l.mineHit;if(!m?.step)continue;
  const p=d.stands.find(x=>x.id===l.uid);if(!p||p.dim!==C.sceneDimension(d.data))continue;
  const cell=m.cell||p.at.map(x=>Math.round(x-.5));
  if(m.prop?props.has(m.prop):cells.has(cell.join(',')))removed.add(l.uid);
 }
 if(!removed.size)return;
 d.draft.labels=d.draft.labels.filter(l=>!removed.has(l.uid));
 d.stands=d.stands.filter(s=>!removed.has(s.id));
 d.newIDs=d.newIDs.filter(id=>!removed.has(id));
 for(const uid of removed){delete d.objects[uid];d.solo?.delete(uid)}
 C.layers.prune(d.draft);
};
P.hitPatch=patch;
P.hitFrame=(surface,step,tick,previous)=>{
 const burst=!step;
 const {seed,offset,boxes,texture,particleBlock}=surface;
 const label=previous?{...previous}:C.labelLayer('particle-block');
 Object.assign(label,{particleBlock,particleShape:'burst',particleStagger:burst?23:44,
  particleSeed:seed,particleSize:burst?.132:.09,particleSpread:burst?1.01:.44,
  particleCount:burst?42:12,particleFrame:burst?Math.min(20,7+tick):5+tick%6,
  particleLift:burst?.37:.34,particleGravity:burst?.73:.42,particleDuration:20,
  particleFade:burst?91:25,particleGlow:0,particleSpin:0,
  mineHit:{step,texture,boxes:burst?[]:boxes,offset:burst?[0,0,0]:offset,
   ...burst?{}:{...surface.target,noChips:!!surface.noChips}}});
 if(!C.particleValid(label))throw Error('Invalid impact geometry');
 return {label,stand:{id:label.uid,dim:surface.dim,height:surface.height,heading:surface.heading,at:surface.centre.slice()}};
};
// Applying a stage twice edits the same layer. Keep any custom particle
// settings the author already made instead of resetting the emitter.
P.stamp=(d,source,step,chips)=>{
 const en=C.i18n.english,prop=source.object?.id;
 const error=(zh,english)=>{throw Error(en?english:zh)};
 const h={...source};
 if(prop)h.material=d.draft.labels.find(l=>l.uid===prop)?.resource?.slice(6);
 const match=P.crackedOn(d.draft.labels,d.stands,C.sceneDimension(d.data),h.cell,prop);
 const old=d.draft.labels.find(l=>match.has(l.uid));
 if((prop&&C.sceneLocked(d,prop))||(old&&C.sceneLocked(d,old.uid)))error('先解锁方块或裂纹图层','Unlock the block or crack layer first');
 if(!step){
  if(!old)error('这个方块没有裂纹','There are no cracks on this block');
  P.dropCracks(d,[prop?{prop}:{at:h.cell}]);return null;
 }
 if(!old&&(d.draft.labels.length>=120||d.stands.length>=C.stageCapacity))error('图层已满','Layer limit reached');
 if(!h.material||(!prop&&d.blocks.pending))error('请等方块更新后再试','Wait for the block update to finish');
 const surface=patch(d,h);
 if(!surface.boxes.length)error('这里没有可贴裂纹的表面','This shape has no solid face for cracks');
 surface.noChips=!chips;
 const {label,stand}=P.hitFrame(surface,step,0,old);
 if(old){
  old.mineHit={...label.mineHit,texture:old.mineHit.texture};
  Object.assign(d.stands.find(p=>p.id===old.uid),stand);
 }else{
  d.draft.labels.push(label);d.stands.push(stand);d.newIDs.push(label.uid);
 }
 return label.uid;
};
})();
