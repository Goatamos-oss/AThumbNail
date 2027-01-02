(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon,btn}=A,key='athumbnail.appearance',root=document.documentElement;
const {layouts,palettes,names,density,hex,normalize}=C.themeSpec,I=window.athInterface,actual=p=>I.color(p);
const parts={accent:'主题色',card:'面板色',bg:'工作区底色'};
function read(){
 try{
  const saved=localStorage.getItem(key+'.v2');
  if(saved){
   const value=JSON.parse(saved);
   // Only move people who chose to follow the layout's own palette.
   if(value?.follow===true&&(value.layout==='ore'&&value.palette==='mint'||
      value.layout==='ore-plus'&&value.palette==='emerald'))value.palette=layouts[value.layout][2];
   return I.available(value);
  }
  const old=localStorage.getItem(key);
  if(['graphite','paper','classic'].includes(old)){
   return I.available({layout:'classic',palette:old==='classic'?'blue':old});
  }
 }catch{}
 return I.fallback();
}
const lum=c=>C.rgb(c).map(n=>n/255).reduce((t,v,i)=>t+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0);
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const ink=c=>lum(c)>.179?'#000000':'#ffffff';
// Keep the picked colour exact on filled controls. Generate a readable
// text variant of that colour on panels and a separate one for the desk.
function readable(c,bg,ratio=4.5){
 const target=ink(bg);
 if(contrast(c,bg)>=ratio)return c;
 let low=0,high=1;
 for(let i=0;i<9;i++){
  const mid=(low+high)*.5;
  if(contrast(C.mix(c,target,mid),bg)>=ratio)high=mid;else low=mid;
 }
 return C.mix(c,target,high);
}
function paint(p,settings=I.options()){
 p=normalize(p);
 const {accent,card,bg}=actual(p),light=ink(card)==='#000000',base=light?'#171d25':'#f1f5fb';
 const text=readable(base,card,7),on=readable(accent,card,5.7);
 const shade=t=>C.mix(card,text,t);
 const field=C.mix(card,light?'#181d27':'#000000',light?.063:.28);
 const head=shade(light?.045:.05),select=C.mix(card,accent,light?.115:.176);
 const vars={
  bg,card,head,field,line:shade(.13),'line-hi':shade(.245),hover:shade(.10),text,
  muted:readable(shade(.72),card),dim:readable(shade(.55),card),
  blue:accent,accent:on,on,'on-fill':select,'on-line':readable(C.mix(card,accent,.52),card,2.6),
  'on-text':readable(on,select),'button-text':ink(accent),'hot-button':C.mix(accent,ink(accent)==='#000000'?'#ffffff':'#000000',.095),
  'desk-text':readable(base,bg,7),'desk-muted':readable(C.mix(bg,ink(bg),.69),bg),
  'field-text':readable(text,field),'head-text':readable(text,head),'active-line':readable(accent,field,3.1),
  select,green:on,action:on,'active-bg':select,interactive:shade(.10),ink:text,control:field,aqua:on,structure:shade(.13),
  gold:readable('#ffbd5f',card)
 };
 if(p.palette==='mint'&&!I.member())Object.assign(vars,{line:'#303136',hover:'#292b30',text:'#f1f2f4',muted:'#9b9fa9',
  'on-fill':'#253d33',select:'#253d33','active-bg':'#253d33',field:'#111215',head:'#212227'});
 if(p.palette==='basalt'&&!I.member())Object.assign(vars,{head:'#48494a',field:'#232426',line:'#1a1b1c','line-hi':'#666769',
  hover:'#565759',muted:'#c6c7ca',text:'#fafafa','on-fill':'#394a35',select:'#394a35','active-bg':'#394a35',
  'on-text':'#ffffff','on-line':'#82bc68','active-line':'#82bc68','hot-button':'#347421'});
 root.dataset.ui=p.layout;root.dataset.palette=p.palette;root.dataset.tone=light?'light':'dark';
 root.dataset.desk=String(!['classic','ore','ore-plus'].includes(p.layout));
 const [name,,,radius]=layouts[p.layout];
 root.dataset.density=p.density;I.material(root,p);I.motion(root,p,settings);
 root.dataset.radius=p.radius===null?'auto':'custom';root.dataset.uiSize=String(p.fontSize);
 const px=n=>n+'px';
 root.style.setProperty('--ui-radius',px(p.radius??I.recipe('layout',p.layout)?.[0]??radius));
 root.style.setProperty('--ui-label',px(Math.max(12,p.fontSize-1)));
 root.style.setProperty('--ui-small',px(Math.max(12,p.fontSize-2)));
 root.style.setProperty('--ui-body',px(p.fontSize));
 root.style.setProperty('--ui-heading',px(p.fontSize+2));
 root.style.setProperty('--ui-gap',px(p.density==='compact'?10:p.density==='comfortable'?20:16));
 root.style.setProperty('--ui-unit',px(Math.max(p.fontSize+13,p.density==='compact'?30:p.density==='comfortable'?40:35)));
 root.style.colorScheme=root.dataset.tone;
 for(const [k,v] of Object.entries(vars))root.style.setProperty('--'+k,v);
 $('appearance').title='界面风格 · '+name;
 A.desk?.sync();
}
let current=read(),accountId='',expiry,closePreview;
paint(current);
function updateAccess(signedOut=false){
 clearTimeout(expiry);
 const user=signedOut?null:window.athAccess?.profile,id=I.owner(user);
 if(id)expiry=setTimeout(()=>{
  if(!I.member())window.dispatchEvent(new Event('ath-appearance-expired'));
 },Math.max(0,user.decoration.until-Date.now()+30));
 if(accountId===id)return;
 accountId=id;closePreview?.();
 current=signedOut?I.appearance(null):read();paint(current);I.refreshWall(user);
}
window.addEventListener('ath-appearance-session',()=>updateAccess());
function syncSavedLook(){
 current=read();
 if(!closePreview)paint(current);
}
window.addEventListener('storage',e=>{if(!e.key||e.key===I.key)syncSavedLook()});
window.addEventListener('ath-look-applied',syncSavedLook);
window.addEventListener('ath-access-paused',()=>updateAccess(true));
window.addEventListener('ath-appearance-expired',()=>updateAccess(true));
I.reduce.addEventListener('change',()=>{if(!closePreview)paint(current)});
A.appearance={paint,read,adopt(p){current=I.available(p);paint(current)}};
updateAccess();
const syncSize=()=>window.dispatchEvent(new Event('resize'));

