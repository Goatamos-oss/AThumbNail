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
 const hit=rayPart(faces,eye,ray,mob);
 return mob||a.cuboids.rig.bones[hit]?hit:-1;
};
function rayPart(faces,eye,ray,mob=false){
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
 return hit;
}
function planesFor([X,Y,Z],angles){
 const [,yaw,roll]=angles.map(v=>v*rad);
 const U=X.map((q,i)=>q*Math.cos(roll)-Y[i]*Math.sin(roll));
 const V=X.map((q,i)=>q*Math.sin(roll)+Y[i]*Math.cos(roll));
 return [[V,Z.map((q,i)=>q*Math.cos(yaw)+U[i]*Math.sin(yaw))],[Z,U],[X,Y.map(n=>-n)]];
}
// A studio view is orthographic. Use the same hierarchy and textured
// triangles as a stand, including pivots, mirror and weighted meshes.
const studioModel={
 rig(a){
  const {world,root}=C.poseRig(a),{cuboids,scale}=a.hands.right,rig=cuboids.rig;
  const frames=C.modelFrames(rig),joints={},s=C.clamp(scale/100,.2,2.6);
  const place=([x,y,z])=>root([(x-8)*s,(y-8-rig.base)*s,(z-8)*s]);
  frames.forEach(({point,anchor,world:axes},i)=>{
   const b=rig.bones[i],tip=place(point),directions=axes.map(root);
   const ringAxes=planesFor(directions,b.angles);
   joints[i]={tip,center:tip,parentTip:joints[b.parent]?.tip,anchor:place(anchor),scale:s,
    basis:directions.map(v=>v.map(q=>q*s)),ring(axis,t,r){
    const [u,v]=ringAxes[axis];
    return tip.map((p,k)=>p+r*(u[k]*Math.cos(t)+v[k]*Math.sin(t)));
   }};
  });
  return {world,joints};
 },
 pick({a,cam,rig},[x,y]){
  const basis=[[1,0,0],[0,1,0],[0,0,1]].map(a.stagePose?C.poseRig({...a,stagePose:null}).world:rig.world);
  const eye=[(x-cam.origin[0])/cam.unit,(cam.origin[1]-y)/cam.unit,4096];
  const hit=rayPart(C.navigationModel(a).faces,basis.map(v=>dot(v,eye)),basis.map(v=>-v[2]));
  return rig.joints[hit]?hit:-1;
 }
};
// Only the local bone transforms are drafts. Do not duplicate imported meshes, textures
// or the world for each undo step, or accidentally mutate the placed copy.
A.modelStudio=(target,scene,point)=>{
 const {esc,icon,btn}=A,rig=target.cuboids?.rig,bones=rig?.bones;
 if(!bones?.length)return A.toast(L('模型没有可编辑的骨骼','This model has no editable bones'));
 if(scene&&(scene.loading||!scene.frame||scene.staging.busy()))return;
 const locked=()=>scene?C.objectRule(scene,target.uid).locked:A.locked(target.uid);
 if(locked())return A.toast(L('请先解锁这个模型','Unlock the model first'));
 const base=C.navigationSubject(target,point||{tilt:target.modelPitch||0});
 const zero=()=>[0,0,0,0,0,0];
 const initial=bones.map(b=>[...b.angles,...b.offset||[0,0,0]]),copy=v=>v.map(r=>r.slice());
 let values=copy(initial),pending=null;
 const undo=[],redo=[],ctrl=new AbortController();
 const first=scene?.staging.modelBone(),camera={yaw:target.modelYaw||0,pitch:0,stagePose:base.stagePose};
 if(scene){
  scene.history.flush();scene.nav.release();
  if(point){
   const {cam,light}=scene.frame,view=C.sceneDraft(scene,cam,light);
   const q=C.stageProjection({...C.backdropDefaults(),view},point);
   if(!q.hidden)Object.assign(camera,{yaw:q.yaw,pitch:cam.pitch});
  }
 }
 const ui={model:studioModel,move:false,joint:String(bones[first]?first:0),axis:0,gear:true,guides:true,skeleton:true,floor:true,
  zoom:1,pan:[0,0],view:{...camera}};
 const model=()=>({...target.cuboids,rig:{...rig,bones:bones.map((b,i)=>{
  const local={...b,angles:values[i].slice(0,3)},offset=values[i].slice(3);
  if(offset.some(Boolean))local.offset=offset;else delete local.offset;
  return local;
 })}});
 // Fit once, so changing the lowest or outermost bone never pans the model.
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
 for(const f of C.navigationModel({...base,stagePose:null}).faces)for(const v of [f.p,f.p1,f.p2,f.p3]){
  for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i])}
 }
 const span=hi.map((n,i)=>n-lo[i]),size=Math.max(1,...span);
 const mobFrame={center:lo.map((n,i)=>n+span[i]/2),width:size,height:size,floor:0};
 const source=()=>({...base,...ui.view,rotation:0,perspective:0,lensShift:0,mobFrame,
  hands:{...base.hands,right:{...base.hands.right,cuboids:model()}}});
 const tool=(k,label,i='')=>`<button type="button" data-rig="${k}">${icon(i)}${label}</button>`;
 const tick=(k,label)=>`<label class="atelier-check"><input type="checkbox" id="rig-${k}" checked>${label}</label>`;
 const axes=axisNames().map((label,i)=>`<div class="rig-axis" data-axis="${i}">
  <label for="rig-deg-${i}"><b>${'XYZ'[i]}</b><span>${label}</span></label>
  <input type="range" aria-label="${label}" id="rig-range-${i}" min="-180" max="180" step=".1">
  <input type="number" id="rig-deg-${i}" min="-180" max="180" step=".1"></div>`).join('');
 A.modal(L('3D 动作编排 · ','3D Pose studio · ')+(target.layerName||C.elementName(target)),`<div class="atelier rig-editor mob-editor" id="rig-editor">
  <section class="atelier-main">
   <div class="atelier-tools">${tool('front','正面')}${tool('side','侧面')}${tool('back','背面')}${tool('camera','封面视角','camera')}
    <span class="fill"></span>${tool('undo','撤销','undo')}${tool('redo','重做','redo')}</div>
   <div class="atelier-stage" id="rig-stage">
    <canvas id="rig-canvas" tabindex="0" aria-label="点模型选骨骼，拖动彩环旋转"></canvas>
    <div class="rig-readout"><b id="rig-readout"></b><span id="rig-view"></span></div>
   </div>
   <div class="atelier-tools lower">${tool('fit','居中','maximize')}<output id="rig-zoom"></output><span class="fill"></span>
    ${tick('guides','控制器')}${tick('skeleton','骨架')}${tick('floor','地面')}</div>
  </section>
  <aside class="atelier-inspector scroll">
   <label class="atelier-label">起始动作<select id="rig-presets"></select></label>
   <div class="atelier-section">
    <div class="atelier-sub"><b>选择骨骼</b><span class="fill"></span><small>${bones.length} 个</small></div>
    <input type="search" id="rig-filter" placeholder="搜索骨骼名称" aria-label="搜索骨骼名称">
    <div class="rig-parts scroll">${bones.map((b,i)=>`<button type="button" data-joint="${i}" title="${esc(b.name)}"><span class="cut">${esc(b.name)}</span></button>`).join('')}</div>
    <div class="atelier-sub"><b id="rig-bone" class="cut"></b><span class="fill"></span>${tool('zero','关节归零')}</div>
    <div class="bar rig-mode">${tool('rotate',L('旋转关节','Rotate'))}${tool('translate',L('自由移动','Move'),'move')}</div>
    <div class="rig-sliders">${axes}</div>
    <div class="atelier-actions">${tool('clear','骨架归零')}${tool('reset','恢复初始','undo')}</div>
   </div>
   <div class="atelier-section">
    <label class="atelier-label mob-naming">我的动作<div><input type="text" id="rig-name" placeholder="给动作命名" maxlength="30">
      ${tool('save','保存','save')}${tool('forget','移除','trash')}</div></label>
    <div id="rig-result" class="atelier-hint" role="status"></div>
   </div>
  </aside>
 </div>`,`<span class="atelier-help">点模型选骨骼 · 拖彩环旋转 · 拖箭头移动 · Shift 微调 · Ctrl 吸附</span><span class="fill"></span>${btn('close','取消')}<button class="primary" id="rig-apply">${icon('check')}应用动作</button>`,1250);
 const root=$('rig-editor'),canvas=$('rig-canvas'),list=$('rig-presets'),name=$('rig-name'),filter=$('rig-filter');
 const nodes=[...root.querySelectorAll('[data-joint]')],axesUI=[...root.querySelectorAll('[data-axis]')];
 const action=k=>root.querySelector('[data-rig="'+k+'"]');
 const status=s=>$('rig-result').textContent=s;
 const surface=C.poseViewport.create(canvas,ui,source,changed,e=>status(e.message||'无法预览模型'));
 const key='athumbnail.model.pose.1.'+JSON.stringify(bones.map(b=>[b.name,b.parent,b.bind,b.pivot]));
 let presets=[];
 try{
  const data=JSON.parse(localStorage.getItem(key)||'[]');
  if(Array.isArray(data))presets=data.filter(v=>v&&typeof v.name==='string'&&v.name.length<=30&&
    Array.isArray(v.pose)&&v.pose.length===bones.length&&v.pose.every(r=>Array.isArray(r)&&[3,6].includes(r.length)&&
     r.every((n,i)=>Number.isFinite(n)&&Math.abs(n)<=(i<3?180:32))))
   .map(v=>({name:v.name,pose:v.pose.map(r=>r.length===3?[...r,0,0,0]:r)}));
 }catch{}
 function library(index=-1){
  list.replaceChildren(new Option('当前动作',''),new Option('初始动作','initial'),new Option('骨架归零','zero'));
  presets.forEach((v,i)=>list.add(new Option(v.name,String(i))));
  if(index>=0)list.value=String(index);
  action('forget').disabled=index<0;
 }
 function write(remove){
  const label=name.value.trim(),next=presets.slice(),idx=remove?list.selectedIndex-3:next.findIndex(v=>v.name===label);
  if(remove){if(idx<0)return;next.splice(idx,1)}
  else{
   if(!label){status('请给动作命名');name.focus();return}
   if(idx>=0&&list.value!==String(idx)){status('名称已使用，请换一个名称。');return}
   next[idx<0?next.length:idx]={name:label,pose:copy(values)};
  }
  try{localStorage.setItem(key,JSON.stringify(next))}catch{status('本机存储不可用，未保存');return}
  presets=next;library(remove?-1:idx<0?next.length-1:idx);
  if(remove)name.value='';
  status(remove?'已移除本机预设':'动作已保存到本机');
 }
 function controls(){
  const lim=ui.move?32:180,v=values[ui.joint].slice(ui.move?3:0);
  const labels=ui.move?(C.i18n.english?['Left / right','Up / down','Depth']:['左右','上下','前后']):axisNames();
  action('rotate').setAttribute('aria-pressed',String(!ui.move));
  action('translate').setAttribute('aria-pressed',String(ui.move));
  $('rig-readout').textContent=bones[ui.joint].name+' · '+'XYZ'[ui.axis]+' '+v[ui.axis]+(ui.move?' px':'°');
  $('rig-view').textContent=round(ui.view.yaw)+'° / '+round(ui.view.pitch)+'°';
  $('rig-zoom').textContent=Math.round(ui.zoom*100)+'%';
  axesUI.forEach((row,i)=>{
   row.classList.toggle('is-axis',i===ui.axis);
   const range=$('rig-range-'+i),input=$('rig-deg-'+i);
   row.querySelector('label span').textContent=labels[i];
   for(const el of [range,input]){
    el.min=-lim;el.max=lim;el.step=.1;
    el.setAttribute('aria-label',labels[i]+(ui.move?L('位移',' offset'):L('角度',' angle')));
   }
   range.value=v[i];range.style.setProperty('--pct',(v[i]+lim)*50/lim+'%');
   if(input!==document.activeElement)input.value=v[i];
  });
  action('undo').disabled=!undo.length;action('redo').disabled=!redo.length;
 }
 function select(){
  $('rig-bone').textContent=bones[ui.joint].name;
  nodes.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===+ui.joint)));
  if(nodes[ui.joint].hidden){filter.value='';filter.oninput()}
  nodes[ui.joint].scrollIntoView({block:'nearest'});
  controls();surface.draw();
 }
 function begin(){pending??=copy(values)}
 function finish(cancel=false){
  if(!pending)return;
  if(cancel)values=pending;
  else if(pending.some((r,i)=>r.some((v,j)=>v!==values[i][j]))){
   undo.push(pending);if(undo.length>60)undo.shift();redo.length=0;
   list.value='';action('forget').disabled=true;
  }
  pending=null;controls();
 }
 function changed(kind,value){
  if(kind==='joint')return select();
  if(kind==='start'){begin();select()}
  if(kind==='angle')values[ui.joint][ui.axis]=value;
  if(kind==='offset')values[ui.joint].splice(3,3,...value.map(n=>round(C.clamp(n,-32,32))));
  if(kind==='end'||kind==='cancel')finish(kind==='cancel');
  controls();
 }
 function command(k){
  if(surface.active())return;
  finish();
  if(k==='translate'||k==='rotate'){
   ui.move=k==='translate';ui.guides=$('rig-guides').checked=true;
   controls();surface.draw();return;
  }
  if(k==='save'||k==='forget')return write(k==='forget');
  if(k==='undo'||k==='redo'){
   const from=k==='undo'?undo:redo;
   if(!from.length)return;
   (from===undo?redo:undo).push(values);values=from.pop();list.value='';action('forget').disabled=true;
  }else if(['zero','reset','clear','preset'].includes(k)){
   const index=list.selectedIndex-3;
   begin();
   if(k==='zero')values[ui.joint]=zero();
   else if(k==='preset'&&index>=0){values=copy(presets[index].pose);name.value=presets[index].name}
   else values=k==='clear'||k==='preset'&&list.value==='zero'?bones.map(zero):copy(initial);
   finish();
   if(k==='preset'&&index>=0){list.value=String(index);action('forget').disabled=false}
  }else{
   if(k!=='fit')ui.view=k==='camera'?{...camera}:{yaw:{front:0,side:90,back:180}[k],pitch:0,stagePose:null};
   ui.zoom=1;ui.pan=[0,0];
  }
  controls();surface.render();
 }
 list.onchange=()=>{if(list.value)command('preset')};
 filter.oninput=()=>nodes.forEach((el,i)=>el.hidden=!bones[i].name.toLowerCase().includes(filter.value.trim().toLowerCase()));
 root.onclick=e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.joint!=null){ui.joint=el.dataset.joint;select()}
  else if(el.dataset.rig)command(el.dataset.rig);
 };
 for(const k of ['floor','skeleton','guides'])$('rig-'+k).onchange=e=>{ui[k]=e.target.checked;surface.draw()};
 axesUI.forEach((row,i)=>{
  const input=$('rig-deg-'+i);
  row.oninput=e=>{
   if(!Number.isFinite(e.target.valueAsNumber))return;
   begin();ui.axis=i;
   const lim=ui.move?32:180;
   values[ui.joint][i+(ui.move?3:0)]=round(C.clamp(e.target.valueAsNumber,-lim,lim));controls();surface.render(true);
  };
  row.onchange=()=>{finish();input.value=values[ui.joint][i+(ui.move?3:0)];surface.render()};
  input.onblur=()=>{input.value=values[ui.joint][i+(ui.move?3:0)]};
 });
 $('rig-apply').onclick=()=>{
  if(surface.active()||locked())return;
  const store=()=>{target.cuboids=model()};
  if(scene){
   if(A.space!==scene||!scene.draft.labels.includes(target)||scene.loading)return;
   store();A.close();scene.staging.update();scene.history.flush();
  }else if(A.s.labels.includes(target)){A.change(store);A.close()}
 };
 A.draftKeys(ctrl.signal,e=>{
  if(surface.active())return;
  const history=A.historyCommand(e);
  if(history){e.preventDefault();e.stopPropagation();command(history);return}
  if(e.target.matches('input,select,textarea'))return;
  const axis='xyz'.indexOf(e.key.toLowerCase());
  if(axis>=0){e.preventDefault();e.stopPropagation();ui.axis=axis;controls();surface.draw()}
 });
 A.disposePanel=()=>{ctrl.abort();surface.close()};
 library();select();surface.render();canvas.focus({preventScroll:true});
};
C.modelRotation=(d,{on,view,active,scrubTarget,rollbackMove,project,live,draw,controls,status,shift,openOrientation})=>{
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
  return a.cuboids.rig.bones.map(({name,parent,angles,offset},i)=>{
   const level=depth[i]=parent<0?0:depth[parent]+1;
   return '<button type="button" data-joint="'+i+'" class="model-joint'+(angles.some(Boolean)||offset?.some(Boolean)?' adjusted':'')+'" aria-pressed="'+(i===bone)+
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
   planes=planesFor(axes,joint(a).angles);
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
  const pair=active()||(!segment&&scrubTarget(el));
  if(!el||!pair||el.disabled||drag||e.button!==0||!e.isPrimary)return;
  const axis=el.closest('.model-axes')?slots(pair.a).indexOf(el.dataset.camera):-1,coord=el.dataset.coord;
  const target=segment?view:el.closest('.slide,.stage-coords label');
  d.nav.release();d.history.flush();
  drag={...pair,el,target,axis,coord,pointer:e.pointerId,x:e.clientX,y:e.clientY,
   segment,from:pair.exact??el.valueAsNumber,stands:structuredClone(d.stands),angles:joint(pair.a)?.angles.slice(),
   original:Object.fromEntries(['modelRoll','angle','rotation','roll',...(el.dataset.camera?.startsWith('stand-mob-')?[el.dataset.camera.slice(10)]:[])].map(k=>[k,pair.a[k]]))};
  if(!Number.isFinite(drag.from)){drag=null;return}
  e.preventDefault();e.stopImmediatePropagation();target.setPointerCapture(e.pointerId);
  if(segment)view.focus({preventScroll:true});
  setHot(axis);
 }
 function move(e){
  const s=drag;if(!s||s.pointer!==e.pointerId)return;
  if((active()||scrubTarget(s.el))?.p!==s.p||!s.el.isConnected){finish(true);return}
  const dx=e.clientX-s.x,dy=e.clientY-s.y;
  if(!s.moving&&Math.hypot(dx,dy)<3)return;
  s.moving=true;e.preventDefault();e.stopImmediatePropagation();
  const ring=s.segment;
  const delta=ring?(dx*ring.u+dy*ring.v)*ring.px/(ring.size*rad*Math.hypot(ring.u,ring.v)):dx;
  const key=s.el.dataset.camera;
  const blocks=s.coord!=null||['stand-height','height','distance'].includes(key);
  const rate=blocks?.05:s.axis>=0||key==='stand-scale'||key==='side'||key==='shiftY'?1:.5;
  const change=ring?delta*(e.shiftKey?.1:1):A.scrubStep(s,e.clientX,e.shiftKey,rate,s.axis>=0?.025:.0025);
  let n=s.from+change;
  if(s.axis>=0){
   n=round(signed(e.ctrlKey||e.metaKey?Math.round(n/15)*15:n));
  }
  if(s.coord!=null){
   n=+C.clamp(n,-59999999,59999999).toFixed(3);
   const vec=[0,0,0];vec[s.coord]=n-s.from;
   shift(vec,s.stands);
  }else{
   n=C.clamp(+n.toFixed(3),+s.el.min,+s.el.max);
   if(s.camera){A.camSlider(s.el,n);sync(s.el,n);return}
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
   if(s.camera){A.camSlider(s.el,s.from);sync(s.el,s.from)}
   else{
    if(s.coord!=null)rollbackMove(s.stands.find(v=>v.id===s.p.id));
    if(d.stands.includes(s.p))d.stands=s.stands;
    for(const [k,v] of Object.entries(s.original)){
     if(v===undefined)delete s.a[k];else s.a[k]=v;
    }
    if(s.angles&&joint(s.a))joint(s.a).angles=s.angles;
   }
  }
  view.style.cursor='';
  controls();draw();d.history.flush();view.focus({preventScroll:true});
  status(cancel?L('已取消调整','Transform cancelled'):L('已调整','Transform applied'));
 }
 on(lens,'pointerdown',e=>{
  if(e.target.type==='range'||e.target.type==='number'&&!e.target.closest('.model-axes'))return;
  const row=e.target.closest('.model-axes .row,.stage-coords label,.slide .row:has(.scrub-tag)');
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
  bone:()=>bone,reset(p,a){if(joint(a)){joint(a).angles=[0,0,0];delete joint(a).offset}else{p.heading=0;p.tilt=0;a.modelRoll=0}},
  set(k,v){
   const a=active()?.a,index=boneKeys.indexOf(k);if(!a||!joint(a)||index<0)return;
   joint(a).angles[index]=C.clamp(v,-180,180);
   lens.querySelector('[data-joint="'+bone+'"].model-joint')?.classList.toggle('adjusted',joint(a).angles.some(Boolean)||!!joint(a).offset?.some(Boolean));
  },
  toggle(){rings=!rings},busy:()=>!!drag,cancel:()=>finish(true),key:a=>[rings,hot,bone,joint(a)?.angles,joint(a)?.offset]};
};
})();
