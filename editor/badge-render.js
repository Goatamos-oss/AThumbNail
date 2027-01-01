(()=>{
'use strict';
const C=window.CoverStudio,{art,add,text,wash,shade}=C.badgeCanvas;
function notice(g,d){
 const paper=new Path2D(),r=C.random(8051);
 for(const [x,y,w,h] of [[15,17,300,0],[315,17,0,426],[315,443,-300,0],[15,443,0,-426]]){
  const count=(w?300:426)/5;
  for(let n=0;n<count;n++){
   const crimp=(r()-.45)*7+(r()<.09?12:0);
   paper.lineTo(x+n*w/count-(h?Math.sign(h)*crimp:0),y+n*h/count+(w?Math.sign(w)*crimp:0));
  }
 }
 paper.closePath();
 g.save();shade(g,'#180b04a1',8,1,6);
 g.fillStyle='#bf9261';g.fill(paper);g.restore();
 g.save();g.clip(paper);
 const paperColor=g.createRadialGradient(164,209,62,164,209,287);
 paperColor.addColorStop(0,'#fffbe2');paperColor.addColorStop(.72,'#efdbb5');paperColor.addColorStop(1,'#bd915d');
 g.fillStyle=paperColor;g.fillRect(0,0,330,460);
 g.lineWidth=22;g.strokeStyle='#96582939';g.stroke(paper);
 for(let i=0;i<4200;i++){
  g.fillStyle=i%2?'#8b501510':'#ffffff33';
  g.fillRect(11+r()*310,12+r()*440,r()*3+.5,r()*4+.5);
 }
 const font='Rockwell,"Bookman Old Style",Georgia,serif';
 g.fillStyle=d.edge;for(const y of [36,97,142,329,377])g.fillRect(40,y,250,3);
 text(g,d.text,40,46,250,45,d.edge,d.edge,3,font);
 text(g,'DEAD OR ALIVE',42,105,246,24,d.edge,d.edge,3,font);
 const bg=wash(g,132,332,'#89bded','#c1dffa','#fff4c8');
 g.fillStyle=bg;g.fillRect(37,136,256,189);
 for(const [x,y,w] of [[51,209,73],[183,184,110],[211,170,37],[37,206,32],[114,236,52]]){
  g.fillStyle='#ffffff64';g.fillRect(x,y,w,9);
 }
 const skin=d.posterSkin||'steve',a=C.blankActor('poster','',skin);
 a.yaw=344;a.pitch=1;a.left=a.right='none';a.outer=true;a.slim=C.skinSlim(skin);
 const p=C.canvas(470,610);C.actorThumb(p.getContext('2d'),a,570);
 g.save();g.beginPath();g.rect(37,136,256,189);g.clip();
 g.drawImage(p,0,137,330,428);g.restore();
 text(g,d.subtitle,49,339,232,30,d.color,C.shade(d.color,.55),4);
 text(g,'REWARD',44,385,240,32,d.edge,d.edge,4,font);
 for(const x of [29,301])for(const y of [30,429]){
  g.fillStyle=wash(g,y-7,y+6,'#fff3bf','#77604c','#301c13');
  g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.fill();
 }
 g.restore();
}
add(2,'wanted','悬赏通缉令','G106',notice,[330,460],378,{text:'WANTED',subtitle:'$1,000,000',posterSkin:'steve',edge:'#392317',color:'#e21b0c',angle:-3},'追杀 通缉令 赏金 海报 皮肤 wanted smp');
C.badgeImage=(d,w)=>{
 const {shape,ratio:[x,y]}=art[d.id];
 const k=Math.min(3890/y,Math.max(1,w/x)),canvas=C.canvas(Math.round(x*k),Math.round(y*k)),g=canvas.getContext('2d');
 g.scale(canvas.width/x,canvas.height/y);shape(g,d);
 return canvas;
};
C.validBadge=(l,check,range,color)=>{
 const f=C.byLabel[l.id];
 for(const k of ['text','subtitle']){
  if(f[k]!=null)check(typeof l[k]==='string'&&l[k].length<=48,'元素文字过长');
  else check(l[k]==null,'元素文字类型不匹配');
 }
 check(color(l.edge)&&color(l.bottom)&&range(l.border,0,16)&&typeof l.shine==='boolean','元素着色参数错误');
 if(l.id==='yt-wanted')check(typeof l.posterSkin==='string'&&(/^(file-[\w-]{1,128})$/.test(l.posterSkin)||!l.posterSkin.startsWith('file-')&&C.vanilla.restoreId(l.posterSkin)===l.posterSkin),'请检查悬赏令的皮肤');
};
})();
