'use strict';
// Deliberately synthetic. Real account style resources are never bundled with the editor.
module.exports=(owner=1,seconds=150)=>{
 const map=(names,value)=>Object.fromEntries(names.split(' ').map(id=>[id,value]));
 const palettes=map('mint emerald candy glacier ender christmas twilight apricot graphite blue berry amber mist basalt cinema poppy north latte marquee mocha dawn',['#cdafaa','#251313','#120c17']);
 const layouts=map('paper pop frost end ore',[7,15,20,45,93,15]);
 palettes.basalt=['#3c8527','#323335','#222329'];layouts.ore=[0,15,20,45,93,15];
 const icons=map('christmas ink porcelain doom graduation allcaps grass ender',['#ab2255','#fffaff']);
 return {supporter:true,decoration:{owner,seconds,pack:{version:1,palettes,layouts,icons,intro:[[50,40,94,49],[50,50,100,50]]}}};
};
