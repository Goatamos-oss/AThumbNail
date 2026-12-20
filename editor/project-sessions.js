// Active document IDs belong to this device. Never take an ID or path
// from a downloaded .athumb, a template, URL or workshop submission.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$}=A,db=C.projectShelf;
const native=A.folderLibrary,preference='athumbnail.projects.destination.v1';
const unique=()=>'p'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const fresh=()=>({id:unique(),revision:0});
let current=fresh(),pending=Promise.resolve(),folder='',mode='',lastIssue='',painted=null;
const notice=(zh,en)=>C.i18n.english?en:zh;
const info=()=>({folder,mode,issue:lastIssue,available:!!native});
const locationReady=(async()=>{
 if(!native)return;
 try{
  const status=await native.status();
  folder=status?.path||'';
  let choice='';
  try{choice=localStorage.getItem(preference)}catch{}
  mode=choice==='device'?'device':folder?'folder':'';
 }catch(e){lastIssue=e.message}
})();
function queue(fn){
 const work=pending.then(fn);
 pending=work.catch(()=>{});
 return work;
}
async function destination(pick){
 await pending;
 await locationReady;
 if(pick){
  const status=await native.choose();
  if(!status?.path)return false;
  folder=status.path;
 }
 mode=pick?'folder':'device';lastIssue='';
 try{localStorage.setItem(preference,mode)}catch{}
 return true;
}
function snapshot(state,source){
 if(!source?.width||!source?.height)return '';
 try{
  const {x,width}=C.platformBounds(state,source.width,source.height);
  const scale=Math.min(480/width,270/source.height);
  const c=C.canvas(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(source.height*scale)));
  const g=c.getContext('2d');g.imageSmoothingQuality='high';
  g.drawImage(source,x,0,width,source.height,0,0,c.width,c.height);
  return c.toDataURL('image/webp',.84);
 }catch{return ''}
}
const shot=state=>snapshot(state,state===painted?$('photo'):null);
function save(session,input,thumbnail,latest=true,localOnly=false){
 // serialise() deliberately returns references. Freeze the editable portion
 // before the first await, without duplicating megabytes of immutable PNGs.
 const data={...input,project:structuredClone(input.project)};
 const s=data.project,now=Date.now();
 return queue(async()=>{
  await locationReady;
  const card={id:session.id,name:s.name,ratio:s.platformRatio||'16:9',revision:session.revision,
   updated:now,created:session.created||now,thumbnail:thumbnail||session.thumbnail||'',stage:s.background.view?.workspace==='3d'};
  const mirror=native&&mode==='folder'&&folder&&!localOnly;
  card.mirrored=!!mirror||!!session.inFolder;
  let localError=null;
  try{
   if(!await db.save(card,data,latest)){
    card.id=unique();card.created=now;card.revision=0;
    if(!await db.save(card,data,latest))throw Error('项目库保存失败，请检查本机空间');
    A.toast('其他窗口修改过这个工程，已另存为副本',true);
   }
   card.revision++;
  }catch(e){localError=e}
  if(mirror){
   try{
    const {id,name,updated,ratio,thumbnail}=card;
    await native.put({id,name,updated,ratio,thumbnail},data);
    lastIssue='';
   }catch(e){
    if(localError)throw e;
    lastIssue=e.message||notice('请检查默认文件夹。','Check your default folder.');
    A.toast('已保存在本机，文件夹写入失败',true);
   }
  }else if(localError)throw localError;
  Object.assign(session,card);
  return mirror&&lastIssue?'已保存在本机，文件夹写入失败':'草稿已保存';
 });
}
async function list(includeRemoved=false){
 await pending;await locationReady;
 let local=[],bin=new Map();
 try{[local,bin]=await Promise.all([db.list(),db.removed()])}catch(e){if(!folder)throw e;lastIssue=e.message}
 const rows=new Map(local.map(t=>[t.id,t]));
 if(native&&folder&&mode==='folder'){
  try{
   for(const item of await native.list()){
    if(!/^p[a-f0-9]{32}$/.test(item.id))continue;
    const prev=rows.get(item.id);
    if(!prev||prev.updated<item.updated){
     rows.set(item.id,{...item,inFolder:true,source:'folder',revision:prev?.revision||0});
    }else prev.inFolder=true;
   }
  }catch(e){lastIssue=e.message}
 }
 return [...rows.values()].filter(card=>{
  const mark=bin.get(card.id);
  if(!mark||mark.updated<card.updated)return true;
  if(mark.purged||!includeRemoved)return false;
  card.removed=mark.when;
  return true;
 });
}
function manage(card,op){
 return queue(async()=>{
  if(!await db.manage(card,op))throw Error(notice('工程已在其他窗口更改，请重新选择。','The project changed in another window. Select it again.'));
  // Keep the canvas intact. Subsequent edits to a discarded active
  // project start a new document rather than silently resurrecting it.
  if(op==='trash'&&current.id===card.id)begin();
 });
}
async function read(card){
 const data=card.source==='folder'?await native.get(card.id):await db.get(card.id);
 if(!data?.project)throw Error(notice('工程无法读取，请检查保存位置。','Could not open project. Check the save location.'));
 return data;
}
function begin(card){
 current=card?{...card}:fresh();
 painted=null;
}
async function resume(data,card,restored,opened=false){
 if(restored)begin(card);
 const old=data?.project&&!card&&typeof data.project.name==='string'&&data.project.background;
 if(!old&&!opened)return;
 // Waiting on a frame alone could hang a minimized desktop window.
 await new Promise(done=>{requestAnimationFrame(done);setTimeout(done,120)});
 if(old){
  // Import the one old draft even on a direct file or template launch.
  // Move its pointer too, so reopening that link cannot duplicate it.
  await save(restored?current:fresh(),data,restored?shot(A.s):'',true,true);
 }
 // Opening an external file must not overwrite the original, move the
 // recovery pointer or cause a duplicate to be written beside it.
 if(opened)await save(current,C.serialise(A.s,true),shot(A.s),false,true);
}
async function open(card){
 const data=await read(card);
 await A.openSavedScene(data,{card});
}
async function duplicate(card){
 const raw=await read(card),data={...raw,project:{...raw.project,
  name:(raw.project.name||'').slice(0,100)+notice(' · 副本',' · Copy')}};
 return save(fresh(),data,card.thumbnail,false);
}
function stageSession(d){
 return d.projectSession||(d.projectSession=d.intent?.fresh?fresh():current);
}
A.projects={
 info,destination,list,open,read,duplicate,begin,resume,manage,
 get id(){return current.id},
 get active(){return !!current.updated},
 get ready(){return locationReady},
 get idle(){return pending},
 painted(state){painted=state},
 save:data=>save(current,data,shot(data.project)),
 saveStage:(d,data,canvas)=>save(stageSession(d),data,snapshot(data.project,canvas)),
 stageSession,
 async select(card){
  if(card.source==='folder')await save(current,C.serialise(A.s,true),card.thumbnail,true,true);
  else await db.select(card.id);
 }
};
})();
