'use strict';
const path=require('node:path');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F056');
 p.on('pageerror',e=>console.log(e.message));
 await p.evaluate(()=>A.openSplit());
 const props=p.locator('#properties');
 const act=(k,v)=>props.locator('[data-action="'+k+'"]'+(v?'[data-val="'+v+'"]':'')).first();
 const nav=async k=>{
  await act('split-jump',k).click();
  await p.waitForFunction(k=>{
   const el=document.querySelector('#properties'),jump=el.querySelector('.split-jump').getBoundingClientRect();
   const r=el.querySelector({line:'.split-rows',paint:'.split-paint',people:'.split-people'}[k]).getBoundingClientRect();
   return r.top>=jump.bottom-5&&r.top<el.getBoundingClientRect().bottom-80;
  },k,{timeout:5000});
 };
 assert.equal(await props.locator('.cut-picker button').count(),6);
 // 4K PNG overlays must cover the antialiasing gap in the masks even
 // where a lightning branch joins the top or bottom edge of the picture.
 const holes=await p.evaluate(()=>{
  const d=C.defaultDuel();C.setSplitCut(d,0,'bolt');
  const seam=C.splitLines(d)[0],out=[];
  for(const y of [0,720]){
   const x=C.seamX(seam,y),w=256,h=54;
   const tile=C.canvas(w,h),g=tile.getContext('2d');
   g.translate(w/2-x*3,y?h-2160:0);g.scale(3,3);
   for(const side of C.splitSides(d)){
    g.save();C.clipLane(g,d,side);g.fillRect(0,0,1280,720);g.restore();
   }
   C.paintSplitCut(g,seam);
   const px=g.getImageData(0,0,w,h).data;
   for(let k=3;k<px.length;k+=4)if(px[k]<254)out.push([y,k,px[k]]);
  }
  return out.length;
 });
 assert.equal(holes,0,'No uncovered edge pixels in 4K output');
 for(const name of ['solid','dark','duo','neon','curve','bolt']){
  await act('split-cut',name).click();
  assert.equal(await act('split-cut',name).getAttribute('aria-pressed'),'true');
  const settings=await p.evaluate(()=>{const d=A.s.duel;return [d.cut,d.railA,d.railB,d.width,d.line]});
  assert.equal(settings[0],name==='dark'?'solid':name);
  if(name==='solid'||name==='dark')assert.ok(!settings[1]&&!settings[2]);
 }
 await p.waitForTimeout(350);
 const samples=await props.locator('.cut-picker canvas').evaluateAll(all=>all.map(c=>c.toDataURL()));
 assert.equal(new Set(samples).size,6);assert.ok(samples.every(v=>v.length>1500));
 if(process.env.ATH_QA_DIR)await props.screenshot({path:path.join(process.env.ATH_QA_DIR,'cut-panel.png')});
 await shot(p,'cut-scene');
 await nav('people');await nav('paint');
 const demo=async(side,w,h,color)=>{
  const pic=await p.evaluate(([w,h,col])=>{
   const el=C.canvas(w,h),g=el.getContext('2d');g.fillStyle=col;g.fillRect(0,0,w,h);
   g.fillStyle='#eeeeee';g.fillRect(0,0,Math.floor(w/4),h);return el.toDataURL();
  },[w,h,color]);
  const choose=p.waitForEvent('filechooser');
  await act('pane-image',side).click();
  await (await choose).setFiles({name:side+'.png',mimeType:'image/png',buffer:Buffer.from(pic.split(',')[1],'base64')});
  await p.waitForFunction(s=>A.s.duel.panes?.[s]?.file,side);
 };
 await demo('left',203,444,'#ff0000');await act('pane-tab','right').click();
 await demo('right',833,226,'#0000ff');
 const test=await p.evaluate(async()=>{
  const d=A.s.duel;
  const bytes={ascii:'x'.repeat(5200),test:['猫✨\n',('中"+\\').repeat(2300)],object:{ok:null,b:false}};
  const asBytes=C.projectBytes(bytes)===new Blob([JSON.stringify(bytes)]).size;
  let refused=false;
  const prev=C.ensureProjectFits,raw=JSON.stringify(d);
  try{
   C.ensureProjectFits=()=>{throw Error('Test oversized project')};
   A.putSplitSource(d,'left',d.panes.right.file,'uncommitted');
  }catch(e){refused=e.message==='Test oversized project'}finally{C.ensureProjectFits=prev}
  const unchanged=raw===JSON.stringify(d);
  const pic=C.canvas(1280,720),g=pic.getContext('2d',{willReadFrequently:true});
  function probe(u){
   let ok=true;
   for(const [side,pane] of Object.entries(u.panes)){
    const img=C.images.get(pane.file),i=C.splitSides(u).indexOf(side);
    const [x,y,w,h]=C.duelCrop(u,i,pane,img),[a,b]=C.cutBounds(u,i);
    ok=ok&&x<=a+.01&&x+w>=b-.01&&y<=.01&&y+h>=719.99&&Math.abs(w/h-img.width/img.height)<.00001;
   }
   g.clearRect(0,0,1280,720);C.drawDuel(g,u);
   return [ok,pic.toDataURL()];
  }
  d.panes.right.zoom=199;d.panes.right.panX=-77;d.panes.left.panY=61;
  const [fit,img]=probe(d);
  const one=C.serialise(A.s,true),copy=await C.restore(structuredClone(one));
  const [fit2,img2]=probe(copy.duel);
  C.releaseDetached(copy);
  let same=true;
  for(const kind of ['curve','bolt','duo']){
   const a=structuredClone(d);C.setSplitCut(a,0,kind);if(kind!=='duo')a.swing=99;
   Object.assign(a,{center:50,angle:-25});Object.assign(a.panes.left,{panX:-100,zoom:125});a.panes.right.panX=-100;
   g.clearRect(0,0,1280,720);C.drawDuel(g,a);
   const pixels=g.getImageData(0,0,1280,720).data;
   for(let y=1;y<720;y+=3){
    const x=C.seamX(a,y+.5),dx=Math.floor(x);
    for(const offset of [-19,19]){
     const n=(1280*y+dx+offset)*4;
     same=same&&pixels[n+(offset<0?0:2)]>248&&pixels[n+3]>249&&C.laneAt(a,dx+offset,y)===(offset<0?'left':'right');
    }
   }
  }
  return [asBytes,refused,unchanged,fit,fit2,img===img2,same];
 });
 assert.deepEqual(test,test.map(()=>true));
 await nav('line');
 const state=await p.evaluate(()=>{
  const d=A.s.duel,ids=Object.values(d.panes).map(p=>p.file);
  const step=()=>C.validateScene(A.s);
  for(let i=2;i<C.splitLimit;i++){A.duelActions['split-add']();step()}
  const rng=C.random(13235),n=C.splitLines(d).length;
  for(let i=0;i<n;i++)C.setSplitCut(d,i,i%2?'bolt':'curve');
  C.spaceSplits(d);step();
  for(let j=0;j<110;j++){
   const i=Math.floor(rng()*n);
   C.moveSplit(d,i,'center',rng()*100);
   C.moveSplit(d,i,'angle',rng()*80-40);
   C.moveSplit(d,i,'swing',rng()*100);step();
  }
  const boundaries=C.splitOverlap(d);
  while(d.dividers?.length){
   A.chooseSplit(Math.floor(rng()*(d.dividers.length+1)));A.duelActions['split-remove']();step();
  }
  return [boundaries,ids.every((v,i)=>v===d.panes[i?'right':'left'].file)];
 });
 assert.deepEqual(state,[false,true]);
 console.log('All six cut previews, panel navigation, image upload, exact fit, overlap guards, pane remapping and save preflight passed.');
});
