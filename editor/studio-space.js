/* Assemble a smaller 3D shell around the existing finder. The view, undo
   stack, camera rig, GPU worker and property inputs survive a style switch. */
(()=>{
'use strict';
const A=window.CoverStudio.app,{$,icon}=A;
const {active,build,iconBtn,arrangement,bindMenu,closeMenu}=A.desk;
const space=$('space-editor');
let layout=null,session=null,abort=null,timer=0;
const clear=()=>{
 clearTimeout(timer);
 space.classList.remove('immersive','show-exit');
};
function showExit(){
 space.classList.add('show-exit');clearTimeout(timer);
 timer=setTimeout(()=>space.classList.remove('show-exit'),1350);
}
function immersive(on){
 if(!session||!layout)return;
 session.renderPanel?.close();closeMenu();clear();
 if(on){space.classList.add('immersive');showExit()}
 $('worldview').focus({preventScroll:true});
}
function reveal(id){
 if(layout&&$('space-tips').hidden)$('desk-keys').click();
 $(id)?.focus({preventScroll:true});
}
// Narrow phones and short landscape windows share one full-width dock.
// Keep both real panels mounted so sliders and scroll positions survive.
function showPane(key){
 const dock=$('space-dock');
 if(!layout||!dock?.offsetWidth)return;
 for(const button of dock.children)button.setAttribute('aria-pressed',button.dataset.dock===key);
}
function keys(e){
 if(!session||!layout||e.repeat||e.isComposing||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||
    document.querySelector('dialog[open]')||e.target.closest('textarea,input,select,[contenteditable=true]'))return;
 const solo=space.classList.contains('immersive');
 if(e.key==='Escape'&&solo){
  e.preventDefault();e.stopPropagation();immersive(false);return;
 }
 if(e.key==='?'||e.key==='？'){
  e.preventDefault();e.stopPropagation();
  if(solo)immersive(false);
  $('desk-keys').click();return;
 }
 // Keep standard keyboard navigation in menus, controls and Shift+Tab.
 if(e.key!=='Tab'||e.shiftKey||session.loading||
    !solo&&e.target!==document.body&&e.target!==$('worldview')&&e.target!==space)return;
 if(!solo&&document.querySelector('.desk-pop:not([hidden]),#render-panel:not([hidden])'))return;
 e.preventDefault();e.stopPropagation();immersive(!solo);
}
function assemble(){
 const rack=layout=arrangement(),{move,add,popup}=rack;
 const top=space.querySelector('.space-top'),nav=top.querySelector('.tabs');
 const stage=space.querySelector('.space-stage'),cap=stage.querySelector('.cap');
 const footer=$('space-actions');
 const dock=add(build('div','space-dock',`
  <button type="button" data-dock="assets" aria-pressed="true" aria-controls="space-shelf">${icon('box')}放入场景</button>
  <button type="button" data-dock="properties" aria-pressed="false" aria-controls="lens">${icon('tune')}属性</button>`),space.querySelector('.space-body'));
 dock.id='space-dock';
 dock.onclick=e=>{const target=e.target.closest('button');if(target)showPane(target.dataset.dock)};
 const doc=add(build('div','desk-doc'),top,nav);
 move($('space-name'),doc);
 const project=add(iconBtn('down','工程选项'),doc);project.id='space-project';
 const documentMenu=popup(project,'space-menu','',{start:true});
 documentMenu.insertAdjacentHTML('beforeend',A.btn('project-home','项目库','library'));
 move(top.querySelector('[data-action=space-save]'),documentMenu);
 move(top.querySelector('[data-action=space-save-as]'),documentMenu);
 move(top.querySelector('.frame-settings'),documentMenu);
 move(footer.querySelector('[data-action=space-world],[data-action=building-file]'),documentMenu);
 documentMenu.append(document.createElement('hr'));
 move(top.querySelector('[data-action=space-back]'),documentMenu);
 // The 2D tab now uses the real apply button, including its busy state.
 const accept=move($('accept-view'),nav,nav.firstChild);
 add(build('i','',icon('image')),accept);add(build('b','',session.intent?.splitName?'应用到'+session.intent.splitName:'2D 画布'),accept);
 const more=add(iconBtn('more','更多选项'),top);more.id='space-more';
 const menu=documentMenu;
 bindMenu(more,menu);menu.append(document.createElement('hr'));
 const lang=move(top.querySelector('[data-choose-language]'),menu);
 add(build('span','','界面语言'),lang,lang.firstChild);
 const theme=move(top.querySelector('[data-action=appearance]'),menu);
 add(build('span','','外观'),theme);
 menu.insertAdjacentHTML('beforeend',A.btn('key-settings','快捷键设置','tune'));
 menu.insertAdjacentHTML('beforeend',A.btn('mcp','通过 MCP 连接 AI','spark'));
 A.keymap.sync();
 const controls=add(build('div','space-outputs'),top);
 move($('save-view'),controls);
 const config=add(iconBtn('down','输出设置'),controls);
 config.id='space-output-opts';
 config.classList.remove('desk-button');
 const options=popup(config,'space-output-menu',`<b>输出设置</b><label class="space-resolution">背景分辨率</label>`);
 move($('world-output'),options.querySelector('label'));
 move(footer.querySelector('.match-light'),options);
 add(build('small','','保存 PNG 只包含当前输出机位。'),options);
 // Keep all rig controls under #space-editor for delegated actions.
 const cameras=add(build('div','desk-cameras'),stage,$('weather'));
 move($('camera-rack'),cameras);
 const extra=add(iconBtn('more','更多取景工具'),cap,$('space-focus'));
 extra.id='space-extra';
 const extraMenu=popup(extra,'space-tools-menu');
 move($('space-grid'),extraMenu);
 add(build('span','','构图辅助线'),$('space-grid'));
 move(cap.querySelector('.composition-menu'),extraMenu);
 move($('space-trace-tool'),extraMenu);
 const clean=add(build('button','',icon('maximize')+'沉浸构图<kbd>Tab</kbd>'),extraMenu);
 clean.type='button';clean.id='desk-immersive';clean.onclick=()=>immersive(true);
 const help=add(build('button','desk-button','<b translate="no">?</b>'),cap);
 help.type='button';help.title='操作说明与灵敏度 (?)';help.id='desk-keys';
 help.setAttribute('aria-label',help.title);help.setAttribute('aria-keyshortcuts','?');
 const tips=popup(help,'space-tips',`<b>取景操作</b>
  <div class="space-key-row"><kbd>Tab</kbd>沉浸构图 <kbd>F</kbd>定位对象 <kbd>?</kbd>快捷键</div>`);
 move($('flight-keys'),tips);
 tips.insertAdjacentHTML('beforeend','<hr><b>实时预览</b>');
 move(stage.querySelector('.finder-foot .preview-tools'),tips);
 const instruction=add(build('p','space-note'),tips);
 move($('space-instruction'),instruction);
 const returnBtn=add(build('button','',icon('back')+'退出沉浸构图 <kbd>Tab</kbd>'),space);
 returnBtn.type='button';returnBtn.id='space-return';returnBtn.onclick=()=>immersive(false);
 abort=new AbortController();
 const opt={signal:abort.signal,capture:true};
 window.addEventListener('keydown',keys,opt);
 space.addEventListener('click',e=>{
  if(e.target.closest('#space-track [data-entry],#stage-tools [data-stage-tool=pose]'))showPane('properties');
  if(e.target.closest('#stage-tools [data-stage-tool=place]'))showPane('assets');
 },opt);
 space.addEventListener('pointermove',e=>{
  if(!space.classList.contains('immersive'))return;
  if((e.clientY<70&&e.clientX>innerWidth-220)||e.pointerType==='touch')showExit();
 },opt);
 space.addEventListener('pointerdown',e=>{
  if(space.classList.contains('immersive')&&e.pointerType==='touch')showExit();
 },opt);
}
function release(){
 clear();
 abort?.abort();abort=null;
 if(layout)layout.reset();
 layout=null;
}
function sync(){
 if(!session)return;
 if(active()&&!layout)assemble();
 if(!active()&&layout)release();
}
function mount(d){
 release();session=d;
 A.thumbnailReview?.sync();
 sync();
}
function unmount(){
 release();session=null;
}
A.studioSpace={mount,sync,unmount,reveal,immersive,showPane};
})();
