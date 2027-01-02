'use strict';
// Exercise the delivered .atwork.json, independently of the creator's open
// scene. No service or real account should be contacted by preparing a copy.
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 const info=await p.evaluate(async()=>{
  const W=C.workshop;
  for(const id of Object.keys(C.templateById)){
   const source=await C.openTemplate(id);
   try{
    const q=W.decode(W.encode(W.publicCopy(source,id).recipe));
    if(C.imageReferences(q.data).size||q.data.trace||q.data.look)throw Error('Personal data exported on '+id);
   }finally{C.releaseDetached(source)}
  }
  const make=(w,h)=>{const a=C.canvas(w,h),g=a.getContext('2d');g.fillStyle='#ff0107';g.fillRect(0,0,w,h);return a.toDataURL()};
  const photo=await C.registerImage(make(1111,615),'label'),skin=await C.registerImage(make(64,64),'skin');
  const s=C.template('F001');
  s.name='Safe demo';
  s.platformRatio='3:4';s.cropPosition=58;
  s.background={...C.backdropDefaults(),kind:'image',file:photo};
  Object.assign(s.actors[0],{skin,slim:true,name:'never-post-actor',player:'never-post-username',paintFile:skin,right:photo});
  s.actors[0].armor.helmet=skin;
  s.actors[0].headItem=C.headSettings(photo);
  s.army.skins=[skin,'steve'];s.army.customSkins=[skin];s.army.skin=skin;
  s.weather2D=C.newWeather2D();
  s.lensFX=C.newLensFX();
  const label={uid:C.uid(),id:'file',file:photo,x:493,y:331,width:402,angle:-8,color:'#ffffff',opacity:94,bind:'',visible:true,flip:false,behind:false,
   name:'never-post-name',picture:{radius:9,zoom:132,panX:35},floatPanel:C.floatPlanes.make()};
  s.labels.push(label);
  const nametag=C.template('F056').labels[0];
  delete nametag.lane;Object.assign(nametag,{uid:C.uid(),playerName:true,bind:s.actors[0].id,text:'never-post-user'});s.labels.push(nametag);
  C.validateScene(s);
  const raw=C.serialise(s),json=JSON.stringify(raw);
  const file=new File([json],'never-post-file.athumb');
  const first=await W.copyProject(file,'Safe demo');
  const copy=W.publicCopy(s,'Safe demo');
  const bad=fn=>{try{fn()}catch{return true}return false};
  const reject=[
   bad(()=>W.create('template','Raw','',s)),
   bad(()=>W.publicCopy(s,'Safe','https://local.invalid')),
   bad(()=>W.publicCopy(s,'Safe','C:\\Private\\Demo')),
   bad(()=>W.publicCopy({...s,actors:[{...s.actors[0],angles:{...s.actors[0].angles,private:{files:'hidden'}}}]},'Safe'))
  ];
  for(const placeholder of [{w:50000,h:5,color:'#ffffff'},{w:16384,h:16384,color:'#ffffff'},{w:132,h:17,color:'url(unsafe)'},{w:132,h:17,color:'#ffffff',src:'private'}]){
   const q=structuredClone(copy.recipe);q.data.labels.at(-2).placeholder=placeholder;reject.push(bad(()=>W.validate(q)));
  }
  const details=copy.recipe.data;
  const asset=details.labels.at(-2),im=C.pictureSource(asset);
  const isSolid=Array.from(im.getContext('2d').getImageData(1,1,1,1).data);
  // Follow the full scene proxy path. Drawing the 2D swatch alone would
  // miss a lost placeholder turning a wide front panel into a square.
  for(const [w,h] of [[697,122],[611,217],[311,102],[101,807],[5200,1]]){
   const panel={...asset,picture:{ratio:'source'},placeholder:{w,h,color:'#234567'}};
   const sheet=C.navigationSubject(panel,{}).sheet;
   const tex=C.floatPlanes.panelTile(sheet);
   if(tex.aspect!==w/h||!sheet.placeholder||tex.width>960||tex.height>960)throw Error('Incorrect 3D swatch '+w+'x'+h);
   const cropped=C.floatPlanes.panelTile({...sheet,picture:{ratio:'16:9'}});
   if(cropped.aspect!==16/9)throw Error('Cropped panel lost its frame');
  }
  const preview=await W.preview(copy.recipe);
  const before=JSON.stringify(C.serialise(s));
  window.privateScene=s;window.sourceDocument=json;
  A.s=s;A.workshopPublish('template');
  return {reject,metadata:asset.placeholder,swatches:copy.swatches,changes:copy.changes,
   ratio:C.pictures.ratio(im,{ratio:'source'}),isSolid,identical:W.encode(copy.recipe)===W.encode(first.recipe),unaltered:json===before,
   png:[preview.width,preview.height],secret:[photo,skin],restrictions:C.imageReferences(details).size};
 });
 assert.ok(info.reject.every(Boolean),JSON.stringify(info.reject));
 assert.ok(info.identical&&info.unaltered);
 assert.deepEqual([info.metadata.w,info.metadata.h],[1111,615]);
 assert.deepEqual(info.png,[270,360]);
 assert.equal(info.restrictions,0);
 assert.equal(info.ratio,1111/615);
 assert.notDeepEqual(info.isSolid,[255,1,7,255]);
 assert.equal(info.swatches.length,2);
 assert.ok(await p.isDisabled('#publish-check'));
 await p.click('#publish-build');
 await p.waitForFunction(()=>!document.getElementById('publish-build').disabled);
 assert.equal(await p.isDisabled('#publish-check'),false,await p.textContent('#publish-status'));
 assert.match(await p.textContent('#publish-replacements'),/Steve \/ Alex/);
 await p.check('#publish-check');
 await shot(p,'public-copy');
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('#publish-file')]);
 const pack=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 const restored=await p.evaluate(async pack=>{
  const W=C.workshop,q=W.decode(pack.code),data=q.data;
  const still=window.sourceDocument===JSON.stringify(C.serialise(window.privateScene));
  const copy=await C.restore({format:'athumbnail',version:1,skinProfiles:1,project:data,files:{}});
  const prop=copy.labels.at(-2);
  const saved=C.serialise(copy);
  const image=await W.preview(q);
  return {still,copy:JSON.stringify(saved),png:W.transfer(q,image).image===pack.image,
   actor:copy.actors[0].skin,picture:prop.picture,points:prop.floatPanel.points,files:Object.keys(saved.files)};
 },pack);
 assert.ok(restored.still&&restored.png);
 assert.deepEqual(restored.files,[]);
 assert.equal(restored.actor,'alex');
 assert.deepEqual(restored.picture,{radius:9,zoom:132,panX:35});
 assert.equal(restored.points.length,8);
 for(const file of [...info.secret,'never-post','data:image','file-','pathOnDisk','paintFile'])assert.ok(!restored.copy.includes(file),file);
 const check=spawnSync(process.env.ATH_PYTHON||'python',['-B','-c',
  "import sys;from community import wire;_,obj=wire.recipe(sys.stdin.read(),'template');assert obj['data']['labels'][-2]['placeholder']['w']==1111"],{input:pack.code,encoding:'utf8'});
 assert.equal(check.status,0,check.stderr);
 const stock=await p.evaluate(async()=>{
  const W=C.workshop,q=W.publicCopy(A.s,'Test').recipe;
  const old=C.pack.custom,custom={name:'never-post-pack',assets:{}};
  C.pack.custom=custom;
  try{
   const view=await W.publicPreview(q);
   return [view.width,view.height,C.pack.custom===custom,document.querySelectorAll('iframe[hidden]').length];
  }finally{C.pack.custom=old}
 });
 assert.deepEqual(stock,[270,360,true,0]);
 console.log('PASS local and uploaded copies, sanitized preview, embedded skins, artwork, protected resource packs, crop, floating corners, attachments, API and file round trip');
});
