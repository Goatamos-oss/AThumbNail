'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('CS001');
 await p.evaluate(()=>{A.selectObject('winterhorse');A.refresh()});
 const field='#properties [data-field="o.mobRider"]';
 await p.waitForSelector(field,{state:'attached'});
 assert.equal(await p.inputValue(field),'hero');
 await p.selectOption(field,'');
 await p.waitForFunction(()=>!A.s.labels[0].mobRider);
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>A.s.labels[0].mobRider==='hero');
 await shot(p,'mount-rider');
 const result=await p.evaluate(async()=>{
  const s=C.template('CS001'),h=s.labels.find(d=>d.uid==='winterhorse'),a=s.actors[0];
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const restored=await C.restore(C.serialise(s,true));
  C.validateScene(restored);
  check(!a.mask&&restored.labels[0].mobRider===a.id,'missing rider');
  const W=C.workshop,portable=W.decode(W.encode(W.publicCopy(restored,'Rider').recipe)).data;
  check(portable.labels[0].mobRider===portable.actors[0].id,'workshop lost rider');
  const pasted=A.materialize(s,{actors:[a],labels:[h],fx:[],stands:[],groups:[]});
  check(pasted.actors[0].id!==a.id&&pasted.actors[0].id===pasted.labels[0].mobRider,'copy points to original');
  const alone=A.materialize(s,{actors:[],labels:[h],fx:[],stands:[],groups:[]});
  check(!alone.labels[0].mobRider,'a loose horse stole the original rider');
  const merged=C.applyForeground(s,s,'add');
  check(merged.actors[1].id===merged.labels[1].mobRider&&merged.labels[0].mobRider===a.id,'merged riders');
  const invalid=structuredClone(s);invalid.labels[0].mobRider={};
  let rejected=false;try{C.validateScene(invalid)}catch{rejected=true}
  check(rejected,'invalid id');
  const asyncCanvas=await C.exportAsync(restored,A.background,1920);
  check(C.workerExport(restored,1920)&&asyncCanvas.toDataURL()===C.exportCanvas(s,A.background,1920).toDataURL(),'worker pixels');
  s.fx=[];s.weather2D.enabled=false;
  const draw=(props={},solo='',moving=false)=>{
   const t={...s,labels:[{...h,...props}]},canvas=C.canvas(640,360);
   let original;
   const frame=C.drawCover(canvas,t,A.background,640,solo,moving,job=>{
    const sprite=C.actorRender(job.a,job.height,job.light,job.interactive);
    if(job.a.id===a.id)original=sprite;
    return sprite;
   });
   const box=frame.boxes.find(b=>b.uid===a.id),cut=box.sprite;
   if(!original.parts)return {leg:0,arm:0,hit:false,raw:true,url:canvas.toDataURL()};
   let leg=0,arm=0,hit=false;
   for(let i=0;i<original.parts.length;i++){
    const j=i*4+3,delta=original.alpha[j]-cut.alpha[j];
    if(!delta)continue;
    check(delta>=0&&(original.parts[i]&4),'a near pixel was cut');
    if((original.parts[i]&3)===2){arm++;continue}
    leg++;
    if(hit||delta<250||box.angle)continue;
    const b=cut.bounds,tx=i%cut.w,ty=Math.floor(i/cut.w);
    const x=box.x+((tx+.5-b.left)/b.w-.5)*box.w,y=box.y+((ty+.5-b.top)/b.h-.5)*box.h;
    hit=C.pickAt(frame.boxes,x,y)?.uid===h.uid;
   }
   return {leg,arm,hit,raw:cut===original,url:canvas.toDataURL()};
  };
  const first=draw(),none=draw({mobRider:undefined});
  check(first.leg>500&&first.hit&&first.url!==none.url,'the far leg still covers the saddle '+[first.leg,first.hit]);
  const hidden=draw({visible:false});
  check(hidden.raw&&hidden.url===draw({opacity:0}).url&&hidden.url===draw({x:h.x+2400}).url,'ghost cutout');
  check(draw({},a.id).raw,'mount leaked into isolated export');
  check(draw({},'',true).leg>100,'drag preview');
  check(draw({flip:true}).leg!==first.leg,'flip');
  check(draw({angle:h.angle+25}).leg!==first.leg,'rotation');
  check(draw().url===first.url,'cached cutout changed after edit');
  a.rotation=18;
  const turned=draw();check(turned.leg!==first.leg,'rider rotation');
  return [first.leg,first.arm];
 });
 console.log('PASS riding depth, picking, editor, hidden/solo, transforms, duplication, workshop, undo and worker export',result);
});
