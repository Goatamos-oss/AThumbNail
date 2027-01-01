'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await open('T005');
 await p.route('https://amosgame.com/athumbnail/api/community/feed?**',r=>r.fulfill({json:{page:1,next:false,items:[]},headers:{'Access-Control-Allow-Origin':'*'}}));
 // Pasted asset codes use the same local-device login as template codes.
 await p.route('https://amosgame.com/athumbnail/api/community/desktop/read',r=>{
  const {action,token}=r.request().postDataJSON();
  const headers={'Access-Control-Allow-Origin':'*'};
  if(action==='redeem'&&token==='a'.repeat(43))return r.fulfill({headers,json:{name:'Test',token:'b'.repeat(43)}});
  if(action==='status'&&token==='b'.repeat(43))return r.fulfill({headers,json:{name:'Test'}});
  return r.fulfill({headers,status:401});
 });
 const {atlas,json,posts}=await p.evaluate(async()=>{
  const W=C.workshop;
  function png(w,h){
   const c=C.canvas(w,h),g=c.getContext('2d');
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    g.fillStyle=(x%4===0||y%4===0)?'#453052':((x+y)%5===0?'#d6ccff':'#978dd0');g.fillRect(x,y,1,1);
   }
   return c.toDataURL();
  }
  const atlas=png(16,16),armor=png(64,32);
  const faces=Object.fromEntries(['north','south','east','west','up','down'].map((name,i)=>[name,{texture:'#0',uv:[0,0,16,16],rotation:(i%4)*90}]));
  const json={textures:{'0':'my_art:tiles/violet'},elements:[
   {from:[1,1,1],to:[15,5,15],faces},
   {from:[4,5,4],to:[12,14,12],faces,rotation:{axis:'y',angle:22.5,origin:[8,8,8]}}
  ]};
  const geometry=C.javaGeometry(json),posts={};
  for(const type of ['item','model','block','texture']){
   const data={png:type==='texture'?armor:atlas};if(type==='model')data.cuboids=geometry;
   const q=W.create(type,'Violet '+type,'',data);
   const post=W.share(q);
   if(post.body.includes('my_art'))throw Error('Leaked source path');
   posts[type]=post.body;
   const im=await W.preview(q,type==='item'?'left':'');
   if(!im.width||!im.height)throw Error('empty preview');
  }
  const reject=fn=>{let error=false;try{fn()}catch{error=true}if(!error)throw Error('invalid geometry accepted')};
  reject(()=>C.javaGeometry({elements:[]}));
  reject(()=>C.javaGeometry({...json,elements:Array(120).fill(json.elements[0])}));
  reject(()=>C.javaGeometry({...json,elements:[{...json.elements[0],faces:{...faces,up:{texture:'#1'}}}]}));
  reject(()=>C.javaGeometry({...json,elements:[{...json.elements[0],from:[100,10,20]}]}));
  reject(()=>W.create('block','test','',{png:armor}));reject(()=>W.create('texture','test','',{png:atlas}));
  reject(()=>W.create('item','test','',{png:'https://example.org/file.png'}));
  return {atlas,json,posts};
 });
 const apply=async(k,option)=>{
  await click('workshop');await p.click('#work-paste-open');
  await p.fill('#work-raw',posts[k]);await p.click('#work-read');await p.waitForSelector('#paste-use:enabled');
  await p.selectOption('#paste-choice',option);await p.click('#paste-use');await p.locator('#busy').waitFor({state:'hidden'});
 };
 await p.setViewportSize({width:1076,height:708});await click('workshop');await p.click('#work-publish');await p.click('#art-resource');
 await p.selectOption('#publish-type','model');await p.fill('#publish-name','紫晶印章');
 await p.setInputFiles('#publish-image',{name:'art.png',mimeType:'image/png',buffer:Buffer.from(atlas.split(',')[1],'base64')});
 await p.setInputFiles('#publish-json',{name:'tile.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))});
 await p.click('#publish-build');await p.waitForSelector('#publish-check:enabled');
 await p.check('#publish-check');await shot(p,'work-model');await p.keyboard.press('Escape');
 await click('workshop');await p.click('#work-account');
 await p.locator('#access-choice a').evaluate(a=>a.addEventListener('click',e=>e.preventDefault()));
 await p.click('#access-choice a');await p.fill('#desktop-pass','ATH-'+'a'.repeat(43));
 await p.click('#access-choice form button');await p.waitForSelector('#work-account:has-text("退出桌面登录")');
 await p.keyboard.press('Escape');
 await apply('block','new');
 const firstBlock=await p.evaluate(()=>A.selected().obj.file);
 assert.ok(firstBlock.startsWith('file-'));await apply('block','current');
 assert.notEqual(await p.evaluate(()=>A.selected().obj.file),firstBlock);
 await apply('model','label');assert.equal(await p.evaluate(()=>A.selected().obj.id),'atlas-model');
 const rotation=await p.evaluate(()=>{
  const layer=A.selected().obj,src=C.labelImage(layer,280).toDataURL();
  A.change(()=>{layer.modelYaw=47;layer.modelPitch=-12});
  return src!==C.labelImage(layer,280).toDataURL();
 });
 assert.ok(rotation);
 await apply('model','right');await apply('item','left');await apply('texture','helmet');
 assert.equal(await p.evaluate(()=>A.actor().hands.right.cuboids.blocks.length),2);
 assert.ok(await p.evaluate(()=>A.actor().armor.helmet.startsWith('file-')));
 await p.evaluate(()=>A.refresh());await p.waitForTimeout(750);await shot(p,'work-asset-check');
 const outcome=await p.evaluate(async()=>{
  const before=C.exportCanvas(A.s,A.background,560).toDataURL();
  const c=C.captureCharacter(A.actor(),'Violet');const scene=C.serialise(A.s,true),copy=await C.restore(structuredClone(scene));
  const after=C.exportCanvas(copy,A.background,560).toDataURL();
  const hero=copy.actors[0],model=copy.labels.find(d=>d.id==='atlas-model'),platform=copy.labels.find(d=>d.file&&d.id==='platform');
  if(!hero.hands.right.cuboids||!model.cuboids||model.file===hero.right||!platform.file)throw Error('Missing editor state');
  const same=before===after;
  C.releaseDetached(copy);
  await C.wearCharacter(c,'held',false);
  return {same,geometry:A.actor().hands.right.cuboids.blocks.length,n:Object.keys(scene.files).length};
 });
 assert.deepEqual(outcome,{same:true,geometry:2,n:5});
 console.log('PASS workshop Java model + atlas + PNG: submission, apply to six targets, model rotation and exact project render');
});
