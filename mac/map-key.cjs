'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
function mapKeyStore(app,safeStorage){
 const file=path.join(app.getPath('userData'),'curseforge-key');
 return {
  async load(){
   if(!safeStorage.isEncryptionAvailable())return '';
   try{
    const stat=await fs.lstat(file);
    if(!stat.isFile()||stat.size>4096)return '';
    return safeStorage.decryptString(await fs.readFile(file));
   }catch{return ''}
  },
  async save(value){
   if(!value){await fs.unlink(file).catch(e=>{if(e.code!=='ENOENT')throw e});return true}
   if(!safeStorage.isEncryptionAvailable())return false;
   const temp=file+'.'+randomUUID();
   try{
    await fs.writeFile(temp,safeStorage.encryptString(value),{mode:0o600,flag:'wx'});
    await fs.rename(temp,file);return true;
   }finally{await fs.unlink(temp).catch(()=>{})}
  }
 };
}
module.exports={mapKeyStore};
