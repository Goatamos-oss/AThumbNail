/* Game UI graphics are built in editable layers, with the active resource
   pack supplying the pixels. No YouTube image is ever read by the renderer. */
(()=>{
'use strict';
const C=window.CoverStudio;
C.inventoryTypes={wealth:'钻石宝库',duel:'对决背包',builder:'建筑材料',explore:'生存补给'};
const inventories={
 wealth:['netherite_sword','helm','plate','legs','boots','diamond_block','diamond_block','diamond_block','diamond_block',
  'gold_block','gold_block','gold_block','gold_block','mace','mace','mace','mace','gold_block',
  'nether_star','nether_star','nether_star','nether_star','nether_star','nether_star','nether_star','nether_star','nether_star',
  'ender_eye','ender_eye','ender_eye','ender_eye','golden_apple','golden_apple','golden_apple','golden_apple','ender_eye'],
 duel:['diamond_sword','diamond_axe','mace','ender_pearl','golden_apple','obsidian','end_crystal','trident','totem_of_undying'],
 builder:['stone','grass_block','oak_log','sand','glowstone','diamond_block','oak_planks','stone_bricks','obsidian'],
 explore:['netherite_sword','golden_apple','diamond','emerald','diamond_pickaxe','ender_pearl','lantern','oak_planks','compass_16']
};
const shape={
 helm:['.kkkkkk.','kmmmmmmk','kmhhhhmk','kmkkkkmk','kmk..kmk','kmk..kmk','.k....k.'],
 plate:['kk....kk','mmkkkkmm','hmmmmmmh','mkmmmmkm','.kmhhmk.','.kmmmmk.','.kmmmmk.','.kkkkkk.'],
 legs:['kkkkkkkk','kmmmmmmk','khmmmmhk','kmkkkkmk','kmk..kmk','kmk..kmk','kmk..kmk','kkk..kkk'],
 boots:['.kk..kk.','.km..mk.','.km..mk.','.km..mk.','khm..mhk','kmm..mmk','kkk..kkk']
};
function icon(g,id,x,y,w){
 const armor=shape[id];
 if(armor){
  const colors={h:'#b686ff',m:'#564181',k:'#20152d'},z=w/8;
  armor.forEach((s,j)=>[...s].forEach((v,i)=>{if(colors[v]){g.fillStyle=colors[v];g.fillRect(x+i*z,y+j*z,z,z)}}));
  return;
 }
 const tile=C.handBlock('block/'+id);
 if(!tile){
  const img=C.tex('item/'+id)?.image;
  if(img)g.drawImage(img,x,y,w,w);
  return;
 }
 g.save();g.translate(x+w/2,y);g.scale(w,w);
 const paint=(img,a,b,c,d,e,f,tint)=>{
  g.save();g.transform(a,b,c,d,e,f);g.drawImage(img,0,0,1,1);g.fillStyle=tint;g.fillRect(0,0,1,1);g.restore();
 };
 paint(tile[0].image,.5,.23,0,.56,-.5,.21,'#03071530');
 paint(tile[0].image,.5,-.23,0,.56,0,.44,'#03071765');
 paint(tile[1].image,.5,.22,-.5,.22,0,0,'#ffffff19');
 g.restore();
}
function bag(d,bar,word){
 const cols=9,rows=bar?1:d.rows,scale=4;
 const tile=bar?20:18,head=bar?1:16,w=cols*tile+(bar?2:14),h=head+rows*tile+(bar?1:7);
 const c=C.canvas(w*scale,h*scale),g=c.getContext('2d');g.scale(scale,scale);g.imageSmoothingEnabled=false;
 const rect=(x,y,w,h,tone)=>{g.fillStyle=tone;g.fillRect(x,y,w,h)};
 function border(x,y,w,h,a,b){
  rect(x,y,w,1,a);rect(x,y,1,h,a);rect(x+1,y+h-1,w-1,1,b);rect(x+w-1,y+1,1,h-1,b);
 }
 if(bar){
  rect(0,0,w,h,'#080a0ec0');border(0,0,w,h,'#111111','#111111');
 }else{
  rect(0,0,w,h,'#c6c6c6');border(0,0,w,h,'#0f0f0f','#121212');
  for(let i=1;i<3;i++)border(i,i,w-2*i,h-2*i,'#fcfcfc','#565656');
  const name=word({...d,text:d.text||'Inventory',bg:0,shadow:false,color:'#292536',bracket:''});
  g.drawImage(name,8,5,Math.min(154,name.width/6),8);
 }
 const list=inventories[d.inventory]||inventories.wealth;
 const count=d.amount>1?word({...d,text:String(d.amount),bg:0,bracket:'',shadow:true,color:'#ffffff'}):null;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=tile*i+(bar?1:7),y=head+j*tile,item=list[(j*cols+i)%list.length];
  if(!bar)rect(x,y,tile,tile,'#8b8b8b');
  border(x,y,tile,tile,bar?'#838283':'#383638',bar?'#656563':'#e7e7e7');
  if(bar)border(x+1,y+1,tile-2,tile-2,'#191a19','#181818');
  icon(g,item,x+tile/2-8,y+tile/2-8,16);
  if(count&&!shape[item]&&!/sword|_axe|pickaxe|mace|trident/.test(item)){
   const tw=count.width/6;
   g.drawImage(count,x+tile-tw,y+tile-8,tw,9);
  }
 }
 if(bar){
  const x=(d.slot-1)*20;border(x,0,22,22,'#f7f5ee','#cbcbc7');border(x+1,1,20,20,'#d2d1cf','#f6f6ff');
 }
 return c;
}
function crystal(){
 const c=C.canvas(280),g=c.getContext('2d');g.translate(140,140);g.imageSmoothingEnabled=false;
 g.shadowColor='#fb64fb';g.shadowBlur=19;g.fillStyle='#fa26cc';g.fillRect(-70,-70,140,140);
 g.shadowBlur=0;g.fillStyle='#ad00bc';g.fillRect(-60,-60,120,120);
 for(let i=0;i<10;i++){g.fillStyle=i%2?'#ff40dc':'#ffa5fa';g.fillRect(-55+i*11,-36+Math.sin(i*.91)*31,11,37)}
 const img=C.tex('item/end_crystal')?.image;if(img)g.drawImage(img,-101,-101,202,202);
 for(const [a,n] of [[0,97],[.55,84],[-.24,101]]){
  g.save();g.rotate(a);g.strokeStyle='#fffaffcf';g.lineWidth=7;g.strokeRect(-n,-n,n*2,n*2);
  for(let i=0;i<4;i++){g.fillStyle='#e0feff';g.fillRect(n-19,n-14,24,18);g.rotate(Math.PI/2)}g.restore();
 }
 return c;
}
function frame(d){
 const c=C.canvas(852,546),g=c.getContext('2d');
 g.lineWidth=8;g.strokeStyle=d.color;g.shadowColor='#00000075';g.shadowOffsetY=8;g.lineJoin='round';
 g.setLineDash([32,19]);g.beginPath();
 for(const [x,y] of [[11,227],[424,10],[839,227],[424,444],[11,227],[11,301],[424,522],[839,301],[839,227]])g.lineTo(x,y);
 g.moveTo(424,444);g.lineTo(424,522);g.stroke();return c;
}
function mob(d){
 const creep=d.id==='cave-mob',c=C.canvas(276,432),g=c.getContext('2d');
 const rand=C.random(945),draw=(x,y,w,h,t,nuance=.18)=>{
  const pitch=12;
  for(let j=0;j<h;j+=pitch)for(let i=0;i<w;i+=pitch){
   g.fillStyle=C.shade(t,1+(rand()-.5)*nuance);
   g.fillRect(x+i,y+j,Math.min(w-i,pitch),Math.min(h-j,pitch));
  }
 };
 if(creep){
  draw(34,307,106,110,'#99c594',.58);draw(140,326,92,102,'#87b076',.56);
  draw(55,118,155,223,'#abd49f',.64);draw(163,118,47,223,'#608555',.53);
  draw(24,24,209,152,'#93c88e',.52);draw(183,24,50,152,'#73a561',.57);draw(24,0,209,24,'#ceeac7');
  for(const [x,y,w,h] of [[42,60,40,40],[121,60,40,40],[82,100,40,34],[62,118,20,39],[122,118,20,39]])draw(x,y,w,h,'#223127');
 }else{
  draw(80,332,18,92,'#f8ae2b');draw(154,332,17,92,'#ffbd1c');
  draw(31,149,218,197,'#f0f0ed');draw(39,180,95,139,'#d7d7d8');
  draw(108,44,129,144,'#fafaf5');draw(117,103,26,27,'#26232a');draw(222,103,25,27,'#26232a');
  draw(135,133,119,41,'#fda526');draw(169,178,40,49,'#ce2a17');
 }
 return c;
}
C.overlayAsset=(d,word)=>{
 switch(d.id){
  case 'inventory-grid':return bag(d,false,word);
  case 'held-bar':return bag(d,true,word);
  case 'floating-crystal':return crystal();
  case 'island-frame':return frame(d);
  case 'cave-mob':case 'hen':return mob(d);
 }
};
})();
