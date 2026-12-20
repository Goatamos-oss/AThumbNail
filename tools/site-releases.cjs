'use strict';
// Render the edition on the site at package time. The full archive, version
// and download links remain accessible without client-side rendering.
const versions=require('../site/releases.cjs');
const base='https://github.com/Goatamos-oss/AThumbNail';
const linkIcon='<svg aria-hidden="true"><use href="#i-external"/></svg>';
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
 const keys=Object.keys(records).sort((a,b)=>compare(b,a));
 for(const key of keys){
  const {date,included,title,items}=records[key];
  if(!/^\d+\.\d+\.\d+$/.test(key)||!title?.length||!items?.length)throw Error('Invalid release '+key);
  if(date?included||!/^\d{4}-\d{2}-\d{2}$/.test(date):!records[included]?.date||compare(included,key)<=0)
   throw Error('Expected a public date or a later release containing '+key);
 }
 const latest=records[version];
 if(!latest?.date)throw Error('Missing public announcement for v'+version);
 const older=keys.filter(key=>compare(key,version)<0);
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
 const history=older.map(key=>{
  const {date,included,title,items}=records[key];
  const status=date?`<time class="mono" datetime="${date}">${date}</time>`:bilingual([`合入 v${included}`,`Included in v${included}`],'small');
  const target=date?`${base}/releases/tag/v${key}`:`${base}/blob/main/docs/releases/${key}.md`;
  const action=date?['查看原公告与下载','Release notes and downloads']:['查看版本说明','Read version notes'];
  const archived=items.map(([zh,en,,zhLabel,enLabel])=>zhLabel&&enLabel
   ?`<p>${bilingual([zhLabel,enLabel],'strong')} · ${bilingual([zh,en])}</p>`:bilingual([zh,en],'p'));
  for(const detail of records[key].details||[])archived.push(bilingual(detail,'p'));
  return `<details id="release-${key.replaceAll('.','-')}">
    <summary><b class="mono">v${key}</b>${bilingual(title)}${status}</summary>
    <div>${archived.join('\n     ')}
     <a class="news-link" href="${target}">${bilingual(action)}${linkIcon}</a>
    </div>
   </details>`;
 }).join('\n   ');
 return {RELEASE_DATE:latest.date,HEADLINE:bilingual(latest.title),NOTES:notes,DETAILS:details,HISTORY:history,PAST_COUNT:older.length};
};
