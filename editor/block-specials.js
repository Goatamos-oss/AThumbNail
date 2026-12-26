// Blocks drawn by a game entity renderer don't have ordinary block cuboids.
// These are static studio shapes. UV units refer to the selected pack's
// existing entity atlases. Never follow a save's player skin URL or NBT.
(()=>{
'use strict';
const C=window.CoverStudio,S=C.blockStates;
const faces=['west','east','down','up','north','south'];
const direction=f=>Math.max(0,S.horizontal.indexOf(f))*90;
const skull={
 player:['player/wide/steve',64],zombie:['zombie/zombie',64],piglin:['piglin/piglin',64],
 skeleton:['skeleton/skeleton',32],wither_skeleton:['skeleton/wither_skeleton',32],
 creeper:['creeper/creeper',32],dragon:['enderdragon/dragon',256]
};
const special=/(?:_banner|_shulker_box|_golem_statue|_head|_skull)$|^(?:decorated_pot|conduit|end_gateway|end_portal|shulker_box|lava)$/;
C.stillBlockPieces=(name,p,compile)=>{
 if(!special.test(name)||name==='piston_head')return null;
 const result=[],variant={y:direction(p.facing)};
 let texture,atlas=64,height=64,pivot,scale=1,origin=[8,0,8];
 function part(center,size,u=0,v=0,opt={}){
  const [w,h,d]=size,coords=opt.uv||[
   [u,v+d,d,h],[u+d+w,v+d,d,h],[u+d+w,v,-w,d],[u+d,v,w,d],
   [u+d,v+d,w,h],[u+2*d+w,v+d,w,h]
  ];
  const a=opt.width||atlas,b=opt.height||height;
  const sides={};
  for(let i=0;i<6;i++)if(coords[i]){
   const [x,y,r,s]=coords[i];
   sides[faces[i]]={uv:[16*x/a,16*y/b,16*(x+r)/a,16*(y+s)/b]};
  }
  const pt=center.map((n,i)=>origin[i]+scale*n);
  const dim=opt.dim||size;
  const corner=sign=>dim.map((n,i)=>pt[i]+sign*(scale*n/2+(opt.pad||0)));
  const piece=compile({from:corner(-1),to:corner(1),faces:sides,rotation:opt.turn||pivot},variant,()=>opt.tile||texture);
  if(piece&&opt.dye)for(const f of piece.sides)if(f)f.tint=opt.dye;
  if(piece)result.push(piece);
 }
 if(name==='lava'||name==='end_portal'||name==='end_gateway'){
  const lava=name==='lava',h=lava?(+p.level>0&&+p.level<8?(8-Number(p.level))*2:16):name==='end_gateway'?16:12;
  texture=lava?'lava_still':'environment/end_sky';
  atlas=height=16;
  part([0,h/2,0],[16,h,16],0,0,{uv:Array(6).fill([0,0,16,16])});
 }else if(name==='conduit'){
  texture='entity/conduit/base';atlas=32;height=16;
  part([0,8,0],[6,6,6]);
 }else if(name.endsWith('shulker_box')){
  const side=p.facing||'up';
  variant.x=side==='up'?0:side==='down'?180:90;
  texture='entity/shulker/shulker'+(name==='shulker_box'?'':'_'+name.slice(0,-12));
  part([0,4,0],[16,8,16],0,28,{pad:-.01});
  part([0,10,0],[16,12,16]);
 }else if(name==='decorated_pot'){
  texture='entity/decorated_pot/decorated_pot_base';atlas=height=32;
  const side=[1,0,14,16],lid=[0,13,14,14];scale=.8;
  part([0,8,0],[14,16,14],0,0,{tile:'entity/decorated_pot/decorated_pot_side',width:16,height:16,uv:[side,side,null,null,side,side]});
  part([0,8,0],[14,16,14],0,0,{uv:[null,null,lid,lid]});
  part([0,16.5,0],[6,1,6],0,5);
  part([0,18.5,0],[8,3,8]);
 }else if(name.endsWith('_banner')){
  const wall=name.endsWith('_wall_banner');
  const color=name.replace(/(?:_wall)?_banner$/,'');
  texture='entity/banner/banner_base';
  scale=16/44;
  if(wall)origin[2]=15;
  else if(+p.rotation)pivot={axis:'y',origin:[8,8,8],angle:180-Number(p.rotation)*22.5};
  else variant.y=180;
  if(!wall)part([0,21,0],[2,42,2],44,0);
  part([0,43,0],[20,2,2],0,42);
  part([0,24,-1.5],[20,40,1],0,0,{dye:C.bannerDye(color)});
 }else if(name.endsWith('_golem_statue')){
  const stage=name.replace(/^waxed_/,'').replace('copper_golem_statue','').slice(0,-1);
  texture='entity/copper_golem/copper_golem'+(stage?'_'+stage:'');
  const sit=p.copper_golem_pose==='sitting',run=p.copper_golem_pose==='running',star=p.copper_golem_pose==='star';
  scale=2/3;
  const y=sit?2:5;
  part([0,y+3,0],[8,6,6],0,15);
  part([0,y+8.5,0],[8,5,10],0,0);
  part([0,y+6.5,-5],[2,3,2],56,0);
  part([0,y+13,0],[2,4,2],37,8);
  part([0,y+17,0],[4,4,4],37,0);
  for(const i of [-1,1]){
   const turn=(arm,angle,axis)=>angle?{axis,origin:[8+(arm?5.5:2)*i*scale,(y+(arm?6:0))*scale,8],angle}:null;
   const arm=star?i*119:sit?39:run?-i*54:0;
   part([5.5*i,y+2,0],[3,10,4],i<0?36:50,16,{turn:turn(true,arm,star?'z':'x')});
   part([2*i,y-2.5,0],[4,5,4],i>0?16:0,27,{turn:turn(false,star?i*27:sit?90:run?i*45:0,star?'z':'x')});
  }
 }else{
  const type=name.replace(/(?:_wall)?_(?:skull|head)$/,''),wall=name.includes('_wall_');
  if(!Object.hasOwn(skull,type))return null;
  const [path,h]=skull[type];texture='entity/'+path;height=h;
  if(wall){origin[1]=4;origin[2]=12}
  else if(+p.rotation)pivot={axis:'y',origin:[8,8,8],angle:180-Number(p.rotation)*22.5};
  else variant.y=180;
  if(type==='dragon'){
   scale=.5;atlas=256;origin[2]=13;
   part([0,8,0],[16,16,16],112,30);
   part([0,6.5,-14],[12,5,16],176,44);
   part([0,2,-14],[12,4,16],176,65);
   for(const x of [-4,4]){
    part([x,18,1],[2,4,6],0,0);
    part([x,10,-18],[2,2,4],112,0);
   }
  }else if(type==='piglin'){
   part([0,4,0],[10,8,8]);
   part([0,2,-4.5],[4,4,1],31,1);
   for(const i of [-1,1]){
    part([i*2.5,1.5,-4.5],[1,2,1],2,i<0?4:0);
    part([i*5.9,5,0],[2,5,1],i<0?39:51,6);
   }
  }else{
   part([0,4,0],[8,8,8]);
   if(type==='player'||type==='zombie')part([0,4,0],[8,8,8],32,0,{pad:.45});
  }
 }
 return result.length?result:null;
};
})();
