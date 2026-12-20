/* Community routes are links. Nothing is submitted by opening a link. */
(()=>{
 'use strict';
 const {el,link,icon,tr:t,read,api,studio,examples,kindNames,kindName,avatar,author,colors,tile,image,project}=window.athShelf;
 const looks=window.athUiPost,uiSpec=window.ATHTheme;
 const $=id=>document.getElementById(id),screen=$('screen'),prefix='ath.work.transfer.';
 const langKey='athumbnail.site.language';
 const nID=/^[1-9][0-9]{0,14}$/,transferred=/^submit\/([0-9]{13}-[a-f0-9-]{36})$/;
 const group=(tag,cls,...children)=>{const e=el(tag,cls);e.append(...children.filter(x=>x!=null));return e};
 const row=(cls,...children)=>group('div',cls,...children);
 const desc=(...words)=>el('p','subtle',t(...words));
 let session={configured:false,user:null},online=false,run=0,toastTimer,formChanged=false;
 const names=()=>({
  featured:t('精选作品','Featured'),latest:t('最新发布','Latest'),popular:t('热门作品','Popular'),
  workshop:t('创意工坊','Workshop'),projects:t('共享工程','Projects'),examples:t('官方示例','Samples'),
  mine:t('我的稿件','My posts'),saved:t('我的收藏','Saved'),following:t('我的关注','Following'),
  review:t('待审核','Review queue'),reports:t('举报管理','Reports'),creator:t('创作者','Creator'),
  picks:t('精选管理','Featured'),published:t('已发布','Published')
 });
 const stages=()=>({draft:t('草稿','Draft'),pending:t('审核中','In review'),published:t('已发布','Published'),returned:t('已退回','Returned')});
 const versioned=(p,action,data={})=>write('posts/'+p.id+'/action',{version:p.version,action,...data});
 const write=(path,data)=>read(path,data,session.csrf);
 const isEN=()=>document.documentElement.lang==='en';
 const when=seconds=>new Date(seconds*1000).toLocaleDateString(isEN()?'en':'zh-CN',{year:'numeric',month:'short',day:'numeric'});
 const queues=['review','reports','picks','published'];
 const privateRoute=route=>['me','mine','saved','following','submit','edit','settings','report',...queues].includes(route);
 const owner=()=>session.user?.official===true;
 const opBadge=()=>row('op-badge',icon('badge'),el('span','','OP'),t('管理员','Admin'));
 function message(e){
  const values={
   auth:['登录状态已过期，请重新登录。','Please sign in again.'],blocked:['此账号暂时不能投稿或互动。','This account is restricted.'],
   csrf:['登录状态已变化，请刷新后再试。','Your session has changed. Reload before trying again.'],
   missing:['这件作品尚未公开或已撤回。','This entry is private or has been withdrawn.'],
   forbidden:['当前账号没有此权限。','This account does not have access.'],
   size:['原图需在 32 MB、5000 万像素以内，投稿包不超过 2.25 MB。','Choose an image up to 32 MB and 50 MP, or a package up to 2.25 MB.'],
   chooseImage:['请选择一张本地图片，也可以直接拖放或粘贴。','Choose, drop or paste an image.'],
   oneFile:['一次只能发一张图片或一份投稿包。','Choose one image or one package at a time.'],
   attach:['请导入素材包或粘贴投稿码。只想分享图片？切换到「发作品」。','Import a resource package or paste a code. For artwork only, choose Post an image.'],
   recipe:['投稿码与分类不符，或含有无法公开的资源。请从工坊重新生成。','This code does not match the category or contains private assets. Rebuild it in Workshop.'],
   image:['请使用 PNG、JPG 或 WebP 图片，最短边至少 32 像素。','Choose a PNG, JPEG or WebP at least 32 pixels on each side.'],
   duplicate:['这件作品已保存，请在「我的稿件」里修改。','This entry is already saved. Edit it in My posts.'],
   limit:['已达到操作次数上限，请稍后再试。','Action limit reached. Please try again later.'],
   consent:['请先确认作品和素材的分享权限。','Confirm you have permission to share the artwork and assets.'],
   withdraw:['已提交的稿件需要先撤回才能编辑。','Withdraw the submission to edit it.'],
   changed:['稿件有新版本，请刷新后查看。','This post has changed. Reload to see the new version.'],
   reserved:['请换一个昵称，避免与官方账号混淆。','Choose a different name to avoid impersonating the project team.'],
   invalid:['请检查名称、分类和文字长度。','Check the name, category and text lengths.'],
   setup:['社区登录尚未开放。你仍可以查看作品、下载工程和套用素材。','Sign-in is not open yet. You can still explore, download and use projects.'],
   owner:['只有项目所属的 GitHub 账号可以完成初始化。','Only the project owner can finish setup.'],
   state:['授权页面已过期，请用同一浏览器重新登录。','Authorization expired. Sign in again in the same browser.'],
   denied:['未取得 GitHub 授权。','GitHub authorization was not granted.'],
   provider:['暂时无法连接 GitHub，请稍后再试。','GitHub could not be reached. Try again later.'],
   offline:['社区服务暂时不可用，可以先浏览官方示例。','The community is offline. Sample projects are still available.'],
   transfer:['投稿包已过期或格式有误。请重新选择编辑器保存的 .atwork.json 文件。','Transfer expired or invalid. Select the .atwork.json file saved by the editor.'],
   permissions:['GitHub 应用权限与预期不符。','Unexpected GitHub App permissions.']
  };
  return t(...(Object.hasOwn(values,e?.code)?values[e.code]:['暂时无法完成操作，请稍后重试。','Could not complete the request. Please try again.']));
 }
 const problem=code=>Object.assign(new Error(code),{code});
 function toast(text,bad=false){
  clearTimeout(toastTimer);const box=$('toast');box.hidden=false;box.className=bad?'bad':'';
  box.textContent=text;toastTimer=setTimeout(()=>{box.hidden=true},bad?6100:3400);
 }
 const announce=(e)=>{if(e?.code==='auth'){session.user=null;navigation()}toast(message(e),true)};
 function action(label,callback,cls='btn',glyph){
  const b=el('button',cls);b.type='button';
  if(glyph)b.append(icon(glyph));b.append(el('span','',label));
  b.addEventListener('click',async()=>{
   if(b.disabled)return;b.disabled=true;
   try{await callback(b)}catch(e){announce(e)}finally{b.disabled=false}
  });
  return b;
 }
 function goto(path,replace=false){
  if(location.hash==='#'+path||replace){history.replaceState(null,'','#'+path);render()}
  else location.hash=path;
 }
 const tagLink=(name,to,cls='btn border',glyph)=>{const a=link(null,to,cls);if(glyph)a.append(icon(glyph));a.append(el('span','',name));return a};
 const editor=(label,hash='',cls='btn')=>{
  const a=tagLink(label,'../editor/'+(hash?'#'+hash:''),cls,'external');
  a.target='_blank';a.rel='noopener';return a;
 };
 const input=(name,max,initial='',tag='input')=>{
  const field=el(tag);field.name=name;field.maxLength=max;field.value=initial;return field;
 };
 function select(name,items,selected=''){
  const node=el('select');node.name=name;
  for(const [key,title] of Object.entries(items)){
   const opt=el('option','',title);opt.value=key;node.append(opt);
  }
  node.value=selected;return node;
 }
 const labelled=(text,field)=>group('label','field',el('span','field-title',text),field);
 const tick=label=>{
  const field=el('input');field.type='checkbox';return {field,node:group('label','tick',field,el('span','',label))};
 };
 function confirmBox(title,detail,accept,reason=false){
  return new Promise(resolve=>{
   const dlg=$('ask'),heading=el('h2','',title);heading.id='ask-title';
   const note=input('reason',240,'','textarea');note.rows=4;
   const form=el('form','compact');form.method='dialog';form.append(heading,el('p','subtle',detail));
   if(reason){note.required=true;form.append(labelled(t('说明','Reason'),note))}
   const ok=el('button','btn primary',accept);ok.type='submit';
   form.append(row('buttons',action(t('取消','Cancel'),()=>dlg.close(),'btn border'),ok));
   let value=null;
   form.onsubmit=e=>{e.preventDefault();if(reason&&!note.value.trim()){note.focus();return}value=reason?note.value.trim():true;dlg.close()};
   dlg.onclose=()=>resolve(value);
   dlg.replaceChildren(form);dlg.showModal();if(reason)note.focus();
  });
 }
 function heading(value){
  document.title=value+' · AThumbNail';return el('h1','',value);
 }
 function navigation(){
  const part=location.hash.slice(1).split(/[?/]/)[0]||'featured';
  $('routes').replaceChildren(...['featured','workshop','projects','examples'].map(k=>{
   const a=link(names()[k],'#'+k);if(part===k||(k==='featured'&&['latest','popular','post'].includes(part)))a.setAttribute('aria-current','page');return a;
  }));
  $('routes').setAttribute('aria-label',t('社区','Community'));
  $('post-new').lastElementChild.textContent=t('投稿','Submit');
  const account=$('account'),user=session.user;
  account.href=user?'#me':'#login';account.replaceChildren(user?avatar(user):icon('users'),el('span','',user?user.name:t('登录','Sign in')));
  account.title=user?t('我的主页','My page'):t('登录','Sign in');
  account.setAttribute('aria-label',user?user.name+' · '+account.title:account.title);
  $('lang').lastElementChild.textContent=isEN()?'中文':'EN';
  $('lang').setAttribute('aria-label',t('Switch to English','切换到中文'));
  $('footer').replaceChildren(tagLink(t('返回官网','AThumbNail home'),'../','text-link','back'),
   tagLink(t('社区规则与隐私','Community rules & privacy'),'#rules','text-link'),
   editor(t('在线编辑','Web editor'),'','text-link'));
 }
 function prompt(title,detail,...buttons){
  const img=el('img','');img.src='../icon.svg';img.alt='';img.width=54;img.height=54;
  screen.replaceChildren(row('signcard',img,heading(title),el('p','subtle',detail),row('buttons',...buttons)));
 }
 async function signIn(next){
  const login=await read('login',{next:next.match(/^[a-zA-Z0-9/_-]{1,90}$/)?next:'me'});
  const url=new URL(login.url);
  if(url.origin!=='https://github.com'||url.pathname!=='/login/oauth/authorize')throw problem('provider');
  location.assign(url.href);
 }
 function login(next='me',error=null){
  if(!online||!session.configured){
   prompt(t('使用 GitHub 登录','Sign in with GitHub'),message({code:online?'setup':'offline'}),
    tagLink(t('浏览作品','Explore work'),'#featured','btn'),action(t('重新检查','Check again'),()=>refresh(),'btn border'));return;
  }
  const detail=error?message({code:error}):t('首次授权会用你的 GitHub ID 创建社区账号，用户名会显示在个人主页。只读取公开身份。','Your GitHub ID identifies your account. Your public GitHub login appears on your profile. No repository access is requested.');
  const submit=next==='submit'&&!error;
  prompt(submit?t('登录后投稿','Sign in to post'):t('登录创作社区','Sign in to the community'),submit?
   t('登录后可直接选本地图片或粘贴截图。首次授权会用 GitHub 公开身份创建账号。','Choose a local image or paste a screenshot after signing in. Your public GitHub identity creates your community profile.'):detail,
   action(t('使用 GitHub 继续','Continue with GitHub'),()=>signIn(next),'btn','git'),tagLink(t('先看看','Browse first'),'#featured','btn border'));
  screen.firstChild.append(tagLink(t('社区规则与隐私','Community rules & privacy'),'#rules','text-link'));
 }
 function setup(){
  if(!online)return login();
  if(session.configured){
   prompt(t('GitHub 登录已开启','GitHub sign-in is ready'),t('可以用 GitHub 账号登录，完成个人主页设置。','Sign in with GitHub to set up your profile.'),tagLink(t('继续','Continue'),'#me','btn'));return;
  }
  prompt(t('开通社区登录','Enable community sign-in'),t('仅限 Goatamos-oss。确认后会在 GitHub 创建 AThumbNail Creators 应用。只使用公开身份，不申请仓库读写权限。密钥由 GitHub 直接交给服务器。','For Goatamos-oss only. Confirm the AThumbNail Creators app on GitHub. It uses public identity only. GitHub delivers its credentials directly to the server.'),
   action(t('在 GitHub 上确认','Confirm on GitHub'),async()=>{
    const registration=await read('setup',{}),url=new URL(registration.url);
    const m=registration.manifest,root='https://amosgame.com/athumbnail/',callback=root+'api/community/';
    if(url.origin!=='https://github.com'||url.pathname!=='/settings/apps/new'||!url.searchParams.get('state')||
       m?.url!==root+'community/'||m.redirect_url!==callback+'registered'||m.callback_urls?.length!==1||
       m.callback_urls[0]!==callback+'callback')throw problem('provider');
    // 0.6.14 servers sent only active:false. GitHub also validates the hook URL.
    m.hook_attributes={url:callback+'webhook',active:false};
    m.default_permissions={};m.default_events=[];
    const form=el('form');form.method='POST';form.action=url.href;
    const field=el('input');field.type='hidden';field.name='manifest';field.value=JSON.stringify(registration.manifest);
    form.append(field);document.body.append(form);form.submit();
   },'btn','git'));
 }
 function rules(){
  const content=[
   [t('界面主题','UI themes'),t('主题以配色示意图和一行主题参数投稿。审核通过后其他人可以下载和套用。不会读取桌面截图、工程或字体文件。','A theme post contains a palette card and one line of settings. Others can download and use approved themes. No screen capture, project data or font files are included.')],
   [t('投稿与审核','Submissions'),t('只投稿你有权分享的作品。请勿上传私人信息、恶意文件、冒用署名或骚扰内容。提交审核的稿件只对作者与审核员可见。公开后可随时撤回，已下载的副本无法收回。','Share only work you have permission to publish. Keep private information, harmful files, impersonation and harassment out of submissions. Until approval, only you and the reviewer can see a submission. You can withdraw it at any time, though downloaded copies will remain.')],
   [t('工程与署名','Projects and credit'),t('附带投稿码即允许他人在 AThumbNail 中下载和套用这份素材。二次投稿请注明原作者。商用、转售或站外分发需另行确认素材授权。','A shared code lets others download and use that resource in AThumbNail. Credit the original creator when submitting a remix. Ask the rightsholder about commercial use, resale or redistribution.')],
   [t('账号和数据','Accounts and data'),t('GitHub 的数字 ID 对应一个社区账号。登录名、昵称、简介和已发布稿件公开。收藏、草稿和举报说明不对外展示。登录 Cookie 有效期为 7 天，可以在个人页退出。','Each numeric GitHub ID maps to one account. Your login, display name, bio and published posts are public. Saved items, drafts and report details are private. Session cookies last seven days. Sign out from your profile.')],
   [t('文件范围','What gets uploaded'),t('点击保存草稿或提交审核时，社区会接收表单内容、预览图和你勾选分享的投稿码。存档、工程目录和 GitHub 密码不会一并上传。','Saving a draft or submitting for review sends the form, preview image, and any code you choose to share. It does not send your world, project folder or GitHub password.')],
   [t('举报','Reporting'),t('如有侵权或违规，打开作品点「举报」。请说明具体问题并提供公开来源，避免填写联系方式。','Report infringements or other issues from the entry page. Include relevant public sources and omit personal contact details.')]
  ];
  const box=row('editorial',heading(t('社区规则与隐私','Community rules & privacy')));
  for(const [title,detail] of content)box.append(el('h2','',title),el('p','',detail));
  screen.replaceChildren(box);
 }

 const builtins=()=>examples().concat(window.athShelf.starterKit());
 function filterExamples(feed,query){
  if(!['examples','workshop','creator'].includes(feed))return [];
  const match=(query.q||'').toLowerCase().split(/\s+/).filter(Boolean);
  return builtins().filter(x=>(feed!=='workshop'||x.kind!=='cover')&&
   (feed!=='examples'||x.project)&&(!query.kind||query.kind===x.kind)&&
   match.every(term=>(x.title+' '+x.caption+' '+x.keywords+' '+kindName(x.kind)+' '+x.author.name).toLowerCase().includes(term)));
 }
 function tabbar(entries,active,cls='tabs'){
  const bar=el('nav',cls);
  for(const [key,label] of entries){
   const a=link(label,'#'+key);
   if(key===active)a.setAttribute('aria-current','page');bar.append(a);
  }
  return bar;
 }
 function personalNav(active){
  const routes=['me','mine','saved','following','settings'];
  const table={...names(),me:t('个人主页','Profile'),settings:t('编辑资料','Settings')};
  const nav=tabbar(routes.map(k=>[k,table[k]]),active,'tabs personal');
  if(owner()){
   const admin=tagLink(t('管理中心','Moderation'),'#review','moderation','badge');
   if(queues.includes(active))admin.setAttribute('aria-current','page');
   nav.append(admin);
  }
  return nav;
 }
 function pagination(path,query,current,total,size){
  const pages=Math.ceil(total/size),both=row('pages');
  const next=delta=>'#'+path+'?'+new URLSearchParams({...query,page:current+delta});
  if(current>1)both.append(tagLink(t('上一页','Previous'),next(-1),'btn border small','back'));
  if(pages>1)both.append(el('span','subtle',current+' / '+pages));
  if(current<pages)both.append(tagLink(t('下一页','Next'),next(1),'btn border small','next'));
  return both;
 }
 async function gallery(ctx,mode,creator){
  const feed=creator?'creator':mode,query=ctx.query,path=ctx.path;
  const size=18,page=Math.max(1,Math.min(9999,parseInt(query.page,10)||1));
  const moderating=queues.includes(feed),mine=moderating||['mine','following','saved'].includes(feed),title=names()[feed];
  const explore=['featured','latest','popular'].includes(feed);
  const themes=feed==='workshop'&&query.kind==='ui';
  const container=el('section','explore'),loading=el('p','loading',t('正在加载…','Loading…'));
  if(!creator){
   if(mine)container.append(personalNav(feed));
   const top=row(mine?'compact-heading':'collection-heading',heading(moderating?t('管理中心','Moderation'):title));
   if(moderating)top.append(opBadge());
   if(!mine)top.append(themes?editor(t('设计主题','Design a theme'),'appearance'):
    feed==='workshop'||feed==='examples'?editor(t('在编辑器中制作','Create in editor')):
    tagLink(t('投稿作品','Submit work'),'#submit','btn primary','plus'));
   container.append(top);
  }
  const search=el('form','search-form'),choices=row('search-row');
  const q=input('q',64,query.q||'');q.type='search';q.placeholder=feed==='examples'?t('搜示例或效果','Search samples or effects'):t('搜作品、标签或作者','Search titles, tags or creators');
  q.setAttribute('aria-label',q.placeholder);q.autocomplete='off';
  const searchLabel=group('label','finder',icon('search'),q);
  const submit=el('button','small-search',t('搜索','Search'));submit.type='submit';
  const more=el('div','refine');
  const types=Object.keys(kindNames).filter(k=>feed!=='workshop'||k!=='cover');
  if(feed==='workshop')types.push('ui');
  const displayType=k=>k==='ui'?t('界面主题','UI themes'):kindName(k);
  const filter=select('kind',{'':t('全部分类','All types'),...Object.fromEntries(types.map(k=>[k,displayType(k)]))},query.kind||'');
  const state=select('state',{'':t('全部状态','All statuses'),...stages()},query.state||'');
  filter.setAttribute('aria-label',t('按分类筛选','Category'));state.setAttribute('aria-label',t('按状态筛选','Status'));
  if(feed==='mine')more.append(state);
  if(!['projects','workshop','examples'].includes(feed))more.append(filter);
  const apply=()=>{
   const params=new URLSearchParams();
   if(q.value.trim())params.set('q',q.value.trim());
   if(filter.value&&feed!=='projects')params.set('kind',filter.value);
   if(state.value&&feed==='mine')params.set('state',state.value);
   const target=path+(params.size?'?'+params:'');
   goto(target);
  };
  filter.onchange=state.onchange=apply;q.onsearch=()=>{if(!q.value&&query.q)apply()};
  search.onsubmit=e=>{e.preventDefault();apply()};
  if(explore){
   const tabs=['featured','latest','popular'];
   choices.append(tabbar(tabs.map(k=>[k,names()[k]]),feed));
  }
  if(moderating)choices.append(tabbar(queues.map(k=>[k,names()[k]]),feed,'tabs queues'));
  search.append(more,searchLabel,submit);choices.append(search);
  if(creator?.posts!==0||query.q||query.kind)container.append(choices);
  if(feed==='workshop'){
   const chips=row('types');
   for(const k of ['',...types]){
    const a=action(k?displayType(k):t('全部','All'),()=>{filter.value=k;apply()},'chip');
    if(k==='ui')a.id='ui-collection';
    a.setAttribute('aria-pressed',String(k===filter.value));chips.append(a);
   }
   container.append(chips);
  }
  if(query.q)container.append(tagLink(t('清除搜索','Clear search'),'#'+path+(themes?'?kind=ui':''),'text-link clear-filter','close'));
  container.append(loading);
  if(creator)screen.append(container);else screen.replaceChildren(container);
  const local=creator?.id==='studio'||feed==='examples';
  let result={items:[],total:0},offline=false;
  const seed=!themes&&(local||page===1)&&(!creator||local)?filterExamples(feed,query):[];
  if(!local){
   const opts={feed:creator||feed==='published'?'latest':feed==='picks'?'featured':feed,page,size};
   if(creator)opts.creator=creator.id;
   if(query.q)opts.q=query.q;
   if(filter.value)opts.kind=filter.value;
   // Only public artwork. Validate the full recipe before offering a download.
   if(themes){
    opts.kind='cover';opts.feed='latest';
    opts.q=(uiSpec.prefix+' '+(query.q||'')).trim().slice(0,64);
   }
   if(state.value&&feed==='mine')opts.state=state.value;
   try{result=await read('posts?'+new URLSearchParams(opts))}
   catch(e){
    if(mine||creator||e.status)throw e;
    offline=true;
   }
  }
  if(!ctx.active())return;
  loading.remove();
  if(moderating){
   const count=el('span','queue-total',result.total);
   choices.querySelector('.queues [aria-current]').append(count);
  }
  if(offline)container.append(el('p','warn',message({code:'offline'})));
  if(themes){
   result.items=result.items.filter(post=>looks.extract(post).theme);
   container.append(desc('在编辑器的「外观」里搭配颜色和字体，点「分享主题」投稿。','Open Appearance in the editor, choose colors and a font, then select Share theme.'));
  }
  const filled=seed.length&&result.items.length>0;
  if(result.items.length)container.append(row('work-grid',...result.items.map(tile)));
  if(filled)container.append(el('h2','subheading',t('官方素材','Starter assets')));
  if(seed.length)container.append(row('work-grid samples',...seed.map(tile)));
  const presets=themes&&page===1?looks.matches(query.q):[];
  if(presets.length){
   const shelf=row('ui-samples');
   for(const name of presets){
    const theme=uiSpec.preset(name),thumb=el('img'),entry=editor(looks.name(theme),'look-'+name,'ui-try');
    thumb.loading='lazy';thumb.alt='';thumb.src=name==='studio'?'../editor.png':'../art/ui-'+name+'.webp';
    entry.prepend(thumb);
    shelf.append(row('ui-choice',entry,looks.jsonLink(theme)));
   }
   container.append(el('h2','subheading',t('内置风格与配色','Built-in looks')),shelf);
  }else if(!seed.length&&!result.items.length){
   const empty=query.q||filter.value||state.value;
   const cta=empty?tagLink(t('清除筛选','Clear filters'),'#'+path):
    feed==='mine'||(creator&&creator.id===session.user?.id)?tagLink(t('投稿','Submit'),'#submit','btn','plus'):
    feed==='picks'?tagLink(t('从已发布作品中挑选','Choose from published work'),'#published'):
    creator||moderating?null:explore||feed==='projects'?tagLink(t('浏览官方示例','Browse sample projects'),'#examples'):
    tagLink(t('浏览工坊','Visit workshop'),'#workshop');
   container.append(row('empty',el('h2','',empty?t('没有匹配的作品','No results'):feed==='reports'?t('暂无待处理举报','No open reports'):feed==='review'?t('暂无待审稿件','No posts awaiting review'):t('这里还没有作品','No posts yet')),cta));
  }
  if(!local)container.append(pagination(path,query,page,result.total,size));
 }
 async function profilePage(ctx,uid){
  const personal=!uid,studioPage=uid==='studio',user=personal?session.user.id:uid;
  if(!studioPage&&!nID.test(user))throw problem('missing');
  const info=studioPage?{...studio,bio:t('可直接打开的官方示例与素材。','Editable examples from AThumbNail.'),projects:examples().length,posts:builtins().length}:
   await read('creators/'+user);
  if(!ctx.active())return;
  const mine=info.id===session.user?.id;
  const handle=link('@'+info.login,'https://github.com/'+encodeURIComponent(info.login),'subtle');
  handle.target='_blank';handle.rel='noopener noreferrer';
  const who=row('intro',row('name',heading(info.name),studioPage?icon('badge'):info.official===true?opBadge():null),handle);
  if(info.bio)who.append(el('p','bio',info.bio));
  const stats=row('stats');
  for(const [count,label] of [[info.posts,t('作品','Posts')],[info.projects,t('工程','Projects')],[info.featured,t('精选','Featured')],[info.followers,t('关注者','Followers')]]){
   if(count!=null)stats.append(group('span','',el('b','',count),label));
  }
  who.append(stats);
  const side=row('buttons');
  if(mine)side.append(tagLink(t('编辑资料','Edit profile'),'#settings','btn border','edit'));
  else if(!studioPage){
   const follow=action(info.following?t('取消关注','Unfollow'):t('关注','Follow'),async()=>{
    if(!session.user)return login(ctx.path);
    await write('creators/'+info.id+'/follow',{on:!info.following});if(ctx.active())await render();
   },info.following?'btn border':'btn',info.following?'check':'plus');
   side.append(follow);
  }
  if(personal)side.append(action(t('退出登录','Sign out'),async()=>{
   await write('logout',{});session={configured:true,user:null};discard();goto('featured');
  },'text-link'));
  screen.replaceChildren(row('profile',avatar(info),who,side));
  if(mine)screen.append(personalNav('me'));
  await gallery(ctx,'creator',info);
 }
 function settings(ctx){
  const user=session.user,form=el('form','compact profile-edit');
  const name=input('name',39,user.name),about=input('bio',140,user.bio,'textarea');about.rows=4;
  const choices=group('fieldset','color-choices',el('legend','field-title',t('头像颜色','Avatar color')));
  let color=user.color;
  const preview=avatar(user);
  for(const key of Object.keys(colors)){
   const a=action(t('选择','Choose')+' '+key,()=>{
    color=key;preview.style.backgroundColor=colors[key];
    for(const other of choices.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===a));
   },'swatch');
   a.style.backgroundColor=colors[key];a.setAttribute('aria-label',a.textContent);a.setAttribute('aria-pressed',String(color===key));a.replaceChildren(icon('check'));choices.append(a);
  }
  name.oninput=()=>{preview.textContent=Array.from(name.value.trim()||user.login)[0].toUpperCase()};
  const save=el('button','btn',t('保存资料','Save profile'));save.type='submit';
  form.append(row('name',preview,heading(t('编辑资料','Edit profile'))),desc('公开的 GitHub 登录名为 @'+user.login,'Your public GitHub login is @'+user.login),
   labelled(t('昵称','Display name'),name),labelled(t('简介','Bio'),about),choices,row('buttons',save,tagLink(t('取消','Cancel'),'#me','btn border')));
  form.onsubmit=async e=>{
   e.preventDefault();if(save.disabled)return;save.disabled=true;
   try{const updated=await write('profile',{name:name.value,bio:about.value,color});
    Object.assign(session.user,updated);if(ctx.active()){toast(t('已更新资料','Profile saved'));goto('me')}}
   catch(e){announce(e)}finally{save.disabled=false}
  };
  screen.replaceChildren(personalNav('settings'),form);
 }

 async function fetchPost(id){
  const example=builtins().find(p=>p.id===id);
  if(example)return example;
  if(!nID.test(id))throw problem('missing');
  return read('posts/'+id);
 }
 function download(title,href,file){
  const a=tagLink(title,href,'btn border','down');a.download=file;
  a.onclick=async e=>{
   e.preventDefault();
   if(a.getAttribute('aria-busy')==='true')return;
   a.setAttribute('aria-busy','true');
   try{
    const response=await fetch(href,{credentials:'same-origin',redirect:'error',cache:'no-store'});
    if(!response.ok)throw problem(response.status===404?'missing':'offline');
    const data=await response.blob();
    if(!data.size||data.size>5*1024*1024)throw problem('size');
    const text=await data.text();
    if(file.endsWith('.athumb')){
     if(!JSON.parse(text)?.project)throw problem('recipe');
    }else safeCode(text.trim());
    const url=URL.createObjectURL(data),local=link('',url);
    local.download=file;document.body.append(local);local.click();local.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
   }catch(e){announce(e)}finally{a.removeAttribute('aria-busy')}
  };
  return a;
 }
 const copy=async value=>{
  if(navigator.clipboard?.writeText){
   try{await navigator.clipboard.writeText(value);toast(t('已复制','Copied'));return}catch{}
  }
  const field=el('textarea');field.readOnly=true;field.value=value;field.rows=4;
  const dlg=$('ask'),title=el('h2','',t('手动复制','Copy manually'));title.id='ask-title';dlg.onclose=null;
  dlg.replaceChildren(row('compact',title,field,action(t('完成','Done'),()=>dlg.close())));
  dlg.showModal();field.select();
 };
 function attachments(post){
  const p=post,box=row('attachments');
  const publicPost=p.state==='published';
  if(p.project){
   if(publicPost)box.append(editor(t('打开工程','Open project'),(p.example?'project-':'post-')+p.id));
   box.append(download(t('下载工程','Project file'),project(p),'AThumbNail-'+p.id+'.athumb'));
  }else if(p.example||p.code){
   if(publicPost)box.append(editor(t('预览并套用','Preview in editor'),p.example?p.id:'post-'+p.id));
   const source=p.example?'../projects/'+p.id+'.atw':api+'posts/'+p.id+'/recipe?v='+p.version;
   box.append(download(t('下载投稿码','Download code'),source,p.id+'.atw'));
  }
  if(p.code||p.example&&!p.project){
   box.append(action(t('复制投稿码','Copy code'),async()=>{
    let code=p.code;
    if(!code){
     const res=await fetch('../projects/'+p.id+'.atw',{credentials:'omit',redirect:'error'});
     if(!res.ok)throw problem('missing');
     code=(await res.text()).trim();
    }
    await copy(safeCode(code));
   },'btn soft','copy'));
  }
  return box.childElementCount?box:null;
 }
 function social(ctx,p){
  const items=row('buttons reactions');
  function toggle(key,field,glyph,label){
   const b=action('',async()=>{
    if(!session.user)return login(ctx.path);
    const {liked,likes,saved}=await versioned(p,key,{on:!p[field]});
    Object.assign(p,{liked,likes,saved});draw();
   },'btn soft',glyph);
   function draw(){
    b.lastElementChild.textContent=label();
    b.setAttribute('aria-pressed',String(p[field]));
   }
   draw();items.append(b);
  }
  toggle('like','liked','like',()=>(p.liked?t('已赞','Liked'):t('点赞','Like'))+' '+p.likes);
  toggle('save','saved','save',()=>p.saved?t('已收藏','Saved'):t('收藏','Save'));
  items.append(action(t('分享','Share'),()=>copy(location.href.split('#')[0]+'#post/'+p.id),'btn soft','copy'));
  return items;
 }
 function manage(ctx,p){
  const editable=p.author.id===session.user?.id;
  const panel=el('section','manage'),tools=row('buttons');
  const op=(title,key,detail,reason=false,cls='btn border')=>action(title,async()=>{
   const ok=await confirmBox(title,detail,title,reason);
   if(!ok||!ctx.active())return;
   const result=await versioned(p,key,reason?{reason:ok}:key==='submit'?{consent:true}:{});
   if(!ctx.active())return;
   if(result.removed)goto('mine',true);
   else if(result.returned)goto(p.state==='published'?'reports':'review',true);
   else if(['publish','pick'].includes(key))goto('review',true);
   else await render();
   toast(t('已更新','Updated'));
  },cls);
  if(editable){
   if(p.note)panel.append(row('notice',el('b','',t('审核说明','Review note')),el('p','',p.note)));
   if(['draft','returned'].includes(p.state)){
    tools.append(tagLink(t('编辑稿件','Edit post'),'#edit/'+p.id,'btn border','edit'),
     op(t('提交审核','Submit for review'),'submit',t('确认你有权公开本次投稿的内容，审核通过后将展示在社区。','Confirm you have permission to share these materials. They will be public after approval.'),false,'btn'));
   }else{
    tools.append(op(t('撤回','Withdraw'),'withdraw',t('将稿件移回草稿箱。已公开的链接会失效。','Move this post back to drafts. Public links to it will stop working.')));
   }
   tools.append(op(t('删除稿件','Delete post'),'delete',t('将永久删除「'+p.title+'」和附件，无法撤销。','Permanently delete “'+p.title+'” and its attachments? You cannot undo this.'),false,'btn danger'));
   panel.append(el('h2','',t('管理稿件','Manage submission')),tools);
  }
  if(owner()&&['pending','published'].includes(p.state)){
   const review=row('buttons');
   panel.append(el('h2','',t('审核','Review')));
   if(p.reports?.length){
    panel.append(group('details','reports',el('summary','',t('举报说明','Reports')+' · '+p.reports.length),...p.reports.map(r=>el('p','',r))));
    if(p.state==='published')review.append(op(t('忽略举报','Dismiss reports'),'dismiss',t('清空本次举报并保留作品。','Remove these reports and keep the post.')));
   }
   const premise=t('已核对署名、预览及可下载的内容。','I have checked the attribution, preview, and any attachments.');
   if(p.state==='pending')review.append(op(t('通过','Publish'),'publish',premise,false,'btn'),op(t('通过并精选','Publish & feature'),'pick',premise));
   else review.append(p.featured?
    op(t('移出精选','Unfeature'),'unfeature',t('作品仍会公开。','The entry will still be public.')):
    op(t('加入精选','Feature'),'feature',t('这件作品将出现在官网精选栏目。','Feature this entry in the homepage gallery.')));
   review.append(op(t('退回作者','Return to author'),'return',t('稿件将停止展示。作者会看到以下说明。','This entry will be hidden. The author will receive the note below.'),true,'btn danger'));
   panel.append(review);
  }
  return panel.childElementCount?panel:null;
 }
 async function detail(ctx,id,report=false){
  const p=await fetchPost(id);
  if(!ctx.active())return;
  if(report){
   if(p.example||p.state!=='published')throw problem('missing');
   const reason=input('reason',240,'','textarea');reason.rows=5;reason.required=true;
   const send=el('button','btn',t('提交举报','Send report'));send.type='submit';
   const form=group('form','compact report-form',heading(t('举报','Report')),tile(p),labelled(t('说明具体问题或公开来源','Issue or public source'),reason),
    desc('只有审核员能看到说明。请勿填写个人联系方式。','Only moderators can see this report. Omit personal contact details.'),
    row('buttons',send,tagLink(t('取消','Cancel'),'#post/'+p.id)));
   form.onsubmit=async e=>{
    e.preventDefault();if(send.disabled||!reason.value.trim())return;send.disabled=true;
    try{await versioned(p,'report',{reason:reason.value.trim()});if(ctx.active()){toast(t('已提交给审核员','Report sent'));goto('post/'+id,true)}}
    catch(error){announce(error)}finally{send.disabled=false}
   };
   screen.replaceChildren(form);return;
  }
  const lead=el('img');lead.src=image(p);lead.alt=p.title;
  const {theme,text}=looks.extract(p);
  const published=p.state==='published',view=theme?'workshop':p.project?'projects':p.kind==='cover'?'latest':'workshop';
  const entry=published?(p.example&&view!=='workshop'?'examples':view):p.author.id===session.user?.id?'mine':'review';
  const info=row('post-info',row('kicker',
   el('span','',p.example?t('官方示例','Sample project'):published?(p.featured?t('精选','Featured'):theme?t('界面主题','UI theme'):kindName(p.kind)):stages()[p.state]),
   p.example?null:el('time','subtle',when(p.published||p.updated))),heading(p.title),author(p.author));
  if(text)info.append(el('p','caption',text));
  if(theme)info.append(looks.details(theme,true));
  if(p.source)info.append(tagLink(t('源自 · ','Based on · ')+p.source.title,'#post/'+p.source.id,'text-link','layers'));
  if(p.tags.length)info.append(row('tag-list',...p.tags.map(word=>link('#'+word,'#latest?q='+encodeURIComponent(word)))));
  const files=attachments(p);if(files)info.append(files);
  if(published&&!p.example)info.append(social(ctx,p));
  else if(p.example)info.append(action(t('复制分享链接','Copy link'),()=>copy(location.href.split('#')[0]+'#post/'+id),'text-link','copy'));
  if(published&&!p.example){
   const extras=row('buttons');
   if(p.code)extras.append(tagLink(t('投稿衍生作品','Submit a remix'),'#submit/from/'+id,'text-link','plus'));
   extras.append(tagLink(t('举报','Report'),'#report/'+id,'text-link','flag'));
   info.append(extras);
  }
  screen.replaceChildren(tagLink(names()[entry],'#'+entry+(theme&&published?'?kind=ui':''),'text-link crumb','back'),row('post',row('viewer',lead),info));
  if(!p.example){
   const controls=manage(ctx,p);if(controls)screen.append(controls);
  }
 }

 const draftKey='ath.community.draft';
 function safeCode(code){
  if(typeof code!=='string'||code.length>61030||!/^ATW1:[1-9][0-9]{1,5}:[a-f0-9]{8}:[A-Za-z0-9_-]+$/.test(code))throw problem('recipe');
  return code;
 }
 function validatePack(text){
  if(typeof text!=='string'||text.length>2359296)throw problem('transfer');
  let pack;
  try{pack=JSON.parse(text)}catch{throw problem('transfer')}
  if(pack?.format!=='athumbnail-submission'||pack.version!==1||!Object.hasOwn(kindNames,pack.kind)||(pack.kind==='cover'&&(pack.code??'')!=='')||
     typeof pack.title!=='string'||typeof pack.caption!=='string'||typeof pack.image!=='string'||
     !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(pack.image)||pack.image.length>2097174)throw problem('transfer');
  return {title:pack.title.slice(0,48),caption:pack.caption.slice(0,500),kind:pack.kind,image:pack.image,code:pack.kind==='cover'?'':safeCode(pack.code)};
 }
 function discard(){try{sessionStorage.removeItem(draftKey)}catch{}}
 function transfer(id){
  try{
   const now=Date.now(),stamp=+id.split('-')[0];
   const key=prefix+id,raw=localStorage.getItem(key);
   localStorage.removeItem(key);discard();
   if(!raw||stamp>now+30000||now-stamp>900000)throw problem('transfer');
   validatePack(raw);
   sessionStorage.setItem(draftKey,JSON.stringify({deadline:stamp+900000,raw}));
  }catch{throw problem('transfer')}
 }
 function recall(){
  try{
   const draft=JSON.parse(sessionStorage.getItem(draftKey));
   if(draft?.deadline>Date.now())return validatePack(draft.raw);
  }catch{}
  discard();return null;
 }
 let intake=null;
 async function submitForm(ctx,id,remix,incomingTheme=null){
  if(id&&!nID.test(id)||remix&&!nID.test(remix))throw problem('missing');
  const post=id?await read('posts/'+id):null,source=remix?await read('posts/'+remix):post?.source;
  if(!ctx.active())return;
  if(post&&(post.author.id!==session.user.id||!['draft','returned'].includes(post.state)))throw problem('withdraw');
  if(remix&&(source.state!=='published'||!source.code))throw problem('missing');
  const form=el('form','submission');
  const parsed=looks.extract(post),theme=incomingTheme||parsed.theme,recipe=theme?uiSpec.recipe(theme):'';
  const title=input('title',48,post?.title||(theme?looks.name(theme):'')),caption=input('caption',500-recipe.length-(theme?1:0),parsed.text,'textarea');
  const tags=input('tags',90,post?.tags.join(', '));
  const types=Object.keys(kindNames).filter(k=>k!=='cover'||post?.kind==='cover'&&post.code);
  const kind=select('kind',Object.fromEntries(types.map(k=>[k,kindName(k)])),types.includes(post?.kind)?post.kind:'template');
  title.required=true;title.autocomplete='off';caption.rows=3;
  title.placeholder=t('为作品取名','Name your work');
  caption.placeholder=t('制作思路、素材出处或使用方法','How you made it, credits or instructions');
  tags.placeholder=t('用逗号分开，最多 5 个','Up to 5, separated by commas');
  const code=input('code',61030,post?.code||'','textarea');code.spellcheck=false;code.rows=2;
  code.placeholder='ATW1:…';
  const preview=el('img');preview.alt=t('作品预览','Artwork preview');
  const cover=el('input');cover.type='file';cover.accept='image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';cover.id='artwork';
  const bundle=el('input');bundle.type='file';bundle.accept='.atwork.json,.atw,application/json';bundle.id='package';
  const pick=t('选择本地图片','Choose a local image'),replace=t('更换图片','Replace image');
  const pasteKey=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘V':'Ctrl + V';
  const lead=row('upload-preview',row('upload-emblem',icon('photo')),
   el('strong','',pick),el('span','drop-copy',t('拖入图片，或按 '+pasteKey+' 粘贴','Drop an image or paste with '+pasteKey)),
   el('small','','PNG · JPG · WebP  /  32 MB'));
  const change=el('span','upload-label',replace);change.hidden=true;
  const browse=group('label','file-art',lead,change,cover);browse.id='upload-target';cover.setAttribute('aria-label',pick);
  const status=el('span','file-status');status.setAttribute('role','status');
  const size=el('span','file-size');size.dir='ltr';
  const loadPack=group('label','btn border file-button',icon('layers'),el('span','',t('导入投稿包','Import package')),bundle);
  const consent=tick(t('我有权分享这份作品，并同意','I can share this work and agree to the '));
  const rules=tagLink(t('社区规则','community rules'),'#rules','text-link');
  rules.target='_blank';rules.rel='noopener';consent.node.lastChild.append(rules);
  const share=tick(t('允许他人下载和套用所附工程或素材。','Allow others to download and use the attached project or resource.'));
  const how=desc('从创意工坊导出 .atwork.json，或粘贴 ATW1 投稿码。','Use an .atwork.json from Workshop or paste an ATW1 code.');
  const custom=group('details','code-area',el('summary',''),how,labelled(t('投稿码','Submission code'),code));
  const workshop=group('div','resource-options',row('resource-line',labelled(t('分类','Type'),kind),loadPack),custom);
  const optional=group('details','extra-fields',el('summary','',t('说明和标签（可选）','Description and tags (optional)')),
   labelled(t('说明','Description'),caption),labelled(t('标签','Tags'),tags));
  optional.open=!!(caption.value||tags.value);
  const note=el('p','warn');note.setAttribute('role','alert');note.hidden=true;
  const save=el('button','btn border',t('保存草稿','Save draft')),send=el('button','btn',t('提交审核','Submit for review'));
  save.type=send.type='submit';save.value='draft';send.value='pending';
  let data='',working=false,suggested='',assets=!!(post&&(post.kind!=='cover'||post.code));
  const photoTab=action(t('发作品','Post an image'),()=>switchMode(false),'','photo');
  const assetTab=action(t('分享素材','Share a resource'),()=>switchMode(true),'','layers');
  const modes=row('publish-modes',photoTab,assetTab);
  modes.setAttribute('role','group');modes.setAttribute('aria-label',t('投稿方式','Submission type'));
  const privateHint=t('只分享成品图，无需工程或投稿码。','Share a finished image. No project or code needed.');
  const busy=value=>{
   working=value;save.disabled=send.disabled=value;
   form.setAttribute('aria-busy',String(value));form.querySelectorAll('fieldset').forEach(n=>{n.disabled=value});
   photoTab.disabled=assetTab.disabled=value;
  };
  function showArt(src,dimensions=''){
   preview.onload=()=>{if(preview.naturalWidth)size.textContent=preview.naturalWidth+' × '+preview.naturalHeight};
   preview.src=src;lead.replaceChildren(preview);change.hidden=false;size.textContent=dimensions;
   browse.classList.add('has-file');cover.setAttribute('aria-label',replace);
  }
  function sync(){
   const has=!!code.value.trim();
   photoTab.setAttribute('aria-pressed',String(!assets));assetTab.setAttribute('aria-pressed',String(assets));
   workshop.hidden=!assets;share.node.hidden=!assets&&!theme;
   custom.querySelector('summary').textContent=has?t('已附投稿码','Code attached'):t('粘贴投稿码','Paste a code');
   status.textContent=theme?t('配色示意图','Palette preview'):assets?t('图片将作为素材预览。','This image previews the resource.'):privateHint;
  }
  function switchMode(next){
   if(next===assets||working)return;
   assets=next;consent.field.checked=share.field.checked=false;note.hidden=true;
   if(post||code.value)dirty();
   sync();
  }
  function importPack(pack){
   assets=pack.kind!=='cover'||!!pack.code;
   title.value=pack.title;caption.value=pack.caption;kind.value=pack.kind==='cover'?'template':pack.kind;code.value=pack.code;
   if(caption.value)optional.open=true;
   data=pack.image;showArt(data);custom.open=false;consent.field.checked=false;share.field.checked=false;sync();
  }
  const dirty=()=>{formChanged=true;note.hidden=true};
  function error(e){
   note.textContent=message(e);note.hidden=false;note.scrollIntoView({block:'nearest'});
  }
  async function loadFiles(files,via){
   if(!ctx.active()||!files.length||working)return;
   if(files.length!==1){error(problem('oneFile'));return}
   const file=files[0],isPack=via==='package'||via==='drop'&&/\.(?:json|atw)$/i.test(file.name);
   busy(true);note.hidden=true;status.textContent=t('正在本机处理…','Preparing on this device…');
   try{
    if(!isPack){
     const art=await ATHArtwork.fromFile(file);
     if(!ctx.active())return;
     if(!title.value.trim()||title.value===suggested){
      suggested=ATHArtwork.title(file)||t('新作品','New artwork');title.value=suggested;
     }
     data=art.image;showArt(data,art.w+' × '+art.h);consent.field.checked=false;
    }else{
     if(file.size>2359296)throw problem('size');
     const text=(await file.text()).trim();
     if(!ctx.active())return;
     if(text.startsWith('ATW1:')){
      code.value=safeCode(text);assets=true;share.field.checked=consent.field.checked=false;
      toast(t('已载入投稿码，请确认分类并添加预览图。','Code loaded. Check the category and add artwork.'));
     }else importPack(validatePack(text));
    }
    dirty();
   }catch(e){if(ctx.active())error(e)}finally{busy(false);sync()}
  }
  cover.onchange=bundle.onchange=e=>{
   const files=[...e.target.files];e.target.value='';
   loadFiles(files,e.target===cover?'cover':'package');
  };
  if(post)showArt(image(post));
  const pack=!theme&&!post&&!source&&recall();
  if(pack)importPack(pack);
  if(theme){
   if(!post){data=await looks.preview(theme);if(!ctx.active())return;showArt(data)}
   modes.hidden=true;change.hidden=true;cover.disabled=true;browse.classList.add('palette-preview');
   share.node.lastChild.textContent=t('允许其他人下载和套用这份界面主题。','Allow others to download and use this theme.');
  }
  sync();
  code.oninput=kind.onchange=()=>{share.field.checked=false;sync()};
  form.oninput=e=>{if(e.target.type!=='file')dirty()};
  form.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&(e.target===title||e.target===tags))e.preventDefault()};
  const left=group('fieldset','file-rail',browse,row('preview-foot',status,size));
  const main=group('fieldset','compact fields',workshop,labelled(t('作品名称','Title'),title),optional);
  if(theme)main.append(looks.details(theme,false));
  if(source)main.append(tagLink(t('源自 · ','Based on · ')+source.title,'#post/'+source.id,'text-link','layers'));
  main.append(consent.node,share.node);
  form.append(left,row('compact submission-info',main,note,row('buttons',send,save)));
  form.onsubmit=async e=>{
   e.preventDefault();if(working||!e.submitter||!ctx.active())return;
   // Only a click on the primary action can send a submission to review.
   const state=e.submitter===send?'pending':'draft';
   const content={title:title.value.trim(),caption:caption.value.trim(),tags:[...new Set(tags.value.split(/[,，]/).map(x=>x.trim()).filter(Boolean))],
    kind:assets?kind.value:'cover',consent:consent.field.checked,share:assets&&share.field.checked,code:assets?code.value.trim():'',state};
   if(id)content.version=post.version;
   if(remix)content.source=Number(remix);
   if(data)content.image=data;
   try{
    if(!post&&!data){cover.focus();throw problem('chooseImage')}
    if(!content.title||content.tags.length>5||content.tags.some(x=>x.length>16)){optional.open=true;throw problem('invalid')}
    if(assets){
     if(!content.code){custom.open=true;code.focus();throw problem('attach')}
     safeCode(content.code);
    }
    if(theme){
     if(!share.field.checked)throw problem('consent');
     content.caption=[content.caption,recipe].filter(Boolean).join('\n');
    }
    if(!content.consent||(content.code&&!content.share))throw problem('consent');
    busy(true);
    const result=await write('posts'+(id?'/'+id:''),content);
    if(!ctx.active())return;
    formChanged=false;if(!theme)discard();
    toast(state==='draft'?t('草稿已保存','Draft saved'):t('已提交审核','Submitted for review'));
    goto('post/'+result.id,true);
   }catch(err){error(err)}finally{busy(false)}
  };
  const headingRow=row('compact-heading submission-title',heading(theme?t('分享主题','Share theme'):post?t('编辑稿件','Edit post'):t('投稿','Submit work')),modes,tagLink(t('我的稿件','My posts'),'#mine','text-link','next'));
  screen.replaceChildren(headingRow,form);
  if(!theme){intake=new AbortController();ATHArtwork.bind(browse,loadFiles,intake.signal)}
 }

 let current='',refreshIndex=0;
 async function render(){
  const turn=++run,active=()=>turn===run;
  let requested=location.hash.slice(1)||'featured';
  if(formChanged){
   const ok=await confirmBox(t('离开编辑页？','Leave the editor?'),t('还没保存的修改将丢失。','Any unsaved changes will be lost.'),t('离开','Leave'));
   if(!active())return;
   if(!ok){history.replaceState(null,'','#'+current);run=turn-1;return}
  }
  formChanged=false;intake?.abort();intake=null;
  if(requested==='submit/image'){discard();requested='submit';history.replaceState(null,'','#submit')}
  const token=transferred.exec(requested);
  if(token){
   requested='submit';
   history.replaceState(null,'','#submit');
   try{transfer(token[1])}catch(e){announce(e)}
  }
  current=requested;
  const [path,params]=requested.split('?'),query=Object.fromEntries(new URLSearchParams(params));
  const [route,id,from,...rest]=path.split('/'),ctx={path,query,active};
  navigation();screen.setAttribute('aria-busy','true');screen.replaceChildren(el('p','loading',t('正在加载…','Loading…')));
  window.scrollTo({top:0,behavior:'instant'});
  try{
   if(rest.length||path.length>100||from&&route!=='submit')throw problem('missing');
   if(route==='setup'||route==='ready')return setup();
   if(route==='login-error'){
    if(id==='owner'||id==='permissions'){
     prompt(t('无法开通登录','Sign-in setup failed'),message({code:id}),tagLink(t('返回设置','Back to setup'),'#setup'));return;
    }
    return login('me',id);
   }
   if(route==='login')return session.user?goto('me',true):login();
   if(route==='rules')return rules();
   if(privateRoute(route)&&!session.user)return login(path);
   if(queues.includes(route)&&!owner())throw problem('forbidden');
   if(route==='me'||route==='creator'&&id)return await profilePage(ctx,route==='me'?null:id);
   if(route==='settings')return settings(ctx);
   if(route==='post'||route==='report')return await detail(ctx,id,route==='report');
   if(route==='edit'&&id)return await submitForm(ctx,id);
   if(route==='submit'&&id==='ui'){
    const theme=uiSpec.readRecipe(from);
    if(!theme)throw problem('missing');
    return await submitForm(ctx,null,null,theme);
   }
   if(route==='submit'&&(!id||id==='from'&&from))return await submitForm(ctx,null,from);
   if(!id&&route!=='creator'&&Object.hasOwn(names(),route))return await gallery(ctx,route);
   throw problem('missing');
  }catch(e){
   if(!active())return;
   if(e.code==='auth'){session.user=null;navigation();return login(path,'auth')}
   prompt(e.code==='missing'?t('找不到作品','Entry not found'):t('暂时无法打开','Could not open this page'),message(e),
    tagLink(t('浏览社区','Browse'),'#featured','btn'),action(t('重试','Retry'),()=>refresh(),'btn border'));
  }finally{
   if(active()){screen.removeAttribute('aria-busy');screen.focus({preventScroll:true})}
  }
 }
 async function refresh(){
  const index=++refreshIndex;
  let info;
  try{info=await read('session')}catch{}
  if(index!==refreshIndex)return;
  online=!!info;session=info||{user:null,configured:false};
  await render();
 }
 const picker=$('site-language'),remember=$('remember-site-language');
 const valid=v=>['zh-CN','en'].includes(v);
 let language;
 try{language=localStorage.getItem(langKey)}catch{}
 document.documentElement.lang=valid(language)?language:navigator.language?.toLowerCase().startsWith('zh')?'zh-CN':'en';
 async function choose(value){
  if(!valid(value))return;
  if(formChanged){
   if(!await confirmBox(t('切换语言？','Change language?'),t('请先保存草稿，否则未保存的修改会丢失。','Save a draft first. Unsaved changes will be lost.'),t('切换','Change')))return;
   formChanged=false;
  }
  document.documentElement.lang=value;
  try{if(remember.checked)localStorage.setItem(langKey,value);else localStorage.removeItem(langKey)}catch{}
  if(picker.open)picker.close();
  await render();
 }
 $('lang').onclick=()=>choose(isEN()?'zh-CN':'en');
 picker.querySelectorAll('[data-language]').forEach(b=>b.onclick=()=>choose(b.dataset.language));
 if(!valid(language))picker.showModal();
 // A same-document navigation must never post a form, follow a creator,
 // approve an entry or use a one-time code. Every write requires a button.
 window.addEventListener('hashchange',()=>{if(!$('ask').open)render();else history.replaceState(null,'','#'+current)});
 window.addEventListener('beforeunload',event=>{if(formChanged){event.preventDefault();event.returnValue=''}});
 window.addEventListener('pageshow',e=>{if(e.persisted&&!formChanged)refresh()});
 navigation();refresh();
})();
