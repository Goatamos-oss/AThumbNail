'use strict';
// Use the real editor to verify that all shareable kinds cross the API boundary.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 const bundle=await p.evaluate(()=>{
  const W=C.workshop, codes={};
  function add(id,type,data){codes[id]=W.encode(W.create(type,id,'',data))}
  for(const id of Object.keys(C.templateById))add(id,'template',C.template(id));
  add('pose','pose',C.capturePose(A.s.actors[0],'pose'));
  add('character','character',C.publicCharacter(C.captureCharacter(A.s.actors[0],'character')));
  const text=Object.keys(C.templateById).flatMap(id=>C.template(id).labels).find(l=>C.byLabel[l.id]?.type==='name'&&l.text);
  add('text','text',text);
  const faces=Object.fromEntries(['north','south','east','west','up','down'].map(k=>[k,{texture:'#0',uv:[0,0,16,16]}]));
  const cuboids=C.javaGeometry({textures:{'0':'t/a'},elements:[{from:[0,0,0],to:[16,16,16],faces}]});
  const png=(w,h)=>{
   const c=C.canvas(w,h),g=c.getContext('2d');g.fillStyle='#BB4400';g.fillRect(0,0,w,h);return c.toDataURL();
  };
  for(const kind of ['block','item','texture','model'])add(kind,kind,{png:kind==='texture'?png(64,32):png(16,16),cuboids});
  return {codes,image:png(360,204)};
 });
 const check=spawnSync(process.env.ATH_PYTHON||'python',['-B','-c',String.raw`
import json,sys
from community import wire
bundle=json.load(sys.stdin)
out={}
for key,code in bundle['codes'].items():
    kind=key if key in wire.TYPES else 'template'
    try:
        normalized,item=wire.recipe(code,kind)
    except wire.Problem as exc:
        raise ValueError((key,exc)) from exc
    out[key]=[normalized, json.loads(wire.project(normalized)) if kind=='template' else None]
print(json.dumps(out))
`],{input:JSON.stringify(bundle),encoding:'utf8',cwd:path.join(__dirname,'..'),maxBuffer:32*1024*1024});
 assert.equal(check.status,0,check.error?.message||check.stderr);
 const out=JSON.parse(check.stdout);
 await p.evaluate(async out=>{
  for(const [key,[code,envelope]] of Object.entries(out)){
   const q=C.workshop.decode(code);
   if(envelope){
    const s=await C.restore(envelope);
    if(!s||q.type!=='template'||q.name!==key)throw Error('Project restore '+key);
   }
  }
 },out);
 if(process.env.ATH_COMMUNITY_FIXTURES)fs.writeFileSync(process.env.ATH_COMMUNITY_FIXTURES,JSON.stringify(bundle));
 console.log('PASS editor ↔ community',Object.keys(out).length,'recipes including all template projects and custom PNGs');
});
