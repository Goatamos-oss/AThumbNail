// Still-camera contact sheet. All six previews share the same immutable
// take, delivery visibility and depth. Own only one extra camera worker.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(z,e)=>C.i18n?.english?e:z,clone=structuredClone;
const view=(d,opt,output)=>({opt:clone(opt),origin:d.data.origin.slice(),dim:C.sceneDimension(d.data),selected:-1,
 focus:clone(output.focus),lensFX:clone(output.lensFX),extend:output.extend!==false});
const strip=(d,output)=>({tune:d.tune,finish:d.finish,profile:d.profile,style:d.style,weather:d.weather,focus:output.focus});
P.makeShots=({d,draft,current,output,blocking,available,terrain,canEdit})=>{
 let run=null;
 const placed=[];
 const existing=d.cameras.save()?.items||[];
 const room=()=>16-existing.length-placed.length;
 const signature=k=>JSON.stringify([k.dim,k.origin,k.opt,k.focus,k.lensFX,k.extend]);
 const pinned=opt=>placed.findIndex(k=>signature(k.cam)===signature(view(d,opt,output)));
 const entries=target=>{
  const sign=terrain().sign;
  const front=E.turn(E.aim(current().state,sign)+180);
  const actor=(kind,angle,pitch,bank=0,third=0,fov)=>()=>blocking.propose(kind,target,third,{yaw:E.turn(front+angle*sign),pitch,bank,fov});
  const two=target&&available.has(target)&&target!==d.stands[current().index].id;
  const auto=key=>()=>blocking.propose(key,target);
  const pair=two?[
   [t('同框','Two-shot'),auto('pair')],
   [t('对峙','Face-off'),auto('duet')],
   [t('越肩','Over shoulder'),auto('shoulder')],
   [t('反打','Reverse'),auto('reverse')]]:[
   [t('左侧留字','Title left'),actor('full',-29,4,0,1,39)],
   [t('右侧留字','Title right'),actor('full',34,11,0,-1,40)],
   [t('动势','Dutch angle'),actor('low',-47,-14,-13,0,71)],
   [t('俯拍','High angle'),actor('above',16,43,6,0,54)]];
  return two?[[t('斜俯','High angle'),()=>blocking.propose('pair',target,0,{orbit:29*sign,pitch:35,bank:-9,fov:45})],
   [t('低机位','Ground level'),()=>blocking.propose('pair',target,0,{orbit:-22*sign,pitch:-16,bank:6,fov:67})],...pair]:
   [[t('正面近景','Portrait'),actor('chest',-8,2,0,0,36)],
   [t('低机位','Ground level'),actor('low',25,-22,4,0,65)],...pair];
 };
 function interrupt(){
  const old=run;run=null;
  old?.compose?.stop?.();old?.reader?.stop();
 }
 async function develop(target,send,layers=false,fit=false){
  interrupt();
  if(!canEdit())return;
  const tasks=entries(target);
  let boxes;
  const makeRoom=opt=>P.roomForLayers({d,draft,opt,output,roles:[current(),available.get(target)],boxes});
  const owner=run={reader:d.lensPreview(),compose:null};
  try{
   for(const [index,[name,make]] of tasks.entries()){
    if(run!==owner||!canEdit())break;
    let opt,img,issue='';
    try{
     opt=make();
     if(fit&&boxes)opt=makeRoom(opt);
     const plate=()=>owner.reader.frame({opt,travel:0,look:strip(d,output)},416);
     const compose=await plate();
     if(!compose||run!==owner){compose?.stop?.();break}
     owner.compose=compose;
     if(layers){
      const proof=await compose.proof(output.lensFX);
      if(run!==owner||!proof)break;
      img=proof.paint();
      if(fit&&!boxes){
       boxes=proof.obstacles();
       const adjusted=makeRoom(opt);
       if(adjusted!==opt){
        compose.stop();owner.compose=null;opt=adjusted;
        const next=await plate();
        if(!next||run!==owner){next?.stop?.();break}
        owner.compose=next;
        const corrected=await next.proof(output.lensFX);
        if(run!==owner||!corrected)break;
        img=corrected.paint();
       }
      }
     }else{
      const pic=await compose(output.lensFX,false);
      if(run!==owner||!pic)break;
      img=C.platformCrop(pic,d.draft);
     }
    }catch(e){
     issue=String(e.message||t('取景失败。','Unavailable.'));
    }finally{
     owner.compose?.stop?.();owner.compose=null;
    }
    if(run!==owner)break;
    send({index,name,opt,img,issue});
    await new Promise(resolve=>setTimeout(resolve,12));
   }
  }finally{if(owner===run)interrupt()}
 }
 // Render cameras sequentially with the same actor snapshot, optional 2D
 // stack, per-camera focus and active platform crop. Neither the preview
 // canvases nor their B&W display filter are used as source pixels.
 async function exportKept(width,layers,progress=()=>{}){
  if(run||!canEdit()||!placed.length||![1280,1920].includes(width))return;
  const shots=clone(placed),owner=run={reader:d.lensPreview(),compose:null};
  const chunks=[];
  let failure,done=false,bytes=0;
  const zip=new fflate.Zip((err,data,last)=>{
   if(err){failure=err;return}
   bytes+=data.length;chunks.push(data);done=last;
  });
  const check=()=>{
   if(run!==owner||!canEdit())throw new DOMException('Stopped','AbortError');
   if(failure)throw failure;
  };
  const add=async(name,c)=>{
   const data=new Uint8Array(await (await C.toBlob(c)).arrayBuffer());
   check();
   if(bytes+data.length>240*1024*1024)throw Error(t('图片包过大，请少选几个机位。','Images exceed 240 MiB. Select fewer cameras.'));
   const part=new fflate.ZipPassThrough(name);zip.add(part);part.push(data,true);
  };
  const cols=Math.min(3,shots.length),rows=Math.ceil(shots.length/cols);
  const card=C.canvas(512*cols+20,320*rows+74),g=card.getContext('2d');
  g.fillStyle='#101215';g.fillRect(0,0,card.width,card.height);
  g.font='600 23px system-ui';g.fillStyle='#75e5b1';g.fillText('AThumbNail',26,40);
  g.font='500 16px system-ui';g.textAlign='right';g.fillStyle='#d4dbe2';
  g.fillText(t('机位对照','Camera proofs')+'  /  '+shots.length,card.width-28,40);
  g.textAlign='left';
  try{
   for(const [i,{cam,name}] of shots.entries()){
    check();progress(i,shots.length,name);await new Promise(r=>setTimeout(r,12));check();
    const compose=await owner.reader.frame({opt:cam.opt,travel:0,look:{...strip(d,cam),extend:cam.extend}},width);
    if(!compose||owner!==run){compose?.stop?.();throw new DOMException('Stopped','AbortError')}
    owner.compose=compose;
    try{
     let c;
     if(layers){
      const v=await compose.proof(cam.lensFX);check();c=v.paint();
     }else{
      const v=await compose(cam.lensFX,false);check();c=C.platformCrop(v,d.draft);
     }
     const index=String(i+1).padStart(2,'0'),x=26+i%cols*512,y=65+Math.floor(i/cols)*320;
     const w=Math.round(270*c.width/c.height);
     g.fillStyle='#080a0d';g.fillRect(x,y,480,270);
     g.imageSmoothingQuality='high';g.drawImage(c,x+Math.round((480-w)/2),y,w,270);
     g.fillStyle='#75e5b1';g.fillText(index,x+1,y+296);
     g.fillStyle='#f0f3f6';g.fillText(name,x+42,y+296,428);
     await add(index+'-'+C.filename(name).slice(0,46)+'.png',c);
    }finally{compose.stop();owner.compose=null}
   }
   check();await add('00-Contact-Sheet.png',card);zip.end();check();
   if(!done)throw Error(t('打包失败，请重试。','Could not finish the ZIP file.'));
   return new Blob(chunks,{type:'application/zip'});
  }catch(error){
   if(owner!==run||error.name==='AbortError')return null;
   throw error;
  }finally{
   if(!done)zip.terminate();if(run===owner)interrupt();
  }
 }
 function keep(opt,name){
  if(!canEdit())return false;
  if(room()<=0)throw Error(t('当前工程最多 16 台摄像机。','This project can hold 16 cameras.'));
  if(pinned(opt)>=0)return false;
  const cam=view(d,opt,output);
  if(!C.validCameraRig({active:'',items:[],main:cam}))throw Error(t('无法保存此机位。','Cannot store this view.'));
  const names=new Set([...existing,...placed].map(k=>k.name));let i=2;
  const base=name.slice(0,27);name=base;
  while(names.has(name))name=base+' '+i++;
  placed.push({cam,name,from:output.outputID});
  return true;
 }
 function remove(i){if(i>=0&&i<placed.length)placed.splice(i,1)}
 // Copy the old output's per-camera exclusions as well. Each new framing
 // must select exactly the same actors when reopened from a .athumb file.
 function finish(){
  if(!placed.length)return;
  const rig=d.cameras.save()||{items:[],active:'',editing:''};
  const rules={...d.objects};
  for(const {cam,name,from} of placed){
   const id=('cam-'+C.uid()).slice(0,64);
   rig.items.push({...cam,id,name,locked:false});
   if(from)for(const [uid,rule] of Object.entries(rules)){
    if(rule.except?.includes(from))rules[uid]={...rule,except:[...rule.except,id]};
   }
  }
  d.objects=rules;d.cameras.load(rig,false);d.cameras.refreshList();
 }
 return {entries,develop,exportKept,interrupt,placed,pinned,keep,remove,finish,room,get busy(){return !!run}};
};
})();
