// App branding is per device. Projects and shared colour themes never
// control the executable, the user's desktop shortcut or the tab icon.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,key='athumbnail.app-icon.v1';
const colors={
 glacier:['冰川','Glacier'],apricot:['杏桃','Apricot'],christmas:['圣诞','Christmas'],jade:['翡翠','Jade'],
 cobalt:['钴蓝','Cobalt'],ink:['墨色','Ink'],porcelain:['白瓷','Porcelain'],doom:['DOOM','DOOM'],
 graduation:['毕业','Graduation'],allcaps:['ALL CAPS','ALL CAPS'],grass:['草方块','Grass'],ender:['末影','Ender']
};
// The single-file web editor inlines these same PNG assets at build time.
const bundled=null;
const label=id=>(colors[id]||['默认','Default'])[C.i18n.english?1:0];
const known=id=>typeof id==='string'&&Object.hasOwn(colors,id);
const I=window.athInterface;
let current='default';
function read(user){
 try{
  const value=localStorage.getItem(key);
  return known(value)&&I.allowed('icon',value,user)?value:'default';
 }catch{return 'default'}
}
current=read();
const path=(id=current)=>known(id)?bundled?.[id]||'assets/icon-'+id+'.png':'icon.svg';
function paint(id){
 const src=path(id);
 for(const img of document.querySelectorAll('.brand img,.projects-brand img,.language-brand img,.update-lead img,.release-header img')){
  if(img.getAttribute('src')!==src)img.src=src;
 }
 const link=document.querySelector('link[rel=icon]');
 if(link&&link.getAttribute('href')!==src){
  link.type=known(id)?'image/png':'image/svg+xml';link.href=src;
 }
 window.dispatchEvent(new CustomEvent('ath-icon',{detail:src}));
}
function mount(validate){
 const root=document.getElementById('app-icon-picker'),name=root.querySelector('output');
 const select=root.querySelector('[role=group]'),buttons=[];
 let draft=current,ready=false;
 function choose(id){
  draft=known(id)?id:'default';
  paint(draft);name.textContent=label(draft);
  for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn.dataset.appIcon===draft));
  root.querySelector('#app-icon-default').disabled=draft==='default';
  if(ready)validate?.();
 }
 for(const id of Object.keys(colors)){
  const b=document.createElement('button'),img=new Image(38,38);
  b.type='button';b.dataset.appIcon=id;b.title=label(id);b.setAttribute('aria-label',label(id));
  if(!I.allowed('icon',id)){
   b.dataset.locked='';b.title+=C.i18n.english?' · Sponsor preview':' · 赞助预览';b.setAttribute('aria-label',b.title);
  }
  const glow=I.recipe('icon',id);
  if(glow){b.style.setProperty('--badge-a',glow[0]);b.style.setProperty('--badge-b',glow[1]);b.classList.add('gem')}
  img.alt='';img.src=path(id);img.draggable=false;b.append(img);
  b.onclick=()=>choose(id);buttons.push(b);select.append(b);
 }
 root.querySelector('#app-icon-default').onclick=()=>choose('default');
 select.onkeydown=e=>{
  const i=buttons.indexOf(e.target);if(i<0)return;
  const columns=buttons.findIndex(el=>el.offsetTop>buttons[0].offsetTop);
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-Math.max(1,columns),ArrowDown:Math.max(1,columns),Home:-i,End:buttons.length-1-i}[e.key];
  if(delta==null||e.altKey||e.metaKey||e.ctrlKey)return;
  e.preventDefault();e.stopPropagation();
  const next=buttons[(i+delta+buttons.length)%buttons.length];next.focus();choose(next.dataset.appIcon);
 };
 choose(draft);ready=true;
 return {
  value:()=>draft,
  reset:()=>choose('default'),
  focus:()=>{(buttons.find(b=>b.dataset.appIcon===draft)||buttons[0]).focus({preventScroll:true});root.scrollIntoView({block:'center'})},
  save(){
   if(draft===current||!I.allowed('icon',draft))return;
   current=draft;
   try{localStorage.setItem(key,current)}catch{A.toast('无法保存到本机')}
   A.desktop?.icon(current);
  },
  dispose:()=>paint(current)
 };
}
const refresh=user=>{
 const next=read(user);if(current===next)return;
 current=next;paint(current);
};
window.addEventListener('ath-appearance-session',()=>refresh());
window.addEventListener('ath-access-paused',()=>refresh(null));
window.addEventListener('ath-appearance-expired',()=>refresh(null));
paint(current);
A.appIcon={path,mount,restore:()=>{if(current!=='default')A.desktop?.icon(current)}};
})();
