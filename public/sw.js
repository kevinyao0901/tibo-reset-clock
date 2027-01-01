const NAME='tibo-reset-v15-1';
const FILES=['/','/index.html','/manifest.webmanifest','/app.js?v=15','/style.css?v=7','/ui.js','/postcard.js','/postcard.css','/date-window.js','/map.js','/globe.js','/sun.js','/planet.js','/reset.js','/earth-day.jpg','/earth-night.jpg','/data.js',
  '/insights.css','/history.js','/insights.js?v=14','/lib/weekly.mjs','/lib/performance.mjs',
  '/comparison.js','/comparison.css','/lib/signals.mjs','/tibo.png',
  '/performance.js','/performance.css','/language.js','/language.css','/weekly-log.json','/replay.json',
  '/lib/parse.mjs','/lib/mirror.mjs','/seed.json','/land.json','/cities.json','/inter.woff2','/mobile-qr.svg',
  '/icon.svg','/icon-192.png','/icon-512.png','/apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(NAME);
  await cache.addAll(FILES);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('tibo-reset-')&&k!==NAME).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin)return;
  const key=url.pathname==='/'?'/':url.pathname+url.search;
  if(FILES.includes(key)) event.respondWith(fetch(req).catch(()=>caches.match(key)));
});
