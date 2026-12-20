// A theme post is a normal, reviewed image with a portable, plain-text
// palette recipe in its description. Older clients can still show the art.
(()=>{
'use strict';
const S=window.ATHTheme;
const {el,tr:t}=window.athShelf;
const fontNames={system:'System',yahei:'YaHei',sans:'Source Han',rounded:'Rounded',song:'Song',mono:'Mono'};
const fontName=theme=>theme.font==='pixel'?t('Minecraft 像素','Minecraft Pixel'):fontNames[theme.font]||fontNames.system;
function matches(query){
 const words=(query||'').toLowerCase().trim().split(/\s+/);
 return ['studio','ore-plus','paper','pop','frost','end','christmas','ore','classic'].filter(id=>{
  const p=S.preset(id).appearance, [label,zh]=S.layouts[p.layout];
  const values=[id,label,zh,p.palette,S.names[p.palette],S.color(p).accent];
  // Find the same layout under the palette name used by older tutorials.
  const former=id==='ore-plus'?'emerald':id==='ore'?'mint':null;
  if(former)values.push(former,S.names[former],S.palettes[former].accent);
  return words.every(word=>values.some(v=>v.toLowerCase().includes(word)));
 });
}
function extract(post){
 const caption=post?.caption||'';
 if(post?.kind==='cover'&&!post.project&&!post.code){
  const lines=caption.split('\n'),theme=S.readRecipe(lines.at(-1));
  if(theme)return {theme,text:lines.slice(0,-1).join('\n').trimEnd()};
 }
 return {theme:null,text:caption};
}
function name(theme){
 const p=theme.appearance;
 return S.layouts[p.layout][0]+' · '+(p.palette==='custom'?S.color(p).accent.toUpperCase():
  t(S.names[p.palette],p.palette[0].toUpperCase()+p.palette.slice(1)));
}
function jsonLink(theme){
 const link=el('a','text-link',t('下载主题 JSON','Download theme JSON'));
 link.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(theme,null,2));
 link.download='AThumbNail-'+theme.appearance.layout+'-'+theme.appearance.palette+'.theme.json';
 return link;
}
function details(theme,canOpen){
 const group=el('div','ui-recipe'),p=theme.appearance,colors=S.color(p);
 const swatch=el('div','ui-swatch');
 for(const hex of [colors.bg,colors.card,colors.accent]){
  const chip=el('span','');chip.title=hex;chip.style.backgroundColor=hex;swatch.append(chip);
 }
 const row=el('div','ui-sample');
 row.append(swatch,el('b','',name(theme)));
 group.append(row);
 const density={standard:t('标准','Standard'),compact:t('紧凑','Compact'),comfortable:t('舒适','Comfortable')};
 group.append(el('small','subtle',[fontName(theme),p.fontSize+' px',density[p.density],
  t('圆角 ','Radius ')+(p.radius??S.layouts[p.layout][3])+' px'].join(' · ')));
 if(canOpen){
  const trial=el('a','btn border',t('在网页版预览','Preview in editor'));
  trial.href='../editor/#look-'+S.recipe(theme);trial.target='_blank';trial.rel='noopener';
  const links=el('div','buttons');links.append(trial,jsonLink(theme));group.append(links);
 }else{
  group.append(el('p','subtle',t('主题参数会显示在作品说明中，其他人可以下载。不含字体文件或工程。','Your theme settings will be included in the description for others to use. No font files or project data.')));
 }
 const raw=el('details','ui-code');
 raw.append(el('summary','',t('主题参数','Theme settings')),el('code','',S.recipe(theme)));
 group.append(raw);return group;
}
// This small palette card uses only the chosen colors and built-in labels.
// Never capture the user’s workspace, file names, saved projects or font.
async function preview(theme){
 const p=theme.appearance,{accent,card,bg}=S.color(p),[title,,,r]=S.layouts[p.layout];
 const canvas=document.createElement('canvas');canvas.width=1120;canvas.height=630;
 const g=canvas.getContext('2d'),radius=p.radius??r;
 const ink=hex=>{
  const [a,b,c]=hex.slice(1).match(/../g).map(x=>parseInt(x,16));
  return a*.299+b*.587+c*.114>150?'#151619':'#fff';
 };
 const box=(x,y,w,h,fill,corner=0,alpha=1)=>{
  g.fillStyle=fill;g.globalAlpha=alpha;g.beginPath();g.roundRect(x,y,w,h,corner);g.fill();g.globalAlpha=1;
 };
 const text=(s,x,y,f,color)=>{g.fillStyle=color;g.font=f+' "Segoe UI",system-ui,sans-serif';g.fillText(s,x,y)};
 box(0,0,1120,630,bg);
 const white=ink(bg),muted=ink(card);
 for(let j=0;j<22;j++)for(let i=0;i<40;i++)box(i*28+13,j*28+13,2,2,white,0,.13);
 box(56,56,1008,518,white,radius+2,.16);
 box(58,58,1004,514,card,radius);
 box(92,92,38,38,accent,radius);
 text('A',97,122,'bold 32px',ink(accent));text('AThumbNail',144,122,'bold 29px',muted);
 box(907,91,118,40,accent,radius);box(937,108,58,6,ink(accent),3,.8);
 box(94,155,931,2,muted,1,.15);
 for(let j=0;j<4;j++)for(let i=0;i<2;i++){
  const x=94+i*107,y=184+j*89;
  box(x,y,94,65,muted,radius,.13);
  box(x+10,y+42,74,8,muted,3,.45);
  box(x+10,y+17,18,18,i===0&&j===0?accent:muted,3,i===0&&j===0?1:.32);
 }
 box(315,184,535,340,bg,radius);
 box(357,231,66,10,accent,3);
 text(title,352,348,'bold 86px',white);
 text(accent.toUpperCase()+'   /   '+p.fontSize+' px   /   '+fontName(theme),356,404,'600 24px',white);
 for(let i=0;i<4;i++)box(357+i*106,449,96,24,accent,radius,1-i*.22);
 const values=[p.fontSize*6,radius*4+22,p.density==='compact'?42:p.density==='standard'?84:112,
  p.motion?100:18,p.blur?108:22,p.follow?110:24];
 for(let i=0;i<6;i++){
  const y=188+54*i;
  box(880,y+8,90-i%2*23,6,muted,3,.45);
  box(880,y+25,144,5,muted,3,.16);box(880,y+25,values[i],5,accent,3);
 }
 return (await ATHArtwork.encode(canvas)).image;
}
window.athUiPost={extract,name,details,preview,jsonLink,matches};
})();
