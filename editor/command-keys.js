// Workstation shortcuts are local UI preferences. No code or keybindings
// come from opened projects, themes, or workshop submissions.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon}=A;
const store='athumbnail.shortcuts.v1',en=()=>C.i18n.english;
const lang=(cn,gb)=>en()?gb:cn;
const mac=/Mac|iPhone|iPad/.test(navigator.platform);
const entries=[],groups=[
 ['构图与预览','Composition'],['画布工具','Tools'],['人物与素材','Characters & assets'],
 ['3D 布景','3D scene'],['工程与界面','Project & interface']
];
// Scope is a mask (2D=1, 3D=2). Keep the original editing commands inside
// their tool handlers so pose drags, text entry and multi-selection win.
function add(section,rows){
 for(const [id,title,english,scope=3,key='',route=''] of rows)entries.push({id,title,english,scope,key,route,section});
}
add(0,[
 ['grid','显示或隐藏构图辅助线','Toggle composition guides',3,'Shift+G','构图辅助线开关'],
 ['guidesMenu','构图辅助','Composition settings'],
 ['preview','缩略图预览','Thumbnail preview',1,'Shift+T',()=>A.run('mini')],
 ['trace','对照图','Reference overlay'],
 ['lens','镜头效果','Lens effects',3,'Shift+L'],
 ['weather','2D 天气','2D weather',1],
 ['backdrop','背景滤镜','Background filters',1],
 ['light','2D 光影与特效','Lighting & effects',1],
 ['focusMode','沉浸构图','Focus mode',3,'',()=>A.space?($('desk-immersive')?A.studioSpace.immersive(!$('space-editor').classList.contains('immersive')):$('space-focus').click()):A.run('maximize')],
 ['fit','适应画布','Fit canvas',1,'',()=>A.run('fit')],
 ['clean','仅看背景','Background only',1,'',()=>A.run('clean')],
 ['split','多屏构图','Split layout',1]
]);
add(1,[
 ['select','选择与框选','Select',3,'V',false],
 ['pose','拖动关节','Pose tool',3,'P',false],
 ['stand','放置与站位','Placement tool',3,'G',false],
 ['handles','显示编辑控制点','Show handles',1,'H',false],
 ['pixel','绘制像素对象','Draw pixel art',1,'B',false],
 ['lock','锁定或解锁图层','Lock layer',1,'L',false],
 ['layers','图层列表','Layer list',1,'Shift+Y',()=>A.run('layer-list')],
 ['jointLayers','关节图层','Joint layers',1,'',()=>A.run('joint-layers')],
 ['mirror','镜像选中对象','Mirror selection',1,'M',false],
 ['mask','钢笔蒙版','Pen mask',1],
 ['image','导入图片元素','Import image',1,'Shift+I'],
 ['pictures','图片处理','Picture settings',1],
 ['fonts','立体标题与光效','Title effects',1],
 ['panel','游戏界面','Game UI',1],
 ['particles','原版粒子','Particles'],
 ['orb','掌心光球','Energy orb',1,'',()=>A.run('fx','orb')]
]);
add(2,[
 ['hands','交换左右手物品','Swap held items',3,'X',false],
 ['outfit','装备与手持物品','Equipment'],
 ['skin','导入玩家皮肤','Choose skin'],
 ['paint','绘制皮肤','Paint skin',3,'',()=>A.run('skin-studio')],
 ['poses','浏览动作库','Pose library',3,'Shift+P'],
 ['animation','原版动作定格','Freeze animation'],
 ['rig','旋转关节与姿势','Pose studio'],
 ['players','添加人物','Add player',1],
 ['mobs','添加生物','Add mob'],
 ['closet','我的角色','Saved characters'],
 ['pov','添加第一人称动作','First person',1],
 ['vault','完整素材库','Asset library',1],
 ['refs','浏览封面参考库','Reference library',1],
 ['pack','切换材质包','Resource packs',1],
 ['workshop','创意工坊','Workshop',1]
]);
add(3,[
 ['locate','定位选中对象','Focus selected',2,'F',false],
 ['snap','整格与自由摆放','Snap to block',2,'N',false],
 ['build','连续搭建方块','Build',2,'B',false],
 ['erase','破坏方块','Break blocks',2],
 ['float','悬空放置方块','Build in air',2],
 ['teams','绘制 3D 人群','Paint crowds',2],
 ['stage','场景对象管理器','Scene outliner',2],
 ['render','渲染设置','Render settings',2,'Shift+R'],
 ['camera','放置摄像机','Add camera',2],
 ['cameraPane','镜头与取景','Camera controls',2],
 ['sky','天空与天气','Sky and weather',2],
 ['lighting','3D 光影与渲染','Scene lighting',2],
 ['fly','取景键位设置','Camera controls and keys',2],
 ['capture','保存场景 PNG','Save scene PNG',2],
 ['world','导入世界存档','Load world',1],
 ['room','3D 布景','Open 3D workspace',1]
]);
add(4,[
 ['keys','快捷键设置','Keyboard shortcuts',3,'Shift+K',()=>open()],
 ['project','项目库','Project library'],
 ['settings','工程设置','Project settings'],
 ['export','导出封面','Export thumbnail',1,'Shift+E'],
 ['new','新建工程','New project',1],
 ['open','打开工程','Open project',1],
 ['theme','外观','Appearance'],
 ['language','界面语言','Language'],
 ['updates','更新公告','Release notes',1]
]);
const name=o=>lang(o.title,o.english);
const defaults=()=>Object.fromEntries(entries.map(o=>[o.id,o.key]));
const byId=new Map(entries.map(o=>[o.id,o]));
const reserved=/^(?:(?:Ctrl|Ctrl\+Shift)\+[ACDFGHIKLNOPQRSTUVWXZBY]|Alt\+[DF]|Ctrl\+[0-9]|Ctrl\+Alt\+.*|Alt\+Shift\+.*|Ctrl\+Shift\+[0-9])$/;
const allowed=s=>typeof s==='string'&&/^(?:Ctrl\+)?(?:Shift\+|Alt\+)?[A-Z0-9]$/.test(s)&&!reserved.test(s);
const conflict=(map,o,key)=>key&&entries.find(v=>v!==o&&(o.scope&v.scope)&&map[v.id]===key);
function read(){
 try{
  const data=JSON.parse(localStorage.getItem(store)),map=defaults();
  if(data&&typeof data==='object'){
   for(const o of entries)if(Object.hasOwn(data,o.id)&&(data[o.id]===''||allowed(data[o.id])))map[o.id]=data[o.id];
   if(!entries.some(o=>conflict(map,o,map[o.id])))return map;
  }
 }catch{}
 return defaults();
}
let bindings=read();
const display=key=>(key||'').replace('Ctrl+',mac?'⌘+':'Ctrl+').replace('Alt+',mac?'⌥+':'Alt+');
function chord(e){
 const key=/^(Key[A-Z]|Digit\d)$/.test(e.code)?e.code.slice(-1):/^[a-z0-9]$/i.test(e.key)?e.key.toUpperCase():'';
 if(!key||e.altKey&&e.shiftKey||e.getModifierState?.('AltGraph'))return '';
 return (e.ctrlKey||e.metaKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+key;
}
const current=()=>A.space?2:1;
const lookup=(s,scope=current())=>s&&entries.find(o=>(o.scope&scope)&&bindings[o.id]===s);
function resolve(e){
 if(e.defaultPrevented||e.isComposing||e.keyCode===229)return '';
 return lookup(chord(e))?.id||'';
}
const forName=title=>entries.find(o=>o.title===title||o.route===title);
const hints={
 grid:'[data-action=grid],#space-grid',guidesMenu:'[data-action=composition-guide],.composition-menu',
 select:'[data-action=canvas-select],[data-stage-tool=select]',stand:'[data-action=canvas-stand],[data-stage-tool=place]',
 pose:'[data-action=canvas-pose],[data-stage-tool=pose]',pixel:'[data-action=pixel-open]',handles:'#guides-btn',
 hands:'[data-action=swap-hands]',build:'[data-stage-tool=build],#build-enter',snap:'#stage-snap',
 lens:'#cover-lens',weather:'#cover-weather',preview:'#mini',render:'#render-settings',
 layers:'#layer-open',keys:'[data-action=key-settings]',export:'[data-action=export]',trace:'[data-action=trace-layer]'
};
function sync(){
 for(const [id,selector] of Object.entries(hints)){
  const key=bindings[id];
  for(const node of document.querySelectorAll(selector)){
   const base=(node.title||node.getAttribute('aria-label')||name(byId.get(id))).replace(/\s*\((?:(?:Ctrl|Alt|Shift|⌘|⌥)\+)*[A-Z0-9]\)$/,'');
   if(node.title!==base+(key?' ('+display(key)+')':''))node.title=base+(key?' ('+display(key)+')':'');
   if(key)node.setAttribute('aria-keyshortcuts',key.replace('Ctrl+',mac?'Meta+':'Control+'));
   else node.removeAttribute('aria-keyshortcuts');
  }
 }
}
function open(id=''){
 const d=A.space;
 d?.nav.release();
 const draft={...bindings};
 let selected=byId.has(id)?id:'',waiting='',filter='all';
 const title=lang('快捷键设置','Keyboard shortcuts');
 A.modal(title,`<div class="settings-pane"><div id="binding-config" translate="no">
  <div class="bind-search">${icon('search')}<input id="bind-search" type="search" maxlength="60" autocomplete="off" spellcheck="false" aria-label="${lang('查找快捷键','Find shortcut')}" placeholder="${lang('搜索功能或按键','Search commands or keys')}">
   <select id="bind-scope" aria-label="${lang('适用范围','Workspace')}"><option value="all">${lang('全部','All')}</option><option value="1">2D</option><option value="2">3D</option><option value="pilot">${lang('表演','Perform')}</option><option value="used">${lang('已绑定','Assigned')}</option></select></div>
  <div class="bind-list scroll" id="bind-list"></div>
  <div class="bind-status" id="bind-status" role="status"></div>
  <div class="bind-fixed">${[['Ctrl+K','搜索','Search'],['Ctrl+G','编组','Group'],['Ctrl+Shift+G','取消编组','Ungroup'],['Ctrl+S','保存','Save'],['Ctrl+Shift+S','另存为','Save As'],['Ctrl+Z','撤销','Undo'],['Ctrl+Shift+Z','重做','Redo']].map(([k,c,g])=>`<span>${lang(c,g)} <kbd>${display(k)}</kbd></span>`).join('')}</div>
 </div></div>`,`<button id="bind-reset">${lang('全部恢复默认','Reset all')}</button><span class="fill"></span>`+A.btn('close','取消')+`<button class="primary" id="bind-apply">${lang('应用','Apply')}</button>`,688);
 const root=$('binding-config'),input=$('bind-search'),list=$('bind-list'),note=$('bind-status');
 const acting=C.perform.keys.panel(busy=>{$('bind-apply').disabled=busy||!!waiting},C.directLook());
 const updateIndex=A.settingsIndex(root.parentElement,list,groups.map((labels,i)=>[
  String(i),['grid','tune','user','box','library'][i],...labels
 ]).concat([['pilot','user','表演','Perform']]));
 const say=(msg='',error=false)=>{
  if(!msg&&filter==='pilot'){note.textContent='';note.classList.remove('error');return}
  note.textContent=msg||lang('点按键位后输入新组合。支持字母、数字和组合键。','Click a binding and press a letter, number or shortcut.');
  note.classList.toggle('error',error);
 };
 function render(){
  const q=input.value.trim().toLowerCase().replace(/\s/g,'');
  list.innerHTML=groups.map((g,n)=>{
   const rows=entries.filter(o=>o.section===n&&(filter==='all'||(filter==='used'?draft[o.id]:o.scope&Number(filter)))&&
    [o.title,o.english,draft[o.id],display(draft[o.id])].some(v=>v.toLowerCase().replace(/\s/g,'').includes(q)));
   return rows.length?`<section data-pref-section="${n}"><h3>${lang(...g)}</h3>${rows.map(o=>{
    const value=draft[o.id],pending=waiting===o.id;
    return `<div class="bind-row" data-row="${o.id}" data-current="${selected===o.id}">
     <span>${esc(name(o))}</span><small>${o.scope===1?'2D':o.scope===2?'3D':'2D / 3D'}</small>
     <button type="button" data-record="${o.id}" aria-label="${esc(name(o))} ${display(value)}" aria-pressed="${pending}">${pending?lang('请按键…','Press keys…'):value?display(value):lang('未设置','Unassigned')}</button>
     <button type="button" data-unset="${o.id}" aria-label="${lang('清除','Clear')} ${esc(name(o))}" title="${lang('清除','Clear')}" ${!value?'disabled':''}>${icon('close')}</button>
    </div>`;
   }).join('')}</section>`:'';
  }).join('')||`<p class="caption">${lang('没有符合的快捷键','No matching commands')}</p>`;
  if(filter!=='1'){
   const section=document.createElement('section');section.dataset.prefSection='pilot';
   const title=document.createElement('h3'),body=document.createElement('div');
   title.textContent=lang('表演','Perform');
   if(acting.render(body,q)){
    list.querySelector('p.caption')?.remove();
    section.append(title,body);list.append(section);
   }
  }
  $('bind-apply').disabled=!!waiting||acting.pending;
  updateIndex();
 }
 function refresh(back){
  render();if(back)list.querySelector('[data-record="'+back+'"]')?.focus({preventScroll:true});
 }
 function record(id){
  acting.cancel();selected=id;waiting=waiting===id?'':id;refresh(id);
  say(waiting?lang('按下新组合，退格清除，Esc 取消。','Press a shortcut, Backspace to clear, or Esc to cancel.'):'');
 }
 list.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.record)record(b.dataset.record);
  else if(b.dataset.unset){
   const id=b.dataset.unset;draft[id]='';selected=id;waiting='';refresh(id);say();
  }
 };
 input.oninput=()=>{acting.cancel();waiting='';list.scrollTop=0;render();say()};
 $('bind-scope').onchange=e=>{filter=e.target.value;input.oninput()};
 $('bind-reset').onclick=()=>{acting.reset();Object.assign(draft,defaults());selected=waiting='';input.value='';$('bind-scope').value=filter='all';render();say(lang('应用后将恢复默认快捷键。','Apply to restore the defaults.'))};
 $('bind-apply').onclick=()=>{
  if(waiting||acting.pending)return;
  bindings={...draft};let saved=acting.commit();
  try{localStorage.setItem(store,JSON.stringify(bindings))}catch{saved=false}
  A.close();sync();
  A.toast(saved?lang('快捷键已保存到本机','Shortcuts saved on this device'):lang('无法写入偏好，快捷键仅本次有效','Storage unavailable. Shortcuts apply to this session only.'),!saved);
 };
 root.addEventListener('focusin',e=>{
  if(waiting&&!e.target.matches('[data-record],[data-unset]')){waiting='';render();say()}
 });
 const onKey=e=>{
  if(acting.capture(e))return;
  if(!waiting||!root.isConnected)return;
  if(e.key==='Tab'){waiting='';refresh(selected);say();return}
  e.preventDefault();e.stopImmediatePropagation();
  if(e.isComposing||e.repeat||['Control','Shift','Alt','Meta'].includes(e.key))return;
  const id=waiting,row=byId.get(id),key=chord(e);
  if(e.key==='Escape'){waiting='';refresh(id);say();return}
  if(['Delete','Backspace'].includes(e.key))draft[id]='';
  else{
   if(!allowed(key))return say(lang('此按键由系统或编辑器保留。试试 Shift 加字母。','Reserved or unsupported. Try Shift plus a letter.'),true);
   const other=conflict(draft,row,key);
   if(other)return say(lang('已用于「'+name(other)+'」。请先清除或换一个组合。','Assigned to '+name(other)+'. Clear it first or choose another shortcut.'),true);
   if((row.scope&2)&&!key.includes('+')&&C.flightKeyUsed?.(key))return say(lang('该键已用于取景移动，请换一个组合。','This key is assigned to camera movement.'),true);
   draft[id]=key;
  }
  waiting='';refresh(id);say();
 };
 window.addEventListener('keydown',onKey,true);
 A.disposePanel=()=>window.removeEventListener('keydown',onKey,true);
 render();say();
 if(selected){
  const n=list.querySelector('[data-record="'+selected+'"]');n?.scrollIntoView({block:'center'});n?.focus({preventScroll:true});
 }else input.focus();
}
A.keymap={resolve,open,sync,forName,label:id=>display(bindings[id]),flightConflict:code=>{
 const key=code.replace(/^(?:Key|Digit)/,'');
 return lookup(key,2)?.title||'';
}};
document.addEventListener('keydown',e=>{
 if(!A.s||A.projectHome?.visible||e.defaultPrevented||e.isComposing||e.keyCode===229||
  e.target.closest?.('input,select,textarea,[contenteditable],[role="textbox"]')||
  document.querySelector('dialog[open]')||!$('busy').hidden)return;
 const o=byId.get(resolve(e));if(!o||o.route===false)return;
 if(A.space?(A.space.loading||A.space.staging?.busy()):(!A.canOpenProject()||A.directPose?.busy2D()||A.maskTool))return;
 e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
 try{
  A.space?.nav.release();
  const fn=typeof o.route==='function'?o.route:A.toolCommands(A.space).find(x=>x.name===(o.route||o.title))?.exec;
  if(fn)Promise.resolve(fn()).catch(A.warn);
  else A.toast(lang('当前工作区暂时无法使用此功能。','Unavailable in the current workspace.'));
 }catch(err){A.warn(err)}
},true);
window.addEventListener('load',sync,{once:true});
})();
