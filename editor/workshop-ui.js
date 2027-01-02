(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,W=C.workshop,{$,btn,esc,icon,search}=A;
const badge={template:'image',pose:'move',character:'user',text:'type',item:'sticker',block:'box',model:'box',texture:'paint'};
const local=C.personalCatalog('workshop'),hiddenKey='athumbnail.hidden.posts.v1';
const hidden=new Set();
try{for(const n of JSON.parse(localStorage.getItem(hiddenKey)||'[]'))if(Number.isSafeInteger(n))hidden.add(n)}catch{}
const hide=(n,flag)=>{
 if(flag)hidden.add(n);else hidden.delete(n);
 try{localStorage.setItem(hiddenKey,JSON.stringify([...hidden]))}catch{A.toast('本机存储不可用，这次隐藏只在当前窗口生效。',true)}
};
const select=(id,list,label,choice)=>`<select id="${id}" aria-label="${label}">${Object.entries(list).map(([k,v])=>`<option value="${esc(k)}" ${choice===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
const link=(id,url,label,main=false)=>`<a id="${id}" class="work-link ${main?'primary':''}" href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(label)} ↗</a>`;
const tool=(id,label,ic='')=>`<button id="${id}">${ic?icon(ic):''}${esc(label)}</button>`;
const label=(k,t)=>`<span class="work-badge" data-kind="${k}">${icon(badge[k])}${esc(t||W.types[k])}</span>`;
const append=(el,im,style)=>{
 el.replaceChildren(im);
 im.className=style||'';im.setAttribute('aria-label','作品预览');
};
const fresh=(code)=>W.decode(code);
async function use(recipe,opt){
 A.close();A.busy('套用「'+recipe.name+'」…');
 try{await W.apply(recipe,opt);A.toast('已套用「'+recipe.name+'」 · 可撤销')}
 catch(e){A.toast(e.message,true)}
 finally{A.busy('')}
}
function pasted(code='',official=false){
 A.modal('粘贴投稿码',`<div id="work-paste">
  <label class="atelier-label">粘贴 ATW1 投稿码，或旧版 GitHub 作品正文
  <textarea maxlength="65536" id="work-raw" rows="4" spellcheck="false" placeholder="ATW1:…"></textarea></label>
  <div class="work-line">${link('paste-source',W.base+'#workshop','浏览社区')}
  <span class="fill"></span>${tool('work-read','检查并预览')}</div>
  <div class="work-stage" id="paste-art">只在本机预览，确认后才套用。</div>
  <span class="work-hint" id="paste-hint" role="status"></span></div>`,tool('paste-return','返回工坊')+'<span class="fill"></span><span id="paste-options"></span><button class="primary" id="paste-use" disabled>套用</button>',650);
 const input=$('work-raw'),go=$('paste-use'),art=$('paste-art'),tip=$('paste-hint'),opts=$('paste-options');
 let seq=0;
 $('paste-return').onclick=()=>show();
 input.oninput=()=>{seq++;go.disabled=true;opts.replaceChildren();tip.textContent='';art.textContent='点击检查并预览'};
 $('work-read').onclick=async()=>{
  const n=++seq;go.disabled=true;opts.replaceChildren();
  try{
   const hits=input.value.match(/^ATW1:[a-zA-Z0-9:._-]+$/gm);
   if(hits?.length!==1)throw Error('请粘贴一个完整投稿的正文或 ATW1 代码。');
   const q=W.decode(hits[0]);tip.textContent=W.types[q.type]+' · '+q.name;
   const im=await W.preview(q);
   if(!art.isConnected||seq!==n)return;
   append(art,im,q.type);
   opts.innerHTML=select('paste-choice',W.actions(q.type),'套用方式');
   go.disabled=false;go.onclick=async()=>{
    if(!official&&window.athAccess&&!await window.athAccess.signIn())return;
    if(go.isConnected&&seq===n)use(q,$('paste-choice').value);
   };
  }catch(e){if(n===seq){art.textContent='无法预览';tip.textContent=e.message}}
 };
 if(typeof code==='string'&&code){input.value=code;$('work-read').click()}
}
function report(item){
 A.modal('举报作品 #'+item.number,`<div class="work-report">
 <b>${esc(item.name)}</b>
 <p>仅本机隐藏会立即移除列表里的作品。举报会在社区打开填写页面，只有你和审核员能看到举报内容。</p>
 <div id="work-report-link">${link('work-flag',W.communityPost(item.number,true),'去社区举报',true)}</div></div>`,
 tool('work-cancel-report','返回工坊')+tool('work-hide','仅本机隐藏'),458);
 $('work-cancel-report').onclick=()=>show();$('work-hide').onclick=()=>{hide(item.number,true);show()};
}
const keyOf=row=>row.number?(row.community?'post-':'issue-')+row.number:'example-'+row.type;
const copyHint='可套用共享工程与动作，或发布自己的作品。';
const access=window.athAccess;
function valid(row){
 if(row?.community&&row.locked)return Number.isSafeInteger(row.number)&&row.number>0&&Object.hasOwn(W.types,row.type);
 try{return (row.number===0||Number.isSafeInteger(row.number)&&row.number>0)&&W.decode(row.code).type===row.type}catch{return false}
}
async function show(){
 const controller=new AbortController(),signal=controller.signal;
 A.modal('创意工坊',`<div id="workshop">
 <div class="work-toolbar">${search('搜索作品、分类或作者','','work-query')}
  ${select('work-sort',{fresh:'最新发布',likes:'最多点赞'},'排序')}<span class="fill"></span>
  ${access?tool('work-account',access.member?(access.desktop?'退出桌面登录':'我的账号'):'登录 / 注册'):''}
  ${tool('work-paste-open','粘贴投稿码')}${tool('work-refresh','刷新','redo')}<button id="work-publish" class="primary">${icon('plus')}我要投稿</button>
 </div>
 <div class="work-tabs" id="work-types">${Object.entries({all:'全部',...W.types}).map(([k,t])=>`<button data-kind="${k}" aria-pressed="${k==='all'}">${t}</button>`).join('')}
  <a class="work-link" id="work-themes" target="_blank" rel="noopener noreferrer" href="${esc(W.base)}#workshop?kind=ui">${icon('paint')}<span>界面主题</span> ↗</a>
 </div>
 <div class="work-split">
 <div class="work-list"><div class="work-toolbar minor">${select('work-source',{online:'社区与示例',saved:'本机收藏',muted:'已隐藏'},'来源')}<span class="fill"></span><span id="work-count"></span></div>
  <div class="scroll" id="work-cards"></div></div>
 <section id="work-detail"><div id="work-art" class="work-stage"></div>
 <div class="work-info scroll" id="work-info"></div></section>
 </div></div>`,
 `<span class="atelier-help" id="work-status" role="status">正在载入本机收藏…</span><span class="fill"></span><span id="work-options"></span><button id="work-apply" class="primary" disabled>${icon('check')}套用</button>`,1110);
 const art=$('work-art'),cards=$('work-cards'),info=$('work-info'),actions=$('work-options'),apply=$('work-apply'),
  src=$('work-source'),sort=$('work-sort'),filter=$('work-query'),status=$('work-status'),refresh=$('work-refresh');
 let dead=false,generation=0,type='all',current,visible=[],more=false,page=0,loading=false,timeout=0;
 let posts=[],samples=[],saved=new Map();
 A.disposePanel=()=>{dead=true;generation++;clearTimeout(timeout);controller.abort()};
 const say=(msg,bad=false)=>{status.textContent=msg;status.classList.toggle('error',bad)};
 if(access)$('work-account').onclick=async()=>{
  if(access.member&&access.desktop){A.close();await access.disconnect();return}
  else if(access.member){window.open(W.base+'#me','_blank','noopener,noreferrer');return}
  else if(!await access.signIn())return;
  if(!dead)show();
 };
 // Never persist another creator's unwrapped code in the public feed cache.
 const metadata=item=>{
  if(!item.community)return item;
  const {code,...rest}=item;return {...rest,locked:true};
 };
 async function authorize(item){
  if(!item.number||!access)return item;
  if(!await access.signIn()||dead||current!==item)return null;
  if(!item.community)return item;
  const record=await W.fetchPost(item.number,signal);
  if(dead||current!==item)return null;
  if(record.type!==item.type||item.version&&record.version!==item.version)throw Error('作品已更新，请刷新工坊。');
  return {...item,code:record.code,locked:false};
 }
 function star(item){
  const b=$('work-save');
  const on=saved.has(keyOf(item));
  b.innerHTML=icon('star')+(on?'已收藏':'收藏');b.setAttribute('aria-pressed',on);
  b.onclick=async()=>{
   b.disabled=true;
   try{
    const k=keyOf(item);
    if(on){await local.set(k);saved.delete(k)}
    else{
     const authorized=await authorize(item);if(!authorized)return;
     const record=metadata(authorized);
     await local.set(k,record,record.locked?{}:{code:item.code});saved.set(k,record)
    }
    if(dead)return;
    if(src.value==='saved')paint();
    else if(item===current){star(item);say(on?'已取消收藏。':item.community?'已收藏。使用时需登录社区。':'已保存到本机，离线也能套用。')}
   }catch(e){say(e.message,true)}finally{b.disabled=false}
  };
 }
 async function preview(row){
  const seq=++generation;
  apply.disabled=true;art.textContent='正在绘制预览…';
  try{
   const q=fresh(row.code),image=await W.preview(q,$('work-choice')?.value);
   if(seq!==generation||dead)return;
   append(art,image,q.type);apply.disabled=false;
  }catch(e){if(seq===generation&&!dead)art.textContent=e.message}
 }
 function choose(item){
  current=item;
  for(const b of cards.querySelectorAll('[data-entry]'))b.setAttribute('aria-pressed',b.dataset.entry===keyOf(item||{}));
  if(!item){
   generation++;apply.disabled=true;actions.replaceChildren();info.replaceChildren();
   art.textContent=src.value==='muted'?'这里会列出你隐藏的投稿。':src.value==='saved'?'点击作品下方的收藏，保存一份到本机。':'没有匹配的作品';
   return;
  }
  const isReal=item.number>0&&item.community,muted=hidden.has(item.number)&&isReal;
  if(isReal&&item.locked){
   generation++;actions.replaceChildren();art.replaceChildren();info.replaceChildren();
   const title=document.createElement('b');title.textContent=item.name+' · '+item.author;
   const detail=document.createElement('p');detail.textContent=item.desc||copyHint;
   info.append(title,detail);
   if(muted){
    art.textContent='作品已隐藏。取消隐藏后可预览。';apply.disabled=true;
    info.insertAdjacentHTML('beforeend',tool('work-unhide','取消隐藏'));
    $('work-unhide').onclick=()=>{hide(item.number,false);paint()};return;
   }
   const image=document.createElement('img');image.alt=item.name;image.referrerPolicy='no-referrer';
   image.src='https://amosgame.com/athumbnail/api/community/posts/'+item.number+'/image';
   art.append(image);
   info.insertAdjacentHTML('beforeend','<div class="work-line">'+link('work-like',W.communityPost(item.number),'查看作品')+
    tool('work-report','举报 / 隐藏')+'</div>');
   $('work-report').onclick=()=>report(item);
   apply.disabled=false;apply.textContent=access?.member?'打开资源':'登录后使用';
   apply.onclick=async()=>{
    apply.disabled=true;
    try{
     const ready=await authorize(item);
     if(ready&&!dead&&current===item&&ready.code){
      if(access)$('work-account').textContent=access.desktop?'退出桌面登录':'我的账号';
      choose(ready);
     }
    }catch(e){if(!dead)say(e.message,true)}
    finally{if(!dead&&current===item)apply.disabled=false}
   };return;
  }
  apply.innerHTML=icon('check')+'套用';
  info.innerHTML=`<div class="work-line">${label(item.type)}<b class="cut">${esc(item.name)}</b><span class="fill"></span>
   ${isReal?'#'+item.number+' · '+esc(item.author):item.number?'GitHub · '+esc(item.author):'内置示例'}</div>
   <p>${esc(item.desc||'作者未填写说明。')}</p>
   <div class="work-line wrap">${tool('work-save','收藏','star')}
    ${isReal?link('work-like',W.communityPost(item.number),'社区点赞 · '+item.likes):''}
    ${item.type==='pose'?tool('work-keep','存到我的动作'):item.type==='character'?tool('work-keep','存到我的角色'):''}
    <span class="fill"></span>${isReal?tool(muted?'work-unhide':'work-report',muted?'取消隐藏':'举报 / 隐藏'):''}
   </div>
   <div class="work-hint">${isReal?'在社区查看创作者、点赞或收藏。这里的收藏只存在本机。':copyHint}</div>`;
  actions.innerHTML=select('work-choice',W.actions(item.type),'套用方式');
  $('work-choice').onchange=()=>preview(item);
  star(item);
  if($('work-keep'))$('work-keep').onclick=async e=>{
   const b=e.currentTarget;b.disabled=true;
   try{
    const authorized=await authorize(item);if(!authorized)return;
    const {type,data}=fresh(authorized.code);
    if(type==='pose')await C.writePersonalPose(C.uid(),data);
    else{await C.prepareActors({actors:[data.look],army:{},labels:[],background:{}});await C.saveCharacter(data)}
    b.textContent=type==='pose'?'已存入我的动作':'已存入我的角色';
   }catch(err){b.disabled=false;say(err.message,true)}
  };
  if($('work-report'))$('work-report').onclick=()=>report(item);
  if($('work-unhide'))$('work-unhide').onclick=()=>{hide(item.number,false);paint()};
  apply.onclick=async()=>{
   try{
    const authorized=await authorize(item);
    if(authorized&&!dead&&current===item)await use(fresh(authorized.code),$('work-choice').value);
   }catch(e){if(!dead)say(e.message,true)}
  };
  if(muted){generation++;art.textContent='作品已隐藏。取消隐藏后可预览。';apply.disabled=true;return}
  preview(item);
 }
 function paint(){
  const q=filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const muted=src.value==='muted',favorites=src.value==='saved';
  const from=favorites?[...saved.values()]:muted?[...new Map([...saved.values(),...posts].map(i=>[keyOf(i),i])).values()]:[...posts,...samples];
  visible=from.filter(item=>(type==='all'||item.type===type)&&Boolean(item.community&&hidden.has(item.number))===muted&&q.every(k=>
   (item.name+' '+W.types[item.type]+' '+item.author+' '+item.desc+' #'+item.number).toLowerCase().includes(k)));
  if(sort.value==='likes')visible.sort((a,b)=>(b.likes||0)-(a.likes||0)||b.number-a.number);
  const online=visible.filter(v=>v.number).length;
  $('work-count').textContent=src.value==='online'?online+' 件投稿 · '+(visible.length-online)+' 个示例':visible.length+' 件作品';
  cards.innerHTML=visible.map((item,i)=>`<button data-entry="${keyOf(item)}" data-index="${i}" class="work-card">
   ${label(item.type)}<b class="cut">${esc(item.name)}</b><small>${item.number?'👍 '+item.likes:'示例'}</small>
   <span class="cut">${item.number?esc(item.author)+'　·　#'+item.number:'内置示例'}${item.desc?'　'+esc(item.desc):''}</span></button>`).join('')+
   (more&&!favorites?tool('work-more','加载更多'):'')+
   (muted&&hidden.size?tool('work-unhide-all','取消所有隐藏'):'');
  const item=visible.find(i=>keyOf(i)===keyOf(current||{}))||visible[0];
  choose(item);
 }
 async function feed(n=1){
  if(loading||dead)return;
  if(W.cooldown>Date.now()){say(W.waitText(),true);return}
  loading=true;refresh.disabled=true;
  const ctrl=new AbortController(),stop=()=>ctrl.abort();
  signal.addEventListener('abort',stop,{once:true});timeout=setTimeout(stop,12000);
  say('正在读取审核通过的作品…');
  try{
   const data=await W.fetchPage(n,ctrl.signal);
   if(dead)return;
   posts=n===1?data.cards:[...new Map([...posts,...data.cards].map(x=>[x.number,x])).values()];
   page=n;more=data.next;
   if(n===1)C.workshopFeed({...data,cards:data.cards.map(metadata)}).catch(()=>{});
   if(n===1&&posts.length&&current?.number===0)current=null;
   paint();
   say((data.skipped?'已跳过 '+data.skipped+' 件格式异常的投稿。':'')+(posts.length?'已同步 '+posts.length+' 件公开作品。':'目前没有公开投稿，先试试内置示例。')+copyHint);
  }catch(e){
   if(dead)return;
   say((ctrl.signal.aborted?'连接工坊超时。':e.message)+'正在显示本机缓存与示例。',true);
  }finally{
   clearTimeout(timeout);signal.removeEventListener('abort',stop);loading=false;refresh.disabled=false;
  }
 }
 cards.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='work-more'){feed(page+1);return}
  if(b.id==='work-unhide-all'){for(const n of hidden)hide(n,false);paint();return}
  const item=visible[+b.dataset.index];if(item)choose(item);
 };
 $('work-types').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  type=b.dataset.kind;
  for(const t of b.parentNode.children)t.setAttribute('aria-pressed',t===b);
  cards.scrollTop=0;paint();
 };
 $('work-paste-open').onclick=pasted;
 $('work-publish').onclick=()=>publishArtwork(type==='all'?'template':type);
 filter.oninput=paint;sort.onchange=src.onchange=paint;refresh.onclick=()=>feed();
 try{samples=W.sampleRecipes()}catch(e){say(e.message,true)}
 const [stored,cache]=await Promise.all([local.list().catch(()=>[]),C.workshopFeed().catch(()=>null)]);
 if(dead)return;
 saved=new Map(stored.filter(valid).map(item=>[keyOf(item),metadata(item)]));
 if(cache?.source==='community'&&cache.cards?.length){posts=cache.cards.filter(valid).map(metadata);more=cache.next;page=1}
 paint();
 if(window.athUsage.saver())say('节省流量已开启，点刷新可同步社区作品。'+copyHint);
 else if(cache?.source==='community'&&cache.time&&Date.now()-cache.time>=0&&Date.now()-cache.time<300000)say('正在显示最近 5 分钟的列表，点刷新可同步。'+copyHint);
 else feed();
}

