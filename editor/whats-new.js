// The local catalog is shipped with the editor. Never fetch the latest
// announcement on startup: it might refer to a different installed build.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,btn,esc,icon}=A;
const key='athumbnail.seenRelease.v1';
const catalog=C.releases;
const versions=Object.keys(catalog).filter(v=>C.updates.compare(v,C.version)<=0)
 .sort((a,b)=>C.updates.compare(b,a));
const badge={diamond:'type',sun:'spark',grass:'folder',duel:'split',helm:'user',glint:'spark',heart:'heart',hero:'user'};
function show(){
 const en=C.i18n.english,idx=en?1:0;
 const name=en?'Version history':'历史版本';
 const options=versions.map(v=>'<option value="'+esc(v)+'">v'+esc(v)+'</option>').join('');
 A.modal('更新公告','<article id="release-notice" translate="no"></article>',
  '<label class="release-picker" translate="no">'+name+'<select id="notice-version" aria-label="'+name+'">'+options+'</select></label>'+
  '<span class="fill"></span>'+btn('close','知道了','check','','primary'),556);
 const select=$('notice-version'),body=$('release-notice');
 function display(){
  const v=select.value,entry=catalog[v];
  if(!entry)return;
  const meta=entry.date||(en?'Included in v':'合入 v')+entry.included;
  const list=entry.items.map(([zh,us,art,cnTitle,enTitle])=>{
   const label=en?enTitle:cnTitle;
   return '<li>'+icon(badge[art]||'info')+'<div>'+(label?'<strong>'+esc(label)+'</strong>':'')+
    '<p>'+esc(en?us:zh)+'</p></div></li>';
  }).join('');
  const details=entry.details?.length?'<details><summary>'+(en?'View details':'查看详细更新')+'</summary><ul>'+
   entry.details.map(row=>'<li>'+esc(row[idx])+'</li>').join('')+'</ul></details>':'';
  body.innerHTML='<header><div><div class="release-meta"><b>v'+esc(v)+'</b><span>'+esc(meta)+'</span></div>'+
   '<h2>'+esc(entry.title[idx])+'</h2></div><img src="'+A.appIcon.path()+'" alt=""></header>'+
   '<ul class="release-points">'+list+'</ul>'+details;
  const more=body.querySelector('details');
  if(more)more.ontoggle=()=>{if(more.open&&more.isConnected)more.scrollIntoView({block:'nearest'})};
  $('modal-body').scrollTop=0;
 }
 select.value=C.version;select.onchange=display;display();
 $('modal-actions').querySelector('[data-action=close]').focus({preventScroll:true});
}
A.updateActions['whats-new']=show;
A.showNewRelease=async()=>{
 if(!A.desktop||!catalog[C.version]||document.querySelector('dialog[open]'))return;
 const build=C.version+'.'+C.windowsRevision;
 let seen=[];
 try{
  const data=JSON.parse(localStorage.getItem(key)||'[]');
  if(Array.isArray(data))seen=data.filter(v=>typeof v==='string'&&/^\d+\.\d+\.\d+\.\d+$/.test(v));
 }catch{/* A missing or damaged preference must not stop project loading. */}
 if(seen.includes(build))return;
 A.busy('');
 show();
 try{localStorage.setItem(key,JSON.stringify([...seen,build]))}catch{/* Storage can be disabled. */}
 // Let the next startup dialog take the same slot on all dismissal paths.
 await new Promise(done=>$('modal').addEventListener('close',done,{once:true}));
};
})();
