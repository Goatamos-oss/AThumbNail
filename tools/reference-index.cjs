'use strict';
// Run only when refreshing the reference study. Builds require neither the
// offline photo directory nor this private source catalog.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const source=process.argv[2];
assert.ok(source,'Pass the path to the local catalog.json');
const list=JSON.parse(fs.readFileSync(source,'utf8').replace(/^\uFEFF/,''));
const ids=new Set(),videos=new Set(),hashes=new Set();
const data=list.map(d=>{
 assert.match(d.ref,/^[A-Z]{1,4}\d{3}$/);
 assert.match(d.video_id,/^[\w-]{11}$/);
 assert.match(d.sha256,/^[\da-f]{64}$/);
 assert.equal(d.width,1280);assert.equal(d.height,720);
 assert(!ids.has(d.ref)&&!videos.has(d.video_id)&&!hashes.has(d.sha256));
 ids.add(d.ref);videos.add(d.video_id);hashes.add(d.sha256);
 assert.ok(d.colors.length===5&&d.colors.every(c=>/^#[a-f0-9]{6}$/i.test(c)));
 return [d.ref,d.creator,d.video_id,d.composition,d.features.join(' '),d.batch===2?1:0,d.sha256,d.colors];
});
const text='/* Public source IDs, local annotations and checksums. No image files. */\n'+
 'window.CoverStudio.ideaIndex=[\n'+data.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n';
fs.writeFileSync(path.join(__dirname,'../editor/assets/ideas.js'),text);
console.log(data.length+' verified references');
