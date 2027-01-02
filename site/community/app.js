/* Community routes are links. Nothing is submitted by opening a link. */
(()=>{
 'use strict';
 const {el,link,icon,tr:t,read,api,studio,examples,kindNames,kindName,avatar,author,colors,tile,image,project}=window.athShelf;
 const looks=window.athUiPost,uiSpec=window.ATHTheme;
 const $=id=>document.getElementById(id),screen=$('screen'),prefix='ath.work.transfer.';
 const langKey='athumbnail.site.language';
 const mailLifetime=300000,mailCooldown=60000;
 const nID=/^[1-9][0-9]{0,14}$/,transferred=/^submit\/([0-9]{13}-[a-f0-9-]{36})$/;
 const group=(tag,cls,...children)=>{const e=el(tag,cls);e.append(...children.filter(x=>x!=null));return e};
 const row=(cls,...children)=>group('div',cls,...children);
 const desc=(...words)=>el('p','subtle',t(...words));
 let session={configured:false,user:null},online=false,run=0,toastTimer,formChanged=false,mailUntil=0;
 const names=()=>({
  featured:t('精选作品','Featured'),latest:t('最新发布','Latest'),popular:t('热门作品','Popular'),
  workshop:t('创意工坊','Workshop'),projects:t('共享工程','Projects'),examples:t('官方示例','Samples'),
  mine:t('我的稿件','My posts'),saved:t('我的收藏','Saved'),following:t('我的关注','Following'),
  review:t('待审核','Review queue'),reports:t('举报管理','Reports'),creator:t('创作者','Creator'),
  picks:t('精选管理','Featured'),published:t('已发布','Published')
 });
 const stages=()=>({draft:t('草稿','Draft'),pending:t('审核中','In review'),published:t('已发布','Published'),returned:t('已退回','Returned')});
 const versioned=(p,action,data={})=>write('posts/'+p.id+'/action',{version:p.version,action,...data});
 let queueVersion=0;
 async function syncTasks(){
  const member=session.user,version=++queueVersion;
  if(!member)return;
  try{
   const info=await read('session');
   if(version!==queueVersion||session.user!==member)return;
   if(info.user?.id!==member.id||info.user?.reviewer!==member.reviewer){
    if(!formChanged)return refresh();
    return;
   }
   member.queue=info.user.queue;member.unread=info.user.unread;
   window.athShelf.reviewNotice(member);
  }catch{}
 }
 async function write(path,data){
  const result=await read(path,data,session.csrf);
  if(session.user?.queue&&/^(posts|comments)(\/|$)/.test(path))syncTasks();
  return result;
 }
 const isEN=()=>document.documentElement.lang==='en';
 const when=seconds=>new Date(seconds*1000).toLocaleDateString(isEN()?'en':'zh-CN',{year:'numeric',month:'short',day:'numeric'});
 const queues=['review','reports','picks','published'];
 const privateRoute=route=>['me','mine','saved','following','submit','edit','settings','report','admin','notifications','desktop','continue',...queues].includes(route);
 const owner=()=>session.user?.official===true;
 const mayReview=()=>owner()||session.user?.reviewer===true;
 const mayReviewOwn=()=>owner()||(mayReview()&&session.user?.selfReview===true);
 const reviewBadge=()=>owner()?opBadge():row('op-badge',icon('badge'),t('审核员','Reviewer'));
 const opBadge=()=>row('op-badge',icon('badge'),el('span','','OP'),t('管理员','Admin'));
 function message(e){
  const values={
   uploadSize:['上传内容过大，请缩小图片后再提交。','The upload is too large. Choose a smaller image.'],
   timeout:['请求超时，请检查网络。','The request timed out. Check your connection.'],
   connection:['连接已中断，请检查网络。','Connection lost. Check your connection.'],
   storage:['服务器暂时无法保存，请稍后重试。','Could not save to the server. Try again later.'],
   unavailable:['社区服务暂时不可用。','The community is temporarily unavailable.'],
   noReply:['服务器未返回结果。','No response from the server.'],
   bound:['此账号已经绑定。请刷新状态。','This account is linked. Refresh its status.'],
   support:['当前没有有效赞助，请刷新状态或移除视频链接。','No current sponsorship. Refresh your status or remove the video.'],
   video:['请填写哔哩哔哩视频链接或 BV 号。','Enter a Bilibili video link or BV ID.'],
   comment:['请填写 1 至 500 字的评论，最多 12 行。','Write a comment of up to 500 characters and 12 lines.'],
   repeated:['这条评论刚刚已发出。','You already posted this comment.'],
   projectFile:['无法生成副本。请用新版编辑器打开工程，检查可见文字与本地资源后导出投稿包。','Could not create a public copy. Check the text and local files in the latest editor, then export a package.'],
   converter:['暂时无法启动本地转换，请刷新或在编辑器中生成投稿副本。','Local conversion is unavailable. Reload or prepare a public copy in the editor.'],
   projectSize:['请选择 128 MB 以内的工程。','Choose a project up to 128 MB.'],
   effectsLimit:['社区暂时只支持 24 个特效。可只发图片，或在工程副本中减少特效。','The community currently allows 24 effects. Share the image alone or reduce the effects in a copy.'],
   waiting:['已有工程在审核，请先撤回补传。','An attachment is in review. Withdraw it first.'],
   unchanged:['这份工程已经公开，无需重新提交。','This project is already published.'],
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
   email:['请使用列表中的邮箱，检查拼写并去掉加号标签。','Use a supported address without a plus tag. Check the spelling.'],
   mailCode:['请核对邮箱和最新的 6 位验证码。过期或连续输错 5 次后请重新获取。','Check the email and latest 6 digits. Request a new code after expiry or 5 wrong attempts.'],
   mailLimit:['验证码请求过多，请稍后再试。每个邮箱至少间隔 60 秒。','Too many requests. Allow at least 60 seconds between emails.'],
   mailUnavailable:['暂时发不出验证码，请稍后再试。','Could not send a code. Try again later.'],
   signupLimit:['当前网络新注册的账号较多，请稍后再试。已有账号仍可登录。','New registrations on this network are temporarily limited. Existing accounts can still sign in.'],
   signedIn:['登录状态已变化，请刷新页面。','Your sign-in status changed. Reload the page.'],
   cookies:['请允许本站使用 Cookie，然后重新登录。','Allow cookies for this site and sign in again.'],
   offline:['社区服务暂时不可用，可以先浏览官方示例。','The community is offline. Sample projects are still available.'],
   transfer:['投稿包已过期或格式有误。请重新选择编辑器保存的 .atwork.json 文件。','Transfer expired or invalid. Select the .atwork.json file saved by the editor.'],
   permissions:['GitHub 应用权限与预期不符。','Unexpected GitHub App permissions.']
  };
  return t(...(Object.hasOwn(values,e?.code)?values[e.code]:['操作未完成，请重试。','Could not complete the request. Please try again.']));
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
   const a=link(k==='featured'?t('社区作品','Gallery'):names()[k],'#'+k);if(part===k||(k==='featured'&&['latest','popular','post'].includes(part)))a.setAttribute('aria-current','page');return a;
  }));
  $('routes').prepend(link(t('首页','Home'),'../'));
  $('routes').append(link(t('工具箱','Toolbox'),'../tools/'),link(t('音效库','Sounds'),'../tools/#sound-library'));
  $('routes').setAttribute('aria-label',t('社区','Community'));
  $('post-new').lastElementChild.textContent=t('投稿','Submit');
  const account=$('account'),user=session.user;
  window.athShelf.reviewNotice(user);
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
 function emailForm(next,error){
  const form=el('form','compact mail-form');form.method='post';
  const address=input('email',254),code=input('code',6);
  const available=session.emailDomains.filter(domain=>!/(^|\.)qq\.com$/i.test(domain));
  const availability=el('p','mail-error',t('QQ 邮箱暂不可用，请用其他邮箱注册。','QQ Mail is temporarily unavailable. Register with another email address.'));
  availability.id='mail-availability';
  address.setAttribute('aria-describedby',availability.id);
  Object.assign(address,{type:'email',required:true,autocomplete:'email',autocapitalize:'none',spellcheck:false,placeholder:available.length?'name@'+available[0]:t('邮箱地址','Email address')});
  Object.assign(code,{inputMode:'numeric',autocomplete:'one-time-code',pattern:'[0-9]{6}',placeholder:t('6 位数字','6 digits')});
  const hint=el('p','mail-hint');hint.setAttribute('role','status');
  const warning=el('p','mail-error',error?message({code:error}):'');warning.setAttribute('role','alert');
  const submit=el('button','btn',t('获取验证码','Send code'));submit.type='submit';
  const supported=group('details','mail-domains',el('summary','text-link',t('支持哪些邮箱？','Supported addresses')),
   el('p','subtle',available.join(' · ')));
  const change=action(t('更换邮箱','Change email'),()=>{
   sent=false;mailUntil=0;clearTimeout(timer);address.readOnly=false;code.required=false;code.value='';
   challenge.hidden=change.hidden=true;supported.hidden=false;
   submit.textContent=t('获取验证码','Send code');hint.textContent=warning.textContent='';address.focus();
  },'text-link');
  const resend=el('button','btn soft');resend.type='button';resend.onclick=send;
  const challenge=row('mail-code',labelled(t('验证码','Code'),code),resend);
  challenge.hidden=change.hidden=true;
  const addressField=labelled(t('邮箱','Email address'),address);
  form.append(row('mail-address',addressField,...(available.length?[supported]:[]),change),availability,challenge,hint,warning,submit);
  let sent=false,busy=false,timer,resuming=false;
  function enterCode(restore){
   sent=true;resuming=restore;code.value='';code.required=true;
   challenge.hidden=change.hidden=false;supported.hidden=true;
   submit.textContent=t('登录','Sign in');
   hint.textContent=restore?t('请填入刚才收信的邮箱和验证码。','Enter the address and code from your recent sign-in email.'):
    t('验证码已发送，5 分钟内有效。没收到时请检查垃圾邮件。','Code sent. It expires in 5 minutes. Check your spam folder if needed.');
   if(restore)queueMicrotask(countdown);
   else{code.readOnly=false;code.focus()}
  }
  function countdown(){
   clearTimeout(timer);
   if(!form.isConnected||!sent)return;
   const seconds=Math.ceil((mailUntil-mailLifetime+mailCooldown-Date.now())/1000);
   resend.disabled=busy||seconds>0;
   resend.textContent=seconds>0?t(seconds+' 秒后重发','Resend in '+seconds+'s'):t('重新发送','Resend');
   if(seconds>0)timer=setTimeout(countdown,1000);
  }
  function lock(value){
   busy=value;submit.disabled=change.disabled=value;
   address.readOnly=sent&&!resuming||busy;code.readOnly=busy;
   form.setAttribute('aria-busy',String(value));countdown();
  }
  async function send(){
   if(busy||!address.reportValidity())return;
   warning.textContent='';hint.textContent=t('正在发送…','Sending…');lock(true);
   try{
    await read('email/send',{email:address.value});
    mailUntil=Date.now()+mailLifetime;
    if(!form.isConnected)return;
    enterCode(false);
   }catch(e){hint.textContent='';warning.textContent=message(e);if(e.code==='email')supported.open=true}
   finally{lock(false)}
  }
  form.onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   if(!sent)return send();
   lock(true);warning.textContent='';
   try{
    await read('email/verify',{email:address.value,code:code.value});
    code.value='';mailUntil=0;
    const info=await read('session');
    if(!info.user)throw problem('cookies');
    session=info;
    if(form.isConnected)goto(next,true);
    else navigation();
   }catch(err){
    warning.textContent=message(err);
    if(err.code==='mailCode'){code.value='';code.focus()}
   }finally{lock(false)}
  };
  if(mailUntil>Date.now())enterCode(true);
  return form;
 }
 function login(next='me',error=null){
  const email=Array.isArray(session.emailDomains)&&session.emailDomains.length;
  if(!online||(!session.configured&&!email)){
   prompt(t('登录创作社区','Sign in to the community'),message({code:online?'setup':'offline'}),
    tagLink(t('浏览作品','Explore work'),'#featured','btn'),action(t('重新检查','Check again'),()=>refresh(),'btn border'));return;
  }
  if(email){
   const logo=el('img');logo.src='../icon.svg';logo.alt='';logo.width=logo.height=42;
   const title=next.startsWith('submit')?t('登录后投稿','Sign in to post'):t('登录创作社区','Community sign-in');
   const card=row('signcard mail-card',logo,heading(title),
    desc('首次验证自动注册，邮箱不会公开。','Your first code creates an account. Your email stays private.'),
    emailForm(next,error));
   if(next==='desktop'||next==='continue'){
    card.querySelector('h1').textContent=next==='desktop'?t('登录桌面版','Connect your desktop'):t('登录或注册','Sign in or create an account');
    card.querySelector('p').before(desc('登录后可免费创作、收藏和投稿。','Sign in to create, save and publish for free.'));
   }
   if(session.configured)card.append(row('mail-divider',t('或','or')),
    action(t('使用 GitHub 继续','Continue with GitHub'),()=>signIn(next),'btn border','git'),
    desc('邮箱和 GitHub 账号独立，原作品请用 GitHub 登录查看。','Accounts are separate. Use GitHub to see your earlier posts and saves.'));
   card.append(row('buttons',tagLink(t('先看看','Browse first'),'#featured','text-link'),
    tagLink(t('社区规则与隐私','Rules & privacy'),'#rules','text-link')));
   screen.replaceChildren(card);return;
  }
  const detail=error?message({code:error}):t('首次授权会用你的 GitHub ID 创建社区账号，用户名会显示在个人主页。只读取公开身份。','Your GitHub ID identifies your account. Your public GitHub login appears on your profile. No repository access is requested.');
  const submit=next==='submit'&&!error;
  prompt(submit?t('登录后投稿','Sign in to post'):t('登录创作社区','Sign in to the community'),submit?
   t('登录后可直接选本地图片或粘贴截图。首次授权会用 GitHub 公开身份创建账号。','Choose a local image or paste a screenshot after signing in. Your public GitHub identity creates your community profile.'):detail,
   action(t('使用 GitHub 继续','Continue with GitHub'),()=>signIn(next),'btn','git'),tagLink(t('先看看','Browse first'),'#featured','btn border'));
  screen.firstChild.append(tagLink(t('社区规则与隐私','Community rules & privacy'),'#rules','text-link'));
 }
 function accessPage(ctx,desktop){
  const card=row('signcard mail-card',avatar(session.user),heading(desktop?t('连接桌面版','Connect your desktop'):t('登录成功','Signed in')),
   el('strong','',session.user.name));
  screen.replaceChildren(card);
  if(!desktop){
   card.append(desc('登录成功，请返回原页面。','Signed in. Return to the previous tab.'),
    action(t('关闭此页并继续','Close this tab and continue'),()=>window.close(),'btn','check'));
   try{const ch=new BroadcastChannel('ath-community-access');ch.postMessage('signed-in');ch.close()}catch{}
  }else{
   const result=el('div','connect-result'),copyBtn=action(t('复制登录码','Copy code'),()=>copy(field.value),'btn border','copy');
   const field=el('input');field.readOnly=true;field.autocomplete='off';field.spellcheck=false;
   field.setAttribute('aria-label',t('一次性桌面登录码','One-time desktop code'));field.onclick=()=>field.select();
   const request=action(t('生成桌面登录码','Generate desktop code'),async b=>{
    const response=await write('desktop/code',{});
    if(!ctx.active())return;
    field.value=response.code;
    result.replaceChildren(field,copyBtn,desc('5 分钟内有效，仅可使用一次。重新生成后旧码失效。','Valid once for 5 minutes. A new code replaces the previous one.'));
    b.querySelector('span').textContent=t('重新生成','Generate again');
   },'btn','badge');
   card.append(desc('生成登录码，复制到你自己电脑上的 AThumbNail。桌面版只获得读取已公开工坊资源的权限，退出官网后授权失效。','Generate a code and paste it into AThumbNail on your computer. This only grants access to published workshop resources until you sign out of the website.'),
    el('strong','',t('不要把登录码发给任何人。','Never share your code.')),request,result);
  }
  card.append(tagLink(t('我的主页','My profile'),'#me','text-link'));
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
   [t('评论','Comments'),t('登录后可在作品下留言。评论、昵称和个人主页链接会公开。本人、作品作者和管理员可删除评论。请勿留下联系方式或私人信息。','Sign in to comment. Comments, display names and profile links are public. You, the creator and the administrator can remove your comment. Keep personal details private.')],
   [t('站内通知','Notifications'),t('关注、点赞、评论和 @ 提及会通知对方。撤销互动后，对应通知会消失。审核结果只发给作者，收藏保持私密。','Follows, likes, comments and mentions notify the recipient. Undoing the interaction removes the notice. Reviews go only to the author. Saves stay private.')],
   [t('补传工程','Adding a project'),t('从本机工程生成的投稿副本会替换私人图片和皮肤，保留文字和构图。提交前请检查文字、隐藏图层和成品预览图。审核期间，原作品和已发布的工程仍然公开。','Public copies replace personal images and skins and keep text and layout. Check text, hidden layers and the cover image before sharing. Your current work and accepted project remain public during review.')],
   [t('界面主题','UI themes'),t('主题以配色示意图和一行主题参数投稿。审核通过后其他用户登录即可下载和套用。不会读取桌面截图、工程或字体文件。','A theme post contains a palette card and one line of settings. Signed-in users can download and use approved themes. No screen capture, project data or font files are included.')],
   [t('投稿与审核','Submissions'),t('只投稿你有权分享的作品。请勿上传私人信息、恶意文件、冒用署名或骚扰内容。待审作品仅作者、管理员和审核员可见。公开后可随时撤回，已下载的副本无法收回。','Share only work you have permission to publish. Keep private information, harmful files, impersonation and harassment out of submissions. Until approval, only you, the administrator and reviewers can see a submission. You can withdraw it at any time, though downloaded copies will remain.')],
   [t('工程与署名','Projects and credit'),t('附带投稿码即允许他人在 AThumbNail 中下载和套用这份素材。二次投稿请注明原作者。商用、转售或站外分发需另行确认素材授权。','A shared code lets others download and use that resource in AThumbNail. Credit the original creator when submitting a remix. Ask the rightsholder about commercial use, resale or redistribution.')],
   [t('账号和数据','Accounts and data'),t('邮箱账号和 GitHub 账号各自独立。公开信息包括社区账号名或 GitHub 登录名、昵称、简介和已发布稿件。收藏、草稿和举报说明不公开。游客可看预览，下载和套用社区资源需要登录。登录 Cookie 有效期为 7 天，可在个人页退出。','Email and GitHub accounts are separate. Your community handle or GitHub login, display name, bio and published posts are public. Saved items, drafts and reports are private. Guests can preview entries. Sign in to download and use community resources. Session cookies last seven days. Sign out from your profile.')],
   [t('邮箱验证与注册限制','Email verification and sign-up limits'),t('邮箱仅用于登录验证。发信服务会收到你的邮箱地址，社区数据库只保存带密钥的邮箱摘要。验证码 5 分钟有效。为防止批量注册，服务器按网络地址和邮箱摘要限制频率，统计最近 24 小时的请求。','Email is used for sign-in only. The mail provider receives your address. The community stores a keyed digest of it. Codes last five minutes. To prevent mass sign-ups, we use network and email digests to limit activity over the last 24 hours.')],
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
  const routes=['me','mine','saved','following','notifications','settings'];
  const table={...names(),me:t('个人主页','Profile'),notifications:t('通知','Notifications'),settings:t('编辑资料','Settings')};
  const nav=tabbar(routes.map(k=>[k,table[k]]),active,'tabs personal');
  if(mayReview()){
   const admin=tagLink(owner()?t('管理中心','Moderation'):t('作品审核','Review work'),'#review','moderation','badge');
   if(queues.includes(active))admin.setAttribute('aria-current','page');
   nav.append(admin);
   if(owner()&&!session.user.blocked)nav.append(tagLink(t('开发者面板','Dashboard'),'#admin','dev-entry','grid'));
  }
  return nav;
 }
 const mailKinds=()=>({
  all:['grid',t('全部','All')],unread:['fit',t('未读','Unread')],
  likes:['like',t('点赞','Likes')],followers:['users',t('新增粉丝','Followers')],
  comments:['comment',t('评论','Comments')],projects:['layers',t('工程动态','Projects')],
  mentions:['edit',t('@ 我的','Mentions')],messages:['save',t('私信','Messages')],
  income:['fav',t('收益','Earnings')],system:['badge',t('系统通知','System')]
 });
 async function notifications(ctx){
  const labels=mailKinds(),requested=ctx.query.filter==='reviews'?'system':ctx.query.filter;
  const filter=Object.hasOwn(labels,requested)?requested:'all';
  const page=Math.max(1,parseInt(ctx.query.page,10)||1),me=session.user;
  const native=me.messageFilters?.includes(filter)||['all','unread','likes','comments'].includes(filter);
  // Older deployments only know the combined review feed. Keep its original
  // page cursors and snapshot ID while the service is being upgraded.
  const fallback={projects:'reviews',system:'reviews',mentions:'comments'};
  const source=native?filter:fallback[filter];
  const info=source?await read('notifications?'+new URLSearchParams({filter:source,page})):
   {items:[],page:1,size:20,total:0,through:0,unread:me.unread||0};
  let empty;
  if(!native){
   if(filter==='followers'){
    const account=await read('creators/'+me.id);
    empty=t('当前粉丝 '+account.followers,account.followers+' followers');
   }else if(filter==='messages')empty=t('私信暂未开放','Direct messages are not yet available');
   else if(filter==='income')empty=t('收益功能暂未开放','Earnings are not yet available');
   else if(filter==='mentions'){
    const login=me.login?.toLowerCase();
    info.items=info.items.filter(x=>login&&Array.from((x.excerpt||'').toLowerCase().matchAll(/(?:^|[^\w@.+-])@([\w-]+)/g)).some(m=>m[1]===login));
   }else if(source==='reviews')info.items=info.items.filter(x=>['revision','attached'].includes(x.kind)===(filter==='projects'));
   if(source&&info.total>info.size)empty=t('本页暂无此类通知','No matches on this page');
  }
  if(!ctx.active())return;
  const update=count=>{queueVersion++;session.user.unread=count;window.athShelf.reviewNotice(session.user)};
  update(info.unread);
  const titles={
   comment:t('评论了你的作品','commented on your work'),like:t('赞了你的作品','liked your work'),
   mention:t('在评论中提到了你','mentioned you in a comment'),follow:t('关注了你','followed you'),
   published:t('作品已通过审核','Post approved'),featured:t('你的作品入选了精选','Your work was featured'),
   returned:t('作品已退回，请查看修改意见','Post returned for changes'),
   attached:t('补传工程已通过审核','Project update approved'),revision:t('补传工程已退回','Project update returned')
  };
  const icons={comment:'comment',mention:'edit',follow:'users',like:'like',published:'check',featured:'fav',returned:'back',attached:'layers',revision:'back'};
  const mark=action(t('全部标为已读','Mark all as read'),async()=>{
   const result=await write('notifications/read',{through:info.through});
   if(ctx.active()){update(result.unread);await render()}
  },'btn border small','check');
  mark.disabled=!info.unread;
  mark.hidden=!source;
  const top=row('mailbox-head',row('name',heading(t('通知','Notifications')),el('span','mailbox-total',t(info.unread+' 条未读',info.unread+' unread'))),mark);
  const tabs=el('nav','tabs mailbox-tabs');tabs.setAttribute('aria-label',t('通知类型','Notification categories'));
  for(const [key,[glyph,label]] of Object.entries(labels)){
   const a=link(label,'#notifications?filter='+key);a.prepend(icon(glyph));
   if(info.badges?.[key])a.append(el('small','',info.badges[key]));
   if(filter===key)a.setAttribute('aria-current','page');
   tabs.append(a);
  }
  const list=el('div','mailbox-list');
  for(const entry of info.items){
   const actor=entry.actor;
   const badge=actor?avatar(actor):row('mailbox-icon '+entry.kind,icon(icons[entry.kind]));
   const body=el('span','mailbox-body');
   const subject=['comment','mention','like','follow'].includes(entry.kind)?(actor?.name||t('社区成员','A member'))+' ':'';
   const name=typeof entry.target==='string'?builtins().find(p=>p.id===entry.target)?.title:entry.title;
   body.append(el('strong','',subject+titles[entry.kind]));
   if(entry.kind==='follow'){
    if(actor?.login)body.append(el('span','mailbox-title','@'+actor.login));
   }else body.append(el('span','mailbox-title',name||entry.title));
   if(entry.excerpt)body.append(el('span','mailbox-quote',entry.excerpt));
   const date=el('time','',new Date(entry.created*1000).toLocaleString(isEN()?'en':'zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}));
   date.dateTime=new Date(entry.created*1000).toISOString();
   const path=entry.kind==='follow'?(actor?'creator/'+actor.id:'me'):'post/'+entry.target+(entry.comment?'?comment='+entry.comment:'');
   const open=link(null,'#'+path,'mailbox-item'+(entry.seen?'':' unread'));open.append(badge,body,date,icon('next'));
   if(!entry.seen)open.onclick=async e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    try{
     const result=await write('notifications/read',{id:entry.id});
     if(ctx.active()){update(result.unread);goto(path)}
    }catch(error){if(ctx.active())announce(error)}
   };
   list.append(open);
  }
  if(!info.items.length)list.append(row('empty',icon(labels[filter][0]),el('h2','',empty||
    (filter==='unread'?t('已读完所有通知','All caught up'):t('暂无通知','No notifications')))));
  screen.replaceChildren(personalNav('notifications'),el('div','mailbox'));
  screen.lastChild.append(top,row('mailbox-content',tabs,row('mailbox-results',list,pagination('notifications',{filter},info.page,info.total,info.size))));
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
  const popular=feed==='popular',period=window.athShelf.periodKey(query.period);
  const themes=feed==='workshop'&&query.kind==='ui';
  const container=el('section','explore'),loading=el('p','loading',t('正在加载…','Loading…'));
  if(!creator){
   if(mine)container.append(personalNav(feed));
   const top=row(mine?'compact-heading':'collection-heading',heading(moderating?t('管理中心','Moderation'):title));
   if(moderating)top.append(reviewBadge());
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
  const address=(target,range,term=q.value.trim())=>{
   const params=new URLSearchParams();
   if(target==='popular')params.set('period',range);
   if(term)params.set('q',term);
   if(filter.value&&feed!=='projects')params.set('kind',filter.value);
   if(state.value&&feed==='mine')params.set('state',state.value);
   return target+(params.size?'?'+params:'');
  };
  const apply=()=>goto(address(path,period));
  filter.onchange=state.onchange=apply;q.onsearch=()=>{if(!q.value&&query.q)apply()};
  search.onsubmit=e=>{e.preventDefault();apply()};
  if(explore){
   const tabs=['featured','popular','latest'];
   const bar=tabbar(tabs.map(k=>[k,names()[k]]),feed);
   bar.setAttribute('aria-label',t('浏览作品','Browse work'));
   Array.from(bar.children).forEach((a,i)=>{a.href='#'+address(tabs[i],period)});
   choices.append(bar);
  }
  if(moderating)choices.append(tabbar(queues.filter(k=>owner()||k!=='reports').map(k=>[k,names()[k]]),feed,'tabs queues'));
  search.append(more,searchLabel,submit);choices.append(search);
  if(creator?.posts!==0||query.q||query.kind)container.append(choices);
  if(popular){
   container.append(window.athShelf.periodPicker(period,value=>goto(address(path,value))));
  }
  if(feed==='workshop'){
   const chips=row('types');
   for(const k of ['',...types]){
    const a=action(k?displayType(k):t('全部','All'),()=>{filter.value=k;apply()},'chip');
    if(k==='ui')a.id='ui-collection';
    a.setAttribute('aria-pressed',String(k===filter.value));chips.append(a);
   }
   container.append(chips);
  }
  if(query.q)container.append(tagLink(t('清除搜索','Clear search'),'#'+address(path,period,''),'text-link clear-filter','close'));
  container.append(loading);
  const previous=ctx.keepGrid&&screen.querySelector('.explore>.work-grid');
  if(previous){
   loading.hidden=true;
   container.append(previous);
  }
  if(creator)screen.append(container);else screen.replaceChildren(container);
  if(ctx.rangeFocus)container.querySelector('.rank-period [aria-pressed=true]')?.focus({preventScroll:true});
  const local=creator?.id==='studio'||feed==='examples';
  let result={items:[],total:0},offline=false;
  const seed=!themes&&(local||page===1)&&(!creator||local)?filterExamples(feed,query):[];
  if(!local){
   const opts={feed:creator||feed==='published'?'latest':feed==='picks'?'featured':feed,page,size};
   if(popular)opts.period=period;
   if(creator)opts.creator=creator.id;
   if(query.q)opts.q=query.q;
   if(filter.value)opts.kind=filter.value;
   // Only public artwork. Validate the full recipe before offering a download.
   if(themes){
    opts.kind='cover';opts.feed='latest';
    opts.q=(uiSpec.prefix+' '+(query.q||'')).trim().slice(0,64);
   }
   if(state.value&&feed==='mine')opts.state=state.value;
   try{
    result=await read('posts?'+new URLSearchParams(opts));
    if(popular&&(result.period!==period||result.items.some(p=>!Number.isInteger(p.periodLikes)))){
     throw problem('offline');
    }
   }
   catch(e){
    if(mine||creator||e.status)throw e;
    offline=true;result={items:[],total:0};
   }
  }
  if(!ctx.active())return;
  if(previous)previous.remove();
  loading.remove();
  if(moderating){
   const count=el('span','queue-total',result.total);
   choices.querySelector('.queues [aria-current]').append(count);
  }
  if(offline)container.append(el('p','warn',message({code:'offline'})));
  if(themes){
   result.items=result.items.filter(post=>post.theme||looks.extract(post).theme);
   container.append(desc('在编辑器的「外观」里搭配颜色和字体，点「分享主题」投稿。','Open Appearance in the editor, choose colors and a font, then select Share theme.'));
  }
  const filled=seed.length&&result.items.length>0;
  if(result.items.length)container.append(row('work-grid',...result.items.map((item,index)=>tile(item,
   popular?{period,position:(page-1)*size+index+1}:null))));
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
  }else if(!offline&&!seed.length&&!result.items.length){
   const empty=query.q||filter.value||state.value;
   const cta=empty?tagLink(t('清除筛选','Clear filters'),'#'+path+(popular?'?period='+period:'')):
    feed==='mine'||(creator&&creator.id===session.user?.id)?tagLink(t('投稿','Submit'),'#submit','btn','plus'):
    feed==='picks'?tagLink(t('从已发布作品中挑选','Choose from published work'),'#published'):
    creator||moderating?null:explore||feed==='projects'?tagLink(t('浏览官方示例','Browse sample projects'),'#examples'):
    tagLink(t('浏览工坊','Visit workshop'),'#workshop');
   container.append(row('empty',el('h2','',empty?t('没有匹配的作品','No results'):feed==='reports'?t('暂无作品举报','No open post reports'):feed==='review'?t('暂无待审稿件','No posts awaiting review'):t('这里还没有作品','No posts yet')),cta));
  }
  if(!local)container.append(pagination(path,query,page,result.total,size));
  if(feed==='reports'&&page===1&&session.discussion)await commentReports(ctx,container);
 }
 async function profilePage(ctx,uid){
  const personal=!uid,studioPage=uid==='studio',user=personal?session.user.id:uid;
  if(!studioPage&&!/^-?[1-9][0-9]{0,15}$/.test(user))throw problem('missing');
  const info=studioPage?{...studio,bio:t('可直接打开的官方示例与素材。','Editable examples from AThumbNail.'),projects:examples().length,posts:builtins().length}:
   await read('creators/'+user);
  if(!ctx.active())return;
  const mine=info.id===session.user?.id;
  const handle=info.id<0?el('span','subtle','@'+info.login):link('@'+info.login,'https://github.com/'+encodeURIComponent(info.login),'subtle');
  if(handle.tagName==='A'){handle.target='_blank';handle.rel='noopener noreferrer'}
  const who=row('intro',row('name',heading(info.name),studioPage?icon('badge'):info.official===true?opBadge():null),handle);
  if(!studioPage&&(mine||owner())){
   const id=action('ID '+info.id,()=>copy(String(info.id)),'text-link profile-id','copy');
   id.title=t('复制账号 ID','Copy account ID');who.append(id);
  }
  if(info.reviewerBadge===true)who.firstChild.append(el('b','reviewer-title',t('审核员','Reviewer')));
  if(info.supporter===true)who.firstChild.append(el('b','support-badge',t('赞助者','Supporter')));
  if(info.bio)who.append(el('p','bio',info.bio));
  const stats=row('stats');
  for(const [count,label] of [[info.posts,t('作品','Posts')],[info.projects,t('工程','Projects')],[info.featured,t('精选','Featured')],[info.followers,t('粉丝','Followers')]]){
   if(count!=null)stats.append(group('span','',el('b','',count),label));
  }
  who.append(stats);
  if(!studioPage&&Number.isInteger(info.posts)&&Number.isInteger(info.projects)&&Number.isInteger(info.featured)){
   // These are activity milestones derived from the published catalogue.
   // No wallet, entitlement changes, client counters or payment routes.
   const score=info.posts*10+info.projects*5+info.featured*15;
   const level=1+Math.floor(Math.sqrt(score/25));
   const current=(level-1)**2*25,target=level**2*25;
   const panel=el('details','creator-score');
   const meter=el('progress');meter.value=score-current;meter.max=target-current;
   meter.setAttribute('aria-label',t('距离下一级','Level progress'));
   const label=el('summary');
   label.append(el('b','',t('创作等级','Creator')+' Lv.'+level),meter,el('span','',score+' / '+target+' '+t('积分','points')));
   panel.append(label,el('p','',t('公开作品每件 10 分，附工程加 5 分，入选精选再加 15 分。积分随已公开的作品变化，仅用于展示创作等级。','Each public post earns 10 points, plus 5 for an included project and 15 for a featured post. Points track current publications and show creator level only.')));
   who.append(panel);
  }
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
   await write('logout',{});
   try{const c=new BroadcastChannel('ath-community-access');c.postMessage('signed-out');c.close()}catch{}
   session={...session,user:null,csrf:null,support:null};discard();goto('featured');
  },'text-link'));
  screen.replaceChildren(row('profile',avatar(info),who,side));
  if(mine)screen.append(personalNav('me'));
  await gallery(ctx,'creator',info);
 }
 function supportPanel(ctx){
  let state=session.support;
  const pane=el('section','compact support-panel');
  const updated=el('div','support-status');updated.setAttribute('aria-live','polite');
  const date=s=>new Date(s*1000).toLocaleString(isEN()?'en':'zh-CN',{dateStyle:'medium',timeStyle:'short'});
  const check=action(t('刷新状态','Refresh status'),async()=>{
   const info=await read('session');
   if(!ctx.active())return;
   if(!info.support||!info.user||info.user.id!==session.user.id){pane.remove();return}
   state=info.support;session=info;
   if(state.linked||!state.pending)issued=null;
   draw();
  },'text-link');
  let issued=null;
  async function issue(){
   if(state.pending&&!await confirmBox(t('换一个绑定码？','Replace your code?'),
     t('旧码会立即失效。如果已在订单中留言，请先刷新状态。','The previous code will stop working. Refresh first if you already used it.'),
     t('生成新码','Replace code')))return;
   if(!ctx.active())return;
   const result=await write('support/code',{});
   if(!ctx.active())return;
   issued=result;state.pending=issued.until;draw();
  }
  function draw(){
   const live=state.active;
   const head=live?t('赞助者','Supporter'):t('爱发电','Afdian');
   const open=tagLink(t('前往爱发电','Open Afdian'),state.home,'btn border','external');
   open.target='_blank';open.rel='noopener noreferrer';
   pane.replaceChildren(row('compact-heading',el('h2','',head),check),updated);
   if(live){
    updated.textContent=t('有效至 ','Active until ')+date(state.until);
    pane.append(desc('个人主页会显示赞助者头衔。投稿可附上 B 站视频，稿件优先送审，仍需审核通过。',
     'Your profile shows a supporter badge. Submissions may include a Bilibili video and get earlier review. Approval is still required.'));
    const items=row('buttons');
    if(state.theme){
     const theme=tagLink(t('下载主题','Download theme'),api+'support/theme','btn soft');
     theme.download='AThumbNail-Supporter.theme.json';items.append(theme);
    }
    const build=state.preview;
    if(build){
     const snap=tagLink(t('下载快照版','Download preview'),api+'support/snapshot','btn soft');
     snap.download=build.name;items.append(snap);
    }
    if(items.children.length)pane.append(items);
    if(state.theme)pane.append(desc('在编辑器的「外观」中导入主题 JSON。','Import the theme JSON in Appearance.'));
    if(build)pane.append(el('code','snapshot-checksum',build.name+' · '+(build.bytes/1048576).toFixed(1)+' MiB\nSHA-256 '+build.sha256));
   }else if(!state.linked){
    updated.textContent=t('首次赞助时，把完整绑定码填入订单留言。请勿公开绑定码，续期无需再填写。',
     'For your first sponsorship, put the entire code in the order message. Keep the code private. Renewals do not need a code.');
    pane.append(desc('仅保存绑定和核验所需的摘要与有效期。确认后主页会显示赞助者头衔。',
     'We keep the binding and verification digests and expiry. A badge will appear on your profile after verification.'));
    if(issued){
     const field=input('support-code',24,issued.code);field.readOnly=true;field.autocomplete='off';field.onclick=()=>field.select();
     const copy=action(t('复制','Copy'),async()=>{
      try{await navigator.clipboard.writeText(field.value);toast(t('绑定码已复制','Code copied'))}
      catch{field.focus();field.select();toast(t('请手动复制选中的绑定码','Copy the selected code'))}
     },'btn soft');
     pane.append(row('binding-code',labelled(t('一次性绑定码','One-time code'),field),copy));
    }
    if(state.pending)pane.append(desc('绑定码有效至 '+date(state.pending)+'。核验可能需要几分钟。','Code valid until '+date(state.pending)+'. Verification may take a few minutes.'));
    pane.append(action(state.pending?t('更换绑定码','Replace code'):t('生成绑定码','Get a code'),issue,'btn soft'));
   }else{
    updated.textContent=t('账号已绑定，当前未确认有效赞助。续期后可直接刷新状态。',
      'Account linked. No current sponsorship confirmed. Refresh after renewal.');
   }
   pane.append(row('buttons',open));
  }
  draw();return pane;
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
  form.append(row('name',preview,heading(t('编辑资料','Edit profile'))),user.id<0?
   desc('公开的社区账号为 @'+user.login,'Your public community handle is @'+user.login):
   desc('公开的 GitHub 登录名为 @'+user.login,'Your public GitHub login is @'+user.login),
   labelled(t('昵称','Display name'),name),labelled(t('简介','Bio'),about),choices,row('buttons',save,tagLink(t('取消','Cancel'),'#me','btn border')));
  form.onsubmit=async e=>{
   e.preventDefault();if(save.disabled)return;save.disabled=true;
   try{const updated=await write('profile',{name:name.value,bio:about.value,color});
    Object.assign(session.user,updated);if(ctx.active()){toast(t('已更新资料','Profile saved'));goto('me')}}
   catch(e){announce(e)}finally{save.disabled=false}
  };
  screen.replaceChildren(personalNav('settings'),form);
  if(session.support)screen.append(supportPanel(ctx));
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
    if(response.status===401){session.user=null;navigation();return login(current.split('?')[0])}
    if(!response.ok)throw problem(response.status===404?'missing':response.status===403?'blocked':'offline');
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
 // Comments always follow the public state of the current work. A cursor
 // keeps older pages stable when new replies arrive between two requests.
 function commentRow(ctx,slug,v,refresh,review=false){
  const identity=row('comment-person',author(v.author));
  if(v.creator)identity.append(el('span','creator-mark',t('作者','Creator')));
  const date=el('time','subtle',new Date(v.created*1000).toLocaleString(isEN()?'en':'zh-CN',{dateStyle:'medium',timeStyle:'short'}));
  date.dateTime=new Date(v.created*1000).toISOString();identity.append(date);
  const item=group('article','comment-entry',identity,el('p','comment-body',v.body));
  const tools=row('comment-tools');
  if(review)tools.append(tagLink(t('查看作品','View work')+' · '+(v.title||slug),'#post/'+slug,'text-link'));
  const perform=(name,op,detail,reason=false)=>action(name,async()=>{
   const note=await confirmBox(name,detail,name,reason);
   if(!note||!ctx.active())return;
   await write('comments/'+slug,{id:v.id,action:op,...(reason?{reason:note}:{})});
   if(!ctx.active())return;
   if(op==='report')toast(t('已提交举报','Report sent'));
   else await refresh();
  },'text-link');
  if(v.reports?.length){
   item.append(el('p','comment-reports',t('举报说明','Reports')+' · '+v.reports.join(' / ')));
   tools.append(perform(t('忽略举报','Dismiss reports'),'dismiss',t('保留这条评论并清除举报。','Keep this comment and clear its reports.')));
  }
  if(session.user&&!session.user.blocked){
   if(v.deletable)tools.append(perform(t('删除评论','Delete comment'),'delete',t('删除后无法恢复。','This permanently removes the comment.')));
   else tools.append(perform(t('举报评论','Report comment'),'report',t('写下原因，只有管理员能查看。','Only moderators can see your report.'),true));
  }
  if(tools.childElementCount)item.append(tools);
  return item;
 }
 function discussion(ctx,id){
  const section=el('section','discussion'),count=el('span','comment-count');
  const title=group('h2','',t('评论','Comments'),count);
  section.setAttribute('aria-label',t('作品评论','Comments'));
  const list=el('div','comment-list'),status=el('p','subtle thread-status');
  status.setAttribute('role','status');
  let before=null,serial=0;
  const focusComment=nID.test(ctx.query.comment||'')?Number(ctx.query.comment):0;
  const endpoint='comments/'+id;
  const more=action(t('查看更多评论','More comments'),()=>fetchRows(true),'btn border');
  more.hidden=true;
  async function fetchRows(append=false){
   const ticket=++serial;
   if(!append)more.hidden=true;
   status.textContent=t('正在加载评论…','Loading comments…');
   try{
    const anchor=ticket===1?focusComment:0;
    const page=await read(endpoint+(append&&before?'?before='+before:anchor?'?before='+(anchor+1):''));
    if(ticket!==serial||!ctx.active())return;
    if(!append)list.replaceChildren();
    count.textContent=String(page.total);
    for(const v of page.items){
     const item=commentRow(ctx,id,v,()=>fetchRows());list.append(item);
     if(anchor&&v.id===anchor){
      item.classList.add('inbox-target');
      requestAnimationFrame(()=>{if(ctx.active())item.scrollIntoView({block:'center'})});
     }
    }
    if(anchor&&page.total>page.items.length)status.before(action(t('查看最新评论','Show latest comments'),async b=>{b.remove();await fetchRows()},'text-link'));
    before=page.before;more.hidden=!before;
    status.textContent=page.total?'':t('还没有评论','No comments yet');
   }catch{
    if(ticket!==serial||!ctx.active())return;
    status.replaceChildren(action(t('评论未载入，重试','Comments unavailable. Retry'),()=>fetchRows(append),'text-link'));
   }
  }
  section.append(title);
  if(!session.user){
   section.append(action(t('登录后发表评论','Sign in to comment'),()=>login('post/'+id),'btn soft'));
  }else if(!session.user.blocked){
   const form=el('form','comment-form'),field=input('comment',500,'','textarea');
   field.rows=2;field.required=true;field.placeholder=t('写评论…','Write a comment…');
   field.setAttribute('aria-label',t('写评论','Write a comment'));
   const send=el('button','btn',t('发表评论','Comment')),size=el('span','subtle','0 / 500');
   send.type='submit';send.disabled=true;
   const check=()=>{size.textContent=field.value.length+' / 500';send.disabled=!field.value.trim()||field.disabled};
   field.oninput=check;
   field.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!send.disabled){e.preventDefault();form.requestSubmit(send)}};
   form.append(field,row('comment-send',size,send));
   form.onsubmit=async e=>{
    e.preventDefault();
    if(send.disabled||!field.value.trim()||!ctx.active())return;
    field.disabled=send.disabled=true;
    try{
     await write(endpoint,{body:field.value.trim()});
     if(!ctx.active())return;
     field.value='';await fetchRows();toast(t('评论已发布','Comment posted'));
    }catch(err){if(ctx.active())announce(err)}
    finally{field.disabled=false;check()}
   };
   section.append(form);
  }else section.append(desc('当前账号不能发表评论。','Your account cannot post comments.'));
  section.append(list,status,more);fetchRows();return section;
 }
 async function commentReports(ctx,container){
  const panel=el('section','discussion flagged-comments');container.append(panel);
  async function load(){
   try{
    const {items}=await read('comment-reports');
    if(!ctx.active())return;
    panel.replaceChildren(group('h2','',t('评论举报','Comment reports'),el('span','comment-count',items.length)));
    if(!items.length)return;
    for(const v of items)panel.append(commentRow(ctx,v.target,v,load,true));
   }catch{if(ctx.active())panel.replaceChildren(action(t('评论举报未载入，重试','Retry loading reported comments'),load,'text-link'))}
  }
  await load();
 }
 // Local conversion never hands the selected .athumb file to the API.
 // The isolated stock editor receives no storage token, draft or file URL.
 async function publicProject(file,title){
  const local=file instanceof File,raw=local&&/\.athumb$/i.test(file.name);
  if(local&&file.size>(raw?128*1024*1024:2359296))throw problem(raw?'projectSize':'size');
  let code='';
  if(!raw){
   const text=local?(await file.text()).trim():file;
   if(text.startsWith('ATW1:'))code=safeCode(text);
   else{
    const saved=validatePack(text);
    if(saved.kind!=='template')throw problem('recipe');
    code=saved.code;
   }
  }
  const frame=el('iframe');frame.title=t('检查投稿副本','Check public copy');frame.hidden=true;
  const url=new URL('../editor/index.html?public-copy=1',location.href);
  let timer;
  try{
   const prepare=async()=>{
    await new Promise((ok,fail)=>{
     frame.onload=ok;frame.onerror=()=>fail(problem('converter'));
     frame.src=url.href;document.body.append(frame);
    });
    const w=frame.contentWindow;
    if(w.location.origin!==location.origin||w.location.pathname!==url.pathname)throw problem('converter');
    const W=w.CoverStudio?.workshop;
    if(!await W?.stockReady)throw problem('converter');
    // Do not load imported texture packs or run the normal project opener.
    const copy=raw?await W.copyProject(new w.File([file],'project.athumb'),title):{recipe:W.decode(code),changes:[]};
    if(copy.recipe.type!=='template')throw problem('recipe');
    if(copy.recipe.data.fx.length>24&&session?.templateEffects!==48)throw problem('effectsLimit');
    const preview=await W.preview(copy.recipe);
    const result=W.transfer(copy.recipe,preview);
    return {...validatePack(JSON.stringify(result)),changes:Array.from(copy.changes)};
   };
   return await Promise.race([prepare(),new Promise((_,fail)=>{timer=setTimeout(()=>fail(problem('converter')),60000)})]);
  }catch(e){throw problem(['converter','effectsLimit'].includes(e?.code)?e.code:'projectFile')}
  finally{clearTimeout(timer);frame.remove()}
 }
 function projectChanges(copy){
  const view=el('div','project-changes');
  for(const text of copy.changes||[])view.append(el('span','',text));
  view.append(desc('提交前请检查标题、文字和隐藏图层。','Check the title, text and hidden layers before sharing.'));
  return view;
 }
 function projectReview(ctx,p){
  const self=p.author.id===session.user?.id,job=p.attachment;
  const canReviewProject=owner()||(self&&mayReviewOwn());
  if(!self&&!(owner()&&job))return null;
  const panel=el('section','review-project');
  const label=p.project?t('更新工程','Update project'):t('补传工程','Attach a project');
  const send=async(action,data={})=>{
   const message=await write('posts/'+p.id+'/attachment',{version:p.version,ticket:job?.ticket,action,...data});
   if(!ctx.active())return;
   toast(action==='submit'?t('工程已送审，原作继续展示。','Project submitted. Your cover stays online.'):
    action==='approve'?t('工程已发布','Project published'):action==='return'?t('工程已退回','Project returned'):t('已撤回补传','Submission withdrawn'));
   if(['approve','return'].includes(action))goto('review',true);
   else await render();
   return message;
  };
  const show=copy=>{
   const thumb=el('img');thumb.alt=t('投稿工程预览','Public project preview');thumb.src=copy.image;
   return row('project-proof',thumb,projectChanges(copy));
  };
  if(job?.state==='pending'){
   const tools=row('buttons'),proof=el('div');
   panel.append(el('strong','',t('工程补传审核中','Project awaiting review')),
    desc('当前封面和已通过的工程继续公开。','The current cover and accepted project remain available.'),tools,proof);
   const check=action(t('核对工程','Review project'),async()=>{
    const copy=await publicProject(job.code,p.title);
    if(!ctx.active())return;
    proof.replaceChildren(show(copy));
    if(canReviewProject){
     const decisions=row('buttons',action(t('通过工程','Approve project'),async()=>{
      if(await confirmBox(t('发布工程','Publish project'),t('只更新附件，封面和精选状态不变。','Update the attachment and retain the cover and featured status.'),t('通过','Approve'))&&ctx.active())await send('approve');
     }));
     proof.append(decisions);
    }
    check.hidden=true;
   },'btn soft','layers');
   tools.append(check,action(t('复制待审码','Copy for review'),()=>copy(safeCode(job.code)),'text-link'));
   if(self)tools.append(action(t('撤回补传','Cancel attachment'),async()=>{
    if(await confirmBox(t('撤回补传','Withdraw project'),t('保留原作品，取消本次补传。','This cancels the update but keeps your work online.'),t('撤回','Withdraw'))&&ctx.active())await send('withdraw');
   },'text-link'));
   if(canReviewProject)tools.append(action(t('退回工程','Return project'),async()=>{
    const reason=await confirmBox(t('退回工程','Return project'),t('仅退回附件，说明将发给作者。','Only the attachment will be returned. The author will see the reason.'),t('退回','Return'),true);
    if(reason&&ctx.active())await send('return',{reason});
   },'text-link'));
  }else if(self){
   if(job?.note)panel.append(el('p','warn',t('补传已退回 · ','Project returned · ')+job.note));
   const details=group('details','attach-more',group('summary','text-link',icon('layers'),label));
   const file=el('input');file.type='file';file.accept='.athumb,.atwork.json,.atw,application/json';file.id='project-file';
   const pick=group('label','btn soft file-button',icon('layers'),t('选择工程或投稿包','Choose a project or package'),file);
   const status=el('p','subtle');status.setAttribute('role','status');
   const preview=el('div'),consent=tick(t('确认预览，可供他人下载和套用。','I reviewed this copy and permit others to download and reuse it.'));
   const submit=action(t('提交工程审核','Submit project'),async()=>{
    if(ready&&consent.field.checked&&ctx.active()){
     file.disabled=true;consent.field.disabled=true;
     try{await send('submit',{code:ready.code,consent:true,share:true})}
     finally{file.disabled=false;consent.field.disabled=false}
    }
   });
   const final=row('project-send',consent.node,submit);
   let ready=null;
   final.hidden=true;submit.disabled=true;
   consent.field.onchange=()=>{submit.disabled=!consent.field.checked||!ready};
   file.onchange=async()=>{
    const local=file.files[0];file.value='';
    if(!local||!ctx.active())return;
    file.disabled=true;ready=null;consent.field.checked=false;submit.disabled=true;final.hidden=true;preview.replaceChildren();
    status.textContent=t('正在本机生成副本…','Preparing a local copy…');
    try{
     const result=await publicProject(local,p.title);
     if(!ctx.active())return;
     ready=result;status.textContent=t('待提交的工程','Project to submit');
     preview.append(show(ready));final.hidden=false;
    }catch(e){if(ctx.active())status.textContent=message(e)}
    finally{file.disabled=false}
   };
   details.append(desc('原作继续展示。选择 .athumb 会在本机替换个人皮肤和图片，也可用 .atwork.json 或 .atw。','Your work stays online. Choose an .athumb for local skin and image replacement, or use .atwork.json or .atw.'),pick,status,preview,final);
   panel.append(details);
  }
  return panel;
 }
 function attachments(post){
  const p=post,box=row('attachments');
  const publicPost=p.state==='published';
  if(p.locked){
   if(session.user?.blocked)return row('notice',desc('此账号暂时无法使用社区资源。','Resource access for this account is restricted.'));
   const label=p.project?t('登录后打开或下载工程','Sign in to open or download'):p.theme?t('登录后下载或套用主题','Sign in to use this theme'):t('登录后下载或套用资源','Sign in to use this resource');
   const button=action(label,()=>{session.user=null;navigation();login('post/'+p.id)},'btn','users');
   return row('member-only',button,desc('首次用邮箱验证码或 GitHub 登录会自动注册。','Your first email or GitHub sign-in creates a free account.'));
  }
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
    const {liked,likes,saved,saves}=await versioned(p,key,{on:!p[field]});
    Object.assign(p,{liked,likes,saved,saves});draw();
   },'btn soft',glyph);
   function draw(){
    b.lastElementChild.textContent=label();
    b.setAttribute('aria-pressed',String(p[field]));
   }
   draw();items.append(b);
  }
  toggle('like','liked','like',()=>(p.liked?t('已赞','Liked'):t('点赞','Like'))+' '+p.likes);
  toggle('save','saved','save',()=>(p.saved?t('已收藏','Saved'):t('收藏','Save'))+(Number.isSafeInteger(p.saves)?' '+p.saves:''));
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
  const canFeature=owner()||!editable;
  if((editable?mayReviewOwn():mayReview())&&(p.state==='pending'||(p.state==='published'&&canFeature))){
   const review=row('buttons');
   panel.append(el('h2','',t('审核','Review')));
   if(p.reports?.length){
    panel.append(group('details','reports',el('summary','',t('举报说明','Reports')+' · '+p.reports.length),...p.reports.map(r=>el('p','',r))));
    if(p.state==='published')review.append(op(t('忽略举报','Dismiss reports'),'dismiss',t('清空本次举报并保留作品。','Remove these reports and keep the post.')));
   }
   const premise=t('已核对署名、预览及可下载的内容。','I have checked the attribution, preview, and any attachments.');
   if(p.state==='pending'){
    review.append(op(t('通过','Publish'),'publish',premise,false,'btn'));
    if(canFeature)review.append(op(t('通过并精选','Publish & feature'),'pick',premise));
   }
   else review.append(p.featured?
    op(t('移出精选','Unfeature'),'unfeature',t('作品仍会公开。','The entry will still be public.')):
    op(t('加入精选','Feature'),'feature',t('这件作品将出现在官网精选栏目。','Feature this entry in the homepage gallery.')));
   if(owner()||p.state==='pending')review.append(op(t('退回作者','Return to author'),'return',t('作者会看到以下说明。已发布的作品将停止展示。','The author will receive the note below. Published work will be hidden.'),true,'btn danger'));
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
    desc('只有管理员能看到举报说明。请勿填写个人联系方式。','Only the administrator can see this report. Omit personal contact details.'),
    row('buttons',send,tagLink(t('取消','Cancel'),'#post/'+p.id)));
   form.onsubmit=async e=>{
    e.preventDefault();if(send.disabled||!reason.value.trim())return;send.disabled=true;
    try{await versioned(p,'report',{reason:reason.value.trim()});if(ctx.active()){toast(t('已提交给管理员','Report sent'));goto('post/'+id,true)}}
    catch(error){announce(error)}finally{send.disabled=false}
   };
   screen.replaceChildren(form);return;
  }
  const lead=el('img');lead.src=image(p);lead.alt=p.title;
  const {theme,text}=looks.extract(p);
  const published=p.state==='published',view=theme||p.theme?'workshop':p.project?'projects':p.kind==='cover'?'latest':'workshop';
  const entry=published?(p.example&&view!=='workshop'?'examples':view):p.author.id===session.user?.id?'mine':'review';
  const info=row('post-info',row('kicker',
   el('span','',p.example?t('官方示例','Sample project'):published?(p.featured?t('精选','Featured'):theme?t('界面主题','UI theme'):kindName(p.kind)):stages()[p.state]),
   p.example||published?null:el('time','subtle',when(p.updated))),heading(p.title),author(p.author,true));
  const meta=window.athPostDetails(p,session.user,read);
  if(meta)info.append(meta);
  if(text)info.append(el('p','caption',text));
  if(p.author.supporter===true&&/^BV[A-Za-z0-9]{10}$/.test(p.video)){
   const video=tagLink(t('在哔哩哔哩看视频','Watch on Bilibili'),'https://www.bilibili.com/video/'+p.video+'/','text-link','external');
   video.target='_blank';video.rel='noopener noreferrer';info.append(video);
  }
  if(theme)info.append(looks.details(theme,true));
  if(p.source)info.append(tagLink(t('源自 · ','Based on · ')+p.source.title,'#post/'+p.source.id,'text-link','layers'));
  if(p.tags.length)info.append(row('tag-list',...p.tags.map(word=>link('#'+word,'#latest?q='+encodeURIComponent(word)))));
  const files=attachments(p);if(files)info.append(files);
  if(session.discussion&&published&&!theme&&!p.theme&&!p.example&&['cover','template'].includes(p.kind)){
   const queue=projectReview(ctx,p);if(queue)info.append(queue);
  }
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
   const controls=manage(ctx,p);if(controls)(published?info:screen).append(controls);
  }
  if(published&&session.discussion)info.parentElement.append(discussion(ctx,id));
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
  const bundle=el('input');bundle.type='file';bundle.accept=(session.discussion?'.athumb,':'')+'.atwork.json,.atw,application/json';bundle.id='package';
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
  const replaced=el('div','project-check'),extra=group('details','attach-more',el('summary','text-link',t('附上工程（可选）','Attach a project (optional)')));
  let attached=null;
  if(session.discussion&&!theme){
   const file=el('input');file.type='file';file.accept=bundle.accept;file.id='cover-project-file';
   const summary=el('div');
   const reset=()=>{attached=null;summary.replaceChildren();consent.field.checked=share.field.checked=false;sync()};
   file.onchange=async()=>{
    const picked=file.files[0];file.value='';
    if(!picked||working||!ctx.active())return;
    reset();busy(true);dirty();
    try{
     summary.replaceChildren(desc('正在本机生成副本…','Preparing a local copy…'));
     const result=await publicProject(picked,title.value.trim());
     if(!ctx.active())return;
     const thumb=el('img');thumb.src=result.image;thumb.alt=t('投稿工程预览','Project preview');
     attached=result;
     summary.replaceChildren(row('project-proof',thumb,projectChanges(result)),
      action(t('移除附件','Remove project'),()=>{reset();dirty()},'text-link'));
    }catch(e){if(ctx.active()){reset();error(e)}}
    finally{busy(false);sync()}
   };
   extra.append(desc('投稿副本会替换私人皮肤和图片，原工程不变。支持 .athumb、.atwork.json 和 .atw。','Personal skins and images are replaced in the shared copy. Your original stays unchanged. Supports .athumb, .atwork.json and .atw.'),
    group('label','btn soft file-button',icon('layers'),t('选择工程','Choose a project'),file),summary);
   how.textContent=t('选择 .athumb 生成投稿副本，或导入 .atwork.json、粘贴 ATW1 投稿码。','Choose an .athumb to make a public copy, import .atwork.json or paste an ATW1 code.');
  }
  const custom=group('details','code-area',el('summary',''),how,labelled(t('投稿码','Submission code'),code));
  const workshop=group('div','resource-options',row('resource-line',labelled(t('分类','Type'),kind),loadPack),custom);
  const optional=group('details','extra-fields',el('summary','',t('说明和标签（可选）','Description and tags (optional)')),
   labelled(t('说明','Description'),caption),labelled(t('标签','Tags'),tags));
  const video=session.support?.active&&!theme?input('video',512,post?.video||''):null;
  if(video){
   video.placeholder='BV…';
   optional.append(labelled(t('相关 B 站视频链接或 BV 号','Related Bilibili link or BV ID'),video));
  }
  optional.open=!!(caption.value||tags.value||video?.value);
  const note=el('p','warn');note.setAttribute('role','alert');note.hidden=true;
  const save=el('button','btn border',t('保存草稿','Save draft')),send=el('button','btn',t('提交审核','Submit for review'));
  save.type=send.type='submit';save.value='draft';send.value='pending';
  let data='',working=false,suggested='',assets=!!(post&&(post.kind!=='cover'||post.code));
  const photoTab=action(t('发作品','Post an image'),()=>switchMode(false),'','photo');
  const assetTab=action(t('分享素材','Share a resource'),()=>switchMode(true),'','layers');
  const modes=row('publish-modes',photoTab,assetTab);
  modes.setAttribute('role','group');modes.setAttribute('aria-label',t('投稿方式','Submission type'));
  const labels=[send.textContent,save.textContent];
  const transfer=el('span','submission-status');
  transfer.setAttribute('role','status');transfer.hidden=true;
  let previous=null;
  const busy=value=>{
   if(!value){
    send.textContent=labels[0];save.textContent=labels[1];
    transfer.textContent='';transfer.hidden=true;
   }
   working=value;save.disabled=send.disabled=value;
   form.setAttribute('aria-busy',String(value));form.querySelectorAll('fieldset').forEach(n=>{n.disabled=value});
   photoTab.disabled=assetTab.disabled=value;
  };
  async function submitPost(content){
   // Reuse the receipt only for an unchanged submission, including its image.
   if(!previous||Object.keys({...previous.data,...content}).some(k=>
     k==='tags'?JSON.stringify(previous.data.tags)!==JSON.stringify(content.tags):previous.data[k]!==content[k])){
    previous={data:content,receipt:crypto.randomUUID().replaceAll('-','')};
   }
   const receipt=previous.receipt;
   const target=content.state==='pending'?send:save;
   target.textContent=target===send?t('提交中…','Submitting…'):t('保存中…','Saving…');
   note.hidden=true;
   const progress=text=>{transfer.hidden=false;transfer.textContent=text};
   const slow=setTimeout(()=>progress(t('上传中，请勿关闭页面。','Uploading. Keep this page open.')),3500);
   try{
    const result=await write('posts'+(id?'/'+id:''),session.submissionReceipts?{...content,receipt}:content);
    if(!Number.isSafeInteger(result?.id)||result.id<=0)throw problem('noReply');
    return result;
   }catch(e){
    if(!ctx.active())throw e;
    if(!['timeout','connection','noReply','unavailable','storage','duplicate'].includes(e?.code)&&!(e?.status>=500))throw e;
    clearTimeout(slow);
    if(session.submissionReceipts){
     progress(t('正在核对提交结果…','Checking submission…'));
     try{
      const saved=await read('submissions/'+receipt);
      if(Number.isSafeInteger(saved?.id)&&saved.id>0&&(!id||Number(id)===saved.id))return saved;
     }catch{}
    }
    if(['timeout','connection','noReply'].includes(e?.code)||e?.status>=500&&!['unavailable','storage'].includes(e.code))
     throw problem('unknownSubmission');
    throw e;
   }finally{clearTimeout(slow)}
  }
  function showArt(src,dimensions=''){
   preview.onload=()=>{if(preview.naturalWidth)size.textContent=preview.naturalWidth+' × '+preview.naturalHeight};
   preview.src=src;lead.replaceChildren(preview);change.hidden=false;size.textContent=dimensions;
   browse.classList.add('has-file');cover.setAttribute('aria-label',replace);
  }
  function sync(){
   const has=!!code.value.trim();
   photoTab.setAttribute('aria-pressed',String(!assets));assetTab.setAttribute('aria-pressed',String(assets));
   workshop.hidden=!assets;share.node.hidden=!assets&&!theme&&!attached;
   extra.hidden=assets||!!theme||!session.discussion;
   replaced.hidden=!assets;
   custom.querySelector('summary').textContent=has?t('已附投稿码','Code attached'):t('粘贴投稿码','Paste a code');
   status.textContent=theme?t('配色示意图','Palette preview'):assets?t('图片将作为素材预览。','This image previews the resource.'):
    attached?t('分享成品图和工程副本。','Share artwork and a project copy.'):'';
  }
  function switchMode(next){
   if(next===assets||working)return;
   assets=next;consent.field.checked=share.field.checked=false;note.hidden=true;
   if(post||code.value)dirty();
   sync();
  }
  function importPack(pack){
   replaced.replaceChildren();
   assets=pack.kind!=='cover'||!!pack.code;
   title.value=pack.title;caption.value=pack.caption;kind.value=pack.kind==='cover'?'template':pack.kind;code.value=pack.code;
   if(caption.value)optional.open=true;
   data=pack.image;showArt(data);custom.open=false;consent.field.checked=false;share.field.checked=false;sync();
  }
  const dirty=()=>{formChanged=true;note.hidden=true};
  function error(e){
   if(e?.code==='unknownSubmission'||e?.code==='duplicate'){
    note.replaceChildren(e.code==='duplicate'?t('该作品已保存。','This work is already saved. '):
     t('未收到回执，表单已保留。','No confirmation received. Your form is still here. '),
     tagLink(t('查看我的稿件','View my posts'),'#mine','text-link','external'));
    note.lastChild.target='_blank';note.lastChild.rel='noopener';
   }else note.textContent=message(e);
   note.hidden=false;note.scrollIntoView({block:'nearest'});
  }
  async function loadFiles(files,via){
   if(!ctx.active()||!files.length||working)return;
   if(files.length!==1){error(problem('oneFile'));return}
   const file=files[0],isPack=via==='package'||via==='drop'&&/\.(?:json|atw|athumb)$/i.test(file.name);
   busy(true);note.hidden=true;status.textContent=t('正在本机处理…','Preparing on this device…');
   try{
    if(!isPack){
     const art=await ATHArtwork.fromFile(file);
     if(!ctx.active())return;
     if(!title.value.trim()||title.value===suggested){
      suggested=ATHArtwork.title(file)||t('新作品','New artwork');title.value=suggested;
     }
     data=art.image;showArt(data,art.w+' × '+art.h);consent.field.checked=false;
    }else if(session.discussion&&/\.athumb$/i.test(file.name)){
     const result=await publicProject(file,title.value.trim());
     if(!ctx.active())return;
     importPack(result);replaced.replaceChildren(projectChanges(result));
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
  const main=group('fieldset','compact fields',workshop,replaced,labelled(t('作品名称','Title'),title),extra,optional);
  if(theme)main.append(looks.details(theme,false));
  if(source)main.append(tagLink(t('源自 · ','Based on · ')+source.title,'#post/'+source.id,'text-link','layers'));
  main.append(consent.node,share.node);
  form.append(left,row('compact submission-info',main,transfer,note,row('buttons',send,save)));
  form.onsubmit=async e=>{
   e.preventDefault();if(working||!e.submitter||!ctx.active())return;
   // Only a click on the primary action can send a submission to review.
   const state=e.submitter===send?'pending':'draft';
   const content={title:title.value.trim(),caption:caption.value.trim(),tags:[...new Set(tags.value.split(/[,，]/).map(x=>x.trim()).filter(Boolean))],
    kind:assets?kind.value:'cover',consent:consent.field.checked,share:(assets||!!attached)&&share.field.checked,code:assets?code.value.trim():attached?.code||'',state};
   if(id)content.version=post.version;
   if(video?.value.trim())content.video=video.value.trim();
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
    const result=await submitPost(content);
    if(!ctx.active())return;
    formChanged=false;if(!theme)discard();
    toast(state==='draft'?t('草稿已保存','Draft saved'):t('已提交审核','Submitted for review'));
    goto('post/'+result.id,true);
   }catch(err){if(ctx.active())error(err)}finally{busy(false)}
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
  const [path,params]=requested.split('?'),query=Object.fromEntries(new URLSearchParams(params));
  // Keep the previous results in place while a different time range loads.
  const keepGrid=path==='popular'&&current.split('?')[0]===path&&!!screen.querySelector('.rank-period');
  const rangeFocus=keepGrid&&!!screen.querySelector('.rank-period :focus');
  current=requested;
  const [route,id,from,...rest]=path.split('/'),ctx={path,query,active,keepGrid,rangeFocus};
  document.body.classList.remove('dev-open');
  navigation();screen.setAttribute('aria-busy','true');
  if(!keepGrid)screen.replaceChildren(el('p','loading',t('正在加载…','Loading…')));
  if(!rangeFocus)window.scrollTo({top:0,behavior:'instant'});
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
   if(!id&&['continue','desktop'].includes(route))return accessPage(ctx,route==='desktop');
   if(route==='notifications'&&!id)return await notifications(ctx);
   if(route==='admin'){
    if(!owner()||session.user.blocked)throw problem('forbidden');
    const {dashboard}=await import('./dashboard.js?v=2');
    if(!active())return;
    return await dashboard({screen,ctx,view:id||'overview',user:session.user,heading,refresh,choose,confirmBox,write});
   }
   if(queues.includes(route)&&(!mayReview()||route==='reports'&&!owner()))throw problem('forbidden');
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
   if(active()){
    screen.removeAttribute('aria-busy');
    if(!keepGrid||!screen.contains(document.activeElement))screen.focus({preventScroll:true});
   }
  }
 }
 async function refresh(){
  const index=++refreshIndex;
  let info;
  try{info=await read('session')}catch{}
  if(index!==refreshIndex)return;
  online=!!info;session=info||{user:null,configured:false};
  mailUntil=info?.emailPending?Date.now()+info.emailPending*1000:0;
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
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!formChanged)syncTasks()});
 setInterval(()=>{if(session.user&&!document.hidden&&!formChanged)syncTasks()},90000);
 window.addEventListener('pagehide',()=>{
  if(document.body.classList.contains('dev-open')||screen.querySelector('.mailbox')){
   run++;queueVersion++;screen.replaceChildren();window.athShelf.reviewNotice(null);
   if($('ask').open)$('ask').close();
  }
 });
 navigation();refresh();
})();
