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
  async function scene(id){
   const s=C.template(id);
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
   const s=await scene('T031'),[a,b]=s.actors;
   pin(a,'head',231,59);pin(b,'head',1061,48);
   pin(a,'right',437,447);pin(b,'left',857,447);
   pin(a,'rightTip',575,258);pin(b,'leftTip',705,259);
   expect([a,b].every(d=>d.slim&&d.hands.left.armWidth===100&&d.hands.right.armWidth===100),'T031 narrow arms');
   expect(a.pitch>22&&b.pitch>22&&a.yaw<180&&b.yaw>180,'T031 rear, high camera');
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
   pin(a,'rightTip',669,288,12);pin(b,'rightTip',703,225);pin(b,'left',750,503);
   const [x,y]=C.planMarks(a).rightTip;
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
    const opts={...d,style},hash=render(opts);
    expect(hash&&hash===render(opts),'repeatable split style '+style);seen.add(hash);
    expect(render({...opts,paintBackground:false})===0,'retain chosen background '+style);
   }
   expect(seen.size===5,'five split styles');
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
  }
  {
   const s=await scene('T016'),[a,b]=s.actors;
   expect(b.left==='item/golden_axe'&&b.right==='item/netherite_axe','T016 both axes');
   expect(s.actors.every(a=>a.cape==='solid'&&a.capeCurve>60&&a.pose==='run'),'T016 both walking with capes');
   pin(a,'left',502,632);pin(b,'leftTip',918,487);pin(b,'rightTip',724,651);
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
  }
  {
   const s=await scene('T028'),[a,b]=s.actors;
   pin(a,'right',507,293);pin(a,'rightTip',633,39);pin(b,'right',842,181);pin(b,'rightTip',743,37);
   expect(a.helmetBand&&a.angles.rl[0]>0&&a.angles.ll[0]<0&&b.angles.ll[0]<0&&b.angles.rl[0]>0,'T028 stride and band');
   C.setSkin(a,{skin:'alex',slim:true});
   expect(!a.helmetBand&&a.headOverlay==='skin'&&!a.uniform,'reset skin accessories');
  }
  {
   const s=await scene('T007'),[f,,,fallen]=s.actors;
   expect(f.left==='item/netherite_spear'&&fallen.pose==='prone','T007 sprint and fallen player');
   expect(s.labels.filter(d=>d.id==='hardcore').length===3,'T007 three hardcore hearts');
   pin(f,'left',999,351);pin(f,'leftTip',1180,460);pin(fallen,'head',274,427);
  }
  return {checked,errors};
 });
 assert.deepEqual(result.errors,[]);
 console.log('Projection, equipment and roundtrip',result.checked.join(', '));
});
