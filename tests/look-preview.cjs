'use strict';
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 await open('P003');
 const state=()=>p.evaluate(()=>JSON.stringify([A.s,localStorage.getItem('athumbnail.appearance.v2')]));
 const before=await state(), root=()=>p.getAttribute('html','data-ui');
 const original=await root();
 await p.evaluate(()=>A.openAppearance());
 await p.click('[data-theme=ore]');await p.click('#skin-peek');
 const shape=()=>p.evaluate(()=>['#steps','#library','#inspector','#choices','#canvas-tools','#layers'].map(k=>{
  const n=document.querySelector(k),r=n.getBoundingClientRect();
  return [k,Math.round(r.left),Math.round(r.width),!!n.offsetWidth,document.documentElement.dataset.desk];
 }));
 const rows={};
 for(const [width,height] of [[1366,768],[1024,730],[390,844],[320,714]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(180);
  const order=await p.locator('[data-theme]').evaluateAll(nodes=>nodes.map(b=>b.dataset.theme));
  const styles=new Set();
  for(let i=0;i<order.length;i++){
   const theme=await root();styles.add(theme);
   const details=await p.evaluate(()=>{
    const nodes=[...document.querySelectorAll('#look-test button')].filter(n=>!n.hidden),r=document.querySelector('#look-test').getBoundingClientRect();
    return [r.left,r.right,r.top,r.bottom,nodes.filter(n=>{
     let r=n.getBoundingClientRect();
     return r.width<31||r.height<31||!n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||n.scrollWidth>n.clientWidth+2;
    }).map(n=>n.id)];
   });
   assert.deepEqual(details[4],[],theme+' @'+width+JSON.stringify(details));
   assert(details[0]>=0&&details[1]<=width&&details[2]>height*.68&&details[3]<=height,theme+width+' dock '+details);
   if(['ore','ore-plus'].includes(theme))rows[theme]=await shape();
   if(width===1366||width===390)await shot(p,'look-'+width+'-'+theme);
   if(i%2)await p.click('#look-next');else await p.keyboard.press('ArrowRight');
   await p.waitForTimeout(95);
  }
  assert.equal(styles.size,8);
  assert.equal(await root(),'ore');
  for(let i=0;i<rows.ore.length;i++){
   const a=rows.ore[i],b=rows['ore-plus'][i];
   assert.equal(a[4],'false');assert.equal(b[4],'false');assert.equal(a[3],b[3]);
   assert(Math.abs(a[1]-b[1])<=4&&Math.abs(a[2]-b[2])<=6,'Rail changed '+width+' '+a+' / '+b);
  }
 }
 await p.keyboard.press('ArrowLeft');assert.notEqual(await root(),'ore');
 await p.keyboard.press('Escape');assert.equal(await root(),'ore');assert(await p.isVisible('#skin-peek'));
 await p.setViewportSize({width:1366,height:768});
 await p.click('[data-theme=paper]');await p.click('#skin-peek');
 await p.click('#look-next');
 const final=await root();
 await p.click('#look-choose');assert.equal(await root(),final);
 await p.keyboard.press('Escape');assert.equal(await root(),original);assert.equal(await state(),before);
 console.log('PASS all eight editor themes, four sizes, preview only, rails, back, draft, cancel');
},{supporter:true});
