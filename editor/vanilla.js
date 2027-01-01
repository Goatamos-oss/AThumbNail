/* The application caches verified texture ranges, never a runnable client.
   The index is pinned to Mojang version manifests. Players are independent
   profile snapshots. Never serve a drawing under somebody's account name. */
(()=>{
'use strict';
const C=window.CoverStudio,index=window.VanillaIndex;
const versions=Object.keys(index);
const players=window.JavaProfiles.map(([name,uuid,hash,slim])=>({
 id:name.toLowerCase(),name,uuid,hash,slim,texture:null
}));
const L=window.CoverLocal={
 names:window.VanillaLabels,plates:[],players,packs:Object.fromEntries(versions.map(v=>[v,null])),
 pool:[],defaultVersion:'26.2',photos:{},cards:{}
};
const held=new Map(),jobs=new Map();
const vanilla=C.vanilla={players,versions,storage:true};
const check=(pass,message)=>{if(!pass)throw Error(message)};
const sum=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
const hashOK=async(b,hash)=>b instanceof Uint8Array&&b.byteLength&&await sum(b)===hash.padStart(64,'0');
const uri=b=>{
 let raw='';
 for(let i=0;i<b.length;i+=0x4000)raw+=String.fromCharCode(...b.subarray(i,i+0x4000));
 return 'data:image/png;base64,'+btoa(raw);
};
function imageIndex(b){
 const data=uri(b);
 if(!held.has(data))held.set(data,L.pool.push(data)-1);
 return held.get(data);
}
let database;
async function store(hash,value){
 try{
  if(!database)database=new Promise((resolve,reject)=>{
   const req=indexedDB.open('AThumbNail.Vanilla',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('content');
   req.onerror=req.onblocked=()=>reject(Error('无法使用本地缓存'));
   req.onsuccess=()=>resolve(req.result);
  });
  const db=await database;
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('content',value?'readwrite':'readonly'),table=tx.objectStore('content');
   const req=value?table.put(value,hash):table.get(hash);
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=tx.onerror=()=>reject(tx.error);
  });
 }catch{vanilla.storage=false;return null}
}
async function getBytes(url,max,segment){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),segment?32000:10000);
 try{
  const headers=segment?{Range:'bytes='+segment.start+'-'+(segment.end-1)}:{};
  // WebView2's HTTP cache may replay an earlier full response to a
  // different Range request. Verified segments already have a local cache.
  const r=await fetch(url,{headers,cache:segment?'no-store':'default',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:ctrl.signal});
  check((r.status===200||r.status===206)&&r.body,'下载服务暂不可用');
  const whole=segment&&r.status===200&&Number(r.headers.get('content-length'))!==max;
  if(whole&&segment.fallback)return await segment.fallback(r,segment);
  // Never fetch several whole archives on a server ignoring Range.
  if(whole&&segment.optional){await r.body.cancel();throw Error('无法分段读取资源')}
  const limit=whole?segment.size:max;
  check(Number(r.headers.get('content-length'))<=limit,'文件过大');
  const reader=r.body.getReader(),out=new Uint8Array(limit);
  let used=0;
  try{
   while(true){
    const {done,value}=await reader.read();if(done)break;
    if(used+value.length>limit){await reader.cancel();throw Error('文件过大')}
    out.set(value,used);used+=value.length;
   }
  }finally{reader.releaseLock()}
  if(whole){
   check(used===limit,'原版资源没有下完');
   return out.slice(segment.start,segment.end);
  }
  return out.slice(0,used);
 }finally{clearTimeout(timer)}
}
async function verified(hash,fetcher){
 let b=await store(hash);
 if(await hashOK(b,hash))return b;
 for(let i=0;i<2;i++){
  try{
   b=await fetcher(i);
   check(await hashOK(b,hash),'资源校验没有通过');
   await store(hash,b);return b;
  }catch(e){if(i||e.name==='AbortError'||navigator.onLine===false)throw e}
 }
}
const prefix='assets/minecraft/textures/';
vanilla.textureKey=key=>{
 if(key==='palettes/trim_base')return 'trims/color_palettes/trim_palette';
 if(/^palettes\/trim\/[a-z0-9_]+$/.test(key))return 'trims/color_palettes/'+key.slice(14);
 if(key==='entity/snow_golem')return 'entity/snow_golem/snow_golem';
 if(key==='entity/banner_base')return 'entity/banner/banner_base';
 if(key==='entity/phantom'||key==='entity/phantom_eyes')return 'entity/phantom/'+key.slice(7);
 if(key==='entity/spider_eyes')return 'entity/spider/spider_eyes';
 if(key==='entity/blaze')return 'entity/blaze/blaze';
 const mob=C.legacyMobKey?.(key);if(mob)return mob;
 if(key==='entity/trident')return 'entity/trident/trident';
 const animal=/^entity\/(pig|chicken|cow)\/(temperate|cold|warm)_\1$/.exec(key);
 if(animal)return 'entity/'+animal[1]+'/'+animal[1]+'_'+animal[2];
 if(/^entity\/shield_base(_nopattern)?$/.test(key))return 'entity/shield/'+key.slice(7);
 return key;
};
const classicEntities={
 'entity/steve':'entity/player/wide/steve','entity/alex':'entity/player/slim/alex',
 'entity/elytra':'entity/equipment/wings/elytra','entity/chicken':'entity/chicken/temperate_chicken',
 'entity/cow/cow':'entity/cow/temperate_cow','entity/cow/mooshroom':'entity/cow/red_mooshroom',
 'entity/pig/pig':'entity/pig/temperate_pig','entity/sheep/sheep_fur':'entity/sheep/sheep_wool',
 'entity/iron_golem':'entity/iron_golem/iron_golem','entity/snowman':'entity/snow_golem',
 'entity/squid':'entity/squid/squid','entity/endercrystal/endercrystal':'entity/end_crystal/end_crystal',
 'environment/sun':'environment/celestial/sun','misc/enchanted_item_glint':'misc/enchanted_glint_item'
};
const classicName=raw=>vanilla.textureKey(classicEntities[raw]||C.packEd.classicKey(raw));
vanilla.classicName=classicName;
function keyFor(name,legacy){
 if(!name.startsWith(prefix)||!name.endsWith('.png'))return null;
 const raw=name.slice(prefix.length,-4),key=legacy?classicName(raw):vanilla.textureKey(raw);
 if(C.gameTexture?.(key))return key;
 if(/^entity\/(?:banner\/banner_base|shulker\/shulker(?:_[a-z_]+)?|conduit\/base|decorated_pot\/decorated_pot_(?:base|side))$/.test(key))return key;
 if(/^entity\/(?:chest|bed|signs(?:\/hanging)?)\/[a-z0-9_]+$/.test(key))return key;
 if(C.mobTiles?.has(key)||/^environment\/(?:clouds|snow|rain|end_sky|celestial\/(?:sun|end_flash|moon\/[a-z_]+))$/.test(key))return key;
 if(key==='entity/equipment/wings/elytra'||key==='font/ascii'||key==='entity/trident/trident'||key==='entity/trident_riptide'||key==='entity/projectiles/arrow'||key==='entity/projectiles/tipped_arrow'||key==='entity/end_crystal/end_crystal'||/^misc\/enchanted_glint_(item|armor)$/.test(key))return key;
 return /^(?:block|item|gui\/sprites\/hud(?:\/heart)?|entity\/(?:equipment\/humanoid(?:_leggings)?|player\/(?:wide|slim)|shield)|trims\/(?:color_palettes|entity\/humanoid(?:_leggings)?)|mob_effect|particle)\/[a-z0-9_]+$/.test(key)?key:null;
}
// Desktop Java used plural folders until the flattening. Treat the old images
// as an overlay; model rules, newer blocks and recipes stay on the active base.
// The .athumb contains a version ID, never the user's JAR or a copy of its PNGs.
const historic={
 '1.8.9':{edition:'classic8',object:'3870888a6c3d349d3771a3e9d16c9bf5e076b908',size:8461484,start:2250747,end:5585399,png:1043,
  hash:'95c1c17bd7ec19fd0b58f285465407e78f86cb319c8d14eb3694998fc975049d'},
 '1.12.2':{edition:'classic12',object:'0f275bc1547d01fa5f56ba34bdc87d981ee12daf',size:10180113,start:2468897,end:5614247,png:1406,
  hash:'3a635b25d51bdbdd38dbb6eae6bbce6b566bc973544c2628b09a14e1fe1ab840'}
};
const classicReady=new Map(),classicJobs=new Map();
vanilla.historic=Object.freeze(Object.keys(historic));
vanilla.isClassic=v=>typeof v==='string'&&Object.hasOwn(historic,v);
vanilla.classicReady=v=>classicReady.get(v);
vanilla.classic=async(version,file)=>{
 check(vanilla.isClassic(version),'未知的 Java 材质版本');
 const meta=historic[version];
 if(!file&&classicReady.has(version))return classicReady.get(version);
 if(!file&&classicJobs.has(version))return classicJobs.get(version);
 const run=async()=>{
  let bytes;
  if(file){
   if(file.size!==meta.size)return null;
   bytes=new Uint8Array(await file.slice(meta.start,meta.end).arrayBuffer());
   if(!await hashOK(bytes,meta.hash))return null;
   await store(meta.hash,bytes);
  }else{
   const url='https://piston-data.mojang.com/v1/objects/'+meta.object+'/client.jar';
   try{bytes=await verified(meta.hash,()=>getBytes(url,meta.end-meta.start,meta))}
   catch{if(classicReady.has(version))return classicReady.get(version);
    throw Error(C.i18n?.english?'Java '+version+' unavailable. Import your local '+version+'.jar.':
     '未取得 Java '+version+' 原版材质，请在「材质包」导入本机 '+version+'.jar。')}
  }
  if(classicReady.has(version))return classicReady.get(version);
  const images=unpack(bytes,version,meta);
  const assets=Object.fromEntries(Object.entries(images).map(([key,id])=>[key,L.pool[id]]));
  const pack=Object.freeze({name:'Java · '+version,edition:meta.edition,preset:version,assets:Object.freeze(assets)});
  classicReady.set(version,pack);return pack;
 };
 if(file)return run();
 const job=run().finally(()=>classicJobs.delete(version));
 classicJobs.set(version,job);return job;
};
vanilla.importClassic=async file=>{
 const version=vanilla.historic.find(v=>file.size===historic[v].size);
 return version?vanilla.classic(version,file):null;
};
function unpack(data,version,legacy){
 const textures=Object.create(null);let error,count=0;
 const zip=new fflate.Unzip(file=>{
  if(file.name.startsWith(prefix)&&file.name.endsWith('.png'))count++;
  const key=keyFor(file.name,legacy);if(!key)return;
  const parts=[];
  file.ondata=(e,chunk,end)=>{
   if(e){error=e;return}
   if(chunk)parts.push(chunk);
   if(!end)return;
   const b=new Uint8Array(parts.reduce((n,c)=>n+c.length,0));
   let i=0;for(const c of parts){b.set(c,i);i+=c.length}
   if(b.length<24||b[0]!==137||b[1]!==80||b[2]!==78||b[3]!==71)error=Error('原版图片无法读取 '+key);
   else textures[key]=imageIndex(b);
  };
  file.start();
 });
 zip.register(fflate.UnzipInflate);
 // Feeding thousands of tiny records in one push can exhaust the JS stack.
 for(let i=0;i<data.length;i+=32768)zip.push(data.subarray(i,i+32768),i+32768>=data.length);
 if(error)throw error;
 check(count===(legacy||index[version]).png,'原版图集不完整');
 if(legacy){
  for(const key of ['block/grass_block_side','block/grass_block_top','block/cobblestone','block/oak_planks','block/glass',
   'block/lever','block/piston_top','block/cobweb','block/diamond_ore','item/diamond_sword','entity/player/wide/steve',
   'entity/equipment/humanoid/diamond','entity/equipment/humanoid_leggings/iron'])
   check(Object.hasOwn(textures,key),'缺少 Java '+version+' 贴图 '+key);
  if(textures['misc/enchanted_glint_item']!=null)textures['misc/enchanted_glint_armor']=textures['misc/enchanted_glint_item'];
  if(version==='1.8.9'&&textures['block/redstone_dust_line0']!=null)textures['block/redstone_dust_line1']=textures['block/redstone_dust_line0'];
  return textures;
 }
 for(const key of ['block/grass_block_side','block/stone','item/diamond_sword','entity/player/wide/steve','entity/player/slim/alex',
  'entity/shield/shield_base_nopattern','entity/trident/trident','trims/color_palettes/trim_palette','trims/entity/humanoid/sentry',
  ...['humanoid','humanoid_leggings'].flatMap(part=>['diamond','netherite','iron','gold','chainmail','leather','copper'].map(mat=>'entity/equipment/'+part+'/'+mat))]){
  check(Object.hasOwn(textures,key),'缺少 Vanilla 贴图 '+key);
 }
 L.packs[version]=textures;return textures;
}
vanilla.load=async version=>{
 check(Object.hasOwn(index,version),'未知的 Vanilla 版本');
 if(L.packs[version])return L.packs[version];
 if(jobs.has(version))return jobs.get(version);
 const meta=index[version],url='https://piston-data.mojang.com/v1/objects/'+meta.object+'/client.jar';
 const job=verified(meta.hash,()=>getBytes(url,meta.end-meta.start,meta)).then(b=>unpack(b,version)).finally(()=>jobs.delete(version));
 jobs.set(version,job);return job;
};
// Model metadata has a separate cache. A missing or outdated entry must not
// invalidate previously cached textures or stall a 2D-only editing session.
const blockJobs=new Map(),blockRules=new Map();
function readModels(ranges,meta){
 const rules={states:new Map(),models:new Map()};
 const decode=new TextDecoder();
 for(const [i,bytes] of ranges.entries()){
  let count=0,failure;
  const u=new fflate.Unzip(file=>{
   const id=/^assets\/minecraft\/(blockstates|models\/block)\/([a-z0-9_]+)\.json$/.exec(file.name);
   if(!id)return;
   const table=id[1]==='blockstates'?rules.states:rules.models;
   const parts=[];
   file.ondata=(err,chunk,final)=>{
    if(err){failure=err;return}
    parts.push(chunk);
    if(!final)return;
    const data=new Uint8Array(parts.reduce((t,b)=>t+b.length,0));
    let off=0;for(const b of parts){data.set(b,off);off+=b.length}
    table.set(id[2],decode.decode(data));count++;
   };
   file.start();
  });
  u.register(fflate.UnzipInflate);
  for(let k=0;k<bytes.length;k+=32768)u.push(bytes.subarray(k,k+32768),k+32768>=bytes.length);
  if(failure)throw failure;
  check(count===meta.models[i].count,'原版方块信息不完整');
 }
 return rules;
}
vanilla.models=version=>blockRules.get(version);
vanilla.prepareModels=(version,file)=>{
 if(blockRules.has(version))return Promise.resolve(blockRules.get(version));
 if(blockJobs.has(version)&&!file)return blockJobs.get(version);
 const meta=index[version];if(!meta?.models)return Promise.resolve(null);
 const url='https://piston-data.mojang.com/v1/objects/'+meta.object+'/client.jar';
 const run=Promise.all(meta.models.map(async p=>{
  if(file){
   const bytes=new Uint8Array(await file.slice(p.start,p.end).arrayBuffer());
   check(await hashOK(bytes,p.hash),'无法校验客户端方块信息');
   await store(p.hash,bytes);return bytes;
  }
  return verified(p.hash,()=>getBytes(url,p.end-p.start,{...p,optional:true}));
 })).then(ranges=>{
  const rules=readModels(ranges,meta);blockRules.set(version,rules);return rules;
 }).catch(()=>null).finally(()=>{
  if(blockJobs.get(version)===run)blockJobs.delete(version);
 });
 blockJobs.set(version,run);return run;
};
// Reuse only downloads started with the pack, never derive a request
// URL, a filename or download timing from an imported save's contents.
vanilla.pendingModels=version=>blockRules.get(version)||blockJobs.get(version)||null;
vanilla.readyModels=async version=>{
 if(blockRules.has(version))return blockRules.get(version);
 if(!blockJobs.has(version))return null;
 return Promise.race([blockJobs.get(version),new Promise(r=>setTimeout(()=>r(null),650))]);
};
// Recipe data is only requested by the workbench. It is never required
// to open a project or render a saved image, including offline.
// Some mirrors ignore Range even after a clean retry. On a user-initiated
// book lookup share one stream, copy only the two requested slices, and
// cancel the response as soon as the last slice is complete. Each slice
// still passes through verified() before any caching or JSON parsing.
function bookFallback({recipes,size}){
 let reading;
 async function copy(response){
  const reader=response.body.getReader();
  try{
   check(Number(response.headers.get('content-length'))<=size,'文件过大');
   const out=new Map(recipes.map(p=>[p.start,new Uint8Array(p.end-p.start)]));
   const stop=Math.max(...recipes.map(p=>p.end));
   let pos=0;
   while(pos<stop){
    const {done,value}=await reader.read();
    check(!done&&pos+value.length<=size,'配方读取不完整');
    for(const {start,end} of recipes){
     const from=Math.max(start,pos),to=Math.min(end,pos+value.length);
     if(from<to)out.get(start).set(value.subarray(from-pos,to-pos),from-start);
    }
    pos+=value.length;
   }
   return out;
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 }
 return async(response,p)=>{
  if(reading)await response.body.cancel();
  else reading=copy(response);
  return (await reading).get(p.start);
 };
}
const bookJobs=new Map();
vanilla.recipeData=(version,file)=>{
 if(!file&&bookJobs.has(version))return bookJobs.get(version);
 const meta=index[version];if(!meta?.recipes)return Promise.reject(Error('找不到当前版本的配方'));
 const url='https://piston-data.mojang.com/v1/objects/'+meta.object+'/client.jar';
 const fallback=bookFallback(meta);
 const task=Promise.all(meta.recipes.map(async p=>{
  if(file){
   const bytes=new Uint8Array(await file.slice(p.start,p.end).arrayBuffer());
   check(await hashOK(bytes,p.hash),'无法校验原版配方');
   await store(p.hash,bytes);return bytes;
  }
  return verified(p.hash,retry=>getBytes(url,p.end-p.start,{...p,optional:true,fallback:retry?fallback:null}));
 })).catch(error=>{
  if(bookJobs.get(version)===task)bookJobs.delete(version);
  throw error;
 });
 bookJobs.set(version,task);return task;
};
// The pack picker also accepts ordinary resource JARs. Recognise a
// supported client by the same length + digest as at first launch.
vanilla.importClient=async(file,{allowPack=false}={})=>{
 for(const ver of versions){
  const meta=index[ver];
  if(file.size!==meta.size)continue;
  const bytes=new Uint8Array(await file.slice(meta.start,meta.end).arrayBuffer());
  if(!await hashOK(bytes,meta.hash))continue;
  unpack(bytes,ver);
  const recipes=vanilla.recipeData(ver,file);
  // At startup a missing optional recipe range must not prevent opening
  // existing projects. An explicit import should surface an invalid range.
  await Promise.all([store(meta.hash,bytes),vanilla.prepareModels(ver,file),allowPack?recipes:recipes.catch(()=>null)]);
  return ver;
 }
 if(allowPack)return null;
 throw Error('请选择原版 Java 客户端 26.2、26.3 或 1.21.11 的 JAR 文件。');
};
vanilla.missing=()=>players.filter(p=>p.texture==null);
let loading;
vanilla.loadPlayers=()=>{
 if(loading)return loading;
 const todo=vanilla.missing();
 loading=Promise.allSettled(todo.map(async p=>{
  const src='https://textures.minecraft.net/texture/'+p.hash;
  const b=await verified(p.hash,()=>getBytes(src,262144));
  const view=new DataView(b.buffer,b.byteOffset,b.byteLength);
  check(b.length>24&&view.getUint32(0)===0x89504e47&&view.getUint32(16)===64&&[32,64].includes(view.getUint32(20)),'皮肤不可用');
  p.texture=imageIndex(b);
 })).finally(()=>{loading=null});
 return loading;
};
// Cape textures are fetched only on first use, not during app startup.
// A descriptor is shared by all occurrences of a design in the same scene.
vanilla.capes=Object.fromEntries(window.JavaCapes.map(([id,name,resource,hash=resource])=>[id,{name,resource,hash}]));
vanilla.loadCape=async id=>{
 if(!Object.hasOwn(vanilla.capes,id))return null;
 const entry=vanilla.capes[id];
 if(entry.texture)return entry.texture;
 if(!entry.task)entry.task=(async()=>{
  const b=await verified(entry.hash,()=>getBytes('https://textures.minecraft.net/texture/'+entry.resource,262144));
  const image=await C.loadImage(uri(b));
  check(image.width===64&&image.height===32,'披风贴图尺寸无效');
  entry.texture=C.readPixels(image);
  return entry.texture;
 })().finally(()=>{delete entry.task});
 return entry.task;
};
vanilla.restoreId=key=>{
 if(typeof key!=='string')return 'steve';
 if(key.startsWith('file-')||C.skinInfo?.(key)||players.some(p=>p.id===key)||/^(steve|alex|ari|efe|kai|makena|noor|sunny|zuri)$/.test(key))return key;
 const alias={flowclassic:'flowtives',wmclassic:'wemmbu',fragsclassic:'flamefrags',flamegold:'flamefrags',parrotclassic:'parrotx2',
  theobald:'theobaldthebird',cookie:'acookiegod',nova:'alex',flare:'zuri',moss:'kai',lime:'ari',dusk:'kai',hunter:'efe',crimson:'zuri',glitch:'noor'};
 return Object.hasOwn(alias,key)?alias[key]:'steve';
};
})();
