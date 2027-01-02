// Operator-only HUD. All coordinates come from the frame being presented,
// including object-fit: cover, banked lenses and non-16:9 desktop windows.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,{clamp}=C.performEngine;
const t=(cn,en)=>C.i18n?.english?en:cn;
const modeText=mode=>({survival:t('生存','Survival'),creative:t('创造','Creative'),off:t('建造关','Build off')})[mode];
const format=P.keys.format;
const corners=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,i>>2]);
const cubeEdges=corners.flatMap((_,i)=>[1,2,4].filter(k=>!(i&k)).map(k=>[i,i+k]));
const boxLoop=[[0,1],[1,2],[2,3],[3,0],[4,0],[4,1],[4,2],[4,3]];
function lines(path,cam,points,edges){
 const xy=points.map(p=>C.projectPoint(cam,p));
 let out='';
 for(const [i,j] of edges){
  const a=xy[i],b=xy[j];
  if(a.forward<.025||b.forward<.025)continue;
  out+='M'+a.x.toFixed(2)+' '+a.y.toFixed(2)+'L'+b.x.toFixed(2)+' '+b.y.toFixed(2);
 }
 path.setAttribute('d',out);
}
P.makeGuide=({d,q,el,on,focus,notice,preferences,persist})=>{
 const world=q.world,pin=el('cam-pin'),label=el('cam-label'),frustum=el('cam-lines'),meter=el('meter');
 const monitor=el('monitor'),shape=el('shape'),target=el('aim-name'),freeze=el('hotkey');
 let lensOpt=q.output.opt,lens={...C.orbitCamera(lensOpt),java:!!d.data.place};
 const lensCorners=()=>[[0,0],[1280,0],[1280,720],[0,720]].map(([x,y])=>C.unprojectPoint(lens,x,y,.61)).concat([lens.pos]);
 let pyramid=lensCorners();
 let width=monitor.clientWidth,height=monitor.clientHeight,prevFrame=null,last=-1,capture=false;
 const observer=new ResizeObserver(entries=>{
  const box=entries[0].contentRect;width=box.width;height=box.height;prevFrame=null;
 });
 observer.observe(monitor);
 const guideKey=el('mode-name');
 world.tell=notice;
 const cap=id=>format(preferences.keys[id]);
 preferences.mode=['creative','survival'].includes(preferences.mode)?preferences.mode:'off';
 world.set(preferences.mode);
 const legend=()=>format(preferences.freeze);
 function hitList(){
  if(!q.locked)return;
  const {rows,targets,force}=world.hits;
  el('force-crit').checked=force;
  el('crit-option').hidden=world.mode==='off'&&!d.draft.actors.some(a=>a.visible&&a.id!==q.current.p.id&&a.attackable!==false);
  el('hits').hidden=!rows.length;
  if(!rows.length)return;
  const list=el('hit-list'),thin=el('hit-recent');
  thin.hidden=rows.length<=targets.size;
  thin.textContent=world.hits.thinned?t('恢复之前的勾选','Restore previous selection'):t('每个目标只留最后一次','Keep latest per target');
  el('hits-n').textContent=t(rows.length+' 次',rows.length+(rows.length===1?' hit':' hits'));
  if(list.children.length!==rows.length){
   const fragment=document.createDocumentFragment(),seen=new Set();
   for(let i=rows.length-1;i>=0;i--){
    const r=rows[i],line=document.createElement('div'),name=document.createElement('strong');
    name.textContent='#'+r.no+' · '+r.name+(r.critical?t(' · 暴击',' · Critical'):'');
    line.append(name);
    for(const [part,title] of [['red',t('受击变红','Red tint')],['crit',t('暴击粒子','Crit')],['damage',t('伤害粒子','Damage')]]){
     // One tint per subject, two independent particle layers per strike.
     if(part==='red'&&seen.has(r.id))continue;
     const label=document.createElement('label'),box=document.createElement('input');
     box.type='checkbox';box.dataset.hit=String(i);box.dataset.part=part;
     box.setAttribute('aria-label',name.textContent+' '+title);
     label.append(box,document.createTextNode(title));line.append(label);
    }
    seen.add(r.id);fragment.append(line);
   }
   list.replaceChildren(fragment);
  }
  for(const box of list.querySelectorAll('[data-hit]')){
   const r=rows[Number(box.dataset.hit)],part=box.dataset.part;
   box.checked=part==='red'?targets.get(r.id).red:r[part].on;
  }
 }
 on(el('force-crit'),'change',e=>{world.hits.force=e.target.checked;focus()});
 on(el('hit-recent'),'click',()=>{world.hits.thin();hitList();q.draw();focus()});
 on(el('hit-list'),'change',e=>{
  const b=e.target;if(!b.matches('[data-hit]'))return;
  world.hits.toggle(Number(b.dataset.hit),b.dataset.part,b.checked);hitList();q.draw();
 });
 function sync(){
  hitList();
  const mode=world.mode,num=world.progress;
  const key=legend();
  el('freeze').querySelector('kbd').textContent=key;
  el('tips-key').textContent=key;el('help-key').textContent=key;
  el('help-run').textContent=cap('run')+' / '+cap('forward')+' × 2';
  for(const [id,node] of [['freeze',freeze],['run',el('runkey')]]){
   node.textContent=capture===id?t('按键…','Press…'):cap(id);
   node.setAttribute('aria-pressed',String(capture===id));
  }
  for(const btn of el('interact').children)btn.setAttribute('aria-pressed',String(btn.dataset.interaction===mode));
  const toggleKey=cap('interact'),switchKey=cap('mode'),mine=cap('attack'),use=cap('use');
  el('mode-help').textContent=mode==='off'?t(toggleKey+' 开启互动 · '+switchKey+' 切换模式',toggleKey+' to enable · '+switchKey+' to switch'):
    switchKey+t(' 切换 · ',' switch · ')+mine+(mode==='creative'?t(' 秒挖',' instant'):t(' 按住挖掘',' hold to mine'))+t('，',' · ')+use+t(' 放置或使用',' use');
  el('set-impact').hidden=!!num;
  el('impact').hidden=!num;
  el('chips').checked=!world.effect?.mineHit?.noChips;
  guideKey.textContent=modeText(mode);guideKey.dataset.active=String(mode!=='off');
  el('locate').checked=!!preferences.locate;
  el('change-count').textContent=world.changes?t('改动 '+world.changes+' 次',world.changes+' edits'):'';
  el('row-progress').hidden=!num;
  if(num){
   const slider=el('progress');
   slider.value=num;slider.style.setProperty('--progress',num+'%');
   slider.nextElementSibling.textContent=num+'%';
  }
  el('erase-impact').hidden=!world.active;
  prevFrame=null;
 }
 function set(mode){
  if(mode===world.mode)return;
  if(q.locked&&world.active)world.pin();
  world.set(mode);preferences.mode=mode;
  if(mode!=='off')preferences.buildMode=mode;
  sync();persist();q.draw();
  notice(mode==='off'?t('已关闭挖掘与放置','Mining and placement off'):
   mode==='creative'?t('创造 · 空手或工具单击秒挖','Creative · Instant break with a tool or empty hand'):
   t('生存 · 按住'+cap('attack')+'挖掘','Survival · Hold '+cap('attack')+' to mine'),1700);
 }
 function showPin(){
  preferences.locate=!preferences.locate;persist();sync();
 }
 const toggle=()=>set(world.mode==='off'?(preferences.buildMode==='creative'?'creative':'survival'):'off');
 const cycle=()=>set(world.mode==='creative'?'survival':'creative');
 on(el('toggle-interact'),'click',()=>{toggle();focus()});
 on(el('cycle'),'click',()=>{cycle();focus()});
 for(const btn of el('interact').children)on(btn,'click',()=>{set(btn.dataset.interaction);focus()});
 on(el('set-impact'),'click',()=>{if(world.preview()){sync();q.draw()}focus()});
 on(el('chips'),'change',e=>{world.chips(e.target.checked);sync();q.draw();focus()});
 on(el('locate'),'change',showPin);
 on(el('erase-impact'),'click',()=>{world.clear();sync();q.draw();focus()});
 for(const [id,node] of [['freeze',freeze],['run',el('runkey')]]){
  on(node,'click',()=>{
   capture=capture===id?false:id;sync();node.focus();
   if(capture)notice(t('按键盘或鼠标侧键，Esc 取消。','Press a key or mouse side button. Esc cancels.'));
  });
  on(node,'blur',()=>{if(capture===id){capture=false;sync()}});
 }
 function updateBinding(id,k){
  const other=P.keys.owner(preferences.keys,k);
  if(other&&other!==id){
   notice(t('该键已用于「'+P.keys.name(other)+'」，请在表演键位设置中调整。','Already used for '+P.keys.name(other)+'. Change it in Perform settings.'));
   return;
  }
  preferences.keys[id]=k;preferences.freeze=preferences.keys.freeze;
  capture=false;persist();sync();focus();notice(P.keys.name(id)+' · '+cap(id),950);
 }
 on(el('reset-key'),'click',()=>updateBinding('freeze','KeyQ'));
 function key(e,command){
  const k=command??e.code;
  if(capture){
   if(e.repeat)return true;
   if(k==='Escape'){capture=false;sync();focus();return true}
   if(!P.keys.accept(e)){
    notice(t('请按一个键或鼠标侧键。','Press a single key or a mouse side button.'));return true;
   }
   updateBinding(capture,P.keys.accept(e));return true;
  }
  if(!['KeyB','KeyV','KeyC'].includes(k)||e.altKey||e.metaKey)return false;
  if(!e.repeat){
   if(k==='KeyB')toggle();
   if(k==='KeyV')cycle();
   if(k==='KeyC')showPin();
  }
  return true;
 }
 function project(cam){
  if(lensOpt!==q.output.opt){lensOpt=q.output.opt;lens={...C.orbitCamera(lensOpt),java:!!d.data.place};pyramid=lensCorners()}
  const show=preferences.locate&&q.camera.mode!=='fixed'&&width>0&&height>0;
  const p=C.projectPoint(cam,lens.pos);
  const distance=Math.hypot(...cam.pos.map((v,i)=>v-lens.pos[i]));
  const hidden=!show||distance<.1;
  if(pin.hidden!==hidden)pin.hidden=hidden;
  if(hidden){if(frustum.getAttribute('d'))frustum.setAttribute('d','');return}
  const ratio=q.locked?Math.min(width/1280,height/720):Math.max(width/1280,height/720);
  const inX=Math.max(30,width/2-79),inY=Math.max(26,height/2-74);
  let x=(p.x-640)*ratio,y=(p.y-360)*ratio;
  const behind=p.forward<=.08;
  if(behind){
   x=p.horizontal>=0?width:-width;
   y=clamp(-p.vertical*80,-inY,inY);
  }
  const edge=Math.max(Math.abs(x)/inX,Math.abs(y)/inY,1);
  const outside=behind||edge>1;
  if(!outside)lines(frustum,cam,pyramid,boxLoop);
  else if(frustum.getAttribute('d'))frustum.setAttribute('d','');
  x/=edge;y/=edge;
  if(!q.locked&&x>width*.24&&y>height*.24)y=height*.22;
  pin.style.transform='translate(-50%,-50%) translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
  if(pin.dataset.off!==String(outside))pin.dataset.off=String(outside);
  el('cam-arrow').style.transform='rotate('+Math.atan2(y,x)+'rad)';
  const text=(behind?t('身后','Behind'):q.output.name)+' · '+distance.toFixed(1)+' m';
  if(label.textContent!==text)label.textContent=text;
 }
 function aim(cam){
  const hit=!q.locked?world.aim():null;
  if(target.hidden!==!hit)target.hidden=!hit;
  const hideMeter=!hit||!!hit.mob||world.progress===0;
  if(meter.hidden!==hideMeter)meter.hidden=hideMeter;
  if((!hit||hit.mob)&&shape.getAttribute('d'))shape.setAttribute('d','');
  if(!hit)return;
  if(hit.mob){
   const text=hit.name+(hit.locked?t(' · 锁定',' · Locked'):world.hits.force?t(' · 暴击',' · Critical'):'');
   if(target.textContent!==text)target.textContent=text;return;
  }
  const point=hit.cell||hit.object.at;
  const name=C.blockStates.base(hit.material);
  const display=C.resourceName('block/'+name)||name;
  const text=t(display,name.replaceAll('_',' '))+(world.progress?' · '+world.progress+'%':'');
  if(target.textContent!==text)target.textContent=text;
  meter.style.setProperty('--dig',world.progress+'%');
  let vs;
  if(!hit.object){
   const w=d.data.world,index=w.cells[d.blocks.field.index(point)],boxes=w.geometry?.[index];
   let lo=[0,0,0],hi=[1,1,1];
   if(boxes?.length&&boxes.length<128){
    lo=lo.map((_,i)=>Math.min(...boxes.map(b=>b[i])));hi=hi.map((_,i)=>Math.max(...boxes.map(b=>b[i+3])));
   }
   vs=corners.map(edge=>point.map((n,i)=>n+(edge[i]?hi[i]:lo[i])-d.data.origin[i]));
  }else{
   const p=hit.object,a=(p.heading-180)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),r=p.height/4;
   vs=corners.map(([i,j,k])=>{
    const x=(2*i-1)*r,z=(2*k-1)*r;
    return [c*x+s*z,(p.raise||0)+(p.cut==='upper'?r:0)+j*r*(p.cut==='full'?2:1),-s*x+c*z].map((v,i)=>v+point[i]-d.data.origin[i]);
   });
  }
  lines(shape,cam,vs,cubeEdges);
 }
 function draw(now){
  if(!d.frame||now-last<16||prevFrame===d.frame)return;
  last=now;prevFrame=d.frame;project(d.frame.cam);aim(d.frame.cam);
 }
 sync();
 return {key,sync,draw,legend,get capture(){return capture},dispose(){observer.disconnect();world.tell=null}};
};
})();
