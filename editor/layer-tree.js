// Folder selection is an editor concern. Keep the canvas and drag handlers
// working on original objects so selection never changes their transforms.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon,esc,btn,act}=A,M=C.layers,id=C.subjectId;
const L=(cn,en)=>C.i18n.english?en:cn;
const folders=()=>A.s.layerGroups||[],index=()=>M.index(A.s);
const group=k=>folders().find(g=>g.id===k);
const folder=()=>A.right==='object'&&group(A.layerFolder);
const special=k=>k==='bg'||k==='army';
const objects=()=>M.objects(A.s);
const find=k=>k==='bg'?A.s.background:k==='army'?A.s.army:objects().find(v=>id(v)===k);
const kind=v=>v===A.s.background?'bg':v===A.s.army?'army':A.s.fx.includes(v)?'fx':v.uid?'current-label':'actor';
const name=v=>v.layerName||({
 bg:()=>L('背景','Background'),army:()=>L('人群','Crowd'),actor:()=>v.name,
 fx:()=>C.i18n.text(C.fxById[v.id]?.name||'效果'),
 'current-label':()=>v.text?.trim?.().replace(/\s+/g,' ').slice(0,52)||C.i18n.text(C.elementName(v)||'图片')
})[kind(v)]();
const note=()=>A.toast(L('图层已锁定，请先解锁。','Unlock this layer first.'));
const panel=document.createElement('section');
panel.setAttribute('translate','no');
panel.id='layer-tree';panel.hidden=true;panel.setAttribute('aria-label','图层列表');
$('library').append(panel);
const collapsed=new Set();
const isolated=new Map();
let multi=false,effectsOpen=false,anchor='',query='',moving='',brushing=null,edit='',activeRow='';
function reset(){
 closeMenu();
 isolated.clear();
 effectsOpen=multi=false;collapsed.clear();anchor=query=moving=edit=activeRow=A.layerFolder='';brushing=null;
}
function show(on=panel.hidden){
 if(A.space&&on)return;
 panel.hidden=!on;
 $('library').classList.toggle('show-layer-tree',on);
 for(const node of $('library').children)if(node!==panel)node.inert=on;
 $('layer-mobile').setAttribute('aria-expanded',String(on));
 $('layer-open').setAttribute('aria-expanded',String(on));
 if(!on){panel.replaceChildren();edit='';multi=false;return}
 $('editor').classList.remove('no-left');
 $('editor').dataset.fold='library';
 paint(true);
}
function match(keys){
 const n=index();
 const result=folders().find(g=>{
  const children=n.leaves(g.id);
  return children.length===keys.length&&children.every(k=>keys.includes(k));
 });
 if(result)A.layerFolder=result.id;
}
function pick(keys,g){
 A.directPose?.off2D();A.canvasStand.off();
 A.setPicks(keys);
 if(g){
  A.layerFolder=g;A.right='object';
 }else A.layerFolder='';
}
function select(k,add=false,range=false){
 const n=index(),g=n.groups.get(k),list=g?n.leaves(k):[k];
 if(special(k)){A.selectObject(k,false);anchor=k}
 else if(add||range){
  let items=list;
  if(range&&anchor){
   const order=[...panel.querySelectorAll('[data-layer-row]')].map(v=>v.dataset.layerRow);
   const a=order.indexOf(anchor),b=order.indexOf(k);
   if(a>=0&&b>=0)items=order.slice(Math.min(a,b),Math.max(a,b)+1).filter(v=>!special(v)).flatMap(n.leaves);
  }
  const prev=A.chosen(),remove=!range&&items.every(v=>prev.includes(v));
  pick(remove?prev.filter(v=>!items.includes(v)):[...new Set([...(range?[]:prev),...items])]);
  if(!range)anchor=k;
 }else{pick(list,g?.id);anchor=k}
 activeRow=k;
 A.refresh(true);
}
const choose=()=>folder()?.id||A.chosen()[0]||A.selection;
function rename(k,raw){
 const v=group(k)||find(k);if(!v)return;
 const s=raw.trim(),target=group(k)?'name':'layerName';
 if(!s&&!group(k)){A.change(()=>{delete v.layerName});return}
 if(!M.title(s)){A.toast(L('名称请用 1–64 个字符，不含尖括号。','Use 1–64 characters, without angle brackets.'));paint();return}
 A.change(()=>{v[target]=s});
}
function beginTitle(k){
 if(!k||!group(k)&&!find(k))return;
 show(true);
 for(const parent of index().parents(k))collapsed.delete(parent);
 edit=k;query='';paint();
 const input=$('layer-title');
 if(input){input.focus();input.select()}
}
function inherited(k,prop,n=index()){
 return n.parents(k).find(g=>n.groups.get(g)[prop]);
}
function view(k,n=index()){
 const g=n.groups.get(k),v=g||find(k);
 if(!v)return {};
 const ownHidden=g?!!g.hidden:k==='bg'?!!v.layerHidden:k==='army'?!v.show:v.visible===false;
 const hiddenBy=inherited(k,'hidden',n),lockedBy=inherited(k,'locked',n);
 return {hidden:!!hiddenBy||ownHidden,locked:!!lockedBy||(g?!!g.locked:A.locked(k,n)),hiddenBy,lockedBy};
}
function mark(k,prop,on){
 const g=group(k);
 if(g){if(on)g[prop]=true;else delete g[prop];return}
 const o=find(k);if(!o)return;
 if(prop==='locked'){
  for(const d of A.lockGroup(k)){
   if(on)d.canvasLocked=true;else delete d.canvasLocked;
  }
 }else if(k==='bg'){
  if(on)o.layerHidden=true;else delete o.layerHidden;
 }else{
  if(k==='army'){o.show=!on;o.layerListed=true}else o.visible=!on;
  delete o.overflow;
 }
}
function modes(list,prop,on){
 const n=index(),targets=new Set(list);
 for(const k of targets){
  const parent=inherited(k,prop,n);
  if(parent&&!targets.has(parent)){
   if(targets.size===1){
    A.toast(L('请先调整上级组「','Change parent folder “')+n.groups.get(parent).name+L('」的状态。','” first.'));
    show(true);
   }
   targets.delete(k);
  }
 }
 if(!targets.size)return;
 A.change(()=>{for(const k of targets)mark(k,prop,on)});
}
function toggle(k,prop){
 const keys=k?[k]:folder()?[A.layerFolder]:A.chosen().length?A.chosen():[A.selection],n=index();
 modes(keys,prop,!keys.every(t=>view(t,n)[prop]));
}
function allKeys(){
 return [...objects().map(id),...folders().map(g=>g.id),...(A.s.army.show||A.s.army.layerListed?['army']:[]),'bg'];
}
function all(prop){
 const n=index(),keys=allKeys(),on=prop==='locked'?!keys.every(k=>view(k,n).locked):!keys.some(k=>view(k,n).hidden);
 modes(keys,prop,on);
}
// Alt-click one column to compare a layer in isolation. Preserve exceptions
// in siblings and nested folders when switching targets or returning.
function flagSnapshot(prop){
 return allKeys().map(key=>{
  const g=group(key),obj=g||find(key);
  const fields=g?[prop]:prop==='locked'?['canvasLocked']:key==='bg'?['layerHidden']:
   key==='army'?['show','layerListed']:['visible','overflow'];
  return [key,fields.map(field=>Object.hasOwn(obj,field)?[field,obj[field]]:[field])];
 });
}
function restoreFlags(before){
 for(const [key,fields] of before){
  const obj=group(key)||find(key);
  if(obj)for(const row of fields){
   if(row.length===1)delete obj[row[0]];else obj[row[0]]=row[1];
  }
 }
}
function isolate(k,prop){
 const previous=isolated.get(prop),current=flagSnapshot(prop);
 const match=previous&&previous.after===JSON.stringify(current);
 if(match&&previous.key===k){
  A.change(()=>restoreFlags(previous.before));isolated.delete(prop);return;
 }
 const before=match?previous.before:current;
 const n=index(),keep=new Set([k,...n.parents(k),...n.leaves(k)]);
 for(const g of n.groups.keys())if(n.parents(g).includes(k))keep.add(g);
 const outside=allKeys().filter(t=>!keep.has(t));
 A.change(()=>{
  for(const t of outside)mark(t,prop,true);
  for(const t of keep)mark(t,prop,false);
 });
 isolated.set(prop,{key:k,before,after:JSON.stringify(flagSnapshot(prop))});
}
// Both strips and both trees use the row under the pointer. In particular
// a locked or hidden row need not be selectable on the canvas.
let closeMenu=()=>{};
A.layerMenu=(e,title,actions)=>{
 e.preventDefault();e.stopPropagation();closeMenu();
 const origin=e.target.closest('button')||document.activeElement;
 const node=document.createElement('div'),ctrl=new AbortController(),{signal}=ctrl;
 node.className='layer-menu';node.setAttribute('role','menu');node.setAttribute('aria-label',title);
 node.setAttribute('translate','no');
 node.innerHTML='<strong class="cut">'+esc(title)+'</strong>'+actions.map(([key,text,glyph,,off])=>
  '<button type="button" role="menuitem" data-layer-command="'+key+'" '+(off?'disabled':'')+'>'+icon(glyph)+esc(text)+'</button>').join('');
 (e.target.closest('dialog[open]')||document.body).append(node);
 if(node.showPopover){node.popover='manual';node.showPopover()}
 const rect=origin?.getBoundingClientRect(),keyboard=!e.clientX&&!e.clientY;
 const x=keyboard&&rect?rect.left:e.clientX,y=keyboard&&rect?rect.bottom:e.clientY;
 node.style.left=Math.max(6,Math.min(x,innerWidth-node.offsetWidth-6))+'px';
 node.style.top=Math.max(6,Math.min(y,innerHeight-node.offsetHeight-6))+'px';
 const options={capture:true,signal};
 const close=()=>{ctrl.abort();node.remove();closeMenu=()=>{}};
 closeMenu=close;
 const buttons=[...node.querySelectorAll('button:enabled')];
 node.onclick=ev=>{
  const key=ev.target.closest('button')?.dataset.layerCommand;
  if(!key)return;
  ev.stopPropagation();close();origin?.focus({preventScroll:true});
  actions.find(a=>a[0]===key)[3]();
 };
 window.addEventListener('keydown',ev=>{
  ev.stopImmediatePropagation();
  if(ev.key==='Escape'||ev.key==='Tab'){ev.preventDefault();close();origin?.focus({preventScroll:true});return}
  const i=buttons.indexOf(document.activeElement),n=buttons.length;
  const j={ArrowUp:(i+n-1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1}[ev.key];
  if(Number.isInteger(j)){ev.preventDefault();buttons[j]?.focus()}
 },options);
 const outside=ev=>{if(!node.contains(ev.target))close()};
 window.addEventListener('pointerdown',outside,options);
 window.addEventListener('focusin',outside,options);
 window.addEventListener('scroll',outside,options);
 window.addEventListener('resize',close,{signal});window.addEventListener('blur',close,{signal});
 buttons[0]?.focus({preventScroll:true});
};
A.closeLayerMenu=()=>closeMenu();
function menuKey(e){
 if(A.space||e.target.closest('input,textarea,select,[contenteditable]'))return;
 return e.target.closest('[data-layer-row]')?.dataset.layerRow||
  e.target.closest('.chip')?.querySelector('[data-action=select],[data-action=layer-select-group]')?.dataset.val;
}
function context(e,k=menuKey(e)){
 const v=k&&(group(k)||find(k));if(!v)return;
 const r=view(k),restoring=prop=>{
  const saved=isolated.get(prop);
  return saved?.key===k&&saved.after===JSON.stringify(flagSnapshot(prop));
 };
 const clear=prop=>{isolated.delete(prop);modes(allKeys(),prop,false)};
 A.layerMenu(e,group(k)?v.name:name(v),[
  ...A.pictureCommands(k),
  ['eye',r.hidden?L('显示图层','Show layer'):L('隐藏图层','Hide layer'),r.hidden?'eye':'hide',()=>toggle(k,'hidden'),r.hiddenBy],
  ['hide-others',restoring('hidden')?L('恢复之前的显示','Restore visibility'):L('隐藏其他所有图层','Hide other layers'),'eye',()=>isolate(k,'hidden')],
  ['show-all',L('显示所有图层','Show all layers'),'layers',()=>clear('hidden')],
  ['lock',r.locked?L('解除锁定','Unlock layer'):L('锁定图层','Lock layer'),r.locked?'unlock':'lock',()=>toggle(k,'locked'),r.lockedBy],
  ['lock-others',restoring('locked')?L('恢复之前的锁定','Restore locks'):L('锁定其他所有图层','Lock other layers'),'lock',()=>isolate(k,'locked')],
  ['unlock-all',L('全部解除锁定','Unlock all layers'),'unlock',()=>clear('locked')]
 ]);
}
for(const node of [panel,$('track')])C.touchMenu(node,e=>{
 if(e.target.closest('.lt-action,[data-layer-do]:not([data-layer-do=pick]),[data-action]:not([data-action=select],[data-action=layer-select-group])'))return;
 return menuKey(e);
},context);
panel.addEventListener('contextmenu',context);
$('track').addEventListener('contextmenu',context);
// Reduce a multi-selection to a forest of complete roots before moving
// anything. A nested folder must never become its own ancestor.
function selectedRoots(keys,n=index()){
 if(folder())return [A.layerFolder];
 const selected=new Set(keys),result=new Set();
 if(keys.length===1)return keys.slice();
 for(const k of selected){
  let root=k;
  for(const p of n.parents(k)){
   if(!n.leaves(p).every(v=>selected.has(v)))break;
   root=p;
  }
  result.add(root);
 }
 return [...result];
}
function update(fn){
 const before=A.s.layerGroups;
 try{
  A.s.layerGroups=structuredClone(before||[]);
  fn(A.s.layerGroups);
  if(!M.valid(A.s))throw Error(L('无法移动。最多嵌套 8 层，不能移入自己的子组。','Cannot move into a child or nest beyond eight levels.'));
  const after=A.s.layerGroups;
  if(before)A.s.layerGroups=before;else delete A.s.layerGroups;
  A.change(()=>{
   if(after.length)A.s.layerGroups=after;else delete A.s.layerGroups;
  });
  return true;
 }catch(e){
  if(before)A.s.layerGroups=before;else delete A.s.layerGroups;
  A.warn(e);return false;
 }
}
function make(empty=false){
 const n=index(),keys=empty?[]:A.chosen(),roots=empty?[]:selectedRoots(keys,n);
 if(folders().length>=M.MAX_GROUPS){A.toast(L('图层组数量已达上限','Layer folder limit reached'));return}
 if(roots.some(k=>inherited(k,'locked',n)))return note();
 const parent=roots.length&&roots.every(k=>n.parent.get(k)===n.parent.get(roots[0]))?n.parent.get(roots[0]):'';
 const g={id:'lg-'+C.uid(),name:'',items:roots};
 for(let i=1;!g.name;i++){
  const label=L('组 ','Group ')+i;
  if(!folders().some(v=>v.name===label))g.name=label;
 }
 const ok=update(rows=>{
  for(const v of rows){
   const at=v.items.findIndex(k=>roots.includes(k));
   v.items=v.items.filter(k=>!roots.includes(k));
   if(v.id===parent)v.items.splice(at,0,g.id);
  }
  rows.push(g);
 });
 if(!ok)return;
 for(const p of index().parents(g.id))collapsed.delete(p);
 multi=false;query='';select(g.id);show(true);
 panel.querySelector('[data-layer-do=multi]').setAttribute('aria-pressed','false');
 if(!roots.length)beginTitle(g.id);
}
function ungroup(k){
 const n=index(),target=k||folder()?.id||n.parent.get(A.chosen().at(-1)),g=n.groups.get(target);
 if(!g){A.toast(L('请先选中一个组。','Select a folder first.'));return}
 if(g.locked||inherited(g.id,'locked',n))return note();
 const keys=n.leaves(target);
 if(!update(rows=>{
  rows.splice(rows.findIndex(x=>x.id===target),1);
  for(const r of rows)r.items=r.items.flatMap(v=>v===target?g.items:[v]);
 }))return;
 collapsed.delete(target);pick(keys);A.refresh(true);
}
function move(roots,dest){
 const n=index();if(!roots.length||dest&&!n.groups.has(dest))return;
 if(roots.includes(dest)||n.parents(dest).some(v=>roots.includes(v)))return;
 if(dest&&view(dest,n).locked||roots.some(k=>view(k,n).locked))return note();
 if(roots.some(k=>special(k)))return;
 if(!update(rows=>{
  for(const r of rows)r.items=r.items.filter(k=>!roots.includes(k));
  if(dest)group(dest).items.unshift(...roots);
 }))return;
 if(dest){collapsed.delete(dest);for(const p of index().parents(dest))collapsed.delete(p)}
 paint();
}
function guardPanel(el){
 if(A.many()){
  for(const control of el.querySelectorAll('[data-action=remove],[data-action=align-picks]')){
   control.disabled=!A.chosen().some(k=>!A.positionLocked(k));
  }
  return;
 }
 const locked=A.right==='look'?A.fx&&A.locked(A.fx):A.locked(A.selection);
 if(!locked)return;
 if(A.right==='look'){
  for(const field of el.querySelectorAll('[data-field^="f."],[data-action=mirror-fx],[data-action=orb-color]'))field.disabled=true;
  return;
 }
 for(const ctrl of el.querySelectorAll('button,input,select,textarea')){
  if(['canvas-lock','duplicate','toggle','layer-list'].includes(ctrl.dataset.action))continue;
  ctrl.disabled=true;
 }
}
function heading(g,keys){
 return '<div class="object-head lt-selection"><b class="cut" translate="no">'+(g?esc(g.name):L('已选 '+keys.length+' 项',keys.length+' selected'))+'</b><span class="fill"></span>'+
  act('canvas-lock',keys.length&&keys.every(k=>A.locked(k))||g?.locked?'lock':'unlock',L('锁定或解锁 (L)','Lock / unlock (L)'))+
  act('clear-picks','close',L('取消选择','Deselect'))+'</div>'+
  '<div class="line lt-folder-tools">'+(g?btn('layer-rename',L('改名','Rename'),'',g.id)+btn('layer-ungroup',L('取消编组','Ungroup'),'',g.id)
  :btn('layer-group',L('编组','Group'),'folder'))+btn('layer-list',L('图层列表','Layers'),'')+'</div>';
}
function control(action,shape,label,more='',content=''){
 return '<button type="button" class="lt-action" data-layer-do="'+action+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" '+more+'>'+icon(shape)+content+'</button>';
}
function row(k,level,n,selected,locks,filter){
 const g=n.groups.get(k),v=g||find(k);
 if(!v)return '';
 const text=g?g.name:name(v),hit=text.toLowerCase().includes(filter);
 let inner='',folded=collapsed.has(k)&&!filter;
 if(g&&!folded)inner=g.items.slice().sort((a,b)=>n.order(a)-n.order(b)).map(child=>row(child,level+1,n,selected,locks,hit?'':filter)).join('');
 if(filter&&!hit&&!inner)return '';
 const active=g?A.layerFolder===k&&A.right==='object':selected.has(k);
 const css=['lt-item',g?'folder':'',active?'active':'',g&&!active&&n.leaves(k).some(a=>selected.has(a))?'partial':''].join(' ');
 const flags=view(k,n),hidden=flags.hidden,locked=locks.has(k)||flags.locked;
 const expand=g?control('expand',folded?'next':'down',L(folded?'展开':'折叠',folded?'Expand':'Collapse'),'aria-expanded="'+!folded+'"'):'';
 const photo=g?icon('folder'):kind(v)==='fx'?icon('sun'):kind(v)==='army'?icon('users'):A.thumb(kind(v),k,64,52);
 const title=esc(text),eye=L(hidden?'显示':'隐藏',hidden?'Show':'Hide'),lock=L(locked?'解锁':'锁定',locked?'Unlock':'Lock');
 return '<div class="'+css+'" data-layer-row="'+esc(k)+'" style="--nest:'+Math.min(level,5)+'"'+(hidden?' data-off':'')+(active?' aria-current="true"':'')+'>'+
  expand+(k===edit?'<input id="layer-title" aria-label="'+L('图层名称','Layer name')+'" maxlength="64" value="'+title+'">':
   '<button class="lt-name" type="button" data-layer-do="pick" draggable="'+(!special(k)&&!locked)+'" title="'+title+'" aria-pressed="'+active+'">'+
   '<span class="lt-art">'+photo+'</span><span class="cut">'+title+'</span>'+(g?'<small>'+n.leaves(k).length+'</small>':A.pinned(k)?'<small>3D</small>':'')+'</button>')+
  (!g&&kind(v)==='actor'?control('joints','bone',L('关节图层','Joint layers')+' · '+text):'')+
  control('hidden',hidden?'hide':'eye',eye+' · '+text,'aria-pressed="'+hidden+'"'+(flags.hiddenBy?' data-inherited':''))+
  control('locked',locked?'lock':'unlock',lock+' · '+text,'aria-pressed="'+locked+'"'+(flags.lockedBy?' data-inherited':''))+'</div>'+inner;
}
function refreshRows(center=false){
 const list=$('layer-rows');if(!list)return;
 const n=index(),locked=A.lockedIds(),filter=query.trim().toLowerCase();
 const current=folder()?.id||A.chosen().at(-1)||A.selection;
 panel.querySelector('[data-layer-do=multi]').setAttribute('aria-pressed',String(multi));
 const selected=new Set(A.chosen().length?A.chosen():[current]);
 const effects=A.s.fx.filter(o=>!n.parent.has(o.uid)).reverse().map(id);
 const roots=[...A.layerOrder.ordered().reverse(),...A.s.fx.filter(o=>n.parent.has(o.uid))].map(id);
 if(A.s.army.show||A.s.army.layerListed||A.selection==='army')roots.push('army');
 roots.push('bg');
 // Keep membership independent from the order in which children render.
 const positions=new Map(roots.map((k,i)=>[k,i]));
 n.order=k=>positions.get(k)??Math.min(...n.leaves(k).map(v=>positions.get(v)??Infinity));
 const ids=new Set(roots.map(k=>n.parents(k).at(-1)||k));
 for(const g of folders())if(!n.parent.has(g.id)&&!ids.has(g.id))ids.add(g.id);
 const pos=list.scrollTop;
 const open=filter||effectsOpen||effects.includes(edit);
 const effectRows=open?effects.map(k=>row(k,1,n,selected,locked,filter)).join(''):'';
 const section=effects.length&&!filter?'<button type="button" class="lt-fx" data-layer-do="effects" aria-expanded="'+!!open+'">'+
  icon(open?'down':'next')+icon('sun')+L('光影效果','Effects')+'<small>'+effects.length+'</small></button>':'';
 const rows=section+effectRows+[...ids].map(k=>row(k,0,n,selected,locked,filter)).join('');
 list.innerHTML=rows||'<p class="caption">'+L('没有匹配的图层','No matching layers')+'</p>';
 list.scrollTop=pos;
 if(center)list.querySelector('.active')?.scrollIntoView({block:'nearest'});
 A.previews(list);
 const moveTo=$('layer-move');
 const chosen=selectedRoots(A.chosen(),n);
 moveTo.disabled=!chosen.length;
 moveTo.innerHTML='<option value="" selected disabled>'+L('移入组…','Move to…')+'</option>'+
  '<option value="root">'+L('移至顶层','Move to root')+'</option>'+
  folders().filter(g=>!chosen.includes(g.id)&&!n.parents(g.id).some(k=>chosen.includes(k)))
   .map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('');
 const named=current&&!special(current);
 panel.querySelector('[data-layer-do=rename]').disabled=!current;
 panel.querySelector('[data-layer-do=ungroup]').disabled=!named||!folder()&&!n.parent.has(current);
 panel.querySelector('[data-layer-do=group]').disabled=!chosen.length;
 panel.querySelector('[data-layer-do=collapse]').disabled=!folders().length&&!effects.length;
 $('layer-total').textContent=roots.length+effects.length;
}
function paint(center=false){
 if(!A.s||panel.hidden)return;
 if(!panel.firstElementChild||panel.lang!==document.documentElement.lang){
  panel.lang=document.documentElement.lang;
  panel.innerHTML='<header>'+icon('layers')+'<b>'+L('图层','Layers')+'</b><small id="layer-total"></small><span class="fill"></span>'+
   control('multi','check',L('点选多层','Select multiple'),'aria-pressed="'+multi+'"','<span>'+L('多选','Multi')+'</span>')+
   control('empty','folder',L('新建空组','New empty folder'),'','<sup>+</sup>')+
   control('collapse','down',L('折叠或展开所有组','Collapse / expand all folders'))+
   control('close','close',L('返回素材栏','Back to assets'))+'</header>'+
   '<label class="lt-filter">'+icon('search')+'<input id="layer-filter" type="search" placeholder="'+L('搜索图层与组','Search layers and folders')+'" autocomplete="off" value="'+esc(query)+'"></label>'+
   '<div class="lt-columns"><span>'+L('名称','Name')+'</span><span class="fill"></span>'+
    control('eyes','eye',L('全部显示或隐藏','Show or hide all layers'))+control('locks','lock',L('全部锁定或解锁','Lock or unlock all layers'))+
   '</div><div id="layer-rows" class="scroll"></div>'+
   '<footer><div class="lt-tools">'+control('group','folder',L('编组 (Ctrl+G)','Group (Ctrl+G)'),'','<span>'+L('编组','Group')+'</span>')+
   control('ungroup','split',L('取消编组 (Ctrl+Shift+G)','Ungroup (Ctrl+Shift+G)'))+
   control('rename','pencil',L('重命名 (F2)','Rename (F2)'))+'<select id="layer-move" aria-label="'+L('移入组','Move to folder')+'"></select></div>'+
   '<p>'+L('拖入文件夹编组 · 按住眼睛或锁上下划动','Drag into folders · Sweep the eye or lock column')+'</p></footer>';
 }
 $('layer-filter').value=query;
 refreshRows(center);
}
function finishTitle(cancel){
 const k=edit,input=$('layer-title');edit='';
 if(!k||!input)return;
 if(cancel)paint();
 else rename(k,input.value);
}
function actOn(e,node){
 const k=node.closest('[data-layer-row]')?.dataset.layerRow,op=node.dataset.layerDo;
 if(op==='joints')return A.run('joint-layers',k);
 if(op==='pick'&&e.detail>1)return beginTitle(k);
 if(op==='multi'){
  multi=!multi;node.setAttribute('aria-pressed',String(multi));return;
 }
 if(op==='pick')return select(k,multi||e.ctrlKey||e.metaKey,e.shiftKey);
 if(op==='locked'||op==='hidden')return e.altKey?isolate(k,op):toggle(k,op);
 if(op==='effects'){effectsOpen=!effectsOpen;return paint()}
 if(op==='expand'){
  if(collapsed.has(k))collapsed.delete(k);else collapsed.add(k);
  return paint();
 }
 if(op==='collapse'){
  if(effectsOpen||folders().some(g=>!collapsed.has(g.id))){
   effectsOpen=false;for(const g of folders())collapsed.add(g.id);
  }else{effectsOpen=true;collapsed.clear()}
  return paint();
 }
 if(op==='group'||op==='empty')return make(op==='empty');
 if(op==='ungroup')return ungroup();
 if(op==='rename')return beginTitle(choose());
 if(op==='close')return show(false);
 if(op==='eyes'||op==='locks')return all(op==='eyes'?'hidden':'locked');
}
panel.addEventListener('click',e=>{
 const control=e.target.closest('[data-layer-do]');
 if(!control||control.disabled)return;
 A.finishEdit();actOn(e,control);
});
panel.addEventListener('input',e=>{
 if(e.target.id==='layer-filter'){query=e.target.value;refreshRows()}
});
panel.addEventListener('change',e=>{
 if(e.target.id==='layer-move'){
  const dest=e.target.value;e.target.selectedIndex=0;
  move(selectedRoots(A.chosen()),dest==='root'?'':dest);
 }
});
panel.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if(e.target.id==='layer-title'){
  if(['Enter','Escape'].includes(e.key)){e.preventDefault();finishTitle(e.key==='Escape')}
  e.stopPropagation();return;
 }
 if(e.key==='Escape'){
  e.preventDefault();e.stopPropagation();
  if(query){query='';paint()}else show(false);
 }
});
panel.addEventListener('focusout',e=>{
 if(e.target.id==='layer-title'&&edit)finishTitle(false);
});
panel.addEventListener('dragstart',e=>{
 const control=e.target.closest('[draggable=true]');
 if(!control)return;
 moving=control.closest('[data-layer-row]').dataset.layerRow;
 e.dataTransfer.setData('application/x-athumbnail-folder',moving);
 e.dataTransfer.effectAllowed='move';panel.classList.add('lt-moving');
});
function stopMove(){
 moving='';panel.classList.remove('lt-moving');
 clearDrop();
}
function clearDrop(){
 for(const r of panel.querySelectorAll('.lt-insert,.lt-above,.lt-below'))r.classList.remove('lt-insert','lt-above','lt-below');
}
function destination(e){
 const el=e.target.closest('[data-layer-row],header'),k=el?.dataset.layerRow;
 if(!moving||!el||k===moving)return;
 if(!k||group(k))return {el,k};
 const obj=find(moving),target=find(k);
 if(!obj||!target||!A.layerOrder.movable(obj)||special(k)||A.s.fx.includes(target)||
    index().parent.get(moving)!==index().parent.get(k)||obj.id==='platform'&&target.id!=='platform')return;
 const r=el.getBoundingClientRect();
 return {el,k,obj,target,above:e.clientY<r.top+r.height/2};
}
panel.addEventListener('dragover',e=>{
 if(!moving)return;
 clearDrop();
 const dest=destination(e);if(!dest)return;
 e.preventDefault();e.dataTransfer.dropEffect='move';
 dest.el.classList.add(dest.obj?dest.above?'lt-above':'lt-below':'lt-insert');
});
panel.addEventListener('drop',e=>{
 if(!moving)return;
 e.preventDefault();e.stopPropagation();
 const hit=destination(e);
 if(!hit){stopMove();return}
 if(hit.obj){stopMove();A.layerOrder.reorder(hit.obj,hit.target,hit.above);return}
 const el=hit.el,dest=hit.k;
 const sources=A.chosen().includes(moving)&&A.many()?selectedRoots(A.chosen()):[moving];
 // A range can still include the target folder right after Ungroup.
 // Leave the target in place and move the dragged sibling into it.
 stopMove();if(el)move(sources.filter(k=>k!==dest),dest||'');
});
panel.addEventListener('dragend',stopMove);
// Commit one history entry for an entire swipe. No mutation is made if
// pointer capture is lost, or if the input is a scroll outside the columns.
panel.addEventListener('pointerdown',e=>{
 const button=e.target.closest('[data-layer-do=locked],[data-layer-do=hidden]');
 if(!button||e.altKey||!e.isPrimary||e.button!==0)return;
 const k=button.closest('[data-layer-row]').dataset.layerRow,prop=button.dataset.layerDo;
 brushing={button,prop,ids:new Set([k]),on:!view(k)[prop],pointer:e.pointerId};
 button.setPointerCapture(e.pointerId);
});
panel.addEventListener('pointermove',e=>{
 if(brushing?.pointer!==e.pointerId)return;
 const row=document.elementFromPoint(e.clientX,e.clientY)?.closest('#layer-tree [data-layer-row]');
 if(!row)return;
 const lines=[...panel.querySelectorAll('[data-layer-row]')];
 const first=lines.indexOf(brushing.button.closest('[data-layer-row]')),last=lines.indexOf(row);
 for(let i=Math.min(first,last);i<=Math.max(first,last);i++)if(lines[i])brushing.ids.add(lines[i].dataset.layerRow);
 if(brushing.ids.size>1)for(const item of panel.querySelectorAll('[data-layer-row]')){
  if(brushing.ids.has(item.dataset.layerRow))item.classList.add('lt-brushed');
 }
});
function finishBrush(e){
 if(brushing?.pointer!==e.pointerId)return;
 const {ids,prop,on}=brushing;brushing=null;
 if(ids.size<2)return;
 if(e.type==='pointerup'){
  e.preventDefault();modes([...ids],prop,on);
 }else paint();
}
for(const type of ['pointerup','lostpointercapture','pointercancel'])panel.addEventListener(type,finishBrush);
function groupOf(k){
 const parents=index().parents(k);
 if(!parents.length)return '';
 // Picking a row is the direct-edit mode, until a different layer is picked.
 if(!A.many()&&A.right==='object'&&A.selection===k&&activeRow===k)return '';
 return parents.at(-1);
}
function canvasPick(k){
 const g=groupOf(k);
 if(!g)return false;
 pick(index().leaves(g),g);activeRow=g;return true;
}
function canvasKeys(keys){
 if(!folders().length)return keys;
 const n=index();
 return [...new Set(keys.flatMap(k=>n.leaves(n.parents(k).at(-1)||k)))];
}
function reconcile(){
 const g=group(A.layerFolder);
 if(!g)A.layerFolder='';
 else if(A.right==='object'){
  const keys=index().leaves(g.id);
  A.picks=keys;
  if(!keys.includes(A.selection))A.selection=keys.find(k=>!A.s.fx.some(f=>f.uid===k))||'bg';
 }
}
const actions={
 'layer-list':()=>show(),'layer-group':()=>make(),'layer-ungroup':ungroup,
 'layer-member':k=>select(k),'layer-rename':beginTitle,
 'layer-select-group':k=>select(k),'layer-eye-group':k=>toggle(k,'hidden'),
 'layer-lock-group':k=>toggle(k,'locked')
};
A.layerTree={context,name,show,heading,reset,paint,select,actions,index,folder,group,groupOf,view,note,match,toggle,guardPanel,
 canvasPick,canvasKeys,reconcile,beginTitle,choose,visible:()=>!panel.hidden};
})();
