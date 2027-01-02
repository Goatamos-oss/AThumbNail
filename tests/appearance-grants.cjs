'use strict';
// Exercise the exact public verifier, replacing only the pinned public-key fingerprint in memory.
const {webcrypto,generateKeyPairSync,createHash,sign}=require('node:crypto');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(process.env.WEB||path.join(__dirname,'..'),'editor','interface.js'),'utf8');
const pair=generateKeyPairSync('rsa',{modulusLength:3072}), pub=pair.publicKey.export({type:'spki',format:'der'});
const pin=createHash('sha256').update(pub).digest('hex');
const themeSpec={hex:s=>/^#[a-f0-9]{6}$/i.test(s),layouts:{paper:['Paper','paper','parchment',14],studio:['a','b','tide',6]},palettes:{},defaults:()=>({})};
let now=Date.now(),clock=0;
function load(fixture){
 const window={ATHTheme:themeSpec,addEventListener(){}};
 const context={window,document:{documentElement:{},querySelector:()=>null},matchMedia:()=>({matches:false}),structuredClone,crypto:webcrypto,
  TextEncoder,Uint8Array,atob,performance:{now:()=>clock},Date:{now:()=>now},console};
 vm.runInNewContext(fixture?src.replace(/const pin='[0-9a-f]{64}'/,"const pin='"+pin+"'"):src,context);
 return window.athInterface;
}
const pack={version:1,palettes:{mint:['#abcdef','#112233','#aabbff']},layouts:{paper:[14,5,8,50,100,12]},icons:{ender:['#ffffff','#005566']},intro:[[45,45,50,75],[50,50,100,100]]};
const iat=Math.floor(now/1000);
function user(overrides={}){
 const body=JSON.stringify({aud:'athumbnail.appearance.v1',owner:-123,iat,exp:iat+150,pack,...overrides});
 return {id:-123,supporter:true,decoration:{body,signature:sign('sha256',Buffer.from(body),pair.privateKey).toString('base64'),spki:pub.toString('base64'),pack,seconds:150,owner:-123}};
}
(async()=>{
 const prod=load(false),I=load(true);
 assert.equal(await prod.accept(user()),null);
 for(const u of [null,{}, {supporter:true,id:-123,decoration:{owner:-123,pack,seconds:150}},
       {...user(),blocked:true},{...user(),id:456},{...user(),supporter:false},user({aud:'other'}),user({exp:iat-1}),
       user({exp:iat+151}),user({iat:iat+80}),user({pack:{...pack,icons:{bad:['url','red']}}})]){
  assert.equal(await I.accept(u),null);
 }
 for(const k of ['spki','body','signature']){
  const u=user();u.decoration[k]=(u.decoration[k][0]==='A'?'B':'A')+u.decoration[k].slice(1);
  assert.equal(await I.accept(u),null);
 }
 const p=user();p.decoration.pack={...pack,layouts:{}};p.decoration=await I.accept(p);
 assert(I.member(p));assert.equal(I.allowed('layout','paper',p),true);
 assert.equal(I.allowed('palette','custom',p),true);
 assert.equal(I.allowed('icon','ender',p),true);
 assert(!I.member({...p,id:42}));assert(!I.member(structuredClone(p)));
 assert(!I.canApply({layout:'paper',palette:'mint'},{supporter:true}));
 assert(I.canApply({layout:'studio',palette:'tide'},{}));
 assert(Object.isFrozen(p.decoration.pack.icons.ender));
 now-=10000;clock+=151000;assert(!I.member(p));
 now+=170000;assert.equal(await I.accept(user()),null);
 console.log('PASS signed grants, expiry, issuer pin, identity, free defaults, theme forgery');
})().catch(e=>{console.error(e);process.exitCode=1});