A.openAppearance=(imported=null)=>{
 const usage=window.athUsage,showCount=usage.local||usage.site&&!A.desktop,priorCount=usage.local?usage.enabled():showCount&&usage.allowed(),priorSaver=usage.saver();
 let draft=imported?.appearance?normalize(imported.appearance):structuredClone(current);
 const flag=(kind,k)=>I.allowed(kind,k)?'':' data-locked="" title="'+(C.i18n.english?'Sponsor preview':'赞助预览')+'"';
 // A locked preset can still show its own swatch in the unsaved preview.
 const previewPalette=()=>I.allowed('layout',draft.layout)?I.follow(draft):layouts[draft.layout][2];
 const freeFirst=kind=>(a,b)=>Number(I.free[kind].includes(b[0]))-Number(I.free[kind].includes(a[0]));
 const layout=Object.entries(layouts).sort(freeFirst('layout')).map(([k,[name,subtitle,p]])=>{
  const {accent,card,bg}={...actual({palette:p})};
  return `<button type="button" data-theme="${k}"${flag('layout',k)}>
   <span class="skin-demo" aria-hidden="true" style="--sample-card:${card};--sample-ink:${ink(card)};--sample-bg:${bg};--sample-hue:${accent}">
    <i></i><i></i><i></i><i></i>
   </span>
   <span class="skin-name"><b translate="no">${name}</b><small>${subtitle}</small>${icon('check')}</span>
  </button>`;
 }).join('');
 const swatches=Object.entries(names).sort(freeFirst('palette')).map(([k])=>`<button type="button" data-palette-pick="${k}"${flag('palette',k)}><i>${icon('check')}</i><span>${names[k]}</span></button>`).join('');
 const pickers=Object.entries(parts).map(([k,name])=>`<div class="skin-picker"><label for="ui-${k}">${name}</label>
  <div><input id="ui-${k}" type="color" data-ui-color="${k}"><input type="text" aria-label="${name} HEX" data-ui-hex="${k}" maxlength="7" translate="no" spellcheck="false" autocomplete="off"></div></div>`).join('');
 const densityMenu=Object.entries(density).map(([k,name])=>`<button type="button" data-density-pick="${k}">${name}</button>`).join('');
 A.modal('外观',`<div class="settings-pane"><div id="appearance-list" class="scroll">
  <section data-pref-section="style">
  <div class="skin-row"><h3>界面风格</h3><div class="theme-files">
   <button type="button" id="skin-import">${icon('upload')}导入主题</button>
   <input id="skin-file" type="file" accept=".json,application/json" hidden>
   <button type="button" id="skin-export">${icon('export')}导出主题</button>
   <a id="skin-share" target="_blank" rel="noopener noreferrer" title="仅分享外观设置。">${icon('users')}分享主题</a>
  </div></div>
  <p id="skin-message" role="status" hidden></p>
  <div class="skin-layout">${layout}</div>
  </section>
  <section data-pref-section="colors">
  <div class="skin-row"><h3>配色</h3><label><input type="checkbox" id="skin-follow">跟随风格配色</label></div>
  <div class="skin-palette">${swatches}</div>
  <div class="skin-pickers"${I.member()?'':' hidden'}>${pickers}</div>
  </section>
  <section id="app-icon-picker" data-pref-section="icons">
   <div class="skin-row"><h3 id="icon-title">软件图标</h3><output aria-live="polite" translate="no"></output>
    <button id="app-icon-default" type="button" class="flat">恢复默认图标</button></div>
   <div role="group" aria-labelledby="icon-title" translate="no"></div>
  </section>
  <section class="skin-adjust" data-pref-section="type">
   <div class="skin-spaces"><h3>界面密度</h3>
    <div class="skin-density" role="group" aria-label="界面密度">${densityMenu}</div>
    <div class="skin-scale"><label for="skin-radius">圆角</label><input id="skin-radius" type="range" min="0" max="20" step="1"><output id="radius-readout" for="skin-radius"></output>
     <button type="button" id="radius-reset" title="跟随风格圆角" aria-label="跟随风格圆角">${icon('undo')}</button>
    </div>
   </div>
   <div class="skin-text">${A.typeface.markup()}
    <div class="skin-scale"><label for="skin-size">界面字号</label><input id="skin-size" type="range" min="12" max="18" step="1"><output id="size-readout" for="skin-size"></output>
     <button type="button" id="size-reset" title="恢复默认字号" aria-label="恢复默认字号">${icon('undo')}</button>
    </div>
   </div>
  </section>
  <section data-pref-section="motion">
   <h3>界面动效</h3>
   <div class="skin-switches">
    <label><input type="checkbox" id="skin-motion">界面动画</label>
    <label><input type="checkbox" id="skin-blur">面板毛玻璃</label>
    <p role="status" id="skin-note"></p>
   </div>
   ${I.extras()}
  </section>
  <section data-pref-section="privacy">
   <h3>隐私与流量</h3>
   ${showCount?`<label class="usage-choice">
    <input type="checkbox" id="usage-count" ${priorCount?'checked':''} ${usage.signal()?'disabled':''}>
    <span>${usage.local?'把本机计入近 30 分钟活跃人数':'参与官网人数统计'}</span>
    <small>${usage.signal()?'浏览器已请求不跟踪，统计已关闭。':usage.local?'默认关闭。开启后，编辑或导出时只发送短期随机标识。停用 30 分钟后标识失效，不关联账号。':'打开网页版或下载 Windows 版时按浏览器去重。实际编辑会计入近 30 分钟活跃人数。关闭后清除标识，历史总数保留。'}</small>
   </label>`:''}
   <label class="usage-choice">
    <input type="checkbox" id="usage-saver" ${priorSaver?'checked':''}>
    <span>节省流量</span>
    <small>打开创意工坊时只看本地内容和缓存。点击刷新再获取社区作品。</small>
   </label>
   <p class="usage-explainer">活跃统计不含工程、文件名或具体操作。节省流量会暂停活跃统计。</p>
  </section>
 </div></div>`,`<button type="button" id="skin-reset">${icon('undo')}恢复默认</button>
   <button type="button" class="icon" aria-label="界面语言" title="界面语言" aria-haspopup="dialog" data-choose-language><b translate="no">${C.i18n.english?'中':'EN'}</b></button>
   <span id="skin-status" role="status"></span><span class="fill"></span><div id="look-test" hidden></div><button type="button" id="skin-peek" aria-pressed="false" title="临时收起设置，查看整个工作区">${icon('eye')}<span>预览</span></button>
   ${btn('close','取消')}<button type="button" id="skin-apply" class="primary">${icon('check')}应用</button>`,830);
 const list=$('appearance-list'),apply=$('skin-apply'),modal=$('modal');
 const updateIndex=A.settingsIndex(list.parentElement,list,[
  ['style','grid','界面风格','Layout'],['colors','paint','配色','Colors'],['icons','box','软件图标','App icon'],
  ['type','type','字体与密度','Type & spacing'],['motion','eye','界面动效','Motion'],
  ['privacy','lock','隐私与流量','Privacy & data']
 ]);
 const font=A.typeface.mount(validate),icons=A.appIcon.mount(validate);
 let busy=false,ended=false;
 const effects=I.bind(document,()=>window.athAccess?.profile,()=>sync(),validate);
 closePreview=()=>{if(!ended&&$('appearance-list')===list)A.close()};
 if(imported?.font)font.choose(imported.font);
 const message=(value='',error=false)=>{
  const m=$('skin-message');
  m.hidden=!value;m.textContent=value;m.classList.toggle('invalid',error);
  if(value)m.scrollIntoView({block:'nearest'});
 };
 // Try a preset on the current project without changing the work in progress.
 const previewBar=$('look-test'),nextLabel=C.i18n.english?'Next theme':'下一款',prevLabel=C.i18n.english?'Previous theme':'上一款';
 const options=Array.from(list.querySelectorAll('[data-theme]'),b=>b.dataset.theme);
 let trial=null;
 previewBar.innerHTML=`<button type="button" aria-label="${prevLabel}" title="${prevLabel}" id="look-prev">‹</button>
  <span translate="no" aria-live="polite" id="look-name"></span>
  <button type="button" aria-label="${nextLabel}" title="${nextLabel}" id="look-next">›</button>
  <button type="button" id="look-choose">${C.i18n.english?'Select':'选用'}</button>
  <button type="button" id="look-back">${C.i18n.english?'Back':'返回设置'}</button>`;
 function navigate(step){
  const k=options[(options.indexOf(trial.layout)+options.length+step)%options.length];
  trial=k===draft.layout?{...draft}:{...draft,layout:k,follow:true,palette:layouts[k][2]};
  paint(trial,effects.value());syncSize();
  $('look-name').textContent=layouts[k][0];
  $('look-choose').hidden=k===draft.layout||!I.canApply(trial);
 }
 function peek(show){
  modal.classList.toggle('skin-preview',show);previewBar.hidden=!show;
  $('skin-peek').setAttribute('aria-pressed',String(show));
  if(show){
   trial={...draft};navigate(0);$('look-back').focus({preventScroll:true});
  }else{
   trial=null;sync();syncSize();$('skin-peek').focus({preventScroll:true});
  }
 }
 const back=e=>{
  if(!trial||e.altKey||e.ctrlKey||e.metaKey||!['Escape','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='Escape')peek(false);
  else navigate(e.key==='ArrowRight'?1:-1);
 };
 $('skin-peek').onclick=()=>peek(!trial);
 $('look-prev').onclick=()=>navigate(-1);
 $('look-next').onclick=()=>navigate(1);
 $('look-back').onclick=()=>peek(false);
 $('look-choose').onclick=()=>{
  if(!trial||!I.canApply(trial))return;
  draft=trial;peek(false);
 };
 modal.addEventListener('keydown',back,true);
 A.disposePanel=()=>{
  closePreview=null;effects.dispose();
  ended=true;modal.classList.remove('skin-preview');modal.removeEventListener('keydown',back,true);
  icons.dispose();font.dispose();paint(current);syncSize();
 };
 function validate(){
  const ok=!list.querySelector('[aria-invalid=true]');
  const locked=!I.canApply(draft)||!I.allowed('icon',icons.value());
  $('skin-status').textContent=locked?(C.i18n.english?'Sponsor preview':'赞助外观 · 仅预览'):'';
  apply.disabled=$('skin-export').disabled=!ok||locked||busy||font.busy()||effects.busy();
  const share=$('skin-share');
  if(apply.disabled)share.removeAttribute('href');
  else share.href=C.workshop.base+'#submit/ui/'+C.themeSpec.recipe({appearance:draft,font:font.value()});
  $('skin-import').disabled=$('skin-reset').disabled=busy||font.busy();
  $('skin-note').textContent=ok?'':'请输入六位十六进制颜色，如 #7DE6A8';
 }
 $('skin-type').addEventListener('change',validate);
 $('skin-type-clear').addEventListener('click',validate);
 function sync(skip=null){
  const resize=root.dataset.ui!==draft.layout||root.dataset.density!==draft.density||root.dataset.uiSize!==String(draft.fontSize);
  paint(draft,effects.value());effects.sync(draft);
  $('skin-motion').checked=draft.motion;
  $('skin-blur').checked=draft.blur;
  $('skin-follow').checked=draft.follow;
  const radius=draft.radius??I.recipe('layout',draft.layout)?.[0]??layouts[draft.layout][3];
  $('skin-radius').value=radius;$('skin-radius').style.setProperty('--pct',radius*5+'%');
  $('radius-readout').textContent=radius+' px';
  $('radius-reset').disabled=draft.radius===null;
  $('skin-size').value=draft.fontSize;$('skin-size').style.setProperty('--pct',(draft.fontSize-12)*100/6+'%');
  $('size-readout').textContent=draft.fontSize+' px';
  $('size-reset').disabled=draft.fontSize===14;
  for(const b of list.querySelectorAll('[data-theme]'))b.setAttribute('aria-pressed',String(draft.layout===b.dataset.theme));
  for(const b of list.querySelectorAll('[data-density-pick]'))b.setAttribute('aria-pressed',String(draft.density===b.dataset.densityPick));
  for(const b of list.querySelectorAll('[data-palette-pick]')){
   const k=b.dataset.palettePick,p=k==='custom'?draft.custom:actual({palette:k});
   b.hidden=!p;if(!p)continue;
   b.setAttribute('aria-pressed',String(k===draft.palette));
   b.style.setProperty('--swatch',p.accent);b.style.setProperty('--tick',ink(p.accent));
   b.style.setProperty('--swatch-card',p.card);
  }
  for(const input of list.querySelectorAll('[data-ui-color],[data-ui-hex]'))if(input!==skip){
   const c=actual(draft)[input.dataset.uiColor||input.dataset.uiHex];
   input.value=input.type==='color'?c:c.toUpperCase();
   input.removeAttribute('aria-invalid');
  }
  validate();if(resize)syncSize();
 }
 list.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.theme){
   draft.layout=b.dataset.theme;
   if(draft.follow)draft.palette=previewPalette();
  }else if(b.dataset.palettePick){
   draft.palette=b.dataset.palettePick;draft.follow=false;
  }else if(b.dataset.densityPick)draft.density=b.dataset.densityPick;
  else if(b.id==='radius-reset')draft.radius=null;
  else if(b.id==='size-reset')draft.fontSize=14;
  else return;
  sync();
 };
 list.oninput=e=>{
  const el=e.target,k=el.dataset.uiColor||el.dataset.uiHex;
  if(el.id==='skin-size'){draft.fontSize=el.valueAsNumber;sync();return}
  if(el.id==='skin-radius'){draft.radius=el.valueAsNumber;sync();return}
  if(!I.member()||!Object.hasOwn(parts,k))return;
  const c='#'+el.value.trim().replace(/^#/,'').toLowerCase();
  if(!hex(c)){el.setAttribute('aria-invalid','true');validate();return}
  el.removeAttribute('aria-invalid');draft.custom={...actual(draft),[k]:c};draft.palette='custom';draft.follow=false;sync(el);
 };
 for(const k of ['motion','blur','follow'])$('skin-'+k).onchange=e=>{
  draft[k]=e.target.checked;
  if(k==='follow'&&draft.follow)draft.palette=previewPalette();
  sync();
 };
 list.addEventListener('focusout',e=>{
  const k=e.target.dataset.uiHex;
  if(k&&!e.target.hasAttribute('aria-invalid'))e.target.value=actual(draft)[k].toUpperCase();
 });
 list.onkeydown=e=>{
  if(e.target.dataset.uiHex&&e.key==='Enter'&&!e.isComposing){e.preventDefault();apply.click()}
 };
 $('skin-import').onclick=()=>$('skin-file').click();
 $('skin-file').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';
  if(!file||busy||font.busy())return;
  busy=true;validate();
  try{
   if(file.size>C.themeSpec.maxBytes)throw Error();
   const v=C.themeSpec.readFile(JSON.parse(await file.text()));
   if(ended)return;
   draft=v.appearance;font.choose(v.font);sync();
   message('已载入主题，点击应用后保存。');
  }catch{if(!ended)message('无法读取。请选择 AThumbNail 导出的主题 JSON。',true)}
  finally{busy=false;if(!ended)validate()}
 };
 $('skin-export').onclick=()=>{
  validate();if(apply.disabled)return;
  const portable=C.themeSpec.portable(draft,font.value());
  C.download(new Blob([JSON.stringify(portable,null,2)],{type:'application/json'}),'AThumbNail-'+draft.layout+'-'+draft.palette+'.theme.json');
  message(font.value()==='local'?'导出的主题使用系统字体，不含本地字体文件。':'已导出当前主题，可以发给朋友。');
 };
 $('skin-reset').onclick=()=>{draft=I.fallback();effects.reset();message();font.reset();icons.reset();sync()};
 apply.onclick=async()=>{
  validate();if(apply.disabled)return;
  if(showCount&&$('usage-count').checked!==priorCount&&!(usage.local?usage.setDesktop:usage.setAllowed)($('usage-count').checked)){
   message(usage.local?'无法保存到本机':'无法保存统计偏好，请检查浏览器的 Cookie 设置。',true);return;
  }
  if($('usage-saver').checked!==priorSaver&&!usage.setSaver($('usage-saver').checked)){
   message('无法保存到本机',true);return;
  }
  if(!await font.save()||ended||!await effects.save()||ended)return;
  validate();if(apply.disabled)return;
  current=I.available(draft);
  try{localStorage.setItem(key+'.v2',JSON.stringify(current))}catch{A.toast('无法保存到本机');return}
  if(I.homeKey)try{localStorage.setItem(I.homeKey,JSON.stringify(current))}catch{}
  window.dispatchEvent(new Event('ath-look-applied'));
  icons.save();
  A.close();
 };
 sync();updateIndex();
 if(imported?.privacy){
  const area=list.querySelector('[data-pref-section=privacy]');
  area.scrollIntoView({block:'start'});area.querySelector('input:enabled').focus({preventScroll:true});updateIndex();
 }else if(imported?.icons)icons.focus();
 else if(imported?.font==='pixel'&&!imported.appearance){
  $('skin-type').focus({preventScroll:true});
  $('skin-type').scrollIntoView({block:'nearest'});
 }else if(imported)message('已载入主题，点击应用后保存。');
};
$('appearance').onclick=()=>A.openAppearance();
})();
