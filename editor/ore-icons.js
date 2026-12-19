// Compact, original 16 × 16 tool glyphs for the Ore workspace.
// Use a shared sprite so re-rendering a shelf never allocates paths per result.
(()=>{
 'use strict';
 const A=window.CoverStudio.app;
 const glyphs={
  resources:[
   ['#975425','M1 3h6v1h7v1h1v9H1z'],['#ffb348','M1 2h6v2h7v8H1z'],['#ffd779','M2 6h13v7H2z'],
   ['#fff9bb','M2 6h13v1H2z'],['#9b6228','M7 8h3v4H7z'],['#fff5b4','M7 8h3v2H7z']
  ],
  templates:[
   ['#426989','M1 2h11v2H3v8H1z'],['#85bafa','M2 1h11v2H3v8H2z'],
   ['#4b81cd','M4 4h11v10H4z'],['#add8ff','M4 4h11v8H4z'],
   ['#3062ab','M5 7h4v4H5zM10 7h4v1h-4zM10 9h3v1h-3z'],
   ['#f9fcff','M4 4h11v2H4zM5 7h2v2H5z']
  ],
  backgrounds:[
   ['#438c64','M1 6h14v6h-2v1h-3v2H6v-2H3v-1H1z'],
   ['#996040','M2 7l6 3 6-3v5l-6 3-6-3z'],['#c28c52','M2 7l6 3v5l-6-3z'],
   ['#429054','M8 7l7-3v4l-7 4z'],['#78c858','M1 4l7 3v5L1 8z'],
   ['#b2e873','M8 1l7 3-7 4-7-4z'],['#77bd52','M6 3h3v1H6zM9 5h2v1H9z'],['#e3ffac','M4 4h2v1H4z']
  ],
  actors:[
   ['#276775','M2 9h12v4h-3v2H5v-2H2z'],['#55d8c5','M2 9h12v2H2zM5 10h5v4H5z'],
   ['#ffbe89','M4 2h8v6H4zM2 11h2v3H2zM12 11h2v3h-2z'],
   ['#f7915f','M7 7h5v1H7zM10 3h2v4h-2zM6 8h4v2H6z'],
   ['#97432b','M4 1h8v4h-2V4H6V3H5v2H4z'],['#dc6b39','M4 1h7v2H4zM7 3h2v1H7z'],
   ['#1d3340','M5 5h1v1H5zM9 5h1v1H9z']
  ],
  elements:[
   ['#e8873b','M7 1h2v2h1v2h5v3h-2v2h-1v5h-2v-1H9v-1H7v1H6v1H4v-5H3V8H1V5h5V3h1z'],
   ['#ffce50','M7 1h2v2h1v2h5v2h-2v1h-2v2h1v3h-2v-1H9v-1H7v1H6v1H4v-3h1V8H3V7H1V5h5V3h1z'],
   ['#fff0a2','M7 2h1v4H3V5h3V4h1zM5 8h2v2H5z']
  ],
  'image-label':[
   ['#537ba9','M1 3h14v11H1z'],['#d2e9ff','M1 2h14v11H1z'],
   ['#609ce0','M2 3h12v9H2z'],['#ffdb64','M10 4h2v2h-2z'],
   ['#347c6e','M2 10h1V9h2V7h2V6h2v2h1v2h2v1h2v1H2z'],['#8bdca5','M2 11h1V9h1V8h2v1h1v2h3v1H2z']
  ],
  'open-looks':[
   ['#895aa5','M2 3h12v4h-2V6H9v7h2v2H5v-2h2V6H4v1H2z'],
   ['#deb2ff','M2 2h12v4h-2V5H9v7h2v2H5v-2h2V5H4v1H2z'],
   ['#f8e8ff','M2 2h12v1H2zM7 5h1v5H7z']
  ],
  'bg-tones':[
   ['#ec726c','M6 2h4v1h2v5H4V3h2z'],['#ffb5ad','M6 2h4v1H6zM4 4h2v3H4z'],
   ['#5db9ff','M2 7h6v7H3v-1H1V8h1z'],['#ffd064','M8 7h6v1h1v5h-2v1H8z'],
   ['#e6affc','M4 7h4v3H5V9H4z'],['#fee8ac','M8 7h4v2h-1v1H8z'],
   ['#68d7ad','M6 10h4v3H9v1H7v-1H6z'],['#fafffb','M7 8h2v2H7z']
  ],
  'pixel-open':[
   ['#b66339','M9 2h4v1h1v1h1v3h-2v2h-2v2H9v2H7v1H2v-4h1V8h2V6h2V4h2z'],
   ['#f5b459','M8 4h3v1h1v2h-2v2H8v2H6V9H4V8h1V7h1V6h1V5h1z'],
   ['#e77975','M11 1h2v1h1v1h1v2h-1v1h-1V5h-1V4h-1V3h-1V2h1z'],
   ['#ffdfac','M2 10h2V9h1v2h1v1H5v1H2zM5 8h1V7h1V6h1V5h1V4h1v2H9v1H8v1H7v1H5z'],
   ['#f6fbff','M9 2h1v1h1v1h1v1h1v1h-1v1h-1V6h-1V5H9V4H8V3h1zM1 14h1v1H1z']
  ]
 };
 const sprite=document.createElementNS('http://www.w3.org/2000/svg','svg');
 sprite.id='ore-symbols';sprite.setAttribute('aria-hidden','true');
 sprite.innerHTML=Object.entries(glyphs).map(([key,parts])=>`<symbol id="tool-${key}" viewBox="0 0 16 16">${parts.map(([fill,d])=>`<path fill="${fill}" d="${d}"/>`).join('')}</symbol>`).join('');
 document.body.append(sprite);
 A.oreIcon=key=>Object.hasOwn(glyphs,key)?`<svg aria-hidden="true" class="ore-glyph" viewBox="0 0 16 16"><use href="#tool-${key}"/></svg>`:'';
 for(const button of document.querySelectorAll('.ore-rail button'))button.insertAdjacentHTML('afterbegin',A.oreIcon(button.dataset.action));
})();
