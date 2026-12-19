'use strict';
const path=require('node:path');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 await open('T005');
 const file=async(kind,name)=>{
  const chooser=p.waitForEvent('filechooser');
  await p.evaluate(key=>A.run(key),kind);
  await (await chooser).setFiles(path.join(__dirname,'../site/art',name+'.webp'));
 };
 await file('image-label','ice-rush');
 const button=(key,val='')=>p.locator('#properties [data-action="'+key+'"][data-val="'+val+'"]');
 const inspect=()=>p.evaluate(()=>A.selected().obj.picture);
 await button('picture-style','card').waitFor();
 assert.equal(await inspect(),undefined);
 await button('picture-style','card').click();
 const card=await inspect();assert.equal(card.radius,8);assert.equal(card.shadow,66);
 await p.evaluate(()=>A.change(()=>{const d=A.selected().obj;Object.assign(d,{x:354,y:491,width:563})}));
 await p.waitForTimeout(350);await shot(p,'picture-card');
 const check=await p.evaluate(()=>{
  const d=A.selected().obj,im=C.images.get(d.file),c=C.canvas(1280,720),g=c.getContext('2d');
  const b=C.paintLabel(g,d);
  const grid=C.labelPNG(d,720);
  const aa=(x,y)=>grid.getContext('2d').getImageData(x,y,1,1).data[3];
  const info=C.labelImage(d,550),second=C.labelImage({...d,picture:{...d.picture,shadow:0,dx:10}},550);
  return [C.pickAt([b],b.x,b.y)?.uid===d.uid,!C.pickAt([b],b.x-b.w/2+1,b.y-b.h/2+1),
   aa(0,0),aa((grid.width>>1),(grid.height>>1)+Math.ceil(360*im.height/im.width)+8)>0,
   grid.width>720,info===second,im!==info];
 });
 assert.deepEqual(check,[true,true,0,true,true,true,true]);
 await button('picture-crop').click();
 await p.selectOption('[data-photo=ratio]','1:1');
 const view=p.locator('#crop-frame');
 await p.waitForFunction(()=>Math.abs(document.querySelector('#crop-frame').clientWidth-document.querySelector('#crop-frame').clientHeight)<2);
 const frame=await view.boundingBox(),x=frame.x+frame.width*.52,y=frame.y+frame.height*.4;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+58,y,{steps:6});await p.mouse.up();
 await p.mouse.wheel(0,-130);await p.waitForFunction(()=>+document.querySelector('#picture-crop [data-photo=zoom]').value>100);
 await shot(p,'picture-pan');await p.click('#crop-apply');
 const changed=await inspect();assert(changed.panX>0);assert.equal(changed.ratio,'1:1');assert.equal(changed.zoom,105);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.selected().obj.picture?.ratio==='source');
 assert.deepEqual(await inspect(),card);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.selected().obj.picture?.ratio==='1:1');
 assert.deepEqual(await inspect(),changed);
 await button('picture-crop').click();await p.selectOption('[data-photo=ratio]','9:16');
 await p.keyboard.press('Escape');await p.locator('#picture-crop').waitFor({state:'detached'});assert.deepEqual(await inspect(),changed);
 const input=async(key,v)=>{
  const loc=p.locator('#properties input[type=number][data-field="o.picture.'+key+'"]');await loc.fill(String(v));await loc.press('Enter');await p.keyboard.press('Tab');
 };
 await input('radius',17);await input('border',2.2);
 await p.click('#properties details[data-id="图片调色"] > summary');
 await button('picture-grade','mono').click();await input('brightness',15);
 const prev=await inspect();assert.equal(prev.radius,17);assert.equal(prev.saturation,-100);assert.equal(prev.brightness,15);
 const orig=await p.evaluate(()=>A.selected().obj.file);
 await file('picture-replace','solstice-cover');
 await p.waitForFunction(k=>A.selected().obj.file!==k,orig);
 assert.deepEqual(await inspect(),prev);
 const matrix=await p.evaluate(async()=>{
  const P=C.pictures,d=A.selected().obj,style=d.picture;
  const result=[];
  C.validateScene(A.s);
  const save=C.serialise(A.s,true),round=await C.restore(JSON.parse(JSON.stringify(save)));
  const fresh=round.labels.find(x=>x.uid===d.uid);
  result.push(JSON.stringify(fresh.picture)===JSON.stringify(style));
  const invalid=[{ratio:'unbounded'},{shadow:120},{border:-.01},{zoom:1e8},{dx:null},{tintColor:'black'},{blend:'copy'},{flipY:0},{fakeFlag:true}];
  result.push(invalid.every(props=>{const scene=structuredClone(A.s);scene.labels.find(l=>l.uid===d.uid).picture=props;try{C.validateScene(scene)}catch{return true}return false}));
  const shades=new Set();
  for(const id of Object.keys(P.styles))for(const ratio of Object.keys(P.choices.ratio)){
   const picture=P.style(P.settings(d),id);picture.ratio=ratio;
   const target=C.labelImage({...d,picture},260);shades.add(target.height);
   if(!target.getContext('2d').getImageData(target.width/2,target.height/2,1,1).data[3])throw Error('image vanished: '+ratio);
  }
  result.push(shades.size>=6);
  const gray=C.labelImage(d,204).getContext('2d').getImageData(102,102,1,1).data;
  result.push(Math.max(...gray.slice(0,3))-Math.min(...gray.slice(0,3))<=2);
  for(const blend of Object.keys(P.choices.blend)){
   const g=C.canvas(420,270).getContext('2d');g.fillStyle='#995091';g.fillRect(0,0,420,270);
   const v={...d,width:200,x:210,y:130,picture:{...style,blend,ratio:'16:9',blur:.4,flipY:true}};
   C.paintLabel(g,v);if(g.globalCompositeOperation!=='source-over')throw Error('leaked blend mode');
  }
  const w=C.labelPNG({...d,angle:37,width:765,picture:{...style,ratio:'9:16',shadow:78}},2304);
  result.push(w.width<=4051&&w.height<=4051);
  return result;
 });
 assert.deepEqual(matrix,[true,true,true,true,true]);
 await button('picture-reset','all').click();assert.equal(await inspect(),undefined);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.selected().obj.picture?.radius===17);
 await p.evaluate(()=>A.run('picture-tools'));await button('picture-style','avatar').click();
 const avatar=await inspect();assert.equal(avatar.radius,50);assert.equal(avatar.ratio,'1:1');
 await p.evaluate(async()=>{
  A.s.platformRatio='9:16';A.s.cropPosition=91;
  const dt=new DataTransfer(),c=C.canvas(640,360);
  c.getContext('2d').drawImage(C.images.get(A.selected().obj.file),0,0,640,360);
  dt.items.add(new File([await new Promise(r=>c.toBlob(r))],'image.png',{type:'image/png'}));
  document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,cancelable:true,bubbles:true}));
 });
 await p.click('[data-action=apply-drop][data-val=card]');
 await p.waitForFunction(()=>A.selected().obj.picture?.radius===8);
 assert.equal(await p.evaluate(()=>{
  const frame=C.platformBounds(A.s),d=A.selected().obj;
  return d.x-d.width/2>frame.x&&d.x+d.width/2<frame.x+frame.width&&d.y>360&&d.picture.shadow>0;
 }),true);
 console.log('PASS image layer · drag crop, cancel, undo, radius hit test, PNG shadow, grades, blends, replace, validation and restore');
});
