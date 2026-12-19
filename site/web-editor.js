(()=>{
'use strict';
const steps=document.getElementById('steps'),filter=document.getElementById('filter');
const btn=document.createElement('button');
btn.id='web-extra';btn.type='button';btn.setAttribute('aria-controls','filter');steps.after(btn);
btn.title='显示或收起分类、筛选和更多工具';
btn.setAttribute('aria-label',btn.title);
function show(expanded){
 btn.setAttribute('aria-expanded',String(expanded));
 btn.textContent=expanded?'收起 ▴':'更多 ▾';
 if(!expanded)filter.scrollTop=0;
}
show(false);
btn.addEventListener('click',()=>show(btn.getAttribute('aria-expanded')!=='true'));
steps.addEventListener('click',()=>show(false));
filter.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&btn.getAttribute('aria-expanded')==='true'&&btn.getClientRects().length){
  e.stopPropagation();show(false);btn.focus();
 }
});
})();
