'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 await open('T005');
 const add=async(name,id)=>{
  const node=p.locator('#properties > details[data-id="'+name+'"]');
  if(!await node.evaluate(n=>n.open))await node.locator(':scope > summary').click();
  await node.locator('[data-action=fx][data-val="'+id+'"]').click();
  await p.waitForFunction(k=>A.s.fx.some(f=>f.id===k),id);
 };
 await p.evaluate(()=>A.run('look'));
 await add('一键打光','blade-glint');
 const facts=await p.evaluate(()=>{
  const s=A.s,f=s.fx.find(v=>v.id==='blade-glint'),a=A.actor();
  const marks=C.planMarks(a,s.background.keptFeet?.[a.id]);
  const match=C.resolvedFx(f,new Map([[a.id,marks]]));
  const speck=C.effectImage(f,630),g=speck.getContext('2d');
  const pix=(x,y)=>Array.from(g.getImageData(x,y,1,1).data);
  return {bind:f.bind===a.id,tip:f.anchor,match:[match.x,match.y],point:marks[f.anchor],
   middle:pix(315,315),edge:pix(0,0),ray:pix(475,315)[3],above:pix(475,233)[3]};
 });
 assert(facts.bind&&facts.tip.endsWith('Tip'));assert.deepEqual(facts.match,facts.point);
 assert(facts.middle.every(c=>c>240)&&facts.edge[3]===0&&facts.ray>facts.above);
 const frame=async name=>{
  if(!process.env.ATH_QA_DIR)return;
  const data=await p.evaluate(()=>{const c=C.canvas(1,1);C.drawCover(c,A.s,A.background);return c.toDataURL().split(',')[1]});
  fs.writeFileSync(path.join(process.env.ATH_QA_DIR,name+'.png'),Buffer.from(data,'base64'));
 };
 await frame('glint');
 await add('氛围','mist-bank');
 await shot(p,'layered-mist-editor');
 const info=await p.evaluate(async()=>{
  const s=A.s,f=s.fx.find(v=>v.id==='mist-bank'),g=s.fx.find(v=>v.id==='blade-glint');
  const hash=i=>C.effectImage(i,360).toDataURL();
  const front=C.mistLayer(f,false),back=C.mistLayer(f,true);
  const draw=state=>{const c=C.canvas(1,1);C.drawCover(c,state,A.background,640);return c.toDataURL()};
  const render=draw(s);
  const copy=await C.restore(JSON.parse(JSON.stringify(C.serialise(s,true))));
  const invalid=[{mistScale:-4},{mistSeed:0},{mistX:Infinity},{mistShade:101}];
  let rejected=0;
  for(const x of invalid){
   try{C.validateScene({...s,fx:[{...f,...x}]})}catch{rejected++}
  }
  return {variants:hash(front)!==hash(back)&&hash({...front,mistSeed:586})!==hash(front),
   replay:hash(front)===hash(structuredClone(front)),project:draw(copy)===render,
   zero:draw({...s,fx:[{...f,opacity:0}]})===draw({...s,fx:[]}),
   split:draw({...s,fx:[{...f,mistDepth:0}]})!==draw({...s,fx:[{...f,mistDepth:100}]}),
   rejected,glare:hash(g)!==hash({...g,glare:0,spikes:0})};
 });
 assert.deepEqual(info,{variants:true,replay:true,project:true,zero:true,split:true,rejected:4,glare:true});
 await frame('layered-mist');
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>!A.s.fx.some(v=>v.id==='mist-bank'));
 await p.keyboard.press('Control+y');
 await p.waitForFunction(()=>A.s.fx.some(v=>v.id==='mist-bank'));
 await p.evaluate(()=>A.run('vault','sidebar'));
 await p.click('#vault-nav [data-group="魔法与光效"]');
 await p.waitForSelector('#vault-grid canvas[data-asset=orb]');
 await p.click('#vault-grid canvas[data-asset=orb]');
 await p.click('#vault-add');
 await p.waitForFunction(()=>A.s.fx.some(C.isOrb));
 assert.equal(await p.evaluate(()=>A.right),'look');
 console.log('Specular glints follow the held edge. Mist split, controls, deterministic replay, undo, rejected fields and light elements in the vault passed.');
});
