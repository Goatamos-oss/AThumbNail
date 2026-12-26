// No user-supplied source, URLs or project text enter worker code. The
// installer functions come from the packaged editor, including fflate.
(()=>{
'use strict';
const C=window.CoverStudio;
function runner(){
 self.onmessage=async({data})=>{
  const progress=state=>self.postMessage({progress:state});
  try{
   const result=await self.CoverStudio.upgradeJava(data.file,data.options,progress);
   self.postMessage({result});
  }catch(err){self.postMessage({message:err.message||String(err)})}
 };
 self.postMessage({ready:true});
}
function source(){
 const deps='vendor/fflate-0.8.2 legacy-blocks world-import java-write java-items java-palette java-entities java-chunks java-level java-upgrade'.split(' ');
 const init='self.window=self;self.CoverStudio={};\n';
 const modules=C.javaWorkerModules;
 const boot=modules?.length===deps.length?modules.map(fn=>'('+fn.toString()+')();').join('\n'):
  'importScripts('+deps.map(id=>JSON.stringify(new URL(id+'.js',document.baseURI).href)).join(',')+');';
 return init+boot+'\n('+runner.toString()+')();';
}
C.javaConvertJob=async(file,options,progress,signal)=>{
 signal.throwIfAborted();
 // Local file previews and some Linux WebKit versions block worker imports.
 // Start the same cooperative converter on the UI thread in those hosts.
 const fallback=()=>C.upgradeJava(file,options,progress,signal);
 if(typeof Worker!=='function'||location.protocol==='file:')return fallback();
 let worker,url,started=false;
 try{
  url=URL.createObjectURL(new Blob([source()],{type:'text/javascript'}));
  worker=new Worker(url,{name:'AThumbNail Java'});
 }catch{if(url)URL.revokeObjectURL(url);return fallback()}
 let abort,timer;
 try{
  return await new Promise((resolve,reject)=>{
   abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true});
   timer=setTimeout(()=>reject(Error('Worker startup')),8000);
   worker.onerror=e=>{e.preventDefault();reject(Error(e.message||'Worker unavailable'))};
   worker.onmessageerror=()=>reject(Error('Worker message'));
   worker.onmessage=({data})=>{
    if(data.ready){
     clearTimeout(timer);
     try{worker.postMessage({file,options});started=true}catch(e){reject(e)}
    }else if(data.progress)progress(data.progress);
    else if(data.result)resolve(data.result);
    else reject(Error(data.message));
   };
  });
 }catch(err){
  if(signal.aborted||started)throw err;
  return fallback();
 }finally{
  clearTimeout(timer);signal.removeEventListener('abort',abort);
  worker.terminate();URL.revokeObjectURL(url);
 }
};
})();
