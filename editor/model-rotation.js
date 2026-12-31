/* Rotate an imported object around its stand. The rings live on the editor
   overlay only. Angles are stored on the same stand/layer as the sliders. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$}=A,rad=Math.PI/180;
const L=(zh,en)=>C.i18n.english?en:zh;
const keys=['stand-pitch','stand-heading','stand-model-roll'];
const colors=['#ff747e','#68e5ad','#75acff'];
const signed=n=>n>180||n< -180?((n+180)%360+360)%360-180:n;
const round=n=>+n.toFixed(1);
const boneKeys=['stand-bone-x','stand-bone-y','stand-bone-z'];
const axisNames=()=>[L('俯仰','Pitch'),L('朝向','Heading'),L('侧倾','Roll')];
const help=()=>L('左右拖动数值，单击输入。Shift 微调，Ctrl 吸附 15°，Esc 取消拖动。','Drag a value or click to type. Shift for fine control, Ctrl for 15° steps, Esc to cancel a drag.');
// Use the same posed faces as the viewport. Only do this work on a tap,
// never on mousemove. An unbound front face also occludes bones behind it.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function influence(face,u,v){
 const weights=face.rigWeights;
 if(!weights)return face.rigBone??-1;
 const sum=new Map(),blend=[1-u-v,u,v];
 for(let j=0;j<3;j++){
  const w=weights[j];
  for(let k=0;k<w.length;k+=2)sum.set(w[k],(sum.get(w[k])||0)+w[k+1]*blend[j]);
 }
 let max=0,index=face.rigBone??-1;
 for(const [i,t] of sum)if(t>max){max=t;index=i}
 return index;
}
C.pickModelBone=(a,p,cam,offset,[x,y])=>{
 const mob=a&&Object.hasOwn(C.mobs,a.id);
 if(!mob&&!a?.cuboids?.rig||!p||!cam)return -1;
 const at=sub(p.at,offset);at[1]+=p.raise||0;
 if(a.angle){
  const q=C.projectPoint(cam,at),dx=x-q.x,dy=y-q.y,r=a.angle*rad;
  x=q.x+dx*Math.cos(r)+dy*Math.sin(r);y=q.y+dy*Math.cos(r)-dx*Math.sin(r);
 }
 const subject=C.navigationSubject(a,p);
 if(!subject)return -1;
 const {faces,origin}=C.navigationModel(mob?{...subject,paintScan:true}:subject);
 const basis=C.stageBasis(p,cam.java),local=v=>basis.map(axis=>dot(v,axis)*32/p.height);
 const eye=local(sub(cam.pos,at)).map((n,i)=>n+origin[i]);
 const ray=local(sub(C.unprojectPoint(cam,x,y,1),cam.pos));
 let best=Infinity,hit=-1;
 for(const f of faces){
  const denom=dot(f.n,ray);
  if(denom>=-1e-9)continue;
  const delta=sub(eye,f.p),t=-dot(f.n,delta)/denom;
  if(t<.04||t>=best)continue;
  const h=delta.map((n,i)=>n+t*ray[i]),s=sub(f.p1,f.p),r=sub(f.p2,f.p);
  const A=dot(s,s),B=dot(r,r),D=dot(s,r),det=A*B-D*D;
  if(det<1e-12)continue;
  const U=dot(s,h),V=dot(r,h),u=(B*U-D*V)/det,v=(A*V-D*U)/det;
  if(u<0||u>1||v<0||v>1||f.triangle&&u+v>1)continue;
  const {src,triUV:m,uv}=f,k=f.repeat?1:src.width/(f.atlas||64);
  const ix=Math.floor(k*(m?m[0]+u*m[2]+v*m[4]:uv[0]+uv[2]*C.clamp(u,.000001,.999999)));
  const iy=Math.floor(k*(m?m[1]+u*m[3]+v*m[5]:uv[1]+uv[3]*C.clamp(v,.000001,.999999)));
  if(ix<0||iy<0||ix>=src.width||iy>=src.height||src.p[(iy*src.width+ix)*4+3]<12)continue;
  best=t;hit=mob?f.jointKey??-1:influence(f,u,v);
 }
 return mob||a.cuboids.rig.bones[hit]?hit:-1;
};
C.modelRotation=(d,{on,view,active,project,live,draw,controls,status,shift,openOrientation})=>{
 const lens=$('lens');
 let segments=[],nodes=[],drag=null,rings=true,hot=-1,owner='',bone=-1,query='';
 const joint=a=>a.cuboids?.rig?.bones[bone];
 const slots=a=>joint(a)?boneKeys:keys;
 const angles=(p,a)=>joint(a)?.angles||[p.tilt||0,signed(p.heading),-a.modelRoll||0].map(round);
 function pick(xy){
  const pair=active();
  if(!pair||!xy)return false;
  const i=C.pickModelBone(pair.a,pair.p,d.frame?.cam,d.data.origin,xy);
  if(i<0)return false;
  openOrientation();choose(i);
  status(L('骨骼 · ','Bone · ')+joint(pair.a).name+L('   拖动彩环旋转 · Esc 返回整个模型','   Drag rings to rotate · Esc for object'));
  return true;
 }
 function choose(i){
  if(!active()||drag)return;
  d.history.flush();bone=i;query='';hot=-1;rings=true;
  const keep=A.keepDesk(lens.closest('.space-inspector'));
  controls();keep();d.staging.paint();
  const list=lens.querySelector('.model-bone-list'),row=list?.querySelector('[aria-pressed=true]');
  if(row)list.scrollTop=row.offsetTop-(list.clientHeight-row.offsetHeight)/2;
 }
 function branchList(a){
  const depth=[];
  return a.cuboids.rig.bones.map(({name,parent,angles},i)=>{
   const level=depth[i]=parent<0?0:depth[parent]+1;
   return '<button type="button" data-joint="'+i+'" class="model-joint'+(angles.some(Boolean)?' adjusted':'')+'" aria-pressed="'+(i===bone)+
    '" style="--level:'+Math.min(level,9)+'" title="'+A.esc(name)+'">'+
    '<span aria-hidden="true">'+(parent<0?'◇':'└')+'</span><span class="cut">'+A.esc(name)+'</span></button>';
  }).join('');
 }
 function bonePanel(a){
  const rig=a.cuboids.rig;
  if(!rig)return a.cuboids.bb?'<button type="button" class="wide" id="model-relink" title="Blockbench · GLB · glTF · FBX">'+L('从原模型补回骨骼','Restore bones from source')+'</button>':'';
  return '<div class="model-target"><button type="button" data-joint="-1" aria-pressed="'+(bone<0)+'">'+L('整个模型','Object')+'</button>'+
   '<button type="button" id="model-bones" aria-pressed="'+(bone>=0)+'">'+L('骨骼','Bones')+' · '+rig.bones.length+'</button></div>'+
   (bone<0?'':'<div class="bone-filter"><input type="search" id="bone-filter" placeholder="'+L('搜索骨骼名称','Find a bone')+
   '" value="'+A.esc(query)+'"><button id="bones-reset" type="button">'+L('重置骨架','Reset pose')+'</button></div>'+
   '<div class="model-bone-list">'+branchList(a)+'</div>');
 }
 function filter(){
  const list=lens.querySelector('.model-bone-list');if(!list)return;
  const term=query.trim().toLowerCase();
  for(const el of list.children)el.hidden=!!term&&!el.title.toLowerCase().includes(term);
 }
 on(lens,'input',e=>{if(e.target.id==='bone-filter'){query=e.target.value;filter()}});
 on(lens,'click',e=>{
  const btn=e.target.closest('button');
  if(!btn||btn.disabled)return;
  if(btn.dataset.joint!==undefined)choose(+btn.dataset.joint);
  if(btn.id==='model-bones')choose(bone<0?0:bone);
  if(btn.id==='model-relink'&&active()){
   const a=active().a;
   A.pick('.bbmodel,.glb,.gltf,.fbx,.bin,.png,.jpg,.jpeg,.webp',files=>relink(a,files),{multiple:true});
  }
 });
 // An older project has only the flattened mesh. Match the original
 // geometry in order and restore only the joints, leaving UV edits intact.
 async function relink(a,files){
  try{
   const file=files.find(f=>/\.(bbmodel|glb|gltf|fbx)$/i.test(f.name));
   if(!file)throw Error(L('请选原始模型和所需附件','Select the original model and its dependencies'));
   const load=/\.bbmodel$/i.test(file.name)?C.readBlockbench:C.readMeshModel;
   const pack=await load(file,files.filter(f=>f!==file));
   const src=C.blockbenchAsset(pack).cuboids;
   if(!src.rig)throw Error(L('没有读到可编辑的骨骼，请检查源文件的分组或蒙皮','No editable groups or skinning in this source file'));
   const shape=c=>JSON.stringify([c.blocks.map(b=>b.slice(0,5)),c.triangles.map(t=>t.slice(0,9))]);
   if(shape(a.cuboids)!==shape(src))throw Error(L('几何形状或姿势不匹配，已保留原模型','Shape or pose mismatch. Original kept.'));
   if(active()?.a!==a||a.cuboids.rig)return;
   d.history.flush();a.cuboids.rig=src.rig;choose(0);draw();
  }catch(e){A.warn(e)}
 }

 const panel=(p,a)=>{
  if(owner!==a.uid||!joint(a)){owner=a.uid;bone=-1;query=''}
  const names=axisNames(),caption=joint(a)?A.esc(joint(a).name):L('模型旋转','Model rotation');
  return '<div class="model-turn">'+bonePanel(a)+'<div class="model-turn-head"><strong class="cut" title="'+caption+'">'+caption+' <small>°</small></strong>'+
   '<button type="button" id="model-rings" aria-pressed="'+rings+'" title="'+L('显示或隐藏画面旋转环','Toggle rotation rings')+'">'+L('旋转环','Rings')+'</button>'+
   '<button type="button" id="model-zero">'+L('归零','Reset')+'</button></div>'+
   '<div class="model-axes" title="'+help()+'">'+angles(p,a).map((n,i)=>{
    const attr=' step="0.1" data-camera="'+slots(a)[i]+'" aria-label="'+'XYZ'[i]+' · '+names[i]+' (°)" value="'+n+'"';
    return '<div class="slide" data-axis="'+i+'" style="--axis:'+colors[i]+'"><div class="row"><span>'+'XYZ'[i]+'</span>'+
     '<input type="number" min="'+(i===1&&bone<0?-360:-180)+'" max="'+(i===1&&bone<0?360:180)+'"'+attr+'></div>'+
     '<input type="range" min="-180" max="180"'+attr+' style="--pct:'+A.pct(n,-180,180)+'"><small>'+names[i]+'</small></div>';
   }).join('')+'</div><small class="model-turn-help">'+(a.cuboids.rig?
    L('点肢体选骨骼 · 拖彩环旋转 · Esc 选回整体','Pick a limb · Drag rings to rotate · Esc for object'):
    L('拖数值或彩环旋转 · Shift 微调','Drag values or rings · Shift for precision'))+'</small></div>';
 };
 const setHot=i=>{
  if(i===hot)return;
  hot=i;
  for(const el of lens.querySelectorAll('.model-axes .slide'))el.classList.toggle('turning',+el.dataset.axis===hot);
 };
 const sync=(el,n)=>{
  el.value=String(n);A.synchronise(el,n);
 };
 const field=i=>lens.querySelector('[data-axis="'+i+'"] input[type=number]');
 function paint(g,cam){
  segments=[];nodes=[];
  const pair=rings&&active();if(!pair)return;
  const {p,a}=pair,at=p.at.slice();at[1]+=p.raise||0;
  // Y is the world vertical. Z follows the heading. X follows both
  // heading and bank. These are the derivatives of the rig's Y·Z·X pose.
  const [x,y,z]=C.stageBasis(p,cam.java),r=(a.modelRoll||0)*rad;
  const bankY=y.map((v,i)=>v*Math.cos(r)-x[i]*Math.sin(r));
  let planes=[[bankY,z],[z,x.map(v=>v*(cam.java?1:-1))],[x,[0,-1,0]]];
  const px=1280/Math.max(1,view.clientWidth),studio=d.id==='pose-grid';
  const size=joint(a)&&studio?Math.min(112,66*px):Math.min(74,48*px);
  let center=at,axes;
  if(joint(a)){
   const rig=a.cuboids.rig,frames=C.modelFrames(rig),t=(p.tilt||0)*rad;
   const rotate=([u,v,w])=>{
    if(a.flip)u=-u;
    const h=v*Math.cos(t)-w*Math.sin(t),d=v*Math.sin(t)+w*Math.cos(t);
    const left=u*Math.cos(r)-h*Math.sin(r),up=h*Math.cos(r)+u*Math.sin(r);
    return x.map((n,i)=>n*left+y[i]*up+z[i]*d);
   };
   const origin=([u,v,w])=>rotate([u-8,v-8-rig.base,w-8]).map((n,i)=>at[i]+n*p.height/32);
   center=origin(frames[bone].point);
   const [X,Y,Z]=frames[bone].world.map(rotate);
   axes=[X,Y,Z];
   const [,yaw,roll]=joint(a).angles.map(v=>v*rad);
   const U=X.map((q,i)=>q*Math.cos(roll)-Y[i]*Math.sin(roll));
   const V=X.map((q,i)=>q*Math.sin(roll)+Y[i]*Math.cos(roll));
   planes=[[V,Z.map((q,i)=>q*Math.cos(yaw)+U[i]*Math.sin(yaw))],[Z,U],[X,Y.map(n=>-n)]];
   g.save();g.lineWidth=1.35*px;
   for(let i=0;i<frames.length;i++){
    const pos=project(origin(frames[i].point),cam),parent=nodes[rig.bones[i].parent];
    nodes.push({...pos,i,px});
    if(pos.forward<=.04)continue;
    if(parent?.forward>.04){
     g.beginPath();g.moveTo(parent.x,parent.y);g.lineTo(pos.x,pos.y);
     g.strokeStyle='#071625a0';g.lineWidth=2.7*px;g.stroke();
     g.strokeStyle=bone===i?'#ffd284':'#ffffffbc';g.lineWidth=1.15*px;g.stroke();
    }
   }
   for(const pos of nodes)if(pos.forward>.04&&pos.i!==bone){
    g.beginPath();g.arc(pos.x,pos.y,3.6*px,0,2*Math.PI);g.fillStyle='#182d48';g.fill();g.strokeStyle='#eef6ff';g.stroke();
   }
   g.restore();
  }
  const q=project(center,cam);
  if(q.forward<=.04||q.x<0||q.y<0||q.x>1280||q.y>720)return;
  const scale=q.forward*size/cam.f;

  g.save();g.lineCap='round';g.lineJoin='round';
  for(let front=0;front<2;front++)for(let i=0;i<3;i++){
   const [u,v]=planes[i];let prev;
   g.beginPath();
   for(let k=0;k<=80;k++){
    const t=k*Math.PI/40,c=Math.cos(t),s=Math.sin(t);
    const pt=project(center.map((n,j)=>n+scale*(u[j]*c+v[j]*s)),cam);
    if(prev&&pt.forward>.02&&prev.forward>.02&&+(pt.forward+prev.forward<=q.forward*2)===front){
     g.moveTo(prev.x,prev.y);g.lineTo(pt.x,pt.y);
     segments.push({i,x:prev.x,y:prev.y,u:pt.x-prev.x,v:pt.y-prev.y,px,size});
    }
    prev=pt;
   }
   const width=(hot===i?3.4:2)*px;
   g.globalAlpha=front?.98:.45;g.lineWidth=width+2*px;g.strokeStyle='#0a111d';g.stroke();
   g.lineWidth=width;g.strokeStyle=colors[i];g.stroke();
  }
  g.globalAlpha=1;
  if(axes){
   g.font='bold '+9*px+'px system-ui';g.textAlign='center';g.textBaseline='middle';
   for(const [i,axis] of axes.entries()){
    const end=project(center.map((n,j)=>n+scale*.68*axis[j]),cam),dx=end.x-q.x,dy=end.y-q.y;
    const dist=Math.hypot(dx,dy);
    if(end.forward<.04||dist<15*px)continue;
    g.save();g.translate(q.x,q.y);g.rotate(Math.atan2(dy,dx));
    g.beginPath();g.moveTo(0,0);g.lineTo(dist-9*px,0);
    g.lineWidth=3.5*px;g.strokeStyle='#101925cc';g.stroke();
    g.lineWidth=1.9*px;g.strokeStyle=colors[i];g.stroke();
    g.beginPath();g.moveTo(dist-6*px,0);g.lineTo(dist-13*px,3*px);g.lineTo(dist-13*px,-3*px);
    g.fillStyle=colors[i];g.fill();g.restore();
    g.beginPath();g.arc(end.x,end.y,6*px,0,Math.PI*2);
    g.fillStyle=colors[i];g.fill();g.fillStyle='#101925';g.fillText('XYZ'[i],end.x,end.y);
   }
  }
  g.beginPath();g.arc(q.x,q.y,4*px,0,Math.PI*2);
  g.lineWidth=1.4*px;g.strokeStyle='#101925';g.stroke();g.fillStyle='#ffe3a0';g.fill();g.restore();
 }
 function hit([x,y]){
  let best=6,out=null;
  for(const s of segments){
   const dx=x-s.x,dy=y-s.y,k=s.u*s.u+s.v*s.v;if(k<.01)continue;
   const t=C.clamp((dx*s.u+dy*s.v)/k,0,1);
   const dist=Math.hypot(dx-t*s.u,dy-t*s.v)/s.px;
   if(dist<best){out=s;best=dist}
  }
  if(out)return out;
  for(const node of nodes)if(node.forward>.04&&node.i!==bone&&Math.hypot(node.x-x,node.y-y)<7*node.px)return {node:node.i};
 }
 function start(e,el,segment){
  const pair=active();
  if(!el||!pair||el.disabled||drag||e.button!==0||!e.isPrimary)return;
  const axis=slots(pair.a).indexOf(el.dataset.camera),coord=el.dataset.coord;
  const target=segment?view:el.closest('.slide,.stage-coords label');
  d.nav.release();d.history.flush();
  drag={...pair,el,target,axis,coord,pointer:e.pointerId,x:e.clientX,y:e.clientY,
   segment,from:el.valueAsNumber,stands:structuredClone(d.stands),roll:pair.a.modelRoll,angles:joint(pair.a)?.angles.slice()};
  if(!Number.isFinite(drag.from)){drag=null;return}
  e.preventDefault();e.stopImmediatePropagation();target.setPointerCapture(e.pointerId);
  if(segment)view.focus({preventScroll:true});
  setHot(axis);
 }
 function move(e){
  const s=drag;if(!s||s.pointer!==e.pointerId)return;
  if(active()?.p!==s.p||!s.el.isConnected){finish(true);return}
  const dx=e.clientX-s.x,dy=e.clientY-s.y;
  if(!s.moving&&Math.hypot(dx,dy)<3)return;
  s.moving=true;e.preventDefault();e.stopImmediatePropagation();
  const ring=s.segment;
  const delta=ring?(dx*ring.u+dy*ring.v)*ring.px/(ring.size*rad*Math.hypot(ring.u,ring.v)):dx;
  let n=s.from+delta*(e.shiftKey?.1:1)*(s.axis>=0?1:+s.el.step);
  if(s.axis>=0){
   n=round(signed(e.ctrlKey||e.metaKey?Math.round(n/15)*15:n));
  }
  if(s.coord!=null){
   n=+C.clamp(n,-59999999,59999999).toFixed(3);
   const vec=[0,0,0];vec[s.coord]=n-s.from;
   shift(vec,s.stands);
  }else{
   n=C.clamp(+n.toFixed(3),+s.el.min,+s.el.max);
   d.staging.set(s.el.dataset.camera,n);
  }
  sync(s.el,n);live();
  if(s.axis>=0)status('XYZ'[s.axis]+'   '+n+'°  ·  '+L('Shift 微调 · Ctrl 吸附 · Esc 取消','Shift fine · Ctrl snap · Esc cancel'));
 }
 function finish(cancel){
  const s=drag;if(!s)return;
  drag=null;setHot(-1);
  if(s.target.hasPointerCapture(s.pointer))s.target.releasePointerCapture(s.pointer);
  if(!s.moving){
   if(!cancel&&!s.segment){s.el.focus({preventScroll:true});s.el.select()}
   if(!cancel&&s.segment?.tap)pick(s.segment.tap);
   return;
  }
  if(cancel){
   if(d.stands.includes(s.p))d.stands=s.stands;
   s.a.modelRoll=s.roll;if(s.angles&&joint(s.a))joint(s.a).angles=s.angles;
  }
  view.style.cursor='';
  controls();draw();d.history.flush();view.focus({preventScroll:true});
  status(cancel?L('已取消变换','Transform cancelled'):L('模型变换已应用','Transform applied'));
 }
 on(lens,'pointerdown',e=>{
  if(!lens.querySelector('.model-turn')||e.target.type==='range')return;
  const row=e.target.closest('.model-axes .row,.stage-coords label,[data-section=transform] .slide .row');
  if(!row)return;
  start(e,row.querySelector('input[type=number]'));
 });
 on(window,'pointermove',move);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(window,type,e=>{
  if(drag?.pointer===e.pointerId&&(type!=='lostpointercapture'||e.target===drag.target))finish(type!=='pointerup');
 });
 on(window,'keydown',e=>{
  if(drag&&e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();finish(true)}
 });
 on(window,'blur',e=>{if(e.target===window)finish(true)});
 on(lens,'change',e=>{
  const el=e.target;if(el.type!=='number'||!el.closest('.model-axes'))return;
  const pair=active(),i=pair?slots(pair.a).indexOf(el.dataset.camera):-1;
  if(pair&&i>=0)sync(el,angles(pair.p,pair.a)[i]);
 });
 return {panel,paint,hit,filter,choose,pick,down(e,s,tap){if(s.node!=null)choose(s.node);else start(e,field(s.i),{...s,tap})},hover(s){setHot(s?.i??-1)},
  bone:()=>bone,reset(p,a){if(joint(a))joint(a).angles=[0,0,0];else{p.heading=0;p.tilt=0;a.modelRoll=0}},
  set(k,v){
   const a=active()?.a,index=boneKeys.indexOf(k);if(!a||!joint(a)||index<0)return;
   joint(a).angles[index]=C.clamp(v,-180,180);
   lens.querySelector('[data-joint="'+bone+'"].model-joint')?.classList.toggle('adjusted',joint(a).angles.some(Boolean));
  },
  toggle(){rings=!rings},busy:()=>!!drag,cancel:()=>finish(true),key:a=>[rings,hot,bone,joint(a)?.angles]};
};
})();
