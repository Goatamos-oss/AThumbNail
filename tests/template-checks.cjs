'use strict';
// Landmarks in the 1280 × 720 composition, measured against the references.
// Check the final projection so that rig changes cannot silently move a
// hand, hide the two columns or revert a whole squad to visible skins.
require('./editor-page.cjs')(async({p,open,assert})=>{
 p.setDefaultTimeout(45000);
 await open('T031');
 const result=await p.evaluate(async()=>{
  const checked=[],errors=[];
  function expect(value,msg){if(!value)errors.push(msg)}
  function pin(a,name,x,y,tolerance=16){
   const pt=C.planMarks(a)[name];
   expect(pt&&Math.hypot(pt[0]-x,pt[1]-y)<=tolerance,a.name+' '+name+' '+pt+' ≈ '+[x,y]);
  }
  async function scene(id,reviewed=false){
   const s=reviewed?await C.openTemplate(id):C.template(id);
   await C.prepareActors(s);
   const r=await C.restore(C.serialise(s,true));
   expect(r.ref===id,id+' reference key');
   for(const [i,a] of r.actors.entries()){
    const before=C.planMarks(s.actors[i]),after=C.planMarks(a);
    expect(JSON.stringify(before)===JSON.stringify(after),id+' restored '+a.name);
   }
   checked.push(id);
   return r;
  }
  {
   const s=await scene('CS001'),[a]=s.actors,[horse]=s.labels;
   pin(a,'face',483,152,4);pin(a,'right',366,336,4);pin(a,'rightTip',243,605,4);pin(a,'left',748,271,4);
   expect(a.right==='item/mace'&&a.skin==='frostbound'&&a.armor.helmet==='frostbound','CS001 rider');
   expect(horse.id==='mob-horse'&&horse.mobPose==='rear'&&horse.mobLook==='frostbound','CS001 independent mount');
   expect(s.weather2D.preset==='vanilla-snow'&&s.fx.length===22&&!C.imageReferences(s).size,'CS001 editable snowfall, lights and built-in art');
   const before=C.template('CS001');a.skin='alex';horse.mobLook='classic';s.fx.length=0;
   expect(JSON.stringify(C.template('CS001'))===JSON.stringify(before),'CS001 fresh state');
  }
  {
   const s=await scene('T031'),[a,b]=s.actors;
   pin(a,'head',231,59);pin(b,'head',1061,48);
   pin(a,'right',437,447);pin(b,'left',857,447);
   pin(a,'rightTip',575,258);pin(b,'leftTip',705,259);
   expect([a,b].every(d=>d.slim&&d.hands.left.armWidth===100&&d.hands.right.armWidth===100),'T031 narrow arms');
   expect(a.pitch>22&&b.pitch>22&&a.yaw<180&&b.yaw>180,'T031 rear, high camera');
   pin(a,'feet',322,707);pin(b,'feet',963,700);
   expect(a.lensShift>12&&b.lensShift<-12&&b.capHeight>4&&b.headOverlay==='none','T031 paired camera and single cap');
  }
  {
   const s=await scene('S003'),[a,b]=s.actors;
   expect(a.skin==='spokeishere'&&b.skin==='clownpierce'&&b.slim,'S003 identity and arm UV');
   pin(a,'head',205,151);pin(b,'head',1064,147);pin(a,'right',438,422);pin(b,'leftTip',746,343);
   for(const [i,block] of ['end_stone_bricks','nether_bricks'].entries()){
    const d=s.labels[i],t=s.actors[i];
    expect(d.block===block&&d.rise>=3&&d.bind===t.id,'S003 pillar '+i);
    const [,corner,edge]=C.platformLayout(d,[t.x,t.y]).top;
    expect(Math.hypot(corner[0]-(i?805:474),corner[1]-491)<10&&edge[1]>720,'S003 pillar perspective '+i);
   }
   expect(s.army.secondGlintAmount>s.army.glintAmount,'separate team glint');
   const projected=C.formation(s.army);
   expect(projected.every(m=>Math.abs(m.x-640)>9),'S003 clear aisle');
  }
  {
   const s=await scene('F027'),[a,...troops]=s.actors,army=s.army;
   pin(a,'right',449,590);pin(a,'rightTip',624,523);
   expect(!a.armorOnly&&army.armorOnly&&troops.every(t=>t.armorOnly),'F027 only Flame is visible');
   expect(troops.filter(t=>t.elytra&&t.armor.chest==='none'&&!t.shadow).length===8,'F027 gliders');
   expect(troops.filter(t=>!t.elytra&&t.left==='item/shield'&&t.shieldPattern==='vanilla').length===3,'F027 front row');
   expect(army.direction>300&&army.carry==='up'&&C.guardActor(army).armorOnly,'F027 rear line');
   const ranks=C.formation(army);
   expect(JSON.stringify(ranks)===JSON.stringify(C.formation(army)),'stable variation');
   expect(JSON.stringify(ranks)!==JSON.stringify(C.formation({...army,rankScatter:0})),'rank jitter active');
   const view=carry=>C.guardActor({...army,carry}).hands.right;
   expect(view('up').roll!==view('low').roll,'grip is applied');
   for(const patch of [{carry:'bad'},{rankScatter:-1},{secondGlintAmount:999}]){
    const data=structuredClone(C.serialise(s,true));Object.assign(data.project.army,patch);
    let accepted=false;try{await C.restore(data);accepted=true}catch{}
    expect(!accepted,'invalid crowd field '+JSON.stringify(patch));
   }
  }
  {
   const s=await scene('F056'),[a,b]=s.actors,d=s.duel;
   pin(a,'rightTip',669,291,9);pin(b,'rightTip',702,219,9);pin(b,'left',878,478,11);
   const [x,y]=C.planMarks(a).rightTip;
   pin(a,'right',254,461);pin(b,'right',1191,451);pin(b,'leftTip',772,294);
   expect(b.hands.left.armStrap&&!b.flex.la&&!b.flex.ll&&b.duelGear,'F056 shield on a straight arm');
   for(const yaw of [0,58,93,180,270]){
    const {center,hinge,tip}=C.poseRig({...b,yaw}).joints.la;
    const length=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]));
    expect(Math.abs(length(center,hinge)+length(hinge,tip)-length(center,tip))<1e-6,'F056 elbow stays straight at '+yaw);
   }
   expect(b.angles.rl[2]<0&&b.angles.ll[2]>0,'F056 balanced stance');
   expect(b.hands.right.bladeCore>=75&&s.fx.some(f=>f.id==='blade-glint')&&s.fx.some(f=>f.id==='mist-bank'),'F056 editable blade and atmosphere');
   expect(Math.max(...['x','y','z'].map(k=>Math.abs(b.hands.left[k])))<=2.5,'F056 shield remains at hand');
   expect(d.cross==='left'&&x>C.seamX(d,y)+d.width*.5,'F056 left crosses the white line');
   expect(b.left==='item/shield'&&b.shieldPattern==='wood','F056 tinted wood grain');
   const g=C.canvas(204,115).getContext('2d',{willReadFrequently:true});g.scale(204/1280,115/720);
   const render=d=>{
    g.clearRect(0,0,1280,720);C.drawDuel(g,d);C.duelHaze(g,d);
    const pixels=g.getImageData(0,0,204,115).data;
    return pixels.reduce((a,v)=>(Math.imul(a,31)+v)|0,0);
   };
   const seen=new Set();
   for(const style of Object.keys(C.duelStyles)){
    const opts={...d,style};
    await C.warmArenas({duel:opts});
    const hash=render(opts);
    expect(hash&&hash===render(opts),'repeatable split style '+style);seen.add(hash);
    expect(render({...opts,paintBackground:false})===0,'retain chosen background '+style);
   }
   expect(seen.size===13&&seen.size===Object.keys(C.duelStyles).length,'13 distinct split styles, got '+seen.size);
   expect(render({...d,haze:0})!==render(d),'foreground haze');
  }
  {
   const s=await scene('SH006'),[a,b]=s.actors;
   pin(a,'rightTip',732,252);pin(b,'rightTip',778,486);
   expect(s.duel.style==='frost'&&b.left.endsWith('_sword'),'SH006 secondary hand');
  }
  {
   const s=await scene('SH030'),[a,b]=s.actors;
   expect(a.skin==='conexion'&&a.headOverlay==='sharpnessyt'&&b.skin==='sponker','SH030 keep base skin');
   expect(s.actors.every(a=>a.left==='item/shield')&&b.right==='item/diamond_axe','SH030 shields');
   pin(a,'rightTip',560,250);pin(b,'right',792,543);pin(b,'rightTip',629,536);
   pin(b,'leftTip',1075,316);pin(a,'right',225,436);
   expect(s.fx.length<=12&&s.fx.every(d=>d.visible&&d.opacity>0)&&s.fx.some(d=>d.id==='mc-spark_0'),'SH030 no empty effects');
  }
  {
   const s=await scene('T016'),[a,b]=s.actors;
   expect(b.left==='item/golden_axe'&&b.right==='item/netherite_axe','T016 both axes');
   expect(s.actors.every(a=>a.cape==='solid'&&a.capeCurve>60&&a.pose==='run'),'T016 both walking with capes');
   pin(a,'left',497,632);pin(a,'right',146,553);pin(a,'rightTip',667,323);
   pin(b,'left',1150,430);pin(b,'leftTip',870,468);pin(b,'right',898,573);pin(b,'rightTip',718,614);
   expect(b.hands.left.facet<0&&b.hands.right.facet>0,'T016 both broad faces visible');
   for(const [where,key,val] of [['duel','haze',121],['actor','capeCurve',130],['actor','brimDepth',-1],['actor','headOverlay','bad-overlay']]){
    const obj=structuredClone(C.serialise(s,true));
    (where==='duel'?obj.project.duel:obj.project.actors[0])[key]=val;
    let accepted=false;try{await C.restore(obj);accepted=true}catch{}
    expect(!accepted,'invalid field '+key);
   }
  }
  {
   const s=await scene('T005'),[close,far]=s.actors;
   expect(close.yaw>180&&far.yaw<90&&close.size>far.size*1.7,'T005 over the shoulder');
   pin(close,'head',936,29);pin(close,'left',540,592);pin(close,'leftTip',81,416);
   pin(far,'rightTip',76,63);pin(far,'leftTip',458,218);
   expect(far.left==='item/shield'&&far.shieldPattern==='vanilla','T005 plain shield');
   expect(close.angles.ll[0]<0&&close.angles.rl[0]>0&&close.offsets.la[0]>3,'T005 separated stride and reaching arm');
   expect(s.fx.length<=12,'T005 foreground remains clear');
  }
  {
   const s=await scene('T028'),[a,b]=s.actors;
   pin(a,'right',507,293);pin(a,'rightTip',633,39);pin(b,'right',842,181);pin(b,'rightTip',743,37);
   expect(a.helmetBand&&a.angles.rl[0]>0&&a.angles.ll[0]<0&&b.angles.ll[0]<0&&b.angles.rl[0]>0,'T028 stride and band');
   expect(b.left==='item/golden_apple'&&b.hands.left.scale>=96&&b.offsets.ll[2]>.4,'T028 apple and airborne leading foot');
   pin(b,'left',1149,350);
   C.setSkin(a,{skin:'alex',slim:true});
   expect(!a.helmetBand&&a.headOverlay==='skin'&&!a.uniform,'reset skin accessories');
  }
  {
   const s=await scene('T007'),[f,,,fallen]=s.actors;
   expect(f.left==='item/netherite_spear'&&fallen.pose==='prone','T007 sprint and fallen player');
   expect(s.labels.filter(d=>d.id==='hardcore').length===3,'T007 three hardcore hearts');
   pin(f,'left',999,351);pin(f,'leftTip',1180,460);pin(fallen,'head',274,427);
  }
  {
   for(const [id,index,side,x,y,u,v] of [
    ['P003',0,'right',366,534,430,371],['W025',1,'right',742,248,647,184],
    ['W028',0,'right',257,453,419,451],['W044',0,'left',918,588,842,561],
    ['P048',0,'right',325,416,184,111],['P010',0,'right',444,384,476,518],
    ['T012',0,'right',455,272,521,16],['J010',0,'right',620,382,906,205],
    ['MP011',1,'right',939,483,482,93]
   ]){
    const s=await scene(id),actor=s.actors[index];
    pin(actor,side,x,y);pin(actor,side+'Tip',u,v);
    if(id==='MP011'){
     const front=s.actors[0];
     pin(front,'right',319,481);pin(front,'rightTip',798,117);
     expect(C.actorDrawOrder(front,actor)>0&&front.right==='item/diamond_spear'&&actor.right==='item/netherite_spear','MP011 cyan foreground over violet');
    }
    if(id==='T012')expect(s.labels.some(d=>d.icon==='hardcore'&&d.rows===2),'T012 two rows of hardcore hearts');
    if(id==='J010')expect(s.labels.some(d=>d.icon==='gold_hardcore')&&actor.hands.right.forged,'J010 golden hardcore hearts and open trident');
    if(id==='P010')expect(actor.hands.right.lampLight>0&&actor.right==='item/lantern','P010 glass light');
   }
  }
  {
   const s=await scene('TB002'),hero=s.actors[0];
   const under=s.actors.filter(v=>v.layer2d==='under').map(v=>v.id);
   const jobs=C.coverJobs(s).map(j=>j.a.id);
   expect(under.length===10&&jobs.indexOf(hero.id)===10&&jobs.slice(0,10).every(id=>under.includes(id)),'TB002 podium and spectators');
   pin(hero,'right',462,339);pin(hero,'rightTip',342,428);
   const layers=C.drawCover(C.canvas(480,270),s,null,480).boxes.map(q=>q.uid);
   expect(layers.indexOf(s.labels[0].uid)===under.length&&layers[under.length+1]===hero.id,'TB002 platform occlusion and picking');
   const data=structuredClone(C.serialise(s,true));data.project.actors[1].layer2d='far';
   let accepted=false;try{await C.restore(data);accepted=true}catch{}
   expect(!accepted,'unknown 2D layer');
   const placed={sceneLens:{forward:38},layer2d:'front'},near={sceneLens:{forward:1},layer2d:'under'};
   expect(C.actorDrawOrder(placed,near)<0&&C.actorDrawOrder(near,placed)>0,'3D lens takes priority');
  }
  {
   const s=await scene('T001'),hero=s.actors[0];
   expect(C.coverJobs(s).at(-1).a.id===hero.id,'T001 center figure in front');
   pin(hero,'left',820,402);pin(hero,'leftTip',482,460);
  }
  {
   const s=await scene('MP032'),a=s.actors[0],j=C.actorAngles(a);
   expect(a.yaw>330&&a.yaw<360&&a.pitch<0&&j.head[1]<0&&!a.mirror,'MP032 front of chest, low lens, band visible');
   expect(a.right==='item/diamond_sword'&&a.left==='none'&&s.labels[0].rows===3,'MP032 right hand and three heart rows');
   pin(a,'right',501,626);pin(a,'rightTip',301,596);
   expect(s.labels[1].layerShadow&&s.labels[1].text==='20 Hearts','MP032 editable shadow title');
  }
  {
   const s=await scene('S034');
   expect(s.labels[0].inventory==='vault'&&s.labels[0].cols===10,'S034 inventory layout');
  }
  for(const [id,side,x,y] of [['T024','rightTip',342,401],['AC003','head',653,84],['T085','rightTip',411,497],['T094','rightTip',80,494],['T074','head',649,20]]){
   const s=await scene(id);pin(s.actors[0],side,x,y);
   if(id==='T085'){
    const b=s.actors[1];
    pin(b,'right',879,457,5);pin(b,'rightTip',1255,476,5);
    expect(b.capColor!==b.hatColor&&b.hands.right.forged&&b.right==='item/golden_sword','T085 two-tone cap and gilded sword');
    C.swapHands(b);expect(b.hands.left.forged&&b.left==='item/golden_sword','T085 gold blade follows the wrist swap');
    C.swapHands(b);pin(b,'rightTip',1255,476,5);
   }
  }
  {
   const s=await scene('F047'),[hero,...ranks]=s.actors;
   expect(ranks.length===24&&ranks.every(a=>a.armorOnly&&a.yaw===ranks[0].yaw),'F047 uniform direction, invisible squad');
   expect(!hero.armorOnly&&hero.left==='item/shield'&&hero.shieldPattern==='vanilla'&&hero.hands.left.brace,'F047 unmarked braced shield');
  }
  {
   const s=await scene('P001'),[a,b]=s.actors,army=C.formation(s.army);
   expect(a.yaw>45&&a.yaw<110&&b.yaw>250&&b.yaw<315,'P001 opposing players');
   pin(a,'rightTip',657,130);pin(b,'rightTip',622,120);
   expect(Math.hypot(...C.planMarks(a).rightTip.map((n,i)=>n-C.planMarks(b).rightTip[i]))<49,'P001 crossed foreground');
   expect(s.army.shape==='clash'&&new Set(army.map(v=>v.side)).size===2&&
    army.every(v=>v.side<0?v.direction>0&&v.direction<130:v.direction>230&&v.direction<360),'P001 two opposing sides');
  }
  for(const [id,style,side,hx,hy,cx,cy] of [
   ['DO005','glacier',0,794,442,424,481],
   ['DO017','hall',1,308,508,793,448]
  ]){
   const s=await scene(id),rasplin=s.actors[side],doly=s.actors[1-side];
   expect(s.duel.style===style&&s.duel.haze>0,id+' scene style');
   expect(rasplin.skin==='rasplin'&&rasplin.hands.right.crystal3d&&doly.skin==='doly',id+' correct sides');
   pin(rasplin,'right',cx,cy);pin(doly,'right',hx,hy);
   expect(s.labels.filter(x=>x.id==='floating-crystal'&&x.behind).length===6,id+' background crystals');
   expect(s.labels.slice(0,2).every((p,i)=>p.bind===s.actors[i].id&&C.planMarks(s.actors[i]).head[1]+p.y>52),id+' player name top inset');
  }
  {
   const s=await scene('T034'),[a,b]=s.actors;
   const block=s.labels.find(l=>l.id==='platform'),crystal=s.labels.find(l=>l.id==='floating-crystal');
   expect(block.block==='obsidian'&&Math.abs(block.x-crystal.x)<8&&block.y>crystal.y+156,'T034 floating over obsidian');
   pin(a,'rightTip',607,186);pin(b,'rightTip',932,74);pin(b,'left',1193,308);
   expect(b.shadowDrop>150&&a.shadowDrop===0&&b.left==='item/golden_apple','T034 grounded and airborne poses');
  }
  // Catch migrations affecting any of the remaining templates as well.
  for(const {id} of C.templateOptions)if(!checked.includes(id))await scene(id,true);
  expect(checked.length===C.templateOptions.length+C.splitStudies.length,'all editable templates and reference studies checked');
  return {checked,errors};
 });
 assert.deepEqual(result.errors,[]);
 console.log('Projection, equipment and roundtrip',result.checked.join(', '));
});
