'use strict';
// One section per chunk, including void, two hanging islands and occluders.
// This is a deterministic editor fixture, never a save for use in game.
const {encode}=require('./block-study.cjs');
module.exports=()=>{
 const blocks=new Map();
 const set=(x,y,z,id)=>blocks.set(x+128*(z+128*y),id);
 const islands=[[64,48,11,5],[64,77,22,16],[41,62,6,5],[85,60,5,4],[90,94,17,11],[30,94,20,13]];
 const pillars=[[58,59,1.6,15],[76,63,2,12],[52,73,2.6,12],[73,80,1.8,10],[80,77,1.9,14],[44,78,2.1,15]];
 for(let z=0;z<128;z++)for(let x=0;x<128;x++){
  const score=Math.max(...islands.map(([cx,cz,w,d])=>1-((x-cx)/w)**2-((z-cz)/d)**2));
  const ridge=Math.sin(x*.38+z*.11)*.07+Math.cos(z*.65-x*.14)*.08;
  const path=x>=62&&x<=65&&z>=51&&z<70;
  if(score+ridge>=0||path){
   const top=path||z<55?4:Math.round(2.4+score*1.8+ridge*8);
   const low=path?3:Math.max(0,Math.floor((1-score)*2.5));
   for(let j=low;j<top;j++)set(x,j,z,path?'end_stone_bricks':'end_stone');
  }
  for(const [cx,cz,r,h] of pillars)if((x-cx)**2+(z-cz)**2<r*r)
   for(let j=0;j<h;j++)set(x,j,z,'obsidian');
 }
 const zip=encode({blocks,ground:'air',end:true,pitch:-9,name:'Void Crossing',position:[64,68.02,46]});
 return {zip};
};
