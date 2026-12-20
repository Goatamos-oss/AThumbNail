/* The cover gallery and community use the same URLs, cards and translations.
   Bundled projects are real examples, never synthetic community accounts. */
(()=>{
 'use strict';
 const front=document.getElementById('front-picks');
 const root=front?'':'../',route=front?'community/#':'#';
 const api=root+'api/community/';
 const tr=(zh,en)=>document.documentElement.lang==='en'?en:zh;
 const el=(tag,cls,content)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content!=null)node.textContent=content;
  return node;
 };
 function icon(id){
  const ns='http://www.w3.org/2000/svg',g=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
  g.setAttribute('aria-hidden','true');use.setAttribute('href','#i-'+id);g.append(use);return g;
 }
 function link(label,href,cls){
  const a=el('a',cls,label);a.href=href;return a;
 }
 const colors={mint:'#226759',rose:'#a23b55',blue:'#275e93',gold:'#94571a',iris:'#6c52a4',coral:'#bd4837'};
 const studio={id:'studio',name:'AThumbNail',official:true,login:'Goatamos-oss'};
 function examples(){
  return [
   ['ice-rush','冰谷疾行','Ice Rush','在人物前后各放一层标题。选中文字层，试着换成你的名字。','Two type layers frame the runner. Edit them to put your own name in the scene.',['标题','动作','type','action']],
   ['solstice','圣诞雪夜','Snow Day','雪松、灯串和木屋。换一段祝福，或者隐藏文字图层使用雪景。','A pine dressed in lights outside a snowy cabin. Add a greeting or hide the lettering to use just the scene.',['冬季','圣诞','winter','Christmas']],
   ['end-flight','末地飞行','End Flight','选中飞行的人物，调整鞘翅和身体的角度。','Select the player and try adjusting the angle of the wings and body.',['鞘翅','末地','elytra','end']],
   ['snowbound','风雪归途','Snowbound','在「天气」里改风向，播放后选一帧，让雪花掠过手里的雪球。','Change the wind direction in Weather. Play the preview and freeze a flurry around the snowball.',['天气','风雪','weather','snow']],
   ['pulse','脉冲之心','Pulse','选中掌心光球，改变颜色，看看脸颊和袖口的反光。','Select the orb and change its color. Watch how the light falls on the cheek and sleeve.',['光影','光球','lighting','orb']],
   ['stormlight','电光破夜','Stormlight','在人物的「局部补光」里对比三叉戟受光前后的效果。','Open the character’s Light brush to compare the highlights on the trident.',['补光','雷暴','light brush','storm']]
  ].map(([id,zh,en,copy,english,tags])=>({
   id,title:tr(zh,en),caption:tr(copy,english),author:studio,example:true,kind:'cover',
   project:true,state:'published',tags:document.documentElement.lang==='en'?tags.slice(2):tags.slice(0,2),
   keywords:[zh,en,...tags].join(' ')
  }));
 }
 function starterKit(){
  return [
   ['model','铜灯','Winter Lantern','独立灯框与铜色提手，能放进场景或让角色提着。','Place the lantern in a scene or put its brass handle in a character’s hand.'],
   ['item','北极星','North Star','24 像素的手持星星，可调整角度和发光效果。','A 24-pixel star. Change its angle or try a glow effect.'],
   ['block','礼物盒','Gift Box','把红底金缎带用作方块，或替换站脚平台的纹理。','Use the red and gold wrap on a block or a platform.'],
   ['text','冰晶标题','Snow Type','双层冰蓝渐变，保留可编辑的文字和厚度。','An icy blue gradient with editable lettering and depth.'],
   ['pose','雪地疾跑','Trail Run','将跑动姿势套在自己的角色上，可保留当前装备。','Try a running pose on your character with your own equipment.'],
   ['character','冬日装扮','Noel','选择新建人物，或只替换当前角色的装束。','Add a new player or apply just the outfit to a character.']
  ].map(([kind,zh,en,copy,english])=>({
   id:'sample-'+kind,title:tr(zh,en),caption:tr(copy,english),author:studio,example:true,kind,
   project:false,state:'published',tags:[kindName(kind)],keywords:[zh,en,kind,...kindNames[kind]].join(' ')
  }));
 }
 const kindNames={
  cover:['作品','Artwork'],template:['模板','Template'],pose:['动作','Pose'],character:['角色','Character'],
  text:['文字','Type'],model:['模型','Model'],block:['方块','Block'],item:['物品','Item'],texture:['材质','Texture']
 };
 const kindName=id=>tr(...(kindNames[id]||kindNames.cover));
 const image=p=>p.example?root+'art/'+(p.id==='solstice'?'solstice-cover':p.id)+'.webp':api+'posts/'+p.id+'/image?v='+p.version;
 const project=p=>p.example?root+'projects/'+p.id+'.athumb':api+'posts/'+p.id+'/project?v='+p.version;
 function avatar(u){
  const node=el('span','avatar');node.setAttribute('aria-hidden','true');
  if(u.id==='studio'){
   const img=el('img');img.alt='';img.src=root+'icon.svg';
   node.classList.add('official');node.append(img);
  }else{
   node.style.backgroundColor=colors[u.color]||colors.mint;
   node.textContent=Array.from(u.name||u.login||'A')[0].toUpperCase();
  }
  return node;
 }
 function author(u){
  const a=link(null,route+'creator/'+u.id,'by-author');
  a.append(avatar(u),el('span',null,u.name));
  if(u.official===true&&u.id!=='studio'){a.title=tr('OP 管理员','OP Admin');a.append(el('b','author-op','OP'))}
  else if(u.id==='studio'){a.append(icon('check'));a.title=tr('官方示例','Sample project')}
  else a.title='@'+u.login;
  if(u.supporter===true)a.append(el('b','support-badge',tr('赞助者','Supporter')));
  return a;
 }
 function tile(p){
  const container=el('article'),href=route+'post/'+p.id;
  const shot=link(null,href,'work-image'),img=el('img');
  img.loading='lazy';img.decoding='async';img.alt=p.title;img.src=image(p);img.width=640;img.height=360;shot.append(img);
  if(p.attachment||p.state!=='published'||p.featured||p.example){
   const label=el('span','feature-tag');
   const state={draft:tr('草稿','Draft'),pending:tr('审核中','Pending'),returned:tr('已退回','Returned')};
   if(p.state==='published'&&!p.example&&!p.attachment)label.append(icon('fav'));
   label.append(p.attachment?(p.attachment.state==='pending'?tr('工程待审','Project pending'):tr('工程已退回','Project returned')):state[p.state]||(p.example?tr('官方示例','Sample project'):tr('精选','Featured')));
   shot.append(label);
  }
  const caption=el('div','work-title');
  const title=link(p.title,href);title.title=p.title;
  const appearance=window.athUiPost?.extract(p).theme;
  caption.append(title,el('small',null,appearance?tr('界面主题','UI theme'):p.project?tr('含工程','Project included'):kindName(p.kind)));
  const meta=el('div','work-caption');
  meta.append(author(p.author));
  if(!p.example){
   const score=el('small');score.append(icon('fav'),String(p.likes));score.setAttribute('aria-label',p.likes+tr(' 个赞',' likes'));meta.append(score);
  }
  container.append(shot,caption,meta);return container;
 }
 async function read(path,data,csrf=''){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),data?30000:9500);
  try{
   const opts={cache:'no-store',credentials:'same-origin',redirect:'error',signal:ctl.signal};
   if(data){
    opts.method='POST';opts.body=JSON.stringify(data);
    opts.headers={'Content-Type':'application/json'};
    if(csrf)opts.headers['X-Ath-CSRF']=csrf;
   }
   const res=await fetch(api+path,opts);
   const json=await res.json();
   if(!res.ok)throw Object.assign(new Error('community'),{code:json.error,status:res.status});
   return json;
  }finally{clearTimeout(timer)}
 }
 window.athShelf=Object.freeze({el,link,icon,tr,examples,starterKit,studio,kindNames,kindName,avatar,author,colors,tile,image,project,read,api});
 if(!front)return;
 const frontCount=9,official=document.getElementById('front-examples');
 const controls=document.getElementById('shelf-controls'),play=document.getElementById('shelf-play');
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 let paused=motion.matches,hover=false,onScreen=false,timer=0,drag,ignoreClick=0;
 const lanes=()=>Array.from(front.children);
 const overflow=row=>row.children.length>1&&row.scrollWidth-row.clientWidth>1;
 function schedule(){
  clearTimeout(timer);
  if(onScreen&&!hover&&!paused&&!drag&&!document.hidden&&!front.contains(document.activeElement)&&lanes().some(overflow)){
   timer=setTimeout(()=>advance(0),5600);
  }
 }
 function plan(){
  if(controls)controls.hidden=!lanes().some(overflow);
  if(play){
   play.dataset.paused=String(paused);
   play.title=paused?tr('自动滚动','Start auto-scroll'):tr('暂停滚动','Pause auto-scroll');
   play.setAttribute('aria-label',play.title);
  }
  schedule();
 }
 function move(row,direction){
  if(!overflow(row))return;
  const max=row.scrollWidth-row.clientWidth,at=row.scrollLeft;
  const step=row.children[1].offsetLeft-row.children[0].offsetLeft;
  // Bounce at each row's own end. Never duplicate a card or a focus target.
  const auto=direction===0;
  if(auto)direction=at>=max-2?-1:at<2?1:row.direction||1;
  row.direction=direction;
  let left=direction>0?(Math.floor((at+2)/step)+1)*step:(Math.ceil((at-2)/step)-1)*step;
  if(!auto&&direction>0&&at>=max-2)left=0;
  if(!auto&&direction<0&&at<2)left=max;
  row.scrollTo({left,behavior:motion.matches?'instant':'smooth'});
 }
 function advance(direction){
  for(const row of lanes())move(row,direction);
  plan();
 }
 function makeLane(items,number){
  const row=el('div','work-lane');
  row.setAttribute('role','group');
  row.setAttribute('aria-label',tr('第 '+number+' 排作品','Row '+number));
  row.append(...items.map(tile));
  return row;
 }
 controls?.addEventListener('click',e=>{
  const trigger=e.target.closest('button');if(!trigger)return;
  if(trigger===play){paused=!paused;plan()}
  else advance(Number(trigger.dataset.scroll));
 });
 front.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;plan()}});
 front.addEventListener('pointerleave',()=>{hover=false;plan()});
 front.addEventListener('focusin',plan);
 front.addEventListener('focusout',()=>queueMicrotask(plan));
 front.addEventListener('keydown',e=>{
  const row=e.target.closest('.work-lane');
  if(!row||e.ctrlKey||e.altKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  const article=e.target.closest('article');
  if(!article){move(row,e.key==='ArrowRight'?1:-1);return}
  const next=e.key==='ArrowRight'?article.nextElementSibling:article.previousElementSibling;
  if(next){e.preventDefault();next.querySelector('.work-image').focus()}
 });
 // A touch device keeps native inertial scrolling. Capture a mouse only
 // after horizontal motion, preserving clicks, context menus and Tab.
 front.addEventListener('dragstart',e=>e.preventDefault());
 front.addEventListener('pointerdown',e=>{
  const row=e.target.closest('.work-lane');
  ignoreClick=0;
  if(!row||!overflow(row)||e.pointerType!=='mouse'||e.button!==0||e.ctrlKey||e.metaKey)return;
  drag={row,x:e.clientX,left:row.scrollLeft,id:e.pointerId,moved:false};clearTimeout(timer);
 });
 window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=drag.x-e.clientX;
  if(!drag.moved){
   if(Math.abs(dx)<6)return;
   drag.moved=true;drag.row.setPointerCapture(e.pointerId);drag.row.classList.add('dragging');
  }
  drag.row.scrollLeft=drag.left+dx;
 });
 function stop(e){
  if(!drag||e.pointerId!=null&&e.pointerId!==drag.id)return;
  if(drag.moved){
   ignoreClick=performance.now()+400;
   drag.row.classList.remove('dragging');
  }
  drag=null;plan();
 }
 for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,stop);
 front.addEventListener('click',e=>{
  if(e.detail&&performance.now()<ignoreClick){e.preventDefault();e.stopPropagation()}
 },true);
 front.addEventListener('scroll',()=>{if(!drag)schedule()},true);
 if('IntersectionObserver'in window){
  const observer=new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;plan()});
  observer.observe(front);
 }else onScreen=true;
 if('ResizeObserver'in window)new ResizeObserver(plan).observe(front);
 else window.addEventListener('resize',plan);
 motion.addEventListener?.('change',()=>{paused=motion.matches;plan()});
 document.addEventListener('visibilitychange',plan);
 let picks=[],member=null,lastRender='',sampleLang='',syncId=0;
 function show(){
  if(official&&sampleLang!==document.documentElement.lang){
   sampleLang=document.documentElement.lang;
   const active=official.contains(document.activeElement)?document.activeElement.getAttribute('href'):null;
   const cards=examples().map(p=>{
    const card=tile(p);
    // The section already names the author. Show what can be edited here.
    card.querySelector('.feature-tag').textContent=p.tags.join(' · ');
    card.querySelector('.work-caption').remove();
    return card;
   });
   official.replaceChildren(...cards);
   if(active)Array.from(official.querySelectorAll('a')).find(a=>a.getAttribute('href')===active)?.focus({preventScroll:true});
  }
  // Keep focused cards and their decoded images when session data refreshes.
  const key=JSON.stringify([document.documentElement.lang,picks]);
  if(key!==lastRender){
   const cards=picks.slice(0,frontCount),mid=cards.length<=3?cards.length:Math.ceil(cards.length/2);
   const offsets=lanes().map(row=>row.scrollLeft);
   const focus=front.contains(document.activeElement)?document.activeElement:null;
   const href=focus?.getAttribute('href'),cls=focus?.className;
   stop({});
   const section=front.closest('#featured');
   if(section)section.hidden=!cards.length;
   front.replaceChildren(...[cards.slice(0,mid),cards.slice(mid)].filter(lane=>lane.length).map((lane,i)=>makeLane(lane,i+1)));
   lanes().forEach((row,i)=>row.scrollLeft=offsets[i]||0);
   if(href)Array.from(front.querySelectorAll('a')).find(a=>a.className===cls&&a.getAttribute('href')===href)?.focus({preventScroll:true});
   lastRender=key;
   plan();
  }
  const login=document.getElementById('community-account');
  if(member){
   login.querySelector('span').textContent=member.name;
   login.title=tr('我的主页','My page');login.href='community/#me';
  }else{
   login.querySelector('span').textContent=tr('登录','Sign in');login.href='community/#login';
  }
 }
 async function sync(){
  if(location.protocol==='file:')return;
  const id=++syncId;
  await Promise.allSettled([
   read('posts?feed=featured&size='+frontCount).then(r=>{
    if(id===syncId&&Array.isArray(r.items)){picks=r.items.slice(0,frontCount);show()}
   }),
   read('session').then(r=>{if(id===syncId){member=r.user;show()}})
  ]);
 }
 show();
 document.addEventListener('ath-language',show);
 window.addEventListener('pageshow',sync);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
})();
