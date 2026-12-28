const fs=require('node:fs'),root=process.env.ATHUMBNAIL_MESH_QA+'/fixtures/';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await p.addInitScript(()=>{Element.prototype.requestPointerLock=()=>Promise.reject(Error('disabled'))});
 p.on('pageerror',e=>console.log(e.message.slice(0,130)));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,130))});
 await open('F031');
 const files=Object.fromEntries(fs.readdirSync(root).map(f=>[f,fs.readFileSync(root+f).toString('base64')]));
 await p.evaluate(async files=>{
  const get=s=>document.querySelector(s),wait=async f=>{for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error('Timeout '+String(f)+' '+get('#modal').textContent.slice(0,160))};
  const fs=Object.entries(files).map(([n,data])=>new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],n,{type:n.endsWith('png')?'image/png':'application/octet-stream'}));
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  const actor=A.s.actors[0]; A.selectObject(actor.id);actor.childModel=true;
  A.run('pose-studio');
  await wait(()=>get('#mode-bbs')); get('#mode-bbs').click();
  check(get('#mode-bbs').getAttribute('aria-pressed')==='true','BBS');
  get('#mode-atn').click();A.close();
  check(fs.filter(C.modelFile).length===6,'Run mesh-fixtures.py first');
  for(const file of fs.filter(C.modelFile)){
   await A.openBlockbench([file,...fs.filter(x=>!C.modelFile(x))]);
   await wait(()=>get('#bb-add')&&!get('#bb-add').disabled);
   const canvas=get('#bb-preview'),pixels=C.readPixels(canvas).p;
   check(pixels.some((x,i)=>i%4===3&&x>20),'invisible '+file.name);
   check(get('#bb-tiles').children.length>0,'no materials');
   const n=A.s.labels.length; get('#bb-add').click();await wait(()=>A.s.labels.length===n+1);
   const chosen=A.selected().obj;
   check(chosen.cuboids.triangles.length===24&&chosen.cuboids.surfaces.length===2,file.name);
  }
  A.selectObject(actor.id);
  await A.openBlockbench([fs.find(f=>f.name==='sample.glb')],'right');await wait(()=>get('#bb-add')&&!get('#bb-add').disabled);
  get('#bb-use').value='right';get('#bb-add').click();await wait(()=>!!actor.hands?.right?.cuboids?.bb);
  const copy=await C.restore(C.serialise(A.s,true));C.validateScene(copy);await C.prepareActors(copy);
  check(copy.actors[0].childModel&&copy.actors[0].hands.right.cuboids.triangles.length===24,'child/hand');
  const models=copy.labels.filter(l=>l.cuboids?.bb);check(models.length>=6,'lost layers');
  for(const label of models){
   const pixels=C.readPixels(C.atlasImage(label,180)).p;
   check(pixels.some((x,i)=>i%4===3&&x>20),'invisible in project');
  }
  let rejected=0;
  for(const [name,data] of [['bad.glb','oops'],['bad.blend',''],['bad.gltf','{"asset":{"version":"2.0"},"nodes":[{"mesh":0}],"scenes":[{"nodes":[0]}],"meshes":[{"primitives":[{"attributes":{"POSITION":0}}]}],"buffers":[{"byteLength":36,"uri":"https://invalid.example.test/remote.bin"}],"bufferViews":[{"buffer":0,"byteLength":36}],"accessors":[{"bufferView":0,"componentType":5126,"count":3,"type":"VEC3"}]}']]){
   try{await C.readMeshModel(new File([data],name))}catch{rejected++}
  }
  check(rejected===3,'invalid input');
 },files);
 console.log('PASS models · preview, add, restore & rasterize, Kid, handheld, BBS, malformed/remote');
});