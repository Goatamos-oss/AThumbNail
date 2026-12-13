'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 const check=await p.evaluate(async()=>{
  const hero=Object.assign(C.blankActor('hero','Hero','steve'),{pose:'calm',angles:{head:[12,1,0]},armor:C.armorSet('netherite'),yaw:330,pitch:-12,glint:true,glintAmount:111,glintWash:47,glintDetail:44,glintColor:'#aa50fd',rim:112,rimWidth:7,rimSoft:64,rimWrap:62,perspective:40,saturation:122});
  const light={...C.lightFor({...C.lightDefaults,source:'sun',angle:136,elevation:28,key:97,cool:30,tint:'#fffaf7',ambient:53},hero),skipProjection:true};
  const render=(opts={},size=524)=>C.actorRender({...hero,...opts},size,light);
  const raw=C.drawRigFace,uvs={};
  let nInside=0;
  C.drawRigFace=(q,...args)=>{
   if(q.interior)nInside++;
   if(!q.interior&&q.head&&q.name==='bottom')uvs[q.slot|| (q.base?'base':'outer')]=q.uv;
   raw(q,...args);
  };
  render({angles:{head:[-65,0,0]},yaw:0,pitch:0,outer:true});
  const a=render(),b=render({rim:0,rimWrap:0});
  C.drawRigFace=raw;
  const measured=(dx,dy,w,h)=>{
   let peak=0,shine=0;
   const x=Math.round(a.anchors.head[0]+dx),y=Math.round(a.anchors.head[1]+dy);
   for(let iy=y;iy<y+h;iy++)for(let ix=x;ix<x+w;ix++){
    const i=4*(iy*a.w+ix);if(!a.alpha[i+3])continue;
    peak=Math.max(peak,a.alpha[i+1]);shine=Math.max(shine,a.alpha[i+1]-b.alpha[i+1]);
   }
   return {peak,shine};
  };
  // The visor slit must not light like the outer edge of the helmet.
  const cheek=measured(-92,57,20,67),crown=measured(-58,-20,100,42);
  const lane=C.actorLane();let same=true,worker;
  try{
   for(const yaw of [18,77,165,236,330]){
    const actor={...hero,yaw,eyeLit:true},expected=C.actorRender(actor,220,light);
    C.resetRigCache();
    const result=await C.actorRender(actor,220,light,false,lane);
    same&&=expected.img.toDataURL()===result.img.toDataURL();
   }
   worker=!lane.fallback;
  }finally{lane.close()}
  const glow=yaw=>!!render({yaw,eyeLit:true,angles:{head:[0,0,0]},eyeRow:5,armor:C.armorSet('none')},240).bloom;
  const m=12,h=12,rim=inner=>{
   const z=new Float32Array(m*h),p=new Uint8ClampedArray(m*h*4);
   for(let y=0;y<h;y++)for(let x=0;x<m;x++){z[y*m+x]=x<6?9:1;p[4*(y*m+x)+3]=255}
   C.lightRim(p,z,m,h,6,{rim:100,rimSide:'right',rimWrap:30,rimWidth:3,rimInner:inner},light);
   return p[4*(6*m+5)];
  };
  return {uvs,nInside,cheek,crown,same,worker,eyes:[glow(0),glow(180)],seam:[rim(0),rim(100)]};
 });
 console.log(check);
 assert.deepEqual(check.uvs,{base:[16,8,8,-8],outer:[48,8,8,-8],helmet:[16,8,8,-8]});
 assert.ok(check.nInside>0&&check.cheek.peak<172&&check.crown.shine>100);
 assert.ok(check.same&&check.worker);
 assert.deepEqual(check.eyes,[true,false]);assert.ok(check.seam[1]>check.seam[0]+40);
 console.log('Backlight OK · UV direction · visor gap · internal edge · outer glow · worker parity · eye occlusion');
});
