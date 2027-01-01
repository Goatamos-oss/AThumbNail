/* The launch mark lives only while checking the account or loading assets.
   It never waits for a cycle to finish. The home screen remains interactive. */
(()=>{
'use strict';
const I=window.athInterface,root=document.documentElement;
let panel,home,controller,enabled=false;
const t=(zh,en)=>root.lang==='en'?en:zh;
function finish(){
 controller?.abort();controller=null;
 panel?.remove();panel=null;home=null;
 enabled=false;
}
function mark(){
 const el=document.createElement('div');
 el.id='ath-launch';el.setAttribute('translate','no');
 el.innerHTML=`<div class="launch-group">
 <svg aria-hidden="true" class="launch-art" width="164" height="100" viewBox="0 0 164 100" fill="none">
  <defs><linearGradient id="launch-teal" x2=".7" y2="1"><stop stop-color="#acfadc"/><stop offset="1" stop-color="#3edec8"/></linearGradient></defs>
  <g class="launch-corners" stroke="currentColor" stroke-width="2" stroke-linecap="round">
   <path d="M8 26V13q0-5 5-5h13m112 0h13q5 0 5 5v13m0 48v13q0 5-5 5h-13M26 92H13q-5 0-5-5V74"/>
   <path d="M8 48v4m148 0v-4" opacity=".45"/>
  </g>
  <g transform="translate(34 2) scale(2)">
   <path class="launch-back" fill="#837bff" d="M15 40h-5V29h4V19h5V9h12v5h5v10h4v16h-8v-8H18v8z"/>
   <path class="launch-front" fill="url(#launch-teal)" fill-rule="evenodd" d="M7 37V23h4V13h5V8h13v5h4v10h4v14h-8v-8H15v8zm10-15h10v-5h-3v-3h-4v3h-3z"/>
   <path class="launch-plus" fill="#fff3b8" d="M38 6v4h4v3h-4v4h-3v-4h-4v-3h4V6z"/>
  </g>
 </svg>
 <div class="launch-copy"><b>AThumbNail</b><span role="status"></span></div>
 </div>`;
 return el;
}
function show(message){
 if(!enabled)return;
 if(!panel)panel=mark();
 panel.classList.toggle('launch-inline',!!home);
 if(panel.parentNode!==(home||document.body))(home||document.body).append(panel);
 panel.querySelector('[role=status]').textContent=message;
}
function begin(){
 finish();
 if(!I||I.reduce.matches||!I.appearance().motion||!I.options().launch||!I.options().strength)return;
 enabled=true;controller=new AbortController();
 I.reduce.addEventListener('change',finish,{signal:controller.signal});
 window.addEventListener('ath-access-paused',finish,{signal:controller.signal});
 show(t('验证登录…','Checking sign-in…'));
}
function enter(shell,icon){
 // An interactive sign-in replaces the launch screen. Resume only after
 // successful authentication, without obscuring the community feed.
 if(!enabled)begin();
 if(!enabled)return;
 home=shell;
 const settings=I.options(window.athAccess?.profile);
 if(icon&&!settings.intro&&icon.animate){
  const k=settings.strength*.01;
  icon.animate([{transform:'translateY('+(-7*k)+'px) scale('+(1-.16*k)+')'},
   {offset:.55,transform:'translateY(0) scale('+(1+.08*k)+')'},{transform:'none'}],
   {duration:490,easing:'cubic-bezier(.21,.66,.32,1)'});
 }
}
function resources(version){
 if(!enabled&&window.athAccess?.allowed&&!new URLSearchParams(location.search).has('embedded'))begin();
 show(t('加载资源','Loading assets')+' · '+version);
}
window.athLaunch=Object.freeze({begin,home:enter,resources,finish});
})();
