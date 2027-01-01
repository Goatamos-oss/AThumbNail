'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await open('F001');
 const issues=await p.evaluate(async()=>{
  const W=C.workshop,bad=[],working=[],restricted=[];
  for(const o of C.templateOptions){
   const s=await C.openTemplate(o.id);
   // Reviewed projects now include non-shareable image and model files.
   // Every one must be rejected before a public code is produced.
   if(s.look||C.imageReferences(s).size||s.fx.length>24){
    let denied=false;try{W.create('template',s.name,'',s)}catch{denied=true}
    if(!denied)throw Error('Shared a private asset or oversized recipe in '+o.id);
    restricted.push(o.id);C.releaseDetached(s);continue;
   }
   if(s.actors[0])s.actors[0].player='LOCAL-LOOKUP';
   s.background.view={folder:'LOCAL-PATH'};
   if(s.actors[0])s.actors[0].name='PRIVATE-ACTOR';
   const q=W.publicCopy(s,s.name,'').recipe;
   const clone=W.decode(W.encode(q)),json=JSON.stringify(clone);
   if(clone.data.fx.length!==s.fx.length)throw Error('Missing effect in '+o.id);
   for(const [i,d] of s.labels.entries())if(C.isSetProp(d)){
    for(const key of ['coreTint','coreVines','coreSize','corePhase','corePower','chestKind','lidOpen','boatWood','paddleAngle','paddleSpread']){
     if(d[key]!==clone.data.labels[i][key])throw Error('Missing '+o.id+' '+key);
    }
   }
   if(clone.data.actors.length!==s.actors.length||/PRIVATE-ACTOR|LOCAL-LOOKUP|LOCAL-PATH/.test(json))bad.push(o.id);
   working.push(o.id);C.releaseDetached(s);
  }
  if(working.length!==24||restricted.length!==76||bad.length)throw Error('Recipe mismatch '+working.length+' public / '+restricted.length+' private '+bad);
  for(const d of C.labels.filter(d=>['title','name'].includes(d.type))){
   const q=W.create('text','Example','',C.labelLayer(d.id));
   if(W.decode(W.encode(q)).data.id!==d.id)throw Error('Missing text style '+d.id);
  }
  const issue=(q,i=1)=>{
   const {title,body}=W.share(q);
   return {number:i,user:{type:'User',login:'fixture-'+i},state:'open',title,body,reactions:{'+1':i*3}};
  };
  const scene=C.template('T005');scene.actors[0].x=501;
  const actor=C.template('F001').actors[0];
  const pose=C.capturePose(actor,'Sample');pose.angles.ra[0]=118;
  const entries=[issue(W.create('pose','Pose test','just a test',pose)),issue(W.publicCopy(scene,'Editable duo','checked template').recipe,2),
   issue(W.create('character','Test outfit','',C.captureCharacter(actor,'Test')),3),issue(W.create('text','My type','',C.labelLayer('player',{text:'DAY 42'})),4)];
  const none=x=>{if(W.readIssue(x))throw Error('Unexpected entry')};
  const first=entries[0];
  none({...first,state:'closed'});none({...first,pull_request:{}});none({...first,user:{type:'Bot',login:'fake'}});
  none({...first,body:first.body.replace('ATW1:','ATW1:9999999')});none({...first,body:first.body+first.body});
  none({...first,body:first.body.replace(/(ATW1:\d+:).{8}/,'$100001234')});
  const invalid=fn=>{let fail=false;try{fn()}catch{fail=true}if(!fail)throw Error('Invalid sharing input not rejected')};
  invalid(()=>W.create('template','Bad','',{...scene,background:{kind:'world',file:'file-123'}}));
  const v=structuredClone(scene);v.actors[0].skin='file-me';invalid(()=>W.create('template','Private','',v));
  invalid(()=>W.decode('ATW1:2147483647:11111111:aa'));
  invalid(()=>W.create('pose','Unknown','',{...pose,angles:{...pose.angles,la:[0,900,0]}}));
  if(!W.readIssue({...first,body:first.body.replaceAll('\n','\r\n')}))throw Error('Windows newlines');
  return [...entries,{...first,number:5,body:'Invalid'}, {...first,number:6,title:'other'}];
 });
 const rows=issues.map(i=>({id:i.number,state:'published',title:'Entry '+i.number,kind:['pose','template','character','text','text','model'][i.number-1],
  author:{login:i.user.login},likes:i.reactions['+1'],code:i.body.trim()}));
 const calls=[],reads=[];let offline=false,limited=false;
 const headers={'Access-Control-Allow-Origin':'*'};
 await p.route('https://amosgame.com/athumbnail/api/community/posts/*/image',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'}));
 await p.route('https://amosgame.com/athumbnail/api/community/desktop/read',r=>{
  const {action,id,token}=r.request().postDataJSON();
  if(offline)return r.abort();
  if(token!=='T'.repeat(43))return r.fulfill({headers,status:401});
  if(action==='post'){reads.push(id);return r.fulfill({headers,json:rows[id-1]})}
  return r.fulfill({headers,json:{name:'TestMaker',expires:Math.floor(Date.now()/1000)+3600}});
 });
 await p.route('https://amosgame.com/athumbnail/api/community/feed?**',route=>{
  const r=route.request();calls.push([r.method(),r.url(),r.headers().authorization,r.headers().cookie]);
  if(offline)return route.abort();
  if(limited)return route.fulfill({status:429,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'retry-after','retry-after':'200'}});
  const items=rows.map(({code,...row})=>row.id<=4?{...row,locked:true}:{...row,code});
  return route.fulfill({json:{items,page:1,next:false},headers});
 });
 const online=async()=>{await click('workshop');await p.waitForSelector('[data-entry="post-1"]');await p.waitForSelector('#work-apply:enabled')};
 const choose=async n=>{
  await p.click('[data-entry="post-'+n+'"]');await p.click('#work-apply');
  await p.waitForSelector('#work-save');await p.waitForSelector('#work-apply:enabled');
 };
 const applied=async()=>{await p.locator('#modal').waitFor({state:'hidden'});await p.locator('#busy').waitFor({state:'hidden'})};
 const cancel=async()=>{await p.keyboard.press('Escape');await p.locator('#modal').waitFor({state:'hidden'})};
 const privacy=async()=>{
  await p.evaluate(()=>A.openAppearance({privacy:true}));
  await p.waitForSelector('#usage-saver');
 };
 await privacy();await p.check('#usage-saver');await cancel();
 assert.equal(await p.evaluate(()=>window.athUsage.saver()),false);
 await privacy();await p.check('#usage-saver');await p.click('#skin-apply');await applied();
 await click('workshop');await p.waitForFunction(()=>document.querySelector('#work-status')?.textContent.includes('节省流量'));
 assert.equal(calls.length,0);
 await p.click('#work-refresh');await p.waitForSelector('[data-entry="post-1"]');
 assert.equal(calls.length,1);
 await p.click('[data-entry="post-1"]');await p.click('#work-apply');
 await p.waitForSelector('#work-save');
 assert.deepEqual(reads,[1]);assert.ok(await p.evaluate(()=>athAccess.allowed));
 await cancel();
 await privacy();assert.ok(await p.isChecked('#usage-saver'));await p.uncheck('#usage-saver');await p.click('#skin-apply');await applied();
 await online();assert.equal(await p.locator('#work-cards [data-entry^=post-]').count(),4);
 await p.selectOption('#work-sort','likes');assert.equal(await p.locator('#work-cards button').first().getAttribute('data-entry'),'post-4');
 await p.fill('#work-query','fixture-1');assert.equal(await p.locator('#work-cards [data-entry]').count(),1);
 await p.fill('#work-query','');await choose(1);
 assert.equal(await p.locator('#work-like').getAttribute('href'),'https://amosgame.com/athumbnail/community/#post/1');
 await p.click('#work-save');await p.waitForSelector('#work-save[aria-pressed=true]');
 await p.click('#work-keep');await p.waitForFunction(async()=>(await C.personalPoses()).length===1);
 await shot(p,'work-qa-only');
 await p.click('#work-apply');await applied();assert.equal(await p.evaluate(()=>A.actor().angles.ra[0]),118);
 await online();await choose(3);await p.click('#work-keep');await p.waitForFunction(async()=>(await C.myCharacters.list()).length===1);
 await p.click('#work-report');await p.waitForSelector('#work-flag');
 const flag=new URL(await p.locator('#work-flag').getAttribute('href'));
 assert.equal(flag.hash,'#report/3');assert.equal(flag.host,'amosgame.com');
 await p.click('#work-hide');await p.waitForSelector('[data-entry="post-1"]');assert.equal(await p.locator('[data-entry="post-3"]').count(),0);
 await p.selectOption('#work-source','muted');await p.click('#work-unhide');await p.selectOption('#work-source','online');
 await choose(3);await choose(2);await p.click('#work-apply');await applied();
 assert.equal(await p.evaluate(()=>A.s.ref),'T005');assert.equal(await p.evaluate(()=>A.s.actors[0].x),501);
 await click('undo');await p.waitForFunction(()=>A.s.ref==='F001');assert.equal(await p.evaluate(()=>A.actor().angles.ra[0]),118);
 await online();await p.click('#work-publish');await p.click('#art-resource');
 await p.waitForSelector('#publish-check:enabled');assert.equal(await p.locator('#publish-community').count(),0);
 await p.check('#publish-check');assert.equal((new URL(await p.locator('#publish-community').getAttribute('href'))).searchParams.get('body'),null);
 assert.ok((await p.locator('#publish-body').inputValue()).includes('ATW1:'));
 await shot(p,'work-reviewed');
 await p.fill('#publish-name','Edited title');assert.equal(await p.locator('#publish-community').count(),0);
 await p.selectOption('#publish-type','pose');await p.waitForSelector('#publish-check:enabled');await p.check('#publish-check');
 const link=new URL(await p.locator('#publish-community').getAttribute('href'));
 assert.equal(link.pathname,'/athumbnail/community/');assert.equal(link.hash,'#submit');assert.equal(link.search,'');
 const file=p.waitForEvent('download');await p.click('#publish-file');const packageFile=await file;
 assert.ok(packageFile.suggestedFilename().endsWith('.atwork.json'));
 const submission=JSON.parse(await require('node:fs/promises').readFile(await packageFile.path(),'utf8'));
 assert.match(submission.image,/^data:image\/png;base64,/);assert.equal(submission.kind,'pose');assert.equal(submission.format,'athumbnail-submission');
 assert.equal(await p.evaluate(c=>C.workshop.decode(c).type,submission.code),'pose');
 await cancel();
 await online();await choose(4);await p.click('#work-apply');await applied();
 assert.equal(await p.evaluate(()=>A.s.labels.at(-1).text),'DAY 42');
 await open('F001');offline=true;await online();await p.click('#work-refresh');await p.waitForSelector('#work-status.error');await p.selectOption('#work-source','saved');
 assert.equal(await p.locator('#work-cards [data-entry]').count(),1);
 assert.equal(await p.evaluate(async()=>JSON.stringify([await C.workshopFeed(),await C.personalCatalog('workshop').list()]).includes('ATW1:')),false);
 assert.equal(await p.locator('#work-save').count(),0);offline=false;
 await p.click('#work-paste-open');await p.fill('#work-raw',issues[3].body);await p.click('#work-read');await p.waitForSelector('#paste-use:enabled');
 await p.click('#paste-use');await applied();assert.equal(await p.evaluate(()=>A.s.labels.at(-1).text),'DAY 42');
 offline=false;limited=true;await online();await p.click('#work-refresh');await p.waitForSelector('#work-status.error');
 assert.ok(await p.evaluate(()=>C.workshop.cooldown>Date.now()));const count=calls.length;await p.click('#work-refresh');assert.equal(calls.length,count);
 assert.equal(calls.length,3);
 for(const [method,url,auth,cookie] of calls){assert.equal(method,'GET');assert.equal(url,'https://amosgame.com/athumbnail/api/community/feed?page=1');assert.equal(auth,undefined);assert.equal(cookie,undefined)}
 console.log('PASS Workshop 100 template privacy checks, text styles, privacy, preview + undo, community links, portable submission, cache, report, paste and throttling. No writes.');
});
