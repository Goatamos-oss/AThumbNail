'use strict';
// Local visual QA, no image output is included in the distribution.
// node tools/mob-gallery.cjs --pack=26.2 --only=wolf,fox --pose=sit
const fs=require('node:fs'),path=require('node:path');
const arg=(name,fallback)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]||fallback;
const dir=process.env.ATH_QA_DIR||'dist/proof',options={
 only:arg('only','').split(',').filter(Boolean),pose:arg('pose','idle'),yaw:+arg('yaw',31),pitch:+arg('pitch',12),
 cols:+arg('cols',6),size:+arg('size',172),pack:arg('pack','26.2'),marks:process.argv.includes('--bones')
};
fs.mkdirSync(dir,{recursive:true});
require('../tests/editor-page.cjs')(async({open,p})=>{
 await open('F056');
 const result=await p.evaluate(async({only,pose,yaw,pitch,cols,size:s,pack,marks})=>{
  if(C.pack.version!==pack)await C.selectPack(pack);
  const all=only.length?only.flatMap(k=>C.mobGroups[k]?C.mobFilter(k):[C.mobId(k)]):C.mobFilter();
  const c=C.canvas(cols*s,Math.ceil(all.length/cols)*(s+14)),g=c.getContext('2d'),missing=[];
  g.fillStyle='#0f131a';g.fillRect(0,0,c.width,c.height);
  for(const [i,id] of all.entries()){
   const x=i%cols*s,y=Math.floor(i/cols)*(s+14);
   g.fillStyle='#343e50';g.fillRect(x+2,y+2,s-4,s+10);
   const d=C.labelLayer(id,{mobYaw:yaw,mobPitch:pitch,mobPose:Object.hasOwn(C.mobMoves(id),pose)?pose:'idle',phase:19});
   const a=C.mobActor(d);
   if(!a){missing.push(id);continue}
   a.mobHandles=marks;
   const sprite=C.actorRender(a,id==='mob-ender-dragon'?125:330,C.defaultLight,false,null,false),t=sprite.img;
   const k=(s-14)/Math.max(t.width,t.height),X=x+s*.5-t.width*k*.5,Y=y+s*.48-t.height*k*.5;
   g.drawImage(t,X,Y,t.width*k,t.height*k);
   const labels=Object.keys(sprite.anchors).filter(n=>n.startsWith('joint:'));
   if(marks)for(const key of labels){
    const [u,v]=sprite.anchors[key];
    g.beginPath();g.arc(X+u*k,Y+v*k,2,0,Math.PI*2);g.fillStyle='#80ffea';g.fill();g.stroke();
   }
   g.fillStyle='white';g.textAlign='center';g.font='13px Microsoft YaHei, sans-serif';
   g.fillText(C.mobs[id][0]+(marks?' · '+labels.length:''),x+s*.5,y+s+4);
  }
  return {png:c.toDataURL().split(',')[1],missing,count:all.length};
 },options);
 const file=path.join(dir,arg('name','mob-'+options.pack)+'.png');
 fs.writeFileSync(file,Buffer.from(result.png,'base64'));console.log('Gallery',result.count,result.missing,file);
});
