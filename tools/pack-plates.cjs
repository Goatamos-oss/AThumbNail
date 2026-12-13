'use strict';
// Encode the cleaned source PNGs for the offline app. The input directory
// contains edited backgrounds only. Original YouTube art never goes in here.
const {chromium}=require('playwright-core');
const fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'),dst=path.join(root,'editor','assets');
const src=path.resolve(process.argv[2]||path.join(root,'dist','reference-plates'));
const plates=["F001","F020","P006","T024","S001","J005","W025","F015","W034","W011","F003","W028","P010","S005","J006","P003","W007","W044","F014","F017","F027","S003","S012","J007","T046","P001","T005","T028","T034","T031","MP011","T007","T085","T094","S034","P048","J028","AC003"];
const designed=['T001','F047','TB002','T012','T074','MP032'];
async function main(){
 const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome'});
 try{
  const page=await browser.newPage();
  const output={};
  const toData=file=>'data:image/png;base64,'+fs.readFileSync(file).toString('base64');
  for(const id of [...plates,...designed]){
   const png=designed.includes(id)?null:toData(path.join(src,id+'.png'));
   const data=await page.evaluate(async({id,png})=>{
    const c=document.createElement('canvas'),g=c.getContext('2d',{alpha:false});
    c.width=1600;c.height=900;
    if(png){
     const i=new Image();i.src=png;await i.decode();
     if(Math.abs(i.width/i.height-16/9)>.08)throw new Error('bad aspect ratio '+id);
     g.imageSmoothingQuality='high';g.drawImage(i,0,0,1600,900);
    }else{
     // Reconstruct the graphic-only stages in logical editor pixels.
     g.scale(1.25,1.25);let seed=257;
     const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
     function solid(color,x=0,y=0,w=1280,h=720){g.fillStyle=color;g.fillRect(x,y,w,h)}
     function grad(x,y,r,a,b){
      const fill=g.createRadialGradient(x,y,0,x,y,r);fill.addColorStop(0,a);fill.addColorStop(1,b);solid(fill);
     }
     function floor(y,tone){
      for(let j=0;j<9;j++){
       const y0=y+(720-y)*(j/9)**1.68,y1=y+(720-y)*((j+1)/9)**1.68;
       const step=n=>69+n*25;
       for(let i=-13;i<=13;i++) {
        const x=(n)=>640+(i+.5*(j%2)-.5)*step(n);
        g.fillStyle='hsl('+tone+' 12% '+(10+rand()*12+j)+ '%)';
        g.beginPath();g.moveTo(x(j),y0);g.lineTo(x(j)+step(j),y0);g.lineTo(x(j+1)+step(j+1),y1);g.lineTo(x(j+1),y1);g.closePath();g.fill();
        g.strokeStyle='rgba(2,0,14,.54)';g.lineWidth=3;g.stroke();
        solid('#ffffff15',x(j)+1,y0+2,step(j)-2,2);
       }
      }
      const mist=g.createLinearGradient(0,y,0,720);
      mist.addColorStop(0,'#06030b');mist.addColorStop(.42,'#06030b78');mist.addColorStop(1,'#06030b00');solid(mist,0,y,1280,720-y);
      grad(640,650,735,'#3e275422','#000000c9');
     }
     if(id==='T001'){
      const bands=g.createLinearGradient(0,0,1280,0);
      for(const [x,col] of [[0,'#ed00ff'],[.14,'#9712e8'],[.26,'#e92f02'],[.42,'#ffae05'],[.56,'#d10c14'],[.73,'#4df510'],[.9,'#00c1ff'],[1,'#028bea']])bands.addColorStop(x,col);
      solid(bands);g.globalCompositeOperation='screen';
      for(let i=0;i<168;i++)solid('rgba(250,248,252,'+(.1+rand()**3*.68)+')',Math.floor(rand()*1280),0,1+rand()**4*6,720);
      for(let i=0;i<112;i++)solid(i%8?'#ffffff18':'#ffffff48',0,Math.floor(rand()*720),1280,1+rand());
      grad(640,280,480,'#ffffff57','#ffffff00');g.globalCompositeOperation='source-over';
      grad(640,320,815,'#00000000','#0000005e');
     }else if(id==='MP032'){
      const sky=g.createLinearGradient(0,0,0,720);sky.addColorStop(0,'#0082f5');sky.addColorStop(1,'#90caef');solid(sky);
      for(let i=0;i<12;i++)solid('#eaf9ff4d',Math.floor(rand()*1570)-225,Math.floor(rand()*690),160+rand()*260,20+rand()*70);
     }else if(id==='F047'||id==='TB002'){
      const grass=id==='TB002';
      for(let j=0;j<48;j++)for(let i=0;i<86;i++)solid('hsl('+(grass?91:273)+' '+(grass?42:24)+'% '+(6+rand()*(grass?17:8))+'%)',i*15,j*15,16,16);
      grad(640,400,680,'#e8ffbc17','#000000f7');
     }else{
      solid('#010104');
      if(id==='T012'){
       for(let i=0;i<70;i++)solid('#ac19f708',rand()*1270,58,4+rand()*23,rand()*342);
       floor(509,244);
      }
     }
    }
    return c.toDataURL('image/webp',.94);
   },{id,png});
   output[id]=data;console.log(id,Math.round(data.length/1024)+' KiB');
  }
  const ids=Object.keys(output);
  for(let k=0;k<5;k++){
   const dict=Object.fromEntries(ids.filter((_,i)=>i%5===k).map(key=>[key,output[key]]));
   fs.writeFileSync(path.join(dst,'plates-'+(k+1)+'.js'),'/* See THIRD_PARTY.md and docs/REFERENCES.md */\nObject.assign(window.CoverLocal.photos,'+JSON.stringify(dict)+');\n');
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
