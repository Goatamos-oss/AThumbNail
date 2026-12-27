'use strict';
// DOM-only controls exercise the same delegated handlers as the desktop app.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await p.addInitScript(()=>{Element.prototype.requestPointerLock=()=>Promise.reject(new Error('No pointer input in layer tests'))});
 await open('F056');
 const result=await p.evaluate(async()=>{
  const log=[];
  const check=(ok,msg)=>{if(!ok)throw Error(msg);log.push(msg)};
  const projects=async count=>{
   const s=C.emptyProject(false);
   s.actors.push(C.blankActor('hero','Left','steve'));
   if(count>1)s.actors.push(C.blankActor('second','Right','alex'));
   s.actors.forEach((a,i)=>Object.assign(a,{x:count===1?640:520+i*240,y:620+i*25,size:490}));
   s.labels=[C.labelLayer('font-hours',{text:'HH',uid:'badge',x:640,y:360,width:560})];
   await A.replace(s);
   A.layerTree.show(true);A.layerTree.select('badge');
  };
  const pixels=()=>C.exportCanvas(A.s,A.background,480).toDataURL();
  const byId=k=>A.s.labels.find(o=>o.uid===k);
  const rows=()=>[...document.querySelectorAll('#layer-rows [data-layer-row]')].map(n=>n.dataset.layerRow).join();
  const track=()=>[...document.querySelectorAll('#track [data-action=select]')].map(n=>n.dataset.val).join();
  const button=k=>document.querySelector('#properties [data-action=move-'+k+']');
  const go=k=>{const b=button(k);if(!b||b.disabled)throw Error('Unexpected disabled '+k+': '+rows());b.closest('details').open=true;b.click()};
  const drag=(from,to,front,tree=false)=>{
   const node=k=>document.querySelector(tree?'[data-layer-row="'+k+'"] [data-layer-do=pick]':'#track [data-val="'+k+'"][data-action=select]');
   const src=node(from),target=node(to);
   if(!src.draggable)throw Error('Not draggable: '+from);
   const dataTransfer=new DataTransfer();
   const r=target.getBoundingClientRect();
   const send=(el,type)=>el.dispatchEvent(new DragEvent(type,{dataTransfer,bubbles:true,cancelable:true,
    clientX:r.left+(front?r.width:0),clientY:r.top+(front?0:r.height)}));
   send(src,'dragstart');send(target,'dragover');send(target,'drop');send(src,'dragend');
  };
  await projects(1);
  const original=pixels();check(button('front').disabled,'Front boundary');
  go('back');check(button('back').disabled&&rows()==='hero,badge,bg'&&track()==='bg,badge,hero'&&pixels()!==original,'Title behind a single actor');
  go('front');check(rows()==='badge,hero,bg'&&pixels()===original,'Bring title back to front');
  drag('badge','hero',false);check(byId('badge').behind&&pixels()!==original,'Strip drag behind');
  drag('badge','hero',true);check(!byId('badge').behind&&pixels()===original,'Strip drag forward');
  await projects(2);
  const top=pixels();
  go('back');
  const between=pixels();
  check(rows()==='second,badge,hero,bg'&&byId('badge').occlusion?.id==='second'&&between!==top,'Title between two actors');
  const saved=JSON.stringify(C.serialise(A.s,true));
  go('back');const bottom=pixels();
  check(rows()==='second,hero,badge,bg'&&bottom!==between&&bottom!==top,'Title below both actors');
  go('front');check(pixels()===between,'Step back to middle');
  go('front');check(pixels()===top,'Restore original pixels');
  const history=async op=>{
   const prior=A.s;A.run(op);
   for(let i=0;i<180&&prior===A.s;i++)await new Promise(r=>setTimeout(r,15));
  };
  await history('undo');check(pixels()===between,'Undo layer change');
  await history('redo');check(pixels()===top,'Redo layer change');
  await A.replace(await C.restore(JSON.parse(saved)));A.layerTree.show(true);A.layerTree.select('badge');
  check(pixels()===between,'Project round trip');
  A.change(()=>{A.s.labels.push(C.labelLayer('font-hours',{text:'BB',uid:'secondBadge',x:668,y:366,width:460}))});
  go('front');
  check(rows()==='secondBadge,badge,second,hero,bg','Stop below the next front label');
  A.change(()=>{A.s.layerGroups=[{name:'Items',id:'lg-all',items:['badge','secondBadge']}]});
  const before=pixels();
  go('front');
  check(rows().startsWith('lg-all,badge,secondBadge,')&&pixels()!==before,'Folder mirrors composition');
  drag('badge','secondBadge',false,true);
  check(rows().startsWith('lg-all,secondBadge,badge,')&&pixels()===before,'Tree drag within folder');
  A.change(()=>{A.s.layerGroups[0].locked=true});
  const locked=JSON.stringify(A.s);
  A.run('move-back');check(button('back').disabled&&JSON.stringify(A.s)===locked,'Inherited lock');
  await projects(1);
  A.change(()=>Object.assign(byId('badge'),{bind:'hero',x:0,y:120}));
  const bound=pixels();go('back');
  check(byId('badge').bind==='hero'&&byId('badge').occlusion?.kind==='back'&&pixels()!==bound,'Bound label behind its owner');
  go('front');check(pixels()===bound,'Binding survives the round trip');
  return log;
 });
 assert.ok(result.length>=15);
 console.log(result.join('\n'));
});
