'use strict';
const {zipSync}=require('../editor/vendor/fflate-0.8.2.js');
const encode=o=>Buffer.from(JSON.stringify(o));
const mi={tempo:24,is_model:true,length:24,keyframes:[
 {part_name:'right_arm',values:{ROT_X:-18,BEND_ANGLE_X:10},position:0},
 {part_name:'right_arm',values:{ROT_X:-60,BEND_ANGLE_X:80},position:12},
 {part_name:'right_arm',values:{},position:24},
 {part_name:'left_leg',values:{ROT_X:11},position:12}
]};
const emote={name:'Private greetings',author:'Local',emote:{degrees:true,beginTick:0,endTick:20,
 moves:[{tick:10,rightArm:{pitch:-75,x:-5,y:2,z:0}},{tick:20,rightArm:{pitch:0}}]}};
const bb={groups:[{name:'right_arm',uuid:'arm'}],animations:[{name:'wave',length:1,snapping:25,
 animators:{arm:{keyframes:[
  {channel:'rotation',time:0,data_points:[{x:'90',y:'30',z:'5'}],interpolation:'linear'},
  {channel:'position',time:0,data_points:[{x:2,y:-1,z:2}]},
  {channel:'rotation',time:1,data_points:[{x:0,y:0,z:0}]}
 ]}}}]};
