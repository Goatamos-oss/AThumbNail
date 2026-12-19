(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon,btn}=A,key='athumbnail.appearance',root=document.documentElement;
const layouts={ore:'Ore',classic:'Classic'};
const colors=(accent,card,bg)=>({accent,card,bg});
const palettes={
 mint:colors('#7de6a8','#1c2127','#101316'),blue:colors('#5369e8','#191e29','#0e1118'),
 graphite:colors('#89a6d9','#202123','#131415'),paper:colors('#285dd2','#ffffff','#e7e9ed'),
 berry:colors('#f38dc0','#271f31','#18131e'),amber:colors('#f4aa55','#27241f','#161411')
};
const names={mint:'薄荷',blue:'靛蓝',graphite:'石墨',paper:'纸白',berry:'莓果',amber:'琥珀',custom:'自定义'};
const parts={accent:'主题色',card:'面板色',bg:'工作区底色'};
const defaults=()=>({layout:'ore',palette:'mint',custom:null});
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
function read(){
 try{
  const saved=localStorage.getItem(key+'.v2');
  if(!saved){
   const old=localStorage.getItem(key);
   if(['graphite','paper','classic'].includes(old))return {layout:'classic',palette:old==='classic'?'blue':old,custom:null};
   return defaults();
  }
  const p=JSON.parse(saved),custom=p?.custom;
  if(!p||!Object.hasOwn(layouts,p.layout)||!Object.hasOwn(names,p.palette))return defaults();
  const valid=Object.keys(parts).every(k=>hex(custom?.[k]));
  return {layout:p.layout,palette:p.palette==='custom'&&!valid?'mint':p.palette,
   custom:valid?colors(custom.accent,custom.card,custom.bg):null};
 }catch{return defaults()}
}
const actual=p=>p.palette==='custom'?p.custom:palettes[p.palette];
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
function paint(p){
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
 root.dataset.ui=p.layout;root.dataset.palette=p.palette;root.dataset.tone=light?'light':'dark';
 root.style.colorScheme=root.dataset.tone;
 for(const [k,v] of Object.entries(vars))root.style.setProperty('--'+k,v);
 $('appearance').title='界面风格 · '+layouts[p.layout];
}
let current=read();
paint(current);
A.appearance={paint,read};
const syncSize=()=>window.dispatchEvent(new Event('resize'));
A.openAppearance=()=>{
 let draft=structuredClone(current);
 const preview=k=>`<span class="skin-demo" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
  <span class="skin-name" translate="no">${layouts[k]}${icon('check')}</span>`;
 const layout=Object.keys(layouts).map(k=>`<button data-theme="${k}">${preview(k)}</button>`).join('');
 const swatches=Object.keys(names).map(k=>`<button type="button" data-palette-pick="${k}"><i>${icon('check')}</i><span>${names[k]}</span></button>`).join('');
 const pickers=Object.entries(parts).map(([k,name])=>`<div class="skin-picker"><label for="ui-${k}">${name}</label>
  <div><input id="ui-${k}" type="color" data-ui-color="${k}"><input type="text" aria-label="${name} HEX" data-ui-hex="${k}" maxlength="7" translate="no" spellcheck="false" autocomplete="off"></div></div>`).join('');
 A.modal('外观',`<div id="appearance-list">
  <h3>界面风格</h3><div class="skin-layout">${layout}</div>
  <h3>配色</h3><div class="skin-palette">${swatches}</div>
  <div class="skin-pickers">${pickers}</div>
  <p role="status" id="skin-note">文字颜色自动适配。仅改变编辑界面。</p>
 </div>`,`<button type="button" id="skin-reset">${icon('undo')}恢复默认</button>
  <button type="button" class="icon" aria-label="界面语言" title="界面语言" aria-haspopup="dialog" data-choose-language><b translate="no">${C.i18n.english?'中':'EN'}</b></button>
  <span class="fill"></span>${btn('close','取消')}<button type="button" id="skin-apply" class="primary">${icon('check')}应用</button>`,542);
 const list=$('appearance-list'),apply=$('skin-apply');
 A.disposePanel=()=>{paint(current);syncSize()};
 function validate(){
  const ok=!list.querySelector('[aria-invalid=true]');
  apply.disabled=!ok;
  $('skin-note').textContent=ok?'文字颜色自动适配。仅改变编辑界面。':'请输入六位十六进制颜色，如 #7DE6A8';
 }
 function sync(skip=null){
  const resize=root.dataset.ui!==draft.layout;
  paint(draft);
  for(const b of list.querySelectorAll('[data-theme]'))b.setAttribute('aria-pressed',String(draft.layout===b.dataset.theme));
  for(const b of list.querySelectorAll('[data-palette-pick]')){
   const k=b.dataset.palettePick,p=k==='custom'?draft.custom:palettes[k];
   b.hidden=!p;if(!p)continue;
   b.setAttribute('aria-pressed',String(k===draft.palette));
   b.style.setProperty('--swatch',p.accent);b.style.setProperty('--tick',ink(p.accent));
   b.style.setProperty('--swatch-card',p.card);
  }
  for(const input of list.querySelectorAll('input'))if(input!==skip){
   const c=actual(draft)[input.dataset.uiColor||input.dataset.uiHex];
   input.value=input.type==='color'?c:c.toUpperCase();
   input.removeAttribute('aria-invalid');
  }
  validate();if(resize)syncSize();
 }
 list.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.theme)draft.layout=b.dataset.theme;
  if(b.dataset.palettePick)draft.palette=b.dataset.palettePick;
  sync();
 };
 list.oninput=e=>{
  const el=e.target,k=el.dataset.uiColor||el.dataset.uiHex;
  if(!Object.hasOwn(parts,k))return;
  const c='#'+el.value.trim().replace(/^#/,'').toLowerCase();
  if(!hex(c)){el.setAttribute('aria-invalid','true');validate();return}
  el.removeAttribute('aria-invalid');draft.custom={...actual(draft),[k]:c};draft.palette='custom';sync(el);
 };
 list.addEventListener('focusout',e=>{
  const k=e.target.dataset.uiHex;
  if(k&&!e.target.hasAttribute('aria-invalid'))e.target.value=actual(draft)[k].toUpperCase();
 });
 list.onkeydown=e=>{
  if(e.target.dataset.uiHex&&e.key==='Enter'&&!e.isComposing){e.preventDefault();apply.click()}
 };
 $('skin-reset').onclick=()=>{draft=defaults();sync()};
 apply.onclick=()=>{
  if(apply.disabled)return;
  current=structuredClone(draft);
  try{localStorage.setItem(key+'.v2',JSON.stringify(current))}catch{A.toast('无法保存到本机')}
  A.close();
 };
 sync();
};
$('appearance').onclick=A.openAppearance;
})();
