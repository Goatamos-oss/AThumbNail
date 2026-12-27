'use strict';
// A large immutable world, many original models and successive previously
// unseen states. A synchronized CPU camera and the resident GPU must both
// see the edits. No one gets a new copy of the map for a single state.
require('./editor-page.cjs')(async({p,open,assert})=>{
 p.setDefaultTimeout(65000);
 await open('');
 const out=await p.evaluate(async()=>{
  const S=C.blockStates,F=C.buildField;
  const g=C.makeVolume(224,224,156),v=g.data;
  g.box(0,0,0,224,5,224,'mc:grass_block');
  let ix=0;
  for(const wood of ['oak','cherry','spruce','stone','birch','bamboo','mossy_cobblestone','bricks']){
   const name=wood+'_stairs';if(!S.standard(name))continue;
   for(const facing of S.horizontal)for(const half of ['bottom','top'])for(const shape of S.fields(name).shape){
    g.put(ix%24,5,32+Math.floor(ix/24),S.material(name,{...S.standard(name),facing,half,shape}));ix++;
   }
  }
  await C.prepareVolume(v);
  const data={world:v,top:new Uint16Array(224*224),origin:[0,0,0],heights:v.canopy.slice()};
  const d={data,style:'vanilla',weather:'day',lights:{day:{}}};
  const b=C.attachBuildField(d,undefined,next=>{d.data=next});
  const light=C.cloudClimate({...d,sky:C.newSky(d,{weather:'clear',cloud:'off'})},
    {style:'vanilla',haze:.14,shadow:1,exposure:1,sun:[.17,.7,.73],quick:true,captureDepth:true});
  const cam=C.orbitCamera({at:[110.8,5.5,112.5],angle:-19,elevation:26,distance:4,f:735,extend:false});
  const width=320,cpu=C.makeRayWorker(1),gpu=C.navigationGPU(),at=[110,5,112];
  const same=(a,b)=>{
   if(!a||!b)return false;
   const pix=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data,x=pix(a),y=pix(b);
   return x.length===y.length&&x.every((v,i)=>v===y[i])&&a.depth?.every((v,i)=>Math.abs(v-b.depth[i])<1e-5||v===b.depth[i]);
  };
  const original=Worker.prototype.postMessage,clock=()=>performance.now();
  let full=0,bytes=0,lastCpu,lastGpu,lastMain=0,posts=0,matMax=0,largest=0;
  const costs=[],gpuTimes=[],cpuTimes=[],send=[],sizes=[];
  try{
   const hw=await gpu.prepare(v,cam,light);
   b.warm();
   await Promise.all([cpu.render(v,cam,width,light),hw&&gpu.render(v,cam,width,light)]);
   Worker.prototype.postMessage=function(m,...rest){
    if(m.world?.cells)full++;
    if(m.edits?.tiles){
     const t=m.edits.tiles;matMax=Math.max(matMax,t.palette?.length||0);posts++;
    }
    const t=clock();const r=original.call(this,m,...rest);lastMain+=clock()-t;return r;
   };
   const times=[7,16,21,26,37,99,58,55,43,85,12,1,50,71,17,22,42,47,75,64,35,11,18,20,66,48,91];
   let i=0;
   for(const n of times){
    lastMain=0;const t=clock(),prev=d.data.world;
    const value=S.setTravel(S.parse('sticky_piston[facing=east]'),n),mate=S.mate(S.parse(value));
    const changes=[{at,value},{at:S.neighbor(at,mate.offset),value:mate.value}];
    if(++i===16)changes.push({at:[112,5,112],value:'water[level=3]'});
    if(i===20)changes.push({at:[112,5,112],value:'glass'});
    b.commit(changes);await b.settle();
    const w=d.data.world;
    const delta=C.editPatch(C.editVersion(prev),w);if(!delta)throw Error('Rebuilt field');
    largest=Math.max(largest,delta.samples.length);
    costs.push(clock()-t);
    const first=cpu.render(w,cam,width,light).then(pic=>{cpuTimes.push(clock()-t);lastCpu=pic});
    if(hw){
     if(!await gpu.prepare(w,cam,light))throw Error(gpu.reason);
     lastGpu=await gpu.render(w,cam,width,light);if(!lastGpu)throw Error(gpu.reason||'GPU blank');
     gpuTimes.push(clock()-t);
    }
    await first;send.push(lastMain);
   }
   Worker.prototype.postMessage=original;
   const exact=C.makeRayWorker(1),fresh=C.navigationGPU();
   let cpuEq=false,gpuEq=false;
   try{
    cpuEq=same(lastCpu,await exact.render(d.data.world,cam,width,light));
    if(hw&&await fresh.prepare(d.data.world,cam,light))gpuEq=same(lastGpu,await fresh.render(d.data.world,cam,width,light));
   }finally{exact.stop();fresh.stop()}
   const stats=list=>{
    const a=list.slice(3).sort((a,b)=>a-b);
    if(!a.length)return [];
    return [a.reduce((t,n)=>t+n,0)/a.length,a[a.length>>1],a[Math.floor(a.length*.95)]].map(x=>+x.toFixed(2));
   };
   return {blocks:v.cells.length,palette:v.palette.length,steps:times.length,hw,cpuEq,gpuEq,full,posts,matMax,largest,
    bake:stats(costs),mainSend:stats(send),cpu:stats(cpuTimes),gpu:stats(gpuTimes),reason:gpu.reason};
  }finally{
   Worker.prototype.postMessage=original;gpu.stop();cpu.stop();b.close();
  }
 });
 console.log(JSON.stringify(out));
 assert.equal(out.full,0);assert.ok(out.cpuEq);
 if(process.env.ATH_REQUIRE_GPU==='1')assert.ok(out.hw,out.reason);
 if(out.hw)assert.ok(out.gpuEq);
 assert.equal(out.matMax,3);
});
