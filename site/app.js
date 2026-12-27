(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const all=selector=>Array.from(document.querySelectorAll(selector));
 const catalogue=window.athGallery;
 $('library-title').querySelector('small').textContent=String(catalogue.length);
 const key='athumbnail.site.language';
 const titles=['Flame vs Clown','Snow Rider','Ice and Fire','Crimson vs Azure','Storm Duel','War of Worlds','Grassland Chase','Over the Void','Aerial Clash','The Final Duel','Sky Arena',
 'Inferno Fortress','Through the Cave','A Sunset Army','Three Against All','Frozen Front','On the Run','Cold War','The Underground','The Citadel','Three Defenders',
 'Sky City','Twin Peaks','Prison in Red','Temple in the Mist','Hollow Castle','The Other Palace','Diamond Pyramid','Into the Abyss','Missing Friends','Floating City',
 'At the Gate','Forest Standoff','Tidal Wave','Cherry Squad','On the Ledge','Top of the Valley','The Five Rivals','Inside the Circle','The Last Stand','First Place',
 'Twenty Hearts','Game 4 to Game 39','Two Rounds','Immortal','A Full Inventory','One Heart Left','Trident of Gold','Lucky Hearts','Full Health','Island Survival'];
 const featured=['F056','CS001','F001','W034','T024','J007','P001','T046'];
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
   const extra=item.id==='CS001'?'雪地骑战 骑马 战马 重锤 风雪 horse mace snow':(['T046','T085','T094'].includes(item.id)?'Hoplite':'');
   return !query||[item.name,item.en,item.id,item.creator,item.title,extra].some(key=>simplify(key).includes(query));
  });
  const compact=filter==='all'&&!query&&!favorites;
  const showing=compact&&!expanded?results.slice(0,8):results;
  const fragment=document.createDocumentFragment();
  for(const [index,item] of showing.entries()){
   const shell=tag('article'),card=tag('button'),frame=tag('span'),image=tag('img'),row=tag('span'),star=tag('button');
   image.src=item.preview||'gallery/'+item.id+'.webp';image.width=640;image.height=360;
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
  $('more').querySelector('span').textContent=expanded?tr('收起模板','Show fewer'):tr('展开全部 '+catalogue.length+' 套','Show all '+catalogue.length+' templates');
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
  $('example').src=item.preview||'gallery/'+item.id+'.webp';$('example').alt=title(item);
  $('source').textContent=item.creator+'  /  '+item.id+'  ·  '+(current+1)+' / '+results.length;
  $('detail').textContent=en?item.title:item.reason;
  $('video').href=item.url;
  $('editTemplate').href='editor/#'+item.id;
  $('tryIt').hidden=!demos.has(item.id);
  $('showChanges').hidden=!canCompare||!comparisons.some(c=>c[0]===item.id);
  $('preview').scrollTop=0;
  if(!$('preview').open)$('preview').showModal();
 }
 function language(enable){
  en=enable;document.documentElement.lang=en?'en':'zh-CN';
  document.title=tr('AThumbNail · Minecraft 封面编辑器','AThumbNail · Minecraft thumbnail editor');
  for(const change of translations)change(en);
  $('lang').querySelector('span').textContent=tr('EN','中文');
  $('lang').setAttribute('aria-label',tr('Switch to English','切换到中文'));
  $('copy-status').textContent='';$('layerStatus').textContent='';
  gallery();
  document.dispatchEvent(new Event('ath-language'));
 }
 const picker=$('site-language'),remember=$('remember-site-language');
 let saved,preferred;
 try{saved=localStorage.getItem(key);preferred=localStorage.getItem('amos.portal.lang')}catch{}
 const valid=value=>value==='en'||value==='zh-CN';
 const fallback=valid(preferred)?preferred:(navigator.language?.toLowerCase().startsWith('zh')?'zh-CN':'en');
 const arrival=document.documentElement.dataset.portalLanguage;
 language((valid(arrival)?arrival:valid(saved)?saved:fallback)==='en');
 function chooseLanguage(next){
  language(next==='en');
  try{
   if(remember.checked)localStorage.setItem(key,next);
   else localStorage.removeItem(key);
  }catch{}
  if(picker.open)picker.close();
 }
 $('lang').addEventListener('click',()=>chooseLanguage(en?'zh-CN':'en'));
 for(const button of picker.querySelectorAll('[data-language]')){
  button.addEventListener('click',()=>chooseLanguage(button.dataset.language));
  button.autofocus=button.dataset.language===fallback;
 }
 if(!valid(saved)&&!valid(arrival)&&typeof picker.showModal==='function')picker.showModal();
 // Bookmarks from previous releases should land on the current announcement.
 function reveal(){
  if(/^#(?:history|release-\d+-\d+-\d+)$/.test(location.hash)){
   history.replaceState(history.state,'','#updates');
   $('updates').scrollIntoView({block:'start'});
  }else if(location.hash==='#update-details'){
   const entry=$('update-details');
   if(entry){entry.open=true;entry.scrollIntoView({block:'start'})}
  }
 }
 function afterLanguage(fn){
  window.addEventListener('hashchange',()=>{if(!picker.open)fn()});
  if(picker.open)picker.addEventListener('close',fn,{once:true});
  else fn();
 }
 afterLanguage(reveal);
 // The same-origin endpoint only reads the total. nginx records entry into
 // the editor and actual requests for an EXE, independent of button clicks.
 const counter=$('user-count');
 // One fixed estimate from the logs before cookies were introduced.
 // Keep the server's count and its deduplication keys independent.
 const previousUsers=Number($('user-previous').textContent);
 let loadingUsers=false,lastCount=-1;
 const usage=window.athUsage,privacy=$('count-settings'),toggle=$('count-toggle');
 for(const button of all('[data-open-privacy]')){
  button.addEventListener('click',()=>{
   toggle.checked=usage.allowed();
   toggle.disabled=usage.signal();
   $('count-signal').hidden=!toggle.disabled;
   $('count-error').hidden=true;
   privacy.showModal();
  });
 }
 $('count-form').onsubmit=e=>{
  e.preventDefault();
  if(!usage.setAllowed(toggle.checked)){$('count-error').hidden=false;return}
  privacy.close();counter.open=false;updateUsers();
 };
 async function updateUsers(){
  if(!usage.allowed()){counter.hidden=true;return}
  if(loadingUsers||document.hidden||location.protocol==='file:')return;
  loadingUsers=true;
  try{
   const res=await fetch('api/users',{cache:'no-store',credentials:'same-origin',redirect:'error'});
   if(res.status!==200)throw Error('Unavailable');
   const {users,active,minutes}=await res.json();
   if(!usage.allowed())return;
   if(!Number.isSafeInteger(users)||users<0||!Number.isSafeInteger(previousUsers+users))return;
   if(lastCount!==users){
    $('user-current').textContent=users.toLocaleString('en-US');
    $('user-total').textContent=(previousUsers+users).toLocaleString('en-US');
   }
   const fresh=Number.isSafeInteger(active)&&active>=0&&minutes===30;
   if(fresh)$('user-active').textContent=active.toLocaleString('en-US');
   $('active-meter').hidden=$('active-explain').hidden=!fresh;
   lastCount=users;counter.hidden=false;
  }catch{$('active-meter').hidden=$('active-explain').hidden=true}
  finally{loadingUsers=false}
 }
 setInterval(updateUsers,60000);
 document.addEventListener('visibilitychange',updateUsers);
 window.addEventListener('pageshow',updateUsers);
 window.addEventListener('focus',updateUsers);
 document.addEventListener('click',e=>{
  if(usage.allowed()&&e.target.closest('a[download$=".exe"],a[href^="editor/"]')){
   for(const delay of [1300,5000])setTimeout(updateUsers,delay);
  }
 });
 updateUsers();
 window.athSite={titleFor:id=>title(lookup.get(id)),tr,glyph};
 $('query').addEventListener('input',()=>{expanded=false;gallery()});
 $('favorites').addEventListener('click',()=>{favorites=!favorites;expanded=false;gallery()});
 $('clear').addEventListener('click',()=>{favorites=false;filter='all';expanded=false;$('query').value='';gallery();$('query').focus()});
 $('tryIt').addEventListener('click',()=>{
  const id=results[current].id;
  $('preview').close();
  document.dispatchEvent(new CustomEvent('ath-try',{detail:id}));
 });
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
  editor:['选个配色对比工作区，右下角能随时看缩略图。','Switch looks and check your thumbnail in the lower right.'],
  scene:['左键放人，右键转镜头。','Click to place a player. Right-drag to turn the camera.'],
  crowd:['在地面拖出队伍，可让两队相向。','Draw two formations and make them face each other.'],
  pose:['拖动旋转环摆姿势，按 G 移动肢体。','Drag rings to rotate joints. Press G to move a limb.'],
  mob:['选中生物按 P 调关节。','Select a mob and press P to pose it.'],
  vault:['输入文字，预览 24 种像素字。','Preview your text in 24 pixel styles.']
 };
 const guideButtons=all('.shot-tabs button'),frame=$('zoom').querySelector('img');
 const samples=$('looks'),swatches=$('lookSwatches'),themes=window.ATHTheme;
 let look='studio';
 const styles=['studio','ore-plus','paper','pop','frost','end','christmas','ore','classic'];
 const label=k=>k==='christmas'?tr('圣诞松林','Christmas'):themes.layouts[k][0];
 function showLook(name){
  if(!styles.includes(name))return;
  look=name;
  for(const b of swatches.children){
   b.title=label(b.dataset.look);b.setAttribute('aria-label',b.title);
   b.setAttribute('aria-pressed',String(b.dataset.look===look));
  }
  $('lookName').textContent=label(name);
  $('tryLook').href='editor/#look-'+name;
  const src=look==='studio'?'editor.png':'art/ui-'+name+'.webp';
  frame.alt='AThumbNail · '+label(name);
  if(frame.getAttribute('src')!==src)frame.src=src;
  if($('full').contains(samples)){
   const big=$('full').querySelector('img');big.src=frame.src;big.alt=frame.alt;
  }
 }
 for(const key of styles){
  const token=themes.color(themes.preset(key).appearance);
  const b=document.createElement('button');b.type='button';b.dataset.look=key;
  for(const k of ['card','accent','bg'])b.style.setProperty('--look-'+k,token[k]);
  b.onclick=()=>showLook(key);swatches.append(b);
 }
 function stepLook(e){
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();e.stopPropagation();
  const i=(styles.indexOf(look)+(e.key==='ArrowLeft'?-1:1)+styles.length)%styles.length;
  showLook(styles[i]);swatches.children[i].focus({preventScroll:true});
 }
 swatches.onkeydown=stepLook;
 let guide='editor';
 function showGuide(key){
  if(!Object.hasOwn(guides,key))return;
  const src=key==='editor'?'editor.png':'guide/'+key+'.png';
  if(guide!==key)frame.src=src;
  const active=guideButtons.find(b=>b.dataset.shot===key);
  for(const b of guideButtons)b.setAttribute('aria-pressed',String(b===active));
  frame.alt='AThumbNail · '+active.textContent;
  samples.hidden=key!=='editor';
  if(!samples.hidden)showLook(look);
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
 function enlarge(src,alt){
  const target=$('full').querySelector('img');
  target.src=src;target.alt=alt;
  $('full').showModal();
 }
 $('zoom').onclick=()=>{
  if(guide==='editor')$('full').append(samples);
  enlarge(frame.src,frame.alt);
 };
 $('full').addEventListener('close',()=>{if($('full').contains(samples))$('guideHint').before(samples)});
 $('full').addEventListener('keydown',e=>{if($('full').contains(samples))stepLook(e)});
 const proofOptions=all('[data-proof]'),proofImage=$('proofImage');
 const selectedProof=()=>proofOptions.find(b=>b.getAttribute('aria-pressed')==='true').dataset.proof;
 let proofBefore=false;
 const describeProof=()=>{
  const id=selectedProof();
  proofImage.alt={
   snowbound:proofBefore?tr('雪地中的玩家和远处亮灯的木屋','A player in front of a cabin in the snow.')
    :tr('近处雪花斜掠过镜头，玩家的脸依然清晰','Snow sweeps past the lens, leaving the player’s face clear.'),
   pulse:proofBefore?tr('暗紫色背景前的玩家伸出手掌','A player reaches out against a dark violet background.')
    :tr('发光的紫色光球照亮玩家的手臂和脸颊','A violet orb lights the player’s hand and cheek.'),
   stormlight:proofBefore?tr('斜雨中手持三叉戟的玩家','A player wields a trident in driving rain.')
    :tr('三叉戟和胸甲的迎光边缘亮起冷色反光','Blue highlights catch the edges of the trident and armor.')
  }[id];
  const src='art/'+id+(proofBefore?'-before':'')+'.webp';
  if(proofImage.getAttribute('src')!==src)proofImage.src=src;
  $('proofBefore').setAttribute('aria-pressed',String(proofBefore));
  $('proofAfter').setAttribute('aria-pressed',String(!proofBefore));
  $('editProof').href='editor/#project-'+id;
  $('projectFile').href='projects/'+id+'.athumb';
  $('projectFile').download=id+'.athumb';
 };
 $('proofBefore').onclick=()=>{proofBefore=true;describeProof()};
 $('proofAfter').onclick=()=>{proofBefore=false;describeProof()};
 $('showControls').onclick=()=>{
  const guide=selectedProof();
  enlarge('guide/'+guide+'.png',tr('编辑器实拍','Editor screenshot'));
 };
 describeProof();document.addEventListener('ath-language',describeProof);
 for(const button of proofOptions)button.onclick=()=>{
  for(const b of proofOptions)b.setAttribute('aria-pressed',String(button===b));
  proofBefore=false;describeProof();
 };
 $('viewProof').onclick=()=>enlarge(proofImage.src,proofImage.alt);
 // Both sides are editable-template renders. No YouTube artwork is requested.
 const comparisons=[
  ['F056','FlameFrags 的剑尖越过分割线，ClownPierce 的盾面前倾。','FlameFrags’ sword crosses the divider. ClownPierce’s shield tilts forward.'],
  ['SH006','缩小剑光范围，露出手臂和披风。','Less glow around the swords reveals hands and capes.'],
  ['SH030','调整盾和斧的角度，闪电移到人物身后。','Repositioned the shield, axe and background lightning.'],
  ['T016','两人向前迈步，Swight 手持双斧。','Both players step forward. Swight carries two axes.'],
  ['P001','近景双剑相交，后方两队对冲。','The swords meet above two charging armies.'],
  ['T005','放大前景手臂，露出后方的盾牌。','A larger foreground arm leaves the shield visible.'],
  ['T028','调整腾空步幅和金苹果朝向。','Adjusted the jump and the golden apple angle.'],
  ['T034','水晶悬在黑曜石上，人物投影留在草地。','The crystal floats above obsidian. The shadow falls on grass.'],
  ['T031','两人背向镜头，调整手臂和擂台透视。','Adjusted arm width and platform perspective.'],
  ['MP011','青色矛尖挡住紫色矛尖。','The cyan spear crosses in front of the purple one.'],
  ['DO005','右侧换成冰川，顶部留出名牌位置。','Glaciers on the right, space for names above.','红蓝换边','Fire and Ice'],
  ['DO017','左侧换成红色殿堂，水晶移到人物身后。','A red hall on the left, crystals behind the player.','冷焰与水晶','Cold Fire and Crystals']
 ];
 const duel=$('duelReader'),split=$('duelRange'),stageBox=$('duelStage');
 const before=duel.querySelector('[data-cut="100"]'),after=duel.querySelector('[data-cut="0"]');
 let duelIndex=0,duelRequest=0;
 const canCompare=typeof duel.showModal==='function';
 function splitAt(value){
  split.value=value;
  stageBox.toggleAttribute('data-full',value===0||value===100);
  stageBox.style.setProperty('--split',value+'%');
  split.setAttribute('aria-valuetext',before.textContent+' · '+value+'%, '+after.textContent+' · '+(100-value)+'%');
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
  old.alt=before.textContent+' · '+label;next.alt=after.textContent+' · '+label;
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
  afterLanguage(revealDuels);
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
     overworld:tr('方块云、蓝雾','Block clouds and blue haze'),
     nether:tr('熔岩光、红雾','Lava light and red fog'),
     end:tr('末地紫色天光','The End · Violet sky')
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
  afterLanguage(reveal);
 }
 for(const dialog of all('dialog:not(#site-language)')){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
 }
 async function copyText(code,status,success,fallback){
  try{await navigator.clipboard.writeText(code.textContent);status.textContent=success}
  catch{
   const range=document.createRange(),sel=getSelection();range.selectNodeContents(code);
   sel.removeAllRanges();sel.addRange(range);status.textContent=fallback;
  }
 }
 $('copy').onclick=()=>copyText($('digest'),$('copy-status'),tr('已复制','Copied'),tr('已选中校验值，请手动复制','Selected. Copy manually.'));
 let qqTimeout;
 $('copy-qq').onclick=async()=>{
  const status=$('qq-status');
  await copyText($('qq-number'),status,tr('群号已复制','Group number copied'),tr('已选中群号，请手动复制','Selected. Copy manually.'));
  clearTimeout(qqTimeout);
  qqTimeout=setTimeout(()=>{status.textContent=''},2400);
 };
})();
