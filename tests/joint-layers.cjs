'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('CS001');
 const root='#properties .joint-layers',target=root+' [data-depth-target]';
 const click=(cmd,i)=>p.click(root+' [data-depth-cmd='+cmd+'][data-part="'+i+'"]');
 await p.keyboard.press('Control+k');await p.fill('#tool-query','关节图层');await p.keyboard.press('Enter');
 await p.waitForSelector(root);
 await p.evaluate(()=>A.layerTree.show(true));
 await p.click('[data-layer-row=hero] [data-layer-do=joints]');
 await click('front',2);
 assert.equal(await p.evaluate(()=>A.s.actors[0].jointDepth[2]),1);
 await shot(p,'joint-levels');
 await p.selectOption(target,'winterhorse');
 const active=(cmd,i)=>p.getAttribute(root+' [data-depth-cmd='+cmd+'][data-part="'+i+'"]','aria-pressed');
 assert.equal(await active('below',5),'true');
 assert.equal(await active('above',4),'true');
 await shot(p,'joint-horse');
 const picture=()=>p.evaluate(()=>C.exportCanvas(A.s,A.background,640).toDataURL());
 const ride=await picture();
 await click('above',5);
 assert.ok(await picture()!==ride);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.s.labels[0].mobRider==='hero');
 assert.ok(await picture()===ride);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.s.labels[0].jointParts);
 await click('below',5);
 assert.ok(await picture()===ride);
 await click('ride',0);
 await p.click('#properties details[data-id="动作"] summary');
 await p.click('#properties [data-action=pose-studio]');
 await p.click('.rig-parts [data-joint="ll"]');await p.click('.jl-rig summary');
 await p.click('#rig-depth [data-depth-cmd=back]');await shot(p,'joint-studio');
 await p.click('#rig-apply');await p.waitForFunction(()=>!document.querySelector('#rig-depth'));
 assert.deepEqual(await p.evaluate(()=>A.s.actors[0].jointDepth),[0,0,1,0,0,-1,0,0]);
 await p.click('[data-layer-row=hero] [data-layer-do=locked]');
 await p.click('[data-layer-row=hero] [data-layer-do=joints]');
 assert.ok(await p.isDisabled(root+' [data-depth-cmd=front][data-part="3"]'));
 await p.click('[data-layer-row=hero] [data-layer-do=locked]');
 const proof=await p.evaluate(async()=>{
  const must=(x,msg)=>{if(!x)throw Error(msg)};
  const J=C.jointLayers,s=C.template('CS001'),a=s.actors[0],horse=s.labels[0];
  J.setParts(horse,a.id,40);
  const snap=(actor,roles=true)=>C.actorRender(actor,640,{...C.defaultLight,mountParts:roles});
  const depth=level=>{J.setDepth(a,2,level);return snap(a)};
  const orig=depth(0),back=depth(-1),front=depth(1),again=depth(0);
  const parts=new Set(),rgb=s=>s.img.toDataURL();
  let gained=0,lost=0;
  for(let i=0;i<front.parts.length;i++){
   const f=front.parts[i]>>3,b=back.parts[i]>>3;
   parts.add(f);if(f===3&&b!==3)gained++;if(b===3&&f!==3)lost++;
  }
  must(gained>100&&!lost,'wrong priority '+[gained,lost]);
  must(rgb(orig)===rgb(again)&&JSON.stringify(back.anchors)===JSON.stringify(front.anchors),'depth moved a joint');
  must(parts.has(7)&&parts.has(3)&&parts.has(4)&&parts.has(5)&&parts.has(6),'equipment/leg/arm IDs '+[...parts]);
  J.setDepth(a,2,2);J.setDepth(a,3,-1);
  const file={...C.labelLayer('aim-ring'),uid:'flag',id:'file',behind:false,bind:'',x:640,y:360,width:1800,angle:8,
   placeholder:{w:16,h:11,color:'#0c489a'},opacity:100,slant:.08,flip:true};
  s.labels.push(file);C.validateScene(s);
  const draw=()=>{
   const image=C.canvas(640,360),frame=C.drawCover(image,s,A.background,640);
   let picks=0;
   for(let x=0;x<1280;x+=9)for(let y=0;y<720;y+=9)if(C.pickAt(frame.boxes,x,y)?.uid===a.id)picks++;
   return {picks,image:image.toDataURL()};
  };
  const allOver=draw();
  J.setParts(file,a.id,255^(1<<1));const head=draw();
  J.setParts(file,a.id,0);const exposed=draw();
  must(allOver.picks===0&&head.picks>50&&head.picks<exposed.picks,'joint-aware picking '+[allOver.picks,head.picks,exposed.picks]);
  J.setParts(file,a.id,255);must(draw().image===allOver.image,'normal order changed');
  J.setParts(file,a.id,6);
  const restored=await C.restore(C.serialise(s,true)),W=C.workshop;
  const portable=W.decode(W.encode(W.publicCopy(restored,'Riding').recipe)).data;
  must(portable.actors[0].jointDepth[2]===2&&portable.labels[0].jointParts[0][1]===40,'public copy');
  const pixels=C.exportCanvas(s,A.background,1920),render=await C.exportAsync(restored,A.background,1920);
  must(render.toDataURL()===pixels.toDataURL(),'worker export drift');
  const merged=C.applyForeground(s,s,'add');
  must(merged.actors[1].id===merged.labels.at(-1).jointParts[0][0],'merged joint links');
  const packet=A.materialize(s,{actors:[a],labels:[horse],fx:[],groups:[],stands:[]});
  must(packet.labels[0].jointParts[0][0]===packet.actors[0].id,'duplicate joints');
  const copy=A.materialize(s,{actors:[],labels:[horse],fx:[],groups:[],stands:[]});
  must(!copy.labels[0].jointParts,'dangling copy');
  for(const breakIt of [s=>s.actors[0].jointDepth[0]=9,s=>s.actors[0].jointDepth[2]=.12,
   s=>s.labels[0].jointParts=[[a.id,256]],s=>s.labels[0].jointParts=[[a.id,2],[a.id,0]]]){
   const bad=structuredClone(s);breakIt(bad);let invalid=false;try{C.validateScene(bad)}catch{invalid=true}must(invalid,'unsafe joint data');
  }
  return {gained,head:head.picks,body:exposed.picks};
 });
 console.log('PASS joint layers, rig, lock, undo, mount and image occlusion, selection, order, projects and worker',proof);
});
