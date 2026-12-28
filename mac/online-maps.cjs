'use strict';
const API='https://api.curseforge.com/v1/';
const LIMIT=256*1024*1024;
const validId=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647;
const isMap=p=>p?.gameId===432&&p.classId===17&&p.isAvailable!==false;
const approvedSite=s=>{
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&['www.curseforge.com','curseforge.com'].includes(u.hostname)?u.href:''}catch{return ''}
};
function availableFile(f){
 return f?.isAvailable!==false&&validId(f?.id)&&typeof f.fileName==='string'&&/\.zip$/i.test(f.fileName)&&
  Number.isSafeInteger(f.fileLength)&&f.fileLength>0&&f.fileLength<=LIMIT&&!!f.downloadUrl;
}
const themes=[
 [/圣诞|聖誕|christmas|no[eë]l|navidad|weihnacht|クリスマス|크리스마스|рождеств/iu,['Christmas','holiday']],
 [/冬天|雪地|冬季|winter|hiver|invierno|雪原|겨울|зим/iu,['winter','snow']],
 [/城堡|古堡|castle|château|castillo|schloss|캐슬|замок/iu,['castle']],
 [/跑酷|parkour|パルクール|파쿠르|паркур/iu,['parkour']],
 [/城市|都市|city|ville|ciudad|город/iu,['city']],
 [/万圣|萬聖|halloween|ハロウィン|할로윈/iu,['Halloween','haunted']],
 [/中世纪|中世紀|medieval|mittelalter/iu,['medieval']],
 [/生存|survival|survie|supervivencia|サバイバル/iu,['survival']],
 [/天空岛|空島|浮岛|skyblock|sky island/iu,['skyblock','sky island']],
 [/冒险|冒險|adventure|aventura|アドベンチャー/iu,['adventure']]
];
function searchTerms(q){
 const terms=[q];
 for(const [matcher,words] of themes){
  const m=matcher.exec(q);
  if(!m)continue;
  for(const word of words){
   const joined=(q.slice(0,m.index)+word+q.slice(m.index+m[0].length)).trim();
   if(joined.toLowerCase()!==word.toLowerCase())terms.push(joined);
   terms.push(word);
  }
 }
 return [...new Map(terms.map(t=>[t.toLowerCase(),t])).values()].slice(0,6);
}
function approvedImage(value){
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&
   ['media.forgecdn.net','mediafilez.forgecdn.net','edge.forgecdn.net'].includes(url.hostname)?url.href:'';
 }catch{return ''}
}
function createMaps(fetcher,response,store={load:async()=>'',save:async()=>false}){
 let apiKey=process.env.CURSEFORGE_API_KEY||'';
 const known=new Map();
 let ready;
 const json=(status,data)=>response(JSON.stringify(data),status,'application/json; charset=utf-8');
 async function get(route,signal){
  const r=await fetcher(API+route,{headers:{Accept:'application/json','x-api-key':apiKey},redirect:'error',credentials:'omit',signal,bypassCustomProtocolHandlers:true});
  if(!r.ok)throw Object.assign(Error('curseforge'),{status:r.status});
  return (await r.json()).data;
 }
 return async function handle(request,route){
  let suggestion='';
  try{
   if(request.method!=='POST')return json(405,{});
   const raw=await request.text();
   if(raw.length>4096)return json(413,{});
   const input=JSON.parse(raw);
   ready??=(async()=>{apiKey||=await store.load()})().catch(err=>{ready=null;throw err});
   await ready;
   if(route==='status')return json(200,{configured:!!apiKey});
   if(route==='key'){
    if(typeof input.key!=='string'||input.key.length>512||/[^\x21-\x7e]/.test(input.key))return json(400,{});
    const remembered=await store.save(input.key);
    apiKey=input.key;known.clear();return json(200,{configured:!!apiKey,remembered});
   }
   if(route==='search'&&typeof input.query==='string'){
    const q=input.query.trim().slice(0,100);
    suggestion=searchTerms(q).find(term=>/^[a-z][a-z0-9 -]*$/i.test(term))||q;
   }
   if(!apiKey)return json(428,{error:'key',suggestion});
   if(route==='search'){
    const q=typeof input.query==='string'?input.query.trim().slice(0,100):'';
    if(!q)return json(400,{});
    const packets=await Promise.allSettled(searchTerms(q).map(async query=>{
     const params=new URLSearchParams({gameId:'432',classId:'17',searchFilter:query,pageSize:'24',sortField:'2',sortOrder:'desc'});
     return get('mods/search?'+params,request.signal);
    }));
    if(packets.every(p=>p.status==='rejected'))throw packets[0].reason;
    const lists=packets.filter(p=>p.status==='fulfilled'&&Array.isArray(p.value)).map(p=>p.value);
    const unique=new Map();
    for(let i=0;i<24;i++)for(const list of lists){
     const item=list[i]; if(isMap(item)&&!unique.has(item.id))unique.set(item.id,item);
    }
    const rows=[...unique.values()];
    const cards=[];
    for(const p of (Array.isArray(rows)?rows:[]).slice(0,48)){
     if(!isMap(p)||!validId(p.id))continue;
     known.set(p.id,p);
     cards.push({id:p.id,name:String(p.name||'').slice(0,160),summary:String(p.summary||'').slice(0,300),
      authors:(Array.isArray(p.authors)?p.authors:[]).slice(0,4).map(a=>String(a.name||'').slice(0,64)).join(', '),
      site:approvedSite(p.links?.websiteUrl),
      image:approvedImage(p.screenshots?.[0]?.url)||approvedImage(p.logo?.url),
      allowed:p.allowModDistribution!==false});
    }
    while(known.size>100)known.delete(known.keys().next().value);
    return json(200,cards);
   }
   const p=known.get(input.id);
   if(!p||p.allowModDistribution===false)return json(404,{error:'distribution'});
   if(route==='files'){
    const rows=await get('mods/'+p.id+'/files?pageSize=30',request.signal);
    const files=(Array.isArray(rows)?rows:[]).filter(availableFile).sort((a,b)=>((Date.parse(b.fileDate)||0)-(Date.parse(a.fileDate)||0))||b.id-a.id).slice(0,20).map(f=>({
     id:f.id,name:String(f.fileName).slice(0,160),size:f.fileLength,
     versions:(Array.isArray(f.gameVersions)?f.gameVersions:[]).slice(0,14).join(' / ')
    }));
    return json(200,files);
   }
   if(route!=='download'||!validId(input.file))return json(404,{});
   const f=await get('mods/'+p.id+'/files/'+input.file,request.signal);
   if(!availableFile(f)||f.modId!==p.id||f.id!==input.file)return json(404,{error:'distribution'});
   let u=new URL(f.downloadUrl),download;
   for(let redirects=0;redirects<=3;redirects++){
    if(u.protocol!=='https:'||u.username||u.password||u.port||
      !['edge.forgecdn.net','media.forgecdn.net','mediafilez.forgecdn.net'].includes(u.hostname))return json(502,{error:'host'});
    download=await fetcher(u.href,{redirect:'manual',credentials:'omit',signal:request.signal,bypassCustomProtocolHandlers:true});
    if(![301,302,303,307,308].includes(download.status))break;
    const next=download.headers.get('location');await download.body?.cancel();
    if(!next||redirects===3)return json(502,{error:'redirect'});
    u=new URL(next,u);
   }
   if(!download.ok||!download.body)return json(502,{error:'download'});
   const reported=Number(download.headers.get('content-length'));
   if(reported&&reported!==f.fileLength){await download.body.cancel();return json(502,{error:'length'})}
   let bytes=0;
   const stream=download.body.pipeThrough(new TransformStream({
    transform(chunk,controller){
     bytes+=chunk.byteLength;
     if(bytes>f.fileLength){controller.error(Error('archive exceeds declared size'));return}
     controller.enqueue(chunk);
    },
    flush(controller){if(bytes!==f.fileLength)controller.error(Error('incomplete archive'))}
   }));
   return response(stream,200,'application/zip',f.fileLength);
  }catch(e){return json([401,403,429].includes(e.status)?e.status:502,{error:'service',suggestion})}
 };
}
module.exports={createMaps};
