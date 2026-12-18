const files=["index.html","ambient.mp3","manifest.webmanifest","icon-192.png","icon-512.png"],rev='037852296d2e54',root=self.registration.scope,prefix='physics-full:'+root+':',live=prefix+rev;
const loc=f=>new URL(f,root).href;
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const versions=async()=>(await caches.keys()).filter(k=>k.startsWith(prefix));
async function current(){const keys=await versions();for(const k of [live,...keys.filter(k=>k!==live)])if(keys.includes(k)&&await caches.match(loc('index.html'),{cacheName:k}))return k}
let saving;
async function save(port){
 const before=await current();
 if(before===live)return;
 const cache=await caches.open(live);
 try{
 const pending=files.filter(f=>f!=='index.html');
 for(let i=0;i<pending.length;i+=5){
 const results=await Promise.allSettled(pending.slice(i,i+5).map(async f=>{
 const res=await fetch(loc(f),{cache:'reload'});if(!res.ok||res.redirected)throw Error(f);
 await cache.put(loc(f),res);
 }));
 for(const a of results)if(a.status==='rejected')throw a.reason;
 port.postMessage({progress:Math.min(99,Math.round((i+5)*100/files.length))})
 }
 const home=await fetch(loc('index.html'),{cache:'reload'});if(!home.ok)throw Error('index.html');
 await cache.put(loc('index.html'),home);
 }catch(e){await caches.delete(live);throw e}
 for(const name of await versions())if(name!==live)await caches.delete(name)
}
self.addEventListener('message',e=>{
 const port=e.ports[0];if(!port)return;
 e.waitUntil((async()=>{
 try{
 if(e.data==='save'){if(!saving)saving=save(port).finally(()=>{saving=null});await saving}
 if(e.data==='clear'){if(saving)await saving;for(const name of await versions())await caches.delete(name)}
 const copy=await current();port.postMessage({saved:!!copy,old:!!copy&&copy!==live})
 }catch(err){port.postMessage({error:String(err)})}
 })())
});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||!u.href.startsWith(root))return;
 const path=u.href.split('?')[0].slice(root.length)||'index.html';
 if(!files.includes(path))return;
 e.respondWith((async()=>{
 try{const r=await fetch(e.request);if(r.ok||r.status<500)return r}catch{}
 const k=await current();return (k&&await caches.match(loc(path),{cacheName:k}))||Response.error()
 })())
});
