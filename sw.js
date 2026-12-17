'use strict';
// A single github.io origin may host other projects. Never intercept their
// navigations, remove their caches or store external embeds.
const base=self.registration.scope;
const prefix='inspace:'+base+':';
const cacheName=prefix+'v5';
const url=path=>new URL(path,base).href;
const shell=new Set([
  'index.html','site.css','explore.css','site.js','transfer.js','profile-view.js','trajectory.js',
  'flights.js','flight-log.js','operations.js','explore.js','app.webmanifest','offline.js',
  'images/inspace.svg','images/vehicle.svg','images/liftoff.webp',
  'images/earth.jpg','images/moon.jpg','images/mars.jpg',
  'images/icon-192.png','images/icon-512.png','991ef2dcfcd94c0f95050b657d1c6134.png'
].map(url));

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll([...shell].map(key=>new Request(key,{cache:'reload'})));
  await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(base))return;
  const target=new URL(request.url);
  target.search='';
  target.hash='';
  const key=target.href===base?url('index.html'):target.href;
  if(!shell.has(key))return;
  // Always revalidate online, including flights.js after a Pages publication.
  const network=fetch(request,{cache:'no-cache'});
  event.waitUntil(network.then(async response=>{
    if(response.ok&&!response.redirected){
      const copy=response.clone();
      await (await caches.open(cacheName)).put(key,copy);
    }
  }).catch(()=>{}));
  event.respondWith(network.then(response=>{
    if(response.status>=500)throw Error('Unavailable');
    return response;
  }).catch(async()=>await caches.match(key,{cacheName})||Response.error()));
});
