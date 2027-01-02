/* Project rig handles through the sprite's actual camera, crop and rotation.
   The same surface works on a 2D layer and on a depth-tested 3D character. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon}=A;
const sq=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const color=['#ff7687','#6bf2bb','#68afff'];
const angle=x=>Math.round(((x%360+540)%360-180)*10)/10;
function projection(b,scale){
 const sp=b.sprite,{l,u,F}=sp.projection,q=sp.scene;
 const bounds=sp.bounds||{left:0,top:0,w:sp.w,h:sp.h};
 const k=b.w/bounds.w,unit=k*sp.sc*scale;
 const rot=(b.angle||0)*Math.PI/180,c=Math.cos(rot),s=Math.sin(rot);
 const sx=q?q.sx:b.poseView.lensShift||0,sy=q?q.sy:5,d=q?F-q.origin[2]:F;
 function project([x,y,z]){
  const t=F?d/Math.max(1.35,F-z):1;
  const dx=(((x-sx)*t+sx)*sp.sc-l-bounds.left-bounds.w/2)*k;
  const dy=(-((y-sy)*t+sy)*sp.sc-u-bounds.top-bounds.h/2)*k;
  return [(b.x+dx*c-dy*s)*scale,(b.y+dx*s+dy*c)*scale,z];
 }
 return {project,unit,F,d,c,s};
}
function create({root,view,actor,box,start,live,done,exit,visible,studio=false,mobLayer,mobPick}){
 const layer=document.createElement('div'),dock=document.createElement('div');
 layer.className='direct-pose';dock.className='direct-tools';root.append(layer,dock);
 if(studio)dock.classList.add('studio-tools');
 dock.innerHTML='<select aria-label="预览关节">'+A.option(C.joints,'ra')+'</select>'+
  '<button data-tool="rotate" title="旋转关节 (R)">旋转</button><button data-tool="move" title="移动关节 (G)">移动</button>'+
  '<button data-tool="reset" title="还原当前关节">'+icon('undo')+'</button><button data-tool="done" title="结束动作编辑 (Esc)">'+icon('check')+'完成</button>';
 const field=dock.querySelector('select');
 let listKey='';
 function setOptions(mob,joints){
  const keys=mob?Object.keys(joints):[],token=mob?keys.join('/'):'player';
  if(listKey===token)return;
  listKey=token;
  if(mob)field.replaceChildren(...keys.map(k=>new Option(C.mobBoneTitle(k),k)));
  else{
   field.innerHTML=A.option(C.joints,'ra');
   if(visible)for(const [key,label] of Object.entries(C.flexJoints))field.add(new Option(label,key+'-flex'));
  }
 }
 const button=k=>dock.querySelector('[data-tool="'+k+'"]');
 let joint='ra',lower=false,moveMode=false,g=null,drag=null,active='',axis=0,hidden=false;
 const focus=()=>(view.id==='surface'?$('stage'):view).focus({preventScroll:true});
 function paint(hide=false){
  hidden=hide;
  const a=actor(),b=a&&box(),w=view.getBoundingClientRect().width,scale=w/1280;
  layer.hidden=dock.hidden=!!hide||!a||!b?.sprite?.projection||!scale;
  if(layer.hidden){g=null;return}
  const source={...a,...b.poseView};
  const cam=projection(b,scale),rig=C.poseRig(source);
  setOptions(a.mob,rig.joints);
  if(active!==a.id){active=a.id;joint=studio||a.mob?'head':'ra';moveMode=false;lower=false}
  if(!rig.joints[joint]){joint='body';lower=false}
  field.value=joint+(lower?'-flex':'');
  button('rotate').setAttribute('aria-pressed',String(!moveMode));
  button('move').setAttribute('aria-pressed',String(moveMode));
  const joints=Object.entries(rig.joints).map(([id,bone])=>({id,bone,pivot:cam.project(bone.center),
   hinge:visible&&bone.hinge&&cam.project(bone.hinge),end:cam.project(bone.tip)})).sort((a,b)=>a.end[2]-b.end[2]);
  const selected=joints.find(j=>j.id===joint),rings=[],arrows=[];
  g={cam,rig,source,selected,joints,rings,arrows};
  const pt=p=>p[0].toFixed(2)+','+p[1].toFixed(2);
  const line=(points,col,width=2)=>'<polyline points="'+points.map(pt).join(' ')+'" stroke="'+col+'" stroke-width="'+width+'" fill="none" stroke-linecap="round"/>';
  let svg='';
  for(const j of joints){
   const chain=j.hinge?[j.pivot,j.hinge,j.end]:[j.pivot,j.end];
   svg+=line(chain,'#09111fcc',studio?2.7:4)+line(chain,j===selected?'#ffda7b':'#ffffffe0',studio?1:1.7);
  }
  const radius=C.clamp((studio?66:46)/cam.unit,3,12);
  for(let i=0;i<(lower&&joint==='body'?1:3);i++){
   const {bone,pivot}=selected;
   if(!moveMode){
    const points=Array.from({length:97},(_,n)=>cam.project(lower?bone.hingeRing(i,n*Math.PI/48,radius*.76):bone.ring(i,n*Math.PI/48,radius)));
    rings.push({points,axis:i});
    svg+=line(points,'#0c122291',studio?3:4.3)+line(points,color[i],studio?(axis===i?1.8:1.2):(axis===i?2.7:1.9));
   }
   if(moveMode||studio&&!lower){
    const end=cam.project(bone.center.map((v,j)=>v+(moveMode?1.45:.68)*radius*bone.basis[i][j]));
    const distance=sq(end,pivot);
    if(distance<14)continue;
    const x=(end[0]-pivot[0])/distance,y=(end[1]-pivot[1])/distance;
    const point=(u,v)=>[end[0]+u*x-v*y,end[1]+u*y+v*x];
    arrows.push({end,axis:i,pivot});
    svg+=line([pivot,point(-10,0)],'#000a',3.5)+line([pivot,point(-10,0)],color[i],2)+
     '<polygon points="'+[point(-6,0),point(-14,3),point(-14,-3)].map(pt).join(' ')+'" fill="'+color[i]+'"/>'+
     '<g transform="translate('+pt(end)+')"><circle r="6" stroke="#132331" fill="'+color[i]+'"/><text y="3" text-anchor="middle" font-size="9" font-weight="bold" fill="#091a30">'+'XYZ'[i]+'</text></g>';
   }
  }
  if(studio){
   const [x,y]=lower?selected.hinge:selected.pivot;
   svg+='<circle cx="'+x+'" cy="'+y+'" r="4" stroke="#172331" fill="#ffde88"/>';
  }
  for(const j of joints){
   const chosen=j===selected&&!lower;
   svg+='<circle data-joint-tip="'+j.id+'" cx="'+j.end[0]+'" cy="'+j.end[1]+'" r="'+(studio?(chosen?4.8:3.5):(chosen?7:5.6))+'" stroke="'+(chosen?'#fff7ce':'#f4faff')+'" stroke-width="'+(studio?1.2:2)+'" fill="'+(chosen?'#f6ac34':'#19354c')+'"/>';
   if(j.hinge)svg+='<g transform="translate('+pt(j.hinge)+')"><circle data-hinge="'+j.id+'" r="'+(lower&&j===selected?6:3.8)+'" stroke="#101726" stroke-width="1.5" fill="#ffc461"/><circle r="1.4" fill="#41240d"/></g>';
  }
  layer.innerHTML='<svg width="100%" height="100%" viewBox="0 0 '+w+' '+w*9/16+'">'+svg+'</svg>';
 }
 function pos(e){
  const r=view.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];
 }
 // The renderer already knows which skin, armour or held-item pixel
 // won the depth test. Read that joint, including at a silhouette edge.
 function surface(p){
  const b=box(),sp=b?.sprite;
  if(!visible||!sp)return;
  const scale=1280/view.getBoundingClientRect().width,x=p[0]*scale,y=p[1]*scale;
  if(g.source.mob){
   const key=visible(x,y)&&mobPick([x,y]);
   return g.joints.find(item=>item.id===key);
  }
  if(!sp.parts)return;
  const {left,top,w,h}=sp.bounds||{left:0,top:0,w:sp.w,h:sp.h};
  const u=(x-b.x)*g.cam.c+(y-b.y)*g.cam.s,v=(y-b.y)*g.cam.c-(x-b.x)*g.cam.s;
  const i=left+Math.floor((u/b.w+.5)*w),j=top+Math.floor((v/b.h+.5)*h);
  if(i<0||j<0||i>=sp.w||j>=sp.h||!visible(x,y))return;
  const id=['','body','head','ra','la','rl','ll','ra','la'][sp.parts[j*sp.w+i]>>3];
  return g.joints.find(item=>item.id===id);
 }
 function pick(p,tap=false){
  if(!g)return null;
  const end=g.joints.slice().sort((a,b)=>sq(p,a.end)-sq(p,b.end))[0];
  if(sq(p,end.end)<12)return {...end,kind:moveMode?'move':'limb'};
  if(!moveMode)for(const j of g.joints)if(j.hinge&&sq(p,j.hinge)<8)return {...j,kind:'hinge'};
  for(const arrow of g.arrows)if(sq(p,arrow.end)<14)return {...g.selected,kind:'axis',axis:arrow.axis};
  const ring=g.rings.map(r=>({...r,...C.poseViewport.hitRing(p,r.points)})).sort((a,b)=>a.d-b.d)[0];
  if(ring?.d<7)return {...g.selected,...ring,kind:'ring'};
  const pixel=(tap||!g.source.mob)&&surface(p);
  if(pixel)return {...pixel,kind:moveMode?'move':'limb'};
  if(visible&&(g.source.mob||box()?.sprite?.parts))return null;
  const joint=g.joints.map(j=>{
   const dx=j.end[0]-j.pivot[0],dy=j.end[1]-j.pivot[1];
   const t=C.clamp(((p[0]-j.pivot[0])*dx+(p[1]-j.pivot[1])*dy)/(dx*dx+dy*dy||1),.12,.93);
   return {...j,d:sq(p,[j.pivot[0]+t*dx,j.pivot[1]+t*dy])};
  }).sort((a,b)=>a.d-b.d)[0];
  return joint.d<C.clamp(g.cam.unit*1.8,8,32)?{...joint,kind:moveMode?'move':'limb'}:null;
 }
 function down(e){
  if(e.button!==0||!e.isPrimary||drag||hidden||!actor())return false;
  const p=pos(e),hit=pick(p,true);
  if(!hit)return false;
  e.preventDefault();e.stopImmediatePropagation();focus();
  const mob=mobLayer?.(),a=mob||actor();start();
  joint=hit.id;axis=hit.axis??axis;
  if(hit.kind!=='ring')lower=hit.kind==='hinge';
  if(lower&&joint==='body')axis=0;
  drag={...hit,a,cam:g.cam,prev:p,tap:hit.kind==='ring'?surface(p)?.id:null,dx:0,dy:0,pointer:e.pointerId,at:hit.index,progress:0,source:structuredClone(g.source),
   mob,mobBones:mob&&structuredClone(mob.mobBones),angles:structuredClone(a.angles),flex:a.flex,offsets:structuredClone(a.offsets),
   startOffset:mob?C.mobBoneValues(a,joint,true):C.jointOffset(a,joint).slice(),
   startAngle:mob?C.mobBoneValues(a,joint)[axis]:lower?C.flexAngle(a,joint,axis):C.actorAngles(a)[joint][axis]};
  view.setPointerCapture(e.pointerId);view.style.cursor='grabbing';paint();return true;
 }
 function move(e){
  if(!drag){
   if(!g||hidden||e.buttons)return false;
   view.style.cursor=pick(pos(e))?'grab':'default';return true;
  }
  const r=drag;
  if(r.pointer!==e.pointerId)return false;
  const p=pos(e),factor=e.shiftKey?.2:1;
  if(visible&&!r.moved&&sq(p,r.prev)<3)return true;
  r.moved=true;
  r.dx+=(p[0]-r.prev[0])*factor;r.dy+=(p[1]-r.prev[1])*factor;r.prev=p;
  const a=r.a;
  if(r.kind==='ring'){
   const t=C.poseViewport.hitRing(p,r.points,r.at).index;
   r.progress+=((t-r.at+144)%96-48)*3.75*factor;r.at=t;
   const v=r.startAngle+r.progress*(lower&&axis===0&&joint.endsWith('a')?-1:1);
   const value=e.ctrlKey||e.metaKey?Math.round(v/15)*15:v;
   if(r.mob){
    const turn=C.mobBoneValues(a,joint);turn[axis]=angle(value);C.editMobBone(a,joint,turn);
   }else if(lower)C.setFlexAngle(a,joint,axis,axis===0?Math.round(value*10)/10:angle(value));
   else (a.angles[joint]??=C.actorAngles(a)[joint].slice())[axis]=angle(value);
  }else if(r.kind==='hinge'){
   const v=r.startAngle+r.dx-r.dy;
   C.setFlexAngle(a,joint,axis,e.ctrlKey||e.metaKey?Math.round(v/15)*15:Math.round(v*10)/10);
  }else if(r.kind==='limb'){
   const angles=C.poseViewport.reach(r.source,joint,r.cam,[r.end[0]+r.dx,r.end[1]+r.dy]);
   if(r.mob)C.editMobBone(a,joint,angles);
   else a.angles[joint]=angles.slice();
  }else{
   const cam=r.cam,free=r.kind==='move';
   const local={...cam,unit:cam.F?cam.unit*cam.d/cam.F:cam.unit};
   const dx=free?r.dx*cam.c+r.dy*cam.s:r.dx,dy=free?r.dy*cam.c-r.dx*cam.s:r.dy;
   const offset=C.poseViewport.displacement({...r,cam:local},dx,dy,e.ctrlKey);
   if(r.mob)C.editMobBone(a,joint,offset,true);
   else C.setJointOffset(a,joint,offset);
  }
  live();paint();return true;
 }
 function end(e,cancel=false){
  if(!drag||e&&e.pointerId!==drag.pointer)return false;
  const r=drag;drag=null;
  if(r.tap&&!r.moved&&!cancel&&e?.type==='pointerup'){joint=r.tap;lower=false}
  if(cancel||e?.type==='pointercancel'){
   if(r.mob){if(r.mobBones)r.a.mobBones=r.mobBones;else delete r.a.mobBones}
   else{
    r.a.angles=r.angles;if(r.offsets)r.a.offsets=r.offsets;else delete r.a.offsets;
    if(r.flex)r.a.flex=r.flex;else delete r.a.flex;
   }
  }
  if(view.hasPointerCapture(r.pointer))view.releasePointerCapture(r.pointer);
  view.style.cursor='';done();paint();return true;
 }
 const command=k=>{
  if(drag||!actor())return;
  if(k==='done'){exit();return}
  if(k==='reset'){
   const a=actor();start();
   if(a.mob){const target=mobLayer();if(target?.mobBones)delete target.mobBones[joint]}
   else if(lower){for(let i=0;i<3;i++)C.setFlexAngle(a,joint,i,0)}
   else{delete a.angles[joint];C.setJointOffset(a,joint,[0,0,0])}
   done();
  }else{moveMode=k==='move';if(moveMode)lower=false}
  focus();paint();
 };
 const key=e=>{
  if(!actor()||hidden||e.altKey||e.metaKey||e.ctrlKey)return false;
  const k=e.key.toLowerCase();
  if(drag){if(k==='escape')end(null,true);e.preventDefault();return true}
  const cmd=({r:'rotate',g:'move',escape:'done',v:'done',p:'done'})[k];
  if(!cmd)return false;
  if(!e.repeat)command(cmd);e.preventDefault();return true;
 };
 dock.onpointerdown=e=>e.stopPropagation();
 dock.ondblclick=e=>e.stopPropagation();
 dock.onclick=e=>{const k=e.target.closest('[data-tool]')?.dataset.tool;if(k)command(k)};
 field.onchange=()=>{joint=field.value.split('-')[0];lower=field.value.endsWith('-flex');if(lower){moveMode=false;axis=0}focus();paint()};
 dock.hidden=layer.hidden=true;
 function select(name){
  if(!g||!g.rig.joints[name]||drag)return;
  joint=name;lower=moveMode=false;axis=0;paint();focus();
 }
 function selectAt(xy){
  if(!g||hidden)return;
  const scale=view.getBoundingClientRect().width/1280;
  const hit=surface(xy.map(n=>n*scale));
  if(hit)select(hit.id);
 }
 return {paint,down,move,end,key,select,selectAt,busy:()=>!!drag,cancel:()=>end(null,true),destroy:()=>{dock.remove();layer.remove()}};
}
let active=false,before=null;
const surface=$('surface');
const current=()=>active&&!A.space&&A.right==='object'&&!A.many()&&!A.maskTool&&A.selected().kind==='actor'&&!A.locked(A.selection)?A.selected().obj:null;
const editor=create({root:surface,view:surface,actor:current,box:()=>A.frame?.boxes.find(b=>b.uid===A.selection),
 start:()=>{A.finishEdit();before=A.snapshot()},live:()=>A.redraw(),
 done:()=>{if(before)A.finishGesture(before);before=null},exit:()=>{off2D();A.redraw()}});
surface.addEventListener('pointerdown',e=>{
 if(!current()||e.button!==0||e.target.closest('.direct-tools')||!surface.querySelector('.direct-pose:not([hidden])'))return;
 if(editor.down(e))return;
 e.preventDefault();e.stopImmediatePropagation();
 const r=surface.getBoundingClientRect();
 const hit=C.pickAt(A.frame.boxes,(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height);
 if(hit?.kind==='actor'&&!A.locked(hit.uid)){A.selectObject(hit.uid);A.tab='pose';A.refresh(false)}
 else{off2D();A.redraw()}
},true);
surface.addEventListener('pointermove',e=>{if(editor.move(e))e.stopImmediatePropagation()},true);
for(const k of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(k,e=>{if(editor.end(e))e.stopImmediatePropagation()},true);
function sync(){
 if(active&&!current())active=false;
 for(const k of ['select','pose'])$('canvas-tools').querySelector('[data-action="canvas-'+k+'"]').setAttribute('aria-pressed',String(k==='pose'?active:!active));
 A.canvasStand.sync();A.syncAdjust?.();
}
function off2D(){active=false;surface.style.cursor='';sync();editor.paint(true)}
function toggle2D(){
 A.canvasStand.off();
 if(active){off2D();A.redraw();return}
 const objs=A.s.actors.filter(a=>a.visible&&!A.locked(a.id)&&A.frame?.boxes.some(b=>b.uid===a.id));
 const a=objs.find(a=>a.id===A.selection)||objs.find(a=>a.id===A.currentActor)||objs[0];
 if(!a){A.toast('请先放置或显示一个未锁定的人物');return}
 A.selectObject(a.id);A.tab='pose';A.showGuides=true;A.directPick=true;active=true;A.refresh(false);$('stage').focus({preventScroll:true});
}
A.directPose={create,enabled2D:()=>!!current(),busy2D:editor.busy,sync,off2D,toggle2D,keys2D:editor.key,
 paint2D(hide){sync();editor.paint(hide);if(current())$('cursor-tip').textContent='拖动关节 · R 旋转 · G 移动 · Esc 完成'}};
})();
