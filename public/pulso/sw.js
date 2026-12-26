// Only public immutable app assets. No cache for health data, requests or worker messages.
const PREFIX='vigorix-pulso-shell-'
const NAME=PREFIX+'20261226-03'
const assets='index.html boot.js app.css app.js icons.js icon.svg icon-192.png icon-512.png manifest.webmanifest contours.svg health.js food.js food-data.js portions.js cart.js start.js training.js training-data.js vault.js profile.js reports.js transfer.js reader.js apple.js sax.js'.split(' ')
const url=path=>new URL(path,self.registration.scope).href
const allowed=new Set(assets.map(url))
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(NAME)
 await cache.addAll(assets.map(path=>new Request(url(path),{cache:'reload'})))
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==NAME)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const target=req.url===self.registration.scope?url('index.html'):req.url
 if(!allowed.has(target))return
 event.respondWith((async()=>{
  const cache=await caches.open(NAME)
  return (await cache.match(target))||fetch(req)
 })())
})
