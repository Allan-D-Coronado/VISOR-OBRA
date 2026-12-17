/* Replanteo — copia en el celular para trabajar sin señal.
   App y librerías: se guardan al abrirla con internet. Mapa: se guardan las fotos que ya se vieron. */
const APP="replanteo-app-v2", TILES="replanteo-tiles-v1", FONTS="replanteo-fonts-v1", MAX_TILES=1500;
const SHELL=["./","index.html","lib/leaflet.js","lib/leaflet.css","lib/jszip.min.js"];
const TILE_HOSTS=["server.arcgisonline.com","tile.openstreetmap.org"];

self.addEventListener("install",e=>{e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(
  caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("replanteo-")&&![APP,TILES,FONTS].includes(k)).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim()))});

// La página: primero internet (para recibir mejoras); si no hay señal o tarda más de 4 s, la copia guardada.
async function pagina(req){
  const c=await caches.open(APP);
  try{
    const r=await Promise.race([fetch(req),new Promise((_,no)=>setTimeout(()=>no(new Error("lento")),4000))]);
    if(r&&r.ok)c.put("index.html",r.clone());
    return r;
  }catch(e){return (await c.match("index.html"))||(await c.match("./"))||Response.error()}
}
async function primeroCopia(req,cache,limite){
  const c=await caches.open(cache);const hit=await c.match(req);if(hit)return hit;
  try{const r=await fetch(req);
    if(r&&r.ok&&r.type!=="opaque"){await c.put(req,r.clone());if(limite)recortar(c,limite)}
    return r;
  }catch(e){return Response.error()}
}
let puestos=0;
async function recortar(c,limite){if(++puestos%50)return;const ks=await c.keys();for(let i=0;i<ks.length-limite;i++)await c.delete(ks[i])}

self.addEventListener("fetch",e=>{
  const req=e.request;if(req.method!=="GET")return;const u=new URL(req.url);
  if(u.origin===location.origin){
    if(req.mode==="navigate"||/\/(index\.html)?$/.test(u.pathname))e.respondWith(pagina(req));
    else e.respondWith(primeroCopia(req,APP));
  }else if(TILE_HOSTS.some(h=>u.hostname===h||u.hostname.endsWith("."+h)))e.respondWith(primeroCopia(req,TILES,MAX_TILES));
  else if(u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com")e.respondWith(primeroCopia(req,FONTS));
});
