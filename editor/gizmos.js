/* All guides are DOM overlays. The export canvases never contain a gizmo. */
(() => {
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon}=A,{clamp}=C;
const extra=document.createElement('div');extra.className='selection-extra';$('surface').append(extra);
const surface=$('surface'),overlay=$('edit-pins'),outline=$('outline');
A.showGuides=true;A.fxActive=false;
const rad=Math.PI/180;
const pinColors={light:'#ffd472',aim:'#ffa460','actor-aim':'#ffa460',vanish:'#6cbcff',near:'#9fd2ff',far:'#9fd2ff',grip:'#4ce1d1',stand:'#62f2db'};
const turnPoint=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
const signed=v=>Math.round((((v+540)%360)-180)*10)/10;
function centerOfLight(){
 const actor=A.s.actors.find(a=>a.visible&&a.id==='hero')||A.s.actors.find(a=>a.visible);
 return actor?[actor.x,actor.y-actor.size*.57]:[640,360];
}
A.lightPin=()=>{
 const l=A.s.light,[x,y]=centerOfLight();
 if(l.source==='point')return [l.lightX,l.lightY,l.lightZ];
 const [dx,dy,dz]=C.lightFor(l).dir;
 const reach=Math.max(100,Math.min(660,dx>0?(1220-x)/dx:dx<0?(x-60)/-dx:660,
  dy>0?(y-58)/dy:dy<0?(670-y)/-dy:660));
 return [Math.round(x+dx*reach),Math.round(y-dy*reach),Math.round(dz*reach)];
};
A.placeLight=(x,y,z)=>{
 const l=A.s.light,[u,v]=centerOfLight();
 Object.assign(l,{source:'point',id:'custom',lightX:Math.round(clamp(x,-800,2080)),lightY:Math.round(clamp(y,-700,1240)),lightZ:Math.round(clamp(z,-1250,1250))});
 l.angle=Math.round(Math.atan2(l.lightX-u,l.lightZ)/rad);
 l.elevation=Math.round(Math.atan2(v-l.lightY,Math.hypot(l.lightX-u,l.lightZ))/rad);
};
A.modeLight=mode=>{
 const l=A.s.light;
 if(mode===l.source)return;
 A.placeLight(...A.lightPin());
 if(mode==='sun'){l.source=mode;l.elevation=Math.max(-35,l.elevation)}
};
function selection(){
 if(A.right==='look'){
  const f=A.fxActive&&!A.locked(A.fx)&&!C.layers.index(A.s).hidden.has(A.fx)&&A.s.fx.find(f=>f.visible&&f.uid===A.fx);
  const pos=f&&C.resolvedFx(f,A.frame?.anchors);
  if(pos)return {target:f,box:C.fxBox(pos)};
  return null;
 }
 const box=A.frame.boxes.find(b=>b.uid===A.selection);
 if(!box||A.locked(A.selection))return null;
 return {box,target:A.selected().obj};
}
function boundBox(b){
 // A first-person sleeve intentionally extends outside the frame. Keep
 // all four controls on the visible part without changing pixel picking.
 if(b.pov){
  const c=Math.abs(Math.cos(b.angle*rad)),s=Math.abs(Math.sin(b.angle*rad));
  const w=(b.w*c+b.h*s)/2,h=(b.w*s+b.h*c)/2;
  const l=Math.max(0,b.x-w),r=Math.min(1280,b.x+w),t=Math.max(0,b.y-h),d=Math.min(720,b.y+h);
  if(r-l>12&&d-t>12&&(r-l<2*w-.01||d-t<2*h-.01))
   return {...b,x:(l+r)/2,y:(t+d)/2,w:r-l,h:d-t,angle:0};
 }
 const skew=Math.abs(b.slant||0)*b.w;
 return {...b,h:b.h+skew};
}
function reframe(box,active){
 outline.hidden=!box;
 if(!box)return;
 const b=boundBox(box);
 Object.assign(outline.style,{left:(b.x-b.w/2)/12.8+'%',top:(b.y-b.h/2)/7.2+'%',
  width:b.w/12.8+'%',height:b.h/7.2+'%',transform:'rotate('+(b.angle||0)+'deg)'});
 outline.classList.toggle('selected',active);
}
function diagram(){
 const box=surface.getBoundingClientRect(),stage=$('stage').getBoundingClientRect();
 const w=box.width||1,h=box.height||1,occupied=[];
 const left=Math.max(0,stage.left-box.left),top=Math.max(0,stage.top-box.top);
 const right=Math.min(w,stage.right-box.left),bottom=Math.min(h,stage.bottom-box.top);
 const lines=[],buttons=[];
 const line=(x,y,X,Y,color,opacity=.88,dots='6 5')=>{
  lines.push(`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-opacity="${opacity}" stroke-dasharray="${dots}" vector-effect="non-scaling-stroke"/>`);
 };
 const point=(kind,x,y,label,ic,opts={})=>{
  const color=pinColors[kind==='world-stand'?'stand':kind]||'#c2d9ff',margin=opts.corner?5:16;
  const rawX=x*w/1280,rawY=y*h/720;
  // A fitted canvas can round a fraction of a CSS pixel past the stage.
  const tolerance=opts.corner ? .5 : 0;
  const proxy=rawX<left-tolerance||rawX>right+tolerance||rawY<top-tolerance||rawY>bottom+tolerance;
  // Resize handles stay attached to the exact corners. Guides for lighting
  // and perspective remain reachable even if their points are off screen.
  if(opts.corner&&proxy)return;
  const px=clamp(rawX,left+margin,right-margin),py=clamp(rawY,top+margin,bottom-margin);
  const caption=label+(x<0||x>1280||y<0||y>720?' · 画外':proxy?' · 视野外':'');
  const labelW=opts.name?Math.min(134,Math.ceil(Array.from(caption).reduce((n,ch)=>n+(ch.charCodeAt(0)>255?11:6),0))+16):0;
  const row=opts.cls==='row-pin';
  // Never let e.g. the aim point on top of the vanishing point swallow
  // both controls. Prefer a different caption side before moving the dot.
  const offsets=opts.corner?[[0,0]]:[[0,0],[42,0],[-42,0],[0,47],[0,-47],[49,45],[-49,45],[49,-45],[-49,-45],[98,0],[-98,0],[0,94],[0,-94],[124,45],[-124,45],[124,-45],[-124,-45]];
  let best;
  for(const [dx,dy] of offsets){
   const u=clamp(px+dx,left+margin,right-margin),v=clamp(py+dy,top+margin,bottom-margin);
   const half=opts.corner?8:row?12:16;
   const dot=[u-half,v-half,u+half,v+half];
   const mx=clamp(u-labelW/2,left+2,right-labelW-2);
   const ends=[[mx,v-39],[mx,v+19]];
   const sides=[[u+17,v-10],[u-labelW-17,v-10]];
   const labels=!opts.name?[[u,v]]:row||kind==='stand'?sides.concat(ends):ends.concat(sides);
   for(const [tx,ty] of labels){
    const captionRect=[tx,ty,tx+labelW,ty+20];
    const spill=opts.name&&(tx<left||ty<top||tx+labelW>right||ty+20>bottom);
    const collides=(a,b)=>a[0]<b[2]+3&&b[0]<a[2]+3&&a[1]<b[3]+3&&b[1]<a[3]+3;
    let cost=spill?12:0;
    for(const r of occupied){
     if(collides(dot,r))cost+=r.pin?100:25;
     if(opts.name&&collides(captionRect,r))cost+=r.pin?20:2;
    }
    if(!best||cost<best.cost)best={cost,u,v,tx,ty,dot,captionRect};
    if(!cost)break;
   }
   if(!best.cost)break;
  }
  const {u,v,tx,ty,dot,captionRect}=best;
  dot.pin=true;occupied.push(dot);
  if(opts.name)occupied.push(captionRect);
  if(!opts.corner&&Math.hypot(u-rawX,v-rawY)>3){
   line(x,y,u*1280/w,v*720/h,color,.96,'none');
   if(!proxy)lines.push(`<circle cx="${x}" cy="${y}" r="${3.3*1280/w}" fill="${color}" stroke="#162436" vector-effect="non-scaling-stroke"/>`);
  }
  const description=`${esc(label)} · ${Math.round(x)}, ${Math.round(y)}`;
  const tag=opts.name?`<span style="left:${tx-u}px;top:${ty-v}px;max-width:${labelW}px">${esc(caption)}</span>`:'';
  buttons.push(`<button type="button" data-drag="${kind}" ${proxy?'data-proxy':''} class="grip-pin ${opts.cls||''}" style="--pin:${color};left:${u}px;top:${v}px"
   title="${description}" aria-label="${esc(label)}">${icon(ic)}${tag}</button>`);
 };
 const finish=()=>{
  const html=(lines.length?'<svg class="edit-lines" viewBox="0 0 1280 720">'+lines.join('')+'</svg>':'')+buttons.join('');
  if(overlay.last!==html){overlay.innerHTML=html;overlay.last=html}
 };
 function handles(box){
  const {x,y,w:W,h:H,angle=0}=boundBox(box),a=angle*rad;
  const at=(u,v)=>{const [dx,dy]=turnPoint(u,v,a);return [x+dx,y+dy]};
  if(box.kind==='fx')point('slide',x,y,'移动效果','move',{cls:'fx-grab'});
  for(const [key,i,j,label] of [['nw',-1,-1,'左上'],['ne',1,-1,'右上'],['sw',-1,1,'左下'],['se',1,1,'右下']]){
   const [X,Y]=at(W*i/2,H*j/2);
   if(X<-.001||X>1280.001||Y<-.001||Y>720.001)continue;
   point(key,X,Y,label+'角缩放',null,{cls:'corner',corner:true});
  }
  const [topX,topY]=at(0,-H/2),offset=26*720/h;
  const [tx,ty]=at(0,-H/2-offset);
  const outside=ty<12*720/h||tx<10*1280/w||tx>1280-10*1280/w||ty>720-12*720/h;
  const [rx,ry]=outside?at(0,-H/2+offset):[tx,ty];
  line(topX,topY,rx,ry,'#e3efff',1,'none');
  point('rotate',rx,ry,'旋转 · 按住 Shift 吸附 15°','redo',{cls:'turn'});
 }
 return {line,point,handles,finish};
}
function armyGuides(d){
 const v=A.s.army,target=C.targetFor(v,A.s.actors);
 const light=pinColors.vanish,amber=pinColors.aim;
 const x=v.x+v.shift,y=v.bottom,k=clamp((v.top-v.y)/Math.max(1,y-v.y),.028,.98);
 const size=Math.min(655,Math.max(72,v.size*v.spread*.0047*Math.min(26,v.columns)*.46));
 const row=(u,scale)=>{
  if(v.shape==='blocks')u*=C.columnScale(v,u*scale);
  return [v.x+(v.shift+u)*scale,v.y+(y-v.y)*scale+v.tilt*.01*u*scale*scale];
 };
 for(const u of [-size,0,size])d.line(v.x,v.y,...row(u,1),light,.84);
 for(const j of [1,k])d.line(...row(-size,j),...row(size,j),light,.93,'none');
 d.line(0,v.y,1280,v.y,light,.5,'3 4');
 const [farX,farY]=row(0,k);
 d.line(farX,farY,farX+(farX>940?-155:155),farY,light,.87);
 d.point('vanish',v.x,v.y,'消失点','focus',{name:true});
 if(target){
  for(const u of [-.86,0,.86])d.line(...row(size*u,.65),target.x,target.y,amber,.84,'4 4');
  d.point('aim',target.x,target.y,target.id?'跟随 '+target.name:'朝向目标','move',{name:true});
 }
 d.point('far',farX+(farX>940?-155:155),farY,'远排','grip',{cls:'row-pin',name:true});
 d.point('near',x,y,'前排','grip',{cls:'row-pin',name:true});

}
// Drawing and hit testing share the projected directions, including a
// camera looking almost parallel to an axis. Keep targets in CSS pixels.
C.transformWidget=(()=>{
 const colors=['#ff676b','#61df96','#65afff'];
 const normal=([x,y])=>{const length=Math.hypot(x,y);return [x/length,y/length]};
 function layout(w,h,center,vectors,canTilt=true,scaleOnly=false,touch=false){
  const size=clamp(Math.min(w,h)*.19,touch?59:51,touch?83:72);
  const margin=Math.min(size*1.42+13,w*.46,h*.46);
  const raw=[center[0]*w/1280,center[1]*h/720];
  const [x,y]=raw.map((v,i)=>clamp(v,margin,(i?h:w)-margin));
  const linear=vectors||[[1,0],[0,1],[-.72,.694]];
  const unit=linear.map((v,i)=>Math.hypot(...v)>.001?normal(v):i===1?[0,-1]:[-.72,.694]);
  // Use a diagonal handle if the depth vector vanishes in a straight-on
  // view. A drag along it still moves on the world axis, not the screen.
  for(let i=1;i<3;i++){
   const free=([a,b])=>unit.slice(0,i).every(([u,v])=>u*a+v*b<.89);
   if(!free(unit[i]))unit[i]=[[-.8,.6],[.8,.6],[-.8,-.6],[.8,-.6],[0,-1],[0,1]].find(free)||unit[i];
  }
  return {w,h,x,y,raw,unit,linear,size,canTilt,scaleOnly,touch};
 }
 function markup(l,drag='',info='',mode='all'){
  const {w,h,x,y,size:r,unit,raw,touch,scaleOnly}=l,en=C.i18n.english;
  const labels=en?['Move X','Move Y',scaleOnly||mode==='scale'?'Scale from center':'Move Z','Pitch','Turn','Rotate','Move in view']:
   ['沿 X 轴移动','沿 Y 轴移动',scaleOnly||mode==='scale'?'以中心缩放':'沿 Z 轴移动','俯仰','转身','旋转','自由移动'];
  const hit=touch?22:14;
  function group(key,i,index,body){
   const name=labels[index]+(mode==='rotate'?(en?' · Drag left or right':' · 左右拖动'):'')+(en?' · Shift for precision':' · Shift 微调');
   return '<g class="axis-grip'+(mode==='rotate'?' scrub-axis':'')+(drag===key?' is-grabbed':'')+'" data-drag="axis-'+key+'" style="color:'+(colors[i]||'#fff')+'" aria-label="'+name+'"><title>'+name+'</title>'+body+'</g>';
  }
  let svg='<svg class="axis-guide" viewBox="0 0 '+w+' '+h+'" role="group" aria-label="'+(en?'Transform':'调整')+'"><g transform="translate('+x+' '+y+')">';
  if(Math.hypot(x-raw[0],y-raw[1])>1)svg+='<line x2="'+(raw[0]-x)+'" y2="'+(raw[1]-y)+'" stroke="white" opacity=".85" stroke-dasharray="3 4"/>';
  if(mode==='all'||mode==='rotate')for(const i of (l.canTilt?[2,0,1]:[2])){
   const dims=' rx="'+(i===0?r*.41:r)+'" ry="'+(i===1?r*.41:r)+'"';
   const [bx,by]=[[-.30,-.68],[.62,-.32],[.68,.73]][i].map(v=>v*r);
   const badge=mode==='rotate'?'<circle class="axis-badge" cx="'+bx+'" cy="'+by+'" r="10"/><text x="'+bx+'" y="'+(by+4)+'">'+'XYZ'[i]+'</text>':'';
   svg+=group('r'+'xyz'[i],i,i+3,'<ellipse'+dims+' class="axis-hit" stroke-width="'+hit+'"/><ellipse'+dims+' class="axis-edge"/><ellipse'+dims+' class="axis-line"/>'+badge);
  }
  if(mode==='rotate')svg+='<g><circle r="12" fill="#111923" stroke="#dde4f9"/><text y="4">↔</text></g>';
  if(mode==='scale')svg+=group('scale',2,2,'<path d="M0 0 L'+r+' '+r+'" class="axis-hit" stroke-width="'+hit+'"/><path d="M0 0 L'+r+' '+r+'" class="axis-edge"/><path d="M0 0 L'+r+' '+r+'" class="axis-line"/><rect x="'+(r-13)+'" y="'+(r-13)+'" width="26" height="26" rx="4" class="axis-badge"/><text x="'+r+'" y="'+(r+4)+'">S</text><circle r="5" class="axis-center"/>');
  if(mode==='all'||mode==='move')unit.forEach(([u,v],i)=>{
   if(mode==='move'&&scaleOnly&&i===2)return;
   const a=(r+9)*u,b=(r+9)*v,tx=(r+27)*u,ty=(r+27)*v;
   const path='M'+(12*u)+' '+(12*v)+'L'+a+' '+b;
   const tip=i===2&&scaleOnly?'<rect x="-4.5" y="-4.5" width="9" height="9" rx="1.5"/>':'<path d="M-5 -5L7 0L-5 5Z"/>';
   svg+=group('t'+'xyz'[i],i,i,'<path class="axis-hit" d="'+path+'L'+tx+' '+ty+'" stroke-width="'+hit+'"/><path class="axis-edge" d="'+path+'"/><path class="axis-line axis-stem" d="'+path+'"/><g class="axis-cap" transform="translate('+a+' '+b+') rotate('+Math.atan2(v,u)/rad+')">'+tip+'</g><circle class="axis-badge" cx="'+tx+'" cy="'+ty+'" r="10"/><text x="'+tx+'" y="'+(ty+4)+'">'+(i===2&&scaleOnly?'S':'XYZ'[i])+'</text>');
  });
  if(mode==='move'||mode==='all')svg+=group('xy',3,6,'<circle r="'+(touch?15:10)+'" class="axis-center"/><circle r="3.5" fill="white"/>');
  if(info){
   const px=clamp(20,-x+5,w-x-103),py=(y-r>46?-r-29:r+6);
   svg+='<g transform="translate('+px+' '+py+')"><rect width="98" height="22" rx="5" fill="#101725" opacity=".93"/><text x="49" y="15" fill="#fff">'+esc(info)+'</text></g>';
  }
  return svg+'</g></svg>';
 }
 // Integrate small steps. Pressing or releasing Shift mid-drag must never
 // rescale distance already travelled. Unwrap angles at the ±180° seam.
 function step(d,x,y,fine){
  const {layout:l,key}=d,px=x*l.w/1280,py=y*l.h/720;
  const [u,v]=d.last||[d.startX*l.w/1280,d.startY*l.h/720];
  const k=fine?.025:1;
  d.last=[px,py];d.dx=(d.dx||0)+(px-u)*k;d.dy=(d.dy||0)+(py-v)*k;
  if(key==='scale')return (d.dx+d.dy)/Math.SQRT2;
  if(d.mode==='rotate')return d.dx;
  if(key[0]==='r'){
   const angle=(a,b)=>Math.atan2((b-l.y)/(key==='ry'?.41:1),(a-l.x)/(key==='rx'?.41:1));
   const delta=angle(px,py)-angle(u,v);
   if(Math.hypot(px-l.x,py-l.y)>5&&Math.hypot(u-l.x,v-l.y)>5)d.turn=(d.turn||0)+k*Math.atan2(Math.sin(delta),Math.cos(delta))/rad;
   return d.turn||0;
  }
  const i='xyz'.indexOf(key[1]),[a,b]=l.unit[i];
  return d.dx*a+d.dy*b;
 }
 function bar(container,mode,onChange){
  const el=document.createElement('div');
  el.className='axis-strip';el.setAttribute('role','group');
  const names=C.i18n.english?['All','Move','Rotate','Scale']:['综合','移动','旋转','缩放'];
  el.setAttribute('aria-label',C.i18n.english?'Transform mode':'调整方式');
  for(const [i,k] of ['all','move','rotate','scale'].entries()){
   const b=document.createElement('button');
   b.type='button';b.dataset.axisMode=k;b.textContent=names[i];
   b.setAttribute('aria-pressed',String(k===mode));
   b.title=[C.i18n.english?'Drag along an arrow or around a ring':'顺着箭头移动，沿圆环旋转',
    C.i18n.english?'Move along one axis or drag the center':'拖动坐标轴或中心点',
    C.i18n.english?'Pick a ring and drag left or right · Shift for precision':'按住圆环左右拖动 · Shift 微调',
    C.i18n.english?'Drag S to resize':'拖动 S 调整大小'][i];
   b.addEventListener('click',e=>{
    e.stopPropagation();if(onChange(k)===false)return;
    for(const item of el.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===b));
   });
   el.append(b);
  }
  container.append(el);return el;
 }
 return {layout,markup,step,bar};
})();
let adjusting=false,held=null,axisMode='all',strip=null;
const axisButton=()=>$('canvas-tools').querySelector('[data-action=canvas-adjust]');
A.adjusting=()=>adjusting;
A.endAxis=()=>{held=null};
A.adjustMode=on=>{
 adjusting=!!on;held=null;
 if(on){
  A.canvasStand.off();A.directPose.off2D();A.showGuides=A.directPick=true;
  if(A.right!=='object')A.right='object';
 }
 A.syncAdjust();
};
A.syncAdjust=()=>{
 if(A.canvasStand.active()||A.directPose?.enabled2D()||A.maskTool||A.space)adjusting=false;
 if(!adjusting&&strip){strip.remove();strip=null}
 if(adjusting&&!strip)strip=C.transformWidget.bar($('canvas-tools'),axisMode,k=>{
  if(held)return false;
  axisMode=k;A.drawControls();$('stage').focus({preventScroll:true});
 });
 axisButton()?.setAttribute('aria-pressed',String(adjusting));
 if(adjusting)$('canvas-tools').querySelector('[data-action=canvas-select]').setAttribute('aria-pressed','false');
};
function transformLayout(active){
 if(!adjusting||!active||A.right!=='object'||A.many()||A.aimPick)return;
 const {target:t,box:b}=active,id=A.selection,actor=b.kind==='actor';
 if(!['label','actor'].includes(b.kind)||!t||t.bind||b.platform||b.pov)return;
 const p=C.placedStand(A.s.background,t);
 if(p?C.sceneLocked(A.s.background.view,id):A.positionLocked(id))return;
 const {width:w,height:h}=surface.getBoundingClientRect();
 if(w<72||h<72)return;
 const center=actor&&!p?C.planMarks(t).center:null;
 const xy=center||[b.x,b.y],vectors=p?A.canvasStand.directions(p,w,h):null;
 const l=C.transformWidget.layout(w,h,xy,vectors,actor||!!p,!p,matchMedia('(pointer:coarse)').matches);
 return {l,xy,p,actor};
}
function axisStart(base){
 const active=selection(),layout=transformLayout(active);
 if(!layout)return null;
 const {l,xy,p,actor}=layout,t=active.target,key=base.op.slice(5);
 if(!/^(xy|scale|t[xyz]|r[xyz])$/.test(key)||(!l.canTilt&&/^r[xy]$/.test(key)))return null;
 const world=p?A.canvasStand.begin(p.id,base.startX,base.startY):null;
 if(p&&!world)return null;
 const spinKey=actor?'rotation':p&&(t.id==='atlas-model'||p.projectile)?'modelRoll':'angle';
 const spin=t[spinKey]||0;
 return held={...base,key,mode:axisMode,layout:l,xy,world,target:t,actor,spinKey,spin,x:t.x,y:t.y,
  yaw:t.yaw||0,pitch:t.pitch||0,extent:actor?t.size:t.width};
}
function axisDraw(active){
 const spec=transformLayout(active);
 if(!spec)return false;
 const {l,p}=spec;
 const last=held?.target===active.target?held:null;
 const html=C.transformWidget.markup(last&&last.key[0]==='r'?last.layout:l,last?.key,last?.info,axisMode);
 if(overlay.last!==html){overlay.innerHTML=html;overlay.last=html}
 reframe(active.box,false);
 const en=C.i18n.english;
 $('cursor-tip').textContent=en?
  (p?'XYZ move':'XY move · S scale')+' · Drag a ring to rotate · Shift for precision':
  (p?'XYZ 移动':'XY 移动 · S 缩放')+' · 拖圆环旋转 · Shift 微调';
 return true;
}
function axisMove(d,x,y,e){
 const delta=C.transformWidget.step(d,x,y,e.shiftKey);
 if(d.world){
  d.info=A.canvasStand.transform(d.world,d,delta)||(C.i18n.english?'Out of view':'超出范围');
  return;
 }
 const {target:t,key:k,layout:l,actor}=d;
 const fix=n=>Number(n.toFixed(2));
 const move=(x,y)=>{t.x=clamp(fix(x),-1300,2600);t.y=clamp(fix(y),-1100,1850)};
 if(k==='xy'||k==='tx'||k==='ty'){
  move(d.x+(k==='ty'?0:d.dx*1280/l.w),d.y+(k==='tx'?0:d.dy*720/l.h));
  d.info=k==='xy'?Math.round(t.x)+', '+Math.round(t.y):k[1].toUpperCase()+' '+t[k[1]];
  if(t.facing==='point')C.syncActorFacing(t);
  return;
 }
 if(k==='tz'||k==='scale'){
  const size=clamp(Math.round(d.extent*Math.pow(2,delta/130)),actor?55:12,actor?1550:2800);
  t[actor?'size':'width']=size;
  d.info=size+' px';
 }else{
  const prop=k==='rx'?'pitch':k==='ry'?'yaw':actor?'rotation':'angle';
  const degrees=(k==='rx'?d.pitch:k==='ry'?d.yaw:d.spin)+delta;
  t[prop]=k==='ry'?C.turn(Math.round(degrees*10)/10):signed(degrees%360);
  d.info=k[1].toUpperCase()+' '+Number(t[prop].toFixed(1))+'°';
 }
 if(actor){
  if(t.facing==='point'&&(k==='ry'||k==='rx'))t.facing='fixed';
  // Both anchors come from the same rig projection. The player's saved
  // origin is at its feet, but a hand or a sword must not shift the pivot.
  const [u,v]=C.planMarks(t).center;
  move(t.x+d.xy[0]-u,t.y+d.xy[1]-v);
 }
}
A.drawControls=(hover,hide=false)=>{
 A.syncAdjust();
 const pose=A.directPose?.enabled2D();
 const on=!hide&&!!A.frame&&!!A.s&&A.showGuides;
 $('guides-btn').setAttribute('aria-pressed',String(A.showGuides));
 A.directPose?.paint2D(hide);
 extra.innerHTML='';
 overlay.hidden=!on||pose;
 if(A.layerOrder.sampling()){
  outline.hidden=overlay.hidden=true;
  $('cursor-tip').textContent=A.layerOrder.samplingSky()?'点击画面中的天空。Shift 点击补选，Esc 取消。':
   '点击表面取距离 · Shift 放到表面前方 · Esc 取消';return;
 }
 if(pose){outline.hidden=true;return}
 if(on&&A.canvasStand.active()){
  const ids=new Set(A.chosen()),d=diagram();
  extra.innerHTML=A.frame.boxes.filter(b=>ids.has(b.uid)).map(b=>A.markupBox(b,'')).join('');
  outline.hidden=true;A.canvasStand.guides(d);d.finish();return;
 }
 if(on&&A.many()){
  const ids=new Set(A.chosen()),boxes=A.frame.boxes.filter(b=>ids.has(b.uid));
  outline.hidden=overlay.hidden=true;
  // A group of flares has no pickable actor. Give it one bounded handle,
  // without intercepting clicks on the canvas through a full-size light.
  if(!boxes.length&&ids.size){
   const hidden=C.layers.index(A.s).hidden,points=[];
   for(const fx of A.s.fx){
    if(!ids.has(fx.uid)||!fx.visible||hidden.has(fx.uid))continue;
    const pos=C.resolvedFx(fx,A.frame.anchors);if(!pos)continue;
    const b={...C.fxBox(pos),uid:fx.uid};
    boxes.push(b);if(!A.positionLocked(fx.uid))points.push(b);
   }
   if(points.length){
    const d=diagram(),center=k=>points.reduce((n,b)=>n+b[k],0)/points.length;
    d.point('slide-group',center('x'),center('y'),C.i18n.english?'Move group':'移动编组','move',{cls:'fx-grab'});
    overlay.hidden=false;d.finish();
   }
  }
  extra.innerHTML=boxes.map(b=>A.markupBox(b,A.positionLocked(b.uid)?'fixed':'')).join('');
  const movable=A.moveSet().length;
  $('cursor-tip').textContent=C.i18n.english?
   (ids.size?ids.size+' selected'+(movable?'':' · Locked'):'Empty group'):
   (ids.size?'已选 '+ids.size+' 项'+(movable?'':' · 已锁定'):'空组');
  return;
 }
 if(!on){outline.hidden=true;if(!hide)$('cursor-tip').textContent='按 H 显示控制点';return}
 const d=diagram(),army=A.selection==='army'&&A.right==='object';
 if(A.maskGuides(d)){outline.hidden=true;d.finish();return}
 const active=selection();
 const selected=active&&(A.right==='look'||A.step!=='templates'||A.directPick);
 if(selected&&axisDraw(active))return;
 if(selected&&A.planeGuides(d,active.box)){
  outline.hidden=true;d.finish();
  $('cursor-tip').textContent=C.i18n.english?'Drag corners to adjust perspective':'拖动四角调整透视';
  return;
 }
 if(selected){reframe(active.box,true);if(!A.positionLocked(A.selection)||A.right==='look')d.handles(active.box)}
 else reframe(!army&&A.right==='object'?A.frame.boxes.find(b=>b.uid===hover):null,false);
 let tip='';
 if(A.right==='look'&&C.isSpot(active?.target)){
  const f=active.target,b=active.box;
  const h=clamp(b.y-70,165,540);
  const [dx,dy]=turnPoint(h*Math.tan(f.incline*rad)*(f.flip?-1:1),f.flipY?h:-h,b.angle*rad);
  d.line(b.x,b.y,b.x+dx,b.y+dy,pinColors.light,.62,'5 6');
  d.point('spot-axis',b.x+dx,b.y+dy,'聚光方向','spotlight',{name:true,cls:'lamp'});
  tip='拖灯头改变角度 · 拖光圈移动';
 }else if(A.right==='look'){
  const [x,y]=A.lightPin();
  d.line(...centerOfLight(),x,y,pinColors.light,.88,'4 5');
  d.point('light',x,y,A.s.light.source==='point'?'主光源':'平行光','sun',{name:true,cls:'lamp'});
  tip='拖太阳调整主光';
 }else if(A.selection==='bg'&&A.s.duel?.enabled){
  const lines=C.splitLines(A.s.duel),index=A.splitIndex();
  for(const [i,split] of lines.entries()){
   const current=i===index,suffix=i?'-'+i:'';
   d.point('split-center'+suffix,C.seamX(split,360),360,lines.length>1?'线 '+(i+1):'分界位置','move',{name:true});
   if(current)d.point('split-angle'+suffix,C.seamX(split,114),114,'角度','redo',{name:true});
  }
  tip='中点移动分隔线 · 上方圆点旋转 · Shift 吸附';
 }else if(A.pinned(A.selection)){
  tip='按 G 移动 3D 站位 · 按 P 调整动作';
 }else if(A.locked(A.selection)){
  tip='已锁定画布操作 · L 解锁';
 }else if(army&&A.s.army.show){
  armyGuides(d);tip='蓝色调透视 · 橙色调朝向';
 }else if(selected){
  tip='';
  if(active.box.platform){
   const {stand,top}=active.box;
   for(let i=0;i<4;i++)d.line(...top[i],...top[(i+1)%4],pinColors.stand,.75,'4 4');
   d.point('stand',...stand,'站脚点','feet',{name:true});
   tip='拖脚印调站位 · Shift 吸附格心';
  }
  if(active.box.kind==='actor'&&active.target.facing==='point'){
   const a=active.target;
   d.line(a.x,a.y,a.targetX,a.targetY,pinColors.aim,.92,'4 4');
   d.point('actor-aim',a.targetX,a.targetY,'朝向目标','focus',{name:true});
   tip=A.aimPick?'在画面上点选目标':'拖橙色靶心调整朝向';
  }
  if(active.box.kind==='actor'&&A.step==='actors'&&A.tab==='gear'&&active.target[A.hand]!=='none'){
   const p=A.frame.anchors.get(active.target.id)[A.hand];
   d.point('grip',p[0],p[1],A.hand==='right'?'右手握点':'左手握点','move',{name:true});
   tip='拖青色点微调握持';
  }
 }
 if($('footprints').hidden)$('cursor-tip').textContent=tip;
 d.finish();
};
const corners={nw:[-1,-1],ne:[1,-1],sw:[-1,1],se:[1,1]};
A.startControl=(op,x,y,before,proxy=false)=>{
 const base={op,before,startX:x,startY:y};
 if(op.startsWith('axis-'))return axisStart(base);
 if(op==='slide-group'){
  const group=A.moveSet();
  return A.many()&&group.length?{before,group,startX:x,startY:y}:null;
 }
 const v=A.s.army;
 if(op.startsWith('mask-')){
  const mask=A.maskDrag(op,x,y);return mask?{...base,...mask}:null;
 }
 if(op==='light'){const p=A.lightPin();return {...base,initial:proxy?[x,y,p[2]]:p}}
 if(op.startsWith('split-')&&A.s.duel?.enabled){
  const [,tool,n]=op.split('-'),index=Number(n)||0,split=C.splitLines(A.s.duel)[index];if(!split)return null;
  if(index!==A.splitIndex())A.chooseSplit(index);
  return {...base,op:'split-'+tool,index,initial:[split.center,split.angle]};
 }
 if(A.right==='look'?A.fxActive&&A.locked(A.fx):A.positionLocked(A.selection))return null;
 if(op==='vanish')return {...base,initial:proxy?[x,y]:[v.x,v.y]};
 if(op==='aim'){
  const t=C.targetFor(v,A.s.actors);return {...base,initial:proxy?[x,y]:[t.x,t.y]};
 }
 if(op==='far'||op==='near')return {...base,initial:[proxy&&op==='near'?x-v.x:v.shift,proxy?y:op==='far'?v.top:v.bottom]};
 const active=selection();if(!active)return null;
 const {target:t}=active, b=boundBox(active.box);
 if(/^plane-[0-3]$/.test(op)&&t.floatPanel&&b.panel){
  return {...base,target:t,points:t.floatPanel.points.slice(),index:2*Number(op.at(-1)),panel:b.panel};
 }
 if(op==='spot-axis')return {...base,target:t,angle:t.incline,h:clamp(active.box.y-70,165,540)};
 const angle=b.angle||0;
 if(op==='stand'&&b.platform)return {...base,box:b,target:t,initial:proxy?[x,y]:b.stand};
 if(op==='actor-aim')return {...base,target:t,initial:proxy?[x,y]:[t.targetX,t.targetY]};
 if(op==='grip')return {...base,axis:b.sprite.axes[A.hand],rot:angle,scale:t.size/32,hand:A.hand,values:{...t.hands[A.hand]},target:t};
 const size=b.kind==='actor'?'size':'width',rotation=b.kind==='actor'?'rotation':'angle';
 const drag={...base,target:t,box:b,x:t.x,y:t.y,size,rotation,value:t[size],angle:b.pov?t.angle:angle};
 if(op==='rotate')drag.startAngle=Math.atan2(y-b.y,x-b.x)/rad;
 if(corners[op]){
  const [i,j]=corners[op],vector=turnPoint(i*b.w,j*b.h,angle*rad);
  drag.vector=vector;drag.origin=[b.x-vector[0]*.5,b.y-vector[1]*.5];
 }
 return drag;
};
function syncControls(){
 const props=$('properties');
 for(const el of props.querySelectorAll('input[type=number][data-field]')){
  const [obj,key]=A.scope(el.dataset.field),v=obj?.[key];
  if(v!=null&&el.value!==String(v)){el.value=v;A.synchronise(el,v)}
 }
}
A.moveControl=(d,x,y,e)=>{
 if(d.op.startsWith('axis-')){axisMove(d,x,y,e);syncControls();return}
 const v=A.s.army,l=A.s.light,dx=x-d.startX,dy=y-d.startY;
 const t=d.target,[u,w,z]=d.initial||[0,0,0],op=d.op;
 if(op.startsWith('mask-')){A.moveMaskPoint(d,dx,dy);return}
 if(op.startsWith('plane-')){C.floatPlanes.drag(t,d.points,d.index,d.panel,dx,dy);return}
 if(op==='split-center'){
  const center=u+dx/12.8;
  C.moveSplit(A.s.duel,d.index,'center',Math.round(e.shiftKey?center/5:Math.abs(center-50)<1?50:center)*(e.shiftKey?5:1));
 }else if(op==='split-angle'){
  const angle=Math.atan2(246*Math.tan(w*rad)+dx,Math.max(2,246-dy))/rad;
  C.moveSplit(A.s.duel,d.index,'angle',Math.round(angle/(e.shiftKey?5:1))*(e.shiftKey?5:1));
 }else if(op==='stand'){
  const [U,V]=C.platformStandAt(t,d.box,u+dx,w+dy,e.shiftKey);
  C.movePlatformStand(t,A.s,U,V,d.box.middle);
 }else if(op==='light')A.placeLight(clamp(u+dx,0,1280),clamp(w+dy,0,720),z);
 else if(op==='actor-aim'){
  t.targetX=Math.round(clamp(u+dx,0,1280));t.targetY=Math.round(clamp(w+dy,0,720));
 }else if(op==='aim'){
  v.facing='point';
  v.targetX=Math.round(clamp(u+dx,0,1280));v.targetY=Math.round(clamp(w+dy,0,720));
 }else if(op==='vanish'){
  v.x=Math.round(clamp(u+dx,-360,1640));
  v.y=Math.round(clamp(w+dy,-360,v.top-4));
 }else if(op==='near'){
  v.bottom=Math.round(clamp(w+dy,v.top+4,950));v.shift=Math.round(clamp(u+dx,-800,800));
 }else if(op==='far')v.top=Math.round(clamp(w+dy,Math.max(0,v.y+4),Math.min(720,v.bottom-4)));
 else if(op==='grip'){
  // Back-project the screen delta into the moving wrist frame at fixed
  // viewing depth. A 3-axis numerical adjustment remains available too.
  const [U,V]=turnPoint(dx,dy,-d.rot*rad);
  if(dx||dy)t.hands[d.hand].auto=false;
  d.axis.forEach(([a,b],i)=>{
   const f='xyz'[i];
   t.hands[d.hand][f]=Math.round(clamp(d.values[f]+(a*U+b*V)/d.scale,-12,12)*10)/10;
  });
 }else if(op==='spot-axis'){
  const [du,dv]=turnPoint(dx,dy,-t.angle*rad);
  const rise=d.h+(t.flipY?dv:-dv);
  const angle=Math.atan2(d.h*Math.tan(d.angle*rad)+(t.flip?-du:du),Math.max(24,rise))/rad;
  t.incline=clamp(e.shiftKey?Math.round(angle/5)*5:Math.round(angle),-55,55);
 }else if(op==='slide'){
  t.x=Math.round(clamp(d.x+dx,-1300,2600));t.y=Math.round(clamp(d.y+dy,-1100,1850));
 }else if(op==='rotate'){
  const angle=(d.box.kind==='fx'?d.box.angle:d.angle)+Math.atan2(y-d.box.y,x-d.box.x)/rad-d.startAngle;
  t[d.rotation]=signed((e.shiftKey?Math.round(angle/15)*15:angle)+(d.box.kind==='fx'?d.angle-d.box.angle:0));
  if(d.box.kind==='actor'||d.box.pov){
   const [ox,oy]=turnPoint(d.x-d.box.x,d.y-d.box.y,(t[d.rotation]-d.angle)*rad);
   t.x=e.altKey?d.x:Math.round(d.box.x+ox);t.y=e.altKey?d.y:Math.round(d.box.y+oy);
  }
 }else if(d.vector){
  const [a,b]=d.vector,actor=d.box.kind==='actor';
  const fraction=1+(dx*a+dy*b)/Math.max(1,a*a+b*b)*(e.altKey?2:1);
  t[d.size]=Math.round(clamp(d.value*fraction,actor?55:12,actor?1550:d.box.platform?3600:2800));
  if(d.box.platform)delete t.blockScale;
  const factor=t[d.size]/d.value;
  const pivot=actor?[d.x,d.y]:d.box.pivot||[d.box.x,d.box.y];
  if(d.box.platform&&t.bind){syncControls();return}
  t.x=Math.round(clamp(d.x+(e.altKey?0:(pivot[0]-d.origin[0])*(factor-1)),-2800,3300));
  t.y=Math.round(clamp(d.y+(e.altKey?0:(pivot[1]-d.origin[1])*(factor-1)),-2800,3300));
 }
 if(t?.facing==='point')C.syncActorFacing(t);
 syncControls();
};
})();
