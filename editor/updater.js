/* Startup checks only the public version manifest. Downloads and managed
   Windows installations always need a separate user action. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,btn,note,esc,section}=A;
C.version='0.6.27';
C.windowsRevision=0;
const channel='https://amosgame.com/athumbnail/';
const repo='https://github.com/Goatamos-oss/AThumbNail';
const releases=repo+'/releases/latest';
const api='https://api.github.com/repos/Goatamos-oss/AThumbNail/releases/latest';
const version=/^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}$/;
const mac=!!window.aThumbDesktop;
const fileName=v=>'AThumbNail-'+v+(mac?'-mac-universal.zip':'-win-x64.exe');
const MiB=n=>(n/1048576).toFixed(1)+' MB';
const maxSize=(mac?512:240)*1024*1024;
function compare(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!version.test(a)||!version.test(b))throw Error('版本信息不完整');
 const x=a.split('.'),y=b.split('.');
 for(let i=0;i<3;i++)if(+x[i]!==+y[i])return Math.sign(+x[i]-y[i]);
 return 0;
}
function newerBuild(v,revision=0){
 if(!Number.isInteger(revision)||revision<0||revision>65534)throw Error('修订号无效');
 return compare(v,C.version)>0||v===C.version&&revision>C.windowsRevision;
}
function manifest(info,from='website'){
 const gh=from==='github';
 if(gh?info?.draft||info?.prerelease||!String(info?.tag_name||'').startsWith('v'):info?.project!=='AThumbNail')throw Error('发布清单不属于此项目');
 const v=gh?info.tag_name.slice(1):info.version;
 const revision=gh?0:(mac?info.macos?.universal?.revision:info.windows?.revision)??0,newer=newerBuild(v,revision);
 const file=fileName(v),asset=gh?info.assets?.find(a=>a.name===file):(mac?info.macos?.universal:info.windows);
 const bytes=gh?asset?.size:asset?.bytes;
 const sha256=(gh?String(asset?.digest||'').replace(/^sha256:/,''):String(asset?.sha256||'')).toLowerCase();
 if((!gh&&asset?.file!==file)||!Number.isSafeInteger(bytes)||bytes<1||bytes>maxSize||!/^[a-f0-9]{64}$/.test(sha256))throw Error('缺少有效的版本或校验值');
 let notes=String(gh?info.body||'':info.notes||'').trim();
 // GitHub returns the full Markdown changelog. Use the summary paragraph
 // in the compact dialog, just like the website's release.json.
 if(gh)notes=notes.replace(/^#[^\r\n]*\r?\n+/,'').split(/\r?\n\s*\r?\n/)[0].trim();
 return {file,bytes,sha256,version:v,revision,newer,from,notes:notes.slice(0,700)};
}
async function read(url,signal,limit,onBytes,redirect='error'){
 const response=await fetch(url,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect});
 if(!response.ok||!response.body)throw Error('下载服务暂时不可用');
 if(response.redirected){
  const end=new URL(response.url);
  if(end.protocol!=='https:'||!['release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(end.hostname))throw Error('下载地址异常');
 }
 if(Number(response.headers.get('content-length'))>limit){await response.body.cancel();throw Error('文件长度超出发布记录')}
 const reader=response.body.getReader(),parts=[];let total=0;
 try{
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   total+=value.length;
   if(total>limit){await reader.cancel();throw Error('文件长度超出发布记录')}
   parts.push(value);onBytes?.(total);
  }
 }finally{reader.releaseLock()}
 return new Blob(parts);
}
function updateBridge(){
 return location.origin==='https://editor.athumbnail.invalid'&&(window.aThumbDesktop||window.chrome?.webview);
}
// Public API calls can exhaust an anonymous network quota. The desktop
// host can also read the release record attached to the latest public tag.
// The host checks the redirect path and the editor verifies the tag again.
async function githubRecord(signal){
 const bridge=updateBridge();
 if(mac||!bridge?.postMessage)return null;
 const id=crypto.randomUUID().replaceAll('-','');
 const cancel=()=>bridge.postMessage('update:cancel:'+id);
 signal.throwIfAborted();
 signal.addEventListener('abort',cancel,{once:true});
 try{
  const res=await fetch('/local/update/'+id+'/latest',{
   method:'GET',headers:{'X-AThumbNail-Local':'update'},signal,cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'
  });
  const size=Number(res.headers.get('content-length')),tag=res.headers.get('x-athumbnail-version');
  if(!res.ok||!Number.isInteger(size)||size<1||size>32768||!version.test(tag))throw Error('发布清单异常');
  const data=await res.blob();
  if(data.size!==size)throw Error('发布清单不完整');
  const info=manifest(JSON.parse(await data.text()));
  if(tag!==info.version)throw Error('发布清单与标签不一致');
  return {...info,from:'github'};
 }finally{signal.removeEventListener('abort',cancel)}
}
async function lookup(signal){
 // During a rollout the mirror may be exactly the installed version while
 // GitHub already has a newer build. Query both and compare only valid data.
 async function check(from,url){
  signal.throwIfAborted();
  const ctrl=new AbortController(),stop=()=>ctrl.abort();
  signal.addEventListener('abort',stop,{once:true});
  const timeout=setTimeout(stop,7500);
  try{
   if(from==='record')return await githubRecord(ctrl.signal);
   const data=await read(url,ctrl.signal,1024*1024);
   return manifest(JSON.parse(await data.text()),from);
  }catch(error){
   if(signal.aborted)throw error;
   return null;
  }finally{clearTimeout(timeout);signal.removeEventListener('abort',stop)}
 }
 const [site,gh]=await Promise.all([check('website',channel+'release.json'),
  check('github',api).then(info=>info||check('record'))]);
 signal.throwIfAborted();
 if(site&&gh){
  const diff=compare(gh.version,site.version);
  if(compare(gh.version,C.version)<0&&compare(site.version,C.version)<0)throw Error('两个更新源均早于当前版本，请稍后重试。');
  if(diff)return diff>0?gh:site;
  if(gh.bytes!==site.bytes||gh.sha256!==site.sha256)throw Error('官网和 GitHub 的同版校验值不一致。请稍后重试。');
  return {...site,backup:true};
 }
 // The public tag alone cannot distinguish a rebuild of the same release.
 if(!site&&gh?.version===C.version&&!gh.revision){
  const record=await check('record');
  if(record?.version===gh.version&&record.sha256===gh.sha256&&record.bytes===gh.bytes)return {...record,single:true};
 }
 const info=site||gh;
 if(info&&compare(info.version,C.version)>=0)return {...info,single:true};
 throw Error('未找到可验证的更新。可查看 GitHub 发布页。');
}
async function transfer(info,signal,onBytes,installFrom=''){
 const bridge=updateBridge();
 if(!bridge?.postMessage||!bridge?.addEventListener){
  if(installFrom)throw Error('当前环境不支持直接更新。');
  return read(repo+'/releases/download/v'+info.version+'/'+info.file,signal,info.bytes,onBytes,'follow');
 }
 const id=crypto.randomUUID().replaceAll('-',''),prefix='update:bytes:'+id+':';
 const onProgress=e=>{
  if(typeof e.data!=='string'||!e.data.startsWith(prefix)||signal.aborted)return;
  const n=Number(e.data.slice(prefix.length));
  if(Number.isSafeInteger(n)&&n>=0&&n<=info.bytes)onBytes?.(n);
 };
 const cancel=()=>bridge.postMessage('update:cancel:'+id);
 signal.throwIfAborted();
 bridge.addEventListener('message',onProgress);
 signal.addEventListener('abort',cancel,{once:true});
 try{
  const path=(installFrom?'install/'+installFrom+'/':'')+info.version+'/'+info.bytes+(installFrom?'/'+info.sha256:'');
  const res=await fetch('/local/update/'+id+'/'+path,{
   method:installFrom?'POST':'GET',headers:{'X-AThumbNail-Local':'update'},signal,cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'
  });
  if(installFrom){
   if(res.status===204)return;
   if(res.status===422)throw Error('校验失败或安装包版本不匹配。');
   if(res.status===502&&installFrom==='website'&&info.backup){
    signal.throwIfAborted();onBytes?.(0);
    return transfer(info,signal,onBytes,'github');
   }
   throw Error(res.status===502?'下载未完成。':'无法更新桌面版，请检查安装目录或另存新版。');
  }
  if(!res.ok||Number(res.headers.get('content-length'))!==info.bytes)throw Error('GitHub 下载未完成。');
  return await res.blob();
 }finally{
  signal.removeEventListener('abort',cancel);
  bridge.removeEventListener?.('message',onProgress);
 }
}
function validate(info){
 if(!info?.newer||!newerBuild(info.version,info.revision)||info.file!==fileName(info.version)||!['website','github'].includes(info.from)||
    !Number.isSafeInteger(info.bytes)||info.bytes<1||info.bytes>maxSize||!/^[a-f0-9]{64}$/.test(info.sha256))throw Error('请重新检查版本');
}
async function binary(info,signal,onBytes){
 validate(info);
 signal.throwIfAborted();
 let blob;
 if(mac||info.from==='github')blob=await transfer(info,signal,onBytes);
 else{
  try{blob=await read(channel+'downloads/'+info.file,signal,info.bytes,onBytes)}
  catch(e){
   if(!info.backup||signal.aborted)throw e;
   onBytes?.(0);
   blob=await transfer(info,signal,onBytes);
  }
 }
 signal.throwIfAborted();
 if(blob.size!==info.bytes)throw Error('下载不完整，已停止保存。');
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==info.sha256)throw Error('SHA-256 校验失败，文件没有保存。请稍后重试。');
 signal.throwIfAborted();
 return blob.slice(0,blob.size,'application/octet-stream');
}
const link=(url,s)=>'<a class="external" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(s)+' ↗</a>';
const foot=()=>link(releases,'GitHub 发布页')+'<span class="fill"></span>'+btn('close','关闭');
const preview=window.athPreviewBuild===1;
const head=()=>'<div class="update-lead"><img alt="" src="'+A.appIcon.path()+'"><div><b>AThumbNail</b><p>当前版本 v'+C.version+(C.windowsRevision?' R'+C.windowsRevision:'')+
 (mac?'　·　macOS':preview?'　·　Windows x64　·　功能预览版':'　·　Windows x64')+'</p></div></div>';
let available=null,installed=null;
function start(...args){
 // The dialog element is reused. Its native close event can arrive during
 // the next update check. Dispose each panel's controller synchronously.
 A.modal(...args);
 const ctrl=new AbortController();
 A.disposePanel=()=>ctrl.abort();
 return ctrl;
}
function installedDialog(){
 const canRestart=!A.space;
 A.modal('已更新至 v'+installed.version,head()+note('桌面快捷方式已指向新版。'+(canRestart?'重启后生效，当前草稿会自动保存。':'请先完成 3D 布景，再重启软件。')),
  btn('close',canRestart?'稍后重启':'继续编辑')+(canRestart?btn('restart-update','保存草稿并重启','redo','','primary'):''),491);
}
function restart(){
 if(!installed||A.space)return;
 A.close();updateBridge().postMessage('update:restart');
}
async function update(){
 if(preview)return A.modal('功能预览版',head()+note('请在获取快照的页面查看新版。正式版和快照版各自保存草稿，更新时互不覆盖。'),btn('close','关闭'),491);
 if(installed)return installedDialog();
 available=null;
 const ctrl=start('检查更新',head()+note('正在获取 AThumbNail 的版本信息…'),btn('close','取消'),491);
 try{
  const info=await lookup(ctrl.signal);if(ctrl.signal.aborted)return;
  if(!info.newer){
   A.modal('已是最新版本',head()+(info.single?note('已连接'+(info.from==='github'?' GitHub':'官网')+'，未发现新版本。另一个更新源暂时不可用。'):''),foot(),491);return;
  }
  available=info;
  const managed=A.desktop?.managed();
  A.modal('发现 v'+info.version+(info.version===C.version?' 修订版':''),head()+section('更新内容')+'<p class="release-notes">'+esc(info.notes||'版本说明见 GitHub 发布页。')+'</p>'+
   note('下载来源为'+(mac||info.from==='github'?' GitHub':'官网')+'。'+(managed?
    '校验通过后替换桌面快捷方式指向的旧版，工程和草稿保留。可以稍后重启。':'校验通过后选择保存位置，退出旧版再打开新文件。')),
   foot()+btn('download-update',(managed?'下载并更新':'下载新版')+' · '+MiB(info.bytes),'download','','primary'),522);
 }catch(e){
  if(!ctrl.signal.aborted)A.modal('未能检查更新',head()+note(e.message),foot()+btn('update','重试','redo','','primary'),491);
 }
}
async function download(saveAs=false){
 if(!available||installed)return;
 const info=available,managed=!saveAs&&A.desktop?.managed();
 const ctrl=start('下载 v'+info.version,head()+'<progress id="update-progress" max="100" value="0"></progress><p class="caption" id="update-status">正在连接下载服务…</p>',btn('close','取消下载'),491);
 const timeout=setTimeout(()=>ctrl.abort('timeout'),240000);
 try{
  const progress=n=>{
   if(ctrl.signal.aborted)return;
   $('update-progress').value=100*n/info.bytes;$('update-status').textContent=n===0?'正在切换到 GitHub…':n===info.bytes?'正在校验 SHA-256…':MiB(n)+' / '+MiB(info.bytes);
  };
  if(managed){
   validate(info);
   await transfer(info,ctrl.signal,progress,info.from);
   installed=info;available=null;
   if(!ctrl.signal.aborted)installedDialog();
   return;
  }
  const result=await binary(info,ctrl.signal,progress);
  if(ctrl.signal.aborted)return;
  C.download(result,info.file);
  A.modal('校验通过',head()+note('已请求保存 '+info.file+'。请先保存工程，再退出旧版并运行新程序。')+
   '<code class="digest">'+esc(info.sha256)+'</code>',btn('close','完成','','','primary'),491);
 }catch(e){
  if(ctrl.signal.aborted&&ctrl.signal.reason!=='timeout')return;
  const msg=ctrl.signal.reason==='timeout'?'下载超时。':e instanceof TypeError?'网络连接失败。':e.message;
  A.modal('未能下载更新',head()+note(msg+' 你可以在 GitHub 发布页手动下载。'),foot()+(managed?btn('save-update','另存新版'):'')+btn('download-update','重新下载','redo','','primary'),535);
 }finally{clearTimeout(timeout)}
}
function credits(){
 const data=C.referenceFor(A.s);
 const attribution=data?section('当前模板 · '+data.id)+'<p>'+link(data.url,data.creator+' · '+data.title)+'</p>':'';
 const buildings=C.buildings.map(v=>'<li>'+link(v.url,v.name)+'　'+esc(v.author||v.source)+'</li>').join('');
 A.modal('关于与素材来源',head()+attribution+
  section('软件与图像')+note('AThumbNail 由 Goatamos-oss 发布。二次开发版须标明出处，软件和功能须免费提供。可以接单制作封面，成图无需为软件署名。内置角色使用 Vanilla 默认皮肤和已核对的 Java 账号快照，可以用玩家名或 PNG 替换。100 个构图来源列在项目文档中，部分背景经生成式去除人物和补画。作者的原作及参考素材保留原有权利，商用前请确认所用素材的授权。')+
  note('许可 1.1 第 4 条规定，未经权利人事先书面许可，不得将集成的 AThumbNail 功能作为其他产品的宣传卖点。即使功能免费、已署名或更换了界面，此限制仍适用。')+
  '<p>'+link(repo,'项目源码')+'　'+link(repo+'/blob/main/LICENSE','软件许可')+'　'+link(repo+'/blob/main/docs/REFERENCES.md','原封面索引')+'</p>'+
  section('建筑蓝图 · CC0')+'<ul class="credit-grid">'+buildings+'</ul>'+
  section('基础材质、组件与隐私')+note('首次获取 Vanilla 贴图时从 Mojang 读取，已校验的材质与账号皮肤缓存在本机。内置 fflate 用于解压，Windows 版使用 Microsoft WebView2，macOS 版使用 Electron，Linux 版使用 WebKitGTK。导入的存档和皮肤文件在本机处理。按玩家名查找、看原封面和检查更新需要联网。')+
  '<p>'+link(repo+'/blob/main/THIRD_PARTY.md','材质与组件许可')+'</p>'+note('非官方 Minecraft 项目，与 Mojang 或 Microsoft 无关联。'),
  link(channel,'Amosgame')+'<span class="fill"></span>'+btn('update','检查更新','redo')+btn('close','完成','','','primary'),595);
}
// Run before opening a document or asking for an account. Only manual checks
// contact GitHub. A missing or slow website must not prevent offline editing.
async function onLaunch(){
 if(!A.desktop||preview||self!==top||!window.athAccess?.desktop)return;
 const probe=new AbortController(),deadline=setTimeout(()=>probe.abort(),3200);
 let info;
 try{
  const data=await read(channel+'release.json',probe.signal,32768);
  info=manifest(JSON.parse(await data.text()));
 }catch{return}finally{clearTimeout(deadline)}
 const linux=A.desktop.linux;
 if(!info.newer||linux&&info.version===C.version)return;
 const t=(zh,en)=>C.i18n.english?en:zh;
 const label='v'+info.version+(info.revision&&!linux?' r'+info.revision:'');
 const d=document.createElement('dialog');
 d.id='launch-update';d.setAttribute('translate','no');d.setAttribute('aria-labelledby','launch-title');
 d.innerHTML='<div class="access-panel"><div class="access-top"><img src="icon.svg" alt=""><b>AThumbNail</b></div>'+
  '<h2 id="launch-title">'+t('发现新版本 ','Update available ')+label+'</h2>'+
  '<p>'+t('正在使用 v','Running v')+C.version+t('，现在下载新版吗？','. Download the new version?')+'</p>'+
  '<section><strong>'+t('更新内容','What’s new')+'</strong><p class="start-notes"></p></section>'+
  '<p class="access-status" role="status"></p>'+
  (linux?'<a class="access-primary" target="_blank" rel="noopener noreferrer" href="'+repo+'/releases/download/v'+info.version+'/athumbnail_'+info.version+'-'+(1+info.revision)+'_all.deb">'+t('下载 Linux 安装包','Download Linux package')+' · .deb</a>':
    '<button class="access-primary" type="button">'+t('立即下载','Download now')+' · '+MiB(info.bytes)+'</button>')+
  '<button type="button" class="access-guest" autofocus>'+t('稍后再说','Not now')+'</button>'+
  '<p class="access-note">'+(linux?t('在浏览器下载后，用系统安装器升级。','Open the downloaded package with your system installer.'):
   t('校验通过后选择保存位置，退出旧版后运行新文件。','Choose where to save the verified file. Quit this version before running the new one.'))+'</p></div>';
 const el=s=>d.querySelector(s),go=el('.access-primary'),later=el('.access-guest'),status=el('.access-status');
 el('.start-notes').textContent=info.notes||t('可在发布页查看版本说明。','See the release page for details.');
 const closed=new Promise(resolve=>d.addEventListener('close',resolve,{once:true}));
 const ctrl=new AbortController();
 const dismiss=()=>{ctrl.abort();d.close()};
 later.onclick=dismiss;
 d.oncancel=e=>{e.preventDefault();dismiss()};
 if(linux)go.onclick=()=>setTimeout(dismiss,0);
 else go.onclick=async()=>{
  if(go.disabled)return;
  go.disabled=true;later.textContent=t('取消下载','Cancel download');
  // Keep keyboard focus in the modal when the download button is disabled.
  later.focus({preventScroll:true});
  status.textContent=t('正在连接官网…','Connecting…');
  const stop=setTimeout(()=>ctrl.abort('timeout'),240000);
  try{
   const blob=await binary(info,ctrl.signal,n=>{
    status.textContent=n===info.bytes?t('正在校验…','Verifying…'):MiB(n)+' / '+MiB(info.bytes);
   });
   if(!d.open)return;
   C.download(blob,info.file);
   status.textContent=t('校验通过。保存后关闭旧版，运行新文件即可升级。','Verified. Save the file, quit this version and run the new file.');
   go.hidden=true;
  }catch{
   if(!d.open)return;
   status.textContent=t('下载或校验失败。进入编辑器后可点「检查更新」重试。','Download or verification failed. Use Check for updates in the editor to retry.');
   go.hidden=true;
  }finally{
   clearTimeout(stop);later.textContent=t('继续进入软件','Continue to the editor');
  }
 };
 document.body.append(d);d.showModal();
 await closed;d.remove();
}
C.updates={compare,manifest,lookup,binary,onLaunch};
A.updateActions={update,credits,'download-update':()=>download(),'save-update':()=>download(true),'restart-update':restart};
})();