function writeTransfer(share){
 const prefix='ath.work.transfer.',now=Date.now();
 for(const k of Object.keys(localStorage))if(k.startsWith(prefix)&&Number(k.slice(prefix.length).split('-')[0])<now-900000)localStorage.removeItem(k);
 const id=now+'-'+crypto.randomUUID();
 localStorage.setItem(prefix+id,JSON.stringify(share));
 // A blocked popup must not leave a preview sitting in site storage indefinitely.
 setTimeout(()=>{try{localStorage.removeItem(prefix+id)}catch{}},900000);
 return W.base+'#submit/'+id;
}
const modes=resource=>`<div class="share-modes" role="group" aria-label="投稿方式">
 <button id="art-photo" aria-pressed="${!resource}">${icon('image')}发作品</button>
 <button id="art-resource" aria-pressed="${resource}">${icon('box')}分享素材</button>
</div>`;
function publishArtwork(prefer='template',chooseImage=false){
 const direct=location.origin==='https://amosgame.com'&&!A.desktop;
 const paste=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘V':'Ctrl + V';
 const visit=link('art-open',W.base+'#submit/image','打开投稿页');
 A.modal('社区投稿',`<div id="art-post">
  ${modes(false)}
  <div id="art-picked">
   <div id="art-preview" aria-live="polite"></div>
   <div class="art-details">
    <label class="atelier-label">作品名<input id="art-title" maxlength="48" placeholder="为作品命名" autocomplete="off"></label>
    <div class="art-actions">
     <button id="art-current">${icon('image')}使用当前封面</button>
     <label id="art-local">${icon('upload')}选择本地图片<input id="art-file" aria-label="选择本地图片" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"></label>
    </div>
    <p class="art-help"><span>拖入图片或粘贴截图</span> <kbd>${paste}</kbd><br>PNG · JPG · WebP / 32 MB</p>
    <p id="art-status" role="status"></p>
   </div>
  </div>
  <div class="art-safe">
   <strong>只分享成品图</strong>
   <span>${direct?'带到社区后再确认提交。工程、皮肤文件和存档保留在本机。':'点击继续会复制图片并打开社区。在投稿页按 Ctrl + V 粘贴，再确认提交。'}</span>
  </div>
 </div>`,
 tool('art-back','返回工坊')+'<span class="fill"></span>'+tool('art-download','保存 PNG','download')+
 (direct?link('art-continue',W.base+'#submit/image','在社区继续',true):
 '<button id="art-continue" class="primary">复制图片并打开投稿页</button>')+visit,790);
 const root=$('art-post'),status=$('art-status'),view=$('art-preview'),title=$('art-title'),input=$('art-file'),open=$('art-open');
 const submit=$('art-continue'),download=$('art-download'),controller=new AbortController();
 let result=null,generation=0,suggested='',render=null;
 A.disposePanel=()=>{generation++;controller.abort();render?.abort()};
 $('art-resource').onclick=()=>publish(prefer);
 $('art-back').onclick=()=>show();
 const display=(label,alert=false)=>{
  status.textContent=label;
  status.classList.toggle('error',alert);
 };
 function update(preparing){
  download.disabled=preparing||!result;
  submit.toggleAttribute('disabled',download.disabled);
  submit.setAttribute('aria-disabled',String(download.disabled));
  submit.tabIndex=download.disabled?-1:0;
  submit.hidden=false;open.hidden=true;
  root.setAttribute('aria-busy',String(preparing));
 }
 const fallback=()=>{
  submit.hidden=true;open.hidden=false;
  display('请先保存 PNG，再到投稿页选择这张图片。',true);
 };
 const prepare=async file=>{
  const turn=++generation;
  render?.abort();render=new AbortController();
  update(true);display('正在本机处理…');
  try{
   const next=file?await ATHArtwork.fromFile(file):await ATHArtwork.encode(
    C.platformCrop(await C.exportAsync(A.s,A.background,1280,'cover',undefined,render.signal),A.s));
   if(turn!==generation||!root.isConnected)return;
   result=next;
   if(!title.value.trim()||title.value===suggested){
    suggested=(file?ATHArtwork.title(file):String(A.s.name||'').split(/[/\\]/).pop()).slice(0,48);
    title.value=suggested;
   }
   const image=new Image();image.alt='作品预览';image.src=next.image;
   view.replaceChildren(image);
   display(next.w+' × '+next.h+' · PNG');
  }catch(err){
   if(turn!==generation||!root.isConnected)return;
   display(err.code==='size'?'图片太大，请选择 32 MB、5000 万像素以内的图片。':file?'请选择有效的 PNG、JPG 或 WebP 图片。':'封面暂时无法生成，可以直接选择本地图片。',true);
  }finally{
   if(turn===generation)update(false);
  }
 };
 const take=files=>{
  if(!files.length)return;
  if(files.length!==1){display('请一次选择一张图片。',true);return}
  prepare(files[0]);
 };
 ATHArtwork.bind($('art-picked'),take,controller.signal);
 input.onchange=()=>{take([...input.files]);input.value=''};
 $('art-current').onclick=()=>prepare(null);
 download.onclick=()=>{if(result)C.download(result.blob,C.filename(title.value.trim()||'AThumbNail').slice(0,48)+'.png')};
 submit.onclick=async e=>{
  if(!result||download.disabled){e.preventDefault();return}
  if(direct){
   try{
    submit.href=writeTransfer({format:'athumbnail-submission',version:1,kind:'cover',
     title:title.value.trim().slice(0,48),caption:'',image:result.image,code:''});
   }catch{e.preventDefault();fallback()}
   return;
  }
  const turn=generation;
  submit.disabled=true;
  try{
   await navigator.clipboard.write([new ClipboardItem({'image/png':result.blob})]);
   if(turn!==generation||!root.isConnected)return;
   display('图片已复制。在社区按 Ctrl + V 粘贴。');
   open.hidden=false;open.click();
  }catch{if(turn===generation)fallback()}
  finally{if(turn===generation)submit.disabled=false}
 };
 if(chooseImage){
  update(false);
  view.textContent=C.i18n.english?'Choose an image, drop it here, or paste it.':'选择一张图片，也可以拖进来或直接粘贴。';
  display(C.i18n.english?'No project file required.':'无需工程文件。');
  $('art-back').hidden=true;
 }else prepare(null);
}

