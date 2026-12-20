// Shared by the web editor and the packaged site. The desktop app never
// visits the counter. Editing and exporting do not submit usage events.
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
 window.athUsage=Object.freeze({site,signal,allowed,setAllowed,saver,setSaver});
})();
