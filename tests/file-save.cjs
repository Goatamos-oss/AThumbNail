'use strict';
// Picker prompts are substituted, storage is a real Chromium file handle
// in this test origin and persists across page launches via IndexedDB.
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await p.addInitScript(()=>{
  window.picks=0;
  window.showOpenFilePicker=async()=>[await file8('other.athumb')];
  window.file8=async name=>(await navigator.storage.getDirectory()).getFileHandle(name,{create:true});
  window.showSaveFilePicker=async options=>{
   picks++;
   if(window.abortPicker)throw new DOMException('cancel','AbortError');
   if(!options.suggestedName.endsWith('.athumb'))throw Error('bad suggested name');
   return file8(window.destination||'chosen.athumb');
  };
 });
 await open('F056');
 const saved=async()=>p.waitForFunction(()=>!A.projects.session.filePending&&document.getElementById('busy').hidden);
 const edit=name=>p.evaluate(title=>A.change(()=>A.s.name=title),name);
 const save=async(as=false)=>{await p.keyboard.press(as?'Control+Shift+s':'Control+s');await saved()};
 // Hold an automatic recovery transaction open across a manual file commit.
 // Large projects can hit this order when the autosave timer fires mid-write.
 const overlap=()=>p.evaluate(()=>{
  const shelf=C.projectShelf,store=shelf.save,write=A.projectFiles.write,commit=A.projects.savedFile;
  let entered,release;
  const started=new Promise(done=>entered=done),finish=new Promise(done=>release=done);
  A.projectFiles.write=async(...args)=>{
   A.projectFiles.write=write;
   shelf.save=async(...row)=>{
    shelf.save=store;
    entered();await finish;
    return store(...row);
   };
   A.projects.save(C.serialise(A.s,true));
   await started;
   try{return await write(...args)}catch(e){release();throw e}
  };
  A.projects.savedFile=(...args)=>{
   A.projects.savedFile=commit;
   try{return commit(...args)}finally{release()}
  };
 });
 const verifyLink=async name=>{
  const stamps=await p.evaluate(async name=>{
   const f=await (await file8(name)).getFile(),card=(await C.projectShelf.last()).card;
   return [f.lastModified+'-'+f.size,A.projects.session.link?.revision,card.link?.revision,card.link?.name,card.dirty];
  },name);
  assert.deepEqual(stamps,[stamps[0],stamps[0],stamps[0],name,false]);
 };
 const read=async(name='chosen.athumb')=>p.evaluate(async name=>JSON.parse(await (await (await file8(name)).getFile()).text()).project.name,name);
 const replace=async(name,title)=>p.evaluate(async([name,title])=>{
  const handle=await file8(name),stream=await handle.createWritable();
  const data=C.serialise(A.s,true);data.project={...data.project,name:title};
  await stream.write(JSON.stringify(data));await stream.close();
 },[name,title]);
 await edit('First');await save();
 assert.equal(await read(),'First');
 await overlap();await edit('Second');await save();
 await verifyLink('chosen.athumb');
 assert.equal(await read(),'Second');assert.equal(await p.evaluate(()=>picks),1);
 await p.evaluate(()=>window.abortPicker=true);
 await edit('Third');await save(true);assert.equal(await read(),'Second');
 await save();assert.equal(await read(),'Third');assert.equal(await p.evaluate(()=>picks),2);
 await p.evaluate(()=>{window.abortPicker=false;window.destination='new.athumb'});
 await overlap();await edit('Save As during recovery');await save(true);
 await verifyLink('new.athumb');
 await edit('Fourth');await save();
 assert.equal(await read('new.athumb'),'Fourth');assert.equal(await read(),'Third');
 assert.equal(await p.evaluate(()=>picks),3);
 assert.equal(await p.evaluate(()=>JSON.stringify(C.serialise(A.s)).includes('new.athumb')),false);
 await replace('new.athumb','External edit');
 await edit('Unsaved change');await save();
 assert.equal(await read('new.athumb'),'External edit');
 await p.evaluate(async()=>await A.flushDraft());
 assert.ok(await p.evaluate(async()=>(await C.projectShelf.last()).card.dirty));
 await p.evaluate(()=>window.destination='rescue.athumb');await save(true);
 assert.equal(await read('rescue.athumb'),'Unsaved change');
 await replace('rescue.athumb','Later disk version');
 await open('resume');
 assert.equal(await p.evaluate(()=>A.s.name),'Later disk version');
 await edit('After restart');await save();
 assert.equal(await p.evaluate(()=>picks),0);
 assert.equal(await read('rescue.athumb'),'After restart');
 await replace('other.athumb','Opened manually');
 await p.evaluate(()=>A.projectFiles.open());assert.equal(await p.evaluate(()=>A.s.name),'Opened manually');
 await edit('Save to opened');await save();
 assert.equal(await read('other.athumb'),'Save to opened');
 assert.equal(await read('rescue.athumb'),'After restart');
 await p.evaluate(()=>A.projectFiles.open());
 assert.equal(await p.evaluate(async()=>(await A.projects.list()).filter(it=>it.link?.name==='other.athumb').length),1);
 await p.click('#host .brand');await p.click('#creator-home [data-cmd="do:library"]:visible');
 await p.fill('#project-filter','other.athumb');
 assert.equal(await p.locator('[data-project-id]').count(),1);
 await shot(p,'file-locations');
 await p.click('.project-copy');await p.fill('#project-filter','');
 await p.waitForFunction(()=>document.querySelectorAll('[data-project-id]').length===3);
 assert.equal(await p.evaluate(async()=>(await A.projects.list()).filter(i=>i.link).length),2);
 console.log('PASS File System Access: first save, silent resave, cancel, save as, conflict, native handle persistence, primary file, duplicate isolation');
},{filePickers:true});
