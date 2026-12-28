'use strict';
const {createMaps}=require('../mac/online-maps.cjs');
const path=require('node:path');
const direct={id:22,gameId:432,classId:17,name:'Open Castle',links:{websiteUrl:'https://www.curseforge.com/minecraft/worlds/fixture'},allowModDistribution:true};
const mapFile={id:111,modId:22,fileName:'castle.zip',fileLength:4,downloadUrl:'https://edge.forgecdn.net/files/1/1/castle.zip'};
const token='offline-fixture';
function answer(url,opts){
 if(url.startsWith('https://edge.forgecdn.net/')){
  if(opts.headers?.['x-api-key'])throw Error('key shared with CDN');
  return new Response(Uint8Array.from([80,75,3,4]));
 }
 if(!url.startsWith('https://api.curseforge.com/v1/')||opts.headers['x-api-key']!==token)throw Error('invalid route');
 return Response.json({data:url.includes('/search?')?[direct,{...direct,id:23,name:'Restricted',allowModDistribution:false}]:
  url.includes('files/111')?mapFile:[mapFile]});
}
require('./editor-page.cjs')(async({p,open,assert,origin})=>{
 await p.addInitScript(()=>{Element.prototype.requestPointerLock=()=>Promise.reject(Error('not needed'))});
 delete process.env.CURSEFORGE_API_KEY;
 for(const mac of [false,true]){
  let key='',count=0;
  if(mac){
   await p.addInitScript(()=>{window.aThumbDesktop={platform:'macOS',postMessage(){},addEventListener(){},removeEventListener(){}}});
   await p.route(origin+'/editor/desktop.js',r=>r.fulfill({path:path.resolve(__dirname,'../mac/desktop.js')}));
  }
  const handle=createMaps(answer,(body,status,type)=>new Response(body,{status,headers:{'Content-Type':type}}),{load:async()=>'',save:async value=>{key=value;return true}});
  const pattern=origin+(mac?'/local/maps/*':'/local/maps');
  await p.route(pattern,async r=>{
   const req=r.request(),body=req.postData()||'';let result;count++;
   assert.equal(req.headers()['x-athumbnail-local'],'maps');
   if(mac)result=await handle(new Request(req.url(),{method:'POST',body}),req.url().split('/').pop());
   else if(body==='status')result=Response.json(!!key);
   else if(body.startsWith('key:')){key=body.slice(4);result=Response.json(!!key)}
   else result=answer(body.slice(body.indexOf(':')+1),{headers:body.startsWith('0:')?{'x-api-key':key}:{}});
   await r.fulfill({status:result.status,contentType:result.headers.get('content-type')||'application/zip',body:Buffer.from(await result.arrayBuffer())});
  });
  await open('F031');
  if(!mac)await p.evaluate(()=>{window.chrome??={};window.chrome.webview={}});
  await p.evaluate(()=>{A.readWorld=async files=>{window.sample=files[0].name+' '+files[0].size};
   A.worldIntro();document.querySelector('[data-map-enable]').click()});
  await p.waitForFunction(()=>document.querySelector('[data-map-settings]')?.open,null,{timeout:4000}).catch(async e=>{console.log('failed settings',mac,count,await p.evaluate(()=>document.querySelector('[data-map-status]')?.innerText));throw e});
  await p.evaluate(token=>{
    document.querySelector('[data-map-key]').value=token;document.querySelector('[data-map-key-apply]').click()
  },token);
  await p.waitForFunction(()=>!document.querySelector('[data-map-settings]').open);
  assert.equal(key,token);
  await p.evaluate(()=>{document.querySelector('[data-map-query]').value='castle';document.querySelector('[data-map-search]').click()});
  await p.waitForFunction(()=>document.querySelectorAll('[data-map-results] button').length===2);
  assert.equal(await p.evaluate(()=>{
   const get=x=>document.querySelector(x);
   document.querySelectorAll('[data-map-results] button')[1].click();
   return !!get('[data-map-preview] a')&&!get('[data-map-preview] button')
  }),true);
  await p.evaluate(()=>document.querySelector('[data-map-results] button').click());
  await p.waitForFunction(()=>document.querySelector('.map-version-list button'));
  await p.evaluate(()=>document.querySelector('.map-version-list button').click());
  await p.waitForFunction(()=>window.sample);
  assert.equal(await p.evaluate(()=>window.sample),'castle.zip 4');
  await p.unroute(pattern);
  console.log('PASS',mac?'Mac':'Windows','map dialog, mock key, search, website fallback and ZIP handoff',count);
 }
});