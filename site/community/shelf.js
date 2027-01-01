/* The cover gallery and community use the same URLs, cards and translations.
   Bundled projects are real examples, never synthetic community accounts. */
(()=>{
 'use strict';
 const front=document.getElementById('front-picks');
 const root=front?'':'../',route=front?'community/#':'#';
 const api=root+'api/community/';
 const tr=(zh,en)=>document.documentElement.lang==='en'?en:zh;
 const periods={
  week:['最近一周','Past week',7],month:['最近一个月','Past month',30],
  year:['最近一年','Past year',365],all:['所有时间','All time',0]
 };
 const periodKey=key=>Object.hasOwn(periods,key)?key:'week';
 function periodHint(key){
  const days=periods[key][2];
  return days?tr('按近 '+days+' 天收到的赞排序','Ranked by likes in the last '+days+' days'):
   tr('按累计获赞数排序','Ranked by all-time likes');
 }
 // The same four choices drive the moving shelf and the full results page.
 function periodPicker(key,choose){
  const line=el('div','rank-line'),buttons=el('div','rank-period');
  buttons.setAttribute('role','group');
  buttons.setAttribute('aria-label',tr('热门统计时间','Ranking period'));
  for(const [value,[zh,en]] of Object.entries(periods)){
   const button=el('button','',tr(zh,en));
   button.type='button';button.dataset.period=value;
   button.setAttribute('aria-pressed',String(value===key));
   button.title=periodHint(value);
   button.addEventListener('click',()=>{if(value!==key)choose(value)});
   buttons.append(button);
  }
  line.append(buttons,el('span','rank-hint',periodHint(key)));
  return line;
 }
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
 function author(u,showFans=false){
  const a=link(null,route+'creator/'+u.id,'by-author');
  a.append(avatar(u),el('span',null,u.name));
  if(u.official===true&&u.id!=='studio'){a.title=tr('OP 管理员','OP Admin');a.append(el('b','author-op','OP'))}
  else if(u.id==='studio'){a.append(icon('check'));a.title=tr('官方示例','Sample project')}
  else a.title='@'+u.login;
  if(u.reviewerBadge===true)a.append(el('b','reviewer-title',tr('审核员','Reviewer')));
  if(u.supporter===true)a.append(el('b','support-badge',tr('赞助者','Supporter')));
  if(showFans&&Number.isSafeInteger(u.followers)){
   const fans=el('span','author-fans'),count=u.followers;
   const label=tr(count+' 粉丝',count+(count===1?' follower':' followers'));
   fans.append(icon('users'),el('span','',label));
   fans.title=label;
   a.append(fans);
  }
  return a;
 }
 function tile(p,ranking=null){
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
  if(ranking?.period){
   const place=el('span','rank-place',String(ranking.position).padStart(2,'0'));
   place.setAttribute('aria-label',tr('第 '+ranking.position+' 名','Rank '+ranking.position));
   shot.append(place);
  }
  const caption=el('div','work-title');
  const title=link(p.title,href);title.title=p.title;
  const appearance=p.theme||window.athUiPost?.extract(p).theme;
  caption.append(title,el('small',null,appearance?tr('界面主题','UI theme'):p.project?tr('含工程','Project included'):kindName(p.kind)));
  const meta=el('div','work-caption');
  meta.append(author(p.author,true));
  container.append(shot,caption);
  if(!p.example&&p.state==='published'){
   const period=ranking?.period,days=period&&periods[period][2];
   const count=days?p.periodLikes:p.likes;
   const total=tr('累计 '+p.likes+' 个赞',p.likes+(p.likes===1?' like':' likes')+' in total');
   const label=days?tr('近 '+days+' 天 '+count+' 个赞',count+(count===1?' like':' likes')+' in '+days+' days')+' · '+total:total;
   const stats=el('div','work-stats');
   const stat=(glyph,value,name,marked=false,tooltip='')=>{
    const valid=Number.isSafeInteger(value)&&value>=0;
    if(!valid&&!marked)return;
    const text=valid?value.toLocaleString('en-US'):tr('已收藏','Saved');
    const description=tooltip||(valid?name+' '+text:text);
    const score=el('span','work-score'+(marked?' is-marked':''));
    score.append(icon(glyph),text);score.title=description;score.setAttribute('aria-label',description);
    stats.append(score);
   };
   stat('comment',p.comments,tr('评论','Comments'));
   stat('fav',p.saves,tr('收藏','Saves'),p.saved);
   stat('thumb',count,tr('点赞','Likes'),p.liked,label);
   container.append(stats);
  }
  container.append(meta);return container;
 }
 async function read(path,data,csrf=''){
  const upload=data?.image&&/^posts(?:\/\d+)?$/.test(path);
  const delay=upload?90000:data?30000:path.startsWith('submissions/')?4500:9500;
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),delay);
  try{
   const opts={cache:'no-store',credentials:'same-origin',redirect:'error',signal:ctl.signal};
   if(data){
    opts.method='POST';opts.body=JSON.stringify(data);
    opts.headers={'Content-Type':'application/json'};
    if(csrf)opts.headers['X-Ath-CSRF']=csrf;
   }
   const res=await fetch(api+path,opts);
   const json=await res.json().catch(()=>null);
   if(!res.ok||!json)throw Object.assign(new Error('community'),
    {code:json?.error||(res.status===413?'uploadSize':res.status===429?'limit':'noReply'),status:res.status});
   return json;
  }catch(e){
   if(ctl.signal.aborted)throw Object.assign(new Error('timeout'),{code:'timeout'});
   if(e instanceof TypeError)throw Object.assign(new Error('connection'),{code:'connection'});
   throw e;
  }finally{clearTimeout(timer)}
 }
 function reviewNotice(member){
  const anchor=document.getElementById(front?'community-account':'account');
  let bell=document.getElementById('inbox-link');
  if(!member)bell?.remove();
  else if(anchor){
   if(!bell){
    bell=link(null,route+'notifications');bell.id='inbox-link';
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d','M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8ZM10 20a2.4 2.4 0 0 0 4 0M12 2v1');
    svg.append(path);bell.append(svg,el('b'));anchor.before(bell);
   }
   const unread=member.unread||0,badge=bell.lastElementChild;
   badge.hidden=unread===0;badge.textContent=unread>99?'99+':String(unread);
   bell.title=tr('通知','Notifications')+(unread?tr('，'+unread+' 条未读',', '+unread+' unread'):'');
   bell.setAttribute('aria-label',bell.title);
  }
  const header=document.querySelector(front?'#top':'header.top');
  let bar=document.getElementById('review-notice');
  if(!header||!member?.queue||member.blocked||!(member.official||member.reviewer)){
   bar?.remove();return;
  }
  const q=member.queue,owner=member.official;
  const line=el('div','wrap'),num=q.pending+(q.attachment||0),flags=(q.postFlags||0)+(q.commentFlags||0);
  line.append(el('strong','',owner?tr('管理员','Admin'):tr('审核员','Reviewer')));
  const item=(text,to,count)=>{
   const a=link(text,route+to);
   if(count!=null)a.append(el('b',count?'has-items':'',count));
   line.append(a);
  };
  item(tr('待审作品','Review'),'review',q.pending);
  if(owner&&q.attachment)item(tr('补传工程','Projects'),'review',q.attachment);
  if(owner)item(tr('举报','Reports'),'reports',flags);
  if(!owner)item(tr('精选管理','Featured'),'picks');
  if(owner)item(tr('开发者面板','Dashboard'),'admin');
  if(!bar){
   bar=el('aside');bar.id='review-notice';bar.setAttribute('aria-live','polite');
   header.before(bar);
  }
  bar.classList.toggle('busy',!!(num||flags));
  if(!bar.firstChild?.isEqualNode(line))bar.replaceChildren(line);
 }
 window.athShelf=Object.freeze({el,link,icon,tr,examples,starterKit,studio,kindNames,kindName,avatar,author,colors,tile,image,project,read,api,reviewNotice,periodPicker,periodKey});
 if(!front)return;
 const frontCount=9,popularCount=18,official=document.getElementById('front-examples');
 const header=document.getElementById('picked-title'),periodHost=document.getElementById('front-period');
 const status=document.getElementById('front-message'),browse=document.querySelector('#featured .all-works');
 let feed='featured',period='week',requestId=0,renderedFeed='',pickerKey='',failed=false,loaded=false;
 const collection=()=>feed==='popular'?feed+'?period='+period:feed;
 const controls=document.getElementById('shelf-controls'),play=document.getElementById('shelf-play');
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 // Only the homepage has #front-picks. The original links move in place so
 // focus, authors, descriptions and post counts stay unique.
 const tracks=new Map(),lanes=()=>Array.from(front.children);
 let paused=motion.matches,onScreen=false,drag,ignoreClick=0;
 const mod=(x,n)=>(x%n+n)%n;
 const pos=s=>s.fx.length?s.dir*(s.fx[0].currentTime||0)/s.ms:s.row.scrollLeft/s.step;
 const overflow=s=>s.row.children.length>1&&s.span-s.gap>s.row.clientWidth+1;
 function seek(s,position){
  if(!s.fx.length){s.row.scrollLeft=position*s.step;return}
  const time=mod(position*s.dir,s.fx.length)*s.ms;
  for(const fx of s.fx)fx.currentTime=time;
 }
 function run(s){
  const keyFocus=s.row.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
  const active=!paused&&onScreen&&!document.hidden&&!s.hover&&!s.jump&&!s.dragging&&
   !keyFocus&&!document.querySelector('dialog[open]');
  if(s.running===active)return;
  s.running=active;
  for(const fx of s.fx)active?fx.play():fx.pause();
 }
 function plan(){
  if(controls)controls.hidden=![...tracks.values()].some(overflow);
  if(play){
   play.dataset.paused=String(paused);
   play.title=paused?tr('自动滚动','Start auto-scroll'):tr('暂停滚动','Pause auto-scroll');
   play.setAttribute('aria-label',play.title);
  }
  for(const s of tracks.values())run(s);
 }
 function stopJump(s){
  cancelAnimationFrame(s.jump);s.jump=0;
  if(s.wheel){clearTimeout(s.wheel);s.wheel=0;s.dragging=false}
 }
 function dispose(s){
  stopJump(s);
  for(const a of s.fx)a.cancel();
  s.fx=[];s.running=false;
  s.row.classList.remove('looping');
 }
 function layout(s){
  const row=s.row,count=row.children.length;
  const width=row.firstElementChild.getBoundingClientRect().width;
  const gap=parseFloat(getComputedStyle(row).columnGap)||0,step=width+gap;
  if(!width)return;
  const loop=!!row.animate&&(!motion.matches||!paused)&&(count-1)*step>=row.clientWidth-.5;
  if(s.step===step&&s.gap===gap&&loop===!!s.fx.length)return;
  const offset=s.step?pos(s):s.offset;
  dispose(s);
  s.step=step;s.gap=gap;s.span=step*count;
  if(!loop){
   const column=mod(Math.round(offset),count);
   row.scrollLeft=Math.min(column*step,Math.max(0,row.scrollWidth-row.clientWidth));return;
  }
  row.scrollLeft=0;row.classList.add('looping');
  const speed=Math.min(44,Math.max(26,row.clientWidth*.036));
  s.ms=step*1000/speed;
  // At each iteration boundary the whole card (including half the gap) is
  // outside the viewport. A common timeline keeps every gap subpixel-exact.
  Array.from(row.children).forEach((card,i)=>{
   const x=(count-i-1)*step+gap*.5;
   const transform=v=>'translate3d('+v+'px,0,0)';
   const fx=card.animate([{transform:transform(x)},{transform:transform(x-s.span)}],{
    id:'ath-shelf',duration:s.ms*count,iterations:Infinity,easing:'linear',
    iterationStart:mod(s.dir*x/s.span,1),direction:s.dir>0?'normal':'reverse'
   });
   fx.pause();s.fx.push(fx);
  });
  seek(s,offset);
 }
 function arrange(){
  for(const s of tracks.values())layout(s);
  plan();
 }
 function glide(s,target,duration){
  stopJump(s);
  if(!s.fx.length||motion.matches){seek(s,target);run(s);return}
  const start=pos(s),t0=performance.now();
  const animate=t=>{
   const f=Math.min(1,Math.max(0,(t-t0)/duration));
   seek(s,start+(target-start)*(1-(1-f)**3));
   s.jump=f<1?requestAnimationFrame(animate):0;
   if(!s.jump)run(s);
  };
  s.jump=requestAnimationFrame(animate);run(s);
 }
 function move(s,direction){
  if(!overflow(s))return;
  if(s.fx.length){
   const column=pos(s);
   glide(s,direction>0?Math.floor(column+.02)+1:Math.ceil(column-.02)-1,410);
  }else{
   const row=s.row,max=row.scrollWidth-row.clientWidth,x=row.scrollLeft;
   const left=direction>0?(x>=max-2?0:x+s.step):(x<2?max:x-s.step);
   row.scrollTo({left,behavior:motion.matches?'instant':'smooth'});
  }
 }
 function makeLane(items,number,offset=0){
  const row=el('div','work-lane');
  row.setAttribute('role','group');
  row.setAttribute('aria-label',tr('第 '+number+' 排作品','Row '+number));
  row.append(...items.map((item,i)=>tile(item,feed==='popular'?{period,position:(number===1?0:Math.ceil(picks.length/2))+i+1}:null)));
  const s={row,offset,step:0,span:0,gap:0,fx:[],dir:number===1?1:-1};
  tracks.set(row,s);
  row.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){s.hover=true;run(s)}});
  row.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){s.hover=false;run(s)}});
  row.addEventListener('wheel',e=>{
   if(!s.fx.length||e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY)&&!e.shiftKey)return;
   e.preventDefault();stopJump(s);s.dragging=true;run(s);
   const factor=e.deltaMode===1?16:e.deltaMode===2?row.clientWidth:1;
   seek(s,pos(s)+(e.deltaX||e.deltaY)*factor/s.step);
   s.wheel=setTimeout(()=>{s.dragging=false;run(s)},270);
  },{passive:false});
  return row;
 }
 // A swipe can suppress Chromium's next synthesized click. Handle a complete
 // single-finger tap once, keeping native scroll, keyboard and mouse input.
 let tap;
 controls?.addEventListener('touchstart',e=>{
  const button=e.target.closest('button');
  tap=e.touches.length===1&&button?{button,start:e.touches[0],at:e.timeStamp}:null;
 },{passive:true});
 function sameTap(t,point){
  return t&&point&&point.identifier===t.start.identifier&&
   Math.hypot(point.clientX-t.start.clientX,point.clientY-t.start.clientY)<=9;
 }
 controls?.addEventListener('touchmove',e=>{
  if(e.touches.length!==1||!sameTap(tap,e.touches[0]))tap=null;
 },{passive:true});
 controls?.addEventListener('touchcancel',()=>{tap=null});
 controls?.addEventListener('touchend',e=>{
  const current=tap,end=e.changedTouches[0];tap=null;
  if(!sameTap(current,end)||e.touches.length||!e.cancelable||e.defaultPrevented||e.timeStamp-current.at>600)return;
  if(!current.button.contains(document.elementFromPoint(end.clientX,end.clientY)))return;
  e.preventDefault();current.button.click();
 },{passive:false});
 controls?.addEventListener('click',e=>{
  const trigger=e.target.closest('button');if(!trigger)return;
  if(trigger===play){
   paused=!paused;
   if(paused)for(const s of tracks.values())stopJump(s);
   arrange();
  }
  else for(const s of tracks.values())move(s,Number(trigger.dataset.scroll));
 });
 front.addEventListener('focusin',e=>{
  const s=tracks.get(e.target.closest('.work-lane')),card=e.target.closest('article');
  if(!s)return;
  run(s);
  if(!s.fx.length||!card||!e.target.matches(':focus-visible'))return;
  stopJump(s);
  const r=card.getBoundingClientRect(),box=s.row.getBoundingClientRect();
  if(r.left<box.left-1||r.right>box.right+1)seek(s,pos(s)+(r.left-box.left)/s.step);
 });
 front.addEventListener('focusout',()=>queueMicrotask(plan));
 front.addEventListener('keydown',e=>{
  const s=tracks.get(e.target.closest('.work-lane'));
  if(!s||e.ctrlKey||e.altKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  const article=e.target.closest('article'),right=e.key==='ArrowRight';
  if(!article){move(s,right?1:-1);return}
  e.preventDefault();
  const next=right?article.nextElementSibling||s.row.firstElementChild:article.previousElementSibling||s.row.lastElementChild;
  next.querySelector('.work-image').focus();
 });
 // Leave vertical touch gestures to the page. Capture horizontal drags only
 // after the slop threshold, and coast from the release velocity.
 front.addEventListener('dragstart',e=>e.preventDefault());
 front.addEventListener('pointerdown',e=>{
  const s=tracks.get(e.target.closest('.work-lane'));
  ignoreClick=0;
  if(!s||drag||!overflow(s)||e.button!==0||!e.isPrimary||e.ctrlKey||e.metaKey||(!s.fx.length&&e.pointerType!=='mouse'))return;
  stopJump(s);s.dragging=true;run(s);
  drag={s,x:e.clientX,y:e.clientY,left:pos(s),id:e.pointerId,last:e.timeStamp,dx:0,velocity:0,moved:false};
 });
 window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const {s}=drag,dx=drag.x-e.clientX;
  if(!drag.moved){
   if(Math.abs(dx)<6||Math.abs(e.clientY-drag.y)>Math.abs(dx))return;
   drag.moved=true;s.row.setPointerCapture(e.pointerId);s.row.classList.add('dragging');
  }
  drag.velocity=.6*drag.velocity+.4*(dx-drag.dx)/Math.max(5,e.timeStamp-drag.last);
  drag.last=e.timeStamp;drag.dx=dx;
  seek(s,drag.left+dx/s.step);
 },{passive:true});
 function stop(e){
  if(!drag||e.pointerId!=null&&e.pointerId!==drag.id)return;
  const {s,moved,last,velocity}=drag;
  drag=null;s.dragging=false;
  if(moved){
   ignoreClick=performance.now()+360;s.row.classList.remove('dragging');
   if(s.fx.length&&e.type==='pointerup'&&e.timeStamp-last<85&&Math.abs(velocity)>.08)
    glide(s,pos(s)+Math.max(-1.4,Math.min(1.4,velocity*125/s.step)),365);
  }
  run(s);
 }
 for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,stop);
 front.addEventListener('click',e=>{
  if(e.detail&&performance.now()<ignoreClick){e.preventDefault();e.stopPropagation()}
 },true);
 if('IntersectionObserver'in window){
  const observer=new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;plan()});
  observer.observe(front);
 }else onScreen=true;
 if('ResizeObserver'in window)new ResizeObserver(arrange).observe(front);
 else window.addEventListener('resize',arrange);
 motion.addEventListener?.('change',()=>{paused=motion.matches;arrange()});
 document.addEventListener('visibilitychange',plan);
 document.addEventListener('toggle',e=>{if(e.target.matches('dialog'))plan()},true);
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
  const group=collection();
  const key=JSON.stringify([document.documentElement.lang,group,picks]);
  if(key!==lastRender&&(loaded||!renderedFeed||renderedFeed===group)){
   const cards=picks,mid=cards.length<=3?cards.length:Math.ceil(cards.length/2);
   const offsets=renderedFeed===group?lanes().map(row=>pos(tracks.get(row))):[];
   const focus=front.contains(document.activeElement)?document.activeElement:null;
   const href=focus?.getAttribute('href'),cls=focus?.className;
   stop({});
   for(const s of tracks.values())dispose(s);
   tracks.clear();
   const section=front.closest('#featured');
   if(section)section.hidden=!cards.length&&!header;
   front.replaceChildren(...[cards.slice(0,mid),cards.slice(mid)].filter(lane=>lane.length).map((lane,i)=>makeLane(lane,i+1,offsets[i]||0)));
   arrange();
   if(renderedFeed&&renderedFeed!==group&&!motion.matches){
    front.animate?.([{opacity:.35,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:240,easing:'ease-out'});
   }
   renderedFeed=group;
   if(href)Array.from(front.querySelectorAll('a')).find(a=>a.className===cls&&a.getAttribute('href')===href)?.focus({preventScroll:true});
   lastRender=key;
   plan();
  }
  const login=document.getElementById('community-account');
  reviewNotice(member);
  if(member){
   login.querySelector('span').textContent=member.name;
   login.title=tr('我的主页','My page');login.href='community/#me';
  }else{
   login.querySelector('span').textContent=tr('登录','Sign in');login.href='community/#login';
  }
 }
 function showFilters(){
  const hot=feed==='popular';
  for(const btn of header?.querySelectorAll('button[data-feed]')||[])btn.setAttribute('aria-pressed',String(btn.dataset.feed===feed));
  if(browse)browse.href=hot?route+collection():root+'community/';
  if(periodHost){
   const key=document.documentElement.lang+period;
   if(key!==pickerKey){
    const focused=periodHost.contains(document.activeElement);
    periodHost.replaceChildren(periodPicker(period,value=>{period=value;switchFeed()}));
    if(focused)periodHost.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    pickerKey=key;
   }
   periodHost.hidden=!hot;
  }
  if(status){
   status.hidden=!!picks.length||(!failed&&!loaded);
   status.textContent=failed?tr('暂时加载不了作品，请稍后再试。','Couldn’t load this collection. Please try again.'):
    hot?tr('还没有公开作品。','No public work yet.'):tr('暂无精选作品','No featured work yet.');
  }
 }
 function switchFeed(){
  failed=false;loaded=false;showFilters();loadWorks();
 }
 header?.addEventListener('click',event=>{
  const next=event.target.closest('button[data-feed]')?.dataset.feed;
  if(!next||next===feed&&!failed)return;
  feed=next;switchFeed();
 });
 async function loadWorks(){
  const id=++requestId,hot=feed==='popular',limit=hot?popularCount:frontCount;
  front.setAttribute('aria-busy','true');
  try{
   const r=await read('posts?feed='+feed+'&size='+limit+(hot?'&period='+period:''));
   if(id!==requestId)return;
   if(!Array.isArray(r.items)||(hot&&(r.period!==period||r.items.some(p=>!Number.isInteger(p.periodLikes)))))throw new Error('ranking');
   picks=r.items.slice(0,limit);failed=false;
  }catch{
   if(id!==requestId)return;
   failed=true;
   if(renderedFeed!==collection())picks=[];
  }finally{
   if(id===requestId){
    loaded=true;front.removeAttribute('aria-busy');showFilters();show();
   }
  }
 }
 async function sync(){
  if(location.protocol==='file:')return;
  const id=++syncId;
  await Promise.allSettled([
   loadWorks(),
   read('session').then(r=>{if(id===syncId){member=r.user;show()}}).catch(()=>{if(id===syncId){member=null;show()}})
  ]);
 }
 showFilters();show();
 document.addEventListener('ath-language',()=>{showFilters();show()});
 window.addEventListener('pageshow',sync);
 window.addEventListener('pagehide',()=>{syncId++;requestId++;member=null;reviewNotice(null)});
 setInterval(async()=>{
  if(!member||document.hidden)return;
  const current=syncId;
  try{
   const {user}=await read('session');
   if(current===syncId){member=user;show()}
  }catch{}
 },90000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
})();
