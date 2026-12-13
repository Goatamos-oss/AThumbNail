'use strict';
// Browser integration tests. All remote requests have controlled fixtures.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),pkg=require('../package.json');
const digest=data=>createHash('sha256').update(data).digest('hex');
const html=path.join(root,'editor/index.html');
const ids=require('node:fs').readFileSync(path.join(root,'docs/REFERENCES.md'),'utf8').match(/(?<=\*\*)[A-Z]{1,3}\d{3}(?= ·)/g);
async function main(){
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const page=await b.newPage({viewport:{width:1318,height:810}}),problems=[],requests=[];
  const get=fn=>page.evaluate(fn);
  page.on('pageerror',e=>problems.push(e.message));
  page.setDefaultTimeout(13000);
  let handle=async r=>r.abort();
  await page.route(/^https?:/,async r=>{requests.push(r.request().url());return handle(r)});
  const action=(a,v='')=>page.locator('[data-action="'+a+'"]'+(v?'[data-val="'+v+'"]':'')+':visible').first();
  const idle=async()=>{
   await page.locator('#steps button').first().waitFor();await page.locator('#busy').waitFor({state:'hidden'});
   await get(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
  };
  const click=async(a,v)=>{await action(a,v).click();await idle()};
  const open=async id=>{await page.goto(pathToFileURL(html).href+'#'+id);await idle();await get(()=>{window.C=window.CoverStudio;window.A=C.app})};
  await open('F056');
  assert.deepEqual(requests,[],'Opening the editor must work offline');
  assert.equal(await get(()=>C.version),pkg.version);
  const host=fs.readFileSync(path.join(root,'windows/AThumbNail.cs'),'utf8');
  assert.ok(host.includes('AssemblyFileVersion("'+pkg.version+'.0")'));
  assert.equal(await get(()=>C.references.length),50);
  assert.equal(await get(()=>new Set(C.references.map(r=>r.videoId)).size),50);
  assert.deepEqual(await get(()=>C.templateOptions.map(d=>d.id)),ids);
  assert.equal(await get(()=>Object.keys(C.local.cards).length),50);
  assert.equal(await get(()=>C.local.plates.length),69);
  assert.equal(await get(()=>C.buildings.length),16);
  assert.ok((await get(()=>C.fx.length))>80);
  assert.ok((await get(()=>C.labels.length))>125);
  assert.equal((await get(()=>C.labels.some(v=>C.fxById[v.id]))),false);
  for(const group of await get(()=>C.templateGroups)){
   await click('template-group',group);assert.equal(await page.locator('.template-card').count(),10);
  }
  await page.locator('.template-filter button').first().click();
  await page.locator('#query').fill('Jaden-MAN');
  assert.equal(await page.locator('.template-card').count(),6);
  await page.locator('#query').fill('F056');
  assert.equal(await page.locator('.template-card').count(),1);
  await page.locator('#query').fill('');
  assert.equal(await page.locator('.template-card').count(),50);
  const valid=await get(async()=>{
   const bad=[];
   for(const meta of C.templateOptions){
    const ref=meta.id;
    try{
     const s=C.template(ref);
     if(s.ref!==ref||C.referenceFor(s).videoId!==meta.videoId||!C.local.photos[s.background.ref])throw Error('source');
     const [restored,img]=await Promise.all([C.restore(JSON.parse(JSON.stringify(C.serialise(s,true)))),C.loadImage(C.local.cards[ref])]);
     if(restored.ref!==ref||img.width!==640||img.height!==360)throw Error('reload or preview');
     if(!s.actors.length&&!s.labels.length)throw Error('flat project');
     for(const d of s.labels)if(!C.labelImage(d,180))throw Error('missing '+d.id);
     for(const a of s.actors){
      if(!C.presetSkin(a.skin,a.slim))throw Error('missing actor '+a.skin);
      for(const key of [a.left,a.right])if(key!=='none'&&key!=='item/shield'&&!C.tex(key)&&!C.handBlock(key))throw Error('missing item '+key);
     }
     if(s.army.show)for(const key of s.army.skins)if(!C.skinInfo(key))throw Error('missing army skin '+key);
    }catch(error){bad.push([ref,error.message])}
   }
   return bad;
  });
  assert.deepEqual(valid,[]);
  console.log('50 references, previews, presets and project round trips passed');
  const refs=await get(()=>C.references);
  const hashes=await get(()=>C.originalHashes);
  const docs=fs.readFileSync(path.join(root,'docs/REFERENCES.md'),'utf8');
  for(const t of refs){assert.ok(docs.includes(t.url)&&docs.includes(hashes[t.id]));assert.match(t.videoId,/^[a-zA-Z0-9_-]{11}$/)}
  const sources=require('../editor/buildings/sources.json');
  for(const m of sources){
   const raw=fs.readFileSync(path.join(root,'editor/buildings/'+m.id+'.'+m.format));
   assert.equal(digest(raw),m.sha256.toLowerCase());assert.equal(m.license,'CC0-1.0');
  }
  assert.equal(await get(()=>C.buildings.filter(d=>C.sceneBuilder(d.id).world.ids).length),16);
  const failed=await get(()=>{
   const errors=[];
   for(const angle of [0,47,130,-169])for(const tilt of [9,21,64,-15])for(const flip of [true,false]){
    const d=C.labelLayer('platform',{x:375,y:456,width:616,standU:.217,standV:.714,span:7,depth:4,tilt,angle,flip,convergence:67,azimuth:50});
    const box=C.platformLayout(d,[0,0]);
    const [u,v]=C.platformStandAt(d,box,...box.stand);
    if(Math.abs(u-.217)+Math.abs(v-.714)>.00001)errors.push({angle,tilt,u,v});
    const snapped=C.platformStandAt(d,box,...box.stand,true);
    if(Math.abs(snapped[0]-1.5/7)>1e-5||Math.abs(snapped[1]-2.5/4)>1e-5)errors.push(snapped);
    const s={actors:[C.blankActor()],labels:[d],background:{}};
    C.linkPlatform(d,s,'hero');
    const before=C.platformInScene(d,s).middle;
    C.movePlatformStand(d,s,.8,.4);
    const moved=C.platformInScene(d,s);
    if(Math.hypot(before[0]-moved.middle[0],before[1]-moved.middle[1])>1e-4)errors.push('platform moved');
    const [hero]=s.actors;
    if(Math.hypot(hero.x-moved.stand[0],hero.y-moved.stand[1])>1e-4)errors.push('feet');
    C.resizePlatform(d,64,64);C.resizePlatform(d,7,4);
    if(d.width!==616)errors.push('rescale');
    C.freePlatform(d,s);
    if(d.bind||Math.hypot(d.x-before[0],d.y-before[1])>1e-4)errors.push('unlink');
   }
   return errors;
  });
  assert.deepEqual(failed,[]);
  await click('apply-template','P006');
  const before=await get(()=>A.actor().yaw);await click('step','actors');await click('actor-tab','pose');
  await click('mirror');assert.equal(await get(()=>A.actor().mirror),true);
  assert.equal(await get(()=>A.actor().yaw),360-before);
  await click('undo');assert.equal(await get(()=>A.actor().mirror),false);
  await click('step','elements');await click('label','platform');
  await click('platform-size','5x3');
  await click('platform-size','swap');
  assert.deepEqual(await get(()=>[A.selected().obj.span,A.selected().obj.depth]),[3,5]);
  await page.locator('#platform-span').fill('8');await page.locator('#platform-span').press('Tab');await idle();
  assert.deepEqual(await get(()=>[A.selected().obj.span,A.selected().obj.depth]),[8,5]);
  assert.equal(await page.locator('#platform-area').innerText(),'共 40 格');
  assert.ok(await page.locator('[data-drag="stand"]').count());
  const snapshot=await get(()=>JSON.stringify([A.s.actors,A.s.labels]));
  await click('step','backgrounds');await click('backdrop','W034');
  assert.equal(await get(()=>JSON.stringify([A.s.actors,A.s.labels])),snapshot);
  await click('templates');await click('apply-template','SH030');
  const colors=await get(()=>[A.s.duel.left,A.s.duel.right]);
  await click('swap-colors');assert.deepEqual(await get(()=>[A.s.duel.left,A.s.duel.right]),colors.reverse());
  await click('swap-players');assert.equal(await get(()=>A.s.actors[0].lane),'right');
  await click('undo');assert.equal(await get(()=>A.s.actors[0].lane),'left');
  assert.equal(await get(()=>A.s.labels.filter(l=>l.bind&&l.playerName).length),2);
  assert.ok(await get(()=>A.frame.boxes.filter(v=>v.kind==='label').every(q=>q.y>15&&q.y<680)));
  await click('templates');await click('apply-template','J028');
  assert.equal(await get(()=>A.s.actors.length),0);await click('add-actor');
  assert.equal(await get(()=>A.s.actors.length),1);
  await click('templates');await click('apply-template','F001');
  assert.ok(await get(()=>C.formation(A.s.army).length>1000));
  const mix=await get(()=>{
   const army=C.newCrowd();Object.assign(army,{facing:'point',targetX:640,targetY:720});
   const row=C.formation(army,C.targetFor(army)).filter(m=>m.row===0);return new Set(row.map(m=>m.direction)).size;
  });
  assert.ok(mix>2);
  assert.deepEqual(problems,[]);
  console.log('Platform transforms, crowd targeting, selection, mirror, undo, duel and background swap passed');
  // Synthetic, locally generated texture plus hash. No Mojang account required.
  const png=Buffer.from((await get(()=>C.texSrc('player/steve'))).split(',')[1],'base64');
  const hash=digest(png);
  const headers={'Access-Control-Allow-Origin':'*'};
  handle=r=>{
   const url=r.request().url();
   if(url.includes('playerdb.co/'))return r.fulfill({headers,json:{data:{player:{username:'Test_Player',skin_texture:'https://textures.minecraft.net/texture/'+hash}}}});
   if(url.endsWith('/'+hash))return r.fulfill({headers,contentType:'image/png',body:png});
   return r.abort();
  };
  const skin=await get(()=>C.lookupPlayerSkin('Test_Player'));
  assert.equal(skin.source,'Minecraft');assert.ok(skin.uri.startsWith('data:image/png;'));
  await page.context().setOffline(true);
  assert.equal(await get(async()=>(await C.lookupPlayerSkin('JADEN_MAN')).source),'本机预设');
  assert.equal(await get(async()=>(await C.lookupPlayerSkin('Steve')).source),'本机预设');
  await page.context().setOffline(false);
  await page.evaluate(()=>A.replace(C.template('F056')));
  await idle();
  const bytes=Buffer.from('AThumbNail test fixture. This is text.');
  const newer='0.99.1',file=v=>'AThumbNail-'+v+'-win-x64.exe';
  const release=(v,sha=digest(bytes))=>({version:v,project:'AThumbNail',notes:'<b>update</b>',windows:{bytes:bytes.length,file:file(v),sha256:sha}});
  assert.ok(await get(()=>C.updates.compare('0.10.0','0.9.15')>0));
  assert.ok(await get(()=>C.updates.compare('10.0.0','2.0.1')>0));
  for(const v of ['1','0.1','v0.1.0','0.1.1/path','0.5.0-rc','0.02.4']){
   await assert.rejects(page.evaluate(v=>C.updates.compare(v,'0.0.0'),v));
  }
  handle=r=>r.fulfill({headers,json:release(pkg.version)});
  await click('update');await page.getByText('已是最新版本',{exact:true}).waitFor();await click('close');
  let version=release(newer,'0'.repeat(64));
  const paths=[];
  handle=r=>{
   paths.push(r.request().url());
   if(r.request().url().endsWith('.exe'))return r.fulfill({headers,body:bytes});
   return r.fulfill({headers,json:version});
  };
  let downloads=0;page.on('download',()=>downloads++);
  await click('update');await click('download-update');
  await page.getByText('未能下载更新',{exact:true}).waitFor();assert.ok((await page.locator('#modal-body').textContent()).includes('校验失败'));
  assert.equal(downloads,0);await click('close');
  version=release(newer);
  await click('update');await action('download-update').waitFor();
  assert.equal(await page.locator('.release-notes').innerText(),'<b>update</b>');
  const [download]=await Promise.all([page.waitForEvent('download'),click('download-update')]);
  assert.equal(download.suggestedFilename(),file(newer));
  assert.deepEqual(fs.readFileSync(await download.path()),bytes);
  assert.ok(paths.includes('https://amosgame.com/athumbnail/downloads/'+file(newer)));
  await click('close');
  handle=r=>r.request().url().includes('api.github.com/')?
   r.fulfill({headers,json:{tag_name:'v'+newer,body:'fallback',assets:[{name:file(newer),size:bytes.length,digest:'sha256:'+digest(bytes)}]}}):
   r.fulfill({headers,status:503,body:''});
  await click('update');await action('download-update').waitFor();
  assert.equal(await page.locator('.release-notes').innerText(),'fallback');await click('close');
  handle=r=>r.fulfill({headers,status:503,body:''});
  await click('update');await page.getByText('未能检查更新',{exact:true}).waitFor();await click('close');
  assert.deepEqual(problems,[]);
  console.log('Profile API and local fallback, version parsing, hash rejection, verified download, GitHub fallback and offline errors passed');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
