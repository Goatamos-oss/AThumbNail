/* Every editing session starts with a fresh server response. The desktop
   credential grants read-only workshop access. Public pages need no ticket. */
(()=>{
 'use strict';
 const tools=!!document.getElementById('tools-root');
 const editor=!!document.getElementById('editor-language');
 if(!editor&&!tools)return;
 const root=document.documentElement;
 const desktop=editor&&((location.protocol==='https:'&&location.host==='editor.athumbnail.invalid')||
   (location.protocol==='athumbnail:'&&location.hostname==='editor'));
 const base=desktop?'https://amosgame.com/athumbnail/':new URL('../',location.href).href;
 const storage='athumbnail.desktop.workshop';
 const tr=(zh,en)=>root.lang==='en'?en:zh;
 const maxInterruption=10*60*1000;
 let key='',user=null,expires=0,offlineUntil=0,locked=true,started=false,checking=null,opening=null;
 let changed=0,refreshTime=0,alarm,offlineTimer,channel,previous='';
 const invalid=e=>e?.status===401||e?.status===403;
 const tag=p=>p?(desktop?p.name:String(p.id)):'';
 const allowed=()=>!!user&&!locked;
 const ready=new Promise(resolve=>window.addEventListener('ath-access-approved',()=>resolve(true),{once:true}));
 if(desktop)try{key=localStorage.getItem(storage)||''}catch{}
 else try{
  sessionStorage.removeItem('athumbnail.guest');
  if(document.cookie.includes('ath_visit='))document.cookie='ath_visit=; Max-Age=0; Path=/athumbnail/; SameSite=Lax';
 }catch{}
 function setKey(value){
  key=value;changed++;
  try{if(key)localStorage.setItem(storage,key);else localStorage.removeItem(storage)}catch{}
 }
 async function request(path,{body,signal,timeout=8500}={}){
  const ctl=new AbortController(),cancel=()=>ctl.abort();
  if(signal?.aborted)cancel();
  signal?.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,timeout);
  try{
   const opts={signal:ctl.signal,credentials:desktop?'omit':'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'};
   if(body){opts.method='POST';opts.headers={'Content-Type':'text/plain'};opts.body=JSON.stringify(body)}
   const macRelay=desktop&&window.aThumbDesktop&&path==='desktop/read'&&opts.method==='POST';
   if(macRelay)opts.headers['X-AThumbNail-Local']='desktop-community';
   const res=await fetch(macRelay?'/local/community/desktop/read':base+'api/community/'+path,opts);
   if(!res.ok)throw Object.assign(Error('Community'),{status:res.status});
   return await res.json();
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
 }
 async function device(action,extra={},signal){
  const token=key;
  try{return await request('desktop/read',{body:{action,token,...extra},signal})}
  catch(e){
   if(token===key&&invalid(e)&&action!=='redeem'&&action!=='logout'){
    setKey('');if(started)lock('expired');
   }
   throw e;
  }
 }
 function active(p){
  if(!p||p.blocked||typeof p.name!=='string'||!p.name.trim())return false;
  return desktop?Number.isSafeInteger(p.expires)&&p.expires*1000>Date.now():
   Number.isSafeInteger(p.id)&&p.id!==0;
 }
 async function decide(p){
  const epoch=changed,decoration=p?.supporter===true?await window.athInterface?.accept(p):null;
  if(epoch!==changed)return false;
  if(!active(p)){if(started)lock(p?.blocked?'blocked':'expired');return false}
  if(started&&previous&&tag(p)!==previous){lock('changed');return false}
  user={name:p.name,id:desktop?(decoration?.owner??null):p.id,color:p.color,unread:p.unread||0,
   supporter:p.supporter===true,decoration};
  previous=tag(user);refreshTime=Date.now();expires=desktop?p.expires*1000:0;
  clearTimeout(offlineTimer);offlineUntil=0;
  document.getElementById('access-interrupted')?.remove();
  locked=false;root.removeAttribute('data-access-pending');
  window.dispatchEvent(new Event('ath-appearance-session'));
  if(started)window.dispatchEvent(new Event('ath-access-refreshed'));
  if(started)schedule();
  return true;
 }
 async function check(){
  if(checking)return checking;
  const epoch=changed;
  const p=(async()=>{
   if(desktop&&!key)return false;
   try{
    const profile=desktop?await device('status'):(await request('session')).user;
    return epoch===changed&&decide(profile);
   }catch(e){
    if(invalid(e)){if(started)lock('expired');return false}
    throw e;
   }
  })();
  checking=p;
  try{return await p}finally{if(checking===p)checking=null}
 }
 function schedule(){
  clearTimeout(alarm);
  if(!allowed()||!started)return;
  const due=offlineUntil?30000:120000;
  alarm=setTimeout(()=>refresh(true),Math.max(100,Math.min(due,expires?expires-Date.now():due)));
 }
 function interrupt(){
  if(!started||!allowed())return;
  if(expires&&expires<=Date.now()){lock('expired');return}
  if(!offlineUntil){
   offlineUntil=Date.now()+maxInterruption;
   offlineTimer=setTimeout(()=>{if(offlineUntil)lock('offline')},maxInterruption);
   const note=document.createElement('div');note.id='access-interrupted';note.setAttribute('role','status');
   note.textContent=tr('连接中断，当前工作可继续 10 分钟。正在重连…','Reconnecting. Continue working for up to 10 minutes.');
   document.body.append(note);
  }
  if(offlineUntil<=Date.now())lock('offline');else schedule();
 }
 async function refresh(force){
  if(!started||locked)return;
  if(expires&&Date.now()>=expires){lock('expired');return}
  if(offlineUntil&&offlineUntil<=Date.now()){lock('offline');return}
  if(!force&&Date.now()-refreshTime<10000&&!offlineUntil)return;
  try{if(!await check()&&allowed())lock('expired')}catch{interrupt()}
 }
 function lock(reason){
  if(!started)return;
  if(!locked)window.dispatchEvent(new Event('ath-access-paused'));
  locked=true;user=null;changed++;clearTimeout(alarm);clearTimeout(offlineTimer);offlineUntil=0;
  document.getElementById('access-interrupted')?.remove();
  root.setAttribute('data-access-pending','');
  if(document.pointerLockElement)try{document.exitPointerLock()}catch{}
  if(!opening)promptLogin(reason);
 }
 async function disconnect(){
  if(!desktop||!key)return;
  const task=device('logout').catch(()=>{});
  setKey('');lock('expired');await task;
 }
 function capture(e){
  if(!locked)return;
  // The verified updater creates a temporary download link on document.body.
  if(!started&&e.type==='click'&&e.target instanceof HTMLAnchorElement&&e.target.download&&
    e.target.protocol==='blob:'&&document.getElementById('launch-update')?.open)return;
  const inDialog=e.composedPath().some(el=>el.id==='access-choice'||el.id==='launch-update'||
   (!started&&el.id==='editor-language'&&el.open&&root.hasAttribute('data-language-pending')));
  if(!inDialog){e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()}
 }
 for(const type of ['keydown','keyup','keypress','pointerdown','pointerup','wheel','click','dblclick','contextmenu','paste','drop','dragover'])
  window.addEventListener(type,capture,{capture:true,passive:false});
 function listen(){
  if(started)return;
  started=true;schedule();
  window.addEventListener('online',()=>refresh(true));
  window.addEventListener('offline',interrupt);
  window.addEventListener('focus',()=>refresh(false));
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh(true)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(false)});
  if(!desktop)try{
   channel=new BroadcastChannel('ath-community-access');
   channel.onmessage=evt=>{
    if(evt.data==='signed-out'){if(!locked)lock('expired')}
    else if(evt.data==='signed-in'&&!locked)refresh(true);
   };
  }catch{}
  if(desktop)window.addEventListener('storage',e=>{
   if(e.key!==storage&&e.key!==null)return;
   if(e.newValue!==key){key=e.newValue||'';changed++;if(!key)lock('expired');else refresh(true)}
  });
  window.dispatchEvent(new Event('ath-access-approved'));
 }
 function promptLogin(reason=''){
  if(opening)return opening;
  window.athLaunch?.finish();
  opening=new Promise(resolve=>{
   const t=tr,d=document.createElement('dialog');
   d.id='access-choice';d.setAttribute('translate','no');d.setAttribute('aria-labelledby','access-title');
   const heading=started?t('重新登录，继续创作','Sign in again to continue'):tools?t('登录使用工具箱','Sign in to use the tools'):t('登录 AThumbNail','Sign in to AThumbNail');
   const hint=started?t('工程已保留，请用原账号登录。','Your project is open. Sign in with the same account.'):
    t('使用邮箱或 GitHub 登录。首次登录自动注册，创作和导出均免费。','Use email or GitHub. Your first sign-in creates a free account. Editing and exports are free.');
   const info=desktop?t('在官网生成一次性登录码，5 分钟内粘贴到下方。','Generate a one-time code on the website and paste it below within 5 minutes.'):
    t('登录后返回本页。','Return here after signing in.');
   d.innerHTML='<div class="access-panel"><div class="access-top"><img alt="" width="32" height="32"><b>AThumbNail</b></div>'+
    '<h2 id="access-title">'+heading+'</h2><p class="access-intro">'+hint+'</p>'+
    '<a class="access-primary" target="_blank" rel="noopener noreferrer">'+(desktop?t('去官网获取登录码','Get a desktop code'):t('登录 / 免费注册','Sign in / Register free'))+
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a>'+
    '<p class="access-how">'+info+'</p>'+
    '<form'+(desktop?'':' hidden')+'><label for="desktop-pass">'+t('桌面登录码','Desktop code')+'</label>'+
    '<div><input id="desktop-pass" type="password" maxlength="64" placeholder="ATH-…" autocomplete="off" spellcheck="false" required>'+
    '<button type="submit">'+t('登录','Sign in')+'</button></div></form>'+
    '<p class="access-status" role="status" aria-live="polite"></p>'+
    '<button type="button" class="access-retry">'+t('重新验证','Check again')+'</button>'+
    '<a class="access-back" rel="noopener noreferrer">'+t('浏览社区作品','Browse community work')+'</a></div>';
   const $=s=>d.querySelector(s),status=$('.access-status'),form=$('form'),login=$('a'),retry=$('.access-retry'),back=$('.access-back');
   $('img').src=tools?'../icon.svg':'icon.svg';
   login.href=base+'community/#'+(desktop?'desktop':'continue');
   back.href=base;
   if(desktop||started)back.target='_blank';
   const messages={
    blocked:t('此账号暂时不可用，请联系管理员。','This account is unavailable. Contact an administrator.'),
    changed:t('登录账号已变更。请切回原账号，或保存工作后重启应用切换。','The account changed. Sign in with the original account or restart to switch.'),
    offline:t('连接官网失败，请检查网络后重新验证。','Unable to connect. Check your network and try again.'),
    expired:t('登录已失效，请重新登录。','Your session ended. Please sign in again.'),
    waiting:t('还没有检测到登录，请先在官网完成验证。','Finish signing in on the website first.'),
    invalid:t('登录码无效或已过期，请在官网重新生成。','Invalid or expired code. Generate a new one on the website.')
   };
   status.textContent=messages[reason]||'';
   let busy=false,finished=false,events,interval;
   const end=()=>{
    if(finished||!allowed())return;
    finished=true;events?.close();clearInterval(interval);
    window.removeEventListener('focus',resume);window.removeEventListener('online',resume);
    document.removeEventListener('visibilitychange',resume);
    d.close();d.remove();opening=null;listen();schedule();resolve(true);
   };
   const probe=async manual=>{
    if(finished||busy)return;
    if(desktop&&!key){if(manual){status.textContent=messages.waiting;$('input').focus()}return}
    busy=true;retry.disabled=true;
    if(manual)status.textContent=t('验证中…','Checking…');
    try{
     if(await check())end();
     else if(!finished&&manual)status.textContent=messages[previous?'changed':'waiting'];
    }catch{if(!finished)status.textContent=messages.offline}
    finally{busy=false;retry.disabled=false}
   };
   function resume(){if(!document.hidden)probe(false)}
   login.onclick=()=>{
    if(desktop){$('input').focus();return}
    status.textContent=t('正在等待登录…','Waiting for sign-in…');
    if(!interval)interval=setInterval(resume,5000);
   };
   retry.onclick=()=>probe(true);
   form.onsubmit=async e=>{
    e.preventDefault();
    const field=$('input'),btn=$('form button'),value=field.value.trim();
    if(!desktop||busy||finished)return;
    if(!/^ATH-[A-Za-z0-9_-]{43}$/.test(value)){status.textContent=messages.invalid;return}
    busy=true;btn.disabled=retry.disabled=true;status.textContent=t('正在连接…','Connecting…');
    try{
     const result=await device('redeem',{token:value.slice(4)});
     if(finished)return;
     field.value='';
     if(!active(result)||!/^[A-Za-z0-9_-]{43}$/.test(result.token||'')){status.textContent=messages.invalid;return}
     if(!await decide(result)||finished){status.textContent=messages.changed;return}
     setKey(result.token);end();
    }catch(err){status.textContent=invalid(err)?messages.invalid:messages.offline}
    finally{busy=false;btn.disabled=retry.disabled=false}
   };
   d.addEventListener('cancel',e=>e.preventDefault());
   d.addEventListener('close',()=>{if(!finished&&d.isConnected&&!d.open)d.showModal()});
   for(const type of ['keydown','keyup','click','paste'])d.addEventListener(type,e=>e.stopPropagation());
   if(!desktop)try{
    events=new BroadcastChannel('ath-community-access');
    events.onmessage=evt=>{if(evt.data==='signed-in')probe(true)};
   }catch{}
   window.addEventListener('focus',resume);window.addEventListener('online',resume);
   document.addEventListener('visibilitychange',resume);
   document.body.append(d);d.showModal();
  });
  return opening;
 }
 async function begin(){
  if(allowed()&&((expires&&Date.now()>=expires)||(offlineUntil&&Date.now()>=offlineUntil)))lock('expired');
  if(allowed()){listen();return true}
  if(opening)return opening;
  try{if(await check()){listen();return true}}catch{return promptLogin('offline')}
  return promptLogin();
 }
 root.setAttribute('data-access-pending','');
 window.athAccess=Object.freeze({begin,ready,signIn:begin,check,disconnect,desktop,get allowed(){return allowed()},
  get member(){return user?.name||''},get profile(){return user&&{...user}},readPost:(id,signal)=>allowed()?device('post',{id},signal):Promise.reject(Error('Sign in'))});
})();
