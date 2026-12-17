'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const port = Number(process.env.PORT || 5173);
const files = new Set(['index.html','site.css','explore.css','site.js','flight-log.js','flights.js',
  'operations.js','explore.js','trajectory.js','transfer.js','profile-view.js','app.webmanifest','offline.js','sw.js',
  '991ef2dcfcd94c0f95050b657d1c6134.png','NO IMAGE.png','XIMA.jpg','YoutubeIMA.jpg']);
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};
const allowed = key => files.has(key) || /^images\/[a-z0-9._-]+\.(svg|webp|jpg|png)$/i.test(key);

function client(){
  const stream=new EventSource('/__changes');
  const key='inspace.local.scroll:'+location.href;
  let page;
  try {page=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key);}catch{}
  if(page) requestAnimationFrame(()=>{
    window.scrollTo({top:page.y,behavior:'instant'});
    const ov=document.querySelector('.overlay.active');
    if(ov) ov.scrollTop=page.ov;
  });
  const reload=()=>{
    try{sessionStorage.setItem(key,JSON.stringify({y:scrollY,ov:document.querySelector('.overlay.active')?.scrollTop}));}catch{}
    location.reload();
  };
  stream.onmessage=event=>{
    const names=JSON.parse(event.data);
    const used=names.filter(name=>name.startsWith('images/')||Array.from(document.querySelectorAll('script[src],link[href],img[src]')).some(e=>new URL(e.src||e.href).pathname==='/'+name)||name===(location.pathname.slice(1)||'index.html'));
    if(used.some(name=>!name.endsWith('.css')))return reload();
    for(const name of used){
      const old=Array.from(document.querySelectorAll('link[rel=stylesheet]')).find(e=>new URL(e.href).pathname==='/'+name);
      if(!old)continue;
      const next=old.cloneNode();
      next.href='/'+name+'?v='+Date.now();
      next.onload=()=>old.remove();
      next.onerror=()=>next.remove();
      old.after(next);
    }
  };
  window.addEventListener('pagehide',()=>stream.close());
  window.addEventListener('pageshow',e=>{if(e.persisted)reload();});
}
const peers=new Set(), pending=new Set();
let timer;
function changed(key){
  if(!allowed(key))return;
  pending.add(key);
  clearTimeout(timer);
  timer=setTimeout(()=>{
    const msg='data: '+JSON.stringify([...pending])+'\n\n';
    for(const peer of peers) peer.write(msg);
    pending.clear();
  },35);
}
function startPreview({localFiles=new Map(),render=html=>html}={}){
  for(const dir of ['','images/'])fs.watch(path.join(root,dir),(_,name)=>{if(name)changed(dir+name);});
  setInterval(()=>{for(const peer of peers)peer.write(': keepalive\n\n');},15000).unref();
  const server=http.createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(!['127.0.0.1:'+port, 'localhost:'+port].includes(req.headers.host)||!['GET','HEAD'].includes(req.method)){
      res.writeHead(403);return res.end();
    }
    let key;
    try{key=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';}catch{res.writeHead(400);return res.end();}
    if(key==='__changes'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});
      peers.add(res);res.write('retry: 500\n\n');
      res.on('close',()=>peers.delete(res));return;
    }
    if(!allowed(key)&&!localFiles.has(key)){res.writeHead(404);return res.end();}
    fs.readFile(localFiles.get(key)||path.join(root,key),(err,buf)=>{
      if(err){res.writeHead(404);return res.end();}
      res.setHeader('Content-Type',mime[path.extname(key)]);
      if(key.endsWith('.html'))buf=render(buf.toString(),key).replace('</body>',()=>'<script>('+client.toString()+')()</script></body>');
      res.end(req.method==='HEAD'?undefined:buf);
    });
  });
  return server.listen(port,'127.0.0.1',()=>console.log('http://localhost:'+port+'/'));
}
module.exports=startPreview;
if(require.main===module)startPreview();
