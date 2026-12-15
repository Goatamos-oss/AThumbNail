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
    const data=C.serialise(s,true);Object.assign(data.project.army,patch);
    let accepted=false;try{await C.restore(data);accepted=true}catch{}
    expect(!accepted,'invalid crowd field '+JSON.stringify(patch));
   }
  }
  return {checked,errors};
 });
 assert.deepEqual(result.errors,[]);
 console.log('Projection, equipment and roundtrip',result.checked.join(', '));
});
