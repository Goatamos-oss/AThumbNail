'use strict';
const {version,windowsRevision}=require('../package.json');
// Exercise native grants through the Windows bridge contract. The host's
// actual filesystem writes and conflict checks live in WindowsChecks.cs.
require('./editor-page.cjs')(async({p,open,origin,assert})=>{
 const files=new Map(),paths=[],mirrors=[];
 let next=0,abort=false,selected;
 await p.addInitScript(build=>{
  if(location.origin!=='https://editor.athumbnail.invalid')return;
  localStorage.setItem('athumbnail.seenRelease.v1',JSON.stringify([build]));
  window.athProjectLibrary=window.athDocuments=1;
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener(){},postMessage(){}}});
 },version+'.'+windowsRevision);
 const token=f=>[f.id,f.version+'-'+Buffer.byteLength(f.body),encodeURIComponent(f.name)].join(':');
 const sendFile=(route,f)=>route.fulfill({body:f.body,headers:{'X-Project-File':token(f),'Content-Type':'application/json'}});
 await p.route(origin+'/local/library/**',async route=>{
  const req=route.request(),key=req.url().split('/local/library/')[1],headers=req.headers();
  assert.equal(headers['x-athumbnail-local'],'library');
  const send=(body='',status=200)=>route.fulfill({status,body,contentType:'text/plain;charset=utf-8'});
  if(key==='status')return send('D:\\作品\\AThumbNail Projects');
  if(key==='list')return send();
  if(key.startsWith('item/')){mirrors.push(key);return send()}
  paths.push(key);
  if(key==='document/open')return sendFile(route,selected);
  const [,action,id]=key.split('/');
  let f=files.get(id);
  if(action==='read')return f?sendFile(route,f):send('',404);
  assert.equal(req.method(),'POST');
  if(action==='save-as'){
   if(abort)return send('',204);
   assert.match(decodeURIComponent(headers['x-project-name']),/\.athumb$/);
   f={id:String(++next).padStart(32,'0'),name:'测试 #'+next+'.athumb',version:0};
  }else{
   assert.equal(action,'save');
   if(headers['x-project-revision']!==token(f).split(':')[1])return send('',409);
  }
  f.body=req.postData();f.version++;
  assert.equal(f.body.includes(f.id),false);
  assert(!JSON.parse(f.body).athumbnailLibrary);
  files.set(f.id,f);return send(token(f));
 });
 await open('F056');
 const press=async(as=false)=>{
  await p.keyboard.press(as?'Control+Shift+s':'Control+s');
  await p.waitForFunction(()=>!A.projects.session.filePending&&document.getElementById('busy').hidden);
 };
 const rename=title=>p.evaluate(title=>A.change(()=>A.s.name=title),title);
 const fileName=f=>JSON.parse(f.body).project.name;
 await rename('第一稿');await press();
 assert.equal(files.size,1);
 const first=[...files.values()][0],initial=mirrors.length;
 await rename('第二稿');await p.evaluate(()=>A.flushDraft());
 assert.equal(fileName(first),'第一稿');
 await press();assert.equal(fileName(first),'第二稿');
 abort=true;await rename('第三稿');await press(true);abort=false;
 assert.equal(fileName(first),'第二稿');
 await press();assert.equal(fileName(first),'第三稿');
 await rename('副本');await press(true);
 const copy=[...files.values()][1];
 await rename('只改副本');await press();
 assert.equal(fileName(first),'第三稿');assert.equal(fileName(copy),'只改副本');
 selected=first;await p.evaluate(()=>A.projectFiles.open());
 await rename('重开原稿');await press();assert.equal(fileName(first),'重开原稿');
 assert.equal(mirrors.length,initial);
 const ticket='a'.repeat(32);
 await p.route(origin+'/local/project/'+ticket,route=>sendFile(route,copy));
 await open('open-'+ticket);
 assert.equal(await p.evaluate(()=>A.s.name),'只改副本');
 await rename('从资源管理器打开');await press();assert.equal(fileName(copy),'从资源管理器打开');
 assert.equal(mirrors.length,initial);
 await p.evaluate(()=>A.viewActions['scene-view']('orchard',null,{pane:'stage',fresh:true,seed:true,platformRatio:'16:9'}));
 await p.waitForFunction(()=>!!A.space?.frame?.pic&&!A.space.loading&&!A.space.staging.busy()&&!A.projectHome.visible);
 await require('./workspace-controls.cjs').choose(p,'#world-output','1280');
 const stage=async (title,key='Control+s')=>{
  const count=paths.length;
  await p.evaluate(title=>{A.space.draft.name=title;document.activeElement.blur()},title);
  await p.keyboard.press(key);
  await p.waitForFunction(()=>!A.space?.loading&&!document.querySelector('.space-render[open]')&&!A.space?.choosingFile,null,{timeout:75000});
  assert.equal(paths.length,count+1,'one file request per 3D save');
 };
 await stage('三维草稿');
 const scene=[...files.values()][2];assert.equal(fileName(scene),'三维草稿');
 assert.equal(JSON.parse(scene.body).project.background.view.workspace,'3d');
 assert.equal(fileName(copy),'从资源管理器打开');
 await stage('布景定稿');assert.equal(fileName(scene),'布景定稿');
 await stage('镜头二','Control+Shift+s');
 const second=[...files.values()][3];assert.equal(fileName(second),'镜头二');
 await stage('镜头二修改');assert.equal(fileName(second),'镜头二修改');
 assert.equal(fileName(scene),'布景定稿');
 assert.equal(mirrors.length,initial);
 assert.equal(paths.filter(k=>k==='document/save-as').length,5);
 console.log('PASS desktop 2D, 3D, Ctrl+S, Save As, cancel, Explorer, original vs folder mirror');
});
