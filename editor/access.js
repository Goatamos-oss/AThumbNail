/* One choice per browser session or app launch. Guest state is presentation
   only. The community service authorizes every protected resource. */
(()=>{
 'use strict';
 const editor=!!document.getElementById('editor-language');
 const desktop=editor&&['https://editor.athumbnail.invalid','athumbnail://editor'].includes(location.origin);
 const packaged=desktop||!!document.querySelector('a.web-install');
 const hosted=/^https?:$/.test(location.protocol)&&location.pathname.startsWith('/athumbnail/');
 if(editor&&!packaged||!editor&&!hosted)return;
 const base=desktop?'https://amosgame.com/athumbnail/':location.origin+'/athumbnail/';
 const storage='athumbnail.desktop.workshop',guestKey='athumbnail.guest';
 const tr=(zh,en)=>document.documentElement.lang==='en'?en:zh;
 let key='',guest=false,member='',opening=null;
 if(desktop)try{key=localStorage.getItem(storage)||''}catch{}
 function setKey(value){
  key=value;
  try{if(key)localStorage.setItem(storage,key);else localStorage.removeItem(storage)}catch{}
 }
 function visiting(){
  if(!desktop)try{
   return guest||document.cookie.split(';').some(s=>s.trim()==='ath_visit=guest')||sessionStorage.getItem(guestKey)==='1';
  }catch{}
  return guest;
 }
 function remember(value){
  guest=value;
  if(desktop)return;
  try{document.cookie='ath_visit='+(value?'guest':'; Max-Age=0')+'; Path=/athumbnail/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'')}catch{}
  try{if(value)sessionStorage.setItem(guestKey,'1');else sessionStorage.removeItem(guestKey)}catch{}
 }
 async function request(path,{body,signal,timeout=5000}={}){
  const ctl=new AbortController(),cancel=()=>ctl.abort();
  if(signal?.aborted)cancel();
  signal?.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,timeout);
  try{
   const opts={signal:ctl.signal,credentials:desktop?'omit':'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'};
   if(body){opts.method='POST';opts.headers={'Content-Type':'text/plain'};opts.body=JSON.stringify(body)}
   const macRelay=desktop&&window.aThumbDesktop&&path==='desktop/read'&&opts.method==='POST';
   if(macRelay)opts.headers['X-AThumbNail-Local']='desktop-community';
   const response=await fetch(macRelay?'/local/community/desktop/read':base+'api/community/'+path,opts);
   if(!response.ok)throw Object.assign(Error('Community'),{status:response.status});
   return await response.json();
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
 }
 async function device(action,extra={},signal){
  const token=key;
  try{return await request('desktop/read',{body:{action,token,...extra},signal})}
  catch(e){
   if(token===key&&e.status===401&&action!=='redeem'){setKey('');member=''}
   throw e;
  }
 }
 async function check(){
  if(desktop&&!key){member='';return false}
  const user=desktop?await device('status'):(await request('session',{timeout:3500})).user;
  member=user&&!user.blocked?user.name:'';
  if(member)remember(false);
  return !!member;
 }
 async function disconnect(){
  if(desktop&&key){
   const task=device('logout').catch(()=>{});
   setKey('');member='';remember(true);await task;
  }
 }
 function show(purpose,offline){
  return new Promise(resolve=>{
   const required=purpose==='resources',download=purpose==='download';
   const d=document.createElement('dialog');
   d.id='access-choice';d.setAttribute('translate','no');d.setAttribute('aria-labelledby','access-title');
   const t=tr;
   const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>';
   const feature=(path,zh,en)=>'<li>'+glyph(path)+'<span>'+t(zh,en)+'</span></li>';
   const title=required?t('登录后使用社区资源','Sign in to use shared resources'):download?t('下载 AThumbNail','Download AThumbNail'):t('开始创作','Start creating');
   d.innerHTML='<div class="access-panel"><div class="access-top"><img alt="" width="32" height="32"><b>AThumbNail</b>'+
    '<button type="button" class="access-close" aria-label="'+t('取消','Cancel')+'">'+glyph('M6 6l12 12M18 6 6 18')+'</button></div>'+
    '<h2 id="access-title">'+title+'</h2>'+
    '<p class="access-intro">'+t('已有账号可直接登录，首次验证会自动注册。','Sign in with your email or GitHub. New here? Your first sign-in creates a free account.')+'</p>'+
    '<section><strong>'+t('免费账号特权','With a free account')+'</strong><ul>'+
    feature('M3 6l9-4 9 4-9 4zM3 11l9 4 9-4M3 16l9 4 9-4','打开他人的共享工程，下载并套用工坊资源','Open shared projects and download workshop resources')+
    feature('M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5','发布作品，收藏、评论和点赞','Publish your work, save favorites, comment and like')+
    feature('M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20q2 3 4 0','接收评论、点赞、审核和精选通知','Get notified of activity, reviews and featured work')+
    '</ul></section><a class="access-primary" target="_blank" rel="noopener noreferrer">'+t('登录 / 免费注册','Sign in / Register free')+glyph('M5 12h14m-6-6 6 6-6 6')+'</a>'+
    '<form hidden><label for="desktop-pass">'+t('复制官网生成的桌面登录码，粘贴到这里。','Generate a desktop code in your browser and paste it here.')+'</label>'+
    '<div><input id="desktop-pass" type="password" maxlength="64" placeholder="ATH-…" autocomplete="off" spellcheck="false" required>'+
    '<button type="submit">'+t('登录','Sign in')+'</button></div></form>'+
    '<p class="access-status" role="status"></p>'+
    '<button type="button" class="access-guest">'+(required?t('返回预览','Back to preview'):t('使用游客登录','Continue as guest'))+'</button>'+
    '<p class="access-note">'+t('游客可免费下载软件、使用官方示例、编辑并导出自己的工程。','Guests can download the app, try built-in examples, edit local projects and export for free.')+'</p></div>';
   const $=s=>d.querySelector(s),status=$('.access-status'),form=$('form'),login=$('a');
   $('img').src='icon.svg';
   login.href=base+'community/#'+(desktop?'desktop':'continue');
   $('.access-close').hidden=purpose==='start';
   const unavailable=t('暂时无法连接官网，请稍后重试。','Cannot reach the website. Please try again later.');
   if(offline)status.textContent=unavailable;
   let channel,checking=false,waiting=false,closed=false;
   const done=ok=>{
    if(closed)return;
    closed=true;channel?.close();window.removeEventListener('focus',resume);
    document.removeEventListener('visibilitychange',resume);d.close();d.remove();resolve(ok);
   };
   async function resume(){
    if(!waiting||desktop||checking||document.hidden||closed)return;
    checking=true;
    try{if(await check())done(true)}catch{if(!closed)status.textContent=unavailable}finally{checking=false}
   }
   login.onclick=()=>{
    waiting=true;
    if(desktop){
     form.hidden=false;status.textContent='';
     $('#desktop-pass').focus();
    }
    else status.textContent=t('请在新页面完成登录，回到这里继续。','Finish signing in in the new tab, then return here.');
   };
   form.onsubmit=async e=>{
    e.preventDefault();
    const field=$('input'),btn=$('form button'),value=field.value.trim();
    const invalid=t('登录码无效或已过期，请在官网重新生成。','Invalid or expired code. Generate another on the website.');
    if(!desktop||btn.disabled)return;
    if(!/^ATH-[A-Za-z0-9_-]{43}$/.test(value)){status.textContent=invalid;return}
    btn.disabled=true;status.textContent=t('正在连接…','Connecting…');
    try{
     const result=await device('redeem',{token:value.slice(4)});
     if(closed)return;
     field.value='';setKey(result.token);member=result.name;remember(false);done(true);
    }catch(err){status.textContent=err.status===401?invalid:unavailable}finally{btn.disabled=false}
   };
   $('.access-close').onclick=()=>done(false);
   $('.access-guest').onclick=()=>{if(!required)remember(true);done(!required)};
   d.addEventListener('cancel',e=>{e.preventDefault();if(purpose!=='start')done(false)});
   for(const type of ['keydown','keyup','click'])d.addEventListener(type,e=>e.stopPropagation());
   if(!desktop){
    window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);
    try{channel=new BroadcastChannel('ath-community-access');channel.onmessage=resume}catch{}
   }
   document.body.append(d);d.showModal();
  });
 }
 async function enter(purpose){
  if(purpose!=='resources'&&visiting())return true;
  if(opening)return false;
  opening=(async()=>{
   let offline=false;
   try{if(await check())return true}catch(e){offline=e.status!==401}
   return show(purpose,offline);
  })();
  try{return await opening}finally{opening=null}
 }
 window.athAccess={begin:()=>enter('start'),signIn:()=>enter('resources'),check,disconnect,desktop,
  get member(){return member},readPost:(id,signal)=>device('post',{id},signal)};
 // The actual editor gates its own startup, including direct template URLs.
 // The self-updater, checksums and sample project files stay independent.
 let replay=null;
 async function intercept(e){
  const a=e.target.closest?.('a[href]');
  if(!a||a===replay||e.defaultPrevented||e.type==='auxclick'&&e.button!==1)return;
  if(!a.matches('a[download$=".exe"],a[href$=".deb"]')||visiting())return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!await enter('download')||!a.isConnected)return;
  replay=a;
  try{a.click()}finally{replay=null}
 }
 if(!desktop){
  document.addEventListener('click',intercept,true);
  document.addEventListener('auxclick',intercept,true);
 }
})();
