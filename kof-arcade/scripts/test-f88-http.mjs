// Smoke HTTP del build Vite. Ejecutar después de npm run build.
// No sustituye navegador: valida entrega del HTML, JS/CSS y los 20 fondos.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { preview } from "vite";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const dist=path.join(root,"dist"),assets=await fs.readdir(path.join(dist,"assets"));
const server=await preview({root,preview:{host:"127.0.0.1",port:0,open:false}});
const address=server.httpServer.address();assert(address&&typeof address!=="string");
const base="http://127.0.0.1:"+address.port+"/";
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
async function response(url,mime){
  const r=await fetch(new URL(url,base));
  assert.equal(r.status,200,url);
  assert.match(r.headers.get("content-type")??"",mime,url);
  return Buffer.from(await r.arrayBuffer());
}
try{
  const html=(await response("",/text\/html/)).toString();
  const js=html.match(/<script[^>]+src="([^"]+)"/)?.[1],css=html.match(/<link[^>]+href="([^"]+\.css)"/)?.[1];
  assert(js&&css);
  assert((await response(js,/(javascript|ecmascript)/)).length>100000);
  assert((await response(css,/text\/css/)).length>1000);
  const graphics=[...(await fs.readdir(path.join(root,"src/game/stages-mba"))).map(f=>["src/game/stages-mba",f]),...(await fs.readdir(path.join(root,"src/game"))).filter(f=>/^bg_.*\.webp$/.test(f)).map(f=>["src/game",f])];
  assert.equal(graphics.length,20);
  for(const [folder,file] of graphics){
    const {name,ext}=path.parse(file);
    const matches=assets.filter(f=>f.startsWith(name+"-")&&f.endsWith(ext));assert.equal(matches.length,1,file);
    const data=await response("assets/"+matches[0],ext===".png"?/image\/png/:/image\/webp/);
    assert.equal(hash(data),hash(await fs.readFile(path.join(root,folder,file))),file);
  }
  const manifest=JSON.parse((await response("manifest.webmanifest",/(manifest|json)/)).toString());assert(manifest.name);
  const portrait=await response("powers/rey-aldric.png",/image\/png/);assert(portrait.length>10000);
  const sprites=JSON.parse((await response("sprites/reina-hielo/manifest.json",/json/)).toString());assert(sprites);
  console.log("OK Vite HTTP: HTML, JS, CSS, 20 escenarios byte a byte, manifest, poderes y sprites públicos (HTTP 200 y MIME).");
}finally{
  server.httpServer.closeAllConnections?.();await new Promise(resolve=>server.httpServer.close(resolve));
}
