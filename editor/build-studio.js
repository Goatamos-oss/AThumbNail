/* Build directly on the loaded world. This tool owns only the brush and
   its guides. Terrain, history and camera output all use the same field. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc}=A,F=C.buildField,B=C.buildBrush;
const S=C.blockStates,P=C.buildStatePanel;
const t=(a,b)=>C.i18n?.english?b:a;
const actions={add:'搭建',replace:'替换',inspect:t('状态','State'),erase:'破坏',restore:'还原',damage:'裂纹'};
const shapes={brush:'画笔',line:'直线',rect:'铺面',frame:'围框'};
const anchors={surface:'贴面',air:'悬空',level:'定高'};
const colors={add:'#70ffde',replace:'#ffcd6b',erase:'#ff7586',restore:'#94b8ff',damage:'#ffd077'};
const name=k=>C.resourceName('block/'+k);
const beltKey='athumbnail.builder.v1';
const defaults=['stone','grass_block','oak_planks','stone_bricks','glass','sea_lantern','oak_log','cherry_leaves','diamond_block'];
function buttons(k,rows,selected){
 return `<div class="build-options">${Object.entries(rows).map(([id,title])=>
  `<button type="button" data-brush="${k}" data-value="${id}" aria-pressed="${selected===id}">${title}</button>`).join('')}</div>`;
}
function range(label,k,lo,hi,value){
 return `<label class="build-range"><span>${label}</span><input type="range" data-count="${k}" min="${lo}" max="${hi}" value="${value}" aria-label="${label}"><input type="number" id="build-${k}" data-count="${k}" min="${lo}" max="${hi}" value="${value}" aria-label="${label}数值"></label>`;
}
C.setupBlockBuilder=(d,{view,draw:redraw,on,coords,markers,shelf,track,status,isShown,active,leave})=>{
 const f=d.blocks.field,ink=markers.getContext('2d'),library=F.materials();
 const list=new Set(library),materials=library.map(k=>'block/'+k);
 const body=view.closest('.space-body');
 const hud=Object.assign(document.createElement('div'),{id:'build-hud',hidden:true});
 const belt=Object.assign(document.createElement('div'),{id:'build-belt',hidden:true});
 belt.setAttribute('aria-label','搭建快捷栏');belt.setAttribute('role','group');
 view.parentElement.append(hud);track.after(belt);
 let recent=defaults.filter(k=>list.has(k)),slot=0;
 try{
  const saved=JSON.parse(localStorage.getItem(beltKey));
  if(Array.isArray(saved?.items))recent=[...new Set([...saved.items.filter(k=>list.has(k)),...recent])].slice(0,9);
  if(Number.isInteger(saved?.slot)&&recent[saved.slot])slot=saved.slot;
 }catch{}
 const tool={block:recent[slot]||library[0],action:'add',shape:'brush',anchor:'surface',
  damageMode:'paint',step:5,chips:true,plane:'auto',cut:'full',distance:5,level:f.low,thickness:1};
 const chosen=new Map();let sampled=null;
 tool.state=tool.block;
 let stamping='',pointer=null,draw=null,hit=null,pending=[],closed=false,texture=null,loaded='',
  hot=false,frame=0,alt=false;
 const focus=()=>view.focus({preventScroll:true});
 const busy=()=>!!draw;
 const props=()=>d.stands.filter(p=>p.cut&&isShown(p.id));
 const settings=()=>alt&&tool.action==='add'?{...tool,anchor:'air'}:tool;
 const hint=()=>tool.action!=='add'?
  ({inspect:t('点击方块编辑状态 · 松开滑块生效 · Ctrl+Z 撤销','Pick a block to edit · Release to apply · Ctrl+Z to undo'),damage:tool.damageMode==='clear'?'点击方块移除裂纹':'点击方块贴上裂纹，拖动滑块调整深浅',erase:'左键破坏方块 · 选「还原」可恢复存档地形',replace:'拖动更换材质 · 保留已有半砖的朝向',restore:'指向修改处恢复原地形 · 包括被擦掉的方块'})[tool.action]:
  ({surface:'左键连续搭建 · 拖动成笔 · 中键取样 · R 悬空',air:'对准空中放置 · 滚轮调远近 · R 回到贴面',level:'在同一高度搭建 · 滚轮升降 · H 回到贴面'})[tool.anchor];
 function mark(){
  for(const tile of shelf.querySelectorAll('[data-kind=block]'))tile.setAttribute('aria-pressed',String(tile.dataset.add==='block/'+tool.block));
 }
 function material(onlyState=false){
  if(onlyState&&belt.children[slot]){
   const here=belt.children[slot];
   here.innerHTML='<small>'+(slot+1)+'</small>'+A.thumb('build-block',tool.state,80,80);
   A.previews(here);return;
  }
  mark();
  const items=recent.map((k,i)=>`<button data-quick="${i}" aria-pressed="${i===slot}" title="${i+1} · ${esc(name(k))}" aria-label="${i+1} ${esc(name(k))}"><small>${i+1}</small>${A.thumb('build-block',chosen.get(k)||k,80,80)}</button>`).join('');
  belt.innerHTML=items;A.previews(belt);
  if(loaded===tool.block)return;
  const k=loaded=tool.block;texture=null;
  C.buildTiles(k).then(tiles=>{if(!closed&&loaded===k){texture=tiles;request()}}).catch(()=>{loaded=''});
 }
 function choose(k,raw,at){
  if(!list.has(k)||busy())return;
  if(!recent.includes(k))recent=[k,...recent.slice(0,8)];
  sampled=at?{at:at.slice(),raw}:null;
  if(raw)chosen.set(k,S.parse(raw)?raw:k);
  if(!F.canCut(k)||raw)tool.cut=B.cut(raw);
  slot=recent.indexOf(k);tool.block=k;tool.state=chosen.get(k)||k;
  if(['erase','restore','damage'].includes(tool.action)||tool.action==='inspect'&&!at)tool.action='add';
  try{localStorage.setItem(beltKey,JSON.stringify({items:recent,slot}))}catch{}
  material();update();
 }
 function sampledState(){
  if(!sampled)return;
  const raw=f.lookup(sampled.at);
  if(raw===sampled.raw)return;
  if(!S.parse(raw)||S.base(raw)!==tool.block){sampled=null;return}
  tool.state=sampled.raw=raw;chosen.set(tool.block,raw);
 }
 function changeState(el){
  if(busy())return;
  const host=$('lens'),scroll=host.scrollTop,open=!!host.querySelector('.build-state details[open]');
  const prev=tool.state;
  tool.state=P.change(prev,el,sampled?.at,f.lookup);
  const inPlace=tool.action==='inspect'&&sampled;
  const signal=C.redstone.source(tool.block)&&['powered','lit','power'].includes(el.dataset.state||el.dataset.stateScale);
  if(inPlace&&tool.state!==prev&&!revise(signal,true))tool.state=prev;
  chosen.set(tool.block,tool.state);
  receipt='';material(true);show();request();
  const fold=host.querySelector('.build-state details');
  if(fold)fold.open=open;
  const k=el.dataset.state||el.dataset.stateScale;
  const attr=el.dataset.stateScale?'data-state-scale':'data-state';
  const target=k?host.querySelector('['+attr+'="'+k+'"]'):el.hasAttribute('data-travel-number')?host.querySelector('[data-travel-number]'):null;
  target?.focus({preventScroll:true});host.scrollTop=scroll;
 }
 function revise(signal=false,inPlace=false){
  if(!sampled||busy())return false;
  const {at,raw}=sampled;
  if(f.lookup(at)!==raw){
   status(t('这个位置已变化，请重新取样','This block changed. Sample again.'));
   sampled=null;if(!inPlace)show();return false;
  }
  const cfg={...tool,action:'replace',shape:'brush',thickness:1};
  const objects=props();
  let {batch,reason}=B.candidates(f,B.gesture({at,axis:1,sign:1},cfg),cfg,objects);
  if(!batch.length&&(!signal||raw!==tool.state)){status(reason);return false}
  try{
   if(signal){
    const occupied=p=>objects.length&&C.occupiedCell({id:'',dim:f.dim,at:[p[0]+.5,p[1],p[2]+.5],heading:180,height:2,cut:'full'},objects);
    batch=C.redstone.resolve(f,batch.length?batch:[{at,value:raw}],occupied);
    batch=batch.filter(r=>r.value!==f.lookup(r.at));
   }
   if(batch.length){
    const replaced=batch.filter(r=>S.base(f.lookup(r.at))!==S.base(r.value));
    d.history.flush();d.blocks.warm();d.blocks.commit(batch,true);
    if(replaced.length)C.blockDamage?.dropCracks?.(d,replaced);
    d.history.flush();pointer=null;
    status(signal?t('已更新线路 · Ctrl+Z 撤销','Signal updated · Ctrl+Z to undo'):t('已更新方块 · Ctrl+Z 撤销','Block updated · Ctrl+Z to undo'));
   }else status(t('当前线路已是最新状态','Signal is already up to date'));
   tool.state=sampled.raw=f.lookup(at);chosen.set(tool.block,tool.state);
   if(!inPlace){material(true);show();request();focus()}
   return true;
  }catch(err){status(err.message);return false}
 }
 // Tracking a slider updates just the inspector. Commit one atomic undo
 // step on release, without regenerating a palette for every thumb pixel.
 function previewRange(el){
  const panel=$('build-inspector');
  if(el.value===''||!el.validity.valid)return;
  const k=el.dataset.stateScale;
  if(k){
   const pair=panel.querySelector('select[data-state="'+k+'"]');
   if(pair)pair.value=el.value;
  }else if(el.dataset.state==='extension'||el.hasAttribute('data-travel-number')){
   const range=panel.querySelector('[data-state=extension]'),input=panel.querySelector('[data-travel-number]');
   if(el!==range)range.value=el.value;
   if(el!==input)input.value=el.value;
   range.setAttribute('aria-valuetext',el.value+'%');
   panel.querySelector('.travel-ruler').style.setProperty('--travel',el.value+'%');
  }
 }
 function markMode(){
  $('build-enter').setAttribute('aria-pressed',String(active()&&tool.action!=='erase'));
  $('build-break').setAttribute('aria-pressed',String(active()&&tool.action==='erase'));
 }
 function show(){
  markMode();
  const add=tool.action==='add',host=$('lens');
  const damage=tool.action==='damage',inspect=tool.action==='inspect';
  if(inspect)sampledState();
  const selected=inspect&&sampled;
  const state=inspect&&!selected?'<div class="build-group inspect-empty">'+t('点场景里的方块，编辑它的状态。','Pick a block in the scene to edit its state.')+'</div>':
   inspect&&tool.cut!=='full'?'<div class="build-group inspect-empty">'+t('裁切过的半砖没有可调属性。','Cut slabs have no editable state.')+'</div>':
   inspect||add&&tool.cut==='full'||tool.action==='replace'?P.render(tool.state,sampled?.at,f.lookup,inspect):'';
  if(stamping&&damage){
   const h=d.draft.labels.find(l=>l.uid===stamping)?.mineHit;
   if(h?.step){tool.step=h.step;tool.chips=!h.noChips}
   else stamping='';
  }
  const marks=damage?`<div class="build-group" id="build-damage">
   ${buttons('damageMode',{paint:'添加裂纹',clear:'擦除裂纹'},tool.damageMode)}
   ${tool.damageMode==='clear'?'':range('裂纹深度','step',1,10,tool.step)+
   '<label class="build-attribute"><span>方块碎片</span><input type="checkbox" id="build-chips" '+(tool.chips?'checked':'')+'></label>'}
  </div>`:'';
  const brushTip={add:'单击放一格，按住左键拖动绘制。',replace:'单击替换一格，按住左键拖动替换。',erase:'左键破坏一格，拖动可连续挖。用「还原」补回原地形。',restore:'点击挖掉或修改过的位置，恢复存档里的方块。'}[tool.action];
  const anchor=add?`<div class="build-group"><b>落点</b>${buttons('anchor',anchors,tool.anchor)}
   ${tool.anchor==='air'?range('距离','distance',1,64,tool.distance):tool.anchor==='level'?range('高度 Y','level',f.low,f.high,tool.level):''}</div>`:'';
  const cuts=F.canCut(tool.block)?buttons('cut',{full:'整块',lower:'下半砖',upper:'上半砖'},tool.cut):'';
  const shape=add?`<div class="build-group"><b>方块</b>${cuts}
    ${range('厚度','thickness',1,32,tool.thickness)}
    ${tool.anchor==='level'?'':`<label class="build-plane">绘制平面<select id="build-plane">${A.option({auto:'自动 · 顺着落点',1:'水平 · XZ',0:'竖直 · YZ',2:'竖直 · XY'},tool.plane)}</select></label>`}</div>`:'';
  host.innerHTML=`<section id="build-inspector">
    <div class="build-title">${A.thumb('build-block',tool.state,84,84)}<div><b class="cut">${inspect&&!selected?t('方块状态','Block state'):esc(name(tool.block))}</b>
    <small id="build-size">本工程修改 ${f.size} 格</small></div><button type="button" id="build-done" title="回到选择工具 (Esc)">完成</button></div>
    <div class="build-group">${buttons('action',actions,tool.action)}${damage||inspect?'':buttons('shape',shapes,tool.shape)}</div>${marks}
    ${state}
    ${anchor}${shape}
    <div class="build-tips"><span>${damage||inspect?hint():tool.shape==='brush'?brushTip:tool.shape==='line'?'拖动连成直线，Shift 锁定在轴上。':'从一个角拖到对角，Shift 画正方形。'}</span>
    ${inspect?'':damage?'<span>Ctrl+Z 撤销</span>':'<span>Delete 切换搭建 / 破坏</span>'}
    <span>右键转镜头　中键取样　1–9 选材质</span>
    ${damage||inspect?'':'<span>R 悬空　H 定高　Ctrl+Z 撤销整笔</span>'}</div>
    <small>仅保存在工程里，原存档保持不变。</small>
   </section>`;
  const ui=$('build-inspector');A.previews(ui);
  ui.onclick=e=>{
   if(busy())return;
   const control=e.target.closest('[data-state-reset],[data-wire-shape]');
   if(control){changeState(control);return}
   if(e.target.closest('#wire-evaluate')){revise(true);return}
   if(e.target.closest('#build-revise')){revise();return}
   const b=e.target.closest('[data-brush]');
   if(b)set(b.dataset.brush,b.dataset.value);
   if(e.target.closest('#build-done'))leave();
  };
  ui.oninput=e=>{
   const el=e.target,k=el.dataset.count;
   if(el.matches('[data-state-scale],[data-travel-number],[data-state=extension]')){previewRange(el);return}
   if(el.id==='build-chips'){tool.chips=el.checked;retouch();return}
   if(k&&el.value!==''&&el.validity.valid){tool[k]=Number(el.value);sync(k);request();if(k==='step')retouch()}
  };
  ui.onchange=e=>{
   const el=e.target,k=el.dataset.count;
   if(el.matches('[data-state],[data-auto-link],[data-state-scale],[data-travel-number]')){
    e.stopPropagation();
    if(el.hasAttribute('data-travel-number'))el.value=el.value===''?S.travel(S.parse(tool.state)):C.clamp(Math.round(+el.value),0,100);
    changeState(el);return;
   }
   if(k){
    if(el.value!=='')tool[k]=C.clamp(Math.round(Number(el.value)),+el.min,+el.max);
    sync(k);request();
    if(k==='step')retouch();
   }
   if(el.id==='build-plane')set('plane',el.value);
  };
  ui.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();focus()}};
  paint();
 }
 function retouch(){
  if(!stamping||tool.action!=='damage'||tool.damageMode!=='paint')return;
  const label=d.draft.labels.find(l=>l.uid===stamping);
  if(!label?.mineHit||C.sceneLocked(d,stamping))return;
  const step=tool.step,noChips=!tool.chips;
  if(label.mineHit.step===step&&label.mineHit.noChips===noChips)return;
  label.mineHit={...label.mineHit,step,noChips};
  d.shotsStale=true;d.history.schedule();redraw();
 }
 function stamp(source){
  try{
   const step=tool.damageMode==='paint'?tool.step:0;
   if(step){
    const found=C.blockDamage.crackedOn(d.draft.labels,d.stands,C.sceneDimension(d.data),source.cell,source.object?.id);
    if(found.size){
     stamping=found.values().next().value;
     if(C.sceneLocked(d,stamping)||source.object&&C.sceneLocked(d,source.object.id)){
      stamping='';status(C.i18n.english?'Unlock the block or crack layer first':'先解锁方块或裂纹图层');return;
     }
     pointer=null;show();status(C.i18n.english?'Selected cracks · adjust the slider':'已选中裂纹 · 拖动滑块调整');return;
    }
   }
   stamping=C.blockDamage.stamp(d,source,step,tool.chips)||'';
   d.shotsStale=true;d.history.flush();pointer=null;
   receiptVersion=d.blocks.version;
   receipt=step?'已添加裂纹 · Ctrl+Z 撤销':'已擦除裂纹 · Ctrl+Z 撤销';
   status(receipt);redraw();
  }catch(e){status(e.message)}
  paint();
 }
 function sync(k){
  for(const el of $('lens').querySelectorAll('[data-count="'+k+'"]'))if(+el.value!==tool[k]||el.value==='')el.value=tool[k];
 }
 function update(){
  if(!active())return;
  show();status(hint());focus();
 }
 function set(k,value){
  receipt='';stamping='';
  if(k==='anchor'){
   if(value==='level'&&tool.anchor!=='level'){
    const c=d.frame?.cam;
    const y=hit?.at?.[1]??lastY??(c?Math.floor(c.pos[1]+f.low)-1:f.low);
    tool.level=C.clamp(y,f.low,f.high);
   }
   tool.action='add';
  }
  tool[k]=value;update();
 }
 function visibility(){
  const show=active();
  if(hot===show)return;
  hot=show;body.classList.toggle('building',show);
  belt.hidden=!show;hud.hidden=!show;
  if(!show){stamping='';cancel();pointer=null;hit=null;alt=false;receipt='';view.style.cursor=''}
  else{view.style.cursor='crosshair';markers.hidden=false}
 }
 let lastY=null,receipt='',receiptVersion=0;
 function request(){
  if(!frame&&active()&&!closed)frame=requestAnimationFrame(()=>{frame=0;paint()});
 }
 function aim(xy,options,p=props()){
  return d.frame&&xy?B.target(f,d.frame.cam,...xy,options,p):null;
 }
 function paint(){
  if(!active()||closed)return;
  markers.hidden=false;
  ink.setTransform(markers.width/1280,0,0,markers.height/720,0,0);
  ink.clearRect(0,0,1280,720);
  if(!d.frame)return;
  if(tool.action==='inspect'&&sampled&&f.lookup(sampled.at)!==sampled.raw){
   sampledState();material(true);show();
  }
  const c=d.frame.cam,guide=C.buildPreview(ink,c,d.data.origin);
  const cfg=draw?.settings||settings(),objects=props();
  const size=$('build-size');if(size&&size.textContent!=='本工程修改 '+f.size+' 格')size.textContent='本工程修改 '+f.size+' 格';
  pending=pending.filter(row=>row.version>d.frame.buildRevision&&row.version<=d.blocks.version);
  for(const row of pending)if(row.version===d.blocks.version||row.version>=(d.blocks.version-6)){
   const rows=row.batch.filter(r=>r.value===null?f.lookup(r.at)===f.original(r.at):f.lookup(r.at)===r.value);
   guide.batch(rows,row.color,row.texture);
  }
  hit=draw?.stroke.start||aim(pointer,cfg,objects);
  let message=cfg.action==='add'&&cfg.anchor==='level'?'对准 Y '+cfg.level+' 所在平面':
   cfg.action==='add'&&cfg.anchor==='surface'?'指向方块，或按 R 凭空搭建':'移动鼠标选择落点';
  let bad=false;
  if(cfg.action==='inspect'){
   const at=sampled?.at;
   if(at){
    const cells=[{at,part:B.cut(sampled.raw)}];
    const mate=S.mate(S.parse(sampled.raw));
    if(mate){
     const other=S.neighbor(at,mate.offset);
     if(S.paired(S.parse(f.lookup(other)),mate))cells.push({at:other,part:'full'});
    }
    guide.batch(cells,'#68f0d4',null,true);
   }
   if(hit&&!hit.source.object)guide.batch([{at:hit.at,part:B.cut(hit.source.material)}],'#ffda83',null,true);
   const target=hit?.at||at;
   message=target?t('方块状态','Block state')+'　X '+target[0]+'   Y '+target[1]+'   Z '+target[2]:hint();
  }else if(hit&&cfg.action==='damage'){
   const at=hit.at;
   if(!hit.source.object)guide.batch([{at,part:B.cut(hit.source.material)}],colors.damage,null,true);
   message=cfg.damageMode==='paint'?(C.i18n.english?'Crack ':'裂纹 ')+cfg.step+'/10':'擦除裂纹';
  }else if(hit){
   lastY=hit.at[1];
   const stroke=draw?.stroke||B.gesture(hit,cfg);
   const result=B.candidates(f,stroke,cfg,objects),{batch,bounds,missed}=result;
   const tint=colors[cfg.action],wantTiles=cfg.action==='add'||cfg.action==='replace';
   bad=!batch.length;
   if(!draw&&cfg.action==='add')guide.grid(hit);
   if(bad)guide.batch([{at:hit.at,part:cfg.cut}],'#ff7776',null,true);
   else guide.batch(batch,tint,wantTiles?texture:null);
   if(draw&&batch.length>1)guide.batch([{at:stroke.tip,part:cfg.cut}],tint,null,true);
   if(bad)message=result.reason||'请重新选择落点';
   else if(draw){
    const dim=bounds[1].map((n,i)=>n-bounds[0][i]+1).join(' × ');
    message=dim+'　'+actions[cfg.action]+' '+batch.length+' 格'+(missed?' · 跳过 '+missed+' 格':'')+'　Esc 取消';
   }else{
    const [x,y,z]=hit.at;
    message=(cfg.action==='add'?anchors[cfg.anchor]+(cfg.anchor==='air'?' '+cfg.distance+' 格':''):actions[cfg.action])+'　X '+x+'   Y '+y+'   Z '+z;
   }
  }
  if(!pointer&&!draw&&receipt&&receiptVersion===d.blocks.version)message=receipt;
  if(hud.textContent!==message)hud.textContent=message;
  hud.classList.toggle('invalid',bad);
 }
 function wheel(e){
  if(!active())return false;
  if(busy())return true;
  alt=e.altKey;pointer=coords(e);
  const cfg=settings();
  if(cfg.action!=='add'||cfg.anchor==='surface')return false;
  const dir=Math.sign(e.deltaY)*(e.shiftKey?4:1);
  if(cfg.anchor==='level'){tool.level=C.clamp(tool.level-dir,f.low,f.high);sync('level')}
  else{tool.distance=C.clamp(tool.distance+dir,1,64);sync('distance')}
  request();return true;
 }
 function key(e){
  const k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey;
  const consume=()=>{e.preventDefault();return true};
  if(busy()){
   if(k==='escape'){cancel();status('已取消这笔搭建')}
   return consume();
  }
  if(cmd)return false;
  if(k==='alt'){alt=true;request();return consume()}
  if(e.altKey)return false;
  if(k==='escape'||k==='b'||k==='v'){if(!e.repeat)leave();return consume()}
  if(/^[1-9]$/.test(k)){
   if(!e.repeat)choose(recent[Number(k)-1]);return consume();
  }
  if(k==='r'||k==='h'){
   const next=k==='r'?'air':'level';
   if(!e.repeat)set('anchor',tool.action==='add'&&tool.anchor===next?'surface':next);
   return consume();
  }
  if(k==='delete'||k==='backspace'){
   if(!e.repeat)set('action',tool.action==='erase'?'add':'erase');return consume();
  }
  return false;
 }
 function pick(xy){
  const s=aim(xy,{...tool,action:'pick'})?.source;
  if(tool.action==='inspect'&&s?.object){status(t('独立方块请用选择工具调整','Select this standalone prop with the selection tool'));return}
  let raw=s?.object?d.draft.labels.find(a=>a.uid===s.object.id)?.resource?.slice(6):s?.material;
  let at=s?.object?null:s?.cell;
  // The moving cap can cover most of the base from the user's viewpoint.
  // Sampling either end edits the same mechanism, also at 1% travel.
  if(at&&S.base(raw)==='piston_head'){
   const mate=S.mate(S.parse(raw));
   if(mate){
    const tail=S.neighbor(at,mate.offset),other=f.lookup(tail);
    if(S.paired(S.parse(other),mate)){raw=other;at=tail}
   }
  }
  const k=S.base(raw);
  if(!list.has(k)){status(s?'这种方块暂不支持取样，试试左侧材质。':'用鼠标中键点一个已有方块');return}
  choose(k,raw,at);status(tool.action==='inspect'?hint():'已取样 · '+name(k));
 }
 function move(e){
  if(!active()||d.loading||!e.isPrimary)return;
  if(draw&&e.pointerId!==draw.id)return;
  if(e.buttons&&!draw){pointer=null;request();return}
  pointer=coords(e);alt=e.altKey;receipt='';
  if(draw){
   const next=B.endpoint(f,draw.cam,draw.stroke.start,...pointer,e.shiftKey,draw.settings.shape);
   if(next)draw.stroke.extend(next);
  }
  request();
 }
 function down(e){
  if(!active()||d.loading||!e.isPrimary)return;
  if(e.button!==0&&e.button!==1){if(busy())e.stopImmediatePropagation();return}
  e.preventDefault();e.stopImmediatePropagation();
  if(busy()||!d.frame||e.buttons&2)return;
  d.nav.release();focus();alt=e.altKey;pointer=coords(e);
  if(e.button===1||tool.action==='inspect'){pick(pointer);return}
  const cfg={...settings()},start=aim(pointer,cfg);
  if(!start){paint();status(hud.textContent);return}
  d.history.flush();
  if(cfg.action==='damage'){stamp(start.source);return}
  draw={id:e.pointerId,cam:d.frame.cam,stroke:B.gesture(start,cfg),settings:cfg,from:pointer};
  view.setPointerCapture(e.pointerId);paint();
 }
 function release(){
  const id=draw?.id;draw=null;
  if(id!=null&&view.hasPointerCapture(id))view.releasePointerCapture(id);
 }
 function cancel(){
  if(!draw)return;
  release();request();
 }
 function finish(e){
  if(!draw||e.pointerId!==draw.id||e.button!==0)return;
  e.preventDefault();e.stopImmediatePropagation();
  const {settings:cfg,stroke,from}=draw;
  if(coords(e).some((n,i)=>Math.abs(n-from[i])>.1))move(e);
  const {batch,reason,missed}=B.candidates(f,stroke,cfg,props());
  release();
  if(!batch.length){status(reason);paint();return}
  try{
   d.blocks.warm();d.blocks.commit(batch);
   pending.push({version:d.blocks.version,batch,color:colors[cfg.action],texture:cfg.action==='add'||cfg.action==='replace'?texture:null});
   d.history.flush();
   // Keep the just-placed block visible. Recast only on actual movement
   // or another click, so an air placement doesn't immediately turn red.
   pointer=null;
   receiptVersion=d.blocks.version;
   receipt='已'+actions[cfg.action]+' '+batch.length+' 格'+(missed?' · 跳过 '+missed+' 格':'')+' · Ctrl+Z 撤销整笔';
   status(receipt);
  }catch(err){status(err.message)}
  paint();
 }
 on(view,'pointerdown',down);on(view,'pointermove',move);
 on(view,'pointerleave',()=>{if(!draw){pointer=null;alt=false;request()}});
 on(view,'pointerup',finish);
 for(const event of ['pointercancel','lostpointercapture'])on(view,event,e=>{if(draw?.id===e.pointerId)cancel()});
 on(window,'blur',()=>{if(active()){alt=false;pointer=null;cancel();request()}});
 on(window,'keyup',e=>{if(alt&&!e.altKey){alt=false;request()}});
 on(belt,'click',e=>{
  const btn=e.target.closest('[data-quick]');if(btn)choose(recent[+btn.dataset.quick]);
 });
 return {active,hint,mark,markMode,choose,materials,busy,show,visibility,paint,wheel,key,
  enter(anchor,action='add'){
   if(anchor)tool.anchor=anchor;
   if(action==='erase')tool.shape='brush';
   tool.action=action;stamping='';receipt='';material();visibility();
  },
  exit(){sampled=null;cancel();d.blocks.finishLive();visibility()},
  close(){closed=true;cancel();cancelAnimationFrame(frame);pending=[];belt.remove();hud.remove()}
 };
};
})();
