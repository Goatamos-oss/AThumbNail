const fs=require('node:fs'),root=process.env.ATHUMBNAIL_MESH_QA+'/fixtures/';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await p.addInitScript(()=>{Element.prototype.requestPointerLock=()=>Promise.reject(Error('disabled'))});
 p.on('pageerror',e=>console.log(e.message.slice(0,130)));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,130))});
 await open('F031');

 await p.evaluate(()=>A.run('begin-3d'));
 await p.waitForFunction(()=>document.querySelector('[data-action=choose-world][data-val=orchard]'));
 await p.evaluate(()=>document.querySelector('[data-action=choose-world][data-val=orchard]').click());
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame);

 await p.evaluate(()=>A.run('pose-studio'));
 await p.waitForFunction(()=>document.querySelector('#mode-bbs'));
 await p.evaluate(()=>{
 document.querySelector('#mode-bbs').click();
 if(document.querySelector('#mode-bbs').getAttribute('aria-pressed')!=='true')throw Error('BBS');
 document.querySelector('#rig-apply').click();
 });
 await p.waitForFunction(()=>A.space&&!document.querySelector('#modal').open);
 const data=fs.readFileSync(root+'sample.glb').toString('base64');
 await p.evaluate(async data=>A.openBlockbench([new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'scene.glb')]),data);
 await p.waitForFunction(()=>document.querySelector('#bb-add:enabled'));
 await p.evaluate(()=>document.querySelector('#bb-add').click());
 await p.waitForFunction(()=>A.space?.draft.labels.some(l=>l.cuboids?.triangles?.length===24));
 console.log('PASS 3D BBS / apply, GLB placed');
});