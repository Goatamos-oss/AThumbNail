'use strict';
// A small static region for the editor's lighting and import tests.
const {encode}=require('./block-study.cjs');
const {cliffs}=require('../editor/realm-scenes.js');
module.exports=()=>{
 const {blocks,points,mobs}=cliffs();
 const zip=encode({blocks,name:'Ember Ridge',nether:true,pitch:-17,position:[64,65.15,50],ground:'netherrack'});
 return {zip,points,mobs};
};
