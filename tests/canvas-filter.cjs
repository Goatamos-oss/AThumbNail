'use strict';
// Render the same translucent object with the native API and with that
// API absent. Restore the native API after boot for an in-page reference.
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await p.addInitScript(()=>{
  const proto=CanvasRenderingContext2D.prototype;
  window.nativeDescriptor=Object.getOwnPropertyDescriptor(proto,'filter');
  delete proto.filter;
 });
 await open('F056');
 const proof=await p.evaluate(async()=>{
  const fallback=!C.nativeCanvasFilter;
  if(window.nativeDescriptor)Object.defineProperty(CanvasRenderingContext2D.prototype,'filter',window.nativeDescriptor);
  const core=C.canvas(30,42),g=core.getContext('2d');
  g.fillStyle='#e46a25';g.fillRect(2,2,26,38);
  g.fillStyle='#116bdc';g.fillRect(6,6,18,30);
  const filters=['blur(.65px)','blur(5.5px)','brightness(56%) contrast(115%)','hue-rotate(-90deg) saturate(122%)','contrast(185%) brightness(75%) blur(2.5px)'];
  const draw=(css,native)=>{
   const x=C.canvas(96,96),a=x.getContext('2d');
   a.globalAlpha=.77;a.beginPath();a.rect(14,13,72,73);a.clip();
   a.translate(48,48);a.rotate(.38);a.scale(-1.6,1.38);
   if(native){a.filter=css;a.drawImage(core,-15,-21);a.filter='none'}
   else C.drawFiltered(a,css,core,-15,-21);
   const transform=a.getTransform();
   if(transform.e!==48||a.globalAlpha!==.77||a.filter!=='none')throw Error('Leaked filter state');
   return a.getImageData(0,0,96,96).data;
  };
  const differences=filters.map(css=>{
   const a=draw(css,false),b=draw(css,true);
   let diff=0;
   for(let i=0;i<a.length;i+=4){
    const x=i/4%96,y=Math.floor(i/384);
    if((x<14||y<13||x>=86||y>=86)&&a[i+3])throw Error('Clip escaped');
    diff+=Math.abs(a[i+3]-b[i+3]);
    for(let k=0;k<3;k++)diff+=Math.abs(a[i+k]*a[i+3]-b[i+k]*b[i+3])/255;
   }
   return +(diff/a.length).toFixed(2);
  });
  const shade=C.canvas(80,60),d=shade.getContext('2d');
  d.fillStyle='white';d.fillRect(0,0,80,60);d.globalCompositeOperation='destination-out';
  C.withFilter(d,'blur(4px)',ctx=>ctx.fillRect(20,15,40,30));
  const alpha=[0,18,20,23,40].map(x=>d.getImageData(x,32,1,1).data[3]);
  const pixel=C.canvas(45,55),brush=pixel.getContext('2d');
  C.drawFiltered(brush,'blur(3px)',core,0,0,30,42,8,8,30,42);
  const edge=[...brush.getImageData(8,28,1,1).data];
  const scene=await C.restore(C.serialise(A.s,true));
  const bg=await C.loadBackdrop(scene);await C.prepareActors(scene);
  scene.actors[0].depthBlur=0;
  const crisp=C.exportCanvas(scene,bg,1280).toDataURL();
  scene.actors[0].depthBlur=10;
  const blurred=C.exportCanvas(scene,bg,1280).toDataURL();
  const restored=await C.restore(C.serialise(scene,true));
  const other=await C.loadBackdrop(restored);await C.prepareActors(restored);
  const repeat=C.exportCanvas(restored,other,1280).toDataURL();
  return {fallback,differences,alpha,edge,changed:crisp!==blurred,stable:blurred===repeat};
 });
 console.log(proof);
 assert.equal(proof.fallback,true);
 assert.ok(proof.differences.every(f=>f<3.4));
 const [far,left,center,right,inside]=proof.alpha;
 assert.ok(far===255&&left>center&&center>right&&right>inside&&inside===0);
 assert.ok(proof.edge[0]>165&&proof.edge[3]>10&&proof.edge[3]<115);
 assert.equal(proof.changed,true);
 assert.equal(proof.stable,true);
 await shot(p,'canvas-filter');
});
