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
 const featured=['F056','F001','W034','T024','J007','W025','P001','T046'];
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
 let en=false,filter='all',expanded=false,current=0,results=order,favorites=false;
 const tr=(zh,eng)=>en?eng:zh;
 const title=t=>tr(t.name,t.en);
 const tag=(name,text)=>{const el=document.createElement(name);if(text!=null)el.textContent=text;return el};
 const glyph=id=>{
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
  svg.setAttribute('aria-hidden','true');use.setAttribute('href','#i-'+id);svg.append(use);return svg;
 };
 const storage='athumbnail.site.favorites',liked=new Set();
 try{for(const id of JSON.parse(localStorage.getItem(storage)||'[]'))if(lookup.has(id))liked.add(id)}catch{}
 const demos=new Set(window.athScenes.map(s=>s.id));
 const simplify=s=>s.toLowerCase().replace(/[\s._-]/g,'');
 function favoriteState(btn,item){
  const enabled=liked.has(item.id);
  btn.setAttribute('aria-pressed',String(enabled));
  const hint=enabled?tr('取消收藏','Remove from saved'):tr('收藏到此浏览器','Save in this browser');
  btn.title=hint;btn.setAttribute('aria-label',hint+' · '+title(item));
 }
 function gallery(){
  const query=simplify($('query').value);
  results=order.filter(item=>{
   if(filter!=='all'&&String(item.category)!==filter||favorites&&!liked.has(item.id))return false;
   const extra=['T046','T085','T094'].includes(item.id)?'Hoplite':'';
   return !query||[item.name,item.en,item.id,item.creator,item.title,extra].some(key=>simplify(key).includes(query));
  });
  const compact=filter==='all'&&!query&&!favorites;
  const showing=compact&&!expanded?results.slice(0,8):results;
  const fragment=document.createDocumentFragment();
  for(const [index,item] of showing.entries()){
   const shell=tag('article'),card=tag('button'),frame=tag('span'),image=tag('img'),row=tag('span'),star=tag('button');
   image.src='gallery/'+item.id+'.webp';image.width=640;image.height=360;
   image.loading='lazy';image.alt='';
   frame.className='thumb';frame.append(image);
   const zoom=tag('span');zoom.className='zoom-tile';zoom.append(glyph('full'));frame.append(zoom);
   row.className='card-row';row.append(tag('strong',title(item)),tag('span',item.creator));
   const num=tag('span',item.id);num.className='ref mono';row.append(num);
   card.type='button';card.className='tile';card.dataset.id=item.id;
   card.setAttribute('aria-haspopup','dialog');
   card.append(frame,row);
   star.type='button';star.className='star';star.dataset.save=item.id;star.append(glyph('fav'));
   favoriteState(star,item);
   shell.append(card,star);fragment.append(shell);
  }
  $('gallery').replaceChildren(fragment);
  $('more').hidden=!compact;
  $('more').querySelector('span').textContent=expanded?tr('收起模板','Show fewer'):tr('展开全部 50 套','Show all 50 templates');
  $('more').setAttribute('aria-expanded',String(expanded));
  $('more').setAttribute('aria-controls','gallery');
  $('favorites').setAttribute('aria-pressed',String(favorites));
  $('favorites').title=tr('只看在此浏览器收藏的模板','Show templates saved in this browser');
  $('query').placeholder=$('query').getAttribute('aria-label');
  $('noResults').hidden=results.length!==0;
  $('noMatches').textContent=favorites&&!liked.size?tr('点封面右上角的星标，把喜欢的模板存到此浏览器。','Star a thumbnail to save it in this browser.'):tr('没找到匹配的模板，试试作者名或编号。','No matches. Try a creator name or template ID.');
  $('matchInfo').hidden=(!favorites&&!query)||!results.length;
  $('matchInfo').textContent=tr('找到 '+results.length+' 套模板',results.length+' matching template'+(results.length===1?'':'s'));
  for(const b of all('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
 }
 function preview(index){
  current=(index+results.length)%results.length;
  const item=results[current];
  $('preview-title').textContent=title(item);
  $('example').src='gallery/'+item.id+'.webp';$('example').alt=title(item);
  $('source').textContent=item.creator+'  /  '+item.id+'  ·  '+(current+1)+' / '+results.length;
  $('detail').textContent=en?item.title:item.reason;
  $('video').href=item.url;
  $('tryIt').hidden=!demos.has(item.id);
  $('showChanges').hidden=!canCompare||!comparisons.some(c=>c[0]===item.id);
  $('preview').scrollTop=0;
  if(!$('preview').open)$('preview').showModal();
 }
 function language(enable){
  en=enable;document.documentElement.lang=en?'en':'zh-CN';
  document.title=tr('AThumbNail · Minecraft 视频封面制作工具','AThumbNail · Minecraft thumbnail editor');
  for(const change of translations)change(en);
  $('lang').querySelector('span').textContent=tr('EN','中文');
  $('lang').setAttribute('aria-label',tr('Switch to English','切换到中文'));
  $('copy-status').textContent='';$('layerStatus').textContent='';
  gallery();
  document.dispatchEvent(new Event('ath-language'));
 }
 $('lang').addEventListener('click',()=>{
  language(!en);
  try{localStorage.setItem(key,document.documentElement.lang)}catch{}
 });
 let saved;try{saved=localStorage.getItem(key)}catch{}
 language(saved==='en');
 // Opening a shared release fragment should reveal the correct version.
 // Keep the current download link outside this archive.
 const archive=$('history');
 function showArchive(hash){
  const entry=document.getElementById(hash.slice(1));
  if(!entry||!(entry===archive||entry.matches('#history details')))return;
  archive.open=true;
  if(entry!==archive)entry.open=true;
  return entry;
 }
 for(const a of all('a[href="#history"]'))a.addEventListener('click',()=>{archive.open=true});
 const reveal=()=>showArchive(location.hash)?.scrollIntoView({block:'start'});
 window.addEventListener('hashchange',reveal);reveal();
 window.athSite={titleFor:id=>title(lookup.get(id)),tr,glyph};
 $('query').addEventListener('input',()=>{expanded=false;gallery()});
 $('favorites').addEventListener('click',()=>{favorites=!favorites;expanded=false;gallery()});
 $('clear').addEventListener('click',()=>{favorites=false;filter='all';expanded=false;$('query').value='';gallery();$('query').focus()});
 $('tryIt').addEventListener('click',()=>{
  const id=results[current].id;
  $('preview').close();
  document.dispatchEvent(new CustomEvent('ath-try',{detail:id}));
 });
 // Standalone concept sketch. The native slider also works with a
 // keyboard, and its value and the draggable waypoint share one state.
 const way=$('route-svg'),bend=$('bend'),trace=$('march-trace');
 const units=Array.from({length:12},()=>{
  const sprite=document.createElementNS('http://www.w3.org/2000/svg','use');
  sprite.setAttribute('href','#map-unit');
  $('marchers').append(sprite);
  return sprite;
 });
 function reshape(){
  const value=bend.valueAsNumber,y=79-value*.51,cy=y*2-79;
  $('turn-handle').setAttribute('transform','translate(180 '+y+')');
  trace.setAttribute('d','M28 108 Q180 '+cy+' 332 50');
  const arc=trace.getTotalLength();
  units.forEach((person,i)=>{
   // Leave the midpoint clear for the control handle.
   const t=i<6?(i+1)*.435/6:1-(12-i)*.435/6;
   const p=trace.getPointAtLength(t*arc);
   person.setAttribute('transform','translate('+Math.round(p.x)+' '+Math.round(p.y)+')');
  });
  $('bend-value').value=value+'%';
 }
 bend.addEventListener('input',reshape);reshape();
 function dragWaypoint(e){
  if(!way.hasPointerCapture(e.pointerId))return;
  const t=way.getScreenCTM();if(!t)return;
  const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(t.inverse());
  bend.value=(79-point.y)/.51;reshape();
 }
 way.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  way.setPointerCapture(e.pointerId);dragWaypoint(e);
 });
 way.addEventListener('pointermove',dragWaypoint);
 way.addEventListener('pointerup',dragWaypoint);
 way.addEventListener('dblclick',()=>{bend.value=bend.defaultValue;reshape()});
 const menu=open=>{
  $('links').classList.toggle('open',open);
  $('menu').setAttribute('aria-expanded',String(open));
  $('menu').querySelector('use').setAttribute('href',open?'#i-close':'#i-menu');
 };
 $('menu').addEventListener('click',()=>menu(!$('links').classList.contains('open')));
 document.addEventListener('click',e=>{
  if($('links').classList.contains('open')&&!e.target.closest('#menu'))menu(false);
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('links').classList.contains('open')){menu(false);$('menu').focus();return}
  if(e.key==='/'&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&!e.target.matches('input,textarea')&&!document.querySelector('dialog[open],.theatre')){
   e.preventDefault();$('query').focus({preventScroll:true});$('templates').scrollIntoView({block:'start'});
  }
 });
 const night=$('stars');
 for(let n=1;n<=32;n++){
  const s=tag('i');
  s.style.cssText='left:'+(n*53.1%100)+'%;top:'+(n*17.13%92)+'%;animation-delay:-'+(n*1.57%7)+'s;animation-duration:'+(3+n%5)+'s';
  night.append(s);
 }
 const sky=document.querySelector('.cover');
 const motion=matchMedia('(prefers-reduced-motion: no-preference) and (hover:hover)');
 let pending=0;
 function light(x,y){
  if(pending)cancelAnimationFrame(pending);
  pending=requestAnimationFrame(()=>{
   sky.style.setProperty('--px',x+'px');sky.style.setProperty('--py',y+'px');pending=0;
  });
 }
 sky.addEventListener('pointermove',e=>{
  if(!motion.matches||e.buttons)return;
  const r=sky.getBoundingClientRect();
  light(((e.clientX-r.x)/r.width-.5)*22,((e.clientY-r.y)/r.height-.5)*15);
 });
 sky.addEventListener('pointerleave',()=>light(0,0));
 for(const el of all('[data-filter]'))el.addEventListener('click',()=>{
  filter=el.dataset.filter;expanded=false;gallery();
 });
 $('more').addEventListener('click',()=>{
  expanded=!expanded;gallery();
  if(!expanded)$('templates').scrollIntoView({block:'start'});
 });
 $('gallery').addEventListener('click',event=>{
  const star=event.target.closest('[data-save]');
  if(star){
   const id=star.dataset.save;
   if(liked.has(id))liked.delete(id);else liked.add(id);
   try{localStorage.setItem(storage,JSON.stringify([...liked]))}catch{}
   if(favorites){gallery();$('favorites').focus({preventScroll:true})}
   else favoriteState(star,lookup.get(id));
   return;
  }
  const id=event.target.closest('[data-id]')?.dataset.id;
  if(id)preview(results.findIndex(t=>t.id===id));
 });
 $('prev').onclick=()=>preview(current-1);$('next').onclick=()=>preview(current+1);
 $('preview').addEventListener('keydown',ev=>{
  if(['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();preview(current+(ev.key==='ArrowRight'?1:-1))}
 });
 const guides={
  editor:['在底部选图层，角色和人群可以分开调整。','Select layers to edit characters and crowds independently.'],
  scene:['左键放角色，右键转镜头。在「天空」切换方块云与体积云。','Click to place a character. Right-drag to turn the camera. Choose blocky or volumetric clouds in Sky.'],
  crowd:['在地面拖出两支队伍，点「让两队互相面向」。换机位时队员依旧看向对手。','Draw two formations, then make the teams face each other. They stay focused on their opponents as you move the camera.'],
  pose:['拖动彩色旋转环摆姿势，按 G 可以自由移动肢体。','Drag the rotation rings to pose. Press G to move a limb freely.'],
  mob:['选中生物按 P，转动关节调整姿势。打开左右联动，两侧可以一起调。','Select a mob and press P to pose it. Link the two sides to adjust matching joints together.'],
  vault:['输入一段文字，就能一起预览 24 种像素字样式。','Type once to compare 24 pixel text styles.']
 };
 const guideButtons=all('.shot-tabs button'),frame=$('zoom').querySelector('img');
 let guide='editor';
 function showGuide(key){
  if(!Object.hasOwn(guides,key))return;
  const src=key==='editor'?'editor.png':'guide/'+key+'.png';
  if(guide!==key)frame.src=src;
  const active=guideButtons.find(b=>b.dataset.shot===key);
  for(const b of guideButtons)b.setAttribute('aria-pressed',String(b===active));
  frame.alt='AThumbNail · '+active.textContent;
  $('guideHint').textContent=tr(...guides[key]);
  guide=key;
 }
 document.querySelector('.shot-tabs').hidden=false;
 for(const b of guideButtons){
  b.onclick=()=>showGuide(b.dataset.shot);
  b.onkeydown=e=>{
   if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
   e.preventDefault();
   const pos=guideButtons.indexOf(b)+(e.key==='ArrowLeft'?-1:1);
   const node=guideButtons[(pos+guideButtons.length)%guideButtons.length];
   node.focus();node.click();
  };
 }
 showGuide(guide);
 document.addEventListener('ath-language',()=>showGuide(guide));
 $('zoom').onclick=()=>{
  const target=$('full').querySelector('img');
  target.src=frame.src;target.alt=frame.alt;
  $('full').showModal();
 };
 // Links still open the full images if a browser has no native dialog.
 const posters=all('.recap-strip a'),reader=$('reader'),sheet=$('sheet');
 let pageIndex=0,swipe;
 function readPoster(index){
  pageIndex=(index+posters.length)%posters.length;
  const link=posters[pageIndex],img=link.querySelector('img');
  $('pageIndex').textContent=String(pageIndex+1).padStart(2,'0')+' / '+String(posters.length).padStart(2,'0');
  $('pageTitle').textContent=link.textContent;
  $('englishCaption').textContent=en?img.alt:'';
  $('sheetOpen').href=$('sheetSave').href=link.href;
  $('sheetSave').download='AThumbNail-'+link.getAttribute('href').split('/').pop();
  $('sheetError').hidden=true;
  sheet.alt=img.alt;
  sheet.src=link.href;
  sheet.hidden=false;
  if(!reader.open)reader.showModal();
 }
 sheet.onerror=()=>{sheet.hidden=true;$('sheetError').hidden=false};
 if(typeof reader.showModal==='function')posters.forEach((link,index)=>{
  link.addEventListener('click',e=>{
   if(e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
   e.preventDefault();
   readPoster(index);
  });
 });
 $('readerPrev').onclick=()=>readPoster(pageIndex-1);
 $('readerNext').onclick=()=>readPoster(pageIndex+1);
 reader.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();
  readPoster(pageIndex+(e.key==='ArrowLeft'?-1:1));
 });
 const stage=$('sheetStage');
 stage.addEventListener('touchstart',e=>{
  swipe=e.touches.length===1&&!(window.visualViewport?.scale>1.01)?e.touches[0]:null;
 },{passive:true});
 stage.addEventListener('touchcancel',()=>{swipe=null});
 stage.addEventListener('touchend',e=>{
  const start=swipe;
  swipe=null;
  if(!start||e.touches.length||!e.changedTouches.length)return;
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
  if(Math.abs(dx)>43&&Math.abs(dx)>Math.abs(dy)*1.5)readPoster(pageIndex+(dx<0?1:-1));
 },{passive:true});
 // Both sides are editable-template renders. No YouTube artwork is requested.
 const comparisons=[
  ['F056','FlameFrags 的剑尖越过白线。ClownPierce 的盾面向前倾，和手臂分开。','FlameFrags crosses the white divider. ClownPierce’s shield tilts forward, clear of the arm.'],
  ['SH006','顺着剑光看中线。两侧的亮部收窄，双手和披风更清楚。','The glow follows the diagonal. Narrower highlights leave the hands and capes visible.'],
  ['SH030','看左侧的盾和右侧的斧头。闪电移到后景，减少对脸部的遮挡。','Check the shield on the left and the axe on the right. Lightning now sits behind the faces.'],
  ['T016','两人向前迈步。披风跟着姿势展开，右侧的 Swight 手持双斧。','Both players step forward with their capes trailing. Swight carries an axe in each hand.'],
  ['P001','两侧角色在上方交锋，后面的两支队伍沿道路向中间冲。','The close-up meets above two formations charging toward the center of the road.'],
  ['T005','看白衣角色伸向画面左侧的手臂。近景放大，身后角色露出盾面。','Follow the white sleeve to the left. The foreground reaches out and the shield stays in view.'],
  ['T028','跟着抬起的腿看向腾空角色。两人的步幅和金苹果的朝向都重新调整过。','Look at the leading leg in midair. Both strides and the angle of the golden apple have changed.'],
  ['T034','水晶悬在黑曜石上方。右侧人物腾空，影子留在草地上。','The crystal hangs above the obsidian. The jumping player’s shadow stays on the grass.'],
  ['T031','同一个俯视角度，两人背对镜头。看手臂宽度和脚下擂台的透视。','Both players face away from the high camera. Check their sleeves and footing on the platform.'],
  ['MP011','留意两支长矛交叉的地方。青色矛尖在前，紫色矛尖在后。','At the crossing point, the cyan tip now overlaps the purple one.'],
  ['DO005','参考库里的红蓝对决。右侧换成冰川背景，两边都为名牌留出空间。','An extra study from References. Ice fills the right side and the nameplates have room on both sides.','红蓝换边','Fire and Ice'],
  ['DO017','参考库里的冷焰与水晶。左侧换成红色殿堂，右侧水晶退到人物后方。','An extra study from References. A red hall frames the left, with crystals behind the player on the right.','冷焰与水晶','Cold Fire and Crystals']
 ];
 const duel=$('duelReader'),split=$('duelRange'),stageBox=$('duelStage'),release=duel.querySelector('[data-cut="0"]').textContent;
 let duelIndex=0,duelRequest=0;
 const canCompare=typeof duel.showModal==='function';
 function splitAt(value){
  split.value=value;
  stageBox.toggleAttribute('data-full',value===0||value===100);
  stageBox.style.setProperty('--split',value+'%');
  split.setAttribute('aria-valuetext','0.6.3 · '+value+'%, '+release+' · '+(100-value)+'%');
  for(const b of all('[data-cut]'))b.setAttribute('aria-pressed',String(+b.dataset.cut===(value===0||value===100?value:50)));
 }
 function openComparison(pos){
  const total=comparisons.length;
  duelIndex=(pos+total)%total;
  const [id,zh,eng,name,enName]=comparisons[duelIndex],main=lookup.get(id);
  const label=main?title(main):tr(name,enName);
  $('duelCounter').textContent=String(duelIndex+1).padStart(2,'0')+' / '+total;
  $('duelTitle').textContent=id+' · '+label;
  $('duelNote').textContent=tr(zh,eng);
  $('duelError').hidden=true;
  const turn=++duelRequest;
  stageBox.setAttribute('aria-busy','true');
  splitAt(50);
  const old=$('duelBefore'),next=$('duelAfter');
  old.alt='0.6.3 · '+label;next.alt=release+' · '+label;
  old.src='duels/'+id+'.webp';
  next.src=main?'gallery/'+id+'.webp':'duels/'+id+'-new.webp';
  Promise.all([old.decode(),next.decode()]).catch(()=>{
   if(turn===duelRequest)$('duelError').hidden=false;
  }).finally(()=>{
   if(turn===duelRequest)stageBox.setAttribute('aria-busy','false');
  });
  if(!duel.open)duel.showModal();
  duel.scrollTop=0;
 }
 split.oninput=()=>splitAt(Number(split.value));
 for(const b of all('[data-cut]'))b.onclick=()=>splitAt(+b.dataset.cut);
 $('duelPrev').onclick=()=>openComparison(duelIndex-1);
 $('duelNext').onclick=()=>openComparison(duelIndex+1);
 $('duelRetry').onclick=()=>openComparison(duelIndex);
 duel.addEventListener('keydown',e=>{
  if(e.target===split||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();openComparison(duelIndex+(e.key==='ArrowLeft'?-1:1));
  }
 });
 $('showChanges').onclick=()=>openComparison(comparisons.findIndex(c=>c[0]===results[current].id));
 if(canCompare){
  const link=$('pvp');
  link.hidden=false;
  link.onclick=e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();openComparison(0);
  };
  const revealDuels=()=>{
   if(location.hash==='#pvp'&&!duel.open){
    link.scrollIntoView({block:'center'});link.focus({preventScroll:true});openComparison(0);
   }
  };
  window.addEventListener('hashchange',revealDuels);
  revealDuels();
 }
 // Load only a requested still. Discard late decodes after rapid switches,
 // keeping the last good frame visible when the connection is slow.
 const realms=$('realmReader'),realmLink=$('dimensions');
 if(typeof realms.showModal==='function'){
  const places=all('[data-location]'),skies=all('[data-realm]');
  let place=places[0],sky=skies[2],request=0;
  const choose=async()=>{
   const frame=$('realmFrame'),spinner=$('realmLoading'),error=$('realmError');
   const pass=++request,scene=place.dataset.location,realm=sky.dataset.realm;
   for(const b of [...places,...skies])b.setAttribute('aria-pressed',String(b===sky||b===place));
   frame.setAttribute('aria-busy','true');error.hidden=true;
   const timer=setTimeout(()=>{if(request===pass)spinner.hidden=false},180);
   const next=new Image(1280,720);
   next.src='realms/'+scene+'-'+realm+'.webp';
   try {
    await next.decode();
    if(pass!==request)return;
    next.alt=place.lastElementChild.textContent+' · '+sky.lastElementChild.textContent;
    next.id='realmShot';$('realmShot').replaceWith(next);
    const text={
     overworld:tr('方块云下，远景隐入淡蓝色的雾气。','Notice the block clouds and the cool haze in the distance.'),
     nether:tr('日月与云隐去，暖色的地形渐入红雾。','No sun, moon or clouds. The foreground is warmer and the far side fades into red mist.'),
     end:tr('云层隐去，紫色天光勾出角色的轮廓。','The End sky replaces the clouds. Violet light falls on the characters and creatures.')
    };
    $('realmNote').textContent=text[realm];
   }catch{
    if(pass===request)error.hidden=false;
   }finally{
    clearTimeout(timer);
    if(pass===request){spinner.hidden=true;frame.setAttribute('aria-busy','false')}
   }
  };
  for(const b of places)b.onclick=()=>{place=b;choose()};
  for(const b of skies)b.onclick=()=>{sky=b;choose()};
  $('realmRetry').onclick=choose;
  const openWorld=()=>{
   if(!realms.open)realms.showModal();
   realms.scrollTop=0;choose();
  };
  realmLink.hidden=false;
  realmLink.onclick=e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();openWorld();
  };
  const reveal=()=>{
   if(location.hash!=='#dimensions'||realms.open)return;
   realmLink.scrollIntoView({block:'center'});realmLink.focus({preventScroll:true});openWorld();
  };
  window.addEventListener('hashchange',reveal);reveal();
 }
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
