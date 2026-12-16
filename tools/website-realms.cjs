'use strict';
// Generate only final composed renders from the two built-in examples.
// Keep the lens, poses, render style and material pack fixed across skies.
const fs=require('node:fs'),path=require('node:path');
require('../tests/editor-page.cjs')(async({p,open,assert})=>{
 p.setDefaultTimeout(42000);
 const folder=path.resolve(__dirname,'../site/realms');
 fs.mkdirSync(folder,{recursive:true});
 const ready=()=>p.waitForFunction(()=>{
  const f=A.space;
  return f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)&&!f.frame.live;
 });
 for(const id of ['void-crossing','ember-ridge']){
  await open('');
  await p.evaluate(()=>{A.close();A.run('new-document')});
  await p.click('[data-action=begin-3d]');await p.click('[data-action=world-group][data-val=examples]');
  await p.click('[data-action=choose-world][data-val="'+id+'"]');
  await ready();
  const view=()=>p.evaluate(()=>JSON.stringify(A.space.frame.cam));
  const baseline=await view(),hashes=new Set();
  for(const dimension of ['overworld','nether','end']){
   await p.selectOption('#realm-select',dimension);await ready();
   assert.equal(await view(),baseline);
   const result=await p.evaluate(()=>{
    const f=A.space,{cam,light,lamp}=f.frame;
    const quality=C.finalizeDepth(C.rayImage(f.data.world,cam,1280,{...light,captureDepth:true}));
    const output=C.renderStands(f,quality,cam,light,lamp);
    return [C.environmentRealm(f),output.toDataURL('image/webp',.925)];
   });
   assert.equal(result[0],dimension);assert.match(result[1],/^data:image\/webp;/);
   const file=id+'-'+dimension+'.webp',webp=Buffer.from(result[1].split(',')[1],'base64');
   hashes.add(require('node:crypto').createHash('sha256').update(webp).digest('hex'));
   fs.writeFileSync(path.join(folder,file),webp);
   console.log(file,webp.length);
  }
  assert.equal(hashes.size,3);
 }
});
