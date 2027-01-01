/* Share data, never executable styles. File names, local font buffers,
   user content, URLs and arbitrary CSS never enter a portable theme. */
(()=>{
'use strict';
const C=window.CoverStudio;
const colors=(accent,card,bg)=>({accent,card,bg});
const palettes={
 // Swatch previews. The account response carries the current sponsor variants.
 cinema:colors('#ff3859','#272727','#161616'),poppy:colors('#c94135','#fffaf8','#f4e3df'),
 north:colors('#8cc6dd','#39455b','#2e3747'),latte:colors('#375dda','#f8f7ff','#e8e7f0'),
 marquee:colors('#f8bc53','#222225','#18181b'),
 mocha:colors('#cfa0f3','#353346','#211e2d'),dawn:colors('#aa506b','#fffaf6','#f5ece7'),
 mint:colors('#75e5b1','#1b1c20','#111215'),emerald:colors('#9bea85','#272b30','#15181c'),
 parchment:colors('#236b63','#fffdf7','#e5e3dd'),candy:colors('#ffdb59','#fffaf0','#f5e6d6'),
 glacier:colors('#94d6ff','#242e4c','#151d37'),ender:colors('#cba2ff','#211932','#100d19'),
 christmas:colors('#ff858a','#142f2a','#0b1e1d'),tide:colors('#88bdf4','#1b2330','#101621'),
 twilight:colors('#b5a2ff','#222034','#121322'),apricot:colors('#ffa584','#302523','#1c1617'),
 graphite:colors('#89a6d9','#202123','#131415'),blue:colors('#5369e8','#191e29','#0e1118'),
 berry:colors('#f38dc0','#271f31','#18131e'),amber:colors('#f4aa55','#27241f','#161411'),
 paper:colors('#285dd2','#ffffff','#e7e9ed'),mist:colors('#146557','#f0f6f2','#d1e1dc'),
 porcelain:colors('#a14032','#fff9ee','#e7ddcc'),basalt:colors('#3c8527','#323335','#222329')
};
const names={
 cinema:'影院黑',poppy:'朱红',north:'北欧蓝',latte:'拿铁',marquee:'黑金',mocha:'摩卡',dawn:'晨玫瑰',
 mint:'薄荷',emerald:'翡翠',parchment:'羊皮纸',candy:'柠檬糖',glacier:'冰川',ender:'紫水晶',christmas:'圣诞松林',tide:'深海',
 twilight:'暮紫',apricot:'杏桃',graphite:'石墨',blue:'靛蓝',berry:'莓果',amber:'琥珀',paper:'纸白',mist:'晨雾',porcelain:'暖瓷',basalt:'矿石灰',custom:'自定义'
};
const layouts={
 studio:['Studio','影棚','mint',6],
 'ore-plus':['Ore+','矿石','basalt',0],
 paper:['Paper','白纸','parchment',14],
 pop:['Pop','贴纸','candy',8],
 frost:['Frost','冰晶','glacier',16],
 end:['End','末地','ender',4],
 ore:['Ore','原版','basalt',0],
 classic:['Classic','旧版','blue',7]
};
const density={compact:'紧凑',standard:'标准',comfortable:'舒适'};
const defaults=()=>({layout:'studio',palette:'mint',custom:null,density:'standard',radius:null,
 fontSize:14,motion:true,blur:true,follow:true});
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
const obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
const oneOf=(v,items)=>typeof v==='string'&&Object.hasOwn(items,v);
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const customOK=c=>obj(c)&&hex(c.accent)&&hex(c.card)&&hex(c.bg);
function normalize(input){
 const p=defaults();
 if(!obj(input)||!oneOf(input.layout,layouts)||!oneOf(input.palette,names))return p;
 p.layout=input.layout;
 const c=input.custom;
 if(customOK(c))p.custom=colors(c.accent,c.card,c.bg);
 p.palette=input.palette==='custom'&&!p.custom?'mint':input.palette;
 if(oneOf(input.density,density))p.density=input.density;
 if(integer(input.radius,0,20))p.radius=input.radius;
 if(integer(input.fontSize,12,18))p.fontSize=input.fontSize;
 for(const k of ['motion','blur'])if(typeof input[k]==='boolean')p[k]=input[k];
 p.follow=p.palette===layouts[p.layout][2]&&input.follow!==false;
 return p;
}
const color=p=>p.palette==='custom'?p.custom:palettes[p.palette];
const format='AThumbNail.Theme';
const maxBytes=16384;
const portableFont=id=>['system','pixel','yahei','sans','rounded','song','mono'].includes(id);
const sameKeys=(a,b)=>obj(a)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k));
function readFile(file){
 if(!sameKeys(file,{format:1,version:1,appearance:1,font:1})||file.format!==format||file.version!==1||
  !portableFont(file.font))throw Error('theme');
 const v=file.appearance,p=normalize(v);
 if(!sameKeys(v,p)||!Object.keys(p).every(k=>k==='custom'||v[k]===p[k]))throw Error('theme');
 if(v.custom!==null&&(!sameKeys(v.custom,p.custom||{})||!customOK(v.custom)))throw Error('theme');
 return {appearance:p,font:file.font};
}
function portable(appearance,font){
 const p=normalize(appearance);
 // A saved personal palette may be unrelated to the active theme.
 if(p.palette!=='custom')p.custom=null;
 return {format,version:1,appearance:p,font:portableFont(font)?font:'system'};
}
// Plain, versioned appearance recipe for an ordinary moderated community image.
// No user strings. Only known settings or three literal RGB values can round trip.
const prefix='ATUI1_';
function recipe({appearance,font}){
 const p=portable(appearance,font),v=p.appearance;
 const palette=v.custom?[v.custom.accent,v.custom.card,v.custom.bg].map(x=>x.slice(1).toLowerCase()).join(''):v.palette;
 return prefix+[v.layout,palette,v.density,v.fontSize,v.radius??'a',p.font,
  [v.follow,v.motion,v.blur].map(Number).join('')].join('_');
}
function readRecipe(text){
 if(typeof text!=='string'||text.length>77||!text.startsWith(prefix)||/[^a-zA-Z0-9_-]/.test(text))return null;
 const [layout,shade,density,fontSize,radius,font,flags]=text.slice(prefix.length).split('_');
 if(!/^[01]{3}$/.test(flags))return null;
 const custom=/^[a-f0-9]{18}$/.test(shade)?colors('#'+shade.slice(0,6),'#'+shade.slice(6,12),'#'+shade.slice(12)):null;
 const result=portable({layout,palette:custom?'custom':shade,density,fontSize:+fontSize,custom,
  radius:radius==='a'?null:+radius,follow:flags[0]==='1',motion:flags[1]==='1',blur:flags[2]==='1'},font);
 return recipe(result)===text?result:null;
}
function preset(name){
 const p=defaults();
 if(name==='christmas'){p.palette=name;p.follow=false}
 else if(oneOf(name,layouts)){p.layout=name;p.palette=layouts[name][2]}
 else return null;
 return portable(p,'system');
}
const spec={palettes,names,layouts,density,defaults,hex,normalize,color,portable,readFile,maxBytes,portableFont,
 prefix,recipe,readRecipe,preset};
if(C)C.themeSpec=spec;
else window.ATHTheme=spec;
})();
