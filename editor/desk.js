// Studio moves the same controls and uses the same document commands as
// Classic and Ore. Switching layouts never reloads a project or a world.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon,btn,esc}=A;
const active=()=>document.documentElement.dataset.desk==='true';
const phone=matchMedia('(max-width:850px),(any-pointer:coarse) and (min-width:851px) and (max-width:1024px) and (max-height:540px)');
const mobile=()=>phone.matches;
const build=(tag,cls,html='')=>{
 const node=document.createElement(tag);node.className=cls;node.innerHTML=html;return node;
};
const iconBtn=(ico,title,cls='')=>{
 const node=build('button','desk-button '+cls,icon(ico));
 node.type='button';node.title=title;node.setAttribute('aria-label',title);return node;
};
let current=null;
function closeMenu(focus=false){
 if(!current)return;
 const {anchor,panel}=current;current=null;
 anchor.setAttribute('aria-expanded','false');panel.hidden=true;
 if(focus&&anchor.isConnected)anchor.focus({preventScroll:true});
}
function position(){
 if(!current)return;
 const {anchor,panel,start,above}=current;
 if(!anchor.offsetWidth||!anchor.isConnected)return closeMenu();
 const r=anchor.getBoundingClientRect();
 const top=r.bottom+7,h=panel.offsetHeight;
 const clamp=(n,max)=>Math.max(8,Math.min(n,max-8));
 const x=clamp(start?r.left:r.right-panel.offsetWidth,innerWidth-panel.offsetWidth);
 const y=clamp((above||top+h>innerHeight)&&r.top>h?r.top-h-7:top,innerHeight-h);
 panel.style.left=Math.round(x)+'px';panel.style.top=Math.round(y)+'px';
}
function bindMenu(anchor,panel,{start=false,above=false}={}){
 panel.hidden=true;
 anchor.setAttribute('aria-expanded','false');
 if(panel.id)anchor.setAttribute('aria-controls',panel.id);
 anchor.onclick=e=>{
  e.preventDefault();
  const opened=current?.anchor===anchor;
  closeMenu();
  if(opened)return;
  panel.dispatchEvent(new Event('deskopen'));
  panel.hidden=false;current={anchor,panel,start,above};
  anchor.setAttribute('aria-expanded','true');position();
  if(e.detail===0)panel.querySelector('button:not([disabled]),select,input')?.focus({preventScroll:true});
 };
}
window.addEventListener('resize',position);
document.addEventListener('pointerdown',e=>{
 if(current&&!current.panel.contains(e.target)&&!current.anchor.contains(e.target))closeMenu();
},true);
document.addEventListener('focusin',e=>{
 if(current&&!current.panel.contains(e.target)&&!current.anchor.contains(e.target))closeMenu();
});
document.addEventListener('click',e=>{
 if(current&&current.panel.contains(e.target)&&e.target.closest('button,a')&&!e.target.closest('[data-keep-menu]'))closeMenu();
});
document.addEventListener('keydown',e=>{
 if(!current)return;
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu(true);return}
 if(!['ArrowUp','ArrowDown'].includes(e.key)||e.target.closest('input,textarea,select'))return;
 const list=[...current.panel.querySelectorAll('button:enabled,a[href]')].filter(x=>x.offsetWidth);
 if(!list.length)return;
 const i=list.indexOf(document.activeElement);
 e.preventDefault();e.stopPropagation();list[(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length].focus();
},true);
function arrangement(){
 const restore=[];
 function move(el,parent,before=null){
  if(!el)return;
  const slot=document.createComment('layout');
  el.before(slot);parent.insertBefore(el,before);restore.push(()=>slot.replaceWith(el));return el;
 }
 function add(el,parent,before=null){
  parent.insertBefore(el,before);restore.push(()=>el.remove());return el;
 }
 function popup(trigger,id,content='',options){
  const box=add(build('div','desk-pop',content),document.body);box.id=id;
  bindMenu(trigger,box,options);return box;
 }
 function reset(){closeMenu();for(const fn of restore.reverse())fn();restore.length=0}
 return {move,add,popup,reset};
}
const rack=arrangement();
function header(){
 const {move,add,popup}=rack,host=$('host'),command=$('command');
 const brand=host.querySelector('.brand'),tabs=host.querySelector('.tabs');
 const doc=add(build('div','desk-doc'),host,tabs);
 move($('title'),doc);
 const project=move($('project'),doc);
 project.setAttribute('aria-label','工程');project.title='工程';
 const saved=add(build('span','desk-saved',icon('cloudDone')),doc);
 move($('saved'),saved);
 move(command,host);
 const more=iconBtn('more','更多选项');more.id='desk-more';
 add(more,command,command.querySelector('[data-action=export]'));
 const menu=popup(more,'desk-menu');
 const newFile=command.querySelector('[data-action=new-document]');
 move(newFile,menu);menu.insertAdjacentHTML('beforeend',btn('open-project','打开工程','folder')+btn('save-project','保存工程','save','','','Ctrl+S')+btn('save-project-as','工程另存为','copy','','','Ctrl+Shift+S')+'<hr>');
 move($('advanced'),menu);
 const lang=move($('change-language'),menu);
 const langName=build('span','desk-language','界面语言');add(langName,lang,lang.firstChild);
 move($('appearance'),menu);
 menu.insertAdjacentHTML('beforeend',btn('key-settings','快捷键设置','tune'));
 menu.insertAdjacentHTML('beforeend',btn('mcp','通过 MCP 连接 AI','spark'));
 move(host.querySelector('.update-check,.web-install'),menu);
 menu.insertAdjacentHTML('beforeend',btn('whats-new','更新公告','info'));
 menu.append(document.createElement('hr'));
 const help=move(host.querySelector('[data-action=help]'),menu);
 if(help)add(build('span','','使用说明'),help);
 const tools=$('canvas-tools'),footer=$('preview').querySelector('.preview-tools');
 move(command.querySelector('.frame-settings'),footer,$('guides-btn'));
 const effects=iconBtn('spark','特效');effects.id='desk-effects';
 effects.insertAdjacentHTML('beforeend','<span>特效</span>');add(effects,tools);
 const fx=popup(effects,'desk-fx','',{start:true});
 move($('cover-weather'),fx);move($('cover-lens'),fx);
 fx.insertAdjacentHTML('beforeend',btn('look','全局光影','sun')+btn('bg-tones','背景滤镜','paint'));
 const extras=iconBtn('more','更多画布工具');extras.id='desk-extra';add(extras,tools);
 const list=popup(extras,'desk-extras',btn('image-label','添加图片','image'));
 move(tools.querySelector('[data-action=pixel-open]'),list);
 move($('reframe'),list);
 list.append(document.createElement('hr'));
 move($('mini'),list);move($('source'),list);
 const tucked=[];
 for(const [action,ico,label] of [['composition-guide','grid','构图辅助线'],['guides','focus','显示编辑控制点'],['clean','mountain','仅看背景'],['zoom-out','minus','缩小预览'],['zoom-in','plus','放大预览']]){
  const original=footer.querySelector('[data-action="'+action+'"]');
  const entry=build('button','',icon(ico)+label);
  entry.type='button';entry.onclick=()=>original.click();
  list.append(entry);tucked.push({entry,original});
 }
 list.addEventListener('deskopen',()=>{
  for(const {entry,original} of tucked){
   entry.hidden=!!original.offsetWidth||!$('compare-tools').hidden;
   if(original.hasAttribute('aria-pressed'))entry.setAttribute('aria-pressed',original.getAttribute('aria-pressed'));
  }
 });
 move($('compare'),footer,footer.querySelector('[data-action=clean]'));
 // Controls for infrequent actions stay available at every canvas width.
 const addLayer=iconBtn('plus','添加图层','desk-add');addLayer.insertAdjacentHTML('beforeend','<span>添加图层</span>');
 add(addLayer,$('layers').querySelector('.row'));
 const items=popup(addLayer,'desk-add-menu','',{above:true});
 move($('layers').querySelector('[data-action=add-actor]'),items);move($('add-army'),items);
 items.insertAdjacentHTML('beforeend',btn('layer-list','图层列表','layers')+btn('image-label','图片','image')+btn('open-looks','文字与标题','type')+btn('elements','更多元素','shapes'));
 const left=move($('library').querySelector('[data-action=fold-left]'),$('library'));
 const right=move($('inspector').querySelector('[data-action=fold-right]'),$('inspector'));
 left.classList.add('desk-fold');right.classList.add('desk-fold');
 const propMenu=iconBtn('more','对象选项');propMenu.id='desk-prop-options';
 add(propMenu,$('inspector'));
 const itemMenu=popup(propMenu,'desk-object-options');
 move($('reset'),itemMenu);
 $('right-switch').querySelector('[data-action=look]').lastChild.textContent='全局光影';
 const tool=build('div','desk-dragbar');tool.setAttribute('role','separator');
 addDivider(tool,'left');addDivider(tool.cloneNode(),'right');
}
function addDivider(bar,side){
 const left=side==='left',key='--desk-'+side;
 bar.tabIndex=0;bar.setAttribute('aria-orientation','vertical');
 bar.setAttribute('aria-label',left?'调整素材栏宽度':'调整属性栏宽度');
 bar.dataset.side=side;bar.title='拖动调整宽度，双击还原';
 const set=n=>{
  if(n===null)$('editor').style.removeProperty(key);
  else $('editor').style.setProperty(key,Math.round(C.clamp(n,218,Math.min(418,innerWidth*.32)))+'px');
 };
 const read=()=>$(left?'library':'inspector').offsetWidth;
 bar.onpointerdown=e=>{
  if(e.button||!e.isPrimary)return;
  const x=e.clientX,size=read();bar.setPointerCapture(e.pointerId);
  bar.classList.add('sizing');
  bar.onpointermove=m=>{if(m.pointerId===e.pointerId)set(size+(m.clientX-x)*(left?1:-1))};
  bar.onlostpointercapture=()=>{bar.onpointermove=null;bar.classList.remove('sizing')};
 };
 bar.ondblclick=()=>set(null);
 bar.onkeydown=e=>{
  if(e.key==='Home')set(null);
  else if(['ArrowLeft','ArrowRight'].includes(e.key))set(read()+((e.key==='ArrowLeft')===left?-10:10));
  else return;
  e.preventDefault();e.stopPropagation();
 };
 rack.add(bar,$('editor'));
}

