'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(60000);await open('');
 await p.click('[data-action=begin-3d]');await p.click('[data-action=choose-world][data-val=orchard]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&!f.frame.live&&!f.loading&&!f.inFlight&&f.seq===f.presented&&f.frame.buildRevision===f.blocks.version});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await p.evaluate(()=>{
  const F=C.buildField,S=C.blockStates,B=C.buildBrush,field=F.field(f.data);
  const at=[101,80,41],east=[102,80,41],south=[101,80,42];
  function check(ok,msg){if(!ok)throw Error(msg)}
  const paint=(action,point,state='stone',want=1)=>{
   const cfg={action,shape:'brush',thickness:1,cut:'full',block:S.base(state),state};
   const draw=B.gesture({at:point,axis:1,sign:1},cfg);
   const {batch,reason}=B.candidates(field,draw,cfg);
   check(batch.length===want,[action,state,want,reason,JSON.stringify(batch)].join(' '));
   field.apply(batch);
  };
  for(const invalid of ['lever[powered=yes]','lever[face=wall,face=floor]','lever[__proto__=foo]',
   'stone[facing=east]','stone@lower@air','stone[]','pitcher_crop[half=upper]','cobblestone_wall[up=false]',
   'glow_lichen[down=false]','vine[north=false]','oak_slab[type=triple]','air[facing=east]']){
   check(!F.goodMaterial(invalid),'accepted '+invalid);
  }
  const piston=S.encode('sticky_piston',{facing:'east',extended:true});
  paint('add',east);paint('add',at,piston,0);
  check(field.lookup(at)==='air'&&field.lookup(east)==='stone','overwrote a neighbor');
  paint('erase',east);paint('add',at,piston,2);
  check(S.parse(field.lookup(east)).props.type==='sticky','incorrect head');
  paint('replace',at,'sticky_piston[extended=true,facing=south]',3);
  check(field.lookup(east)==='air'&&S.base(field.lookup(south))==='piston_head','orphan head');
  paint('erase',south,'stone',2);check(field.lookup(at)==='air','orphan base');
  for(const n of ['oak_door','white_bed','chest[type=left]','sunflower','pitcher_crop[age=3]']){
   const link=S.mate(S.parse(n)),point=S.neighbor(at,link.offset);
   paint('add',at,n,2);check(S.paired(S.parse(field.lookup(point)),link),'unmatched '+n);
   paint('restore',point,'stone',2);check(!field.size,'unrestored '+n);
  }
  paint('add',at,'oak_slab[waterlogged=true]');paint('add',at,'oak_slab[type=top]');
  check(field.lookup(at)==='oak_slab[type=double]','slab merge');
  paint('restore',at);
  const get=(name)=>S.connect(S.parse(name),at,field.lookup);
  paint('add',east,'oak_fence');paint('add',south,'nether_brick_fence');
  check(get('birch_fence').east==='true'&&get('birch_fence').south==='false','automatic fence connections');
  const manual=S.encode('birch_fence',S.standard('birch_fence'),true);
  check(get(manual).east==='false','manual connection overridden');
  paint('replace',east,'redstone_wire');paint('replace',south,'lever');
  check(get('redstone_wire').south==='side'&&get('redstone_wire').east==='side','wire');
  paint('replace',east,'rail');paint('replace',south,'rail');check(get('rail').shape==='south_east','curved track');
  paint('replace',east,'oak_stairs[facing=south]');check(get('oak_stairs[facing=east]').shape==='outer_right','stairs');
  check(S.fromPalette(S.material('lever',S.parse('lever[powered=true]').props))==='lever[powered=true]','palette sample');
 });
 await p.keyboard.press('Control+k');await p.fill('#tool-query','zzw');
 await p.click('[data-kind-filter=block]');
 assert.match(await p.locator('#tool-list [aria-selected=true]').innerText(),/蜘蛛网[\s\S]+3D 布景[\s\S]+方块/);
 await p.keyboard.press('Enter');await p.waitForSelector('#build-inspector .build-title b');
 assert.equal(await p.innerText('.build-title b'),'蜘蛛网');
 assert.equal(await p.evaluate(()=>f.staging.mode()),'build');
 const mat=async(q,id)=>{await p.fill('#space-search',q);await p.click('[data-add="block/'+id+'"]',{timeout:5000})};
 const choose=(k,v)=>p.selectOption('[data-state="'+k+'"]',v);
 const state=k=>p.locator('[data-state="'+k+'"]');
 const rows=()=>p.evaluate(()=>f.buildPlan);
 await mat('粘性活塞','sticky_piston');
 await choose('facing','east');await state('extended').click();
 await p.click('[data-brush=anchor][data-value=air]');
 const box=await p.locator('#worldview').boundingBox(),xy=(a,b)=>[box.x+a*box.width,box.y+b*box.height];
 const put=async(a,b,opt={})=>{await p.mouse.click(...xy(a,b),opt);await ready()};
 await put(.35,.31);
 const first=await rows();assert.equal(first.length,2);assert.equal(first[1][1],first[0][1]+1);
 assert.match(first[0][5],/^sticky_piston.*extended=true.*facing=east/);
 assert.match(first[1][5],/^piston_head.*facing=east.*type=sticky/);
 await mat('zzw','cobweb');await put(.66,.29);
 const before=await rows();assert(before.some(r=>r[5]==='cobweb'));
 await put(.35,.31,{button:'middle'});assert(await state('extended').isChecked());
 await state('extended').click();await p.click('#build-revise');await ready();
 const after=await rows();assert.equal(after.length,2);assert(after.some(r=>r[5]==='sticky_piston[facing=east]'));
 await p.keyboard.press('Control+z');await ready();assert.deepEqual(await rows(),before);
 await mat('lever','lever');await choose('face','wall');await choose('facing','west');await state('powered').click();
 await put(.74,.61);
 const plan=await rows();assert(plan.some(r=>r[5]==='lever[face=wall,facing=west,powered=true]'));
 assert(await p.evaluate(()=>A.$('lens').scrollWidth<=A.$('lens').clientWidth+1));
 await shot(p,'block-state-inspector');
 await ui.choose(p,'#world-output','1280');await p.evaluate(()=>A.run('use-view'));
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&A.$('busy').hidden);
 assert.deepEqual(await p.evaluate(async()=>{
  C.validateScene(A.s);const copy=await C.restore(C.serialise(A.s,true)),build=copy.background.view.build;
  C.releaseDetached(copy);return build;
 }),plan);
 await p.locator('[data-action=space]:visible').first().click();await ready();
 assert.deepEqual(await rows(),plan);
 console.log('Placement, linked cells, auto-connect, manual states, search, middle-click, undo, 2D and project restore passed');
});
