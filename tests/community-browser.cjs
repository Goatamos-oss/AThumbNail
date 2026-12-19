'use strict';
// End-to-end with real SQLite, browser cookies and review routes. Intercept ALL
// requests before navigation. Neither production nor a provider receives QA data.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{spawn}=require('node:child_process');
const {createInterface}=require('node:readline'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),pack=process.env.ATH_COMMUNITY_DIST?path.join(root,'dist/amosgame/athumbnail'):null;
const cache=require('../tools/vanilla-cache.cjs'),qa=process.env.ATH_QA_DIR;
const origin='https://amosgame.com',home=origin+'/athumbnail/',app=home+'community/';
const mime={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; form-action 'self' https://github.com; base-uri 'none'; frame-ancestors 'none'";
const missing=[],errors=[],writes=[];
function proxy(port,requests,r){
 const req=r.request(),url=new URL(req.url());
 if(!url.href.startsWith(home)){
  if(cache.files.has(url.href))return cache.resources(r);
  missing.push(req.method()+' '+url.href.slice(0,145));return r.abort();
 }
 const name=url.pathname.slice('/athumbnail/'.length);
 if(name.startsWith('api/community/')){
  return new Promise(async(resolve,reject)=>{
   try{
    const headers=await req.allHeaders(),op='/'+name.slice('api/community/'.length)+url.search;
    if(req.method()==='POST')writes.push(op);
    requests.push(op);
    const h={};for(const k of ['cookie','origin','content-type','x-ath-csrf','content-length'])if(headers[k])h[k]=headers[k];
    const stream=http.request({hostname:'127.0.0.1',port,path:op,method:req.method(),headers:h},response=>{
     const parts=[];response.on('data',a=>parts.push(a));
     response.on('end',()=>{
      const opts={status:response.statusCode,headers:{'content-type':response.headers['content-type']||'application/json'},body:Buffer.concat(parts)};
      if(response.headers['content-disposition'])opts.headers['content-disposition']=response.headers['content-disposition'];
      r.fulfill(opts).then(resolve,reject);
     });
    });
    stream.on('error',reject);stream.end(req.postDataBuffer()||undefined);
   }catch(e){reject(e)}
  });
 }
 const key=name.endsWith('/')?name+'index.html':name;
 if(!/^[A-Za-z0-9._/-]+$/.test(key)||key.includes('..'))return r.abort();
 const local=pack?path.join(pack,key):key==='icon.svg'?path.join(root,'editor/icon.svg'):key.startsWith('editor/')?path.join(root,key):
  key.endsWith('.athumb')?path.join(root,'docs/guide',path.basename(key)):path.join(root,'site',key);
 if(!fs.existsSync(local)){missing.push(key);return r.abort()}
 const headers={'content-type':mime[path.extname(key)]||'application/octet-stream'};
 if(key==='community/index.html')headers['content-security-policy']=csp;
 return r.fulfill({path:local,headers});
}
async function run(){
 const server=spawn(process.env.ATH_PYTHON||'python',['-B','tests/community_fixture.py'],{cwd:root,stdio:['pipe','pipe','inherit'],windowsHide:true});
 let browser,last;
 try{
  const {port,cookies}=await new Promise((resolve,reject)=>{
   server.on('error',reject);server.on('exit',c=>reject(Error('fixture exited '+c)));
   createInterface({input:server.stdout}).once('line',s=>resolve(JSON.parse(s)));
  });
  browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  async function visit(index,hash){
   const context=await browser.newContext({viewport:{width:1440,height:920},locale:'zh-CN',reducedMotion:'reduce',serviceWorkers:'block'});
   if(index>=0)await context.addCookies([{...cookies[index],domain:'amosgame.com',secure:true,sameSite:'Lax',httpOnly:true,path:'/athumbnail/api/community/'}]);
   const requests=[];
   await context.route(/^https?:/,r=>proxy(port,requests,r));
   await context.addInitScript(()=>{
    if(location.origin!=='https://amosgame.com')return;
    localStorage.setItem('athumbnail.site.language','zh-CN');
    localStorage.setItem('athumbnail.editor.language','zh-CN');
   });
   context.on('page',tab=>{tab.on('pageerror',e=>errors.push(e.message));tab.setDefaultTimeout(25000)});
   const page=last=await context.newPage();
   await page.goto(app+'#'+hash);
   await page.waitForFunction(()=>!!document.querySelector('#screen h1'));
   return page;
  }
  async function shot(p,name){
   last=p;
   await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,img=>{img.loading='eager';return img.decode()}))});
   assert.equal(await p.evaluate(()=>Math.max(0,document.body.scrollWidth-innerWidth)),0,name+' viewport');
   if(qa)await p.screenshot({path:path.join(qa,name+'.jpg'),quality:91,fullPage:true});
  }
  const route=async(p,key,selector)=>{
   last=p;
   await p.evaluate(key=>{location.hash=key},key);
   await p.waitForURL(app+'#'+key);if(selector)await p.locator(selector).first().waitFor();
  };
  const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click();
  // Inspect the actual encoded form without sending QA traffic to GitHub.
  // The web client must work with the first API as well as the fixed API.
  const setup=await visit(-1,'featured'),api=home+'api/community/';
  for(const legacy of [true,false]){
   const hook={active:false,url:api+'webhook'};
   const endpoint='https://github.com/settings/apps/new?state=qa';
   await setup.route(api+'session',r=>r.fulfill({json:{configured:false,user:null}}));
   await setup.route(api+'setup',r=>r.fulfill({json:{url:endpoint,manifest:{
    name:'AThumbNail Creators',url:app,public:true,default_permissions:{},default_events:[],
    redirect_url:api+'registered',callback_urls:[api+'callback'],hook_attributes:legacy?{active:false}:hook
   }}}));
   await setup.route('https://github.com/**',r=>r.fulfill({status:204}));
   await setup.goto(app+'?qa='+(legacy?1:2)+'#setup');
   const [post]=await Promise.all([setup.waitForRequest(endpoint),click(setup,'在 GitHub 上确认')]);
   assert.equal(post.method(),'POST');
   assert.match(post.headers()['content-type'],/^application\/x-www-form-urlencoded/);
   const m=JSON.parse(new URLSearchParams(post.postData()).get('manifest'));
   assert.equal(m.url,app);assert.deepEqual(m.hook_attributes,hook);
   assert.equal(m.redirect_url,api+'registered');assert.deepEqual(m.callback_urls,[api+'callback']);
   assert.deepEqual(m.default_permissions,{});assert.deepEqual(m.default_events,[]);
  }
  await setup.context().close();
  const anonymous=await visit(-1,'featured');
  await anonymous.locator('.samples').waitFor();
  assert.equal(await anonymous.locator('article').count(),3);await shot(anonymous,'club-featured');
  await route(anonymous,'workshop','.samples');
  assert.equal(await anonymous.locator('article').count(),6);await shot(anonymous,'club-workshop');
  await click(anonymous,'模型');await anonymous.waitForFunction(()=>document.querySelectorAll('article').length===1);
  await anonymous.click('a[href="#post/sample-model"]');
  await anonymous.locator('.viewer img').waitFor();await shot(anonymous,'club-lantern');
  const openAttachment=async page=>{
   const wait=page.context().waitForEvent('page');
   await page.click('.attachments a[target=_blank]');const editor=last=await wait;
   await editor.locator('#steps button').first().waitFor({timeout:65000});
   await editor.locator('#busy').waitFor({state:'hidden',timeout:65000});
   return editor;
  };
  const sample=await openAttachment(anonymous);
  await sample.locator('#paste-use:enabled').waitFor();
  assert.equal(await sample.locator('#work-raw').inputValue(),fs.readFileSync(path.join(root,'site/projects/sample-model.atw'),'utf8').trim());
  const packData=await sample.evaluate(()=>{
   const C=CoverStudio,W=C.workshop;
   const data=W.create('template','冬天的场景','可编辑的模板',C.template('F001'));
   const v=C.canvas(400,225),g=v.getContext('2d');g.fillStyle='#194055';g.fillRect(0,0,400,225);
   return W.transfer(data,v);
  });
  await sample.close();
  await route(anonymous,'post/solstice','.attachments [download$=".athumb"]');
  const scene=await openAttachment(anonymous);
  const restored=await scene.evaluate(()=>({labels:CoverStudio.app.s.labels.length,title:CoverStudio.app.s.name}));
  assert(restored.labels>0);await scene.close();
  await route(anonymous,'submit','.signcard');
  assert.equal(await anonymous.locator('form.submission').count(),0);assert.deepEqual(writes,[]);
  await route(anonymous,'creator/studio','.profile');await anonymous.locator('article').first().waitFor();
  assert.equal(await anonymous.locator('article').count(),9);await shot(anonymous,'club-studio');
  const maker=await visit(0,'me');
  await route(maker,'settings','input[name=name]');
  await maker.fill('[name=name]','小雪');await maker.fill('[name=bio]','雪季的创作者。');await click(maker,'保存资料');
  await maker.getByRole('heading',{name:'小雪'}).waitFor();
  const handoff=await maker.evaluate(pack=>{
   const key=Date.now()+'-'+crypto.randomUUID();
   localStorage.setItem('ath.work.transfer.'+key,JSON.stringify(pack));
   return 'submit/'+key;
  },packData);
  await maker.evaluate(hash=>{location.hash=hash},handoff);await maker.waitForURL(app+'#submit');
  await maker.locator('form.submission').waitFor();
  assert.equal(await maker.inputValue('[name=title]'),packData.title);
  assert.equal(await maker.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('ath.work.transfer.')).length),0);
  assert.deepEqual(writes,['/profile']);
  await shot(maker,'club-import');
  const check=async p=>{for(const item of await p.locator('label.tick:visible input').all())await item.check()};
  await click(maker,'保存草稿');await maker.locator('form [role=alert]:visible').waitFor();
  assert.deepEqual(writes,['/profile']);await check(maker);await click(maker,'保存草稿');
  await maker.waitForURL(/#post\/\d+$/);await maker.locator('.manage').waitFor();
  const id=maker.url().split('/').pop();
  await route(anonymous,'post/'+id,'.signcard');assert.match(await anonymous.innerText('h1'),/找不到/);
  await maker.click('.manage a[href^="#edit/"]');await maker.fill('[name=tags]','冬天，雪');
  await check(maker);await click(maker,'提交审核');await maker.getByText('审核中',{exact:true}).waitFor();
  const mod=await visit(1,'me');
  await mod.locator('.profile .op-badge').waitFor();
  assert.match(await mod.innerText('.op-badge'),/OP\s*管理员/);
  await shot(mod,'op-profile');
  await mod.click('.personal .moderation');await mod.locator('article').first().waitFor();
  assert.equal(await mod.innerText('.queue-total'),'1');
  await shot(mod,'op-moderation');
  await route(mod,'post/'+id,'.manage');await shot(mod,'club-approval');
  await click(mod,'通过并精选');await click(mod.locator('#ask'),'通过并精选');
  await mod.waitForURL(app+'#review');await mod.locator('.empty').waitFor();
  await mod.click('.queues a[href="#picks"]');await mod.locator('article').first().waitFor();
  assert.equal(await mod.locator('article').count(),1);
  await mod.setViewportSize({width:320,height:760});await shot(mod,'op-picks-mobile');
  assert(await mod.locator('#account .avatar').isVisible());
  await mod.click('.queues a[href="#published"]');await mod.locator('article').first().waitFor();
  assert.equal(await mod.locator('article').count(),1);
  await mod.setViewportSize({width:1440,height:920});
  await anonymous.reload();await anonymous.locator('.viewer').waitFor();await shot(anonymous,'club-post');
  const download=anonymous.waitForEvent('download');await anonymous.click('.attachments [download$=".athumb"]');
  const result=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
  assert(result.project);
  const fromPost=await openAttachment(anonymous);await fromPost.locator('#paste-use:enabled').waitFor();
  assert.equal(await fromPost.inputValue('#work-raw'),packData.code);await fromPost.close();
  const fan=await visit(2,'post/'+id);
  await route(fan,'me','.personal');
  assert.equal(await fan.locator('.moderation,.op-badge').count(),0);
  for(const key of ['review','reports','picks','published']){
   await route(fan,key,'.signcard');assert.match(await fan.innerText('.signcard'),/没有此权限/);
  }
  await route(fan,'post/'+id,'.viewer');
  await click(fan,'点赞 0');await fan.getByRole('button',{name:'已赞 1'}).waitFor();
  await click(fan,'收藏');await fan.getByRole('button',{name:'已收藏'}).waitFor();
  await route(fan,'saved','.work-grid');assert.equal(await fan.locator('article').count(),1);
  await fan.click('.by-author');await fan.locator('.profile').waitFor();await click(fan,'关注');
  await fan.getByRole('button',{name:'取消关注'}).waitFor();
  await route(fan,'following','.work-grid');assert.equal(await fan.locator('article').count(),1);
  await route(fan,'report/'+id,'[name=reason]');await fan.fill('[name=reason]','测试举报');await click(fan,'提交举报');
  await fan.waitForURL(app+'#post/'+id);
  await route(mod,'reports','article');await route(mod,'post/'+id,'.reports');await mod.click('summary');
  assert.match(await mod.innerText('.reports'),/测试举报/);
  await click(mod,'退回作者');await mod.fill('#ask textarea','请注明出处。');await click(mod.locator('#ask'),'退回作者');
  await mod.waitForURL(app+'#reports');await maker.reload();await maker.locator('.notice').waitFor();
  await anonymous.reload();await anonymous.locator('.signcard').waitFor();
  await route(maker,'submit','#artwork');
  await maker.locator('#artwork').setInputFiles(path.join(root,'site/art/solstice.webp'));
  await maker.locator('.upload-preview img').waitFor();
  await maker.fill('input[name=title]','单张作品');
  await check(maker);await click(maker,'提交审核');await maker.getByText('审核中',{exact:true}).waitFor();
  assert.equal(await maker.locator('.attachments').count(),0);
  for(const width of [390,320,768,1120]){
   await anonymous.setViewportSize({width,height:800});
   await route(anonymous,'workshop','.samples');
   await shot(anonymous,'club-'+width);
   await route(anonymous,'post/sample-pose','.post-info');
   await shot(anonymous,'club-detail-'+width);
   await anonymous.click('#lang');
   await route(anonymous,'featured','.samples');
   await shot(anonymous,'club-gallery-'+width);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
  console.log('PASS Community gallery, private transfer, creator, attachment, project download, editor import, review, likes, saves, follows, report, recall and responsive navigation');
 }catch(e){
  if(last&&!last.isClosed()){
   console.error('Route',last.url().split('/').slice(-1)[0],await last.evaluate(()=>document.body.innerText.slice(-330)).catch(()=>null));
   if(qa)await last.screenshot({path:path.join(qa,'club-error.png')}).catch(()=>{});
  }
  console.error(errors.slice(0,3),missing.slice(0,3));throw e;
 }finally{server.stdin.end('\n');await browser?.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
