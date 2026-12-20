/* Transparent 8x8 feature masks. The first series is a pixel adaptation of
   Microsoft Fluent Emoji (MIT, see THIRD_PARTY.md). No head or skin layer.
   Upper/lower rows are independent so brows, eyes and a mouth can be mixed. */
(()=>{
'use strict';
const C=window.CoverStudio;
const masks=[
 ['joy','笑出眼泪','Tears of joy','........','........','.dd..dd.','d..dd..d','twwwwwwt','tdrrrrdt','t.dddd.t'],
 ['cry','嚎啕大哭','Sobbing','........','.dd..dd.','d..dd..d','.tt..tt.','.ttddtt.','.ttrrtt.','.ttddtt.'],
 ['think','思考','Thinking','.....dd.','.dd....d','www..www','wdw..wdw','........','....dd..','...d..d.'],
 ['cool','墨镜','Cool','........','........','dddddddd','dwwddwwd','.dd..dd.','..d..d..','...dd...'],
 ['gasp','惊讶','Surprise','........','........','.ww..ww.','.wd..dw.','...dd...','..drrd..','...dd...'],
 ['doubt','挑眉','Raised brow','.....dd.','ddd....d','www..www','wdw..wdw','........','..dddd..','........'],
 ['wink','眨眼','Wink','........','.dd.....','www..d..','wdw...dd','.ww..d..','.d....d.','..dddd..'],
 ['sad','委屈','Sad','..d..d..','.d....d.','www..www','wwd..dww','t.......','t..dd...','t.d..d..'],
 ['angry','恼火','Angry','d......d','.dd..dd.','www..www','wwd..dww','........','...dd...','..d..d..'],
 ['grit','咬牙','Grit teeth','........','........','www..www','wwd..dww','.dddddd.','.wwwwww.','.dddddd.'],
 ['love','喜欢','Affection','r.r.....','rrr.....','.r...dd.','d..dd..d','.......r','..d..d.r','...dd.rr'],
 ['fear','惊恐','Scream','........','..d..d..','.ww..ww.','www..www','.wwddww.','..drrd..','..dddd..'],
 ['wince','懊恼','Wince','........','........','d......d','.dd..dd.','d......d','..d..d..','.d.dd.d.'],
 ['roll','翻白眼','Eye roll','........','........','wdw..wdw','www..www','........','..dddd..','........'],
 ['tongue','吐舌','Tongue','........','........','d......d','.dd..dd.','d......d','..dddd..','...rr...'],
 ['zany','鬼脸','Zany','.....ww.','.ww.wwdw','.dw..ww.','.ww..ww.','......d.','.dddddr.','...rr...'],
 ['sleep','熟睡','Asleep','......tt','.......t','d..dd..d','.dd..dd.','........','...rr...','........'],
 ['yawn','打哈欠','Yawn','........','........','.dd..dd.','d..dd..d','...dd...','..drrd..','...rr...'],
 ['worried','心慌','Worried','..d..d..','dd....dd','www..www','wdw..wdw','........','...dd...','.dd..dd.'],
 ['smirk','得意','Smirk','........','.dd..dd.','ddd..ddd','wwd..wwd','........','......d.','...ddd..'],
 ['nerd','眼镜','Glasses','........','.dd..dd.','dwwddwwd','dwddddwd','.dd..dd.','..dwwd..','...rr...'],
 ['bored','无语','Unamused','........','.....dd.','ddd..ddd','wdw..wdw','........','...ddd..','........'],
 ['grin','大笑','Big grin','........','........','.dd..dd.','d..dd..d','.wwwwww.','.drrrrd.','..dddd..'],
 ['hearts','星星眼','Heart eyes','........','r.r..r.r','rrr..rrr','.r....r.','.wwwwww.','..drrd..','...dd...'],
 // Additional designs for block portraits, including the supplied examples.
 ['side','侧目','Side glance','.....dd.','.dd....d','www..www','wwd..wwd','........','..ddddd.','........'],
 ['stare','发呆','Blank stare','........','........','www..www','wdw..wdw','........','........','........'],
 ['horror','吓呆','Shocked','.dd..dd.','d......d','www..www','wwd..dww','........','..dddd..','..dwwd..'],
 ['blade','战意','Battle glare','........','d......d','.dd..dd.','wwd..dww','wwt..tww','....dd..','........'],
 ['teary','泪眼','Watery eyes','..d..d..','.d....d.','wdw..wdw','ttt..ttt','.t....t.','.t.dd.t.','.t....t.'],
 ['beam','发光眼','Bright eyes','........','........','........','www..www','ttt..ttt','........','........'],
 ['sly','坏笑','Mischief','d......d','.dd..dd.','www..www','wdw..dww','........','.d....d.','..wwww..'],
 ['hush','沉默','Neutral','........','........','........','ddd..ddd','........','...dd...','........'],
 ['blink','闭眼','Blink','........','........','........','ddd..ddd','........','........','........'],
 ['dash','风中眯眼','Squint','........','........','d......d','.dd..dd.','d......d','...dd...','........'],
 ['cross','晕倒','Knocked out','........','........','d.d..d.d','.d....d.','d.d..d.d','...dd...','....r...'],
 ['shout','呐喊','Shout','d......d','.dd..dd.','www..www','wwd..dww','.dwwwwd.','.dddddd.','..drrd..']
];
C.faceMasks=Object.fromEntries(masks.map(([key,zh,en,...rows])=>[key,{zh,en,rows}]));
C.faceColors=Object.freeze({d:'#311e25',w:'#fff9f4',r:'#fa4468',t:'#21baff'});
C.newFace=(key,rect)=>({brow:key,eyes:key,mouth:key,box:rect.slice(),flip:false,colors:{...C.faceColors}});
C.validFace=f=>{
 const valid=n=>Number.isFinite(n)&&n>=-128&&n<=128;
 return !!f&&typeof f==='object'&&Object.keys(f).length===6&&['brow','eyes','mouth'].every(k=>typeof f[k]==='string'&&(f[k]==='none'||Object.hasOwn(C.faceMasks,f[k])))&&
  Array.isArray(f.box)&&f.box.length===4&&f.box.every(valid)&&f.box[2]>=.125&&f.box[3]>=.125&&
  typeof f.flip==='boolean'&&Object.keys(f.colors||{}).length===4&&Object.keys(C.faceColors).every(k=>typeof f.colors?.[k]==='string'&&/^#[0-9a-f]{6}$/i.test(f.colors[k]));
};
C.faceStencil=f=>{
 const c=C.canvas(8),g=c.getContext('2d');
 for(let y=0;y<7;y++){
  const part=y<2?f.brow:y<4?f.eyes:f.mouth;
  const row=C.faceMasks[part]?.rows[y];if(!row)continue;
  for(let x=0;x<8;x++){
   const col=f.colors[row[x]];if(!col)continue;
   g.fillStyle=col;g.fillRect(f.flip?7-x:x,y+1,1,1);
  }
 }
 return c;
};
// File pixels encode an addition, a knockout (alpha 1), or a pass-through
// (alpha 0). Neither an expression nor a paint stroke replaces a pack entry.
C.paintBitmap=(base,ink,face)=>{
 const {width:w,height:h,p}=base,c=C.canvas(w,h),g=c.getContext('2d');
 const image=g.createImageData(w,h);image.data.set(p);
 if(ink){
  const paint=ink instanceof Uint8ClampedArray?ink:C.readPixels(ink,w,h).p;
  for(let k=0;k<paint.length;k+=4){
   if(!paint[k+3])continue;
   if(paint[k+3]===1)image.data.fill(0,k,k+4);
   else image.data.set(paint.subarray(k,k+4),k);
  }
 }
 g.putImageData(image,0,0);
 if(!face)return {image:c,width:w,height:h,p:image.data};
 const [x,y,W,H]=face.box.map(n=>Math.round(n*w/64));
 g.imageSmoothingEnabled=false;
 g.drawImage(C.faceStencil(face),x,y,Math.max(1,W),Math.max(1,H));
 return {image:c,width:w,height:h,p:g.getImageData(0,0,w,h).data};
};
const painted=new WeakMap();
C.skinSurface=(a,base)=>{
 if(!base||!a.paintFile&&!a.faceParts)return base;
 const file=a.paintFile&&C.images.get(a.paintFile),key=JSON.stringify([a.paintFile,a.faceParts]);
 let pool=painted.get(base);
 if(!pool)painted.set(base,pool=new Map());
 if(pool.has(key))return pool.get(key);
 const next=C.paintBitmap(base,file,a.faceParts);
 // Bound full-size texture memory per source, including HD resource packs.
 while(pool.size&&((pool.size+1)*next.p.length>6*1024*1024||pool.size>=16))pool.delete(pool.keys().next().value);
 if(!a.paintFile||file)pool.set(key,next);
 return next;
};
})();
