// All nine slots belong to one cast member and one directing session.
// Only the items in the hands become part of an ordinary saved pose.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(zh,en)=>C.i18n?.english?en:zh;
const defaults=['item/diamond_sword','item/diamond_pickaxe','item/bow','item/shield','item/golden_apple',
 'block/grass_block','item/mace','item/trident','item/ender_pearl','item/torch'];
const itemName=k=>k==='none'?t('空手','Empty'):t(C.resourceName(k),C.isLocalModel?.(k)?C.modelName(k):
 k.split('/').pop().replace(/_/g,' ').replace(/\b\w/g,v=>v.toUpperCase()));
const ready=k=>k==='none'||k==='item/shield'||!!C.handBlock(k)||
 !!(k.startsWith('block/')&&C.blockStates.available(k.slice(6))?P.mesh(k):C.tex(k));
P.makeBelt=a=>{
 const candidates=new Set([a[P.mainHand]||'none',...defaults.filter(ready)]);
 const items=[...candidates].slice(0,9);
 if(!items.includes('none'))items[8]='none';
 while(items.length<9)items.push('none');
 return {items,index:0,grips:[{...a.hands[P.mainHand]}]};
};
function icon(key){
 const canvas=C.canvas(48,48);
 const put=()=>{
  if(key==='none'||C.isLocalModel?.(key))return;
  const image=P.image(key)||C.inventoryIcons.icon(key);
  if(!image?.width)return;
  const g=canvas.getContext('2d'),k=44/Math.max(image.width,image.height);
  const w=Math.round(image.width*k),h=Math.round(image.height*k);
  g.imageSmoothingEnabled=false;
  g.drawImage(image,Math.round((48-w)/2),Math.round((48-h)/2),w,h);
 };
 if(key.startsWith('block/')&&!C.handBlock(key)){
  C.buildThumb(canvas.getContext('2d'),key.slice(6)).catch(()=>{if(canvas.isConnected)put()});
 }else if(ready(key))put();
 else C.prepareItems([key]).then(()=>{if(canvas.isConnected)put()}).catch(()=>{});
 return canvas;
}
P.handsUI=({q,d,preferences,el,on,notice,focus,review,resume,refresh})=>{
 const bar=el('hotbar'),spare=el('spare'),picker=el('gear'),search=el('item-query'),grid=el('items');
 const layer=el('hands'),g=layer.getContext('2d');
 const book='item/enchanted_book';
 el('inventory').prepend(icon('block/chest'));
 el('enchant-open').prepend(icon(book));
 on(el('inventory'),'click',()=>open());
 on(el('enchant-open'),'click',()=>open(true));
 // Anchor to the two lower corners of the actual stage, independently of the
 // output camera aspect ratio. Keep a bounded texture even on a 4K desktop.
 let w=1280,h=720;
 const resize=new ResizeObserver(([e])=>{
  if(!e.contentRect.width||!e.contentRect.height||!layer.isConnected)return;
  const ratio=C.clamp(e.contentRect.width/e.contentRect.height,.25,5);
  h=Math.round(Math.min(900,1600/ratio,Math.max(720,540/ratio)));
  w=Math.round(h*ratio);
  if(w!==layer.width||h!==layer.height){layer.width=w;layer.height=h;lastHands='';draw()}
 });
 resize.observe(el('monitor'));
 let lastSlots='',lastHands='',catalog=null,start=0,returnToPlay=false,filter='all',selectedHand=P.mainHand,job=0;
 const belt=()=>q.current.belt??=P.makeBelt(q.current.equipped||q.current.source);
 function slot(key,i,selected){
  const node=document.createElement('div'),number=document.createElement('b');
  node.className='pt-cell';
  number.textContent=i;
  node.dataset.key=key;node.title=itemName(key);
  if(selected)node.classList.add('pt-chosen');
  node.append(icon(key),number);
  return node;
 }
 // The icon cache holds only the idle item. Warm the drawing stages on
 // entry, even for a bow equipped directly from a hotbar slot.
 const bows=new Set();
 function warmBow(key){
  if(!/^item\/(bow|crossbow(?:_standby)?)$/.test(key)||bows.has(key))return;
  bows.add(key);
  const stem=key.replace('_standby','');
  if([0,1,2].every(i=>C.tex(stem+'_pulling_'+i))&&(stem==='item/bow'||C.tex(stem+'_arrow')))return;
  C.prepareItems([key],{held:false}).then(()=>{
   if(!layer.isConnected)return;
   if([q.actor.left,q.actor.right].includes(key)){
    lastHands='';draw();q.refreshEquipment();
   }
  }).catch(()=>bows.delete(key));
 }
 function slots(){
  const a=q.actor;
  bar.hidden=el('loadout').hidden=!!a.uid;
  if(a.uid){spare.hidden=true;return}
  const {items,index}=belt(),id=[...items,index,P.mainHand,a[P.offHand]].join('|');
  if(id===lastSlots)return;
  lastSlots=id;
  for(const k of [...items,a[P.offHand]])warmBow(k);
  bar.replaceChildren(...items.map((k,i)=>slot(k,P.keys.format(preferences.keys['item'+i]),i===index)));
  spare.dataset.side=P.offHand;
  spare.hidden=!a[P.offHand]||a[P.offHand]==='none';
  spare.replaceChildren(...(spare.hidden?[]:[slot(a[P.offHand],P.keys.format(preferences.keys.swap),false)]));
 }
 function change(index,key){
  if(q.current.source.uid||key&&!ready(key))return;
  q.equip(index,key);slots();refresh();
  notice(index==='swap'?t('已交换双手','Swapped hands'):
   index==='offhand'?t('副手 · ','Offhand · ')+itemName(q.actor[P.offHand]||'none'):itemName(q.actor[P.mainHand]),950);
 }
 function setSlot(index){if(!q.current.source.uid)change(index==='swap'?index:(index+9)%9)}
 const scroll=step=>{if(!q.current.source.uid)setSlot(belt().index+step)};
 // The body, sleeves and the visible equipment all use the same editor
 // resource pack. The HUD canvas is never composited onto the output.
 // The first swing of a newly equipped block should not rasterize the
 // hand on the same UI tick that commits the edit. Use the existing
 // bounded sprite cache. No speculative poses are added to the draft.
 let warmLane,loadTimer,warmKey='',warmJob=0;
 function warmBlock(d,lamp){
  const key=JSON.stringify([d,lamp]);
  if(key===warmKey)return;
  const ticket=++warmJob;
  warmKey=key;clearTimeout(loadTimer);
  warmLane?.close();warmLane=null;
  if(!d.resource.startsWith('block/')||typeof Worker!=='function')return;
  let tick=0;
  const next=async()=>{
   if(ticket!==warmJob||!layer.isConnected||q.locked)return;
   const hand={...d,povPose:'swing',povFrame:Math.round((tick+.5)*100/6)};
   const pose=C.cameraGrip(hand,false,true,1);
   const lane=warmLane??=C.actorLane();
   try{
    await C.primePov(hand,lamp,pose,lane);
    if(ticket===warmJob&&!lane.fallback&&++tick<6)loadTimer=setTimeout(next,8);
   }catch{ /* The normal uncached draw remains available. */ }
  };
  loadTimer=setTimeout(next,35);
 }
 function draw(){
  const a=q.actor,s=q.state;
  const show=q.camera.mode==='first'&&!a.uid&&!a.invisible;
  if(layer.hidden===show)layer.hidden=!show;
  if(!show)return;
  const use=s.action?P.heldAction(a):null;
  const attacking=s.attack>=0,hand=s.swingSide||P.mainHand;
  const lamp=P.handLight(d,q);
  const key=[P.mainHand,preferences.sleeve,lamp?.level,lamp?.blockTint,a.skin,a.outer,a.slim,a.right,a.left,a.hands.right.glint,a.hands.left.glint,
   use?.side,hand,s.attack,s.action?Math.min(25,s.useTicks||1):0].join('|');
  if(key!==lastHands){
   lastHands=key;g.resetTransform();g.clearRect(0,0,w,h);
   const fit=Math.min(w/1280,h/720);
   for(const side of ['left','right']){
    const left=side==='left',resource=a[side]||'none';
    if(side===P.offHand&&resource==='none')continue;
    const shield=resource==='item/shield';
    const swing=hand===side&&attacking,used=!swing&&side===use?.side;
    const grip=a.hands[side];
    const anim=swing?'swing':!used?'ready':shield||use.name==='guard'?'guard':
     ['eat','drink','horn','scope','trident'].includes(use.name)?'lift':'reach';
    const frame=swing?Math.round((s.attack+.5)*100/6):used?Math.min(100,(s.useTicks||1)*24):50;
    const width=C.itemAxis(resource)?450:P.image(resource)?487:435;
    const d={...C.povDefaults,width,
     angle:0,flip:false,opacity:100,resource,povSkin:a.skin,povSlim:!!a.slim,povOuter:!!a.outer,
     povSleeve:preferences.sleeve||resource==='none',povSide:side,povPose:anim,povFrame:frame,povGlint:!!grip.glint,povGem:!!grip.amethyst3d,
     povTint:grip.tint||C.povDefaults.povTint,povBlade:grip.profileWidth||100};
    if(side===P.mainHand&&!swing&&!used)warmBlock(d,lamp);
    const pilot=C.cameraGrip(d,used,swing,s.useTicks||1);
    if(used&&(use.name==='bow'||use.name==='charge')){
     const stage=C.motion.bowTexture(a,side,resource);
     if(stage!==resource&&C.tex(stage))d.povDraw=stage;
    }
    g.setTransform(fit,0,0,fit,left?0:w-1280*fit,h-720*fit);
    C.paintPov(g,d,1,lamp,true,pilot);
   }
  }
  const bob=s.stride*(s.crouch?.45:1);
  const x=(bob*Math.sin(s.phase*Math.PI/180)*1.1).toFixed(2);
  const y=(bob*Math.abs(Math.cos(s.phase*Math.PI/180))*1.2).toFixed(2);
  const transform='translate('+x+'%,'+y+'%)';
  if(layer.style.transform!==transform)layer.style.transform=transform;
 }
 function showItems(reset=true){
  if(reset){start=0;grid.scrollTop=0;grid.replaceChildren()}
  if(!catalog){
   const hot=['stone','oak_planks','glass','lever','redstone_wire','redstone_lamp','sticky_piston','piston','cobweb','torch',
    'redstone_torch','redstone_block','repeater','comparator','slime_block','oak_door','oak_trapdoor','oak_fence_gate','oak_stairs','water'];
   const blocks=new Set([...hot,...C.buildField.materials()].filter(n=>C.blockStates.available(n)&&!C.blockStates.technical(n)).map(P.blockKey));
   const tools=['none',...defaults,...C.defaultItems.map(k=>'item/'+k),...C.paletteItems];
   catalog=Array.from(new Set([...tools.slice(0,10),...hot.map(P.blockKey),...tools,...blocks]))
    .filter(k=>blocks.has(k)||ready(k)||C.texSrc(k))
    .map(key=>{
     const fx=P.itemEffect(key);
     const extra=fx?' 附魔 enchant fumo '+fx.label+' '+Object.values(fx.options).slice(1).join(' '):'';
     return {key,name:itemName(key),kind:blocks.has(key)?'blocks':'tools',fx:!!fx,
      term:C.searchTerms(key==='none'?'空手':C.resourceName(key),key+' '+itemName(key)+extra,key.split('/').pop())};
    });
  }
  const base=filter==='all'?catalog:catalog.filter(row=>filter==='fx'?row.fx:row.kind===filter);
  const items=C.findEntries(base,search.value.trim(),r=>r.term);
  for(const {key,name} of items.slice(start,start+54)){
   const b=document.createElement('button');
   b.type='button';b.dataset.gear=key;b.title=name;
   b.setAttribute('aria-label',name);
   if(key==='none')b.textContent='×';else b.append(icon(key));
   b.setAttribute('aria-pressed',String((q.actor[selectedHand]||'none')===key));
   grid.append(b);start++;
  }
  el('empty-gear').hidden=!!items.length;
 }
 function selectHand(hand){
  job++;selectedHand=hand;
  const current=q.actor[hand]||'none';
  for(const b of el('hand-tabs').querySelectorAll('[data-pt-hand]')){
   const side=b.dataset.ptHand,key=q.actor[side]||'none';
   const physical=side==='left'?t('左手','Left'):t('右手','Right');
   const label=physical+' · '+(side===P.offHand?t('副手','Offhand'):t('主手 ','Main · ')+(belt().index+1));
   b.setAttribute('aria-pressed',String(hand===side));
   b.querySelector('span').replaceChildren(key==='none'?'–':icon(key));
   b.querySelector('strong').textContent=itemName(key);
   b.querySelector('small').textContent=label;
   b.title=label+' · '+itemName(key);
   b.setAttribute('aria-label',b.title);
  }
  el('clear-hand').disabled=current==='none';
  const pane=el('enchant'),select=el('hand-effect'),fx=P.itemEffect(current);
  pane.hidden=!fx;
  if(fx){
   pane.querySelector('label').replaceChildren(icon(fx.options.totem?current:fx.options.flame?'item/tipped_arrow':book),fx.label);
   select.replaceChildren(...Object.entries(fx.options).map(([k,name])=>new Option(name,k)));
   select.value=P.handEffect(q.actor,hand);
   pane.querySelector('small').textContent=fx.hint;
  }
  for(const b of grid.querySelectorAll('[data-gear]'))b.setAttribute('aria-pressed',String(b.dataset.gear===current));
 }
 function close(){
  if(picker.hidden)return;
  job++;picker.hidden=true;focus();
  if(returnToPlay)resume();
 }
 function open(effectsOnly=false){
  if(q.actor.uid){notice(t('请先定格，再调整生物姿势。','Freeze to pose this mob.'));return}
  job++;returnToPlay=!q.locked;
  review();picker.hidden=false;
  el('slot-title').textContent=t('物品栏','Inventory');
  filter=effectsOnly?'fx':'all';
  for(const b of el('filter').children)b.setAttribute('aria-pressed',String(b.dataset.ptFilter===filter));
  const side=effectsOnly&&!P.itemEffect(q.actor[P.mainHand])&&P.itemEffect(q.actor[P.offHand])?P.offHand:P.mainHand;
  selectHand(side);
  search.value='';showItems();
  if(effectsOnly&&P.itemEffect(q.actor[side]))el('hand-effect').focus();
  else search.focus();
 }
 function choose(button,hand=selectedHand){
  const token=++job;
  const key=button?.dataset.gear;
  if(!key)return;
  if(!ready(key)){
   C.prepareItems([key]).then(()=>{
    if(token!==job||!button.isConnected||picker.hidden)return;
    if(ready(key))choose(button,hand);
    else notice(t('当前材质包没有这件物品','Item unavailable in this pack'));
   }).catch(()=>notice(t('无法读取物品','Could not load item')));
   return;
  }
  change(hand===P.offHand?'offhand':belt().index,key);
  if(P.itemEffect(key)){selectHand(hand);el('hand-effect').focus()}else close();
 }
 async function pick(){
  if(q.actor.uid)return;
  const hit=q.world.aim(true),name=hit?.material&&C.blockStates.base(hit.material);
  if(!name||!C.blockStates.available(name)||C.blockStates.technical(name)){
   notice(t('请对准可取样的方块','Aim at a placeable block'));return;
  }
  const item=P.blockKey(name),b=belt(),slot=b.index,id=q.selected,token=++job;
  try{
   if(!ready(item))await C.prepareItems([item]);
   if(job!==token||q.selected!==id||q.locked||b.index!==slot||!bar.isConnected)return;
   if(!ready(item))throw Error('missing hand item');
   const existing=b.items.indexOf(item);
   change(existing>=0?existing:slot,item);
  }catch{notice(t('这个方块暂时不能取样','Cannot pick this block'))}
 }
 on(el('filter'),'click',e=>{
  const choice=e.target.closest('[data-pt-filter]');if(!choice)return;
  filter=choice.dataset.ptFilter;
  for(const el of choice.parentElement.children)el.setAttribute('aria-pressed',String(el===choice));
  showItems();search.focus();
 });
 on(el('hand-effect'),'change',e=>{
  q.effects.assign(selectedHand,e.target.value);refresh();selectHand(selectedHand);
 });
 on(el('dismiss-gear'),'click',close);
 on(el('gear-out'),'click',close);
 on(el('hand-tabs'),'click',e=>{
  const b=e.target.closest('[data-pt-hand]');
  if(b){selectHand(b.dataset.ptHand);search.focus()}
 });
 on(el('clear-hand'),'click',()=>{
  change(selectedHand===P.offHand?'offhand':belt().index,'none');close();
 });
 on(grid,'contextmenu',e=>{
  e.preventDefault();e.stopPropagation();choose(e.target.closest('[data-gear]'),P.offHand);
 });
 on(grid,'click',e=>choose(e.target.closest('[data-gear]')));
 on(search,'input',()=>showItems());
 on(grid,'scroll',()=>{if(grid.scrollTop+grid.clientHeight>grid.scrollHeight-55)showItems(false)});
 return {slots,pick,draw,setSlot,scroll,open,close,dispose(){resize.disconnect();job++;warmJob++;clearTimeout(loadTimer);warmLane?.close()},chooseFirst:()=>choose(grid.querySelector('button')),get opened(){return !picker.hidden}};
};
})();