const numeric={animation_length:1,bones:{rightArm:{position:[-2,-1,2],rotation:{'0.0':[-90,-30,5],'1.0':[0,0,0]}}}};
const dynamic={bones:{leftArm:{rotation:['query.life_time * 25',0,0]}}};
const assets={animations:{bad:dynamic,'animation.player.twist':numeric}};
const archive=zipSync({
 'example/animation.miframes':encode(mi),'assets/demo/player_animations/paired.json':encode(assets),
 'another/idle.bbmodel':encode(bb),'assets/demo/emotes/a.json':encode(emote),
 'assets/demo/animations/not_a_player.json':encode({animations:{anim:{bones:{rat:{rotation:[-90,0,0]}}}}}),
 'texture.png':Buffer.from('test'),'code.class':Buffer.from('ignored'),'../run.json':encode(emote),
 'assets/demo/animations/broken.json':Buffer.from('no'),
 'assets/demo/animations/oversized.json':Buffer.alloc(2097153)
});
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 const summary=await p.evaluate(async({mi,emote,bb,assets,dynamic})=>{
  const K=C.clips,ok=(b,msg)=>{if(!b)throw Error(msg)},eq=(a,b,msg)=>ok(JSON.stringify(a)===JSON.stringify(b),msg);
  const [step]=K.decode(mi,'local/file.miframes'),[greet]=K.decode(emote),[native]=K.decode(bb),[pair]=K.decode(assets);
  ok(step.fps===24&&step.name==='file'&&native.fps===25,'source speed and file');
  eq(K.sample(step,.25).ra.slice(0,3),[-39,0,0],'MI interpolation');
  eq(K.sample(step,1).ra,[0,0,0,0,0,0,0,0,0],'MI reset');
  eq(K.sample(greet,.25).ra,[-37.5,null,null,-5,2,0],'emote begin tick');
  for(const t of [0,.25,.5,.77,1])eq(K.sample(native,t),K.sample(pair,t),'native vs exported');
  const cases=[null,{},{emote:{moves:[]}}, {...mi,is_model:false},{...mi,tempo:0},{...mi,length:-1},{...mi,length:50000},
   {animations:{bad:dynamic}},{animations:{bad:{bones:{leftArm:{rotation:[null,0,9]}}}}},
   {animations:{bad:{bones:{rightArm:{rotation:{'0.0':[0,0,0],'700':[0,0,0]}}}}}},
   {animations:[]},{...emote,nsfw:true},{...emote,emote:{...emote.emote,moves:[{tick:0,head:{pitch:'1;alert()'}}]}}];
  for(const sample of cases){let rejected=false;try{K.decode(sample)}catch{rejected=true}ok(rejected,'invalid source accepted')}
  const pb=K.localEntries([step,greet,native,pair]),json=C.emptyProject(true);
  const a=json.actors[0]=C.blankActor();C.applyPreset(a,pb[0],true,{at:.5});
  ok(a.flex.ra===80&&a.angles.ra[0]===-60&&a.angles.ll[0]===11,'joint direction');
  const frame=C.capturePose(a,'Custom');
  for(const invalid of [{...frame.clipFrame,id:'__proto__'},{...frame.clipFrame,at:-1},{...frame.clipFrame,right:[1,2,3]},
    {...frame.clipFrame,source:'https://invalid.example/'},{...frame.clipFrame,step:'oops'},{...frame.clipFrame,phase:Infinity}]){
   ok(!K.valid(invalid),'unsafe frame');
   let rejected=false;try{C.readPose({...frame,clipFrame:invalid})}catch{rejected=true}ok(rejected,'invalid pose accepted');
  }
  C.applyPreset(a,pb[2],true,{at:.2});const first=C.poseRig(a).joints;
  C.applyPreset(a,pb[3],true,{at:.2});eq(first,C.poseRig(a).joints,'coordinate mapping');
  let count=0;
  for(const b of C.poseCatalog.filter(a=>a.clip)){
   const times=new Set([0,b.at,b.clip.length,b.clip.length*.5,...b.clip.times]);
   for(const at of times){
    C.pickPose(a,b.id,false,{...K.defaults(b),at});
    ok(K.valid(a.clipFrame),b.id+' '+at);
    ok(Object.values(a.angles).flat().every(v=>Number.isFinite(v)&&Math.abs(v)<=360),b.id+' angles');
    ok(C.validOffsets(a.offsets)&&C.validFlex(a.flex),b.id+' offsets');
    count++;
   }
  }
  return {samples:count};
 },{mi,emote,bb,assets,dynamic});
 console.log('Source times',summary);
 await p.evaluate(()=>A.run('action'));
 const dialog=()=>p.locator('#pose-browser'),field=k=>p.locator('#pb-'+k);
 const ready=()=>p.waitForSelector('#pb-canvas[data-ready=yes]');
 const show=async()=>{await p.click('#choices [data-action=pose-browser]');await ready()};
 const upload=async(name,buffer)=>{
  await field('files').setInputFiles({name,mimeType:'application/octet-stream',buffer});
  await p.waitForSelector('#pb-import:enabled');
 };
 const before=await p.evaluate(()=>JSON.stringify(A.currentPlayer()));
 await show();await upload('pack.jar',Buffer.from(archive));
 await p.waitForSelector('[data-pb-id="local-3"]');await ready();
 assert.equal(await p.locator('.pb-card').count(),4);
 assert.equal(await field('field').inputValue(),'local');assert(await field('save').isHidden());
 assert.equal(await field('source').getAttribute('href'),null);
 await shot(p,'imported-pack');
 await upload('bad.json',encode({animations:{bad:dynamic}}));
 assert.match(await field('notice').innerText(),/没有可用/);
 assert.equal(await p.locator('.pb-card').count(),4);
 assert.equal(await p.evaluate(()=>JSON.stringify(A.currentPlayer())),before);
 await upload('arm.miframes',encode(mi));await p.waitForFunction(()=>document.querySelector('#pb-name').textContent==='arm');
 await ready();await field('canvas').focus();await p.keyboard.press('Shift+ArrowLeft');await ready();
 assert.equal(await field('at').inputValue(),'0');
 await p.keyboard.press('Space');await p.waitForFunction(()=>+document.getElementById('pb-at').value>0);
 await p.keyboard.press('Space');await ready();assert.equal(await field('play').getAttribute('aria-pressed'),'false');
 await field('at').evaluate(el=>{el.value=.5;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))});
 await ready();await field('apply').click();await dialog().waitFor({state:'detached'});
 const values=await p.evaluate(async()=>{
  const a=A.currentPlayer(),data=C.serialise(A.s),copy=await C.restore(data);
  C.validateScene(copy);
  const b=copy.actors.find(x=>x.id===a.id);
  const sprite=x=>C.actorRender(x,207,C.defaultLight,false,null,false).img.toDataURL();
  return [b.clipFrame,b.angles.ra[0],b.flex.ra,sprite(a)===sprite(b),/arm\.miframes|Private greetings|local-0|data_points|tempo":24/.test(JSON.stringify(data))];
 });
 assert.deepEqual(values,[{id:'local',at:.5,step:'still',phase:0},-60,80,true,false]);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.currentPlayer().clipFrame);
 assert.equal(await p.evaluate(()=>JSON.stringify(A.currentPlayer())),before);
 await show();await p.selectOption('#pb-field','local');await ready();assert.equal(await field('name').textContent(),'arm');
 await p.keyboard.press('Escape');
 console.log('PASS offline file picker, ZIP/JAR filtering, unsupported tracks, timeline, freeze/reopen, privacy and undo');
});
