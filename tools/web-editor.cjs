'use strict';
// Package exactly the scripts linked by the editor. Personal proof sheets,
// local worlds, archives, test fixtures and the Windows bridge stay outside.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'editor');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
module.exports=function bundle(write,info){
 const hashes={},external={},v=info.version;
 const put=(name,data)=>{
  if(!data.length||hashes[name])throw Error('Missing or duplicate web asset '+name);
  hashes[name]=hash(data);write('editor/'+name,data);
 };
 put('post-details.js',read('post-details.js'));
 put('creator-home.js',read('creator-home.js'));
 const tagged=(name,data)=>{put(name,data);return name+'?v='+hashes[name].slice(0,16)};
 let html=read('index.html');
 const source=[],styles=[],photos={CoverLocal:{}};
 // Reuse these packaged functions in a Blob worker without fetching scripts.
 const javaModules=new Set(["vendor/fflate-0.8.2.js","legacy-blocks.js","world-import.js","java-write.js","java-items.js","java-palette.js","java-entities.js","java-chunks.js","java-level.js","java-upgrade.js"]);
 const imports=new Set();
 const take=name=>{
  if(!/^(?:assets\/|vendor\/)?[a-zA-Z0-9._-]+\.(css|js)$/.test(name)||imports.has(name)||
     name.includes('..')||name.includes('reference-previews')||fs.lstatSync(path.join(dir,name)).isSymbolicLink())
   throw Error('Invalid web dependency '+name);
  imports.add(name);
  return read(name);
 };
 // Create a real WebP per plate. Reuse the public gallery for the original
 // thumbnails, and keep all references project-relative on both platforms.
 html=html.replace(/<script defer src="([^"]+)"><\/script>/g,(_,name)=>{
  if(name==='desktop.js'||name==='library-native.js')return '';
  let js=take(name);
  if(javaModules.has(name))js='(window.CoverStudio.javaWorkerModules??=[]).push(function(){\n'+js+'\n});window.CoverStudio.javaWorkerModules.at(-1)();';
  if(name==='app-icons.js'){
   const icons={};
   for(const file of fs.readdirSync(path.join(dir,'assets')).sort()){
    const match=/^icon-([a-z]+)\.png$/.exec(file);
    if(match)icons[match[1]]='data:image/png;base64,'+fs.readFileSync(path.join(dir,'assets',file)).toString('base64');
   }
   if(Object.keys(icons).length!==12||!js.includes('const bundled=null;'))throw Error('Incomplete app icon pack');
   js=js.replace('const bundled=null;','const bundled='+JSON.stringify(icons)+';');
  }
  // The community page uses this same local image processor without the
  // full editor, renderers, reference library or desktop bridge.
  if(name==='artwork.js')return '<script defer src="'+tagged(name,js)+'"></script>';
  if(['theme-spec.js','interface.js','ui-type.js'].includes(name))put(name,js);
  if(/^assets\/(photos|plates-[1-5]|snow-forest|cards|studies)\.js$/.test(name)){
   vm.runInNewContext(js,{window:photos});
   if(name!=='assets/studies.js')return '';
   js=Object.entries(photos.CoverLocal).map(([type,images])=>{
    const urls={};
    for(const [id,uri] of Object.entries(images)){
     if(!/^[\w-]{1,64}$/.test(id)||!uri.startsWith('data:image/webp;base64,'))throw Error('Invalid image '+id);
     const data=Buffer.from(uri.split(',')[1],'base64');
     if(data.toString('ascii',8,12)!=='WEBP')throw Error('Invalid WebP '+id);
     const card=type==='cards'&&require('./gallery-preview.cjs')(id);
     const url=card?tagged(card.slice('editor/'.length),data):type==='photos'?tagged('photos/'+id+'.webp',data):
      '../'+(type==='cards'?'gallery/'+id:'duels/'+id+'-new')+'.webp?v='+hash(data).slice(0,16);
     if(url.startsWith('../'))external[url.split('?')[0]]=hash(data);
     urls[id]=url;
    }
    return 'window.CoverLocal.'+type+'='+JSON.stringify(urls)+';';
   }).join('\n');
  }
  source.push('\n;/* '+name+' */\n'+js+'\n;');
  return '';
 });
 html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,name)=>{styles.push(take(name));return ''});
 if(!imports.has('studio.js')||!imports.has('updater.js')||!imports.has('studio.css')||
    Object.keys(photos.CoverLocal.cards).length!==100||Object.keys(photos.CoverLocal.photos).length<70||
    !source.some(s=>s.includes("C.version='"+v+"'")))throw Error('Incomplete web editor');
 source.push('\n;/* Browser shelf */\n'+read('../site/web-editor.js'));
 const script='/*! AThumbNail '+v+' | see LICENSES.txt */\n'+source.join('\n');
 new vm.Script(script,{filename:'editor/app.js'});
 // Keep every document lazy. Only the selected cover is requested.
 for(const id of Object.keys(photos.CoverLocal.cards)){
  if(!/^[A-Z]{1,2}\d{3}$/.test(id))throw Error('Invalid cover ID');
  const asset='assets/cover-'+id+'.js';
  put(asset,read(asset));
 }
 const app=tagged('app.js',script);
 styles.push(read('../site/web-editor.css'));
 const css=tagged('app.css',styles.join('\n'));
 for(const name of ['icon.svg','assets/ember-ridge.webp','assets/void-crossing.webp'])put(name,fs.readFileSync(path.join(dir,name)));
 for(const key of ['split','frost','pulse','flare','shade','flank']){
  const name='assets/take-'+key+'.webp';
  put(name,fs.readFileSync(path.join(dir,name)));
 }
 const licenses=['../LICENSE','../THIRD_PARTY.md',...fs.readdirSync(path.join(dir,'vendor')).filter(n=>/^[\w-]+-LICENSE\.txt$/.test(n)).map(n=>'vendor/'+n)];
 put('LICENSES.txt','AThumbNail '+v+'\nhttps://github.com/Goatamos-oss/AThumbNail/tree/v'+v+'\n\n'+licenses.map(f=>f+'\n'+read(f)).join('\n\n'));
 const download='../downloads/'+info.windows.file+'?v='+info.windows.sha256;
 html=html.replace(/\n{3,}/g,'\n').replace('</head>',`<link rel="stylesheet" href="${css}">\n<script defer src="${app}"></script>\n</head>`)
  .replace('<title>AThumbNail · 视频封面（测试版）</title>','<title>AThumbNail · 网页版</title>')
  .replace(/<span class="localflag">.*?<\/span><button data-action="update".*?<\/button>/,
   `<span class="localflag">网页版</span><a class="web-install" href="${download}" download="${info.windows.file}" title="Windows x64 · 桌面加速与本地工程关联"><i data-icon="download"></i>下载 Windows 版</a>`)
  .replace('正在读取本地素材…','正在加载编辑器…')
  .replaceAll(' file:','');
 if(!html.includes('class="web-install"')||html.includes('reference-previews')||html.includes('src="desktop.js"'))throw Error('Invalid web entry');
 put('index.html',html);
 const assets={...external,...hashes},revision=hash(JSON.stringify(assets));
 const worker=read('../site/editor-worker.js').replace('__ATH_STATIC_ASSETS__',JSON.stringify({assets,revision}));
 new vm.Script(worker,{filename:'editor/worker.js'});put('worker.js',worker);
 write('editor/files.json',JSON.stringify({version:v,files:hashes},null,2)+'\n');
 console.log('Web editor',Object.keys(hashes).length+' files,',Buffer.byteLength(script),'bytes of script,',Object.keys(photos.CoverLocal.photos).length+' on-demand backgrounds');
};
