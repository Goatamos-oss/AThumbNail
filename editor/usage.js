// Anonymous website visits and opt-in desktop activity have separate scopes.
(()=>{
 'use strict';
 const site=/^https?:$/.test(location.protocol)&&location.pathname.startsWith('/athumbnail/');
 const root=site?'/athumbnail/':'/',key='athumbnail.dataSaver';
 const signal=()=>navigator.globalPrivacyControl===true||['1','yes'].includes(navigator.doNotTrack);
 function allowed(){
  if(signal())return false;
  try{return !document.cookie.split(';').some(p=>p.trim()==='ath_count=off')}catch{return false}
 }
 function setAllowed(value){
  if(signal()||allowed()===value)return allowed()===value;
  try{
   const secure=location.protocol==='https:'?'; Secure':'';
   document.cookie='ath_count=off; Path='+root+'; SameSite=Lax; Max-Age='+(value?'0':'31536000')+secure;
   if(allowed()!==value)return false;
   if(!value&&site){
    // The server expires the previous HttpOnly identifier. This request
    // only reads the public total, never records an entry.
    fetch(root+'api/users',{credentials:'same-origin',cache:'no-store',redirect:'error',keepalive:true}).catch(()=>{});
   }
   return true;
  }catch{return false}
 }
 function saver(){
  try{return localStorage.getItem(key)==='1'}catch{return false}
 }
 function setSaver(value){
  if(value===saver())return true;
  try{if(value)localStorage.setItem(key,'1');else localStorage.removeItem(key);return true}
  catch{return false}
 }
 // The lifetime website counter and this 30-minute activity window are
 // independent. Never count startup, a timer, a tab switch or a loaded draft.
 const desktop=window.CoverStudio?.app?.desktop;
 const local=!!desktop?.activity;
 const web=site&&/^\/athumbnail\/editor\/(?:index\.html)?$/.test(location.pathname)&&window===top;
 const consent='athumbnail.activityConsent.v1',sessionKey='athumbnail.activityWindow.v1';
 const sessionAge=30*60*1000;
 function enabled(){
  if(signal())return false;
  try{return local?localStorage.getItem(consent)==='on':web&&allowed()}catch{return false}
 }
 function session(create){
  try{
   const now=Date.now(),[prior,when]=(localStorage.getItem(sessionKey)||'').split('.');
   const fresh=/^[a-f0-9]{32}$/.test(prior)&&now>=+when&&now-Number(when)<sessionAge;
   if(!create)return fresh?prior:null;
   const id=fresh?prior:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
   localStorage.setItem(sessionKey,id+'.'+now);
   return id;
  }catch{return null}
 }
 function setDesktop(value){
  if(!local||signal()&&value)return false;
  try{
   if(value)localStorage.setItem(consent,'on');
   else{
    localStorage.removeItem(consent);
    const id=session(false);
    localStorage.removeItem(sessionKey);
    if(id)desktop.activity('clear',id);
   }
   next=0;
   return enabled()===!!value;
  }catch{return false}
 }
 let last=-Infinity,next=0;
 if(web||local){
  const mark=e=>{if(e.isTrusted&&!document.hidden&&(e.type!=='pointermove'||e.buttons))last=performance.now()};
  for(const name of ['keydown','pointerdown','pointerup','pointermove','input','wheel']){
   addEventListener(name,mark,{capture:true,passive:true});
  }
 }
 function edited(){
  const now=performance.now();
  if(now<next||now-last>15000||document.hidden||!enabled()||saver())return;
  next=now+90000;
  try{
   if(local){
    const id=session(true);if(id)desktop.activity('use',id);
   }else if(web){
    fetch(root+'api/activity',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
     referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
   }
  }catch{/* Activity is optional and never blocks editing or saving. */}
 }
 window.athUsage=Object.freeze({site,signal,allowed,setAllowed,saver,setSaver,local,enabled,setDesktop,edited});
})();
