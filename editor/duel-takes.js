/* A take can be edited without replacing the active cover, project link,
   resource pack or recovery slot. ZIP handles are only kept in memory. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app;
const zips=new WeakMap();
const caption=side=>side==='left'?'左屏':side==='right'?'右屏':'第 '+(1+Number(side.slice(4)))+' 屏';
// Project the very same clip into the untrimmed 16:9 camera display.
A.showSplitGuide=d=>{
 const u=A.s.duel,side=d.intent.splitSide,i=C.splitSides(u).indexOf(side);
 const guide=C.canvas(1280,720),parent=A.$('worldview').parentNode;
 guide.className='split-guide';guide.setAttribute('aria-hidden','true');
 const g=guide.getContext('2d');
 const [x,y,w,h]=C.duelCrop(u,i,d.intent.splitReframe&&u.panes?.[side]||{},guide);
 g.fillStyle='#04081596';g.fillRect(0,0,1280,720);
 g.scale(1280/w,720/h);g.translate(-x,-y);
 g.save();C.clipLane(g,u,side);
 g.clearRect(0,0,1280,720);g.restore();
 g.lineWidth=1.75*w/1280;g.strokeStyle='#ffffffbc';g.setLineDash([7,4]);
 for(const edge of [0,1]){
  g.beginPath();
  for(let j=0;j<=720;j+=10)g.lineTo(C.sideBounds(u,i,j)[edge],j);
  g.stroke();
 }
 const tag=document.createElement('button');
 tag.className='split-preview';tag.type='button';tag.textContent=caption(side)+' · 取景范围';
 tag.setAttribute('aria-pressed','true');tag.title='切换分屏取景辅助线，导出时不显示';
 tag.onclick=()=>{guide.hidden=!guide.hidden;tag.setAttribute('aria-pressed',String(!guide.hidden))};
 parent.append(guide,tag);
};
function intent(side){
 return {splitSide:side,splitName:caption(side),pane:'camera',draft:C.emptyProject(false)};
}
A.newSplitScene=(side,id)=>{
 const opt=intent(side);
 if(id)return A.viewActions['scene-view'](id,null,opt);
 return A.chooseSplitScene(opt);
};
A.editSplitScene=async side=>{
 const p=A.s.duel.panes[side],take=C.splitTake(p.shot),b=take.project.background;
 const opt={...intent(side),splitTake:p.shot,splitTitle:b.name,splitReframe:true};
 if(b.kind==='world'){
  A.worldIntro(b.view,opt);
  const file=zips.get(take);
  if(file)await A.readWorld([file]);
 }else return A.viewActions['scene-view'](b.scene,b.view,opt);
};
// Delay expanding the scene until the world picker succeeds. Cancelling a
// picker never changes the cover's textures or registers orphan images.
A.openSplitDraft=async(d,restore,open)=>{
 const opt=d.intent;
 if(!opt?.splitTake||d.materials)return open(d,restore);
 const held=C.holdPack();
 let draft;
 try{
  draft=await C.restore(C.splitTake(opt.splitTake));
  if(C.pack!==held.pack)await C.prepareVolume(d.data.world);
  d.splitBase=held;d.splitFiles=[...C.imageReferences(draft).keys()];
  d.intent={...opt,draft};d.reframe=draft.background;
  return await open(d,restore);
 }catch(e){
  if(A.space===d)A.stopFinder();
  else{
   if(held.pack!==C.pack)C.reactivatePack(held);
   if(draft)C.releaseDetached(draft);
  }
  throw e;
 }
};
A.releaseSplitDraft=d=>{
 if(d.keepMaterials)return;
 if(d.splitBase&&C.pack!==d.splitBase.pack){C.reactivatePack(d.splitBase);A.sceneThumbs.clear()}
 for(const id of d.splitFiles||[])C.discardImage(id);
};
function dispose(take){
 C.discardImage(take.file);
 C.discardImage(take.shot);
}
A.captureSplitTake=async(draft,zip)=>{
 C.requireSplitScene(draft);
 // The reference overlay is private to the source document.
 const copy={...draft};delete copy.trace;delete copy.duel;
 const bg=await C.loadBackdrop(copy);
 const width=Math.min(3840,Math.max(1280,bg.width));
 const pic=C.exportCanvas(copy,bg,width);
 const shot=C.registerSplitTake(C.serialise(copy,true,C.pack));
 try{
  if(zip)zips.set(C.splitTake(shot),zip);
  const file=await C.registerImage(pic.toDataURL());
  return {shot,file,name:copy.name||copy.background.name||'3D 布景'};
 }catch(e){C.discardImage(shot);throw e}
};
function put(d,side,take,again=false){
 try{A.putSplitSource(d,side,take.file,take.name,take.shot,again)}
 catch(e){dispose(take);throw e}
}
A.importSplitScene=async(d,side,data)=>{
 C.requireSplitScene(data?.project);
 if(d!==A.s.duel||A.space)return;
 const held=C.holdPack();
 A.busy('正在读取'+caption(side)+'的 3D 场景…');
 let draft,take;
 try{
  draft=await C.restore(data);
  take=await A.captureSplitTake(draft);
 }finally{
  if(draft)C.releaseDetached(draft);
  if(C.pack!==held.pack){C.reactivatePack(held);A.sceneThumbs.clear()}
  A.busy('');
 }
 put(d,side,take);
 A.toast(caption(side)+'已导入。点「再编辑」调整机位和布景。');
};
A.acceptSplitTake=async(d,draft,progress,aborted,mode,plan)=>{
 const {splitSide:side,splitReframe}=d.intent;
 const take=await A.captureSplitTake(draft,d.scene?null:d.splitZIP);
 if(aborted()){dispose(take);return}
 // Keep the finder and its edits alive when the merged project is too large.
 try{
  const commit=A.stageSplitSource(A.s.duel,side,take.file,take.name,take.shot,splitReframe);
  progress.close();A.close();
  commit();
 }catch(e){dispose(take);throw e}
 if(plan)await A.saveDocument(false,plan);
 else if(mode==='close'||mode==='library')await A.flushDraft();
 if(mode==='library')await A.projectHome.show(true);
 else if(!mode)A.toast(caption(side)+'已更新，可在分屏构图中继续取景');
 return true;
};
})();
