'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.on('pageerror',e=>console.error(e.stack?.slice(0,470)));
 await open('F056');
 const imgs=await p.evaluate(()=>{
  const ids=Object.keys(C.badgeCanvas.art);
  if(C.labels.filter(d=>d.type==='badge').length!==9||C.labels.some(d=>['yt-pact','yt-crown','yt-day','yt-wanted','yt-rules'].includes(d.id)))throw Error('Retired stickers should not appear for new projects');
  const canvas=C.canvas(1100,Math.ceil(ids.length/4)*187),g=canvas.getContext('2d');
  g.fillStyle='#10151c';g.fillRect(0,0,canvas.width,canvas.height);
  const errors=[];
  ids.forEach((id,i)=>{
   try{
    const f=C.byLabel[id],d=C.labelLayer(id),pic=C.labelPNG(d,532);
    if(!C.duelCredits[f.ref])errors.push(id+' has no study');
    const ratio=Math.min(244/pic.width,135/pic.height),x=i%4*275+137,y=Math.floor(i/4)*187+79;
    const a=pic.getContext('2d').getImageData(0,0,pic.width,pic.height).data;
    let total=0,edge=0;
    for(let j=3;j<a.length;j+=4)if(a[j]>150){
     ++total;const px=j>>2;
     if(px<pic.width||px>=pic.width*(pic.height-1)||px%pic.width===0||px%pic.width===pic.width-1)edge++;
    }
    if(total<750||total>a.length*.25*.985||edge>3)errors.push(id+' pixels '+total+' edges '+edge);
    g.fillStyle='#1c2430';g.beginPath();g.roundRect(x-132,y-74,265,176,7);g.fill();
    g.imageSmoothingQuality='high';g.drawImage(pic,x-pic.width*ratio/2,y-pic.height*ratio/2,pic.width*ratio,pic.height*ratio);
    g.font='500 14px "Microsoft Yahei"';g.textAlign='center';g.fillStyle='#e1edf3';g.fillText(f.name,x,y+90);
   }catch(e){errors.push(id+' '+e.message+' '+e.stack.slice(0,205))}
  });
  return {image:canvas.toDataURL(),errors};
 });
 if(process.env.ATH_QA_DIR)fs.writeFileSync(path.join(process.env.ATH_QA_DIR,'marks.png'),Buffer.from(imgs.image.split(',')[1],'base64'));
 console.log(imgs.errors);
 await p.evaluate(()=>{A.openSplit();A.step='elements';A.elementMode='3d';A.library();C.splitLines(A.s.duel)[0].center=58});
 const tab=v=>p.locator('#filter [data-action=badge-category][data-val="'+v+'"]').click({timeout:4000});
 const insert=id=>p.locator('#choices [data-action=label][data-val="yt-'+id+'"]').click({timeout:4000});
 await tab('PVP');
 assert.equal(await p.locator('#choices [data-action=label]').count(),4);
 await insert('vs-pixel');
 assert(await p.evaluate(()=>A.selected().obj.x===C.seamX(C.splitLines(A.s.duel)[0],360)));
 await shot(p,'marks-pvp');
 await tab('生存');await insert('heart-day');
 const field=k=>p.locator('[data-field="o.'+k+'"]').first();
 await field('text').fill('DAY 44',{timeout:3500});await field('text').blur();
 await tab('SMP');await insert('ban');
 await field('subtitle').fill('Test server',{timeout:3500});await field('subtitle').blur();
 await shot(p,'marks-smp');
 const verify=await p.evaluate(async()=>{
  const poster=C.labelLayer('yt-wanted'),skin=poster.posterSkin;
  A.s.labels.push(poster);
  const a=C.labelImage(poster,320).toDataURL();
  poster.posterSkin=skin==='alex'?'steve':'alex';
  const b=C.labelImage(poster,320).toDataURL();
  const save=C.serialise(A.s,true);
  const restored=await C.restore(save);
  const l=restored.labels.map(d=>[d.id,d]);
  const marks=Object.fromEntries(l);
  const row=[marks['yt-heart-day'].text,marks['yt-ban'].subtitle,marks['yt-wanted'].posterSkin===poster.posterSkin,a!==b];
  C.releaseDetached(restored);
  return row;
 });
 assert.deepEqual(verify,['DAY 44','Test server',true,true]);
 assert.deepEqual(imgs.errors,[]);
 console.log('Verified 9 shelf items and 14 preview compatibility cases, all three shelves, split alignment, editable text and skin, save and reopen.');
});
