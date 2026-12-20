'use strict';
// A 3D emitter's 2D controls are a fallback rectangle, never its projection.
// Exercise both submission paths, the service download, and re-sharing.
const {spawnSync}=require('node:child_process');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F056');
 const info=await p.evaluate(async()=>{
  const W=C.workshop,s=C.emptyProject(false);
  const a=C.blankActor('hero','Subject','alex');
  Object.assign(a,{dying:true,deathFrame:4,slim:true});
  const gust=C.labelLayer('particle-gust_emitter_large',{particleSize:1.28,particleSpread:1.95,particleFrame:5,particleSeed:47,particleCount:16});
  const poof=C.labelLayer('particle-poof',{particleFrom:'hero',particleAnchor:'center',particleSize:.4,particleCount:16,particleFrame:5});
  const crit=C.labelLayer('particle-crit',{x:770,y:377,width:701,particleSize:.23,particleSeed:1537});
  const beam=C.labelLayer('particle-sonic_boom',{particleFrom:'hero',particleAnchor:'head',particleTo:'rock',particleGoal:'center'});
  const block=C.labelLayer('resource-icon',{uid:'rock',resource:'block/stone',solid:true});
  s.actors=[a];s.labels=[crit,poof,gust,beam,block];s.fx=[];
  const bg=C.canvas(1280,720),g=bg.getContext('2d');
  g.fillStyle='#243244';g.fillRect(0,0,1280,720);bg.depth=new Float32Array(bg.width*bg.height);
  const cam={pos:[27,12,-13],yaw:16,pitch:-27.5,bank:7,java:true,f:780,shift:[655,285]};
  const origin=[17300912,72,-20660004],dim='private-build',stage=[];
  const place=(d,x,y,z,raise=0,heading=180)=>{
   const at=C.unprojectPoint(cam,x,y,z).map((n,i)=>n+origin[i]);
   at[1]-=raise;
   stage.push({id:C.subjectId(d),at,dim,heading,height:2,raise});
  };
  place(a,512,757,3.2,.45,174);place(gust,901,337,2.78,1);
  place(poof,572,362,3.18,1.8);place(block,126,460,4.5);place(beam,250,390,3.45);
  s.background={kind:'world',...C.backdropDefaults(),zoom:109,dx:3,dy:11,file:await C.registerImage(bg.toDataURL()),
   depthFile:await C.saveDepth(bg),view:{cam,origin,dimension:dim,stage,match:false}};
  C.applyStands(s);C.validateScene(s);await C.prepareActors(s);
  const render=async(s,k=768)=>C.exportCanvas(s,await C.loadBackdrop(s),k).toDataURL();
  const input=JSON.stringify(C.serialise(s,true)),source=await render(s);
  const share=W.publicCopy(s,'Projection'),code=W.encode(share.recipe);
  const fromFile=await W.copyProject(new Blob([input]),'Projection'),project=W.decode(code).data;
  const flattened=structuredClone(project);delete flattened.frame;
  const pixels=await render(project),changed=await render(flattened);
  const text=JSON.stringify(project);
  const stageNames=['private-build','17300912','20660004','depthFile','file-','"origin"','"workspace"','"view"','"cam"'];
  const invalid=[];
  for(const update of [x=>x.lens[0]=0,x=>x.anchors[0].grid='secret',x=>x.anchors[0].at[0]=Infinity,
   x=>x.anchors.push(x.anchors[0]),x=>x.anchors[0].pin[2]=0,x=>x.lens.push(4),x=>x.cam='private']){
   const q=structuredClone(share.recipe);update(q.data.frame);
   try{W.encode(q);invalid.push(false)}catch{invalid.push(true)}
  }
  const pos=d=>C.sceneActors(d).find(q=>q.id===gust.uid);
  const old=pos(project),edit=structuredClone(project);
  edit.labels[2].x+=39;edit.labels[2].y-=41;
  const moved=pos(edit);
  const again=W.encode(W.publicCopy(project,'Projection').recipe);
  window.submission8=pixels;
  return {code,stable:code===again&&code===W.encode(fromFile.recipe),identical:pixels===source,regression:changed!==source,
   immutable:input===JSON.stringify(C.serialise(s,true)),private:stageNames.filter(k=>text.includes(k)),invalid,
   displacement:[moved.x-old.x,moved.y-old.y].map(Math.round),depth:!!project.frame?.depth,fields:project.labels.every((d,i)=>
    Object.keys(s.labels[i]).every(k=>!k.startsWith('particle')||d[k]===s.labels[i][k]))};
 });
 const {code,...checks}=info;
 assert.deepEqual(checks,{stable:true,identical:true,regression:true,immutable:true,private:[],invalid:Array(7).fill(true),
  displacement:[39,-41],depth:true,fields:true});
 const res=spawnSync(process.env.ATH_PYTHON||'python',['-B','-c','from community.wire import project;import sys;sys.stdout.buffer.write(project(sys.stdin.read()))'],
  {input:code,encoding:'utf8'});
 assert.equal(res.status,0,res.stderr||res.error?.message);
 const reopened=await p.evaluate(async data=>{
  await A.openSavedScene(data);
  const rendered=C.exportCanvas(A.s,A.background,768).toDataURL();
  const next=await C.restore(C.serialise(A.s,true));
  const out=await C.exportAsync(next,await C.loadBackdrop(next),768,'cover',()=>{},new AbortController().signal);
  return [rendered===window.submission8,rendered===out.toDataURL(),A.s.frame.anchors.length];
 },JSON.parse(res.stdout));
 assert.deepEqual(reopened,[true,true,5]);
 await shot(p,'shared-particles');
 console.log('PASS projected gust, body-bound poof, free crit, targeted sonic boom, world privacy, project upload, server download and reopened PNG');
});
