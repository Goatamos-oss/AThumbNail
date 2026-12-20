'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 const press=k=>p.locator('[data-action="'+k+'"]:visible').first().click();
 const data=await p.evaluate(async()=>{
  const sides=['north','south','east','west','up','down'];
  const file=j=>new File([typeof j==='string'?j:JSON.stringify(j)],'sample.bbmodel');
  const pic=C.canvas(16,16),g=pic.getContext('2d');
  g.fillStyle='#ee2244';g.fillRect(0,0,16,16);g.fillStyle='#3399cc';g.fillRect(0,8,16,8);
  const cube=(id,x,y=0)=>({uuid:id,from:[x,y,0],to:[x+2,y+2,2],origin:[x,y,0],
   faces:Object.fromEntries(sides.map(k=>[k,{texture:0,uv:[0,0,16,8],rotation:k==='up'?90:0}]))});
  const doc={meta:{format_version:'4.9'},resolution:{width:16,height:16},
   textures:[{uuid:'red',id:'0',source:pic.toDataURL(),name:'Brick.png'}],
   elements:[cube('A',0),cube('B',4),{...cube('C',0,12),visibility:false}],
   outliner:['A',{uuid:'g',origin:[1,1,1],rotation:[0,0,90],children:[{uuid:'h',origin:[5,1,1],rotation:[0,0,10],children:['B']}]},'C']};
  const read=v=>C.readBlockbench(file(v));
  const pack=await read(doc),asset=C.blockbenchAsset(pack),b=asset.cuboids.blocks;
  const bb5=structuredClone(doc);
  bb5.meta.format_version='5.0';
  const parent=bb5.outliner[1],nested=parent.children[0];
  bb5.groups=[{...parent,children:undefined},{...nested,children:undefined}];
  bb5.outliner[1]={uuid:'g',children:[{uuid:'h',children:['B']}]};
  bb5.animations=[{length:1,animators:{h:{keyframes:[0,1].map(time=>({time,channel:'rotation',data_points:[{z:String(time*40)}]}))}}}];
  const modern=await read(bb5),pose=C.blockbenchAsset(modern,{clip:0,time:.5});
  // Build a legacy <lz> record independently, including a back-reference,
  // a two-byte length marker and a multi-byte name.
  const legacy=(doc,pad)=>{
   const v=JSON.stringify({...doc,sample:'ABCDABCD方块'}).concat(pad);
   const bytes=[...new TextEncoder().encode(v)];
   bytes.splice(v.indexOf('ABCDABCD')+4,4,0xc4,4);
   const bits=bytes.map(x=>x.toString(2).padStart(8,'0')).join('')+(bytes.length%2?'00000000':'');
   return '<lz>'+bits.match(/.{1,15}/g).map(chunk=>String.fromCharCode(parseInt(chunk.padEnd(15,'0'),2)||0x8002)).join('')+String.fromCharCode(0x8000+bytes.length%2);
  };
  const flags=[];
  for(const pad of ['',' ']){
   const old=C.blockbenchAsset(await read(legacy(doc,pad)));
   flags.push(JSON.stringify(old.cuboids)===JSON.stringify(asset.cuboids));
  }
  const pet=structuredClone(bb5);
  pet.meta.model_format='modded_entity';pet.elements[0].faces.south.texture=false;
  const entity=await read(pet);
  flags.push(entity.front===180&&entity.slots.length===1&&C.blockbenchAsset(entity).cuboids.front===180);
  for(const alter of [
   o=>o.outliner.push('B'),o=>o.outliner[1].children.push({uuid:'g',children:[]}),
   o=>o.elements[0].from=[0,2],o=>o.elements[0].faces.north.rotation=40,
   o=>o.elements.splice(0),o=>o.elements[0].rotation=[0,0,'run()'],
   o=>o.outliner=[Array.from({length:55}).reduce(p=>({children:[p]}),'A'),'B','C'],
   o=>o.meta.format_version='8.0'
  ]){
   const o=structuredClone(doc);alter(o);
   try{C.blockbenchAsset(await read(o));flags.push(false)}catch{flags.push(true)}
  }
  const ext=structuredClone(doc);
  Object.assign(ext.textures[0],{name:'Leaf.png',source:'https://example.invalid/NO_FETCH.png',path:'C:/secret/Leaf.png'});
  const noTex=await read(ext);
  const extra=new File([await C.toBlob(pic)],'leaf.PNG',{type:'image/png'});
  const withTex=await C.readBlockbench(file(ext),[extra]),extAsset=C.blockbenchAsset(withTex);
  const mesh=structuredClone(doc);
  mesh.outliner=['mesh'];mesh.elements=[{type:'mesh',uuid:'mesh',origin:[2,5,0],vertices:{a:[-3,2,0],b:[3,2,0],c:[3,-2,0],d:[-3,-2,0]},
   faces:{front:{texture:'red',vertices:['a','b','c','d'],uv:{a:[0,0],b:[16,0],c:[16,16],d:[0,16]}}}}];
  const m=C.blockbenchAsset(await read(mesh)),mid=await C.registerImage(m.image.toDataURL(),'item');
  const label=C.labelLayer('atlas-model',{file:mid,cuboids:m.cuboids,modelYaw:0,modelPitch:0});
  const raster=C.atlasImage(label,212),pixels=C.readPixels(raster).p;
  let red=0,blue=0;
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>100){
   if(pixels[i]>pixels[i+2])red++;else blue++;
  }
  C.discardImage(mid);
  const invalid=structuredClone(m.cuboids);
  invalid.triangles[0][15]=9;
  try{C.checkGeometry(invalid);flags.push(false)}catch{flags.push(true)}
  const box=structuredClone(doc);
  box.elements=[{...cube('A',0),uv_offset:[0,0],box_uv:true,mirror_uv:true}];box.outliner=['A'];
  box.elements[0].faces.north.texture=null;
  const bb=C.blockbenchAsset(await read(box)).cuboids.blocks[0];
  const desk=C.creatorDeskModel(false),a=C.blockbenchAsset(await C.readBlockbench(desk));
  return {same:JSON.stringify(asset.cuboids)===JSON.stringify(C.blockbenchAsset(modern).cuboids),
   hidden:C.blockbenchAsset(pack,{includeHidden:true}).cuboids.blocks.length,visible:b.length,angle:b[1][2][2],
   y:b[1][3][1]-b[0][3][1],x:b[1][3][0]-b[0][3][0],frame:pose.cuboids.blocks[1][2][2],flags,
   missing:noTex.slots[0].missing,matched:!withTex.slots[0].missing,private:!JSON.stringify(extAsset.cuboids).includes('secret'),
   mesh:m.cuboids.triangles.length,red,blue,box:bb[5]===null&&bb[6][2]<bb[6][0],desk:a.cuboids.blocks.length,textureCount:a.cuboids.surfaces.length};
 });
 assert.ok(data.same&&data.box&&data.flags.every(Boolean));
 assert.equal(data.angle,100);assert.equal(data.frame,120);
 assert.ok(Math.abs(data.x)<.001&&data.y>5);
 assert.equal(data.hidden,3);assert.equal(data.visible,2);
 assert.ok(data.missing&&data.matched&&data.private);
 assert.equal(data.mesh,2);assert.ok(data.red>150&&data.blue>150);
 assert.ok(data.desk>70&&data.textureCount>=5);
 const pick=async action=>{
  const event=p.waitForEvent('filechooser');await action();
  return await event;
 };
 const sample=async()=>{
  await p.evaluate(()=>A.run('mod-library'));
  await press('bb-example');await p.waitForSelector('#bb-add:enabled');
 };
 await sample();await shot(p,'bb-dialog');
 assert.ok(await p.locator('#bb-tiles input').first().isChecked());
 await p.click('#bb-add');await p.waitForFunction(()=>A.selected().obj.cuboids?.bb===1);
 const old=await p.evaluate(()=>A.selected().obj.file);
 await press('bb-materials');
 const index=await p.evaluate(()=>A.selected().obj.cuboids.surfaces.findIndex(x=>x.lit));
 const fc=await pick(()=>p.locator('#bb-tiles .bb-map').nth(index).click());
 const png=await p.evaluate(()=>{
  const c=C.canvas(128,72),g=c.getContext('2d');g.fillStyle='#aabbcc';g.fillRect(0,0,c.width,c.height);
  return c.toDataURL().split(',')[1];
 });
 await fc.setFiles({name:'screen.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await p.waitForSelector('#bb-add:enabled');await p.click('#bb-add');
 await p.waitForFunction(id=>!document.getElementById('modal').open&&A.selected().obj.file!==id,old);
 const result=await p.evaluate(async(old)=>{
  const d=A.selected().obj,m=C.atlasPixels(C.images.get(d.file)),u=C.atlasPixels(C.images.get(old));
  const same=d.cuboids.surfaces.filter(s=>!s.lit).every(({rect:[x,y]})=>{
   const k=(y*m.width+x)*4;return m.p.slice(k,k+4).every((n,i)=>u.p[k+i]===n);
  });
  const w=C.serialise(A.s,true),copy=await C.restore(w);C.validateScene(copy);await C.prepareActors(copy);
  const label=copy.labels.find(l=>l.uid===d.uid),ok=label.cuboids.bb===1&&C.atlasImage(label,176).width>0;
  C.releaseDetached(copy);
  return {ok,same,color:[...m.p.slice(0,3)],uid:d.uid};
 },old);
 assert.ok(result.ok&&result.same);assert.deepEqual(result.color,[170,187,204]);
 await p.keyboard.press('Control+z');await p.waitForFunction(id=>A.s.labels.some(l=>l.file===id),old);
 await sample();await p.selectOption('#bb-use','left');await p.click('#bb-add');
 await p.waitForFunction(()=>A.actor().hands.left.cuboids?.bb===1);
 await p.click('#desk-more');await press('new-document');await press('begin-3d');
 await p.click('[data-action="choose-world"][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 await p.evaluate(()=>{
  const dt=new DataTransfer();dt.items.add(C.creatorDeskModel());
  document.getElementById('worldview').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
 });
 await p.click('#bb-add:enabled');await p.waitForFunction(()=>A.space?.draft.labels.some(l=>l.cuboids?.bb));
 const view=await p.locator('#worldview').boundingBox();
 await p.mouse.click(view.x+view.width*.72,view.y+view.height*.8);
 await p.waitForFunction(()=>A.space?.stands.length===2&&A.space.hitBoxes.length===2);
 await press('bb-materials');await p.waitForSelector('#bb-add:enabled');await p.click('#modal-actions [data-action=close]');
 await shot(p,'bb-3d');
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const scene=await p.evaluate(async()=>{
  const saved=C.serialise(A.s,true),s=await C.restore(saved);await C.prepareActors(s);
  const a=C.sceneActors(s).find(a=>a.modelOnly),rig=C.navigationModel(a);
  const screen=rig.faces.filter(f=>f.luminous&&f.bb);
  const original=C.mobShotPoints({...a,pitch:0,yaw:0});
  const still=[30,60,145,240].every(yaw=>{
   const v=C.mobShotPoints({...a,pitch:0,yaw});
   return v.every(([x,y,z],i)=>Math.abs(Math.hypot(x,z)-Math.hypot(original[i][0],original[i][2]))<.0001);
  });
  const cover=C.exportCanvas(s,await C.loadBackdrop(s),1280);
  C.releaseDetached(s);return [screen.length,still,cover.width];
 });
 assert.deepEqual(scene,[1,true,1280]);
 await p.setViewportSize({width:390,height:735});
 await p.evaluate(()=>A.run('bb-example'));await p.waitForSelector('#bb-add:enabled');
 await shot(p,'bb-phone');
 const fits=await p.evaluate(()=>['bb-add','bb-use','bb-browser','bb-tiles'].map(id=>{
  const el=document.getElementById(id),r=el.getBoundingClientRect();
  return r.left>=0&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1;
 }));
 assert.ok(fits.every(Boolean),JSON.stringify(fits));
 console.log('PASS Blockbench 4/5 · groups, UV, animations, triangles, external textures, 2D, hands, replacement, undo, 3D, orbit and saved output');
});
