'use strict';
// Run in separate Chromium processes. A failure in one suite should not
// prevent the other offline fixture checks from reporting a result.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const groups={
 editor:['studio','canvas-filter','language','block-ui','appearance','settings-page','app-icons','themes','category-tabs','pixel-ui','whats-new','project-home','project-trash','project-banner','project-folder','desk','review','template-checks','updates','cast','desktop','active-users','file-save','desktop-save','layer-groups','layer-order','advancements','advanced','library','ideas','characters','pose-studio','pose-flex','arm-lens','pose-browser','vanilla-browser','action-reader','motion-frame','mob-rig','mob-ground','suspended','trident','mount','joint-layers','mob-studio','skin-studio','limbs','props','frame-settings','foreground','disclosures','ui-selection','history-context','touch','pose-history','first-person','title-overlap','title-3d','trace-layer','picture','float-plane','weather2d','vanilla-weather','cinematic-fx','duel-gear','orb','relight','swap-hands','head-items','head-picker','inventory-icons','container-icons','crafting-book','hit-red','player-fall','particles','particle-sharing','particle-depth','particle-batch','particle-shading','dragon-scene','entity-light','follow','find-tool','shortcuts','global-search'],
 world:['world','legacy-world','java-upgrade','bedrock','desk-world','blocks','slab-scene','details','furniture','model-refresh','flight-keys','context-menu','lighting','close-light','sky','cloud-flight','day-cycle','realms','end-sky','realm-examples','sky-field','terrain-light','voxel-light','editions','classic-java','stand','air-blocks','build-mode','block-damage','block-catalog','block-states','mechanisms','state-inspector','state-table','build-large','build-world','fixed-pose','pose-transfer','flight-reference','team-terrain','team-render','team-scene','composition','scene-stage','scene-panels','project-space','scene-wardrobe','scene-recovery','mods','blockbench','shadow-map','shadow-clip','ray-pool','desktop-render','navigation','navigation-motion','frustum','render-settings','kept-occlusion','outliner','water','looks','focus','lens-fx','spotlight','accent-light'],
 workshop:['workshop','publish-copy','workshop-assets','recipes','artwork','shelf']
};
const requested=process.argv.slice(2),suites=requested.length?requested:Object.keys(groups);
const failed=[],start=Date.now();
let total=0;
for(const suite of suites){
 if(!Object.hasOwn(groups,suite))throw new Error('Unknown suite '+suite);
 for(const name of groups[suite]){
  total++;
  console.log('\n▶ '+suite+' / '+name);
  const {status,error}=spawnSync(process.execPath,[path.join(__dirname,name+'.cjs')],{stdio:'inherit',windowsHide:true});
  if(error)console.error(error);
  if(status!==0)failed.push(name);
 }
}
console.log(`\n${total-failed.length}/${total} passed in ${Math.round((Date.now()-start)/1000)}s`);
if(failed.length){console.error('Failed: '+failed.join(', '));process.exitCode=1}
