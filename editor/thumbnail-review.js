/* The delivery crop, without rulers, selections or overlays. Sample the
   finished preview directly. No second scene render, serialization or readback. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,icon}=A;
const {build,active,mobile,bindMenu,closeMenu}=A.desk;
const key='athumbnail.review.v1';
let prefs={};
try{prefs=JSON.parse(localStorage.getItem(key))||{}}catch{}
let compact=prefs.compact===true,card=prefs.card===true,light=prefs.light===true,
 showTime=prefs.time!==false,floating=false;
const rail=build('section','review-dock',`
 <div class="review-line">
  <button type="button" id="review-toggle" aria-controls="review-paper"><b>缩略图预览</b></button>
  <button type="button" id="review-open" aria-label="缩略图设置"><span id="review-size" translate="no"></span>${icon('down')}</button>
  <button type="button" id="review-close" aria-label="关闭预览" title="关闭预览">${icon('close')}</button>
 </div>
 <div id="review-paper">
  <div class="review-print">
   <div class="review-frame"><canvas width="160" height="90" aria-label="缩略图预览" id="review-image"></canvas>
    <b id="review-clock" translate="no">12:34</b>
   </div>
   <div class="review-info">
    <span class="review-avatar" translate="no"><b>A</b><img alt="" hidden></span>
    <div translate="no"><strong id="review-headline"></strong><span id="review-author"></span></div>
   </div>
  </div>
 </div>`);
rail.id='thumbnail-review';rail.setAttribute('aria-label','缩略图预览');
const settings=build('div','desk-pop',`
 <div class="review-segment"><button type="button" id="review-small">小图</button><button type="button" id="review-card">YouTube 卡片</button></div>
 <div class="review-segment"><button type="button" id="review-night">深色背景</button><button type="button" id="review-light">浅色背景</button></div>
 <label class="review-duration"><input id="review-show-time" type="checkbox">视频时长
  <input id="review-time" type="text" value="12:34" maxlength="8" inputmode="text" aria-label="时长" spellcheck="false"></label>
 <div id="review-card-settings">
  <label>标题<input type="text" id="review-title" maxlength="110" placeholder="跟随工程名"></label>
  <label>频道<input type="text" id="review-channel" maxlength="42" placeholder="AThumbNail"></label>
  <div class="review-avatar-controls"><button type="button" id="review-upload" >${icon('image')}本地头像</button>
   <button type="button" id="review-default" hidden>移除头像</button>
   <input type="file" hidden accept="image/png,image/jpeg,image/webp" id="review-file">
  </div>
  <small id="review-warn" role="alert" hidden></small>
 </div>
 <small>只用于预览，不会导出。</small>`);
settings.id='review-settings';
settings.setAttribute('data-keep-menu','');settings.hidden=rail.hidden=true;
document.body.append(settings);
$('inspector').append(rail);
const image=$('review-image'),g=image.getContext('2d');
const title=$('review-headline'),channel=$('review-author');
const avatar=rail.querySelector('.review-avatar'),picture=avatar.querySelector('img');
const set=(id,t)=>$(id).setAttribute('aria-pressed',String(t));
function meta(){
 if(!card)return;
 const heading=$('review-title').value.trim()||A.s?.name||'AThumbNail';
 const name=$('review-channel').value.trim()||'AThumbNail';
 if(heading!==title.textContent)title.textContent=heading;
 if(name!==channel.textContent){
  channel.textContent=name;
  avatar.firstElementChild.textContent=Array.from(name)[0]?.toUpperCase()||'A';
 }
}
let previous='';
function draw(source){
 if(rail.hidden||!A.s||!source.width||!source.height||$('review-paper').hidden||A.space)return;
 const {x,width:w}=C.platformBounds(A.s,source.width,source.height),h=source.height;
 const factor=Math.min((card?212:160)/w,(card?150:90)/h);
 const pw=Math.max(1,Math.round(w*factor)),ph=Math.max(1,Math.round(h*factor));
 if(pw!==image.width||ph!==image.height){
  image.width=pw;image.height=ph;
 }
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 g.clearRect(0,0,pw,ph);g.drawImage(source,x,0,w,h,0,0,pw,ph);
 const label=card?'YouTube':pw+' × '+ph;
 if(previous!==label){previous=label;$('review-size').textContent=label}
 meta();
}
function sync(){
 const enabled=active(),phone=mobile();
 if(!enabled)floating=false;
 const overlay=floating||phone;
 const parent=overlay?document.body:$('inspector');
 if(rail.parentElement!==parent){closeMenu();parent.append(rail)}
 rail.classList.toggle('review-floating',overlay);
 rail.hidden=!enabled||phone&&!floating||!!A.space;
 $('review-paper').hidden=compact&&!overlay;
 $('review-close').hidden=!overlay;
 $('review-toggle').setAttribute('aria-expanded',String(!$('review-paper').hidden));
 rail.classList.toggle('review-youtube',card);
 rail.classList.toggle('review-day',light);
 $('review-card-settings').hidden=!card;
 $('review-show-time').checked=showTime;$('review-time').disabled=!showTime;
 $('review-clock').hidden=!showTime;
 set('review-small',!card);set('review-card',card);
 set('review-night',!light);set('review-light',light);
 if(enabled)set('mini',visible());
 if(!enabled||rail.hidden)settings.hidden=true;
 if(!rail.hidden)draw($('photo'));
}
function visible(){return !rail.hidden&&!$('review-paper').hidden&&!A.space}
function change(){
 try{localStorage.setItem(key,JSON.stringify({compact,card,light,time:showTime}))}catch{}
 sync();A.desk.position();
}
function toggle(){
 if(mobile()){
  floating=!floating;
 }else{
  if($('editor').classList.contains('no-right')){
   $('editor').classList.remove('no-right');
   compact=false;
  }else compact=!compact;
  floating=false;
 }
 change();
}
$('review-toggle').onclick=toggle;
$('review-close').onclick=toggle;
bindMenu($('review-open'),settings,{above:true});
$('review-small').onclick=()=>{card=false;change()};
$('review-card').onclick=()=>{card=true;change()};
$('review-night').onclick=()=>{light=false;change()};
$('review-light').onclick=()=>{light=true;change()};
$('review-show-time').onchange=e=>{showTime=e.target.checked;change()};
$('review-time').oninput=e=>{
 const v=e.target.value.replace(/[^\d:]/g,'');e.target.value=v;
 $('review-clock').textContent=v||'0:00';
};
$('review-time').onchange=e=>{
 const v=e.target.value,valid=/^(?:\d{1,2}:)?\d{1,3}:[0-5]\d$/.test(v);
 const n=Math.min(359999,parseInt(v,10)||0);
 const normalized=(n>=3600?Math.floor(n/3600)+':':'')+('0'+Math.floor(n/60)%60).slice(-2)+':'+('0'+n%60).slice(-2);
 e.target.value=$('review-clock').textContent=valid?v:normalized;
};
$('review-title').oninput=$('review-channel').oninput=meta;
$('review-upload').onclick=()=>$('review-file').click();
let seq=0;
$('review-file').onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 const token=++seq;e.target.value='';$('review-warn').hidden=true;
 try{
  const {image:uri}=await window.ATHArtwork.fromFile(file);
  if(token!==seq)return;
  picture.src=uri;picture.hidden=$('review-default').hidden=false;
  avatar.firstElementChild.hidden=true;
 }catch{
  if(token!==seq)return;
  $('review-warn').textContent='请选择有效的 PNG、JPG 或 WebP 头像。';$('review-warn').hidden=false;
 }
};
$('review-default').onclick=()=>{
 seq++;picture.removeAttribute('src');picture.hidden=$('review-default').hidden=true;
 avatar.firstElementChild.hidden=false;$('review-warn').hidden=true;
};
const phone=matchMedia('(max-width:850px)');
phone.addEventListener('change',()=>{floating=false;sync()});
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.key!=='Escape'||!floating||document.querySelector('dialog[open]')||!settings.hidden)return;
 e.stopPropagation();e.preventDefault();toggle();
},true);
A.thumbnailReview={sync,draw,toggle,visible};
sync();
})();
