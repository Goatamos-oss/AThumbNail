// A full-window library over the live document. Dismissing it is cheap and
// preserves the viewport, tool selection, panels and undo history.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon}=A,store=A.projects;
const L=(zh,en)=>C.i18n.english?en:zh;
const home=document.createElement('dialog');
home.id='project-home';home.setAttribute('aria-labelledby','projects-title');
home.setAttribute('translate','no');document.body.append(home);
let rows=[],opening=false,generation=0,resumeScene=false,editingLocation=null;
const blocked=()=>opening||!!document.querySelector('dialog[open]:not(#project-home)');
const input=()=>$('project-filter');
const isImage=value=>typeof value==='string'&&/^data:image\/(webp|jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(value);
const when=stamp=>{
 const now=new Date(),d=new Date(stamp);
 if(!Number.isFinite(d.valueOf()))return '';
 const day=d.toDateString()===now.toDateString();
 return d.toLocaleString(C.i18n.locale,day?{hour:'2-digit',minute:'2-digit',hour12:false}:
  {year:d.getFullYear()!==now.getFullYear()?'numeric':undefined,month:'short',day:'numeric'})+(day?L(' · 今天',' · Today'):'');
};
function alert(text){
 const box=$('project-message');if(!box)return;
 box.textContent=text||'';box.hidden=!text;
}
function storage(){
 const {available,mode,folder,issue}=store.info(),dest=$('project-destination');
 const local=L('本机项目库','On this device'),target=mode==='folder'?folder:local;
 if(!available){
  dest.innerHTML=icon('folder')+esc(A.desktop?local:L('当前浏览器','This browser'));
  dest.title=A.desktop?local:L('导出 .athumb 文件可备份到电脑。清除站点数据会移除本机工程。','Save an .athumb file for a backup. Clearing site data removes local projects.');
  return;
 }
 dest.innerHTML=`<button type="button" id="project-location" aria-expanded="${editingLocation??!mode}" aria-controls="project-storage" title="${esc(target)}">${icon('folder')}<span>${esc(mode?target:L('设置保存位置','Choose a save location'))}</span>${icon('down')}</button>`;
 const bar=$('project-storage');
 bar.hidden=!(editingLocation??!mode);
 bar.innerHTML=`<div class="project-storage-icon">${icon('folder')}</div>
  <div><strong>${L('新工程默认保存在哪里？','Where should new projects be saved?')}</strong>
  <p>${L('可选一个文件夹自动保存 .athumb 文件。本机保留恢复副本，切换位置不会移动旧文件。',
   'Choose a folder for .athumb files. Local recovery copies stay here. Existing files won’t move.')}</p></div>
  <div><button id="project-local">${L('仅存本机','App storage only')}</button>
  <button id="project-folder" class="projects-main">${icon('folder')}${L('选择文件夹','Choose folder')}</button></div>`;
 if(issue)alert(L('无法同步文件夹，工程已保留在本机。','Folder unavailable. Local projects remain on this device.')+' '+issue);
}
function render(){
 const keep=input()?.value||'',sort=$('project-order')?.value||'time';
 home.innerHTML=`<header class="projects-header">
   <div class="projects-brand"><img src="${A.appIcon.path()}" alt="" width="34" height="34"><b>AThumbNail</b><small>v${esc(C.version)}</small></div>
   <div id="project-destination"></div>
   <button type="button" id="projects-look" title="${L('外观','Appearance')}" aria-label="${L('外观','Appearance')}">${icon('paint')}</button>
   <button type="button" class="projects-language" data-choose-language aria-label="${L('界面语言','Language')}">${L('EN','中文')}</button>
   <button type="button" id="project-return" title="${L('返回编辑器 (Esc)','Back to editor (Esc)')}">${icon('close')}<span>${L('返回编辑器','Back to editor')}</span></button>
  </header>
  <div class="projects-scroll"><main class="projects-body">
   <div class="projects-heading">
    ${A.projectBanner.markup()}
    <h1 id="projects-title">${L('项目库','Projects')}</h1>
    <div class="projects-actions">
     <button data-action="open-project" class="projects-main">${icon('folder')}${L('打开工程','Open file')}</button>
     <button data-action="new-document">${icon('tune')}${L('自定义画布','Custom canvas')}</button>
    </div>
   </div>
   ${A.projectBanner.panel()}
   <section id="project-storage" hidden></section>
   <p role="alert" hidden id="project-message"></p>
   <div class="projects-subtitle"><h2><b id="project-section"></b> <span id="project-count"></span></h2>
    <div class="projects-toolbar">
     <label>${icon('search')}<input type="search" id="project-filter" placeholder="${L('搜索工程','Search projects')}" aria-label="${L('搜索工程','Search projects')}" autocapitalize="off" autocomplete="off"></label>
     <select id="project-order" aria-label="${L('排序','Sort projects')}"><option value="time">${L('最近编辑','Last edited')}</option><option value="title">${L('按名称','Name')}</option></select>
    </div>
   </div>
   <div id="project-grid"></div><p role="status" hidden id="project-empty">${L('没有匹配的工程','No matching projects')}</p>
  </main></div>`;
 input().value=keep;$('project-order').value=sort;
 input().oninput=grid;$('project-order').onchange=grid;
 A.projectBanner.mount(alert);storage();grid();
}
function grid(){
 const q=input().value.trim().toLocaleLowerCase(),sort=$('project-order').value;
 const items=rows.filter(m=>m.name.toLocaleLowerCase().includes(q)).sort((a,b)=>sort==='time'?
  b.updated-a.updated:a.name.localeCompare(b.name,C.i18n.locale,{numeric:true}));
 $('project-section').textContent=rows.length?L('我的封面','My thumbnails'):L('快速开始','Quick start');
 $('project-count').textContent=rows.length?items.length:'';
 home.querySelector('.projects-toolbar').hidden=!rows.length&&!q;
 $('project-empty').hidden=!q||!!items.length;
 const label=L('新建封面','New thumbnail');
 const first=`<button id="project-new" class="project-card" type="button" aria-label="${label}">
  <span class="project-art">${icon('plus')}</span><strong>${label}</strong>
  <small>${L('选择比例和工作区','Choose a ratio & workspace')}</small></button>`;
 const body=items.map(card=>{
  const name=esc(card.name),isCurrent=store.id===card.id;
  const current=isCurrent?`<em>${L('当前','Current')}</em>`:'';
  const preview=isImage(card.thumbnail)?`<img loading="lazy" alt="" src="${card.thumbnail}">`:icon('image');
  return `<article class="project-entry">
   <button type="button" class="project-card" data-project-id="${esc(card.id)}" title="${name}" aria-label="${name}">
    <span class="project-art">${preview}${current}<b>${esc(card.ratio)}</b></span>
    <strong>${name}</strong><small>${card.stage?'3D':'2D'} · ${esc(when(card.updated))}</small>
   </button><button class="project-copy" type="button" data-project-copy="${esc(card.id)}" aria-label="${L('创建副本','Duplicate')} · ${name}" title="${L('创建副本','Duplicate')}">${icon('copy')}</button>
  </article>`;
 }).join('');
 const help=rows.length||q?'':[
  ['orchard',L('樱之原野','Cherry meadow')],['winter',L('极光雪岭','Aurora ridge')],
  ['cedar',L('日照林间','Cedar sunset')],['ice',L('蓝冰裂谷','Ice canyon')]
 ].filter(([id])=>C.local.photos[id]).map(([id,name])=>`<button type="button" data-project-scene="${id}" class="project-card project-quick">
  <span class="project-art"><img alt="" src="${esc(C.local.photos[id])}"><b>${icon('box')}3D</b></span>
  <strong>${name}</strong><small>${L('从场景新建','New from scene')} · 16:9</small></button>`).join('');
 $('project-grid').innerHTML=first+body+help;
}
async function refresh(){
 const token=++generation;
 try{
  const items=await store.list();
  if(!home.open||generation!==token)return;
  rows=items;storage();grid();
 }catch(e){if(generation===token)alert(e.message)}
}
function dismiss(){
 if(!home.open)return;
 generation++;A.projectBanner.close();home.close();home.replaceChildren();rows=[];resumeScene=false;
}
async function back(){
 const b=A.s.background,restore=resumeScene&&b.view?.workspace==='3d'&&A.canReframe(b);
 dismiss();if(restore)await A.viewActions.reframe();
}
async function show(startup=false){
 if(home.open||opening)return;
 if(A.space)return A.viewActions['library-view']();
 if($('modal').open)A.close();
 A.desk.closeMenu();
 A.finishEdit();
 await A.flushDraft();await store.ready;
 if(home.open)return;
 editingLocation=null;resumeScene=startup;
 render();home.showModal();
 $('project-new').focus({preventScroll:true});
 await refresh();
}
async function run(fn){
 if(opening)return;
 opening=true;home.setAttribute('aria-busy','true');alert('');
 try{await fn()}
 catch(e){if(home.open)alert(e.message);else A.warn(e)}
 finally{opening=false;home.removeAttribute('aria-busy')}
}
home.addEventListener('click',e=>{
 const el=e.target.closest('button');
 if(!el)return;
 if(opening){e.stopPropagation();return}
 if(el.id==='project-return')return run(back);
 if(el.id==='projects-look')return A.openAppearance();
 if(el.id==='project-new')return run(()=>A.layoutActions['new-document']('ratio'));
 if(el.dataset.projectScene)return run(()=>A.viewActions['scene-view'](el.dataset.projectScene,null,{
  pane:'stage',fresh:true,seed:el.dataset.projectScene==='orchard',platformRatio:'16:9'
 }));
 if(el.id==='project-location'){editingLocation=$('project-storage').hidden;storage();return}
 if(['project-local','project-folder'].includes(el.id))return run(async()=>{
  if(await store.destination(el.id==='project-folder')){
   editingLocation=false;await refresh();
  }
 });
 const id=el.dataset.projectId||el.dataset.projectCopy;
 if(!id)return;
 const card=rows.find(m=>m.id===id);if(!card)return;
 if(el.dataset.projectCopy)return run(async()=>{await store.duplicate(card);await refresh()});
 run(()=>id===store.id&&!card.source?back():store.open(card));
});
home.addEventListener('cancel',e=>{
 e.preventDefault();
 if(!$('project-personal').hidden){$('project-appearance').click();$('project-appearance').focus();return}
 if(input()?.value){input().value='';grid();return}
 run(back);
});
home.addEventListener('keydown',e=>{
 if(e.isComposing||opening)return;
 if(e.key==='Enter'&&e.target===input()){
  e.preventDefault();home.querySelector('[data-project-id]')?.click();
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'&&rows.length){e.preventDefault();input().select()}
});
$('editor-language').addEventListener('close',()=>{if(home.open)render()});
A.projectHome={show,dismiss,alert,get visible(){return home.open},canImport:()=>home.open&&!blocked()&&!A.space&&$('busy').hidden};
A.layoutActions['project-home']=()=>show();
})();
