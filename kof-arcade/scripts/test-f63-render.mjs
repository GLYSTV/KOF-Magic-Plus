// Canvas real: perfiles, color de escenario, impacto localizado y escena completa.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
import {createRequire} from "node:module";
const {Image,createCanvas} = createRequire(import.meta.url)("@napi-rs/canvas");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const pending=[];
globalThis.Image=class extends Image {
  set src(v) {
    const file=String(v).startsWith("/sprites/")?root+"/public"+v:path.isAbsolute(String(v))?String(v):path.join(root,"public",String(v));
    if(fs.existsSync(file)) { super.src=fs.readFileSync(file);pending.push(this.decode()); }
  }
};
globalThis.document={createElement:()=>createCanvas(1,1)};
const bundle=await build({stdin:{contents:`
export * from "./src/game/animeVisual.ts";
export {drawScene} from "./src/game/render.ts";
export {preloadSprites} from "./src/game/sprite.ts";
export {FightEngine} from "./src/game/engine.ts";
export {CHARACTERS} from "./src/game/characters.ts";
export {STAGES,DIFFICULTIES,WIDTH,HEIGHT} from "./src/game/types.ts";
export {setQuality} from "./src/game/quality.ts";
export {setReducedEffects} from "./src/game/comfort.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|jpeg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f63"}));b.onLoad({filter:/.*/,namespace:"f63"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {drawAnimeStageGrade,drawAnimeContact,drawScene,preloadSprites,FightEngine,CHARACTERS,STAGES,DIFFICULTIES,WIDTH,HEIGHT,setVisualProfile,visualScale,setQuality,setReducedEffects}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const data=(c)=>Buffer.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data);
const matrix=(g)=>Array.from([g.getTransform().a,g.getTransform().b,g.getTransform().c,g.getTransform().d,g.getTransform().e,g.getTransform().f]);
const c=createCanvas(WIDTH,HEIGHT),g=c.getContext("2d");
g.fillStyle="#60798b";g.fillRect(0,0,WIDTH,HEIGHT);
const base=data(c);
g.translate(14,17);g.globalAlpha=.62;
const transform=matrix(g);
drawAnimeStageGrade(g,WIDTH,HEIGHT,false);
const day=data(c);
assert(!base.equals(day));
assert.deepEqual(matrix(g),transform);assert.equal(Math.round(g.globalAlpha*100),62);
g.resetTransform();g.globalAlpha=1;g.fillStyle="#60798b";g.fillRect(0,0,WIDTH,HEIGHT);
drawAnimeStageGrade(g,WIDTH,HEIGHT,true);
assert(!data(c).equals(day));
console.log("OK color día/noche diferente, transform y alpha restaurados.");
g.clearRect(0,0,WIDTH,HEIGHT);
const contact={x:480,y:270,t:.04,size:1.2,hitDir:1,color:"#fbc347"};
drawAnimeContact(g,contact);
let rgba=data(c),count=0;
for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++)if(rgba[(y*WIDTH+x)*4+3]){
  count++;assert(Math.abs(x-480)<120&&Math.abs(y-270)<120,"impacto fuera de zona");
}
assert(count>500);assert.deepEqual(matrix(g),[1,0,0,1,0,0]);
g.clearRect(0,0,WIDTH,HEIGHT);drawAnimeContact(g,{...contact,hitDir:-1});assert(!data(c).equals(rgba));
g.clearRect(0,0,WIDTH,HEIGHT);drawAnimeContact(g,{...contact,t:.16});assert(!data(c).some(Boolean));
console.log("OK impacto localizado, direccional, sin residuo al finalizar y sin alterar contexto.");
const p1=CHARACTERS.find(x=>x.id==="f1"),p2=CHARACTERS.find(x=>x.id==="f2");
preloadSprites([p1.id,p2.id]);await Promise.all(pending);
const e=new FightEngine({teams:[[p1],[p2]],stage:STAGES.find(s=>s.id==="bosque"),difficulty:DIFFICULTIES[0],player2:"human",training:false},{poll(){},isHeld(){return false;},wasPressed(){return false;},consumePresses(){}});
e.phase="fight";e.message=e.messageSub="";e.fighters[0].x=380;e.fighters[1].x=580;
setQuality("low");
const snapshot=()=>e.fighters.map(f=>[f.x,f.y,f.hp,f.power,f.trans,f.transTime,f.facing]);
const before=snapshot();
const frame=(profile)=>{
  setVisualProfile(profile);
  const scale=visualScale(profile,true),out=createCanvas(WIDTH*scale,HEIGHT*scale);
  drawScene(out.getContext("2d"),e,1);
  return out;
};
frame("classic");await Promise.all(pending); // preload stage
const classic=frame("classic"),anime=frame("anime");
assert(!data(classic).equals(data(anime)));
assert.deepEqual(snapshot(),before);
const uhd=frame("uhd");
assert.deepEqual([uhd.width,uhd.height],[3840,2160]);
assert(data(uhd).some(Boolean));
assert.deepEqual(snapshot(),before);
e.effects.push({kind:"hit",x:550,y:330,t:.03,size:1.25,color:"#ffc472",hitDir:1});
const hitClassic=frame("classic"),hitAnime=frame("anime");
assert(!data(hitClassic).equals(data(hitAnime)));
assert.deepEqual(snapshot(),before);
const preview=process.env.F63_PREVIEW;
if(preview){fs.mkdirSync(preview,{recursive:true});fs.writeFileSync(path.join(preview,"clasico.png"),classic.toBuffer("image/png"));fs.writeFileSync(path.join(preview,"anime.png"),anime.toBuffer("image/png"));fs.writeFileSync(path.join(preview,"anime-4k.png"),uhd.toBuffer("image/png"));fs.writeFileSync(path.join(preview,"impacto-clasico.png"),hitClassic.toBuffer("image/png"));fs.writeFileSync(path.join(preview,"impacto-anime.png"),hitAnime.toBuffer("image/png"));}
console.log("OK render completo clásico/anime/UHD, estado de luchadores idéntico; Canvas 3840×2160.");

// F104: actual Canvas comparison; reduced mode suppresses fullscreen flash, not combat.
e.effects.length=0;e.shake=0;e.flashTime=0;setReducedEffects(true);
const calmBaseline=data(frame("classic"));
e.flashTime=.5;e.flashColor="#ffffff";
const calmFlash=data(frame("classic"));assert(calmBaseline.equals(calmFlash));
setReducedEffects(false);const normalFlash=data(frame("classic"));assert(!normalFlash.equals(calmFlash));
assert.deepEqual(snapshot(),before);console.log("OK F104: modo reducido, destello de pantalla omitido en Canvas RGBA real sin mutar luchadores.");
