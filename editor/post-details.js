/* Public metadata comes from the work. Review history is never in the feed. */
(()=>{
'use strict';
const local=(zh,en)=>document.documentElement.lang==='en'?en:zh;
const iso=n=>Number.isSafeInteger(n)&&n>0&&n<253402300800?new Date(n*1000):null;
function clock(n){
 const d=iso(n);
 if(!d)return local('未记录','Not recorded');
 // The public site and native editor should agree even outside China.
 return new Date(+d+28800000).toISOString().slice(0,19).replace('T',' ');
}
function make(tag,cls,text){
 const el=document.createElement(tag);el.className=cls;
 if(text)el.textContent=text;
 return el;
}
window.athPostDetails=(post,user,read)=>{
 if(post.example)return null;
 const published=post.state==='published',staff=user?.reviewDetails===true&&!user.blocked&&(user.official===true||user.reviewer===true);
 if(!published&&!(staff&&post.state==='pending'))return null;
 const box=make('div','post-moment');
 if(published&&iso(post.published)){
  const time=make('time','post-published',local('发布于 ','Published ')+clock(post.published)+local('  北京时间','  UTC+8'));
  time.dateTime=iso(post.published).toISOString();box.append(time);
 }
 if(!staff||!read||!Number.isSafeInteger(post.id))return box.childElementCount?box:null;
 const disclosure=make('details','post-review'),body=make('div','review-facts');
 body.setAttribute('aria-live','polite');
 disclosure.append(make('summary','',local('详情…','Details…')),body);
 box.append(disclosure);
 let epoch=0;
 async function refresh(){
  const turn=++epoch;
  body.replaceChildren();
  if(!disclosure.open||!box.isConnected)return;
  body.textContent=local('正在读取…','Loading…');
  try{
   const r=await read('posts/'+post.id+'/review');
   if(!box.isConnected||!disclosure.open||turn!==epoch)return;
   const facts=[
    [local('审核员','Reviewer'),r.reviewer||(r.approved?local('未记录','Not recorded'):local('待审核','Pending'))],
    [local('上传时间','Uploaded'),clock(r.uploaded)],
    [local('审核通过时间','Approved'),r.approved?clock(r.approved):'—']
   ];
   const list=make('dl','');
   for(const [label,value] of facts)list.append(make('dt','',label),make('dd','',value));
   body.replaceChildren(list);
  }catch(e){
   if(turn!==epoch||!box.isConnected)return;
   body.textContent=[401,403].includes(e.status)?local('无权查看','Access denied'):local('暂时无法读取审核记录','Review details unavailable');
  }
 }
 disclosure.ontoggle=refresh;
 return box;
};
function clear(){
 for(const d of document.querySelectorAll('.post-review[open]')){d.open=false;d.querySelector('.review-facts')?.replaceChildren()}
}
window.addEventListener('pagehide',clear);
window.addEventListener('ath-access-paused',clear);
})();
