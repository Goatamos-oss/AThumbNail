(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const all=selector=>Array.from(document.querySelectorAll(selector));
 const catalogue=window.athGallery;
 const key='amos.portal.lang';
 const titles=['Flame vs Clown','Ice and Fire','Crimson vs Azure','Storm Duel','War of Worlds','Grassland Chase','Over the Void','Aerial Clash','The Final Duel','Sky Arena',
 'Inferno Fortress','Through the Cave','A Sunset Army','Three Against All','Frozen Front','On the Run','Cold War','The Underground','The Citadel','Three Defenders',
 'Sky City','Twin Peaks','Prison in Red','Temple in the Mist','Hollow Castle','The Other Palace','Diamond Pyramid','Into the Abyss','Missing Friends','Floating City',
 'At the Gate','Forest Standoff','Tidal Wave','Cherry Squad','On the Ledge','Top of the Valley','The Five Rivals','Inside the Circle','The Last Stand','First Place',
 'Twenty Hearts','Game 4 to Game 39','Two Rounds','Immortal','A Full Inventory','One Heart Left','Trident of Gold','Lucky Hearts','Full Health','Island Survival'];
 const featured=['F056','J007','W034','T024','W025','S034','F001','W028'];
 const lookup=new Map(catalogue.map((item,i)=>[item.id,{...item,en:titles[i]}]));
 const order=[...featured,...catalogue.map(x=>x.id).filter(id=>!featured.includes(id))].map(id=>lookup.get(id));
 const translations=[];
 for(const [field,attribute] of [['en','textContent'],['label','aria-label'],['alt','alt']]){
  for(const el of all('[data-'+field+']')){
   const zh=attribute==='textContent'?el.textContent:el.getAttribute(attribute);
   translations.push(en=>{
    const value=en?el.dataset[field]:zh;
    if(attribute==='textContent')el.textContent=value;else el.setAttribute(attribute,value);
   });
  }
 }
 let en=false,filter='all',expanded=false,current=0,results=order,mask=7;
 const tr=(zh,eng)=>en?eng:zh;
 const title=t=>tr(t.name,t.en);
 const tag=(name,text)=>{const el=document.createElement(name);if(text!=null)el.textContent=text;return el};
 function gallery(){
  results=filter==='all'?order:order.filter(item=>String(item.category)===filter);
  const showing=filter==='all'&&!expanded?results.slice(0,8):results;
  const fragment=document.createDocumentFragment();
  for(const [index,item] of showing.entries()){
   const card=tag('button'),frame=tag('span'),image=tag('img'),row=tag('span');
   image.src='gallery/'+item.id+'.webp';image.width=640;image.height=360;
   image.loading=index<4?'eager':'lazy';image.alt='';
   frame.className='thumb';frame.append(image);
   row.className='card-row';row.append(tag('strong',title(item)),tag('span',item.creator));
   card.type='button';card.className='tile';card.dataset.id=item.id;
   card.setAttribute('aria-haspopup','dialog');
   card.append(frame,row);fragment.append(card);
  }
  $('gallery').replaceChildren(fragment);
  $('more').hidden=filter!=='all';
  $('more').textContent=expanded?tr('收起模板','Show fewer'):tr('展开全部 50 套','Show all 50 templates');
  for(const b of all('[data-filter]'))b.setAttribute('aria-pressed',b.dataset.filter===filter);
 }
 function preview(index){
  current=(index+results.length)%results.length;
  const item=results[current];
  $('preview-title').textContent=title(item);
  $('example').src='gallery/'+item.id+'.webp';$('example').alt=title(item);
  $('source').textContent=item.creator+'  /  '+item.id+'  ·  '+(current+1)+' / '+results.length;
  $('detail').textContent=en?item.title:item.reason;
  $('video').href=item.url;
  if(!$('preview').open)$('preview').showModal();
 }
 function language(enable){
  en=enable;document.documentElement.lang=en?'en':'zh-CN';
  document.title=tr('AThumbNail · Minecraft 视频封面制作工具','AThumbNail · Minecraft thumbnail editor');
  for(const change of translations)change(en);
  $('lang').textContent=tr('EN','中文');
  $('lang').setAttribute('aria-label',tr('Switch to English','切换到中文'));
  $('copy-status').textContent='';$('layerStatus').textContent='';
  gallery();
 }
 $('lang').addEventListener('click',()=>{
  language(!en);
  try{localStorage.setItem(key,document.documentElement.lang)}catch{}
 });
 let saved;try{saved=localStorage.getItem(key)}catch{}
 language(saved==='en');
 const layers=all('[data-mask]');
 function applyLayer(next){
  mask=next;
  for(const btn of layers){
   const on=!!(mask & +btn.dataset.mask);
   btn.setAttribute('aria-pressed',String(on));
   btn.querySelector('use').setAttribute('href',on?'#i-view':'#i-hide');
  }
 }
 let version=0;
 for(const button of layers)button.addEventListener('click',async()=>{
  const job=++version;
  applyLayer(mask ^ +button.dataset.mask);
  const img=new Image();img.src='layers/'+mask+'.webp';
  $('layerStatus').textContent='';$('scene').setAttribute('aria-busy','true');
  try{
   await img.decode();if(job!==version)return;
   $('scene').src=img.src;
   $('scene').dataset.mask=mask;
  }catch{
   if(job!==version)return;
   applyLayer(Number($('scene').dataset.mask||7));
   $('layerStatus').textContent=tr('未能加载，请重试。','Could not load this preview. Try again.');
  }finally{if(job===version)$('scene').removeAttribute('aria-busy')}
 });
 for(const el of all('[data-filter]'))el.addEventListener('click',()=>{
  filter=el.dataset.filter;expanded=false;gallery();
 });
 $('more').addEventListener('click',()=>{
  expanded=!expanded;gallery();
  if(!expanded)$('templates').scrollIntoView({block:'start'});
 });
 $('gallery').addEventListener('click',event=>{
  const id=event.target.closest('[data-id]')?.dataset.id;
  if(id)preview(results.findIndex(t=>t.id===id));
 });
 $('prev').onclick=()=>preview(current-1);$('next').onclick=()=>preview(current+1);
 $('preview').addEventListener('keydown',ev=>{
  if(['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();preview(current+(ev.key==='ArrowRight'?1:-1))}
 });
 $('zoom').onclick=()=>$('full').showModal();
 for(const dialog of all('dialog')){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
 }
 $('copy').onclick=async()=>{
  const code=$('digest'),status=$('copy-status');
  try{await navigator.clipboard.writeText(code.textContent);status.textContent=tr('已复制','Copied')}
  catch{
   const range=document.createRange(),sel=getSelection();range.selectNodeContents(code);
   sel.removeAllRanges();sel.addRange(range);status.textContent=tr('已选中校验值，请手动复制','Selected. Copy manually.');
  }
 };
})();
