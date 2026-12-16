/* A single draft is committed to history on Apply. Clickable cells and the
   exported image always use coordinates from the same pack layout. */
(()=>{
'use strict';
const C=window.CoverStudio,G=C.gameUI,A=C.app,{$,esc,btn,icon,option}=A;
const align={left:'左对齐',center:'居中',right:'右对齐'};
const field=(title,key,u,type='text',opts)=>`<label class="gui-control"><span>${esc(title)}</span>${type==='select'?`<select data-gkey="${key}">${option(opts,u[key])}</select>`:
 `<input data-gkey="${key}" type="${type}" ${type==='checkbox'?u[key]?'checked':'':`value="${esc(String(u[key]))}"`}
 ${type==='number'?`min="${opts[0]}" max="${opts[1]}" step="1"`:type==='text'?'maxlength="48"':''}>`}</label>`;
const act=(key,label,ic='')=>`<button type="button" data-gdo="${key}">${ic?icon(ic):''}${label}</button>`;
const section=t=>`<b class="gui-section">${t}</b>`;
const row=(...cols)=>`<div class="gui-row">${cols.join('')}</div>`;
const group=(o,fields)=>fields.map(([name,key,type,opts])=>field(name,key,o,type,opts)).join('');
const items=()=>[...new Set([...C.gameItems,...C.handBlocks.map(k=>'block/'+k),...C.paletteItems,...C.pack.names.filter(k=>k.startsWith('block/'))])]
 .filter(key=>C.resourcePattern.test(key)&&(C.handBlock(key)||C.texSrc(key)||key==='item/shield'))
 .map(key=>({key,name:C.resourceName(key),term:C.searchTerms(C.resourceName(key),key+' '+key.replace(/[_/]/g,' '))}));
A.editGameUI=()=>{
 const {obj,kind}=A.selected(),s=G.specs[obj?.id];if(kind!=='label'||!s)return;
 const isSlot=!!s.coords,hot=s.kind==='hotbar',button=s.kind==='button',tip=s.kind==='tooltip',menu=s.kind==='menu';
 let u=structuredClone(obj.gui),active=0,generation=0,from=-1,clip,query='',batch=60,dead=false,changeId=0,pending=0;
 const past=[],future=[],resources=isSlot?items():[];
 let editing=null;
 const shortcuts=isSlot?'单击选择格子，拖动互换。右键清空，Shift 点击复制上一格。':'点预览里的按钮，编辑这一行。';
 A.modal('编辑游戏界面 · '+s.name,`<div id="gui-editor">
  <div class="gui-left"><section class="gui-preview">
   <div class="gui-canvas" id="gui-canvas"></div>
   <div class="gui-legend">${icon(isSlot?'box':'type')}<span>${shortcuts}</span></div>
  </section><section id="gui-common"></section></div>
  <aside class="gui-right">
   <div id="gui-selection"></div>
   ${isSlot?`<div class="gui-query">${A.search('搜索物品、方块或英文 ID','','gui-query')}</div>
   <div class="gui-list scroll" id="gui-items"></div>`:''}
  </aside>
 </div>`,`<div class="gui-history">${act('undo','撤销','undo')}${act('redo','重做','redo')}${act('reset','恢复默认')}</div>
   <span class="fill"></span>${btn('close','取消')}<button class="primary" id="gui-apply">${icon('check')}应用到画布</button>`,999);
 const root=$('gui-editor'),view=$('gui-canvas'),common=$('gui-common'),right=$('gui-selection'),list=$('gui-items'),apply=$('gui-apply');
 const activeObject=()=>(isSlot?u.slots:u.rows)[active];
 function status(){
  $('modal-actions').querySelector('[data-gdo="undo"]').disabled=!past.length;
  $('modal-actions').querySelector('[data-gdo="redo"]').disabled=!future.length;
  apply.disabled=!!pending;
 }
 function remember(control){
  if(!control||editing!==control){
   past.push([structuredClone(u),active]);if(past.length>80)past.shift();future.length=0;
  }
  editing=control||null;status();
 }
 function render(){
  const {c,regions}=G.draw({...obj,gui:u});
  if(dead)return;
  if(active>=regions.length)active=0;
  view.style.aspectRatio=c.width+'/'+c.height;
  view.style.setProperty('--gui-aspect',c.width/c.height);
  view.style.width='min(100%, '+Math.round(c.width/c.height*(isSlot?328:300))+'px)';
  view.replaceChildren(c);
  for(const [i,[x,y,w,h]] of regions.entries()){
   const b=document.createElement('button'),entry=(isSlot?u.slots:u.rows)[i];
   const caption=isSlot?('槽位 '+(i+1)+' · '+(entry.resource?C.resourceName(entry.resource)+' × '+entry.count:'空')):entry.text||'第 '+(i+1)+' 行';
   b.type='button';b.title=caption;b.setAttribute('aria-label',caption);
   b.setAttribute('aria-pressed',String(i===active));b.dataset.gslot=i;b.draggable=isSlot;
   Object.assign(b.style,{left:x*400/c.width+'%',top:y*400/c.height+'%',width:w*400/c.width+'%',height:h*400/c.height+'%'});
   view.append(b);
  }
  status();
 }
 function settings(){
  let tmpl=section('界面设置');
  if(hot)tmpl+=field('选中槽位','progress',u,'number',[1,9]);
  if(!hot&&!button)tmpl+=row(field('标题','title',u),field('标题色','header',u,'color'));
  if(isSlot&&!hot){
   tmpl+=row(field('显示下方背包','bag',u,'checkbox'),field('背包标题','caption',u));
   if(obj.id==='gui-anvil')tmpl+=row(field('重命名','rename',u),field('费用','cost',u));
   if(['anvil','grindstone','smithing'].includes(s.tex))tmpl+=field('显示失败标记','error',u,'checkbox');
   if(s.smelt||s.tex==='brewing_stand')tmpl+=row(field('进度 %','progress',u,'number',[0,100]),field('燃料 %','fuel',u,'number',[0,100]));
  }
  if(!isSlot){
   if(tip||obj.id==='gui-death')tmpl+=field('副标题','caption',u);
   tmpl+=row(field('界面宽度','barWidth',u,'number',[64,340]),field('文字对齐','align',u,'select',align));
   if(!button)tmpl+=field('行间距','gap',u,'number',[0,18]);
  }
  if(!hot)tmpl+=row(field('字号 %','size',u,'number',[50,180]),field('文字阴影','shadow',u,'checkbox'));
  common.innerHTML=tmpl;
 }
 function choices(){
  const t=activeObject();
  if(isSlot){
   right.innerHTML=section('槽位 '+(active+1)+' · '+(t.resource?esc(C.resourceName(t.resource)):'空'))+
    row(field('数量','count',t,'number',[1,99]),field('附魔光效','glint',t,'checkbox'))+
    row(act('clear','清空本格'),act('copy','复制'),act('paste','粘贴'))+
    row(act('fill','填满本区'),act('clear-all','清空本区'));
   right.querySelector('[data-gdo=paste]').disabled=!clip;
   right.querySelector('[data-gdo=fill]').disabled=!t.resource;
   for(const el of list.querySelectorAll('[data-gitem]'))el.setAttribute('aria-pressed',String(t.resource===el.dataset.gitem));
   return;
  }
  right.innerHTML=(button?'':section('第 '+(active+1)+' 行 / 共 '+u.rows.length+' 行')+
   row(act('add','添加行','plus'),act('up','上移'),act('down','下移'),act('remove','删除')))+
   section('按钮文字')+row(field('正文','text',t),field('字色','ink',t,'color'))+
   row(field('强调','em',t),field('颜色','accent',t,'color'))+
   '<small>支持颜色代码，例如 &amp;f生物群系: &amp;c???。使用 &amp;r 恢复原色。</small>'+
   (!tip?section('外观')+group(t,[['状态','state','select',G.buttons],['难度锁','lock','select',G.locks],['显示滑块','slider','checkbox']])+
    (t.slider?field('滑块位置 %','value',t,'number',[0,100]):'')+
    (menu?field('与相邻半宽按钮并排','half',t,'checkbox'):''):'');
  for(const [key,disabled] of [['add',u.rows.length>=12],['remove',u.rows.length<=1],['down',active>=u.rows.length-1],['up',!active]]){
   const el=right.querySelector('[data-gdo='+key+']');if(el)el.disabled=disabled;
  }
 }
 function refresh(){render();settings();choices()}
 function search(){
  const run=++generation,results=C.findEntries(resources,query,e=>e.term);
  list.replaceChildren();
  for(const entry of results.slice(0,batch)){
   const b=document.createElement('button'),c=document.createElement('canvas');
   b.type='button';b.title=entry.name+' · '+entry.key;b.setAttribute('aria-label',b.title);b.dataset.gitem=entry.key;
   b.setAttribute('aria-pressed',String(entry.key===activeObject().resource));c.width=c.height=48;
   b.append(c);list.append(b);
   C.prepareItems([entry.key]).then(()=>{
    if(dead||run!==generation)return;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;G.icon(g,G.stack(entry.key),0,0,48);
   }).catch(()=>{b.disabled=true});
  }
  if(!results.length)list.innerHTML='<small>没有找到匹配的物品或方块</small>';
  else if(results.length>batch)list.insertAdjacentHTML('beforeend',act('more','显示更多 · 共 '+results.length+' 项'));
 }
 function restore(back){
  const [src,dst]=back?[past,future]:[future,past];
  if(!src.length)return;
  dst.push([u,active]);[u,active]=src.pop();editing=null;changeId++;refresh();
 }
 function perform(cmd){
  const values=isSlot?u.slots:u.rows,t=values[active];
  if(cmd==='undo'||cmd==='redo')return restore(cmd==='undo');
  if(cmd==='more'){batch+=72;return search()}
  if(cmd==='copy'){clip=structuredClone(t);choices();return}
  if(cmd==='paste'&&!clip)return;
  remember();changeId++;
  if(cmd==='reset'){u=G.initial(obj.id);active=0}
  else if(cmd==='clear')values[active]=G.stack();
  else if(cmd==='paste')values[active]=structuredClone(clip);
  else if(cmd==='clear-all'||cmd==='fill'){
   const bag=active>=s.count;
   for(let i=0;i<values.length;i++)if((i>=s.count)===bag)values[i]=cmd==='fill'?structuredClone(t):G.stack();
  }else if(cmd==='add'&&values.length<12){
   values.splice(active+1,0,G.row(tip?'新的一行':'新按钮'));active++;
  }else if(cmd==='remove'&&values.length>1){
   values.splice(active,1);active=Math.min(values.length-1,active);
  }else if(cmd==='up'||cmd==='down'){
   const next=C.clamp(active+(cmd==='up'?-1:1),0,values.length-1);
   [values[active],values[next]]=[values[next],values[active]];active=next;
  }
  refresh();
 }
 root.oninput=e=>{
  const el=e.target,key=el.dataset.gkey;
  if(el.id==='gui-query'){query=el.value;batch=60;list.scrollTop=0;search();return}
  if(!key)return;
  const target=el.closest('#gui-common')?u:activeObject();
  if(el.type==='number'&&el.value==='')return;
  const value=el.type==='checkbox'?el.checked:el.type==='number'?C.clamp(Math.round(+el.value),+el.min,+el.max):el.value.replace(/[<>]/g,'');
  remember(el);target[key]=value;
  const previous=active;render();if(previous!==active||key==='slider')choices();
 };
 root.onchange=e=>{
  const el=e.target;
  if(el.dataset.gkey&&el.type==='number')el.value=(el.closest('#gui-common')?u:activeObject())[el.dataset.gkey];
  editing=null;
 };
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.gdo)return perform(b.dataset.gdo);
  if(b.dataset.gitem){
   const value=b.dataset.gitem,slot=activeObject(),n=++changeId;
   pending++;status();
   C.prepareItems([value]).then(()=>{
    if(dead||n!==changeId)return;
    if(!C.handBlock(value)&&!C.resourceIcon(value))throw Error('当前材质包没有该贴图');
    remember();slot.resource=value;render();choices();
   }).catch(error=>{if(!dead)A.warn(error)}).finally(()=>{pending--;if(!dead)status()});
  }else if(b.hasAttribute('data-gslot')){
   const i=+b.dataset.gslot;
   if(isSlot&&e.shiftKey){remember();u.slots[i]=structuredClone(activeObject())}
   active=i;editing=null;render();choices();
  }
 };
 view.oncontextmenu=e=>{
  const target=e.target.closest('[data-gslot]');if(!isSlot||!target)return;
  e.preventDefault();active=+target.dataset.gslot;perform('clear');
 };
 view.ondragstart=e=>{
  const b=e.target.closest('[data-gslot]');if(!isSlot||!b)return;
  from=+b.dataset.gslot;e.dataTransfer.setData('text/plain',String(from));e.dataTransfer.effectAllowed='move';
 };
 view.ondragover=e=>{if(from>=0)e.preventDefault()};
 view.ondrop=e=>{
  e.preventDefault();const b=e.target.closest('[data-gslot]');if(!b||from<0)return;
  const i=+b.dataset.gslot;
  if(i!==from){remember();[u.slots[i],u.slots[from]]=[u.slots[from],u.slots[i]];active=i;refresh()}
  from=-1;
 };
 view.ondragend=()=>{from=-1};
 const controller=new AbortController();
 $('modal').addEventListener('keydown',e=>{
  if(e.target.matches('input:not([type="checkbox"]),select,textarea'))return;
  const cmd=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
  const action=cmd?({z:e.shiftKey?'redo':'undo',y:'redo',c:isSlot?'copy':'',v:isSlot?'paste':''})[key]:isSlot&&['backspace','delete'].includes(key)?'clear':'';
  if(action){e.preventDefault();perform(action)}
 },{signal:controller.signal});
 for(const b of $('modal-actions').querySelectorAll('[data-gdo]'))b.onclick=()=>perform(b.dataset.gdo);
 apply.onclick=()=>{
  if(pending)return;
  try{
   const candidate={...obj,gui:u};C.validateScene({...A.s,labels:A.s.labels.map(l=>l===obj?candidate:l)});
   A.close();A.change(()=>{obj.gui=u});
  }catch(error){A.warn(error)}
 };
 A.disposePanel=()=>{dead=true;controller.abort()};
 refresh();if(isSlot)search();
};
})();
