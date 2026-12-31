// Build replaces the immutable release and asset manifest placeholders.
const RELEASE=__MBA_RELEASE__, ASSETS=__MBA_ASSETS__;
const ROOT=new URL(self.registration.scope);
const PREFIX="mba-offline:"+ROOT.pathname+":";
const CACHE=PREFIX+RELEASE;
const entries=new Map(ASSETS.map(a=>[new URL(a.path,ROOT).href,a]));
const index=new URL("index.html",ROOT).href;
const size=ASSETS.reduce((n,a)=>n+a.bytes,0);
let downloading=null;
const listeners=new Set();
async function verified(url,a){
  const r=await fetch(url,{cache:"reload",credentials:"same-origin"});
  if(!r.ok||r.status!==200)throw Error("Recurso no disponible: "+a.path);
  const bytes=await r.clone().arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(bytes.byteLength!==a.bytes||digest!==a.sha)throw Error("Versión de recurso incorrecta: "+a.path);
  return r;
}
async function getCached(cache,url,a){
  const old=await cache.match(url);
  if(old)return old;
  const r=await verified(url,a);await cache.put(url,r.clone());return r;
}
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Initial small shell only. Full art/audio download requires an explicit user action.
  await getCached(cache,index,entries.get(index));
  for(const a of ASSETS.filter(a=>/^(?:assets\/.*\.(?:js|css)|assets\/menu_(?:banner|floor)-.*|icon-\d+\.png|manifest\.webmanifest)$/.test(a.path))){await getCached(cache,new URL(a.path,ROOT).href,a);}
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=="GET"||req.headers.has("Range")||url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
  const isHome=req.mode==="navigate"&&(url.pathname===ROOT.pathname||url.pathname===new URL(index).pathname);
  const key=isHome?index:url.href;
  const a=entries.get(key);if(!a)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{return await getCached(cache,key,a);}catch{
      // An uncached wrong-version asset must not run with old code.
      return new Response("Recurso de esta versión no disponible. Conéctate o cierra y vuelve a abrir el juego.",{status:503,headers:{"Content-Type":"text/plain;charset=utf-8"}});
    }
  })());
});
const send=(port,message)=>{try{port.postMessage(message);}catch{}};
async function status(){
  const cache=await caches.open(CACHE);const keys=new Set((await cache.keys()).map(r=>r.url));
  const saved=ASSETS.filter(a=>keys.has(new URL(a.path,ROOT).href)).reduce((n,a)=>n+a.bytes,0);
  return {type:"status",release:RELEASE,saved,total:size,ready:saved===size};
}
async function fill(){
  const cache=await caches.open(CACHE);
  let done=0,next=0,failed=false;
  const work=async()=>{
    while(!failed&&next<ASSETS.length){
      const a=ASSETS[next++];try{await getCached(cache,new URL(a.path,ROOT).href,a);}catch(e){failed=true;throw e;}
      done+=a.bytes;
      for(const port of listeners)send(port,{type:"progress",saved:done,total:size});
    }
  };
  // allSettled prevents surviving background downloads after a failed request.
  const results=await Promise.allSettled([work(),work(),work()]);
  const failure=results.find(r=>r.status==="rejected");if(failure)throw failure.reason;
  return status();
}
self.addEventListener("message",event=>{
  const port=event.ports[0];if(!port)return;
  const type=event.data?.type;
  if(type==="status"){event.waitUntil(status().then(s=>send(port,s)).catch(()=>send(port,{type:"error",message:"No se pudo leer el almacenamiento."})));return;}
  if(type!=="download")return;
  listeners.add(port);
  if(!downloading)downloading=fill().then(s=>{for(const p of listeners)send(p,s);}).catch(()=>{for(const p of listeners)send(p,{type:"error",message:"Descarga incompleta. Comprueba la conexión y el espacio disponible; puedes reintentar."});}).finally(()=>{listeners.clear();downloading=null;});
  event.waitUntil(downloading);
});