function shelf(){
 const list=[['templates','模板','tiles'],['backgrounds','背景','image'],['actors','角色','user'],['elements','元素','shapes'],['resources','资源','folder']];
 const short={templates:'Covers',backgrounds:'Scene',actors:'Cast',elements:'Items',resources:'Assets'};
 const hint={templates:'全部模板',backgrounds:'背景',actors:'角色',elements:'元素',resources:'资源'};
 return list.map(([k,name,ic])=>`<button type="button" title="${hint[k]}" data-action="step" data-val="${k}" aria-pressed="${A.step===k}">${A.oreIcon(k)}${icon(ic)}<span data-en-short="${short[k]}">${name}</span></button>`).join('');
}
function resources(){
 const sections=[
  ['素材与参考',[['vault','素材库','box'],['ideas','封面参考库','library'],['pack','材质包','paint'],['mod-library','导入模型','box']]],
  ['我的资源',[['variants','我的方案','layers'],['image-label','导入图片','image'],['pixel-open','像素画','pixel']]],
  ['社区',[['workshop','创意工坊','users'],['publish-artwork','发作品','upload'],['publish-template','分享可编辑模板','export']]]
 ];
 return sections.map(([title,actions])=>`<div class="resource-links">${A.section(title)}${actions.map(([key,name,ic])=>btn(key,name,ic)).join('')}</div>`).join('');
}
const templateNames={all:'整套套用',keep:'保留背景',add:'叠加前景'};
function templates(){
 return `<div class="desk-search">${A.search('搜索模板',A.query)}
 <button type="button" data-action="template-filters" aria-expanded="false" aria-controls="template-options" aria-label="模板设置" title="模板设置">${icon('tune')}</button></div>
 <div class="desk-filter">
 <label class="desk-category"><span>${esc(A.category||'全部模板')}</span>${icon('down')}
 ${A.choose('模板分类',{'':'全部模板',...Object.fromEntries(C.templateGroups.map(n=>[n,n]))},A.category,'category')}</label>
 <span class="fill"></span><span id="desk-total" aria-live="polite"></span>
 <button type="button" data-action="favorites-only" title="只看收藏的模板" aria-label="只看收藏的模板" aria-pressed="${A.favoritesOnly}">${icon('star')}</button></div>`;
}
function modeFooter(){
 if(A.step!=='templates')return '';
 const mode=A.templateMode;
 return `<button type="button" id="desk-placement" aria-expanded="false" aria-controls="template-options" title="套用方式"><span data-en-short="Apply">套用方式</span><strong>${templateNames[mode]}</strong>${icon('down')}</button>
 <div class="desk-pop" id="template-options" hidden>
 <div class="desk-part">套用方式</div>
 ${Object.entries(templateNames).map(([v,name])=>`<button type="button" data-action="template-mode" data-val="${v}" aria-pressed="${v===mode}">${icon(v==='all'?'image':v==='keep'?'mountain':'layers')}<span>${name}</span>${v===mode?icon('check'):''}</button>`).join('')}
 <hr><label class="carry-skin"><input type="checkbox" id="keep-skin" ${A.keepSkin?'checked':''}>换模板时保留主角皮肤</label>
 <hr>${btn('variants','我的方案','layers')}</div>`;
}
let appliedMenu=null;
function bindTemplates(){
 appliedMenu?.remove();appliedMenu=null;
 if(current&&!current.panel.isConnected)closeMenu();
 clearPreview();
 if(!active()||A.step!=='templates')return;
 const settings=$('template-options'),trigger=$('desk-placement'),tune=$('filter').querySelector('[data-action="template-filters"]');
 if(trigger&&settings){
  // Frost and narrow layouts introduce containing blocks. Anchor the
  // popup directly to the viewport even when the sidebar scrolls.
  document.body.append(settings);appliedMenu=settings;
  bindMenu(trigger,settings,{above:true,start:true});
 }
 if(tune&&settings)bindMenu(tune,settings);
}
function filterCount(length){
 if(!$('desk-total'))return;
 $('desk-total').textContent=length+' 套';
 const label=$('filter').querySelector('.desk-category span');
 if(label){
  label.dataset.enShort=A.category?'':'All';label.textContent=A.category||'全部模板';
 }
}
let previewTimer=0,hovered=null;
function clearPreview(){
 clearTimeout(previewTimer);hovered=null;
 $('template-demo')?.remove();
}
function hover(target){
 if(!active()||!target||target===hovered)return;
 clearPreview();
 if(mobile()||A.space||A.step!=='templates')return;
 const id=target.dataset.val,d=C.templateOptions.find(t=>t.id===id),img=target.querySelector('img');
 if(!d||!img)return;
 hovered=target;
 // The catalogue already has a render. Don't load or autosave a second project.
 previewTimer=setTimeout(()=>{
  if(hovered!==target||!target.isConnected||!img.complete||!img.naturalWidth||!$('busy').hidden||document.querySelector('dialog[open]')||current)return;
  const label=C.i18n?.english?d.en:d.name;
  const original=label===d.title?'':`<span translate="no">${esc(d.title)}</span>`;
  const overlay=build('div','',`<figure><img alt=""><figcaption><div><b>${esc(d.name)}</b>${original}</div><span translate="no">${esc(d.creator)} · ${esc(d.id)}</span></figcaption></figure>`);
  overlay.id='template-demo';overlay.setAttribute('aria-hidden','true');
  overlay.querySelector('img').src=img.currentSrc||img.src;
  $('stage').append(overlay);
 },480);
}
const gallery=$('choices');
gallery.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&!e.buttons)hover(e.target.closest('.template-card'))});
gallery.addEventListener('focusin',e=>{if(e.target.matches('.template-card:focus-visible'))hover(e.target)});
gallery.addEventListener('focusout',clearPreview);
gallery.addEventListener('pointerout',e=>{if(!hovered?.contains(e.relatedTarget))clearPreview()});
gallery.addEventListener('scroll',clearPreview,{passive:true});
document.addEventListener('pointerdown',clearPreview,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')clearPreview()},true);
window.addEventListener('blur',clearPreview);
function decorateInspector(panel,lighting,many,kind){
 if(!active())return;
 const label={actor:'角色属性',army:'人群属性',label:'元素属性',bg:'背景属性'}[kind]||'当前对象';
 const title=$('right-switch').querySelector('[data-action=object]');
 title.lastChild.textContent=many?'多选属性':label;
 const look=panel.querySelector('[data-action=player-view][data-val=appearance]');
 if(look)look.dataset.enShort='Look';
 const head=panel.querySelector('.object-head'),menu=$('desk-object-options');
 if(current?.panel===menu)closeMenu();
 for(const el of menu.querySelectorAll('[data-added]'))el.remove();
 const options=$('desk-prop-options');
 options.hidden=lighting||many;
 if(lighting)panel.insertAdjacentHTML('beforeend',btn('reset','重置光影','undo','','wide'));
 if(head){
  for(const control of head.querySelectorAll('[data-action=toggle],[data-action=remove]')){
   control.className='';control.dataset.added='1';
   control.insertAdjacentHTML('beforeend',control.dataset.action==='toggle'?(A.selected().obj?.visible?'隐藏图层':'显示图层'):'删除图层');
   menu.insertBefore(control,$('reset'));
  }
  if(kind==='actor'){
   menu.insertAdjacentHTML('afterbegin',btn('stage-object','进入 3D 布景','box'));
   menu.firstElementChild.dataset.added='1';
  }
 }
}
let applied=false;
function sync(){
 const enabled=active();
 if(applied===enabled)return;
 applied=enabled;
 for(const el of document.querySelectorAll('i[data-icon]'))el.innerHTML=icon(el.dataset.icon);
 if(enabled)header();else{
  rack.reset();appliedMenu?.remove();appliedMenu=null;
  $('right-switch').querySelector('[data-action=object]').lastChild.textContent='当前对象';
  $('right-switch').querySelector('[data-action=look]').lastChild.textContent='光影效果';
  if(A.step==='resources'){A.step='templates';A.query='';A.category=''}
 }
 A.thumbnailReview?.sync();
 A.studioSpace?.sync();
 if(A.s&&A.refresh){
  A.leavePreviewModes();
  A.refresh(true);
 }
}
A.desk={active,mobile,phone,sync,shelf,resources,templates,modeFooter,bindTemplates,filterCount,
 build,iconBtn,bindMenu,closeMenu,position,arrangement,clearPreview,decorateInspector};
sync();
})();
