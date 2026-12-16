'use strict';
// Build the public reading order and the downloadable ZIP from the same nine
// finished posters. Keep comparison images, saves and the working folder private.
const path=require('node:path'),fs=require('node:fs');
const {zipSync}=require('../editor/vendor/fflate-0.8.2.js');
const pages=[
 ['更新总览','Overview','从布景到出图，九张图看完更新','A visual guide to the editor, from staging to export.'],
 ['移动预览','GPU preview','移动镜头时用显卡预览，停下恢复精绘','Use GPU preview while moving. The detailed render returns when you stop.'],
 ['多机位','Cameras','保存最多 16 台摄像机，换视角布景时锁定输出构图','Save up to 16 cameras and keep the output framing locked as you work.'],
 ['框选与多选','Selection','空白处拖动框选，按住 Shift 点选可增减对象','Drag in empty space to select a group. Shift-click to add or remove objects.'],
 ['像素画与文字','Pixel art','按 B 打开像素画板，用对称绘制画一颗心','Press B to draw a heart using mirror mode in the pixel editor.'],
 ['五种画幅','Canvas sizes','在工程设置里更改画幅，拖动裁切位置','Switch between five aspect ratios and reposition the crop in Project Settings.'],
 ['3D 人群','Crowds','沿地形绘制队伍，按住 Alt 拖动擦除','Paint crowds across terrain. Hold Alt and drag to erase.'],
 ['生物动作','Mob poses','选中生物后按 P 编排动作，拖动关节并保存姿势','Select a mob and press P to pose it, adjust joints and save a preset.'],
 ['时间与天空','Sky and time','拖动时间条或输入时分，再调整天气和云层','Drag the timeline or type the hour and minute. Adjust clouds and weather.']
];
module.exports=function recap(out){
 const files={};
 const cards=pages.map(([name,label,zh,en],i)=>{
  const id=String(i+1).padStart(2,'0'),full='recap/'+id+'.jpg',thumb='recap/thumb-'+id+'.jpg';
  for(const rel of [full,thumb]){
   const image=fs.readFileSync(path.join(__dirname,'..','site',rel));
   if(image.readUInt16BE(0)!==0xffd8||image.readUInt16BE(image.length-2)!==0xffd9)throw Error('Invalid poster '+rel);
   out(rel,image);
   if(rel===full)files['AThumbNail-'+id+'.jpg']=image;
  }
  return `<a href="${full}" aria-haspopup="dialog"><img src="${thumb}" alt="${zh}" data-alt="${en}" width="360" height="480" loading="lazy" decoding="async"><span data-en="${label}">${name}</span></a>`;
 }).join('\n    ');
 // Stable local date makes the archive identical across platforms and releases.
 const bytes=zipSync(files,{level:0,mtime:new Date(2026,11,16)});
 out('recap/AThumbNail-0.5.6-0.6.3.zip',bytes);
 return {RECAP:cards,RECAP_SIZE:(bytes.length/1048576).toFixed(1)};
};
