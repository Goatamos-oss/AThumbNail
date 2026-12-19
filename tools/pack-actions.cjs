/* Recreate the offline numeric clip bundle from the two CC0 collections.
   Pass unzipped trees (no build, game installation or author credentials).
   node tools/pack-actions.cjs <serious-template> <emotecraft-emotes> */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [spa,emc]=process.argv.slice(2);
if(!spa||!emc)throw Error('Expected a Serious Player Animations template and an Emotecraft-emotes checkout');
const sources={
 spa:'https://github.com/McVader34/Serious-Player-Animations-Template-Resource-Pack/tree/e559b58b35d2a0caa77e7030f7d68d45ad1ab27f/player_animation',
 emc:'https://github.com/KosmX/Emotecraft-emotes/tree/3a0b644eb896542dc6c2c8fe519bf5a9e00a8a5f/emotes'
};
const folder=path.resolve(__dirname,'../editor');
const license=dir=>fs.readFileSync(path.join(dir,'LICENSE'),'utf8').replaceAll('\r\n','\n');
const cc0=license(spa);
assert(cc0.includes('CC0 1.0 Universal')&&cc0===license(emc));
const actions={spa:{},emc:{}};
for(const f of fs.readdirSync(path.join(spa,'player_animation')).sort()){
 if(!/^[a-z0-9_]+\.json$/.test(f)||['blank_loop.json','paraglider.json','eating.json'].includes(f))continue;
 // Only the named, numeric tracks. Skip the empty loop and the legacy
 // eating placeholder and a glider that needs runtime modifiers. Hand-specific food tracks are available instead.
 const data=JSON.parse(fs.readFileSync(path.join(spa,'player_animation',f)));
 assert(Object.keys(data.animations).length===1);
 const {bones,animation_length,loop}=Object.values(data.animations)[0];
 actions.spa[f.slice(0,-5)]={bones,animation_length,loop};
}
const selected=['Inspect','bend_sit','bow1','campfire_sit1','cool_sit','dab','grace','hug','item','jumping jacks','lay_down5','lean','lejat','make_gestures','meditation_fly','meeting','selfie','sit','tpose'];
for(const name of selected){
 const {version,emote,author}=JSON.parse(fs.readFileSync(path.join(emc,'emotes',name+'.json')));
 assert(!emote.nsfw&&typeof author==='string');
 // Omit user-facing text from packs, keep author and curve values only.
 const moves=emote.moves.map(k=>{
  const r={tick:k.tick,easing:k.easing,turn:k.turn};
  for(const [bone,v] of Object.entries(k)){
   if(!/^(?:head|torso|body|(?:left|right)(?:Leg|Arm|Item))$/.test(bone))continue;
   r[bone]=Object.fromEntries(Object.entries(v).filter(([key])=>key!=='comment'));
   assert(Object.values(r[bone]).every(Number.isFinite));
  }
  return r;
 });
 actions.emc[name.toLowerCase().replaceAll(' ','_')]={version,author,emote:{beginTick:emote.beginTick,returnTick:emote.returnTick,endTick:emote.endTick,isLoop:emote.isLoop,degrees:emote.degrees,moves}};
}
const lines=['/* CC0 1.0. Credits and pinned URLs in THIRD_PARTY.md. Generated with tools/pack-actions.cjs. */',
 'window.CoverStudio.playerActions={sources:'+JSON.stringify(sources)+','];
for(const [pack,set] of Object.entries(actions)){
 lines.push(pack+':{');
 for(const [id,data] of Object.entries(set))lines.push(JSON.stringify(id)+':'+JSON.stringify(data)+',');
 lines.push('},');
}
lines.push('};','');
fs.writeFileSync(path.join(folder,'vendor','actions-CC0-LICENSE.txt'),cc0);
fs.writeFileSync(path.join(folder,'assets','player-actions.js'),lines.join('\n'));
console.log('Numeric animation tracks',Object.keys(actions.spa).length,Object.keys(actions.emc).length);
