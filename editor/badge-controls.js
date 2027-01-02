/* Quick access from the element shelf. Every mark remains a normal, editable layer. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{esc,btn}=A;
A.badgeTabs=()=>'<div class="story-tabs">'+C.badgeCanvas.group.map((v,i)=>{
 const on=A.elementMode==='2d'&&A.category===v;
 return '<button type="button" data-action="badge-category" data-val="'+v+'" aria-pressed="'+on+'">'+
  (i===2?A.icon('users'):'<canvas data-preview="label" data-key="'+['yt-vs-pixel','hardcore'][i]+'" width="62" height="48"></canvas>')+v+'</button>';
}).join('')+'</div>';
A.studyLinks=(...keys)=>{
 const refs=keys.map(k=>{
  const v=C.elementVideo?.(k),credit=C.duelCredits[k];
  return v&&credit?[v.author,credit[1],v.title]:credit;
 }).filter(Boolean);
 return refs.length?'<div class="study-samples"><span>参考封面</span>'+refs.map(([name,id,title])=>
  '<a href="https://www.youtube.com/watch?v='+id+'" rel="noopener noreferrer" target="_blank" title="'+esc(title||name)+' · YouTube">'+esc(name)+' ↗</a>').join('')+'</div>':'';
};
A.badgeControls=(d,{textField,select,color,slide,toggle})=>{
 const k=d.id.slice(3),out=[],has=(...styles)=>styles.includes(k);
 if(d.subtitle!=null)out.push(textField(({wanted:'悬赏金额',ban:'封禁提示',pact:'挑战模式',rules:'规则内容'})[k]||'副标题','o.subtitle',48));
 if(k==='wanted'){
  const skins=Object.fromEntries(C.skinStyles.map(s=>[s.id,s.name]));
  for(const a of A.s.actors)if(a.skin)skins[a.skin]='场内 · '+a.name;
  if(!skins[d.posterSkin])skins[d.posterSkin]='已导入的皮肤';
  out.push(select('通缉对象','o.posterSkin',skins));
 }
 if(!has('stash')||d.shine)out.push(color(k==='stash'?'光晕颜色':k==='wanted'?'赏金颜色':'主色','o.color'));
 if(has('vs-gold','vs-stroke','vs-rank','vs-red','vs-neon','level','tier','streak','day','days','rules','pact','ban','crown'))
  out.push(color(({streak:'眼睛颜色',ban:'封禁文字',rules:'规则文字'})[k]||'渐变底色','o.bottom'));
 if(!has('heart-day','follow','stash','crown'))
  out.push(color(({wanted:'油墨颜色',leave:'底色',ban:'按钮底色','vs-neon':'蓝光颜色'})[k]||'描边颜色','o.edge'));
 if(!has('vs-neon','heart-day','follow','stash','ban','leave','crown','wanted'))out.push(slide('描边宽度','o.border',0,16));
 if(has('vs-gold','vs-stroke','vs-red','vs-rank','vs-neon','vs-white','vs-rim','stash','ban'))out.push(toggle('发光','o.shine'));
 if(k.startsWith('vs-')&&A.s.duel?.enabled)out.push(btn('badge-center','对齐分隔线中心','focus','','wide'));
 out.push(A.studyLinks(C.byLabel[d.id].ref));
 return out.join('');
};
Object.assign(A.duelActions,{
 'badge-category':v=>{
  if(!C.badgeCanvas.group.includes(v))return;
  A.category=A.elementMode==='2d'&&A.category===v?'':v;A.elementMode='2d';A.query='';A.page=48;
  A.library();
 },
 'badge-center':()=>{
  const d=A.selected().obj;
  if(!A.s.duel?.enabled||!d?.id?.startsWith('yt-vs-')||A.locked(A.selection))return;
  A.change(()=>{d.y=360;d.x=C.seamX(C.splitLines(A.s.duel)[A.splitIndex()],d.y);d.bind='';delete d.lane});
 }
});
})();
