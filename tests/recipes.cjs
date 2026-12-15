'use strict';
// Render the actual layers before and after a workshop round trip. Each page
// evaluation finishes before starting another scene, avoiding a large buffer.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 const ids=await p.evaluate(()=>Object.keys(C.templateById));
 const bad=[];
 for(const ref of ids){
  const diff=await p.evaluate(async id=>{
   const source=C.template(id),W=C.workshop;
   const payload=W.decode(W.encode(W.create('template',id,'',source)));
   const [bg]=await Promise.all([C.loadBackdrop(source),C.prepareActors(source)]);
   const pixels=s=>{
    const ctx=C.canvas(432,243).getContext('2d');
    C.drawCover(ctx.canvas,s,bg,432,'',true);
    return ctx.getImageData(0,0,432,243).data;
   };
   const expected=pixels(source);
   await W.apply(payload);
   const actual=pixels(A.s);let changes=0,delta=0;
   const order=s=>s.actors.map(a=>[a.id,a.layer2d||'auto']);
   if(JSON.stringify(order(A.s))!==JSON.stringify(order(source)))throw Error('Changed 2D order on '+id);
   for(let i=0;i<actual.length;i++)if(expected[i]!==actual[i]){
    changes++;delta=Math.max(delta,Math.abs(expected[i]-actual[i]));
   }
   return {id,changes,delta};
  },ref);
  if(diff.changes)bad.push(diff);
 }
 assert.deepEqual(bad,[]);
 console.log('PASS '+ids.length+' editable template previews, pixel-exact after community export/import at 432 x 243');
});
