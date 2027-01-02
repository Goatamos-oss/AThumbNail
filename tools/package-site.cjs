'use strict';
// Assemble the public landing page, web editor, downloads and rendered WebPs.
// Local comparison archives and private source images stay outside the package.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const release=require('./release.cjs');
const repo=path.resolve(__dirname,'..'),dist=path.join(repo,'dist');
const publicDir=path.join(dist,'amosgame','athumbnail');
const read=file=>fs.readFileSync(path.join(repo,file),'utf8');
function out(file,data){
 const dest=path.join(publicDir,file);
 fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data);
}
function writeWebP(file,uri){
 if(!uri?.startsWith('data:image/webp;base64,'))throw Error('Missing image '+file);
 const bytes=Buffer.from(uri.split(',')[1],'base64');
 if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('Wrong image format');
 out(file,bytes);
}
async function renderDemo(){
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1512,height:932}});
  const errors=[];page.on('pageerror',e=>errors.push(e));
  await page.route(/^https?:/,require('./vanilla-cache.cjs').resources);
  await page.goto(pathToFileURL(path.join(repo,'editor','index.html')).href+'#P001');
  await page.locator('#editor-language [data-locale="zh-CN"]').click();
  await page.locator('#steps button').first().waitFor();
  await page.locator('#busy').waitFor({state:'hidden'});
  await require('./website-scenes.cjs')(page,writeWebP,out);
  if(errors.length)throw errors[0];
 }finally{await browser.close()}
}
async function build(){
 const info=release(),{version,windows:{file,bytes,sha256}}=info;
 const window={CoverStudio:{local:{plates:[]}},CoverLocal:{}};
 for(const f of ['references.js','assets/cards.js','assets/studies.js'])vm.runInNewContext(read('editor/'+f),{window});
 const {references,templateGroups}=window.CoverStudio;
 if(references.length!==100||new Set(references.map(t=>t.id)).size!==references.length||templateGroups.length!==5)throw Error('Cannot build incomplete gallery');
 const templates=references.map(({id,creator,title,url,name,reason,en,tools,group,aliases})=>{
  if(!/^[A-Z]{1,2}\d{3}$/.test(id)||!/^https:\/\/www\.youtube\.com\/watch\?v=[a-zA-Z0-9_-]{11}$/.test(url))throw Error('Invalid source record '+id);
  const preview=require('./gallery-preview.cjs')(id);
  if(!preview)writeWebP('gallery/'+id+'.webp',window.CoverLocal.cards[id]);
  return {id,creator,title,url,name,reason,en,tools,preview,aliases,category:templateGroups.indexOf(group)};
 });
 // These are our own v0.6.3 renderer snapshots, not third-party source covers.
 const duels=['F056','SH006','SH030','T016','T005','T028','T031','P001','T034','MP011','DO005','DO017'];
 for(const id of duels){
  const before=fs.readFileSync(path.join(repo,'site','duels',id+'.webp'));
  const current=window.CoverLocal.cards[id]||window.CoverLocal.studies[id];
  if(before.toString('ascii',8,12)!=='WEBP'||!current||before.equals(Buffer.from(current.split(',')[1],'base64')))
   throw Error('Invalid duel comparison '+id);
  out('duels/'+id+'.webp',before);
  if(!window.CoverLocal.cards[id])writeWebP('duels/'+id+'-new.webp',current);
 }
 out('gallery.js','window.athGallery='+JSON.stringify(templates)+';\n');
 for(const f of ['app.js','styles.css','playground.js']){
  const theme=f==='app.js'?'winter.js':f==='styles.css'?'winter.css':'';
  const common=f==='app.js'?read('editor/usage.js')+'\n':'';
  const access=theme?'\n'+read(f==='app.js'?'editor/access.js':'editor/access.css'):'';
  out(f,common+read('site/'+f)+(theme?'\n'+read('site/'+theme):'')+access);
 }
 for(const obsolete of ['art/final-boss.webp','guide/final-boss.png']){
  const old=path.join(publicDir,obsolete);
  if(fs.existsSync(old)&&fs.realpathSync(old)===old)fs.unlinkSync(old);
 }
 for(const file of fs.readdirSync(path.join(repo,'site','art'))){
  if(file==='pixels.svg'||!/^[a-z][a-z0-9-]*\.(svg|webp)$/.test(file))continue;
  out('art/'+file,fs.readFileSync(path.join(repo,'site','art',file)));
 }
 out('art/highlights.json',read('site/art/highlights.json'));
 out('icon.svg',read('editor/icon.svg'));
 for(const item of ['system.css','community/index.html','community/app.js','community/styles.css','community/shelf.js','community/themes.js','community/dashboard.js','community/dashboard.css',
  'fonts/fraunces.woff2','fonts/fraunces.txt','fonts/outfit.woff2','fonts/outfit.txt']){
  out(item,fs.readFileSync(path.join(repo,'site',item)));
 }
 const previews=['snowbound','pulse','stormlight'];
 for(const id of ['solstice','end-flight','ice-rush',...previews]){
  const name=id+'.athumb',data=fs.readFileSync(path.join(repo,'docs','guide',name));
  const doc=JSON.parse(data);
  if(data.length>5242880||doc.format!=='athumbnail'||!doc.project||doc.project.trace?.file)throw Error('Invalid example project '+name);
  out('projects/'+name,data);
 }
 for(const kind of ['model','item','block','text','pose','character']){
  const key='projects/sample-'+kind+'.atw',code=read('site/'+key).trim();
  if(!/^ATW1:\d{1,6}:[a-f0-9]{8}:[A-Za-z0-9_-]+$/.test(code)||code.length>61030)throw Error('Invalid workshop sample '+kind);
  out(key,code+'\n');
 }
 for(const name of ['void-crossing','ember-ridge'])for(const sky of ['overworld','nether','end']){
  const asset='realms/'+name+'-'+sky+'.webp';
  const data=fs.readFileSync(path.join(repo,'site',asset));
  if(data.toString('ascii',8,12)!=='WEBP'||data.length<4000)throw Error('Invalid dimension preview: '+asset);
  out(asset,data);
 }
 for(const name of ['editor.png','guide/scene.png','guide/pose.png','guide/vault.png','guide/crowd.png','guide/mob.png','guide/wardrobe.png','guide/inventory.png','guide/hands.png','guide/headwear.png'])
  out(name,fs.readFileSync(path.join(repo,'docs',name)));
 for(const name of ['aim-compare','end-build','ice-rush',...previews])
  out('guide/'+name+'.png',fs.readFileSync(path.join(repo,'docs/guide',name+'.png')));
 const meta=require('../package.json');
 const revision=meta.debianRevision??(1+(meta.windowsRevision||0));
 if(!Number.isSafeInteger(revision)||revision<1)throw Error('Check Debian package revision');
 const data={...require('./site-releases.cjs')(version),DEBIAN_REVISION:revision,PIXELS:read('site/art/pixels.svg'),VERSION:version,FILE:file,SIZE:(bytes/1048576).toFixed(1),SHA:sha256};
 const html=read('site/index.html').replace(/\{\{(\w+)\}\}/g,(_,s)=>{
  if(!(s in data))throw Error('Missing token '+s);return data[s];
 });
 out('index.html',html);
 require('./web-editor.cjs')(out,info);
 out('release.json',read('dist/release.json'));
 for(const name of [file,file+'.sha256'])out('downloads/'+name,fs.readFileSync(path.join(dist,name)));
 if(process.argv.includes('--reuse-demo')){
  const check={};vm.runInNewContext(fs.readFileSync(path.join(publicDir,'scenes.js'),'utf8'),{window:check});
  for(let mask=0;mask<8;mask++)fs.accessSync(path.join(publicDir,'layers',mask+'.webp'));
  for(const scene of check.athScenes){
   for(const f of [...scene.layers,...scene.actors.flatMap(a=>a.poses.map(v=>v.src)),scene.veil,scene.backlight].filter(Boolean))
    fs.accessSync(path.join(publicDir,f));
  }
 }else await renderDemo();
 console.log('Prepared',publicDir,version,templates.length+' previews',bytes+' bytes');
}
build().catch(e=>{console.error(e.message);process.exitCode=1});
