// The scroll container is the editor's actual settings list, never a
// second dialog. Jumping to a section keeps all draft controls mounted.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app;
A.settingsIndex=(pane,list,items)=>{
 const nav=document.createElement('nav'),buttons=document.createElement('div'),picker=document.createElement('select');
 const title=C.i18n.english?'Settings sections':'设置分区';
 nav.className='settings-index';nav.setAttribute('aria-label',title);nav.setAttribute('translate','no');
 picker.setAttribute('aria-label',title);
 nav.append(buttons,picker);
 pane.prepend(nav);
 const entries=items.map(([key,icon,cn,en])=>{
  const button=document.createElement('button'),label=C.i18n.english?en:cn,option=new Option(label,key);
  button.type='button';button.dataset.jump=key;
  button.innerHTML=A.icon(icon)+'<span>'+A.esc(label)+'</span>';
  button.setAttribute('aria-controls',list.id);
  picker.add(option);buttons.append(button);
  return {key,button,option};
 });
 let requested=null;
 const mark=key=>{
  for(const entry of entries){
   if(entry.key===key){
    if(!entry.button.hasAttribute('aria-current'))entry.button.setAttribute('aria-current','location');
    if(picker.value!==key)picker.value=key;
   }else entry.button.removeAttribute('aria-current');
  }
 };
 const offset=node=>node.getBoundingClientRect().top-list.getBoundingClientRect().top;
 const track=()=>{
  if(requested&&Math.abs(requested.y-list.scrollTop)<2)return;
  requested=null;
  const present=entries.filter(e=>e.node);
  const bottom=list.scrollTop>2&&list.scrollTop+list.clientHeight>=list.scrollHeight-2;
  const above=present.filter(e=>offset(e.node)<Math.max(42,list.clientHeight*.18));
  mark((bottom?present.at(-1):above.at(-1)||present[0])?.key);
 };
 const jump=(key,focus)=>{
  const node=entries.find(e=>e.key===key)?.node;
  if(!node)return;
  list.scrollTop+=offset(node)-(parseFloat(getComputedStyle(list).paddingTop)||0);
  requested={y:list.scrollTop};mark(key);
  if(focus){
   node.tabIndex=-1;
   node.focus({preventScroll:true});
  }
 };
 buttons.onclick=e=>{
  const b=e.target.closest('button[data-jump]');
  if(b)jump(b.dataset.jump,!e.detail);
 };
 picker.onchange=()=>jump(picker.value,false);
 list.addEventListener('scroll',track,{passive:true});
 return ()=>{
  requested=null;
  for(const item of entries){
   item.node=list.querySelector('[data-pref-section="'+item.key+'"]');
   item.button.disabled=item.option.disabled=!item.node;
  }
  picker.disabled=!entries.some(item=>item.node);
  track();
 };
};
})();
