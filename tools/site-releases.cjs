'use strict';
// Render only the current release. The editor and GitHub keep the full changelog.
const versions=require('../site/releases.cjs');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const bilingual=([zh,en],tag='span')=>{
 if(!zh||!en)throw Error('Missing translation in release notes');
 return `<${tag} data-en="${escape(en)}">${escape(zh)}</${tag}>`;
};
function compare(a,b){
 const right=b.split('.').map(Number);
 for(const [i,part] of a.split('.').entries())if(+part!==right[i])return +part-right[i];
 return 0;
}
module.exports=function renderRelease(version,records=versions){
 for(const key of Object.keys(records)){
  const {date,included,title,items}=records[key];
  if(!/^\d+\.\d+\.\d+$/.test(key)||!title?.length||!items?.length)throw Error('Invalid release '+key);
  if(date?included||!/^\d{4}-\d{2}-\d{2}$/.test(date):!records[included]?.date||compare(included,key)<=0)
   throw Error('Expected a public date or a later release containing '+key);
 }
 const latest=records[version];
 if(!latest?.date)throw Error('Missing public announcement for v'+version);
 const notes=latest.items.map(([zh,en,icon,labelZh,labelEn])=>{
  if(!/^[a-z][a-z-]*$/.test(icon||''))throw Error('Missing icon for v'+version);
  return `<li><svg class="px" aria-hidden="true"><use href="#p-${icon}"/></svg><div>${bilingual([labelZh,labelEn],'b')}${bilingual([zh,en],'p')}</div></li>`;
 }).join('\n     ');
 const changes=(latest.details||[]).map(item=>'<li>'+bilingual(item)+'</li>').join('\n      ');
 const details=changes?`<details id="update-details">
     <summary>${bilingual(['查看详细更新','View detailed updates'])}${bilingual(['收起详细更新','Hide detailed updates'])}</summary>
     <ul>
      ${changes}
     </ul>
    </details>`:'';
 return {RELEASE_DATE:latest.date,HEADLINE:bilingual(latest.title),NOTES:notes,DETAILS:details};
};
