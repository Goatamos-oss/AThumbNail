'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.join(__dirname,'..');
async function main(){
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 const dims=[16,24,32,48,64,96,128,256];
 try{
  const page=await browser.newPage();
  const pngs=await page.evaluate(async({dims,src})=>{
   const image=new Image();image.src=src;await image.decode();
   return dims.map(size=>{
    const c=document.createElement('canvas');c.width=c.height=size;
    c.getContext('2d').drawImage(image,0,0,size,size);
    return c.toDataURL().split(',')[1];
   });
  },{dims,src:'data:image/svg+xml;base64,'+fs.readFileSync(path.join(root,'editor','icon.svg')).toString('base64')});
  const header=Buffer.alloc(6+dims.length*16);
  header.writeUInt16LE(1,2);header.writeUInt16LE(dims.length,4);
  let offset=header.length;
  const parts=pngs.map((data,i)=>{
   const png=Buffer.from(data,'base64'),k=6+i*16;
   header[k]=header[k+1]=dims[i]%256;header.writeUInt16LE(1,k+4);header.writeUInt16LE(32,k+6);
   header.writeUInt32LE(png.length,k+8);header.writeUInt32LE(offset,k+12);
   offset+=png.length;return png;
  });
  fs.writeFileSync(path.join(root,'windows','AThumbNail.ico'),Buffer.concat([header,...parts]));
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
