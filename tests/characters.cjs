'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await open('F001');
 const get=()=>p.evaluate(()=>structuredClone(A.actor()));
 const saved=await p.evaluate(async()=>{
  let actors=0,privateActors=0;
  for(const o of C.templateOptions){
   const scene=await C.openTemplate(o.id);
   try{
    for(const a of scene.actors){
     const source=C.captureCharacter({...a,player:'private-player'},a.name);
     if(Object.keys(source.files||{}).length||[a.left,a.right,a.headItem?.key].some(k=>C.isLocalModel(k))){
      let blocked=false;
      try{C.publicCharacter(source)}catch(e){blocked=/PNG/.test(e.message)}
      if(!blocked)throw Error(o.id+' private character published');
      privateActors++;
     }else{
      const data=C.publicCharacter(source);
      if(JSON.stringify(data).includes('private-player')||data.files||data.look.angles||data.look.x)throw Error(o.id+' extra fields');
     }
     actors++;
    }
   }finally{C.releaseDetached(scene)}
  }
  if(!privateActors||actors===privateActors)throw Error('Expected both built-in and personal skins');
  const a=A.actor(),canvas=document.createElement('canvas'),g=canvas.getContext('2d');
  const solid=async(role,w,h,color)=>{canvas.width=w;canvas.height=h;g.fillStyle=color;g.fillRect(0,0,w,h);return C.registerImage(canvas.toDataURL(),role)};
  const skin=await solid('skin',64,64,'#015826'),item=await solid('item',16,16,'#c5893c'),armor=await solid('armor',64,32,'#72b7f1'),cape=await solid('cape',64,32,'#ce4c36');
  A.change(()=>{
   Object.assign(a,{skin,player:'private-name',cape,trimColor:'lapis'});
   a.trims.legs={trim:'inherit',trimColor:'emerald',glint:'on'};
   C.equipHand(a,'right',item);Object.assign(a.hands.right,{pitch:33.5,x:2,auto:false});
   a.armor.chest=armor;
  });
  let rejected=false;
  try{C.publicCharacter(C.captureCharacter(a,'Private'))}catch(e){rejected=/PNG/.test(e.message)}
  return {actors,rejected,skin,item,armor,cape};
 });
 assert.ok(saved.actors>70);assert.ok(saved.rejected);
 await click('skin');await click('save-character');
 await p.fill('#closet-name','青金石套装');await p.click('#closet-confirm');
 await p.locator('#closet-wear:enabled').waitFor();assert.equal(await p.locator('#closet-share').count(),0);
 const [card]=await p.evaluate(()=>C.myCharacters.list());assert.equal(card.name,'青金石套装');
 assert.equal(card.personal,true);
 await open('T005');
 const base=await get();
 const library=async()=>{await click('skin');await click('closet');await p.locator('#closet-wear:enabled').waitFor()};
 const applied=async()=>{await p.locator('#modal').waitFor({state:'hidden'});await p.locator('#busy').waitFor({state:'hidden'})};
 await library();await p.fill('#closet-search','xxx');assert.ok(await p.isDisabled('#closet-wear'));
 await p.fill('#closet-search','青金');await p.selectOption('#closet-part','armor');await p.click('#closet-wear');await applied();
 const equipped=await get();
 for(const k of ['pose','angles','skin','left','right','yaw','x','y','hands'])assert.deepEqual(equipped[k],base[k],k);
 assert.equal(equipped.trimColor,'lapis');assert.equal(equipped.trims.legs.trimColor,'emerald');
 assert.ok(equipped.armor.chest.startsWith('file-'));assert.notEqual(equipped.armor.chest,saved.armor);
 await library();await p.click('#closet-wear');await applied();
 const whole=await get();
 for(const k of ['pose','angles','size','yaw','x','y','mask','id','rotation','name'])assert.deepEqual(whole[k],base[k],k);
 assert.equal(whole.player,'private-name');assert.equal(whole.hands.right.pitch,33.5);assert.equal(whole.hands.right.x,2);
 assert.equal(await p.evaluate(()=>Object.keys(C.serialise(A.s).files).length),4);
 await library();await p.click('#closet-new');await applied();
 assert.equal(await p.evaluate(()=>A.s.actors.length),3);assert.equal((await get()).name,card.name);
 await click('save-character');await p.fill('#closet-name','另存为队员');await p.click('#closet-confirm');
 await p.locator('#closet-wear:enabled').waitFor();await shot(p,'closet-check');
 await p.click('#closet-delete');await p.click('#closet-drop');await p.locator('#closet-wear:enabled').waitFor();
 assert.equal((await p.evaluate(()=>C.myCharacters.list())).length,1);
 const count=await p.evaluate(async()=>{
  const project=C.serialise(A.s),loaded=await C.restore(project);
  const result=Object.keys(C.serialise(loaded).files).length;C.releaseDetached(loaded);return result;
 });
 assert.equal(count,8);
 console.log('PASS character library: '+saved.actors+' template actors, local image retention, privacy checks, parts, team, reload');
});
