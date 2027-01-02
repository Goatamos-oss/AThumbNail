// Local interface preferences. No account data, wallpaper or font bytes in a .theme or a cover.
(()=>{
'use strict';
const S=window.CoverStudio?.themeSpec||window.ATHTheme;
if(!S)return;
const root=document.documentElement,portal=!!document.getElementById('ath-discover');
const free={
 layout:['studio','ore-plus','classic'], palette:['tide','porcelain','paper','parchment'],
 icon:['default','glacier','apricot','jade','cobalt']
};
// Only the current authenticated session contains the finishing data. Never persist the grant.
const receipts=new WeakMap();
const pin='e76d7cc509a0060768f2bf112a0f8a11fecc0559143267f162eb520849ddcd4f';
const from64=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0));
async function checkKey(spki){
 const raw=from64(spki),subtle=crypto.subtle;
 const hash=Array.from(new Uint8Array(await subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==pin)return null;
 return subtle.importKey('spki',raw,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
}
async function accept(user){
 if(user?.supporter!==true||user.blocked||!Number.isSafeInteger(user.id)||!user.id)return null;
 const {body,signature,spki}=user.decoration||{};
 if(typeof body!=='string'||body.length>20000||typeof signature!=='string'||signature.length!==512||
    typeof spki!=='string'||spki.length!==564)return null;
 try{
  const key=await checkKey(spki);
  if(!key||!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,from64(signature),new TextEncoder().encode(body)))return null;
  const {aud,owner,iat,exp,pack:p}=JSON.parse(body),now=Date.now();
  if(aud!=='athumbnail.appearance.v1'||owner!==user.id||!Number.isSafeInteger(iat)||!Number.isSafeInteger(exp)||
     exp<=iat||exp-iat>150||iat*1000>now+10000||exp*1000<=now||p?.version!==1)return null;
  const list=(a,n,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
  const percent=v=>Number.isInteger(v)&&v>=0&&v<=100;
  const group=(o,n,test)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length<=64&&
   Object.entries(o).every(([k,a])=>/^[a-z][a-z0-9-]{0,31}$/.test(k)&&list(a,n,test));
  if(!group(p.palettes,3,S.hex)||!group(p.icons,2,S.hex)||!group(p.layouts,6,percent)||
     !Array.isArray(p.intro)||p.intro.length<2||p.intro.length>12||!p.intro.every(a=>list(a,4,percent)))return null;
  const pack=structuredClone(p);
  for(const group of Object.values(pack))if(group&&typeof group==='object'){
   for(const a of Object.values(group))Object.freeze(a);
   Object.freeze(group);
  }
  const receipt=Object.freeze({owner,until:exp*1000,pack:Object.freeze(pack)});
  receipts.set(receipt,performance.now()+Math.min(150000,receipt.until-now));
  return receipt;
 }catch{return null}
}
const member=(user=window.athAccess?.profile)=>user?.supporter===true&&!user.blocked&&
 receipts.get(user.decoration)>performance.now()&&user.id===user.decoration.owner&&user.decoration.until>Date.now();
const owner=(user=window.athAccess?.profile)=>member(user)?String(user.decoration.owner):'';
const group={layout:'layouts',icon:'icons',palette:'palettes'};
function recipe(kind,id,user=window.athAccess?.profile){
 if(!member(user))return null;
 const records=user.decoration.pack[group[kind]];
 return Object.hasOwn(records,id)?records[id]:null;
}
const allowed=(kind,id,user)=>free[kind].includes(id)||(kind==='palette'&&id==='custom'?member(user):!!recipe(kind,id,user));
const canApply=(a,user)=>allowed('layout',a.layout,user)&&allowed('palette',a.palette,user);
function color(p,user){
 const v=recipe('palette',p.palette,user);
 return v?{accent:v[0],card:v[1],bg:v[2]}:S.color(p);
}
function material(node,p,user){
 const [corner,depth,rule,lit,alpha,space]=recipe('layout',p.layout,user)||[S.layouts[p.layout][3],13,15,36,96,16];
 node.style.setProperty('--ui-corner',Math.min(p.radius??corner,20)+'px');
 for(const [key,n] of Object.entries({depth,rule,lit,alpha}))node.style.setProperty('--surface-'+key,n+'%');
 node.style.setProperty('--surface-gap',Math.min(24,Math.max(6,space))+'px');
}
function introduce(node,user,settings){
 if(!node||!member(user)||!settings.launch||!settings.intro||node.closest('[data-motion="false"]')||reduce.matches||!settings.strength)return;
 const z=settings.strength/100;
 node.animate(user.decoration.pack.intro.map(([x,y,k,a])=>({
  transform:'translate('+((x-50)*.45*z)+'px,'+((y-50)*.45*z)+'px) rotate('+((a-50)*.54*z)+'deg) scale('+(1+(k-100)*z/100)+')'
 })),{duration:220+270*z,easing:'ease-out'});
}
const fallback=(light=portal)=>({...S.defaults(),palette:light?'parchment':'tide',follow:false});
function available(p,user){
 const value=S.normalize(p);
 if(!allowed('layout',value.layout,user))value.layout='studio';
 if(!allowed('palette',value.palette,user)){
  value.palette=fallback().palette;
  value.follow=false;
 }
 if(!member(user))value.custom=null;
 return value;
}
function follow(p,user){
 const k=S.layouts[p.layout][2];
 return allowed('palette',k,user)?k:free.palette.includes(p.palette)?p.palette:'tide';
}
const key='athumbnail.appearance.v2',motionKey='athumbnail.interface.v1';
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function appearance(user){return available(read(key)||fallback(),user)}
const pct=(n,d)=>Number.isFinite(n)?Math.min(100,Math.max(0,Math.round(n))):d;
function options(user){
 const s=read(motionKey)||{};
 return {launch:s.launch!==false,strength:pct(s.strength,42),tilt:s.tilt!==false,opacity:pct(s.opacity,24),intro:member(user)&&s.intro===true};
}
function saveOptions(value,user){
 const old=read(motionKey);
 localStorage.setItem(motionKey,JSON.stringify({
  launch:value.launch!==false,strength:pct(value.strength,42),tilt:!!value.tilt,opacity:pct(value.opacity,24),
  intro:member(user)?!!value.intro:old?.intro===true
 }));
}
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function motion(node,p,s){
 const level=p.motion&&!reduce.matches?Math.max(0,s.strength)/100:0;
 node.dataset.motion=String(level>0);node.dataset.blur=String(p.blur);
 node.dataset.tilt=String(level>0&&s.tilt);
 node.style.setProperty('--ui-time',level?Math.round(80+120*level)+'ms':'0ms');
 node.style.setProperty('--ui-depth',String(level));
 node.style.setProperty('--ui-press',String(1-.038*level));
 node.style.setProperty('--ui-inset',Math.round(5*level)+'px');
 node.style.setProperty('--ui-picture',String(s.opacity/100));
 return level;
}
// The portal reads only the dedicated interface font record. The editor owns all project records.
async function stored(id,value){
 const db=await new Promise((ok,fail)=>{
  const req=indexedDB.open('athumbnail-projects',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('work');
  req.onerror=()=>fail(req.error);req.onsuccess=()=>ok(req.result);
 });
 try{
  return await new Promise((ok,fail)=>{
   const tx=db.transaction('work',value===undefined?'readonly':'readwrite'),table=tx.objectStore('work');
   const r=value===undefined?table.get(id):value===null?table.delete(id):table.put(value,id);
   tx.oncomplete=()=>ok(r.result);tx.onabort=()=>fail(tx.error);
  });
 }finally{db.close()}
}
const wallKey=user=>'interface-wall.v1.'+owner(user);
const loadWall=user=>owner(user)?stored(wallKey(user)).catch(()=>null):Promise.resolve(null);
const saveWall=(user,value)=>{if(!owner(user))throw Error('sponsor');return stored(wallKey(user),value)};
const photo=b=>b instanceof Blob&&['image/jpeg','image/png','image/webp'].includes(b.type)&&b.size<=12*1024*1024;
async function image(file){
 if(!photo(file))throw Error('image');
 const bitmap=await createImageBitmap(file);
 try{
  const {width:w,height:h}=bitmap;
  if(!w||!h||w*h>40000000)throw Error('image');
  const scale=Math.min(1,2560/Math.max(w,h)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
  const g=c.getContext('2d',{alpha:false});g.imageSmoothingQuality='high';g.drawImage(bitmap,0,0,c.width,c.height);
  const b=await new Promise(resolve=>c.toBlob(resolve,'image/webp',.9));
  if(!photo(b))throw Error('image');
  return b;
 }finally{bitmap.close()}
}
let currentURL,wallOwner,wallJob=0,loaded=false;
function paintWall(blob){
 if(currentURL)URL.revokeObjectURL(currentURL);
 currentURL=photo(blob)?URL.createObjectURL(blob):null;
 root.toggleAttribute('data-ui-image',!!currentURL);
 if(currentURL)root.style.setProperty('--ui-image','url("'+currentURL+'")');
 else root.style.removeProperty('--ui-image');
}
async function refreshWall(user,force=false){
 const uid=owner(user);
 if(wallOwner===uid&&loaded&&!force)return;
 const id=++wallJob;loaded=false;wallOwner=uid;paintWall(null);
 if(!uid)return;
 const b=await loadWall(user);
 if(id===wallJob){loaded=true;paintWall(b)}
}
function previewWall(b){wallJob++;loaded=false;paintWall(b)}
window.addEventListener('ath-access-paused',()=>refreshWall(null,true));
// Clamp foreground contrast independently on panels, navigation and accents.
const rgb=x=>x.match(/[0-9a-f]{2}/ig).map(v=>parseInt(v,16));
const lum=x=>rgb(x).reduce((s,c,i)=>s+[.2126,.7152,.0722][i]*((c/=255)<=.04045?c/12.92:((c+.055)/1.055)**2.4),0);
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const mix=(a,b,k)=>{const end=rgb(b);return '#'+rgb(a).map((v,i)=>Math.round(v*(1-k)+end[i]*k).toString(16).padStart(2,'0')).join('')};
const ink=x=>lum(x)>.179?'#000000':'#ffffff';
function readable(c,surfaces,ratio=4.5){
 const fg=ink(surfaces[0]);
 for(let i=0;i<=20;i++){
  const v=mix(c,fg,i/20);
  if(surfaces.every(s=>contrast(v,s)>=ratio))return v;
 }
 return fg;
}
function home(wrap,p,settings,user){
 material(wrap,p,user);
 const {bg,accent,card:source}=color(p,user),light=ink(bg)==='#000000';
 const card=ink(bg)===ink(source)?source:mix(bg,ink(bg),.055);
 const nav=mix(bg,card,.75),tile=mix(card,ink(card),.038),wash=mix(card,ink(card),.072),rule=mix(card,ink(card),.125);
 const tint=mix(card,accent,light?.12:.145),surfaces=[bg,nav,card,tile,wash,tint];
 const active=readable(accent,surfaces),fg=readable(mix(ink(bg),bg,.065),surfaces,7);
 const colors={bg,panel:card,nav,card:tile,ink:fg,muted:readable(mix(fg,card,.34),surfaces),rule,
  active,accent,tint,on:ink(accent),focus:readable(accent,[card,bg],3),wash,
  'poster-ink':readable(accent,['#202636'],5.5),'poster-fill':accent,'poster-on':ink(accent)};
 wrap.classList.toggle('dark',!light);wrap.classList.toggle('light',light);
 wrap.dataset.layout=p.layout;wrap.dataset.palette=p.palette;
 for(const [name,value] of Object.entries(colors))wrap.style.setProperty('--'+name,value);
 wrap.style.setProperty('--home-size',p.fontSize+'px');
 return motion(wrap,p,settings);
}
const labels={
 tide:'Deep sea',porcelain:'Porcelain',paper:'Paper',parchment:'Parchment',cinema:'Cinema',poppy:'Poppy',
 north:'Nord',marquee:'Marquee',mocha:'Mocha',latte:'Latte',dawn:'Dawn',mint:'Mint',emerald:'Emerald',
 candy:'Lemon',glacier:'Glacier',ender:'Amethyst',christmas:'Holly',twilight:'Twilight',apricot:'Apricot',
 graphite:'Graphite',blue:'Indigo',berry:'Berry',amber:'Amber',mist:'Mist',basalt:'Basalt',custom:'Custom'
};
const label=k=>root.lang==='en'?labels[k]:S.names[k];
const tapKey='athumbnail.touch.doubletap.ms';
const doubleTapMs=()=>{
 try{
  const ms=Number(localStorage.getItem(tapKey));
  if(Number.isInteger(ms)&&ms>=180&&ms<=600)return ms;
 }catch{}
 return 320;
};
function extras(user){
 const t=(a,b)=>root.lang==='en'?b:a;
 const badge=member(user)?'':`<small class="ui-benefit">${t('赞助','Sponsor')}</small>`;
 return `<div class="ui-extras">
 <label class="ui-slide">${t('触控双击间隔','Double-tap interval')}<input id="object-tap" type="range" min="180" max="600" step="10" aria-describedby="object-tap-help"><output for="object-tap"></output></label>
 <p id="object-tap-help">${t('双击对象打开右键菜单。长按图片仍可使用系统菜单。','Double-tap an object for its menu. Touch and hold an image for browser options.')}</p>
 <label class="ui-slide">${t('动效强度','Motion')}<input type="range" id="skin-strength" min="0" max="100"><output for="skin-strength"></output></label>
 <label><input type="checkbox" id="skin-tilt">${t('首页卡片微倾','Tilt home cards')}</label>
 <label><input type="checkbox" id="skin-launch">${t('开场动画','Opening animation')}</label>
 <label><input type="checkbox" id="skin-intro">${t('附加图标动效','Extra icon motion')}${badge}</label>
 <p class="ui-reducing" hidden>${t('系统已开启减少动态效果','Motion reduced by system')}</p>
 <div class="ui-wall"><b>${t('界面背景','Wallpaper')} ${badge}</b>
 <input type="file" id="skin-wall" accept="image/png,image/jpeg,image/webp" hidden>
 <button type="button" id="skin-browse">${t('选择图片','Browse')}</button>
 <button type="button" id="skin-remove">${t('移除','Remove')}</button></div>
 <label class="ui-slide">${t('图片浓度','Opacity')}<input type="range" id="skin-opacity" min="0" max="70"><output for="skin-opacity"></output></label>
 <p id="wall-note" role="status"></p></div>`;
}
function bind(scope,user,draw,validate){
 const $=id=>scope.getElementById(id);
 const live=()=>typeof user==='function'?user():user;
 const ownerId=owner(live());
 const active=()=>ownerId&&ownerId===owner(live());
 let value=options(live()),pendingWall,disposed=false,changed=0,reading=false;
 const message=text=>{$('wall-note').textContent=text};
 const tap=$('object-tap'),initialTap=doubleTapMs();
 tap.oninput=()=>{
  tap.nextElementSibling.textContent=tap.value+' ms';
  tap.style.setProperty('--pct',100*(tap.valueAsNumber-180)/420+'%');
 };
 tap.value=initialTap;tap.oninput();
 const cookie=()=>root.lang==='en'?'Unable to read image. Use PNG, JPG or WebP up to 12 MB.':'请选择 12 MB 以内的 PNG、JPG 或 WebP 图片';
 function sync(p){
  const disable=!p.motion||reduce.matches;
  for(const k of ['strength','opacity']){
   const el=$('skin-'+k);el.value=value[k];el.nextElementSibling.textContent=el.value+'%';
   el.disabled=k==='strength'?disable:!active();
   el.style.setProperty('--pct',el.valueAsNumber*100/Number(el.max)+'%');
  }
  scope.querySelector('.ui-reducing').hidden=!reduce.matches;
  for(const k of ['intro','tilt','launch']){
   const el=$('skin-'+k);el.checked=value[k];el.disabled=!!(disable||!value.strength||k==='intro'&&(!active()||!value.launch));
  }
  $('skin-wall').disabled=$('skin-browse').disabled=$('skin-remove').disabled=!active();
 }
 for(const k of ['strength','opacity','intro','tilt','launch']){
  const el=$('skin-'+k);
  el.oninput=()=>{value[k]=el.type==='range'?el.valueAsNumber:el.checked;draw()};
 }
 const clear=()=>{changed++;reading=false;message('');validate()};
 $('skin-browse').onclick=()=>{if(active())$('skin-wall').click()};
 $('skin-remove').onclick=()=>{if(active()){clear();pendingWall=null;previewWall(null)}};
 $('skin-wall').onchange=async e=>{
  const f=e.target.files?.[0];e.target.value='';if(!f||!active())return;
  const id=++changed;reading=true;validate();
  try{
   const b=await image(f);
   if(disposed||id!==changed||!active())return;
   pendingWall=b;previewWall(b);message('');
  }catch{if(!disposed&&id===changed)message(cookie())}
  finally{if(!disposed&&id===changed){reading=false;validate()}}
 };
 reduce.addEventListener('change',draw);
 return {sync,busy:()=>reading,value:()=>value,reset(){
   clear();value={launch:true,strength:42,tilt:true,opacity:24,intro:false};tap.value=320;tap.oninput();
   if(active()){pendingWall=null;previewWall(null)}
  },
  async save(){
   if(disposed||reading)return false;
   try{
    if(pendingWall!==undefined){if(!active())return false;await saveWall(live(),pendingWall)}
    if(disposed)return false;
    if(initialTap!==tap.valueAsNumber)localStorage.setItem(tapKey,tap.value);
    saveOptions(value,live());return true;
   }catch{if(!disposed)message(root.lang==='en'?'Could not save on this device':'无法保存到本机');return false}
  },
  dispose(){disposed=true;changed++;reduce.removeEventListener('change',draw);if(pendingWall!==undefined)refreshWall(live(),true)}
 };
}
window.athInterface=Object.freeze({S,key,extras,bind,accept,color,material,introduce,recipe,free,member,owner,allowed,canApply,fallback,follow,available,appearance,
 options,saveOptions,motion,reduce,home,label,refreshWall,previewWall,loadWall,saveWall,image,doubleTapMs,
 fontStore:value=>stored('ui-font-v1',value)});
})();
