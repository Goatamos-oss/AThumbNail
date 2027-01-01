/* Editable title marks measured against public thumbnail examples.
   Geometry uses its own coordinate system, separate from the split line. */
(()=>{
'use strict';
const C=window.CoverStudio;
const art=Object.create(null);
const group=['PVP','生存','SMP'];
for(const name of group)if(!C.labelGroups.includes(name))C.labelGroups.push(name);
// Keep IDs from the preview readable when an old project is opened.
// Only the smaller set is offered for new layers, including search.
const shelf=new Set(['vs-pixel','vs-stroke','vs-rim','tier','heart-day','journey','follow','ban','leave']);
const add=(type,id,name,ref,shape,ratio,width,props,keywords='')=>{
 const item={id:'yt-'+id,group:group[type],type:'badge',name,ref,width,opacity:100,angle:0,
  color:'#ffffff',edge:'#08060c',bottom:'#ff9518',border:5,shine:false,...props};
 art[item.id]={shape,ratio,keywords};
 if(shelf.has(id))C.labels.push(item);
 C.byLabel[item.id]=item;
};
const path=s=>new Path2D(s);
function wash(g,top,bottom,...stops){
 const fill=g.createLinearGradient(0,top,0,bottom);
 stops.forEach((s,i)=>typeof s==='string'?fill.addColorStop(i/(stops.length-1),s):fill.addColorStop(...s));return fill;
}
function shade(g,color,blur,x=0,y=0){
 const m=g.getTransform(),k=Math.hypot(m.a,m.b);
 g.shadowBlur=k*blur;g.shadowOffsetX=k*x;g.shadowOffsetY=k*y;g.shadowColor=color;
}
function edge(g,p,w,c){
 if(!w)return;
 g.strokeStyle=c;g.lineWidth=w;g.stroke(p);
}
function paint(g,p,c){g.fillStyle=c;g.fill(p)}
const pixel=path('M7 9h20v41h20V9h20v41H57v10H47v10H27V60H17V50H7Z M84 9h51v10H94v10h31v10h10v21h-10v10H84V60H74V50h10v10h30V40H84V30H74V19h10Z');
function squared(g,d){
 g.lineJoin='round';
 g.save();shade(g,'#000a',4,1,3);edge(g,pixel,d.border,d.edge);g.restore();
 paint(g,pixel,d.color);
}
const round=path('M20 21H42L57 80L73 21H94L69 104H44Z M146 44C144 29 132 23 113 23C90 23 79 33 79 49C79 67 93 72 110 76C122 79 127 81 127 87C127 92 121 95 113 95C101 95 97 91 96 85L76 87C79 107 93 112 113 112C136 112 149 101 149 85C149 68 139 63 118 58C104 54 100 52 100 47C100 42 105 39 113 39C121 39 126 42 127 48Z');
function metal(g,d){
 g.lineJoin='round';
 const pts=new Path2D();pts.addPath(round,new DOMMatrix([1,0,-.044,.92,6,-2]));
 if(d.shine){
  g.save();shade(g,d.bottom+'ee',16,0,3);edge(g,pts,9,d.bottom+'a8');g.restore();
 }
 const deep=C.shade(d.bottom,.47);
 for(let z=7;z>=0;z--){
  g.save();g.translate(z*.6,z);
  if(z===7){shade(g,'#130611be',6,2,3);edge(g,pts,d.border,d.edge)}
  paint(g,pts,wash(g,20,117,deep,C.shade(d.bottom,.74),deep,d.bottom,deep));g.restore();
 }
 edge(g,pts,3.4,C.shade(d.bottom,.78));
 paint(g,pts,wash(g,14,104,d.color,[.39,C.mix(d.color,d.bottom,.48)],[.40,C.mix(d.color,d.bottom,.73)],d.bottom));
 g.save();g.clip(pts);
 edge(g,pts,5,wash(g,19,101,'#ffffffed','#ffffff33','#41140094','#ffffff80'));
 g.restore();
}
const brush=path('M10 34L18 37L26 46L28 50L30 48L34 56L33 64L36 78Q54 40 70 12L68 22L74 17L69 29L71 28L58 54L57 62L53 63L43 89L40 103L35 105L32 112L28 115L24 130L19 132L21 119L20 110L21 102L18 83L13 78L14 73L10 67L14 69L14 56L11 54L13 51Z M108 15L107 21L111 21L109 27L113 30L111 36L115 40L112 44L106 43L104 40L101 44L100 38L97 42L89 43L81 51L74 61Q84 52 107 45L115 49L119 55L113 64L112 69L105 77L106 80L99 87L95 95L82 101L80 107L73 104L63 105L57 101L67 95L67 91L73 88L72 81L79 83L94 66L93 62L74 73L66 72L57 69L60 63L57 62L63 54L65 48L68 49L71 43L76 41L75 37L80 35L82 32L88 31L89 27L96 25L99 19L102 21Z M113 88L119 81L124 82L122 85L127 87L121 90L112 93L102 98Z');
function flame(g,d){
 g.lineJoin='round';
 g.save();
 if(d.shine)shade(g,d.bottom+'e0',7,1,1);
 edge(g,brush,d.border,d.edge);g.restore();
 paint(g,brush,wash(g,16,121,d.bottom,[.28,C.mix(d.bottom,d.color,.53)],[.61,d.color],d.bottom));
 g.save();g.clip(brush);edge(g,brush,4,wash(g,20,130,'#fff6bca0','#ffffff33','#6d071333'));
 const r=C.random(269);g.beginPath();
 for(let i=0;i<74;i++){
  const x=r()*120,y=r()*136;
  g.moveTo(x,y);g.lineTo(x-r()*6,y+9*r());
 }
 g.lineWidth=.52;g.strokeStyle='#fff6d55c';g.stroke();g.restore();
}
const block=path('M18 15H39V56L62 15H83L38 94H20Z M82 40H120L112 57H82L78 66H103L110 74L96 104L85 114H40L50 97H78L85 84H60L54 77L68 49Z');
function splitGold(g,d){
 g.lineJoin='round';
 g.save();
 if(d.shine)shade(g,d.bottom,12,0,0);
 edge(g,block,d.border,d.edge);
 paint(g,block,wash(g,15,114,d.color,d.bottom));g.restore();
 g.save();g.clip(block);edge(g,block,4,wash(g,20,114,'#fffbc285','#74120055'));g.restore();
}
const electric=path('M29 24H46L39 68L62 24H83L43 105H20Z M90 24H119L113 39H91L86 52H106L111 60L93 101L87 105H51L59 89H78L86 70H72L66 63L80 30Z');
function charged(g,d){
 g.lineJoin='round';g.save();
 if(d.shine)shade(g,d.edge,14);
 edge(g,electric,9,d.edge);edge(g,electric,4,d.color);
 paint(g,electric,wash(g,24,95,d.bottom,d.edge));g.restore();
}
const slant=path('M12 25H38L45 82L67 25H91L51 116H23Z M91 33C108 28 138 29 149 37L141 59C136 53 123 51 116 53C106 56 110 62 120 68C138 80 143 86 139 102C133 123 106 136 66 120L76 98C91 106 112 110 112 99C112 89 89 87 85 72Q74 47 91 33Z');
function white(g,d){
 g.save();g.lineJoin='round';
 if(d.shine)shade(g,d.edge,16,0,1);
 edge(g,slant,d.border,d.edge);paint(g,slant,d.color);g.restore();
}
const vs='对决 对战 单挑 versus VS 1v1 双人 黄金 比赛';
add(0,'vs-pixel','VS · 全黄像素','C58',squared,[144,79],198,{color:'#fff109',border:6},vs);
add(0,'vs-gold','VS · 浮雕金','B60',metal,[177,128],232,{color:'#fff9c8',bottom:'#ed9220',edge:'#532006',border:4,shine:true},vs);
add(0,'vs-stroke','VS · 金色笔锋','A110',flame,[137,143],213,{color:'#fff08b',bottom:'#ff7704',edge:'#21070a',border:6,shine:true},vs);
add(0,'vs-rank','VS · 错位金标','D14',splitGold,[139,132],137,{color:'#fff400',bottom:'#ff8610',edge:'#9e4500',border:3,shine:true},vs);
add(0,'vs-red','VS · 赤焰','A106',flame,[137,143],218,{color:'#ff2911',bottom:'#100414',edge:'#fff7f1',shine:true},vs);
add(0,'vs-neon','VS · 电蓝','D33',charged,[139,132],191,{edge:'#1498ff',bottom:'#0048ae',shine:true},vs);
add(0,'vs-white','VS · 白光','C212',white,[163,149],187,{edge:'#fcfaf6',border:0,shine:true},vs);
add(0,'vs-rim','VS · 黑边','D12',white,[163,149],164,{edge:'#000000',border:13},vs);
C.badgeCanvas={art,add,wash,shade,group};
})();
