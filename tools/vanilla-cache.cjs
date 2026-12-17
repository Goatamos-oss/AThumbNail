'use strict';
// Build/test cache. Serve only the exact bytes and ranges pinned by this checkout.
// No local data or client archive is added to the executable.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),cache=path.join(root,'dist','test-cache'),window={};
for(const file of ['vanilla-index.js','profiles.js'])
 vm.runInNewContext(fs.readFileSync(path.join(root,'editor',file),'utf8'),{window});
const files=new Map();
for(const [v,data] of Object.entries(window.VanillaIndex))
 files.set('https://piston-data.mojang.com/v1/objects/'+data.object+'/client.jar',{...data,local:'vanilla-'+v+'.jar'});
for(const [name,,hash] of window.JavaProfiles)
 files.set('https://textures.minecraft.net/texture/'+hash,{hash,local:path.join('official-skins',name+'.png')});
for(const [,,id,hash=id] of window.JavaCapes)
 files.set('https://textures.minecraft.net/texture/'+id,{hash,local:path.join('official-capes',id+'.png')});
const matches=(bytes,hash)=>createHash('sha256').update(bytes).digest('hex')===hash.padStart(64,'0');
async function resources(route){
 const req=route.request();let file=files.get(req.url());
 if(!file)return route.abort();
 const segment=[...(file.models||[]),...(file.recipes||[])].find(p=>req.headers().range==='bytes='+p.start+'-'+(p.end-1));
 if(segment)file={...file,...segment};
 const {start,end,size,hash,local}=file,partial=start!=null;
 if(req.method()!=='GET'||(partial&&req.headers().range!=='bytes='+start+'-'+(end-1)))return route.abort();
 const dest=path.join(cache,hash),src=process.env.ATHUMBNAIL_RESOURCES&&path.join(process.env.ATHUMBNAIL_RESOURCES,local);
 let bytes=fs.existsSync(dest)?fs.readFileSync(dest):null;
 if(!bytes||!matches(bytes,hash)){
  if(src&&fs.existsSync(src))bytes=fs.readFileSync(src);
  else{
   const response=await route.fetch({maxRedirects:0,timeout:30000});
   if(!response.ok())throw Error('Could not fetch '+local+' ('+response.status()+')');
   bytes=await response.body();
  }
  if(partial&&bytes.length===size)bytes=bytes.subarray(start,end);
  if(!matches(bytes,hash))throw Error('Unexpected SHA-256 for '+local);
  fs.mkdirSync(cache,{recursive:true});fs.writeFileSync(dest,bytes);
 }
 const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','Content-Type':partial?'application/octet-stream':'image/png'};
 if(partial)headers['Content-Range']='bytes '+start+'-'+(end-1)+'/'+size;
 await route.fulfill({status:partial?206:200,body:bytes,headers});
}
module.exports={resources,files,players:window.JavaProfiles};
