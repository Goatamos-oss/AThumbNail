/* Owner-only view. The API rechecks the active session on every request. */
const {el,link,icon,tr:t,read,avatar,kindName}=window.athShelf;
const wrap=(tag,cls,...nodes)=>{
 const out=el(tag,cls);out.append(...nodes.filter(v=>v!=null));return out;
};
const box=(cls,...children)=>wrap('div',cls,...children);
const small=text=>el('span','dev-note',text);
const pill=(text,cls='')=>el('span','dev-pill '+cls,text);
const number=n=>Number(n).toLocaleString('en-US');
const date=(seconds,fmt='stamp')=>{
 const s=new Date((seconds+8*3600)*1000).toISOString();
 return fmt==='time'?s.slice(11,19):fmt==='short'?s.slice(5,10).replace('-','/'):s.slice(0,16).replace('T',' ');
};
function button(label,fn,glyph){
 const b=wrap('button','dev-button',glyph?icon(glyph):null,el('span','',label));
 b.type='button';b.onclick=fn;return b;
}
function select(label,values,current){
 const s=el('select');s.setAttribute('aria-label',label);
 for(const [key,value] of Object.entries(values)){
  const opt=el('option','',value);opt.value=key;s.append(opt);
 }
 s.value=current;return s;
}
function glyph(name){
 const paths={
  overview:'M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z',
  posts:'M4 4h16v16H4z M4 16l5-5 5 5 2-2 4 4 M16 8.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  health:'M2 12h5l3-9 4 18 3-9h5',
  reload:'M20 10a8 8 0 1 0-1 7 M20 4v6h-6',
  arrow:'M5 12h14 M13 6l6 6-6 6'
 };
 if(!paths[name])return icon(({accounts:'users',reviewers:'badge',reports:'flag'})[name]||name);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
function navLink(label,to,symbol){
 const a=link(null,to);a.append(glyph(symbol),el('span','',label));return a;
}
function person(u){
 return box('dev-person',avatar(u),box('',el('strong','',u.name),small('@'+u.login)));
}
const provider=u=>u.id<0?pill(t('邮箱','Email'),'aqua'):pill('GitHub','lilac');
function card(title,right,...children){
 return wrap('section','dev-card',box('dev-card-title',el('h2','',title),right),...children);
}
function stat(title,value,detail,to,symbol){
 const s=to?link(null,to,'dev-stat'):box('dev-stat');
 s.append(box('dev-stat-label',el('span','',title),glyph(symbol)),el('strong','',value),small(detail));return s;
}
async function traffic(){
 try{
  const r=await fetch('../api/users',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(3500)});
  if(!r.ok)return null;
  const data=await r.json();
  if(data.minutes===30&&[data.web,data.desktop,data.active].every(v=>Number.isInteger(v)&&v>=0)&&data.web+data.desktop===data.active)return data;
 }catch{}
 return null;
}
function chart(rows,series,title){
 const svg=(kind,attrs)=>{
  const shape=document.createElementNS('http://www.w3.org/2000/svg',kind);
  for(const [key,value] of Object.entries(attrs))shape.setAttribute(key,value);
  return shape;
 };
 const peak=Math.max(1,...series.flatMap(([k])=>rows.map(r=>r[k])));
 const step=Math.max(1,Math.ceil(peak/4)),max=step*4;
 const plot=box('dev-plot'),lines=svg('svg',{viewBox:'0 0 600 156',preserveAspectRatio:'none','aria-hidden':true});
 const x=i=>600*i/(rows.length-1),y=v=>154-v/max*148;
 for(let i=0;i<=4;i++){
  const tick=el('span','dev-y',number(i*step));tick.style.top=y(i*step)/1.56+'%';plot.append(tick);
  lines.append(svg('path',{d:'M0 '+y(i*step)+'H600',class:'dev-grid-line'}));
 }
 const labels=box('dev-legend');
 for(const [key,label,color] of series){
  const points=rows.map((v,i)=>x(i)+','+y(v[key])).join(' ');
  lines.append(svg('polygon',{points:'0,154 '+points+' 600,154',fill:color,opacity:'.08'}),
   svg('polyline',{points,fill:'none',stroke:color,'stroke-linejoin':'round','stroke-width':2.3,'vector-effect':'non-scaling-stroke'}));
  if(rows.length===7)rows.forEach((r,i)=>lines.append(svg('circle',{cx:x(i),cy:y(r[key]),r:3.7,fill:color})));
  const legend=wrap('span','',label,el('b','',number(rows.reduce((v,r)=>v+r[key],0))));
  legend.style.setProperty('--dot',color);labels.append(legend);
 }
 const cursor=box('dev-guide'),tip=box('dev-tip');cursor.hidden=tip.hidden=true;
 plot.append(lines,cursor,tip);plot.tabIndex=0;plot.setAttribute('role','slider');
 plot.setAttribute('aria-label',title);plot.setAttribute('aria-valuemin','1');plot.setAttribute('aria-valuemax',rows.length);
 let index=rows.length-1;
 function highlight(i,visible=true){
  index=Math.max(0,Math.min(i,rows.length-1));
  const r=rows[index],text=series.map(([key,label])=>label+' '+r[key]);
  plot.setAttribute('aria-valuenow',index+1);plot.setAttribute('aria-valuetext',[date(r.time,'short'),...text].join(' · '));
  tip.replaceChildren(el('strong','',date(r.time,'short')),...text.map(v=>el('span','',v)));
  cursor.style.left=tip.style.left=x(index)/6+'%';tip.classList.toggle('leftwards',index>=(rows.length-1)/2);
  cursor.hidden=tip.hidden=!visible;
 }
 highlight(index,false);
 const seek=e=>{const r=plot.getBoundingClientRect();highlight(Math.round((e.clientX-r.left)/r.width*(rows.length-1)))};
 plot.onpointermove=plot.onpointerdown=seek;
 plot.onfocus=()=>highlight(index);plot.onblur=plot.onpointerleave=()=>highlight(index,false);
 plot.onkeydown=e=>{
  const next={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:rows.length-1};
  if(Object.hasOwn(next,e.key)){e.preventDefault();highlight(next[e.key])}
 };
 const axis=box('dev-axis');
 for(let i=0;i<=4;i++)axis.append(el('span','',date(rows[Math.round(i*(rows.length-1)/4)].time,'short')));
 return card(title,labels,box('dev-chart',plot,axis));
}
function overview(data,usage){
 const v=data.totals,out=document.createDocumentFragment();
 const metrics=box('dev-metrics',
  stat(t('注册账号','Accounts'),number(v.accounts),t('邮箱 ','Email ')+v.email+'  ·  GitHub '+(v.accounts-v.email),'#admin/accounts','accounts'),
  stat(t('今日新增','New today'),'+'+v.today,t('本周 ','Week ')+v.week+t('  ·  本月 ','  ·  Month ')+v.month,'#admin/accounts','plus'),
  stat(t('公开作品','Published'),number(v.published),t('精选 ','Featured ')+v.featured+t('  ·  共享工程 ','  ·  Projects ')+v.projects,'#admin/posts','posts'),
  stat(t('近 30 分钟活跃设备','Active devices · 30m'),usage?number(usage.active):'—',
   usage?t('网页端 ','Web ')+usage.web+t('  ·  桌面端 ','  ·  Desktop ')+usage.desktop:t('暂无统计','Unavailable'),'#admin/health','health'));
 const charts=box('dev-grid',
  chart(data.trend,[['joined',t('新增','New'),'#ff666e']],t('每日注册','Daily registrations')),
  chart(data.trend,[['published',t('发布','Posts'),'#65d9c1'],['comments',t('评论','Comments'),'#aa9cff']],t('每日社区活动','Daily activity')));
 const tasks=box('dev-tasks');
 for(const [label,count,to,symbol] of [
  [t('待审作品','Submissions'),v.pending,'#review','posts'],[t('工程补传','Project updates'),v.attachment,'#review','layers'],
  [t('作品举报','Post reports'),v.postFlags,'#reports','flag'],[t('评论举报','Comment reports'),v.commentFlags,'#reports','edit']]){
  const a=navLink(label,to,symbol);a.append(el('b',count?'dev-alert':'',count),icon('next'));tasks.append(a);
 }
 const recent=box('dev-recent');
 for(const u of data.newest){
  recent.append(box('dev-recent-row',person(u),provider(u),small(date(u.joined))));
 }
 if(!data.newest.length)recent.append(small(t('暂无账号','No accounts yet')));
 out.append(metrics,charts,box('dev-grid',card(t('最新注册','Newest accounts'),link(t('查看全部','View all'),'#admin/accounts'),recent),
  card(t('审核待办','Moderation'),pill(t('共 ','Total ')+(v.pending+v.attachment+v.postFlags+v.commentFlags),'warm'),tasks)),
  small(t('按北京时间统计。发布和评论趋势仅包含当前可见的内容，活跃设备为网页和桌面端统计之和。','Beijing time. Daily activity includes currently visible posts and comments. Devices combine web and desktop counts.')));
 return out;
}
function health(data,usage){
 const services=box('dev-tasks');
 for(const [name,ok,label] of [
  [t('社区 API','Community API'),true,t('可访问','Reachable')],[t('账号数据库','Accounts database'),true,t('可读取','Readable')],
  [t('GitHub 登录','GitHub sign-in'),data.github],[t('邮箱验证码','Email codes'),data.mail],
  [t('活跃设备统计','Device counts'),!!usage,t('可访问','Reachable')]]){
  services.append(box('dev-service',el('span','',name),pill(ok?(label||t('已配置','Configured')):t('不可用','Unavailable'),ok?'aqua':'warm')));
 }
 const budget=box('dev-budget');
 for(const [label,count,limit] of [[t('近 1 小时','Last hour'),data.hour,data.hourLimit],[t('近 24 小时','Last 24 hours'),data.day,data.dayLimit]]){
  const meter=el('progress');meter.max=limit;meter.value=count;meter.setAttribute('aria-label',label);
  budget.append(box('dev-service',label,el('b','',count+' / '+limit)),meter);
 }
 budget.append(small(t('统计占用发送额度的请求，包含发送失败的尝试。','These counts include unsuccessful delivery attempts.')));
 return box('dev-health',box('dev-grid',card(t('服务检查','Services'),null,services),
  card(t('验证码发送额度','Code request budgets'),null,budget,el('h3','',t('可用邮箱','Supported domains')),
    box('dev-domains',...data.domains.map(d=>pill(d))))),
  card(t('登录与设备','Sessions and devices'),null,box('dev-metrics',
    stat(t('有效登录账号','Signed-in accounts'),number(data.signedIn),t('持有未过期的会话','Unexpired sessions'),null,'accounts'),
    stat(t('网页端','Web'),usage?number(usage.web):'—',t('近 30 分钟','Last 30 minutes'),null,'world'),
    stat(t('桌面端','Desktop'),usage?number(usage.desktop):'—',t('近 30 分钟','Last 30 minutes'),null,'layers'))),
  small(t('本页仅检查配置和读取状态，不会发送测试邮件或发起第三方登录。','These checks do not send test emails or initiate third-party sign-ins.')));
}
function table(headers,rows,empty){
 if(!rows.length)return box('dev-empty',icon('search'),el('strong','',empty));
 const head=wrap('tr','',...headers.map(h=>el('th','',h))),body=el('tbody');
 for(const cells of rows){
  body.append(wrap('tr','',...cells.map((c,i)=>{const td=wrap('td','',c);td.dataset.col=headers[i];return td})));
 }
 return wrap('table','dev-table',wrap('thead','',head),body);
}
export async function dashboard({screen,ctx,view,user,heading,refresh,choose,confirmBox,write}){
 const sections={overview:t('社区总览','Overview'),accounts:t('注册账号','Accounts'),reviewers:t('审核员','Reviewers'),
  posts:t('投稿记录','Submissions'),reports:t('举报记录','Reports'),health:t('服务状态','Services')};
 if(!Object.hasOwn(sections,view))throw Object.assign(Error(),{code:'missing'});
 const isOverview=view==='overview',isHealth=view==='health',reviewers=view==='reviewers',accounts=view==='accounts'||reviewers;
 const path=reviewers?'accounts':view,filters=reviewers?{role:'reviewer'}:{};
 const nav=el('nav','dev-nav');nav.setAttribute('aria-label',t('开发者面板','Developer dashboard'));
 for(const [key,title] of Object.entries(sections)){
  const a=navLink(title,key==='overview'?'#admin':'#admin/'+key,key);
  if(key===view)a.setAttribute('aria-current','page');nav.append(a);
 }
 const logo=el('img');logo.src='../icon.svg';logo.alt='';logo.width=34;logo.height=34;
 const side=wrap('aside','dev-side',box('dev-brand',logo,box('',el('b','','AThumbNail'),el('small','','DEVELOPER'))),nav,
  box('dev-back',navLink(t('审核中心','Review queue'),'#review','check'),navLink(t('返回社区','Community'),'#featured','back')));
 const updated=small(''),tools=box('dev-tools'),status=el('div','dev-feedback'),content=box('dev-content');
 status.setAttribute('role','status');status.hidden=true;
 const toolbar=box('dev-toolbar',tools,updated);
 const lang=button(t('EN','中文'),()=>choose(document.documentElement.lang==='en'?'zh-CN':'en'),'world');
 const head=box('dev-head',box('',el('small','dev-eyebrow',t('开发者面板','Developer dashboard')),heading(sections[view])),
  box('dev-owner',lang,avatar(user),box('',el('strong','',user.name),small(t('管理员','Administrator')))));
 const main=box('dev-main',head,toolbar,status,content);
 screen.replaceChildren(side,main);document.body.classList.add('dev-open');
 let sequence=0,page=1,editing=false;
 function feedback(text,error=false){
  status.textContent=text;status.hidden=!text;status.classList.toggle('dev-alert',error);
 }
 function fail(e){
  if(!ctx.active())return;
  if(['auth','forbidden','blocked','csrf'].includes(e.code)){screen.replaceChildren();refresh();return}
  feedback(t('暂时无法加载，请刷新重试。','Could not load. Refresh to try again.'),true);
 }
 function filter(label,key,values,value){
  const control=select(label,values,value);
  control.name=key;filters[key]=value;control.onchange=()=>{filters[key]=control.value;load(1)};tools.append(control);
 }
 if(isOverview)filter(t('统计范围','Range'),'days',{'7':t('最近 7 天','Last 7 days'),'30':t('最近 30 天','Last 30 days'),'90':t('最近 90 天','Last 90 days')},'7');
 if(view==='accounts'||view==='posts'){
  const field=el('input');field.type='search';field.name='q';field.autocomplete='off';field.maxLength=64;
  field.placeholder=accounts?t('昵称、账号名或 ID','Display name, handle or ID'):t('作品标题或作者','Title or creator');
  field.setAttribute('aria-label',field.placeholder);
  const submit=el('button','',t('搜索','Search'));submit.type='submit';
  const form=wrap('form','dev-search',icon('search'),field,submit);
  form.onsubmit=e=>{e.preventDefault();filters.q=field.value.trim();load(1)};
  field.oninput=()=>{if(!field.value&&filters.q){delete filters.q;load(1)}};
  tools.append(form);
 }
 if(view==='accounts'){
  filter(t('登录方式','Provider'),'provider',{all:t('全部登录方式','All providers'),email:t('邮箱','Email'),github:'GitHub'},'all');
  filter(t('排序','Order'),'sort',{new:t('最新注册','Newest first'),old:t('最早注册','Oldest first')},'new');
 }
 if(view==='posts')filter(t('状态','State'),'state',{all:t('全部投稿','All submissions'),pending:t('待审核','In review'),published:t('已发布','Published'),featured:t('精选','Featured'),attachment:t('补传待审','Project review')},'all');
 if(view==='reports')filter(t('举报类型','Report type'),'kind',{all:t('全部举报','All reports'),post:t('作品举报','Posts'),comment:t('评论举报','Comments')},'all');
 const reload=button(t('刷新','Refresh'),()=>load(page));reload.prepend(glyph('reload'));tools.append(reload);
 async function roleChange(u,enable){
  if(editing||!ctx.active())return;
  const title=enable?t('添加审核员','Add reviewer'):t('移除审核员','Remove reviewer');
  const rights=user.selfReview?t('将可审核待审作品和本人补传的工程，能为其他作者设置或移除精选。','May review posts and their own project updates, and feature or unfeature other authors’ work.'):t('将可审核他人待审作品及调整精选。','May review submissions by others and manage featured work.');
  const text=u.name+'  @'+u.login+'  ·  ID '+u.id+'。'+(enable?rights:t('撤销后将立即失去审核权限。','Review access ends immediately.'));
  editing=true;
  try{
   if(!await confirmBox(title,text,t('确认','Confirm'))||!ctx.active())return;
   await write('admin/reviewers',{id:String(u.id),enabled:enable});
   if(!ctx.active())return;
   await load(1);
   feedback(enable?t('已添加审核员。','Reviewer added.'):t('已移除审核员。','Reviewer removed.'));
  }catch(e){fail(e)}finally{editing=false}
 }
 if(reviewers){
  const id=el('input');id.name='id';id.placeholder=t('输入完整账号 ID，保留负号','Enter the signed account ID');id.maxLength=17;
  id.required=true;id.autocomplete='off';id.setAttribute('aria-label',t('账号 ID','Account ID'));
  const submit=el('button','dev-button dev-primary',t('添加审核员','Add reviewer'));submit.type='submit';
  const form=wrap('form','dev-grant',id,submit);
  form.onsubmit=async e=>{
   e.preventDefault();
   const value=id.value.trim();
   if(!/^-?[1-9][0-9]{0,15}$/.test(value)||!Number.isSafeInteger(Number(value)))return feedback(t('请输入完整的数字 ID。','Enter a valid numeric ID.'),true);
   submit.disabled=true;feedback('');
   try{
    const info=await read('admin/accounts?id='+encodeURIComponent(value));
    const u=info.items[0];
    if(!ctx.active()||value!==id.value.trim())return;
    if(!u)return feedback(t('未找到这个账号。','Account not found.'),true);
    if(u.id===user.id||u.blocked||u.granted)return feedback(t('该账号已拥有权限或被限制。','Account is already privileged or restricted.'),true);
    await roleChange(u,true);
   }catch(e){fail(e)}finally{submit.disabled=false}
  };
  main.insertBefore(card(t('按账号 ID 授权','Assign by account ID'),link(t('查找账号','Find an account'),'#admin/accounts'),form,
   small(user.selfReview?t('审核员可通过或退回待审作品，包括自己的投稿和补传工程。只能为他人设置或移除精选。账号管理、他人的补传工程、举报处理和下架仅限管理员。','Reviewers can approve or return posts, including their own, and review their own project updates. They can only feature other creators’ work. Accounts, other creators’ project updates, reports and takedowns remain admin-only.'):t('审核员可通过、退回他人待审作品，设置或移除精选。账号数据、补传审核、举报处理及下架仍仅限管理员。','Reviewers approve or return others’ pending work and manage featured posts. Accounts, attachments, reports and takedowns remain owner-only.'))),toolbar);
 }
 function listing(r){
  const n=Math.ceil(r.total/r.size),controls=box('dev-paging');
  if(n>1){
   const prev=button(t('上一页','Previous'),()=>load(r.page-1),'back'),next=button(t('下一页','Next'),()=>load(r.page+1),'next');
   prev.disabled=r.page===1;next.disabled=r.page===n;controls.append(prev,small(r.page+' / '+n),next);
  }
  let headers,rows,caption;
  if(accounts){
   headers=[t('账号','Account'),'ID',t('登录方式','Provider'),reviewers?t('授权时间','Granted'):t('注册时间','Joined'),t('公开作品','Published'),t('角色','Role'),t('操作','Action')];
   rows=r.items.map(u=>[person(u),el('code','',u.id),provider(u),date(reviewers?u.granted:u.joined),u.published,
    u.blocked?pill(t('受限','Restricted'),'warm'):u.id===user.id?pill(t('管理员','Admin'),'warm'):u.granted?pill(t('审核员','Reviewer'),'aqua'):small(t('成员','Member')),
    reviewers?button(t('移除','Remove'),()=>roleChange(u,false)):u.blocked?'—':link(t('主页','Profile'),'#creator/'+u.id)]);
   caption=reviewers?t('移除后权限即时失效。','Revocation takes effect immediately.'):t('邮箱账号显示社区账号名。系统不保存原始邮箱地址。','Email members use community handles. Raw email addresses are not stored.');
  }else if(view==='posts'){
   headers=[t('作品','Title'),t('作者','Creator'),t('类型','Type'),t('状态','State'),t('点赞','Likes'),t('评论','Comments'),t('更新时间','Updated')];
   rows=r.items.map(p=>[link(p.title,'#post/'+p.id),p.author,kindName(p.kind),
    p.state==='pending'?pill(t('待审','Pending'),'warm'):p.attachment?pill(t('补传待审','Project review'),'warm'):p.featured?pill(t('精选','Featured'),'lilac'):pill(t('已发布','Published'),'aqua'),
    p.likes,p.comments,date(p.updated)]);
   caption=t('仅列出待审核和已公开的作品。点击标题查看详情。','Only pending and published submissions are listed.');
  }else{
   headers=[t('作品','Work'),t('类型','Type'),t('被举报内容','Reported content'),t('举报原因','Reason'),t('举报时间','Reported')];
   rows=r.items.map(r=>[link(r.title,'#post/'+r.target),r.kind==='post'?pill(t('作品','Post'),'lilac'):pill(t('评论','Comment'),'aqua'),
    box('dev-reason',el('span','',r.body||r.title),small('@'+r.login)),el('span','dev-reason',r.reason),date(r.created)]);
   caption=t('仅显示尚未处理的举报，每条举报单独计数。','Each open report counts separately.');
  }
  const empty=view==='reports'?t('暂无待处理举报','No open reports'):reviewers?t('还没有审核员','No reviewers assigned'):t('没有符合条件的记录','No matches');
  return card(sections[view]+' · '+number(r.total),view==='reports'?link(t('去处理','Moderate'),'#reports'):null,
   table(headers,rows,empty),box('dev-table-foot',small(caption),controls));
 }
 async function load(next){
  const current=++sequence;
  const query=new URLSearchParams(filters);if(!isOverview&&!isHealth)query.set('page',next);
  reload.disabled=true;content.setAttribute('aria-busy','true');feedback('');
  if(!content.childNodes.length)content.append(el('p','dev-note',t('正在读取数据…','Loading…')));
  try{
   const [result,usage]=await Promise.all([read('admin/'+path+(query.size?'?'+query:'')),isOverview||isHealth?traffic():null]);
   if(!ctx.active()||current!==sequence)return;
   page=result.page||1;
   updated.textContent=t('更新于 ','Updated ')+date(result.now,'time')+'  UTC+8';
   content.replaceChildren(isOverview?overview(result,usage):isHealth?health(result,usage):listing(result));
  }catch(e){if(current===sequence){content.replaceChildren();fail(e)}}
  finally{if(current===sequence){reload.disabled=false;content.removeAttribute('aria-busy')}}
 }
 await load(1);
}
