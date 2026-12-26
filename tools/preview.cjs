'use strict';
// Local development server. Serve only the editor (or a staged web release).
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const site=process.argv.includes('--site');
const base=path.resolve(__dirname,site?'../dist/amosgame':'../editor');
const mime={woff2:'font/woff2',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json; charset=utf-8',webp:'image/webp',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',zip:'application/zip',txt:'text/plain; charset=utf-8',sha256:'text/plain'};
const server=http.createServer((req,res)=>{
 const fail=code=>{res.writeHead(code);res.end()};
 if(site&&req.method==='POST'&&req.url==='/athumbnail/api/activity')return fail(204);
 if(!['GET','HEAD'].includes(req.method))return fail(405);
 let url;
 try{url=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{return fail(400)}
 if(/[\x00-\x1f\\:]/.test(url)||url.split('/').includes('..'))return fail(400);
 if(site&&url==='/athumbnail'){res.writeHead(308,{Location:'/athumbnail/'});res.end();return}
 if(site&&url==='/athumbnail/api/users'){res.writeHead(204);res.end();return}
 if(site&&/^\/athumbnail\/api\/community\/(session|posts|feed)$/.test(url)){
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(url.endsWith('/session')?{configured:false,user:null}:{items:[],total:0,page:1}));return
 }
 if(url.endsWith('/'))url+='index.html';
 const file=path.resolve(base,'.'+url);
 if(!file.startsWith(base+path.sep))return fail(403);
 fs.stat(file,(error,info)=>{
  if(error||!info.isFile())return fail(404);
  const ext=path.extname(file).slice(1);
  res.setHeader('Content-Type',mime[ext]||'application/octet-stream');
  res.setHeader('Content-Length',info.size);res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(site&&(ext==='exe'||url.endsWith('/release.json')))res.setHeader('Access-Control-Allow-Origin','*');
  if(ext==='exe')res.setHeader('Content-Disposition','attachment');
  if(req.method==='HEAD')return res.end();
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 });
});
server.listen(Number(process.env.PORT|| (site?4174:4173)),'127.0.0.1',()=>{
 console.log('http://127.0.0.1:'+server.address().port+(site?'/athumbnail/':'/'));
});
