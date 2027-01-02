/* Reusable survival counters, player markers and SMP notices. Like the
   other 2D elements these render on transparency at the requested scale. */
(()=>{
'use strict';
const C=window.CoverStudio,{art,add,wash,shade}=C.badgeCanvas;
const faces='"Arial Black","Microsoft YaHei",sans-serif';
function text(g,s,x,y,w,h,fill,edge='#090814',stroke=6,font=faces){
 if(!s)return;
 g.save();g.font=(font.startsWith('Impact')?'400':'900')+' 100px '+font;g.textAlign='left';g.textBaseline='alphabetic';
 g.letterSpacing=font.startsWith('Impact')?'3px':'1px';
 const m=g.measureText(s),l=m.actualBoundingBoxLeft,r=m.actualBoundingBoxRight,t=m.actualBoundingBoxAscent,b=m.actualBoundingBoxDescent;
 const scaleY=h/Math.max(1,t+b),scaleX=Math.min(w/Math.max(1,r+l),scaleY*1.65);
 g.translate(x+(w-scaleX*(r+l))/2,y);g.scale(scaleX,scaleY);
 g.lineJoin='round';g.lineWidth=stroke;g.strokeStyle=edge;
 if(stroke)g.strokeText(s,l,t);
 g.fillStyle=Array.isArray(fill)?wash(g,0,t+b,...fill):fill;
 g.fillText(s,l,t);g.restore();
}
function pixels(g,s,x,y,width,h,c,shadow=true){
 const glyphs=[...s].map(C.pixelGlyph),w=Math.max(1,glyphs.reduce((a,b)=>a+b.width+1,0)-1);
 const strip=C.canvas(w,8),f=strip.getContext('2d');let a=0;
 for(const {tile,width} of glyphs){f.drawImage(tile,a,0);a+=width+1}
 f.globalCompositeOperation='source-in';g.imageSmoothingEnabled=false;
 if(shadow){f.fillStyle='#160b10';f.fillRect(0,0,w,8);g.drawImage(strip,x+h*.09,y+h*.1,width,h)}
 f.fillStyle=c;f.fillRect(0,0,w,8);g.drawImage(strip,x,y,width,h);
}
function day(g,d){
 g.save();shade(g,'#000b',5,2,4);
 const player=d.id==='yt-level'||d.id==='yt-tier';
 text(g,d.text,16,13,280,79,[d.color,d.bottom],d.edge,d.border,player?faces:'Impact,'+faces);g.restore();
}
function counter(g,d){
 g.imageSmoothingEnabled=false;
 g.drawImage(C.labelImage(C.byLabel.hardcore),6,6,88,88);
 pixels(g,d.text,125,22,274,62,d.color);
}
function challenge(g,d){
 const heart=d.id==='yt-pact';
 const font=heart?'Impact,'+faces:faces;
 text(g,d.text,heart?32:22,9,heart?202:285,55,heart?[d.color,d.bottom]:d.color,d.edge,d.border,font);
 if(heart){
  g.save();g.imageSmoothingEnabled=false;g.drawImage(C.labelImage({...C.byLabel.single,fill:.5}),243,23,47,47);
  pixels(g,'1',264,4,17,19,'#ef1d0f');g.restore();
 }
 text(g,d.subtitle,11,77,307,57,heart?[d.color,d.bottom]:d.bottom,d.edge,d.border,font);
}
function bent(g,d){
 const p=new Path2D('M17 123 Q120 131 209 51 L157 13 L301 22 L286 151 L251 103 Q151 183 17 145 Z');
 g.save();g.lineJoin='round';shade(g,'#040511b0',8,0,6);
 g.strokeStyle='#100c11';g.lineWidth=d.border+6;g.stroke(p);g.restore();
 g.save();g.lineJoin='round';g.strokeStyle=d.edge;g.lineWidth=d.border;if(d.border)g.stroke(p);g.fillStyle=d.color;g.fill(p);g.restore();
}
function circle(g,d){
 g.save();g.beginPath();g.ellipse(205,89,190,69,-.057,0,2*Math.PI);
 g.lineWidth=18;g.strokeStyle=d.color;shade(g,'#1404016b',4,0,3);g.stroke();g.restore();
}
function skull(g,d){
 g.save();shade(g,'#0007',5,2,6);
 const data=['01111110','11111111','11111111','10011001','10011001','11100111','01111110','01011010'];
 g.fillStyle=d.bottom;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(+data[y][x])g.fillRect(5+x*10,5+y*10,10,10);
 g.restore();text(g,d.text,94,12,111,68,d.color,d.edge,d.border);
}
function pop(g,d){
 const heart=C.labelImage(C.byLabel.single);
 g.save();g.imageSmoothingEnabled=false;
 if(d.shine)shade(g,d.color+'c0',31);
 for(const [x,y,n] of [[29,104,99],[49,73,106],[121,69,109],[67,112,99],[129,93,98],[68,30,130]])g.drawImage(heart,x,y,n,n);
 g.restore();
}
function ban(g,d){
 const ty=d.subtitle||'banned',w=488;
 g.save();pixels(g,d.text,92,14,300,34,d.color);
 pixels(g,'You are',12,73,131,36,d.color);
 if(d.shine)shade(g,d.bottom,17);
 pixels(g,ty,162,73,122,36,d.bottom,false);
 g.restore();pixels(g,'from this server',299,73,247,36,d.color);
 // Deliberately transparent around the message. Keep the real ground,
 // cursor or player visible instead of baking a screenshot into the layer.
 g.fillStyle=d.edge;g.fillRect(35,133,w,49);
 g.fillStyle='#a7a7a7';g.fillRect(38,136,w-6,43);
 const rnd=C.random(7623);
 for(let i=0;i<1000;i++){
  g.fillStyle=rnd()<.5?'#ffffff15':'#1111110b';g.fillRect(39+rnd()*(w-13),137+36*rnd(),6,5);
 }
 g.fillStyle='#ffffff77';g.fillRect(38,136,w-6,3);g.fillStyle='#3333336f';g.fillRect(38,176,w-6,3);
 pixels(g,'Back to Server List',139,148,276,26,d.color);
}
function chat(g,d){
 g.fillStyle=d.edge+'90';g.fillRect(4,5,571,42);pixels(g,d.text,10,13,547,32,d.color,false);
}
function flag(g,d){
 // Four crenellated strips seen from below. Leave the inside transparent.
 const gold=d.bottom,shine=d.color,dark=C.shade(gold,.59);
 const face=(a,b,c,e,f,h,colors,inside)=>{
  g.save();g.transform(a,b,c,e,f,h);
  const path=new Path2D('M0,0H2V1.5H4V0H12V1.5H14V0H16V6H0Z');
  g.fillStyle=wash(g,0,6,...colors);g.fill(path);
  g.save();g.clip(path);
  for(let i=0;i<16;i++){
   g.fillStyle=i%5===1?'#f8ffec55':i%3===2?'#732e002b':'#e49e0611';
   g.fillRect(i,0,1,6);
  }
  g.fillStyle=inside?'#ffe17399':'#fff9d488';g.fillRect(0,0,16,.34);g.fillRect(0,5.64,16,.36);
  if(!inside){
   g.fillStyle='#ac2b0b';g.fillRect(5.72,.76,4.56,3.32);
   g.fillStyle=wash(g,1,4,'#ff3520','#f41113','#ce0809');g.fillRect(6,1,4,2.8);
   g.fillStyle='#ffe9ce99';g.fillRect(6,1,1.1,.7);
  }
  g.restore();g.restore();
 };
 g.save();shade(g,'#ffc92885',10);
 face(5.4,-.4,.06,4.1,39,64,[dark,gold,dark],true);
 face(1.9,3.1,.06,4.1,9,14,[gold,dark,'#744107'],true);
 face(1.9,3.1,.06,4.1,95,7.6,[gold,'#f5b310',dark],true);
 face(5.4,-.4,.06,4.1,9,14,[shine,gold,shine],false);
 g.restore();
}
const score='极限生存 百天 挑战 天数 标题 day days hardcore 时间';
add(0,'level','对手等级','G9',day,[312,110],265,{text:'LEVEL 1',y:104,color:'#ffffff',bottom:'#ffffff',border:9},'对战 等级 排名 竞技');
add(0,'tier','金色 HT1 段位','D14',day,[312,110],183,{text:'HT1',y:132,color:'#ffed32',bottom:'#ff8a03',edge:'#391500',border:8},'对战 等级 排名 竞技');
add(0,'streak','骷髅计数','G11',skull,[217,97],202,{text:'99',bottom:'#fe1610',border:12,y:109},'淘汰 击杀 连杀 计数');
add(1,'day','生存天数 · 白','G55',day,[312,110],270,{text:'DAY 1',y:92,color:'#ffffff',bottom:'#c3c0be',border:11},score);
add(1,'days','生存天数 · 金','G65',day,[312,110],373,{text:'DAY 1000',y:92,color:'#fff419',bottom:'#ff9400',border:11},score);
add(1,'heart-day','极限生存天数','G68',counter,[411,100],423,{text:'DAY 987',y:90},score+' 血量 爱心');
add(1,'journey','白边红色弯箭头','G42',bent,[321,178],233,{color:'#f21a11',edge:'#ffffff',border:8},'红色 箭头 前后 对照 转变 变化');
add(1,'follow','红色椭圆圈','G52',circle,[410,180],449,{color:'#f20909'},'红圈 标记 岛屿 圆圈 目标');
add(1,'pact','极限挑战','G83',challenge,[329,146],337,{text:'1 HEART',subtitle:'HARDCORE',color:'#ffeb03',bottom:'#ffcb00',border:12},score+' 一颗心');
add(2,'rules','服务器规则','G101',challenge,[329,146],440,{text:'RULE #9',subtitle:'NO DUPING',bottom:'#ffffff',border:14},'规则 rule 禁止 服务器');
add(2,'ban','服务器封禁提示','G114',ban,[559,201],876,{text:'Connection Lost',subtitle:'banned',bottom:'#ff1812',edge:'#100909',shine:true,y:235},'服务器 断开连接 封禁 ban 被踢');
add(2,'leave','玩家退出提示','G96',chat,[579,53],525,{text:'ParrotX2 left the game',color:'#ffff55',edge:'#0c0a0a',y:616},'退出 提示 消息 聊天');
add(2,'stash','爱心堆','G92',pop,[259,242],266,{color:'#ff1118',shine:true},'爱心 箱子 战利品 生命 血量 红心 lifesteal');
add(2,'crown','王冠','G24',flag,[138,100],164,{color:'#fffb79',bottom:'#ed990b',angle:-14,y:124},'国王 金色 皇冠');
C.badgeCanvas.text=text;
})();
