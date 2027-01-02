/* Shared PC-first community home. Page URLs remain ordinary links on the
   website. Desktop opens the local editor in place and never sends its draft. */
(()=>{
'use strict';
const css=`
:host{display:block;width:100%;height:100%;font:14px/1.5 "Segoe UI Variable","Microsoft YaHei UI","PingFang SC",system-ui,sans-serif;text-align:left;letter-spacing:normal;text-shadow:none;-webkit-user-select:none;user-select:none}
input,textarea,[contenteditable]:not([contenteditable=false]),.qq .number,.news-note,.mail-copy em,.help-more p,.author-header p,code,pre{-webkit-user-select:text;user-select:text}
img:not([draggable=true]),a:not([draggable=true]){-webkit-user-drag:none}
*{box-sizing:border-box}
[hidden]{display:none!important}
a,button,input{border:none;outline:none;text-decoration:none;background:none;color:inherit;font:inherit;line-height:1.4;padding:0;box-shadow:none;letter-spacing:inherit;margin:0}
button,a{display:inline-flex;justify-content:center;align-items:center;gap:8px;cursor:pointer;border-radius:9px;transition:color .14s,background-color .14s,box-shadow .16s,transform .16s;user-select:none}
button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
svg{width:19px;height:19px;flex-shrink:0;vertical-align:middle}
h1,h2,h3,p{padding:0;margin:0}
h1,h2,h3,b,strong{font-weight:680}
h1{font-size:26px;line-height:1.25;overflow-wrap:anywhere}
h1 span{color:var(--muted);font-weight:500;font-size:20px}
h2{font-size:20px;letter-spacing:-.45px;line-height:1.4}
.wrap{--bg:#f8f7f3;--panel:#fffefa;--ink:#25241f;--muted:#6a6660;--rule:#e3e0d8;--tint:#fff1cf;--active:#93510a;--accent:#ffc654;--on:#291d10;--focus:#b06410;--card:#fcfaf6;--wash:#f2efe9;--nav:#fffefa;--shade:#422c1612;--rail:208px;--gap:21px;display:grid;grid-template-columns:var(--rail) minmax(0,1fr);height:100vh;height:100dvh;color:var(--ink);color-scheme:light;background:var(--bg);isolation:isolate}
.dark{--bg:#17171a;--panel:#222226;--ink:#f6f3ec;--muted:#b1aead;--rule:#38383d;--tint:#3a3123;--active:#ffd57e;--accent:#ffca60;--on:#271a0b;--focus:#ffc254;--card:#2b2b30;--wash:#303034;--nav:#1e1e21;--shade:#0002;color-scheme:dark}
aside{display:flex;flex-direction:column;gap:20px;min-width:0;height:100%;padding:0 16px 18px;background:var(--nav);border-right:1px solid var(--rule);overflow:auto;scrollbar-width:thin}
.brand{justify-content:flex-start;gap:9px;min-height:74px;color:var(--ink);padding:0 6px;font-size:19px;letter-spacing:-.9px}
.brand b{font-weight:800}
.brand span{color:inherit}
.create,.primary{border-radius:11px;color:var(--on);font-size:15px;font-weight:680;min-height:44px;background:var(--accent);padding:0 17px;box-shadow:0 3px 6px var(--shade)}
.create{height:46px;gap:8px;font-size:16px;flex-shrink:0}
.create svg{width:22px;height:22px;stroke-width:2.2}
.primary:hover,.create:hover{filter:brightness(1.08);box-shadow:0 5px 13px var(--shade);transform:translateY(-1px)}
nav,#side-private,.foot{display:flex;flex-direction:column;gap:4px}
aside hr{margin:13px 8px 11px;border:0;height:1px;background:var(--rule)}
aside small{display:block;color:var(--muted);font-size:12px;margin:0 13px 6px}
.side-link{position:relative;display:flex;align-items:center;justify-content:flex-start;gap:13px;padding:0 13px;height:43px;font-size:15px;font-weight:550;white-space:nowrap}
.side-link svg{width:20px;height:20px}
.side-link:not([aria-current]):hover,.ib:hover,.back:hover,.me:hover,.signin:hover,.more:hover,.filters button:hover,.outline:hover{background:var(--wash);color:var(--active)}
.side-link[aria-current]{color:var(--active);background:var(--tint);font-weight:700}
.side-link[aria-current] svg{stroke-width:2.25}
.toolnav svg{stroke:var(--active);fill:var(--tint)}
.foot{margin-top:auto;gap:2px}
.foot .side-link{height:36px;color:var(--muted);font-size:14px}
.foot svg{width:18px;height:18px}
.foot small{margin-top:9px;letter-spacing:.3px}
.workspace{min-width:0;overflow:auto;overscroll-behavior:contain;scrollbar-color:var(--rule) transparent;scrollbar-width:thin}
.bar{position:sticky;top:0;background:var(--bg);z-index:4}
main,.toolbar{max-width:1536px;margin:0 auto;padding:0 clamp(24px,3vw,54px)}
main{padding-bottom:64px;outline:none}
.toolbar,#account,.finder,.by,.title,.detailmeta,.tail,.filter,.filters{display:flex;align-items:center;gap:12px}
.toolbar{height:86px;gap:12px}
.toolbar .back{padding:0 14px;height:38px;border:1px solid var(--rule);font-size:14px;font-weight:560}
.toolbar .back svg,.toolbar .bell svg{width:20px;height:20px}
.finder{height:42px;width:min(43vw,520px);max-width:100%;min-width:0;border:1px solid var(--rule);border-radius:12px;background:var(--panel);color:var(--muted);padding:0 12px 0 15px;margin-right:auto;gap:10px;transition:border-color .15s,box-shadow .15s}
.finder:focus-within{border-color:var(--active);box-shadow:0 0 0 3px var(--tint)}
.finder:focus-within kbd{visibility:hidden}
.finder input{color:var(--ink);outline:none!important;min-width:0;flex:1;height:100%}
.finder input::placeholder{color:var(--muted)}
kbd{font:500 12px/1.4 system-ui;padding:2px 6px;background:var(--bg);border-radius:5px;border:1px solid var(--rule);white-space:nowrap}
#account{gap:12px;position:relative}
.review-queue{display:inline-flex;align-items:center;gap:7px;white-space:nowrap;padding:6px 11px;min-height:36px;border-radius:10px;background:var(--tint);color:var(--active);font-size:14px;font-weight:650}
.review-queue b{font-variant-numeric:tabular-nums}
.review-queue svg{width:16px;height:16px}
.review-queue:hover{box-shadow:inset 0 0 0 1px currentColor}
@media(max-width:720px){.review-queue{min-height:32px;gap:4px;padding:4px 7px}.review-queue span{display:none}}
.ib{width:38px;height:38px;flex:none;font-size:13px;font-weight:600;color:var(--muted)}
.bell{position:relative;color:var(--ink)}
.bell i{position:absolute;width:10px;height:10px;right:6px;top:6px;background:#ff7858;border:2px solid var(--bg);border-radius:100%}
.account-details{position:relative;min-width:0}
.account-details::before{content:"";position:absolute;left:-7px;height:21px;top:50%;translate:0 -50%;border-left:1px solid var(--rule)}
.me,.signin,.back{display:inline-flex;align-items:center;gap:9px;padding:5px 9px;height:40px;font-weight:600;white-space:nowrap;cursor:pointer}
.me{list-style:none;border-radius:9px;vertical-align:middle}
.me::-webkit-details-marker{display:none}
.me:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.me .handle{max-width:124px;text-overflow:ellipsis;overflow:hidden;font-size:14px}
.me .avatar{width:30px;height:30px;font-size:14px}
.me svg{width:15px;height:15px;color:var(--muted);transform:rotate(90deg)}
.account-details[open] .me{background:var(--wash)}
.account-details[open] .me svg{transform:rotate(-90deg)}
.profile-links{display:grid;gap:2px;position:absolute;right:0;top:calc(100% + 8px);width:194px;padding:6px;border-radius:13px;border:1px solid var(--rule);background:var(--panel);box-shadow:0 16px 40px #0002,0 4px 10px var(--shade);animation:appear .14s ease-out}
.profile-links a,.profile-links button{justify-content:flex-start;padding:10px 12px;gap:12px;font-size:14px}
.profile-links a:hover,.profile-links button:hover{background:var(--wash);color:var(--active)}
.profile-links hr{margin:3px 6px;border:0;border-top:1px solid var(--rule)}
.profile-links .sign-out{color:var(--muted)}
.profile-links .notifications{display:none}
.signin,.outline{padding:8px 15px;border:1px solid var(--rule);background:var(--panel);white-space:nowrap;font-weight:600}
.signin{color:var(--active)}
.lead{display:grid;grid-template-columns:minmax(0,1.77fr) minmax(330px,1fr);gap:var(--gap);align-items:stretch}
#spot,.start,.lead>.placeholder{border-radius:18px;overflow:hidden;position:relative}
#spot{color:#fff;background:#10233b;min-width:0;min-height:264px;aspect-ratio:16/9;width:100%;height:100%;container-type:inline-size;isolation:isolate;--pad:clamp(20px,5cqw,48px)}
#spot .scene-art,#spot .veil{position:absolute;inset:0;height:100%;width:100%;object-fit:cover;pointer-events:none}
#spot .scene-art{object-position:72% 50%}
#spot .veil{background:linear-gradient(90deg,#171621f7,#171a2cc9 34%,#131b3629 71%,transparent),linear-gradient(0deg,#161321aa,transparent 65%)}
#spot .news-body{height:100%;position:absolute;inset:0;animation:appear .24s ease-out}
#spot .news-tabs{position:absolute;z-index:1;display:inline-flex;left:var(--pad);top:clamp(16px,4.5cqw,42px);gap:clamp(16px,3.6cqw,34px)}
.news-tabs button{color:#d4e1ea;font-size:clamp(13px,2.15cqw,17px);font-weight:530;position:relative;padding:2px 0 8px;gap:6px;border-radius:0}
.news-tabs button[aria-pressed=true]{color:white;font-weight:710}
.news-tabs button[aria-pressed=true]::after{position:absolute;inset:auto 0 0;content:'';height:3px;border-radius:6px;background:#ffca60}
.news-tabs button:hover{color:#ffe0a1}
.news-tabs svg{height:1.18em;width:1.18em}
#spot .story{position:absolute;left:var(--pad);right:var(--pad);top:52%;transform:translateY(-50%);pointer-events:none}
.story .issue{display:inline-flex;align-items:center;font-size:clamp(12px,1.95cqw,16px);font-weight:680;color:#ffdb92;letter-spacing:.6px;gap:8px}
.story .issue:before{content:'';width:17px;height:2px;background:currentColor}
.story h2{color:#fff;font-size:clamp(24px,5.8cqw,52px);line-height:1.23;font-weight:780;letter-spacing:-.035em;margin:1.5cqw 0 1.7cqw;overflow-wrap:anywhere}
.story p{color:#dfedf4;font-size:clamp(13px,2.35cqw,20px);line-height:1.6;max-width:72%;text-wrap:balance}
#spot .watch{position:absolute;inset:0;display:block;outline-offset:-5px;color:inherit}
.watch .story{right:52%}
.watch .story h2{font-size:clamp(20px,4.6cqw,42px)}
.watch .story p{max-width:none}
.news-action{position:absolute;left:var(--pad);bottom:var(--pad);padding:clamp(8px,1.55cqw,13px) clamp(13px,2.7cqw,23px);display:inline-flex;gap:9px;align-items:center;font-size:clamp(13px,2.1cqw,17px);font-weight:690;color:#251a0b;border-radius:9px;background:#ffce70;transition:background .15s,transform .15s}
.news-action svg{height:1.18em;width:1.18em}
.news-action:hover,.watch:hover .news-action{transform:translateY(-1px);background:#ffe0a1}
#spot .video-art{position:absolute;right:var(--pad);width:44%;top:51%;transform:translateY(-50%);aspect-ratio:16/9;background:#09182a;box-shadow:0 12px 34px #0005;border:1px solid #a6ded532;border-radius:1.7cqw;overflow:hidden}
.video-art img{width:100%;height:100%;object-fit:cover;transition:transform .28s}
.watch:hover .video-art img{transform:scale(1.04)}
.video-art time{position:absolute;right:5px;bottom:5px;border-radius:4px;padding:1px 6px;color:white;background:#000b;font-size:clamp(11px,1.9cqw,15px);font-variant-numeric:tabular-nums}
#spot .cinema{background:radial-gradient(ellipse at 75% 44%,#165866,transparent 64%),#071b2e}
#spot .pager{position:absolute;bottom:var(--pad);right:var(--pad);display:flex;align-items:center;gap:5px}
.pager .page-label{font-size:13px;font-variant-numeric:tabular-nums;color:#ebfcff;letter-spacing:1px;margin-right:6px}
.pager button{width:32px;height:32px;border-radius:50%;border:1px solid #ffffff52;background:#03192c77}
.pager button:hover{background:#ffffff22}
.pager button:first-of-type svg{transform:rotate(180deg)}
.news-note h3{font-size:16px;line-height:1.45;margin:18px 0 4px;white-space:normal}
.news-note p,.numbers p{font-size:14px;color:var(--muted);line-height:1.72}
.figures{display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
.figures>span,.qq{display:flex;gap:10px;line-height:1.5;align-items:center;padding:10px 12px;font-size:15px;white-space:nowrap}
.figures strong{margin-left:auto;font-size:16px;font-variant-numeric:tabular-nums}
.figures svg{width:18px;height:18px;color:var(--active)}
.figures .pulse{display:block;width:10px;height:10px;margin:0 4px;background:#48c798;border-radius:100%}
.qq{position:relative;background:var(--tint);color:var(--active)}
.qq:hover{box-shadow:inset 0 0 0 1px var(--active)}
.qq-hint:not(:empty){position:absolute;right:0;bottom:100%;padding:5px 9px;color:var(--on);background:var(--accent);border-radius:6px;font-size:13px}
.sheet.numbers{max-width:420px}
.toolbar .contact{display:none}
@media(max-width:590px){.toolbar .contact{display:inline-flex}.figures>span,.qq{font-size:13px;gap:6px;padding:9px}.figures strong{font-size:14px}}
@container (max-width:420px){
 #spot .news-tabs{top:11px}
 .story h2,.watch .story h2{font-size:clamp(17px,6.6cqw,26px)}
 .news-tabs button{font-size:12px;padding-bottom:5px}
 .news-tabs svg{width:14px}
 #spot .story{top:49%}
 .story .issue{font-size:11px}
 .story p{font-size:12px;max-width:96%}
 .watch .story p{display:none}
 .watch .story h2{font-size:5.2cqw}
 .news-action{font-size:12px;padding:7px 10px;gap:6px;bottom:12px}
 #spot .pager{bottom:12px;gap:5px}
 .pager button{width:29px;height:29px}
 .pager .page-label{font-size:12px}
}
@container (max-width:349px){
 .story p,.story .issue:before{display:none}
 .news-tabs button{font-size:12px}
 .story h2{margin-top:1px}
 .watch .story h2{font-size:5cqw}
}
.work:focus-visible{outline-offset:2px}
.use{display:flex;align-items:center;gap:6px;border:1px solid #ffffff32;border-radius:9px;position:absolute;background:#09171ddd;backdrop-filter:blur(8px);color:white;font-weight:600}
.likes svg,.use svg,.more svg{width:16px;height:16px}
.art{display:block;width:100%;height:100%;object-fit:cover;border:none;transition:transform .32s cubic-bezier(.21,.63,.35,1)}
.art.unavailable{opacity:0}
.avatar{display:inline-grid;place-items:center;flex-shrink:0;font-size:12px;color:white;font-weight:680;width:23px;height:23px;border-radius:50%}
.start{background:var(--panel);border:1px solid var(--rule);display:grid;grid-template-rows:auto 1fr auto;padding:clamp(17px,1.65vw,28px);gap:clamp(12px,1.1vw,20px)}
.title,.detailmeta,.tail,.filter{justify-content:space-between}
.more{color:var(--muted);font-size:13px;gap:4px;padding:6px 7px;margin-right:-6px;white-space:nowrap}
.quickgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,1fr);gap:10px}
.quick,.choice{display:flex;flex-direction:column;padding:12px;gap:8px;border-radius:12px;border:1px solid var(--rule);background:var(--card);font-weight:620;min-width:0}
.quick{font-size:15px;line-height:1.3;gap:7px}
.choice{align-items:flex-start;text-align:left}
.launcher-art{width:40px;height:40px;filter:drop-shadow(0 2px 1px var(--shade));transition:transform .16s ease-out}
@media (hover:hover) and (prefers-reduced-motion:no-preference){
 .quick:hover .launcher-art,.choice:hover .launcher-art{transform:translateY(-2px)}
}
.quick:hover,.choice:hover,.recent:hover{background:var(--tint);border-color:var(--active)}
.recent{color:var(--ink);background:var(--wash);border:1px solid transparent;border-radius:11px;justify-content:flex-start;padding:10px 14px;gap:12px;min-width:0;text-align:left}
.recent>svg:first-child{width:22px;height:22px;color:var(--active)}
.recent>svg:last-child{color:var(--muted);width:17px;height:17px}
.recent>div{min-width:0;margin-right:auto}
.recent small,.choice small{display:block;color:var(--muted);margin-top:3px;font-size:12px;font-weight:450;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:100%}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px var(--gap)}

article,.work,.author-link,.author,.by{min-width:0}
.work{display:block;width:100%;text-align:left}
.preview,.placeholder{display:block;position:relative;overflow:hidden;border-radius:12px;background:var(--wash);aspect-ratio:16/9}
.preview:after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 0 1px #132f3221;border-radius:inherit;pointer-events:none}
.work:hover .art{transform:scale(1.025)}
.work:hover h3{color:var(--active)}
.use{bottom:8px;left:8px;padding:4px 7px;font-size:11px;border-radius:6px;gap:5px}
.use svg{height:13px;width:13px}
h3,.author{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
h3{font-size:16px;line-height:1.45;margin:10px 0 6px;font-weight:650}
.by{justify-content:space-between;gap:10px;color:var(--muted)}
.by,.likes,.author-link{font-size:13px}
.likes{display:flex;align-items:center;gap:5px;color:var(--muted);font-variant-numeric:tabular-nums}
.liked svg{fill:#e35663;color:#e35663}
.author-link:hover{color:var(--active)}
.author-link:hover .author{text-decoration:underline}

.skeleton{margin-top:36px}
.placeholder{background:linear-gradient(125deg,var(--wash),var(--rule))}
.filter{margin-bottom:22px;border-bottom:1px solid var(--rule)}
.filters{gap:5px;overflow:auto}
.filters button{border-radius:8px 8px 0 0;padding:10px 15px;color:var(--muted);border-bottom:3px solid transparent;white-space:nowrap;font-size:15px;font-weight:600}
.filters .active{border-bottom-color:var(--active);color:var(--active)}

#feed .filter{margin-top:24px}
#feed .filter .more{margin-right:0}
#feed .filter .filters{scrollbar-width:thin}
#feed .filter button{flex-shrink:0}
#feed .filter button:focus-visible{outline-offset:-3px}
.stats{display:flex;align-items:center;gap:clamp(10px,1.2vw,17px);line-height:1.45;flex-wrap:wrap;color:var(--muted);font-weight:470;font-variant-numeric:tabular-nums;font-size:13px}
article .stats{margin:0 0 9px}
.stats>span{display:inline-flex;align-items:center;gap:5px}
.stats svg{width:16px;height:16px}
.stats .marked{color:var(--active)}
.stats .marked svg{fill:var(--tint)}
.by time{margin-left:auto;flex-shrink:0;font-size:12px}
.by .author-link{min-width:0;overflow:hidden;justify-content:flex-start}
article .author-link{gap:6px}
.detailmeta{flex-wrap:wrap}
.detailmeta .stats{margin-left:auto}
.end{display:flex;gap:12px;align-items:center;justify-content:center;padding:32px 0 14px;color:var(--muted);font-size:14px}
.end .more{color:var(--active);margin-right:0}
.end .outline{padding:8px 18px}
@media(max-width:1150px){
 .stats{gap:10px;font-size:12px}
 .stats svg{width:15px;height:15px}
 .stats>span{gap:4px}
 #feed .filter{gap:8px}
 #feed .filters button{padding-inline:10px}
}
@media(max-width:760px){
 #feed .filter{margin-top:16px;margin-bottom:18px}
 #feed .filters button{font-size:14px;padding-inline:10px}
 #feed .filter .more span{display:none}
 #feed .filter .more{width:32px;height:34px;flex-shrink:0;display:flex}
 #feed .filter .more svg{width:18px;height:18px}
 .by time{font-size:11px}
 article .stats{margin-bottom:6px;gap:10px}
 .end{flex-wrap:wrap;font-size:13px}
}
@media(max-width:400px){.by time{display:none}}
.scrim{position:fixed;z-index:20;inset:0;background:#0019209e;display:grid;place-items:center;padding:20px;backdrop-filter:blur(5px)}
.sheet{outline:none;padding:25px 27px 28px;background:var(--panel);color:var(--ink);border-radius:20px;width:min(668px,100%);max-height:92dvh;overflow:auto;box-shadow:0 28px 100px #07161840;animation:appear .16s ease-out}
.preview-sheet{width:min(880px,100%)}
.sheet .title{margin-bottom:18px}
.sheet h2{overflow-wrap:anywhere}
.sheet .ib{background:var(--wash);border-radius:50%}
.message-links{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:5px 13px}
.message-links a{display:flex;align-items:center;justify-content:flex-start;padding:13px 14px;gap:12px;background:var(--wash);border-radius:10px;font-size:14px}
.message-links a:is(:hover,:focus-visible){background:var(--tint);color:var(--active)}
.message-links a>svg:first-child{color:var(--active);width:19px;height:19px}
.message-links a>svg:last-child{margin-left:auto;color:var(--muted);width:14px;height:14px}
.choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}
.choice{min-height:122px;padding:16px;gap:0}
.choice b{font-size:16px;margin-top:14px}
.choice small{white-space:normal}
.tail{margin-top:20px;flex-wrap:wrap;gap:12px}
.tail .more{font-size:14px;color:var(--active);gap:8px}
.full{background:#09151b;border-radius:13px;overflow:hidden}
.full .art{height:auto;max-height:54dvh;object-fit:contain}
.detailmeta{margin-top:14px}

.reviewer-title{display:inline-flex;align-items:center;padding:3px 6px;white-space:nowrap;font-size:11px;font-weight:650;line-height:1.25;border-radius:5px;background:#def0ea;color:#096048;vertical-align:middle}
.post-moment{font-size:13px;font-weight:400;line-height:1.65;font-variant-numeric:tabular-nums;color:var(--muted,#576866);display:flex;align-items:baseline;flex-wrap:wrap;gap:5px 16px}
.post-moment time{color:inherit;white-space:normal}
.post-review{min-width:0;flex:auto;padding:0;border:none}
.post-review summary{list-style:none;width:fit-content;cursor:pointer;font-size:13px;font-weight:600;padding:0;color:var(--active,#096850)}
.post-review summary::marker,.post-moment details.post-review>summary::after{content:none}
.post-review summary::-webkit-details-marker{display:none}
.post-review[open]{flex-basis:100%}
.review-facts{margin-top:7px;border-left:2px solid #7cc5a9;padding-left:11px}
.review-facts dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 15px;margin:0}
.review-facts dd,.review-facts dt{margin:0;overflow-wrap:anywhere;font-size:13px;line-height:1.7}
.review-facts dd{color:var(--ink,inherit)}
.detailmeta .author-link{font-weight:600;font-size:15px}
.caption{font-size:14px;line-height:1.65;margin-top:12px;color:var(--muted);overflow-wrap:anywhere;white-space:pre-line}
.empty{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:15px;min-height:300px;padding:32px;background:var(--panel);border:1px solid var(--rule);border-radius:15px;color:var(--muted)}
.empty>svg{height:34px;width:34px}
@keyframes appear{from{transform:translateY(5px);opacity:.7}}
@media(min-width:1680px){
 .tiles{grid-template-columns:repeat(5,minmax(0,1fr))}

 .wrap{--rail:225px}
 .lead{grid-template-columns:minmax(0,1.65fr) minmax(370px,1fr)}
 .quick{font-size:16px;padding:18px 20px}
 .launcher-art{width:46px;height:46px}
}
@media(max-width:1280px){
 .wrap{--rail:182px;--gap:16px}
 aside{padding:0 11px 12px;gap:12px}
 .brand{font-size:18px}
 .side-link{height:40px}
 .quick{padding:11px;gap:6px}
 .launcher-art{width:34px;height:34px}
 .recent{padding:9px 12px}
 .toolbar{height:74px}
 .start{gap:11px;padding:16px}

}
@media(max-width:1130px){
 .wrap{--rail:155px;--gap:14px}
 .brand{font-size:16px;gap:6px}
 .brand img{width:25px;height:25px}
 .side-link{gap:9px;padding:0 10px;font-size:14px}
 .lead{grid-template-columns:minmax(0,1.7fr) minmax(276px,1fr)}
 .quick{padding:9px 6px;font-size:13px;gap:5px}
 .launcher-art{width:32px;height:32px}
 .recent{gap:8px}
 .tiles{grid-template-columns:repeat(3,minmax(0,1fr))}

 .start .title h2{font-size:17px}
}
@media(max-width:960px){
 .wrap{--rail:78px}
 aside{gap:10px;padding:0 8px 10px}
 .brand{align-self:center;min-height:65px}
 .brand img{width:31px;height:31px}
 .brand b,aside small,.create strong,.foot .side-link span,.me .handle,.me svg{display:none}
 .side-link{gap:3px;padding:6px 0;height:auto;flex-direction:column;font-size:11px}
 .foot .side-link{height:32px}
 .toolbar,main{padding-inline:20px}
 .lead{grid-template-columns:minmax(0,1.6fr) minmax(240px,1fr)}
 .quick{align-items:center;gap:7px}
 .quickgrid{gap:7px}
 .start{padding:13px}
 .recent small{display:none}

 .back span{display:none}
 .toolbar .back{width:38px;padding:0}
 .me{padding-inline:5px}
}
@media(max-width:780px){
 .lead{display:flex;align-items:stretch;flex-direction:column}
 #spot{min-height:0;height:auto}
 .quickgrid{grid-template-columns:repeat(4,minmax(0,1fr))}
 .start .title{display:none}
 .quick{padding:9px 4px;gap:5px;font-size:12px;text-align:center}
 .launcher-art{width:31px;height:31px}
 .recent{display:none}
 .start{border:0;padding:0;background:transparent;border-radius:0}
 .tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 12px}

 .toolbar{gap:6px}
 .finder{max-width:none;width:auto;flex:1}
 .filters button{padding-inline:10px}
 .filter .more{display:none}
 kbd{display:none}

}
@media(max-width:590px){
 .wrap{grid-template-columns:1fr;grid-template-rows:auto 1fr;--gap:12px}
 aside{display:grid;grid-template-columns:1fr auto;grid-template-rows:52px 40px;padding:0 13px;gap:0 10px;border:0;border-bottom:1px solid var(--rule);overflow:visible}
 .brand{min-height:auto;align-self:center;justify-self:start;padding:0;font-size:17px}
 .brand img{width:25px;height:25px}
 .brand b,.create strong{display:inline}
 .create{height:34px;min-height:0;align-self:center;font-size:14px;gap:4px;padding:0 12px;border-radius:8px}
 .create svg{width:18px;height:18px}
 nav{grid-column:1/-1;flex-direction:row;overflow:auto;gap:2px;scrollbar-width:none;align-items:center}
 .foot,nav hr,.side-link svg,nav small{display:none}
 #side-private{flex-direction:row}
 .side-link{font-size:14px;padding:5px 11px;border-radius:7px}
 .toolbar,main{padding-inline:13px}
 .toolbar{height:62px;gap:4px}
 .finder{padding-left:9px;gap:6px;height:36px;font-size:13px}
 .signin,.back,.me{padding:4px 7px;height:34px}
 .signin svg,.ib.bell,.account-details::before{display:none}
 .profile-links .notifications{display:flex}
 #account{gap:3px}
 .toolbar .back{padding:0;width:32px;height:32px;border:0}
 .ib{height:32px;width:30px}

 h3{font-size:14px;margin:7px 0 5px}
 h2{font-size:18px}
 .use{padding:2px 5px;font-size:10px;bottom:5px;left:5px}
 .use svg{display:none}
 .by,.likes,.author-link{font-size:12px;gap:5px}
 .author-link .avatar{width:20px;height:20px}
 .preview,#spot{border-radius:10px}
 .scrim{padding:12px}
 .sheet{padding:17px 16px}
 .choices{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .choice{padding:13px;min-height:100px}
 .choice b{font-size:14px;margin-top:10px}
 .sheet .tail{gap:9px}
 .sheet .tail>*{padding:8px;min-height:36px;font-size:13px;margin:0}
}
@media(prefers-reduced-motion:reduce){
 *,*::before,*::after{transition:none!important;animation:none!important}
 .work:hover .art{transform:none}
}
.hint{background:var(--tint);color:var(--active);font-size:13px;font-weight:600;padding:8px 14px;border-radius:10px;position:fixed;left:50%;bottom:30px;z-index:33}
.wrap{font-family:var(--ui-type,inherit);font-size:var(--home-size,14px);position:relative}
.wrap::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--ui-image,none) center/cover;opacity:var(--ui-picture);pointer-events:none}
.wrap :is(.side-link,.quick,.choice){font-size:calc(var(--home-size) + 1px)}
.wrap main h3{font-size:calc(var(--home-size) + 2px)}
.wrap :is(.author-link,.by,.likes){font-size:clamp(12px,calc(var(--home-size) - 1px),15px)}
.wrap :is(.story .issue,.news-tabs button:hover){color:var(--poster-ink)}
.wrap .news-tabs button[aria-pressed=true]::after{background:var(--poster-ink)}
.wrap .news-action{color:var(--poster-on);background:var(--poster-fill)}
.wrap .news-action:hover,.wrap .watch:hover .news-action{background:color-mix(in srgb,var(--poster-fill) 91%,var(--poster-on))}
.wrap[data-blur=false] .scrim{backdrop-filter:none}
.wrap[data-blur=true] .profile-links,.wrap[data-blur=true] .bar{background:color-mix(in srgb,var(--panel) 90%,transparent);backdrop-filter:blur(14px) saturate(117%)}
.wrap[data-blur=true] .bar{background:color-mix(in srgb,var(--bg) 92%,transparent)}
.wrap[data-motion=true] :is(.lead,.sheet,.tiles,#spot .news-body){animation:home-arrive var(--ui-time) ease-out}
@keyframes home-arrive{from{opacity:.94;translate:0 var(--ui-inset)}to{opacity:1;translate:0 0}}
.wrap[data-motion=true] :is(button,a,summary,.launcher-art,.art){transition-duration:var(--ui-time)}
.wrap[data-motion=true] :is(button,a,summary){transition-property:color,background-color,box-shadow,transform,scale}
.wrap[data-motion=true] :is(button:enabled,a,summary):active{scale:var(--ui-press)}
.wrap #spot,.wrap .start{transition:transform var(--ui-time) ease-out}
.wrap[data-motion=false] *,.wrap[data-motion=false] *::before,.wrap[data-motion=false] *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
.wrap[data-motion=false] :is(.art,.launcher-art,.news-action,.quick,.choice,.create){transform:none!important}
.wrap[data-layout]{--panel-shadow:color-mix(in srgb,#000 var(--surface-depth),transparent);--edge:color-mix(in srgb,var(--ink) var(--surface-rule),var(--panel))}
.wrap[data-layout] :is(.lead #spot,.lead .start,.preview,.finder,.recent,.quick,.side-link,.create,.profile-links){border-radius:calc(var(--ui-corner) + 3px)}
.wrap:is([data-layout=ore-plus],[data-layout=ore]) :is(button,a,.preview,.finder,.quick,.recent,.me,.profile-links,#spot,.start,.news-action){border-radius:var(--ui-corner)}
.wrap[data-layout=ore-plus] :is(.quick,.start,.recent){box-shadow:inset 0 2px color-mix(in srgb,var(--ink) 7%,transparent),inset 0 -2px #0002}
.wrap[data-layout=ore-plus] .create{box-shadow:inset 0 2px #fff5,inset 0 -3px #0003}
.wrap[data-layout=classic] :is(.quick,.finder,.start,.recent,.preview){border:1px solid var(--edge);background:var(--panel)}
.wrap[data-layout=classic] .bar{border-bottom:1px solid var(--rule);margin-bottom:17px}
.wrap[data-layout=classic] nav .side-link[aria-current]{box-shadow:inset 3px 0 var(--active)}
.wrap[data-layout=paper] :is(.start,.preview,#spot){box-shadow:0 1px 3px var(--panel-shadow),0 9px 26px var(--panel-shadow)}
.wrap[data-layout=paper] .start{border-color:transparent}
.wrap[data-layout=paper] :is(.quick,.recent){border-color:var(--rule);background:var(--panel)}
.wrap[data-layout=paper] :is(.quick,.recent):hover{background:var(--tint)}
.wrap[data-layout=paper] :is(.start h2,main h1){letter-spacing:.025em}
.wrap[data-layout=pop] :is(.start,.quick,.preview,#spot,.finder,.recent,.create){border:1.5px solid color-mix(in srgb,var(--ink) 68%,var(--card));box-shadow:3px 3px var(--panel-shadow)}
.wrap[data-layout=pop] .quick:hover{box-shadow:1px 1px var(--panel-shadow)}
.wrap[data-layout=frost] :is(.preview,.start,.quick,.profile-links){border:1px solid var(--edge);box-shadow:inset 0 1px #fff2,0 8px 20px -7px var(--panel-shadow)}
.wrap[data-layout=frost][data-blur=true] :is(aside,.start){background:color-mix(in srgb,var(--panel) var(--surface-alpha),transparent);backdrop-filter:blur(18px)}
.wrap[data-layout=end] :is(#spot,.start,.preview){clip-path:polygon(0 0,calc(100% - 17px) 0,100% 17px,100% 100%,17px 100%,0 calc(100% - 17px))}
.wrap[data-layout=end] :is(.quick,.start,.recent){background:linear-gradient(110deg,color-mix(in srgb,var(--panel) 94%,var(--accent)),var(--panel));border-color:var(--edge)}
.wrap[data-layout=end] .quick:hover{border-color:var(--accent)}
.wrap[data-layout=end] .start{box-shadow:inset 0 2px color-mix(in srgb,var(--accent) var(--surface-lit),var(--panel))}
.wrap[data-layout=ore] :is(.start,.finder,.create,.preview,.quick,.recent){border:2px solid var(--edge);box-shadow:inset 1px 2px #fff2,inset -1px -2px #0003}
@media(min-width:1180px){
 .wrap:not([data-layout=studio]) .lead{gap:calc(6px + var(--surface-gap))}
 .wrap[data-layout=ore] :is(.quick,.recent){padding-block:8px}
}
.scrim:has(.customize){background:#0003;justify-items:end;backdrop-filter:none;padding:14px}
.sheet.customize{width:min(458px,100%);height:100%;max-height:calc(100dvh - 28px);border-radius:18px;box-shadow:0 14px 64px #05081636;display:flex;flex-direction:column;padding:0;overflow:hidden;border:1px solid var(--rule)}
.customize .title{padding:20px 22px 0;margin-bottom:16px}
.customize .title h2{margin-right:auto;font-size:21px}
.customize .c-tabs{display:flex;gap:4px;background:var(--bg);border-radius:10px;margin:0 22px 8px;padding:4px}
.c-tabs button{flex:1;min-height:34px;color:var(--muted);font-size:14px}
.c-tabs button[aria-pressed=true]{font-weight:660;background:var(--panel);color:var(--ink);box-shadow:0 1px 3px #0002;border-radius:7px}
.c-pane{padding:5px 22px 20px;overflow:auto;min-height:0;flex:1;scrollbar-width:thin;scrollbar-color:var(--rule) transparent}
.c-pane h3,.c-pane summary{font-size:15px;display:flex;align-items:center;gap:8px;margin:14px 0 11px}
.c-pane h3 small,.c-pane summary small{margin-left:auto;font-size:12px;color:var(--muted);font-weight:450}
.c-pane details{margin-top:18px;padding-top:2px;border-top:1px solid var(--rule)}
.c-pane summary{font-weight:650;cursor:pointer}
.c-pane summary svg{width:15px;transition:transform var(--ui-time)}
.c-pane details[open] summary svg{transform:rotate(90deg)}
.c-grid,.c-colors,.c-custom{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.c-colors{grid-template-columns:repeat(4,minmax(0,1fr))}
.customize .c-pane :is(.c-grid,.c-colors) button{border:1px solid var(--rule);min-width:0;display:flex;flex-direction:column;padding:5px;gap:5px;font-size:13px;border-radius:9px;color:var(--muted)}
.c-grid button:hover,.c-colors button:hover{background:var(--wash)}
.customize .c-pane :is(.c-grid,.c-colors) button[aria-pressed=true]{border-color:var(--active);color:var(--ink);background:var(--tint);box-shadow:0 0 0 1px var(--active);font-weight:650}
.c-grid span{display:grid;grid-template-columns:18% 1fr 1fr;grid-template-rows:13% 1fr 1fr;gap:4px;background:var(--sample-bg);width:100%;aspect-ratio:1.9;padding:5px;border-radius:6px}
.c-grid i{background:var(--sample-panel);border-radius:calc(var(--r) * .3px)}
.c-grid i:first-child{grid-row:1/4;background:linear-gradient(var(--sample-panel) 20%,var(--sample) 20% 33%,var(--sample-panel) 33%)}
.c-grid i:nth-child(2){grid-column:2/-1;background:linear-gradient(90deg,var(--sample-panel) 65%,transparent 65% 76%,var(--sample) 76%)}
.c-grid i:nth-child(3){grid-column:2/-1;background:linear-gradient(144deg,var(--sample-panel),var(--sample));position:relative;overflow:hidden}
.c-grid i:nth-child(3)::after{content:"";position:absolute;background:var(--sample-bg);inset:20% 0 0;opacity:.68;clip-path:polygon(0 82%,14% 82%,14% 46%,24% 46%,24% 14%,39% 14%,39% 45%,52% 45%,52% 73%,65% 73%,65% 47%,77% 47%,77% 30%,91% 30%,91% 71%,100% 71%,100% 100%,0 100%)}
.c-colors i{display:block;width:100%;height:30px;border-radius:5px;background:linear-gradient(115deg,var(--sample-bg) 35%,var(--sample-panel) 35% 64%,var(--sample) 64%);box-shadow:inset 0 0 0 1px #7772}
.customize :is(input,select,button){accent-color:var(--active)}
.customize :disabled{opacity:.56;cursor:default}
.customize :is(#type-note,.ui-reducing,#wall-note,#c-note){font-size:13px;color:var(--muted)}
.customize :is(#type-note,#wall-note,#c-note):empty{display:none}
.customize :is(.ui-extras,.c-settings){display:grid;gap:16px;font-size:14px;padding-top:12px}
.customize :is(label,.ui-wall,.font-line,.c-bar){display:flex;gap:10px;align-items:center}
.customize .ui-wall,.customize .font-line{border-top:1px solid var(--rule);padding-top:19px;margin-top:5px}
.customize :is(.ui-wall b,#c-note){margin-right:auto}
.customize :is(input[type=range],select){min-width:55px;flex:1;margin:0}
.customize input[type=checkbox]{width:16px;height:16px}
.customize :is(.font-line button,.ui-wall button,.c-bottom button,select){font:inherit;color:inherit;min-height:36px;background:var(--wash);padding:7px 11px;border:1px solid var(--rule);border-radius:8px}
.customize .ui-benefit{color:var(--active);font-weight:580}
.customize output{min-width:46px;text-align:right}
.customize .c-bottom{border-top:1px solid var(--rule);padding:15px 22px}
.customize .c-bottom button:hover:not(:disabled){background:var(--tint)}
.customize .c-bottom .c-primary:not(:disabled){background:var(--accent);color:var(--on);border:none;font-weight:670}
.customize .c-bottom .c-primary:not(:disabled):hover{filter:brightness(.95)}
.customize input[type=color]{background:transparent;width:34px;height:28px}
@media(max-width:580px){
 .scrim:has(.customize){padding:4px}
 .sheet.customize{max-height:calc(100dvh - 8px)}
 .customize :is(.c-pane,.c-bottom,.title){padding-inline:14px}
 .customize .c-bottom button{padding:7px}
 .customize .c-tabs{margin-inline:14px}
 .customize .font-line{flex-wrap:wrap}
 .wrap .quick{font-size:14px}
 .wrap main h3{font-size:15px}
}
`;
const portal=document.getElementById('ath-discover');
const C=window.CoverStudio,A=C?.app;
if(!portal&&!A)return;
const desktop=!portal&&!!window.athAccess?.desktop;
const base=desktop?'https://amosgame.com/athumbnail/':new URL(portal?'./':'../',location.href).href;
const community=base+'community/#', editor=base+'editor/', tools=base+'tools/';
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[s]));
const t=(zh,en)=>document.documentElement.lang==='en'?en:zh;
const paths={
 news:'M3 10v4l4 1 13 5V4L7 9zM7 9v6m-1 0 2 6h4l-2-5',
 play:'M8 3 21 12 8 21Z',
 copy:'M9 9h12v12H9zM15 6V3H3v12h3',
 comment:'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 11h.1m4.8 0h.1m4.8 0h.1',
 like:'M7 10v11H3V10h4l4-4 1-4a3 3 0 0 1 3 3l-1 4h5a2 2 0 0 1 2 2l-2 8a3 3 0 0 1-3 2H7',
 refresh:'M20 5v5h-5M4 19v-5h5M20 10a8.5 8.5 0 0 0-15-3m-1 7a8.5 8.5 0 0 0 15 3',
 home:'M3 10 12 3l9 7v10H3zM9 20v-7h6v7',
 people:'M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM16 4a3.5 3.5 0 0 1 0 7M18 14q3 1 3 5v1',
 box:'M12 2 3 7v10l9 5 9-5V7Zm0 20V12L3 7m18 0-9 5',
 tools:'M3 4h7v7H3zM3 15h7v6H3zM14 15h7v6h-7zM17.5 2 22 7l-4.5 5L13 7z',
 audio:'M2.5 10v4m4.8-8v12M12 3v18m4.7-14v10m4.8-7v4',
 folder:'M3 8V5a1 1 0 0 1 1-1h5l2.5 3H20a1 1 0 0 1 1 1v2M3 8v11h16l3-9H6l-3 9',
 star:'m12 3 2.8 5.9 6.5.9-4.7 4.5 1.2 6.4-5.8-3-5.8 3 1.2-6.4-4.7-4.5 6.5-.9z',
 heart:'M12 20 3.6 12A5.4 5.4 0 0 1 12 5.3a5.4 5.4 0 0 1 8.4 6.7z',
 follow:'M16 11a7 7 0 0 0-14 0v6h3v-6H2m14 0h-3v6h3Zm2-7h4m-2-2v4M5 20h8',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm-12 13c0-8 16-8 16 0',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 ext:'M6 18 18 6M6 6h12v12',
 left:'m15 5-7 7 7 7',
 right:'m9 5 7 7-7 7',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 plus:'M5 12h14m-7-7v14',
 palette:'M12 3a9 9 0 0 0 0 18h1a1.8 1.8 0 0 0 1.65-2.5l-.5-1.28a2 2 0 0 1 1.8-2.72H18c2 0 3-1.7 3-3.8C21 6.35 16.96 3 12 3zM7 12h.5m1-4H9m4-1h.5m3.1 3h.5',
 search:'M17 10.5a6.75 6.75 0 1 1-13.5 0 6.75 6.75 0 1 1 13.5 0Zm-2 5 5.5 5',
 image:'M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 6M16 8h.3v.3H16Z',
 template:'M3 4h18v16H3zm7 0v16m0-8h11',
 bell:'M5 16c2-2 1-6 2-9a5.5 5.5 0 0 1 10 0c1 3 0 7 2 9v1H5Zm5 4q2 2 4 0M12 2h0',
 upload:'M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5',
 close:'M6 6l12 12M6 18 18 6',
 back:'M3 12h18M9 6l-6 6 6 6',
 sparkle:'M10 4 8 10l-6 2 6 2 2 6 2-6 6-2-6-2zM19 2v6m-3-3h6',
 world:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20m-10-10a14 14 0 0 1 0 20 14 14 0 0 1 0-20Z',
 paper:'M14 3H5v18h14V8Zm0 0v5h5M8 12h8M8 16h6',
 flame:'M13 3c1 5-2 5 1 9l4-4c6 8-1 13-6 13S1 15 7 9l1 3c4-3 0-5 5-9Z',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v6l4 2',
 out:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
 edit:'M5 14 16 3l5 5L10 19l-6 1zM14 5l5 5',
 more:'M5 12h.2M12 12h.2M19 12h.2'
};
const icon=(key,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='more'?3:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
// The launcher uses a single 32-unit grid. Toolbar symbols use the smaller stroke set.
const launchArt={
 new:`<path fill="#535778" d="m4 8 22-4 4 21-22 4z"/><rect x="2" y="6" width="27" height="21" rx="2.5" fill="#f9ebcb"/>
 <path fill="#75c7eb" d="M4 8h23v16H4z"/><path fill="#bce9fc" d="M4 15h23v9H4z"/>
 <path fill="#fff8ca" d="M7 11h1v-1h4v1h1v4h-1v1H8v-1H7z"/>
 <path fill="#4985a6" d="M8 24v-3h3v-2h3v-2h2v-2h2v-2h4v2h2v2h3v7z"/><path fill="#fff" d="M16 15h2v-2h4v2h2v2h-4v-1h-2v1h-2z"/>
 <path fill="#146c69" d="M4 18h3v-2h3v2h3v2h3v2h4v2H4z"/><path fill="#84ca78" d="M4 17h3v-1h3v1h3v2h3v2h-4v-1H9v-2H4z"/>`,
 scene:`<path fill="#a25d38" d="M2 9 16 2l14 7v14l-14 7-14-7z"/>
 <path fill="#c88051" d="m2 9 14 7v14L2 23z"/><path fill="#794036" d="m16 16 14-7v14l-14 7z"/>
 <path fill="#914f39" d="m4 18 4 2v3l-4-2zm6 6 3 1.5v2L10 26z"/><path fill="#f4a862" d="m10 20 3 1.5v2L10 22zM2 21l2 1v2l-2-1z"/>
 <path fill="#b56c46" d="m18 23 4-2v4l-4 2zm7-2 3-1.5v3L25 24z"/>
 <path fill="#73ac48" d="m2 9 14 7v6l-3-1.5v-2l-3-1.5v2l-4-2v-2l-4-2z"/><path fill="#40885d" d="m16 16 14-7v5l-4 2v3l-3 1.5v-4l-3 1.5v2l-4 2z"/>
 <path fill="#a5d965" d="M2 9 16 2l14 7-14 7z"/><path fill="#d0ea86" d="m5 8 6-3 4 2-6 3zm9 4 4-2 4 2-4 2z"/><path fill="#80ba52" d="m16 6 4-2 4 2-4 2z"/>`,
 open:`<path fill="#e0993e" d="M2 8a2 2 0 0 1 2-2h8l3 3h11a2 2 0 0 1 2 2v13H2z"/>
 <path fill="#fff5d2" d="m5 11 18-4 3 14-19 2z"/><path fill="#e5d9be" d="M6 12h20v11H6z"/>
 <path fill="#ffc451" d="M3 13h10l2-2h13a2 2 0 0 1 2 2l-2 11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2L1 15a2 2 0 0 1 2-2Z"/>
 <path fill="#ffdf7d" d="M3 13h10l2-2h13a2 2 0 0 1 2 2H16l-2 2H1a2 2 0 0 1 2-2Z"/><path fill="#b96a28" d="M18 21h7v2h-7z"/>`,
 post:`<path fill="#a84b37" d="m2 16 28-12-7 24-9-6-5 6 1-8z"/>
 <path fill="#ffa079" d="m1 15 29-12-20 16z"/><path fill="#ed5b47" d="m10 19 20-16-7 23-9-5-5 6z"/>
 <path fill="#ffdbb2" d="M10 19 30 3 14 21l-5 6z"/><path fill="#ff7959" d="m14 21 16-18-7 23z"/>
 <path fill="#fff3c2" d="M6 4h2v3h3v2H8v3H6V9H3V7h3z"/>`,
 templates:`<rect x="3" y="4" width="26" height="24" rx="3" fill="#9a81d8"/><path fill="#e9deff" d="M6 7h8v18H6zm11 0h9v7h-9z"/><path fill="#664a9f" d="M17 17h9v8h-9z"/>`,
 tools:`<path fill="#d09045" d="M3 12h26v15H3z"/><path fill="#de7841" d="M2 10h28v8H2z"/><path fill="#ffcd79" d="M2 8h28v5H2z"/><path fill="#f7dea6" d="M9 8V4h14v4h-3V6h-8v2zM7 15h4v5H7zm14 0h4v5h-4z"/>`
};
const launchIcon=key=>`<svg class="launcher-art" viewBox="0 0 32 32" aria-hidden="true">${launchArt[key]}</svg>`;

const cb=(action,html,cls='',label='')=>`<button class="${cls}" type="button" data-cmd="${action}"${label?' aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${html}</button>`;
const link=(href,html,cls='',blank=desktop,label='')=>`<a href="${esc(href)}" class="${cls}"${blank?' target="_blank" rel="noopener noreferrer"':''}${label?' aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${html}</a>`;
const colors={mint:'#14775f',rose:'#b14a65',blue:'#3a659d',gold:'#9e6921',iris:'#7755aa',coral:'#b8553c'};
const avatar=u=>`<span class="avatar" style="background:${Object.hasOwn(colors,u?.color)?colors[u.color]:colors.mint}">${esc(Array.from(u?.name||'A')[0].toUpperCase())}</span>`;
const tabs=()=>({recommend:t('推荐','For you'),home:t('首页','Home'),community:t('社区','Community'),featured:t('精选','Featured'),popular:t('热门','Popular'),latest:t('最新','Latest'),following:t('关注','Following'),saved:t('我的收藏','Saved'),projects:t('可套用','Projects')});
const showId=p=>Number.isSafeInteger(p.id)&&p.id>0&&Number.isSafeInteger(p.version)&&p.version>0&&p.state==='published'&&typeof p.title==='string'&&typeof p.author?.name==='string';
const img=(p,prio='lazy')=>`<img class="art" loading="${prio}" alt="${esc(p.title)}" decoding="async" referrerpolicy="no-referrer" src="${base}api/community/posts/${p.id}/image?v=${p.version}">`;
const known=new Map(),cache=new Map();
let host,shell,shadow,opened=false,which='home',mode='recommend',search='',modalFocus,privateUser,restored=false;
const $=sel=>shadow?.querySelector(sel);
const $$=sel=>[...shadow.querySelectorAll(sel)];
const I=window.athInterface;
let closingPrefs=null,appearanceId='',expiresAt,renewAt,firstLogo=true;
function applyPrefs(restore=false){
 if(!I||!$('.wrap')||closingPrefs)return;
 const p=I.appearance(privateUser),s=I.options(privateUser);
 I.home($('.wrap'),p,s,privateUser);
 if(restore)I.refreshWall(privateUser);
 const mark=$('.brand img');
 if(mark&&A?.appIcon)mark.src=A.appIcon.path();
 if(firstLogo&&opened&&privateUser){firstLogo=false;I.introduce(mark,privateUser,s)}
}
function resetPrefs(){
 if(!I)return;
 clearTimeout(expiresAt);clearTimeout(renewAt);
 const id=I.owner(privateUser);
 if(id!==appearanceId&&closingPrefs)hideSheet();
 appearanceId=id;
 if(id){
  const left=privateUser.decoration.until-Date.now();
  expiresAt=setTimeout(()=>{if(!I.member(privateUser)){resetPrefs();if(portal&&opened)account()}},Math.max(0,left+30));
  if(portal&&left>15000)renewAt=setTimeout(()=>{if(opened&&!document.hidden)account()},Math.min(120000,left-5000));
 }
 applyPrefs(true);
}
function tiltCards(){
 const wrap=$('.wrap'),hover=matchMedia('(hover:hover) and (pointer:fine)');
 let tile,frame=0,x,y;
 const clear=()=>{
  if(frame)cancelAnimationFrame(frame);frame=0;
  if(tile)tile.style.removeProperty('transform');tile=null;
 };
 wrap.addEventListener('pointermove',ev=>{
  const target=wrap.dataset.tilt==='true'&&hover.matches&&ev.pointerType==='mouse'&&ev.target.closest('#spot,.start');
  if(!target||target!==tile)clear();
  if(!target)return;
  tile=target;x=ev.clientX;y=ev.clientY;
  if(!frame)frame=requestAnimationFrame(()=>{
   frame=0;if(!tile?.isConnected)return clear();
   const r=tile.getBoundingClientRect(),k=Number(wrap.style.getPropertyValue('--ui-depth'))*1.2;
   const a=n=>(k*Math.max(-1,Math.min(1,n))).toFixed(2);
   tile.style.transform='perspective(1300px) rotateX('+a(1-2*(y-r.top)/r.height)+'deg) rotateY('+a(2*(x-r.left)/r.width-1)+'deg)';
  });
 },{passive:true});
 for(const ev of ['pointerleave','pointercancel','pointerdown'])wrap.addEventListener(ev,clear,{passive:true});
}
function customize(){
 if(!I||!window.athTypeface)return;
 const user=()=>privateUser,paid=I.member(user()),S=I.S,language=document.documentElement.lang==='en';
 const title=t('个性化','Appearance'),extra=paid?'':t('仅预览','Preview');
 let p=I.appearance(user()),ended=false,saving=false,applied=false;
 const all=kind=>[...I.free[kind],...Object.keys(kind==='layout'?S.layouts:S.palettes).filter(k=>!I.free[kind].includes(k))];
 const sample=(palette,key='')=>{
  const {card,bg,accent}=I.color({palette},user());
  return 'style="--sample-panel:'+card+';--sample-bg:'+bg+';--sample:'+accent+';--r:'+(S.layouts[key]?.[3]||0)+'"';
 };
 const group=(kind,premium)=>{
  const layout=kind==='layout';
  const cells=all(kind).filter(k=>I.free[kind].includes(k)!==premium).map(k=>{
   const [name,,palette]=S.layouts[k]||[];
   const paint=layout&&I.free.layout.includes(k)?({studio:'tide','ore-plus':'parchment',classic:'paper'})[k]:palette;
   return layout?`<button data-look="${k}"><span aria-hidden="true" ${sample(paint,k)}><i></i><i></i><i></i><i></i><i></i></span>${name}</button>`:
    `<button data-tone="${k}"><i aria-hidden="true" ${sample(k)}></i>${I.label(k)}</button>`;
  });
  return '<div class="'+(layout?'c-grid':'c-colors')+'">'+cells.join('')+'</div>';
 };
 const typefaces=Object.entries(window.athTypeface.families).filter(([k])=>k!=='pixel'||!portal||document.documentElement.dataset.uiType==='pixel').map(([k,[label]])=>
  '<option value="'+k+'">'+(language?({system:'System',pixel:'Pixel',yahei:'YaHei',sans:'Sans',song:'Serif',rounded:'Rounded',mono:'Mono'})[k]:label)+'</option>').join('');
 const custom=paid?'<h3>'+t('自定义配色','Custom colours')+'</h3><div class="c-custom">'+['accent','card','bg'].map((k,i)=>
  '<label><input type="color" data-ink="'+k+'">'+t(['强调','面板','背景'][i],['Accent','Panel','Base'][i])+'</label>').join('')+'</div>':'';
 sheet(title,`<div class="c-tabs"><button data-pane="style" aria-pressed="true">${t('风格与配色','Style')}</button><button data-pane="options" aria-pressed="false">${t('字体、背景与动效','Type, image & motion')}</button></div>
  <div class="c-pane" data-content="style">
   <h3>${t('界面风格','Layout')}</h3>${group('layout',false)}
   <h3>${t('配色','Palette')}</h3>${group('palette',false)}
   ${custom}
   <details ${paid||!I.canApply(p,user())?'open':''}>
    <summary>${icon('right')}${t('赞助外观','Sponsor styles')}<small>${extra}</small></summary>${group('layout',true)}<h3>${t('更多配色','More colours')}</h3>${group('palette',true)}
   </details>
  </div>
  <div class="c-pane" data-content="options" hidden>
   <div class="c-settings">
    <label>${t('界面字体','Interface font')}<select id="skin-type">${typefaces}</select></label>
    <label>${t('字号','Text size')}<input type="range" min="12" max="18" step="1" id="c-size"><output for="c-size"></output></label>
    <div class="font-line"><input type="file" id="skin-type-file" accept=".ttf,.otf,.woff,.woff2" hidden>
     <button id="c-font">${t('导入字体','Add a font')}</button><button id="skin-type-clear" hidden>${t('移除字体','Remove')}</button>
     <span id="type-note" role="status"></span>
    </div>
    <label><input id="c-motion" type="checkbox">${t('界面动画','Interface motion')}</label>
    <label><input id="c-blur" type="checkbox">${t('面板毛玻璃','Frosted panels')}</label>
   </div>
   ${I.extras(user())}
  </div>
  <div class="c-bottom c-bar">
   <button id="c-default">${t('恢复默认','Reset')}</button><span id="c-note" role="status"></span>
   ${cb('close',t('取消','Cancel'))}<button id="c-save" class="c-primary">${t('应用','Apply')}</button>
  </div>`,'customize');
 const font=window.athTypeface.mount(validate,shadow),effects=I.bind(shadow,user,draw,validate);
 const save=$('#c-save'),note=$('#c-note');
 function validate(){
  if(ended)return;
  const locked=!I.canApply(p,user());
  save.disabled=locked||saving||effects.busy()||font.busy();
  note.textContent=locked?t('赞助外观 · 仅预览','Preview only'):'';
 }
 function draw(){
  if(ended)return;
  I.home($('.wrap'),p,effects.value(),user());
  for(const b of $$('[data-look]'))b.setAttribute('aria-pressed',String(p.layout===b.dataset.look));
  for(const b of $$('[data-tone]'))b.setAttribute('aria-pressed',String(p.palette===b.dataset.tone));
  for(const el of $$('[data-ink]'))el.value=I.color(p,user())[el.dataset.ink];
  $('#c-size').value=p.fontSize;$('#c-size').nextElementSibling.textContent=p.fontSize+' px';
  $('#c-motion').checked=p.motion;$('#c-blur').checked=p.blur;
  effects.sync(p);validate();
 }
 for(const b of $$('[data-pane]'))b.onclick=()=>{
  for(const section of $$('.c-pane'))section.hidden=section.dataset.content!==b.dataset.pane;
  for(const el of $$('[data-pane]'))el.setAttribute('aria-pressed',String(b===el));
 };
 for(const b of $$('[data-look]'))b.onclick=()=>{
  p.layout=b.dataset.look;if(p.follow)p.palette=I.follow(p,user());draw();
 };
 for(const b of $$('[data-tone]'))b.onclick=()=>{p.palette=b.dataset.tone;p.follow=false;draw()};
 for(const el of $$('[data-ink]'))el.oninput=()=>{
  p.custom={...I.color(p,user()),[el.dataset.ink]:el.value};p.palette='custom';p.follow=false;draw();
 };
 $('#c-size').oninput=e=>{p.fontSize=e.target.valueAsNumber;draw()};
 $('#c-font').onclick=()=>$('#skin-type-file').click();
 $('#c-motion').onchange=e=>{p.motion=e.target.checked;draw()};
 $('#c-blur').onchange=e=>{p.blur=e.target.checked;draw()};
 $('#c-default').onclick=()=>{p=I.fallback();font.reset();effects.reset();draw()};
 closingPrefs=()=>{
  ended=true;closingPrefs=null;font.dispose();effects.dispose();
  if(applied)A?.appearance?.adopt(p);
  applyPrefs(true);
 };
 save.onclick=async()=>{
  validate();if(save.disabled)return;
  saving=true;validate();let failed=false;
  try{
   if(!await font.save()||ended||!await effects.save()||ended||!I.canApply(p,user())){failed=true;return}
   p=I.available(p,user());localStorage.setItem(I.key,JSON.stringify(p));
   applied=true;hideSheet();
  }catch{failed=true}
  finally{saving=false;if(!ended){validate();if(failed)note.textContent=t('保存失败','Save failed')}}
 };
 draw();
}
window.addEventListener('ath-icon',ev=>{const pic=$('.brand img');if(pic&&A?.appIcon)pic.src=A.appIcon.path()});
window.addEventListener('ath-appearance-expired',()=>{if(opened)resetPrefs()});
I?.reduce.addEventListener('change',()=>applyPrefs());
const chips=()=>[
 ['new','image',t('制作封面','New cover'),t('新建 2D 画布','Start in 2D')],
 ['scene','box',t('3D 布景','3D scene'),t('地形与存档','Terrain and saves')],
 ['templates','template',t('从模板开始','Templates'),t('模板库','Library')],
 ['open','folder',t('打开工程','Open project'),t('导入 .athumb','Import .athumb')],
 ['tools','tools',t('工具箱','Toolbox'),t('制作角色与素材','Characters and assets')],
 ['post','upload',t('发布作品','Publish'),t('作品或素材','Artwork or assets')]
];
const routeName=k=>({new:'new-cover',scene:'new-scene',templates:'from-template',open:'open-file',resume:'resume',library:'my-projects',gallery:'workshop',post:'share-cover',tools:'tools',sound:'sounds'})[k];
const routeKeys=['new','scene','templates','open','resume','library','gallery','post','tools','sound'];
const routeAction=hash=>routeKeys.find(k=>routeName(k)===hash);
function action(k,contents,cls='',label=''){
 if(!portal)return cb('do:'+k,contents,cls,label);
 const href=k==='tools'?tools:k==='sound'?tools+'#sound-library':k==='post'?community+'submit':editor+'#'+routeName(k);
 return link(href,contents,cls,false,label);
}
function nav(k,glyph,name){
 const content=icon(glyph)+'<span>'+name+'</span>';
 if(['home','community'].includes(k))return cb('nav:'+k,content,'side-link',name);
 if(['saved','following'].includes(k)){
  if(desktop||!privateUser)return link(community+k,content,'side-link',desktop,name);
  return cb('nav:'+k,content,'side-link',name);
 }
 return action(k,content,'side-link '+(k==='tools'?'toolnav':''),name);
}
function closeAccount(focus=false){
 const menu=$('.account-details[open]');
 if(!menu)return false;
 menu.open=false;
 if(focus)menu.querySelector('summary').focus();
 return true;
}
function profile(){
 const account=$('#account');
 if(!account)return;
 if(privateUser){
  const notify=t('通知','Notifications'),label=t('账号菜单','Account menu');
  const bell=cb('messages',icon('bell')+(privateUser.unread?'<i></i>':''),'ib bell',notify);
  const row=(route,key,title,cls='')=>link(community+route,icon(key)+title,cls,desktop);
  const reviewer=privateUser.official||privateUser.reviewer,q=reviewer&&privateUser.queue;
  const pending=q&&(q.pending+(q.attachment||0)),flags=q&&((q.postFlags||0)+(q.commentFlags||0));
  const queue=(pending||flags)?link(community+(pending?'review':'reports'),
   icon('paper')+'<span>'+(pending?t('待审','Review'):t('举报','Reports'))+'</span><b>'+Number(pending||flags)+'</b>',
   'review-queue',desktop,pending?t('待审核','Review queue'):t('举报','Reports')):'';
  account.innerHTML=queue+bell+`<details class="account-details">
   <summary class="me" title="${label}" aria-label="${label} · ${esc(privateUser.name)}">${avatar(privateUser)}<span class="handle">${esc(privateUser.name)}</span>${icon('right')}</summary>
   <div class="profile-links">
    ${row('me','person',t('我的主页','My profile'))}
    ${cb('messages',icon('bell')+notify,'notifications')}
    ${row('mine','paper',t('我的稿件','My posts'))}
    ${reviewer?row('review','paper',t('审核作品','Review posts')):''}
    ${privateUser.official?row('reports','comment',t('举报管理','Reports'))+row('admin','box',t('管理面板','Dashboard')):privateUser.reviewer?row('picks','like',t('精选管理','Featured')):''}
    ${row('settings','edit',t('账号设置','Settings'))}
    ${cb('prefs',icon('palette')+t('个性化','Appearance'))}
    ${desktop?'<hr>'+cb('logout',icon('out')+t('退出登录','Sign out'),'sign-out'):''}
   </div>
  </details>`;
 }else account.innerHTML=link(community+'continue',icon('person')+t('登录','Sign in'),'signin',true);
 $('#side-private').innerHTML=nav('saved','star',t('我的收藏','Saved'))+nav('following','heart',t('我的关注','Following'));
}
function make(){
 shell=portal||document.createElement('dialog');
 if(!portal){
  shell.id='creator-home';shell.setAttribute('aria-label',t('创作首页','Creator home'));
  shell.setAttribute('style','position:fixed;inset:0;z-index:12000;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:none;border-radius:0;overflow:hidden;background:#10191e;');
  document.body.append(shell);
 }
 shell.setAttribute('translate','no');
 if(!shadow){
  host=document.createElement('div');shell.append(host);
  shadow=host.attachShadow({mode:'open'});
  shadow.addEventListener('click',clicked);
  shadow.addEventListener('dragstart',e=>{
   if(e.target.closest?.('img,a')&&!e.target.closest('[draggable=true],input,textarea,[contenteditable=true]'))e.preventDefault();
  });
  shadow.addEventListener('focusin',e=>{if(!e.target.closest('.account-details'))closeAccount()});
  shadow.addEventListener('error',e=>{const pic=e.target;
   if(pic.matches?.('.art'))pic.classList.add('unavailable');
   if(pic.matches?.('.scene-art,.video-art img')){
    if(desktop&&pic.src.startsWith(new URL(artRoot,location.href).href))pic.src=base+'art/'+pic.src.split('/').pop();
    else pic.hidden=true;
   }},true);
 }
 shadow.innerHTML=`<style>${css}</style><div class="wrap ${portal?'light':'dark'}">
 <aside>
  ${cb('nav:home',`<img width="29" height="29" alt="" src="icon.svg"><b>A<span>Thumb</span>Nail</b>`,'brand','AThumbNail')}
  ${cb('create',icon('plus')+'<strong>'+t('创作','Create')+'</strong>','create',t('创作','Create'))}
  <nav aria-label="${t('主导航','Navigation')}">
   ${nav('home','home',t('首页','Home'))}${nav('community','people',t('社区','Community'))}
   ${nav('tools','tools',t('工具箱','Toolbox'))}${nav('sound','audio',t('音效库','Sounds'))}
   ${nav('gallery','box',t('创意工坊','Workshop'))}
   <hr><small>${t('我的空间','Personal')}</small>
   ${nav('library','folder',t('本机工程','Local projects'))}<div id="side-private"></div>
  </nav>
  <div class="foot">
   ${cb('prefs',icon('palette')+'<span>'+t('个性化','Appearance')+'</span>','side-link',t('个性化','Appearance'))}
   ${cb('info',icon('people')+'<span>'+t('社区信息','Community info')+'</span>','side-link',t('社区信息与 QQ 群','Community info & QQ group'))}
   ${desktop?cb('update',icon('download')+'<span>'+t('检查更新','Check updates')+'</span>','side-link',t('检查更新','Check updates')):link(base+'#download',icon('download')+'<span>'+t('下载桌面版','Get desktop app')+'</span>','side-link',!portal,t('下载桌面版','Get desktop app'))}
   ${link(base+'#faq',icon('world')+'<span>'+t('关于与帮助','About & help')+'</span>','side-link',!portal,t('关于与帮助','About & help'))}
   <small>${portal?link('#updates','v0.6.27 · '+t('更新内容','Release notes')):cb('do:notes','v0.6.27 · '+t('更新内容','Release notes'))}</small>
  </div>
 </aside>
 <div class="workspace" id="scroll">
  <div class="bar"><div class="toolbar">
    <div class="finder">${icon('search')}<input type="search" maxlength="56" id="search" aria-label="${t('搜索社区作品','Search the community')}" placeholder="${t('搜索作品、标签','Search posts and tags')}"><kbd>${/Mac/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd></div>
    ${portal?cb('language',t('EN','中'),'ib',t('English','中文')):cb('do:resume',icon(starting?'edit':'back')+'<span>'+(starting?t('进入编辑器','Open editor'):t('返回编辑器','Back to editor'))+'</span>','back',t('封面编辑器','Cover editor'))}
    ${cb('info',icon('people'),'ib contact',t('社区信息与 QQ 群','Community info & QQ group'))}
    <div id="account"></div>
  </div></div>
  <main><div id="sub"></div><div id="feed" aria-live="polite"></div></main>
 </div>
 <div class="scrim" hidden><section role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="choice-title" class="sheet"></section></div>
 </div>`;
 let timer;
 $('#search').addEventListener('input',()=>{
  clearTimeout(timer);timer=setTimeout(()=>doSearch(),320);
 });
 $('#search').addEventListener('keydown',e=>{if(e.key==='Enter'){clearTimeout(timer);doSearch()}});
 shell.addEventListener('cancel',e=>{e.preventDefault();if(!$('.scrim').hidden)hideSheet();else if(!portal)go('resume')});
 shell.addEventListener('click',e=>e.stopPropagation());
 shell.addEventListener('keydown',e=>e.stopPropagation());
 tiltCards();applyPrefs();
 profile();
}
async function readURL(url,local=false){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
 try{
  const r=await fetch(url,{signal:ctl.signal,cache:'no-store',credentials:desktop?'omit':'same-origin',redirect:'error',referrerPolicy:'no-referrer',headers:local?{'X-AThumbNail-Local':'creator-shelf'}:{}});
  if(!r.ok)throw Object.assign(new Error('community'),{status:r.status});
  return await r.json();
 }finally{clearTimeout(timer)}
}
async function request(feed,page=1,q=''){
 const k=feed+'/'+page+'/'+q,old=cache.get(k);
 if(old&&old.until>Date.now())return old.result;
 const result=(async()=>{
  if(desktop&&q){
   const list=[],words=q.toLowerCase().split(/\s+/);
   let next=1;
   do{
   const batch=await request('latest',next);
    list.push(...batch.items.filter(p=>{
     const text=[p.title,p.author.name,...(Array.isArray(p.tags)?p.tags:[])].join(' ').toLowerCase();
     return words.every(term=>text.includes(term));
    }));
    if(!batch.next)break;
    next++;
   }while(next<=12);
   return {items:list.slice((page-1)*16,page*16),total:list.length,next:page*16<list.length};
  }
  const url=desktop?'/local/community/shelf/'+feed+'/'+page:base+'api/community/posts?'+new URLSearchParams({feed,page,size:16,...(q?{q}:{})});
  const data=await readURL(url,desktop);
  if(!Array.isArray(data?.items))throw Error('Community unavailable');
  const items=data.items.filter(showId).slice(0,16);
  return {items,total:Number(data.total)||0,next:!!data.next};
 })();
 if(cache.size>=64)cache.delete(cache.keys().next().value);
 cache.set(k,{until:Date.now()+60000,result});
 try{return await result}catch(err){cache.delete(k);throw err}
}
const countOK=n=>Number.isSafeInteger(n)&&n>=0;
const number=n=>countOK(n)?n.toLocaleString('en-US'):'—';
const group='1140346869';
const artRoot=desktop?'assets/':base+'art/';
const textLang=pair=>esc(t(...pair));
const isPair=(v,len)=>Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='string'&&x.trim()&&x.length<=len);
// The feed contains data only. Keep redirects, HTML, arbitrary URLs and local paths out of it.
function parseHighlights(result){
 if(!Array.isArray(result?.items))return [];
 return result.items.slice(0,12).filter(item=>{
  if(typeof item?.art!=='string'||!/^[a-z][a-z0-9-]{0,49}$/.test(item.art)||
    !isPair(item.title,36)||!isPair(item.summary,84))return false;
  if(item.video)return typeof item.video==='string'&&/^BV[a-z0-9]{10}$/i.test(item.video)&&typeof item.duration==='string'&&/^\d{1,3}:[0-5]\d$/.test(item.duration);
  return typeof item.version==='string'&&/^\d+\.\d+\.\d+$/.test(item.version)&&
    Array.isArray(item.details)&&item.details.length>=2&&item.details.length<=16&&
    item.details.length%2===0&&item.details.every(pair=>isPair(pair,320));
 });
}
const fallback=[{version:'0.6.27',art:'stormlight',title:['社区更新','Community update'],summary:['社区与软件功能ui优化','Community and editor UI improvements']}];
let items=fallback,videoMode=false,highlight=0,loadedUntil=0,loadingHighlights=false,touched=false;
const storyList=()=>items.filter(it=>!!it.video===videoMode);
function bulletin(){
 return `<section id="spot" aria-label="${t('更新公告与宣发视频','Updates and videos')}">
  <div class="news-tabs" role="group" aria-label="${t('官方动态','News')}">
   ${cb('spot:news',icon('news')+t('更新公告','Updates'))}
   ${cb('spot:video',icon('play')+t('宣发视频','Videos'))}
  </div><div class="story-panel" aria-live="polite"></div>
  <div class="pager"><span class="page-label"></span>${cb('spot:prev',icon('right'),'',t('上一条','Previous'))}${cb('spot:next',icon('right'),'',t('下一条','Next'))}</div>
 </section>`;
}
function drawSpot(){
 if(!$('#spot'))return;
 if(!storyList().length){videoMode=!videoMode;highlight=0}
 const list=storyList();
 highlight=Math.min(highlight,list.length-1);
 const item=list[highlight],video=!!item.video;
 const src=artRoot+item.art+'.webp',label=video?'Amows · '+t('哔哩哔哩','Bilibili'):'v'+item.version;
 const content=`<div class="story"><span class="issue">${label}</span><h2>${textLang(item.title)}</h2><p>${textLang(item.summary)}</p></div>`;
 for(const b of $$('.news-tabs button')){
  const isVideo=b.dataset.cmd==='spot:video';
  b.hidden=!items.some(i=>!!i.video===isVideo);
  b.setAttribute('aria-pressed',String(isVideo===video));
 }
 const play=`<span class="video-art"><img src="${src}" alt=""><time>${item.duration}</time></span>`+content+
  `<span class="news-action">${icon('play')}${t('在 B 站观看','Watch on Bilibili')}${icon('ext')}</span>`;
 const update=`<img class="scene-art" src="${src}" alt="" fetchpriority="high"><div class="veil"></div>`+content+
  cb('spot:read',t('查看更新','Release notes')+icon('right'),'news-action');
 $('.story-panel').innerHTML='<div class="news-body'+(video?' cinema':'')+'">'+(video?link('https://www.bilibili.com/video/'+item.video+'/',play,'watch',true):update)+'</div>';
 $('.pager').hidden=list.length<2;
 $('.page-label').textContent=(highlight+1)+' / '+list.length;
}
function showHighlight(key){
 touched=true;
 if(key==='read'){
  const item=storyList()[highlight];
  if(!item.details){
   if(portal)location.hash='updates';else go('notes');
   return;
  }
  const text=item.details.map((part,i)=>i%2?'<p>'+textLang(part)+'</p>':'<h3>'+textLang(part)+'</h3>').join('');
  const more=portal?link('#updates',t('全部更新','All updates'),'outline',false):cb('do:notes',t('本机版本记录','Local release notes'),'outline');
  const download=desktop?cb('update',icon('download')+t('检查更新','Check updates'),'primary'):link(base+'#download',icon('download')+t('下载桌面版','Get desktop app'),'primary',!portal);
  sheet('v'+item.version+' · '+t(...item.title),text+'<div class="tail">'+more+download+'</div>','news-note');
  return;
 }
 const size=storyList().length;
 if(key==='prev'||key==='next')highlight=(highlight+size+(key==='next'?1:-1))%size;
 else{videoMode=key==='video';highlight=0}
 drawSpot();
}
async function refreshHighlights(){
 drawSpot();
 if(Date.now()<loadedUntil||loadingHighlights)return;
 loadingHighlights=true;
 // The installed app uses its packaged list immediately and can receive new
 // announcements from the official website without replacing the binary.
 const load=async (url,remote=false)=>{
  try{
   const list=parseHighlights(await readURL(url,remote));
   if(!list.length)return false;
   if(!touched||items===fallback){
    items=list;
    if(opened)drawSpot();
   }
   return true;
  }catch{return false}
 };
 try{
  if(items===fallback)await load(artRoot+'highlights.json');
  const ok=desktop?await load('/local/community/highlights',true):
   (items!==fallback&&loadedUntil===0)||await load(artRoot+'highlights.json');
  loadedUntil=Date.now()+(ok?900000:60000);
 }finally{loadingHighlights=false}
}
function communityInfo(){
 const label=t('总人数包含早期下载量估算，可能与后续统计的用户重叠。','The estimate includes early downloads and may count some people twice.');
 const qq=`<span>${t('QQ 用户群','QQ group')}</span><strong class="number">${group}</strong>${icon('copy')}<span class="qq-hint" role="status"></span>`;
 sheet(t('社区信息','Community info'),`<div class="figures">
  <span>${icon('people')}${t('用户人数约','Estimated users')}<strong id="readers">—</strong></span>
  <span class="live"><i class="pulse" aria-hidden="true"></i>${t('近 30 分钟活跃','Active · 30 min')}<strong id="active">—</strong></span>
  ${cb('qq',qq,'qq',t('复制 QQ 群号 ','Copy QQ group number ')+group)}
 </div><p>${label}</p>`,'numbers');
 refreshTotals();
}
let totals=null,nextTotals=0,reading,copyTimer;
function renderTotals(){
 if(!opened||!$('#readers'))return;
 if(portal){
  // The site already polls and handles consent, so reuse that response.
  const field=id=>document.getElementById(id);
  const show=field('user-count')&&!field('user-count').hidden;
  $('#readers').textContent=(show&&field('user-total')?.textContent)||'—';
  $('#active').textContent=(show&&!field('active-meter')?.hidden&&field('user-active')?.textContent)||'—';
 }else{
  $('#readers').textContent=number(totals?.users);
  $('#active').textContent=number(totals?.active);
 }
}
async function refreshTotals(){
 if(!opened||document.hidden||!$('#readers'))return;
 renderTotals();
 if(portal||reading||Date.now()<nextTotals)return;
 reading=true;
 try{
  const data=await readURL(desktop?'/local/community/metrics':base+'api/users',desktop);
  // Match the public counter, including its pre-December 19 download estimate.
  totals={users:countOK(data.users)?304+data.users:null,active:data.minutes===30?data.active:null};
  nextTotals=Date.now()+60000;
 }catch{totals=null;nextTotals=Date.now()+15000}
 finally{reading=false;renderTotals()}
}
if(portal){
 const counter=document.getElementById('user-count');
 if(counter)new MutationObserver(renderTotals).observe(counter,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
}else{
 setInterval(refreshTotals,60000);
 window.addEventListener('online',refreshTotals);
 document.addEventListener('visibilitychange',refreshTotals);
}
async function copyGroup(){
 const number=$('.qq .number'),hint=$('.qq-hint');
 if(!number||!hint)return;
 clearTimeout(copyTimer);
 try{
  await navigator.clipboard.writeText(group);
  hint.textContent=t('群号已复制','Copied');
 }catch{
  const range=document.createRange();range.selectNodeContents(number);
  const selection=shadow.getSelection?.()||window.getSelection();
  selection.removeAllRanges();selection.addRange(range);
  hint.textContent=t('请手动复制','Copy manually');
 }
 copyTimer=setTimeout(()=>{hint.textContent=''},2200);
}
function engagement(p){
 const info=[
  ['comment',p.comments,t('评论','Comments'),false],
  ['star',p.saves,t('收藏','Saves'),p.saved],
  ['like',p.likes,t('点赞','Likes'),p.liked]
 ];
 return '<div class="stats">'+info.filter(([,n,,marked])=>countOK(n)||marked).map(([glyph,n,name,marked])=>{
  const label=countOK(n)?name+' '+number(n):t('已收藏','Saved');
  return `<span title="${label}" aria-label="${label}" class="${marked?'marked':''}">${icon(glyph)}${countOK(n)?number(n):''}</span>`;
 }).join('')+'</div>';
}
function dateLabel(n){
 if(!countOK(n))return '';
 const date=new Date(n*1000),delta=Math.floor(Date.now()/1000)-n;
 if(!Number.isFinite(date.getTime()))return '';
 const ago=Math.max(0,Math.floor(delta/(delta<3600?60:3600)));
 const label=delta<60?t('刚刚','Just now'):delta<3600?t(ago+' 分钟前',ago+'m ago'):
   delta<86400?t(ago+' 小时前',ago+'h ago'):date.toLocaleDateString(t('zh-CN','en-US'),{month:'short',day:'numeric',...(date.getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})});
 return `<time datetime="${date.toISOString()}" title="${esc(date.toLocaleString())}">${esc(label)}</time>`;
}
function tile(p){
 const meta=avatar(p.author)+'<span class="author">'+esc(p.author.name)+'</span>'+reviewerBadge(p.author);
 return `<article data-post="${p.id}">
   <button type="button" class="work" data-cmd="detail:${p.id}" title="${esc(p.title)}">
    <div class="preview">${img(p)}${p.project?'<span class="use">'+icon('template')+t('可套用','Remix')+'</span>':''}</div>
    <h3>${esc(p.title)}</h3>
    ${engagement(p)}
   </button>
   <div class="by">${link(community+'creator/'+Number(p.author.id),meta,'author-link')}${dateLabel(p.published)}</div>
  </article>`;
}
function startPanel(){
 const buttons=chips().filter(([k])=>['new','scene','open','post'].includes(k)).map(([k,glyph,name])=>action(k,launchIcon(k)+'<span>'+name+'</span>','quick '+k)).join('');
 let bottom=action('tools',icon('tools')+'<div><b>'+t('创作者工具箱','Creator tools')+'</b><small>'+t('头像、角色、游戏素材与音效','Avatars, characters, game assets and audio')+'</small></div>'+icon('right'),'recent');
 if(!portal&&A.s){
  const title=esc(A.s?.name||A.s?.title||document.getElementById('title')?.textContent||t('未命名工程','Untitled'));
  bottom=action('resume',icon('time')+'<div><b>'+(restored||!starting?t('继续编辑','Resume editing'):t('打开示例','Open sample'))+'</b><small>'+title+'</small></div>'+icon('right'),'recent');
 }else if(privateUser)bottom=action('library',icon('folder')+'<div><b>'+t('本机工程','Local projects')+'</b><small>'+t('最近打开','Recent files')+'</small></div>'+icon('right'),'recent');
 return `<section class="start">
   <div class="title"><h2>${t('开始创作','Start creating')}</h2>${cb('create',t('全部','All')+icon('right'),'more')}</div>
   <div class="quickgrid">${buttons}</div>
   ${bottom}
  </section>`;
}
function empty(text,kind='retry'){
 return `<div class="empty">${icon(kind==='retry'?'world':'search')}<p>${esc(text)}</p>${kind==='sign'?link(community+'continue',t('登录','Sign in'),'primary'):kind==='clear'?cb('nav:home',t('返回首页','Home'),'outline'):cb('refresh',t('重新加载','Retry'),'outline')}</div>`;
}
function tabbar(){
 const names=tabs(),list=['recommend','featured','popular','latest','projects','following'];
 const label=mode==='recommend'?t('换一批','Shuffle'):t('刷新','Refresh');
 return `<div class="filter"><div class="filters">${list.map(k=>cb('tab:'+k,names[k],mode===k?'active':'')).join('')}</div>
 ${cb('refresh',icon('refresh')+'<span>'+label+'</span>','more',label)}</div>`;
}
// Keep ranking local, unpersonalized, and stable while scrolling. A small
// shuffle lets less popular posts surface when the visitor asks for a refresh.
function recommend(posts,lastAuthors){
 const now=Date.now()/1000;
 const score=n=>countOK(n)?n:0;
 const pool=posts.map(p=>{
  const days=Math.max(0,now-score(p.published))/86400;
  const signals=score(p.likes)+1.2*score(p.comments)+1.5*score(p.saves);
  const rank=2.5/(1+days/5)+Math.min(2.5,Math.log1p(signals))+
    (p.featured ? .85 : 0)+(p.project ? .35 : 0)+Math.random()*2;
  return {p,rank};
 });
 const result=[];
 while(pool.length){
  let index=0,best=-Infinity;
  for(const [i,{p,rank}] of pool.entries()){
   const penalty=lastAuthors.reduce((sum,author,j)=>sum+(author===p.author.id?1.05+j*.5:0),0);
   if(rank-penalty>best){index=i;best=rank-penalty}
  }
  const item=pool.splice(index,1)[0].p;
  result.push(item);lastAuthors.push(item.author.id);
  if(lastAuthors.length>4)lastAuthors.shift();
 }
 return result;
}
let stream;
function stopStream(){
 stream?.watch?.disconnect();stream=null;
}
async function batch(view){
 if(view!==stream||!opened||view.busy||view.done)return;
 const {grid,end,feed,query}=view,ranked=feed==='recommend';
 view.busy=true;view.watch?.disconnect();
 const live=()=>view===stream&&opened&&grid.isConnected;
 end.textContent=t('加载作品中…','Loading posts…');
 grid.setAttribute('aria-busy','true');
 try{
  let posts=[];
  if(ranked&&view.page===1){
   // A missing optional shelf must never block browsing all latest posts.
   const [latest,...mix]=await Promise.all([request('latest'),request('featured').catch(()=>null),request('popular').catch(()=>null)]);
   if(!live())return;
   view.next=latest.next;view.page=2;
   const first=new Map();
   for(const set of [latest,...mix])for(const p of set?.items||[])if(!first.has(p.id))first.set(p.id,p);
   view.queue=recommend([...first.values()],view.authors);
  }
  if(view.queue.length)posts=view.queue.splice(0,16);
  else if(view.next){
   const data=await request(ranked?'latest':feed,view.page,query);
   if(!live())return;
   view.page++;view.next=data.next;
   const fresh=data.items.filter(p=>!known.has(p.id));
   posts=ranked?recommend(fresh,view.authors):fresh;
  }
  if(!live())return;
  const add=[];
  for(const item of posts){
   if(known.has(item.id))continue;
   known.set(item.id,item);add.push(tile(item));
  }
  if(grid.querySelector('.placeholder'))grid.replaceChildren();
  grid.classList.remove('skeleton');
  grid.insertAdjacentHTML('beforeend',add.join(''));
  view.done=!view.queue.length&&!view.next;
  if(view.done&&!known.size){
   const text=query?t('没有匹配的作品','No matching posts'):mode==='following'?t('关注的作者还没有公开作品','No new posts from followed creators'):mode==='saved'?t('还没有收藏作品','Nothing saved yet'):t('这里还没有公开作品','No public posts yet');
   end.innerHTML=empty(text,query?'clear':'retry');
  }else if(view.done){
   end.innerHTML='<span>'+t('已看完全部作品','You’re all caught up')+'</span>'+cb('top',t('回到顶部','Back to top'),'more');
  }else{
   end.innerHTML=cb('load',t('加载更多','Load more'),'outline');
   view.watch?.observe(end);
  }
 }catch(err){
  if(!live())return;
  if(!known.size){grid.replaceChildren();grid.classList.remove('skeleton')}
  const needsAuth=[401,403].includes(err?.status);
  end.innerHTML=needsAuth?empty(t('请登录查看个人内容','Sign in to view your activity'),'sign'):
   '<span>'+t('暂时无法加载作品','Could not load posts')+'</span>'+cb('load',t('重试','Retry'),'outline');
 }finally{view.busy=false;grid.removeAttribute('aria-busy')}
}
function loadPage(){
 stopStream();
 const overview=which==='home'&&!search,feed=$('#feed');
 if(!feed)return;
 known.clear();
 $('#sub').innerHTML=overview?'':search?`<div class="title headline"><h1>${t('搜索结果','Search results')} <span>${esc(search)}</span></h1>${cb('clear',icon('close')+t('清除','Clear'),'more')}</div>`:
 `<div class="title headline"><h1>${which==='saved'?t('我的收藏','Saved'):t('社区','Community')}</h1>${action('post',icon('upload')+t('发布作品','Publish'),'outline')}</div>`;
 for(const n of $$('nav [data-cmd]')){
  if(n.dataset.cmd==='nav:'+which)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');
 }
 const viewport=$('#scroll');
 viewport.scrollTop=0;
 feed.innerHTML=(overview?'<div class="lead">'+bulletin()+startPanel()+'</div>':'')+
  (search||which==='saved'?'':tabbar())+
  '<div class="tiles skeleton">'+Array(4).fill('<div class="placeholder"></div>').join('')+'</div><div class="end" role="status"></div>';
 if(overview)refreshHighlights();
 const active=$('.filters .active');
 if(active){
  active.setAttribute('aria-current','true');
  const wrap=active.parentElement;
  if(active.offsetLeft+active.clientWidth>wrap.offsetLeft+wrap.clientWidth)wrap.scrollLeft=active.offsetLeft-wrap.offsetLeft-6;
 }
 const view=stream={grid:$('.tiles'),end:$('.end'),feed:search?'latest':mode,query:search,
   authors:[],queue:[],page:1,next:true,busy:false,done:false};
 if(window.IntersectionObserver){
  view.watch=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting))batch(view);
  },{root:viewport,rootMargin:'0px 0px 300px 0px'});
 }
 batch(view);
}
function sheet(title,body,name){
 closingPrefs?.();
 const panel=$('.sheet');
 modalFocus=shadow.activeElement;
 panel.className='sheet '+name;panel.innerHTML=`<div class="title"><h2 id="choice-title">${esc(title)}</h2>${cb('close',icon('close'),'ib',t('关闭','Close'))}</div>${body}`;
 $('.scrim').hidden=false;$('aside').inert=true;$('.workspace').inert=true;
 panel.focus({preventScroll:true});
}
function hideSheet(){
 closingPrefs?.();
 $('.scrim').hidden=true;$('aside').inert=false;$('.workspace').inert=false;
 $('.sheet').replaceChildren();modalFocus?.focus({preventScroll:true});modalFocus=null;
}
function messages(){
 const unread=Math.max(0,Number(privateUser?.unread)||0);
 const sections=[
  ['all','bell',t('全部通知','All notices')],['unread','time',t('未读','Unread')+(unread?' · '+unread:'')],
  ['likes','like',t('点赞','Likes')],['followers','people',t('新增粉丝','Followers')],
  ['comments','comment',t('评论','Comments')],['projects','folder',t('工程动态','Projects')],
  ['mentions','person',t('@ 我的','Mentions')],['messages','paper',t('私信','Messages')],
  ['income','sparkle',t('收益','Earnings')],['system','news',t('系统通知','System')]
 ];
 const rows=sections.map(([key,glyph,label])=>link(community+'notifications?filter='+key,icon(glyph)+esc(label)+icon(desktop?'ext':'arrow'))).join('');
 sheet(t('消息中心','Notifications'),'<div class="message-links">'+rows+'</div>','message-sheet');
}
function create(){
 const grid=chips().map(([k,glyph,name,detail])=>action(k,launchIcon(k)+'<b>'+name+'</b><small>'+detail+'</small>','choice '+k)).join('');
 sheet(t('创作','Create'),'<div class="choices">'+grid+'</div><div class="tail">'+action('library',icon('folder')+t('浏览本机工程','Browse local projects')+icon('right'),'more')+action('sound',icon('audio')+t('音效库','Sounds')+icon('right'),'more')+'</div>','create-sheet');
}
function reviewerBadge(u){
 return u?.reviewerBadge===true?'<b class="reviewer-title">'+t('审核员','Reviewer')+'</b>':'';
}
function detail(id){
 const p=known.get(+id);if(!p)return;
 const title=link(community+'creator/'+Number(p.author.id),avatar(p.author)+esc(p.author.name)+reviewerBadge(p.author),'author-link');
 const remix=p.project||p.kind!=='cover'?portal?link(editor+'#post-'+p.id,icon('template')+t('套用到编辑器','Open in editor'),'primary'):cb('apply:'+p.id,icon('template')+t('套用到编辑器','Open in editor'),'primary'):'';
 sheet(p.title,`<div class="full">${img(p,'eager')}</div><div class="detailmeta">${title}
  ${engagement(p)}</div>
  ${p.caption?'<p class="caption">'+esc(p.caption.slice(0,440))+'</p>':''}
  <div class="tail">${link(community+'post/'+p.id,t('查看作品与评论','Post and comments')+icon('ext'),'outline',!portal)}${remix}</div>`,'preview-sheet');
 const meta=window.athPostDetails(p,privateUser,desktop?null:path=>readURL(base+'api/community/'+path));
 if(meta)$('.sheet .detailmeta').after(meta);
 // Older feeds omit totals. Fetch public comment counts only on demand.
 if(!desktop&&!countOK(p.comments)){
  const stats=$('.sheet .detailmeta .stats');
  readURL(base+'api/community/comments/'+p.id).then(page=>{
   if(!stats?.isConnected||!countOK(page?.total)||known.get(+id)!==p)return;
   p.comments=page.total;
   stats.outerHTML=engagement(p);
   const card=$('article[data-post="'+p.id+'"] .stats');
   if(card)card.outerHTML=engagement(p);
  }).catch(()=>{});
 }
}
function doSearch(){
 if(!opened)return;
 const q=$('#search').value.trim().slice(0,48);
 if(q===search)return;
 search=q;which=q?'community':'home';mode=q?'latest':'recommend';loadPage();
}
function navigate(k,filter='recommend'){
 if((filter==='following'||filter==='saved')&&(desktop||!privateUser)){
  window.open(community+filter,portal?'_self':'_blank','noopener,noreferrer');return;
 }
 search='';$('#search').value='';which=k;mode=filter;
 loadPage();
}
function clicked(e){
 if(!e.target.closest('.account-details summary'))closeAccount();
 if(e.target===$('.scrim')){hideSheet();return}
 const el=e.target.closest('[data-cmd]');
 if(!el)return;
 e.stopPropagation();e.preventDefault();
 const [cmd,arg]=el.dataset.cmd.split(':');
 if(cmd==='do')go(arg);
 else if(cmd==='create')create();
 else if(cmd==='messages')messages();
 else if(cmd==='prefs')customize();
 else if(cmd==='detail')detail(arg);
 else if(cmd==='close')hideSheet();
 else if(cmd==='clear')navigate('home');
 else if(cmd==='load'&&stream)batch(stream);
 else if(cmd==='top')$('#scroll').scrollTop=0;
 else if(cmd==='info')communityInfo();
 else if(cmd==='spot')showHighlight(arg);
 else if(cmd==='qq')copyGroup();
 else if(cmd==='tab')navigate(which==='home'?'home':'community',arg);
 else if(cmd==='nav')navigate(arg,['following','saved'].includes(arg)?arg:'recommend');
 else if(cmd==='refresh'){cache.clear();loadPage()}
 else if(cmd==='update')go('update');
 else if(cmd==='apply')go('apply:'+arg);
 else if(cmd==='language')document.getElementById('lang')?.click();
 else if(cmd==='logout')window.athAccess.disconnect();

}
function dismiss(){
 if(!opened||portal)return;
 closeAccount();
 stopStream();opened=false;starting=false;
 if(!$('.scrim').hidden)hideSheet();
 shell.close();
}
let booting,bootFailed,starting=false;
async function go(k){
 if(portal||!window.athAccess?.allowed)return;
 if(booting){
  const panel=$('.sheet');
  const hint=document.createElement('p');hint.className='hint';hint.textContent=t('正在准备编辑器…','Preparing editor…');
  if(!$('.hint'))($('.scrim').hidden?$('.toolbar'):panel).append(hint);
  await booting;hint.remove();if(!opened||!window.athAccess.allowed)return;
 }
 if(bootFailed){dismiss();bootFailed();return}
 dismiss();
 try{
  if(k.startsWith('apply:'))return await A.openCommunityPost(Number(k.slice(6)));
  if(k==='tools'||k==='sound'){
   if(C.creatorTools?.open)return await C.creatorTools.open(k==='sound'?'sound-library':'');
   window.open(tools+(k==='sound'?'#sound-library':''),'_blank','noopener,noreferrer');return;
  }
  if(k==='resume'){
   if(restored&&!A.space&&A.s?.background.view?.workspace==='3d'&&A.canReframe(A.s.background)){
    restored=false;await A.viewActions.reframe();
   }
   return;
  }
  restored=false;
  if(k==='library'){await A.projectHome.show(true);return}
  const cmd={new:'new-document',scene:'begin-3d',templates:'begin-2d',open:'open-project',gallery:'workshop',post:'publish-artwork',notes:'whats-new',update:'update'}[k];
  if(cmd)A.run(cmd,k==='new'?'ratio':'');
 }catch(e){A.warn(e)}
}
async function account(){
 const gen=++accountGeneration;
 const last=privateUser?.id;
 if(!portal)privateUser=window.athAccess?.profile;
 else try{
  const data=await readURL(base+'api/community/session');
  if(gen!==accountGeneration)return;
  const verified=data.user?.supporter===true?await I?.accept(data.user):null;
  if(gen!==accountGeneration)return;
  privateUser=data.user&&!data.user.blocked?{...data.user,decoration:verified}:null;
 }catch{if(gen!==accountGeneration)return;privateUser=null}
 if(portal&&last!==privateUser?.id){
  cache.clear();
  // The public feed may have finished before the session request. Keep its
  // visible cards clickable. Discard any personal feed on an account change.
  if(opened&&['following','saved'].includes(mode)){
   hideSheet();known.clear();navigate('home');
  }
 }
 if(!opened)return;
 resetPrefs();
 profile();
 const old=$('.start');
 if(old)old.outerHTML=startPanel();
}
let accountGeneration=0;
function open(){
 if(!portal&&!window.athAccess?.allowed)return;
 if(!shadow)make();
 if(!portal){
  if(A.space){A.viewActions['library-view']();return}
  if(A.projectHome?.visible)A.projectHome.dismiss();
  if(A.s){A.desk?.closeMenu();A.finishEdit?.()}
  const back=$('.back');
  back.innerHTML=icon(starting?'edit':'back')+'<span>'+(starting?t('进入编辑器','Open editor'):t('返回编辑器','Back to editor'))+'</span>';
  if(!shell.open){
   shell.showModal();const main=$('main');main.tabIndex=-1;main.focus({preventScroll:true});
  }
 }
 opened=true;
 account();
 navigate('home');
}
function respondToKeys(e){
 if(!opened||(!portal&&!window.athAccess?.allowed))return;
 const modal=!$('.scrim').hidden;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!modal){
  e.preventDefault();e.stopImmediatePropagation();$('#search').focus();$('#search').select();return;
 }
 if(e.key==='Escape'){
  e.preventDefault();e.stopImmediatePropagation();
  if(closeAccount(true))return;
  if(modal)hideSheet();
  else if($('#search').value){$('#search').value='';doSearch()}
  else if(which!=='home')navigate('home');
  else if(!portal)go('resume');
 }
}
window.addEventListener('keydown',respondToKeys,true);
if(portal){
 const route=()=>{
  const landing=!location.hash||['#home','#discover','#community'].includes(location.hash);
  portal.hidden=!landing;
  document.documentElement.toggleAttribute('data-discovery',landing);
  if(!landing){
   stopStream();opened=false;
   if(shadow&&!$('.scrim').hidden)hideSheet();
   if(/^#[a-z0-9-]+$/i.test(location.hash))requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
   return;
  }
  open();if(location.hash==='#community')navigate('community');
 };
 window.addEventListener('hashchange',route);
 window.addEventListener('pageshow',e=>{if(e.persisted)route()});
 window.addEventListener('focus',()=>{if(opened)account()});
 try{
  const ch=new BroadcastChannel('ath-community-access');
  ch.onmessage=ev=>{
   if(ev.data==='signed-out'){
    ++accountGeneration;cache.clear();known.clear();privateUser=null;
    if(opened){hideSheet();resetPrefs();profile();navigate('home')}
   }else if(ev.data==='signed-in'&&opened)account();
  };
 }catch{}
 document.addEventListener('ath-language',()=>{
  if(shadow){closingPrefs?.();shadow.replaceChildren();make();if(opened){account();navigate(which,mode)}}
 });
 route();
}else{
 window.addEventListener('ath-access-paused',()=>{
  stopStream();cache.clear();known.clear();if(opened)hideSheet();
  privateUser=null;resetPrefs();
 });
 window.addEventListener('ath-access-refreshed',()=>{if(opened){account();if(!stream)navigate('home')}});
 window.athHome={open,handles:hash=>!!routeAction(hash),get visible(){return opened},dismiss,
   canImport:()=>opened&&!booting&&window.athAccess.allowed&&$('.scrim').hidden&&!!A.s,
   prepare(start,recover){
    starting=true;open();
    window.athLaunch?.home(shell,$('.brand img'));
    booting=start().catch(e=>{bootFailed=()=>recover(e)}).finally(()=>{booting=null});
   },
   launch:async(hash,resume)=>{
   bootFailed=null;
  restored=!!resume;
   const request=routeAction(hash);
  if(!request){if(!opened)open();else if($('.start'))$('.start').outerHTML=startPanel();return}
  try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
  if(request==='open'){
   // A new document cannot carry the previous page's picker activation.
   open();
   sheet(t('打开本机工程','Open local project'),'<p class="caption">'+t('从这台电脑选择 .athumb、.cccover 或 JSON 工程。文件在本机读取。','Choose an .athumb, .cccover or JSON project. Your file stays on this computer.')+'</p><div class="tail">'+action('library',t('本机工程库','Local projects'),'outline')+action('open',icon('folder')+t('选择工程文件','Choose project file'),'primary')+'</div>','open-sheet');
   return;
  }
  await go(request);
 }};
}
})();
