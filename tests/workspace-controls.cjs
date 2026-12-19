'use strict';
// Navigate the visible UI, including the overflow menus on the new layouts.
// Compatibility tests can use the same helpers on a restored classic layout.
async function reveal(page,target){
 if(await page.isVisible(target))return;
 const trigger={
  '#world-output':'#space-output-opts','#match-light':'#space-output-opts',
  '#preview-backend':'#desk-keys','#preview-quality':'#desk-keys','#light-keys':'#desk-keys','#flight-config':'#desk-keys',
  '#space-trace-tool':'#space-extra','#space-grid':'#space-extra',
  '#cover-lens':'#desk-effects','#cover-weather':'#desk-effects',
  '#reframe':'#desk-extra','#mini':'#desk-extra',
  '#appearance':'#desk-more','#change-language':'#desk-more','#advanced':'#desk-more'
 }[target];
 if(!trigger)throw Error('No workspace menu registered for '+target);
 await page.click(trigger);
 await page.waitForSelector(target,{state:'visible'});
}
async function choose(page,target,value){
 await reveal(page,target);
 await page.selectOption(target,value);
 const popup=page.locator('.desk-pop:visible').filter({has:page.locator(target)});
 if(await popup.count())await page.keyboard.press('Escape');
}
async function tool(page,target){
 await reveal(page,target);
 await page.click(target);
}
async function action(page,key){
 const target='[data-action="'+key+'"]:visible';
 if(!await page.isVisible(target)){
  if(['advanced','new-document','appearance','change-language'].includes(key))await page.click('#desk-more');
  if(['vault','workshop','ideas','pack'].includes(key))await page.click('#steps [data-val=resources]');
  if(key==='pose-studio')await page.click('#properties [data-action=player-view][data-val=pose]');
  if(key==='skin'){
   await page.click('#properties [data-action=player-view][data-val=appearance]');
   if(!await page.isVisible(target))await page.click('#properties details:has([data-action=skin])>summary');
  }
 }
 return page.locator(target).first().click();
}
module.exports={reveal,tool,choose,action};
