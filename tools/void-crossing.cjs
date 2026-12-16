'use strict';
// One section per chunk, including void, two hanging islands and occluders.
// This is a deterministic editor fixture, never a save for use in game.
const {encode}=require('./block-study.cjs');
const {islands}=require('../editor/realm-scenes.js');
module.exports=()=>{
 const {blocks}=islands();
 const zip=encode({blocks,ground:'air',end:true,pitch:-9,name:'Void Crossing',position:[64,68.02,46]});
 return {zip};
};