const instructions={
 template:'副本会用内置皮肤和同尺寸纯色图替换本地素材，保留构图，不改原工程。请检查可见文字。',
 pose:'只分享关节、镜头与手部参数，不包含玩家名、皮肤或物品文件。可从「我的动作」中选择已保存的动作。',
 character:'分享内置皮肤、装备、纹饰和手持微调。玩家名查询记录和私有 PNG 不会公开。',
 text:'选择当前画布的像素名牌或标题样式。文字可继续编辑，套用后是独立元素。',
 model:'选择带 elements 的 Java 版模型 JSON 和单张 PNG 图集，最多 96 个长方体、512 × 512 像素。支持各面的 UV 和旋转。请先合并多个贴图。',
 item:'正方形透明 PNG，建议 16 × 16，最大 128 × 128。可以当作可手持的立体物品或单独添加。',
 block:'正方形 PNG，最大 128 × 128。可作为独立方块使用，也可以替换已选站脚平台的所有表面。',
 texture:'Java 版装备贴图 PNG，64 × 32 或等比高清，最大 512 × 256。可分别套到四个盔甲部位。'
};
function publish(type='template',name='',supplied=null){
 if(!Object.hasOwn(W.types,type))type='template';
 const actor=A.actor(),selected=A.selected(),isArmy=A.selection==='army';
 const raw=type==='pose'&&isArmy?C.guardActor({...A.s.army,lookUp:0}):actor;
 const title=name||(type==='template'?A.s.name:type==='pose'?C.poseById[raw?.pose]?.name:type==='character'?actor?.name:type==='text'?C.byLabel[selected.obj?.id]?.name:'')||'';
 const nophoto=['pose','text','character','template'].includes(type);
 A.modal('社区投稿',`${modes(true)}<div id="work-post" class="work-split">
  <section class="work-form scroll">
   <label class="atelier-label">投稿分类${select('publish-type',W.types,'投稿分类',type)}</label>
   <label class="atelier-label">作品名<input id="publish-name" maxlength="40" value="${esc(title)}" placeholder="为作品命名"></label>
   <label class="atelier-label">作品说明<input id="publish-desc" maxlength="120" placeholder="可选，描述适用的场景或使用方法"></label>
   ${nophoto?'':`<label class="atelier-label">PNG 贴图<input id="publish-image" type="file" accept=".png,image/png"></label>`}
   ${type==='model'?'<label class="atelier-label">Java 模型 JSON<input type="file" id="publish-json" accept=".json,application/json"></label>':''}
   <p class="work-prompt">${esc(instructions[type])}</p>
   <button class="wide" id="publish-build">${icon(type==='template'?'copy':'image')}${type==='template'?'生成投稿副本':'检查并预览'}</button>
   <div id="publish-replacements" hidden></div>
   <div class="work-hint" id="publish-status" role="status"></div>
  </section>
  <section class="work-post-result">
   <div class="work-stage" id="publish-art">检查后显示要公开的内容</div>
   <div class="work-consent">
    <label class="atelier-check"><input type="checkbox" id="publish-check" disabled>我有权分享这件作品，确认预览里没有私人内容。</label>
    <p id="publish-hint">先在本机检查，登录社区后再提交。</p>
    <textarea id="publish-body" spellcheck="false" aria-label="投稿正文" rows="3" readonly hidden></textarea>
    <div class="work-line" id="publish-link"></div>
   </div>
  </section>
 </div>`,
 tool('publish-back','返回工坊')+'<span class="fill"></span><span class="atelier-help">投稿后可以在社区「我的稿件」查看审核进度或撤回。</span>'+btn('close','取消'),980);
 const root=$('work-post'),art=$('publish-art'),msg=$('publish-status'),ready=$('publish-check'),out=$('publish-body'),hint=$('publish-hint'),
  submit=$('publish-link'),build=$('publish-build'),n=$('publish-name'),desc=$('publish-desc');
 let seq=0,share=null;
 const invalidate=()=>{
  seq++;share=null;ready.checked=false;ready.disabled=true;submit.replaceChildren();out.value='';out.hidden=true;msg.textContent='';
  const list=$('publish-replacements');list.replaceChildren();list.hidden=true;
  art.textContent='检查后显示要公开的内容';hint.textContent='先检查预览，再决定是否公开。';build.disabled=false;
 };
 // Web users transfer a single reviewed package through same-origin storage.
 // The desktop WebView never shares a login or its private storage with a browser.
 function controls(){
  if(!share||!ready.checked){submit.replaceChildren();out.hidden=true;return}
  const direct=location.origin==='https://amosgame.com'&&!A.desktop;
  out.hidden=true;
  const save=tool('publish-file','保存投稿包','download');
  const visit=link('publish-community',W.base+'#submit',direct?'在社区继续':'打开投稿页',true);
  submit.innerHTML=(direct?visit+save:save+visit)+tool('publish-copy','复制投稿码','copy');
  hint.textContent=direct?'点击「在社区继续」会带入本次预览和投稿码，确认后才上传。':'保存投稿包，在社区的投稿页选择这个 JSON 文件。';
  $('publish-file').onclick=()=>{
   if(!share||!ready.checked)return;
   C.download(new Blob([JSON.stringify(share)],{type:'application/json'}),C.filename(share.title).slice(0,40)+'.atwork.json');
  };
  if(direct)$('publish-community').onclick=e=>{
   const button=e.currentTarget;
   if(!share||!ready.checked){e.preventDefault();return}
   try{button.href=writeTransfer(share)}
   catch{e.preventDefault();hint.textContent='无法在标签页之间传递，请保存投稿包并在社区打开。';button.onclick=null;button.href=W.base+'#submit'}
  };
  $('publish-copy').onclick=async e=>{
   const b=e.currentTarget;
   try{await navigator.clipboard.writeText(share.code);b.textContent='已复制投稿码'}
   catch{out.hidden=false;out.focus();out.select();b.textContent='请按 Ctrl+C 复制'}
  };
 }
 const form=async()=>{
  invalidate();
  const mine=++seq;
  build.disabled=true;msg.classList.remove('error');msg.textContent='检查并绘制预览…';
  try{
   const name=W.clean(n.value);
   if(!name)throw Error('请先填写作品名。');
   let data=supplied;
   if(!data){
    if(type==='template')data=A.s;
    else if(type==='text'){
     if(selected.kind!=='label')throw Error('请在画布选中一个像素文字或标题。');
     data=selected.obj;
    }else if(type==='pose'||type==='character'){
     if(!raw)throw Error('请先在封面中添加人物。');
     data=type==='pose'?C.capturePose(raw,name):C.publicCharacter(C.captureCharacter(raw,name));
    }else{
     const im=$('publish-image')?.files[0],json=$('publish-json')?.files[0];
     if(!im)throw Error('请选择 PNG 贴图。');
     data={png:await W.readPng(im,type)};
     if(type==='model'){
      if(!json||json.size>512*1024)throw Error('请选择 512 KB 以内的 Java 模型 JSON。');
      let obj;
      try{obj=JSON.parse(await json.text())}catch{throw Error('无法解析模型 JSON。')}
      data.cuboids=C.javaGeometry(obj);
     }
    }
   }
   if(seq!==mine||!root.isConnected)return;
   const copy=type==='template'?W.publicCopy(data,name,desc.value):null;
   const q=copy?copy.recipe:W.create(type,name,desc.value,data);
   const im=copy?await W.publicPreview(q):await W.preview(q);
   if(seq!==mine||!root.isConnected)return;
   if(copy){
    const list=$('publish-replacements');
    list.hidden=false;
    const rows=copy.changes.length?copy.changes:[C.i18n.english?'No local assets to replace':'没有需要替换的本地素材'];
    for(const text of rows){
     const row=document.createElement('div');row.textContent=text;list.append(row);
    }
   }
   append(art,im,type);
   share=W.transfer(q,im);out.value=share.code;ready.disabled=false;
   hint.textContent='确认预览后，前往社区提交审核。';
   msg.textContent='已检查 · '+W.types[type]+' · '+share.code.length.toLocaleString()+' 字符。';
   controls();
  }catch(e){
   if(seq===mine){msg.textContent=e.message;msg.classList.add('error');art.textContent='请按提示调整再检查。'}
  }finally{if(root.isConnected&&seq===mine)build.disabled=false}
 };
 $('art-photo').onclick=()=>publishArtwork(type);
 $('publish-type').onchange=e=>publish(e.target.value);
 $('publish-back').onclick=()=>show();
 for(const input of root.querySelectorAll('.work-form input'))input.oninput=invalidate;
 ready.onchange=controls;build.onclick=form;
 if(nophoto&&title&&(type!=='template'||!W.hasPrivateAssets(supplied||A.s)))form();
}
A.openCommunitySample=async type=>{
 if(!['model','block','pose','item','text','character'].includes(type))throw Error('未找到此工坊示例。');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch('../projects/sample-'+type+'.atw',{signal:controller.signal,credentials:'omit',redirect:'error'});
  if(!r.ok||Number(r.headers.get('content-length'))>61032)throw Error('未找到此工坊示例。');
  const code=(await r.text()).trim();
  if(W.decode(code).type!==type)throw Error('工坊示例分类不符。');
  pasted(code,true);
 }finally{clearTimeout(timeout)}
};
A.openCommunityPost=async id=>{
 if(access&&!await access.signIn())return;
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const item=await W.fetchPost(id,controller.signal);
  pasted(item.code);
 }finally{clearTimeout(timeout)}
};
A.workshopPublish=publish;
A.workshopActions={workshop:()=>show(),'submit-image':()=>publishArtwork('template',true),'publish-artwork':()=>publishArtwork(),'publish-template':()=>publish('template'),'publish-letter':()=>publish('text')};
})();
