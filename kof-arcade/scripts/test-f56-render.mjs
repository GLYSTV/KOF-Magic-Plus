import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
globalThis.Image=class {complete=true;naturalWidth=4096;naturalHeight=4096;};
const bundle=await build({stdin:{contents:`
  export {drawSprite,slashFrame} from "./src/game/sprite.ts";
  export {drawPowered} from "./src/game/render.ts";
  export {Fighter} from "./src/game/fighter.ts";
  export {CHARACTERS,NORMALS} from "./src/game/characters.ts";
  export {SHEETS} from "./src/game/sheets.ts";
  export {bromPose} from "./src/game/brom/sprites.ts";
  export {BROM_SEQUENCE,bromSequencePose} from "./src/game/brom/desperation.ts";
  export {GROUND_Y} from "./src/game/types.ts";`,resolveDir:root,sourcefile:"f56-render-fixture.ts"},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"local-assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path),namespace:"asset-f56"}));b.onLoad({filter:/.*/,namespace:"asset-f56"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {drawSprite,slashFrame,drawPowered,Fighter,CHARACTERS,NORMALS,SHEETS,bromPose,BROM_SEQUENCE,bromSequencePose,GROUND_Y}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const images=[], scales=[];
const grad=()=>({addColorStop(){}});
const ctx=new Proxy({globalAlpha:1,drawImage:(im,...args)=>images.push({src:im.src,args}),scale:(...args)=>scales.push(args),createRadialGradient:grad,createLinearGradient:grad},{get:(o,k)=>o[k]??(()=>{})});
const byId=id=>CHARACTERS.find(c=>c.id===id);
const fighter=id=>new Fighter(byId(id),0,340,1);
function clear(){images.length=scales.length=0}
const heights=()=>images.map(x=>x.args.at(-1));
const destTop=()=>Math.max(...images.map(x=>-x.args.at(-3)));
let n=0;const test=(name,fn)=>{clear();fn();console.log("OK "+name);n++};
test("La transformación no añade escala a ningún sprite del elenco",()=>{
 for(const id of ["f2",...Object.keys(SHEETS)]){
  const f=fighter(id);clear();drawPowered(ctx,f,0,false);const before=heights(),scaleBefore=[...scales];
  clear();f.transTime=10;drawPowered(ctx,f,0,false);assert.deepEqual(heights(),before,id);assert.deepEqual(scales,scaleBefore,id);
 }
});
test("El fotograma inicial de transformación de Brom no crece",()=>{const f=fighter("f2");drawPowered(ctx,f,0,false);const h=destTop();clear();f.transTime=11.85;drawPowered(ctx,f,0,false);assert.equal(destTop(),h);assert(!scales.some(([a,b])=>a>1&&b>1));});
test("Atlas extras de transformación respetan la altura base de cada personaje",()=>{
 for(const [id,s] of Object.entries(SHEETS)){if(!s.ex)continue;const f=fighter(id);clear();drawSprite(ctx,f,0,false);const h=heights()[0];f.move=f.char.desperation;for(const t of [.01,f.move.startup+.01,f.move.startup+f.move.active+.02]){f.moveTime=t;clear();drawSprite(ctx,f,0,false);assert(Math.max(...heights())<=h+.001,id);}}
});
test("Brom utiliza partes distintas para guardia alta, baja y agachado neutral",()=>{const f=fighter("f2");drawSprite(ctx,f,0,false);const normal=destTop();clear();f.blocking=true;drawSprite(ctx,f,0,false);const high=destTop();assert.equal(images.length,2);assert.deepEqual(images[1].args.slice(0,4),[1440,300,360,135]);assert(high<=normal);clear();f.crouching=true;drawSprite(ctx,f,0,false);const low=destTop();assert(low<high);assert.equal(images[1].args[0],1440);clear();f.blocking=false;drawSprite(ctx,f,0,false);assert.equal(bromPose(f,0).rest,true);assert.deepEqual(images[1].args.slice(0,4),[720,0,360,175]);assert(destTop()<normal);});
test("Todas las hojas tienen cuadros de guardia; las mágicas usan postura física alternativa",()=>{
 for(const id of Object.keys(SHEETS)){const f=fighter(id),d=SHEETS[id];f.blocking=true;const i=slashFrame(f,0);assert(d.frames[i],id);if(["f9","f22","f24","f25"].includes(id))assert(i!==30&&i!==31,id);}
 const queen=fighter("f13");queen.blocking=true;drawSprite(ctx,queen,0,false);assert(images[0].src.endsWith("f13_sheet.webp"));
});
test("Rey Dorado usa el cuadro de agachado real de la última fila",()=>{const f=fighter("f30");f.crouching=true;assert.equal(slashFrame(f,0),20);assert.deepEqual(SHEETS.f30.frames[20],[0,794,384,230]);});
test("Ataques aéreos tienen cuadros activos diferentes al salto pasivo",()=>{for(const id of Object.keys(SHEETS)){const f=fighter(id);f.y=GROUND_Y-60;const jump=slashFrame(f,0);f.move=NORMALS.airHeavyKick;f.moveTime=f.move.startup+.025;assert.notEqual(slashFrame(f,0),jump,id);}});
test("Cada golpe físico de Brom tiene sprite; se ve el repliegue entre ellos",()=>{const f=fighter("f2");const seen=new Set();for(let i=0;i<25;i++){f.bromCinematicPose=bromSequencePose(BROM_SEQUENCE.hits[i]+.02);clear();drawSprite(ctx,f,0,false);assert(images.length>0);seen.add(images[0].args.slice(0,4).join());}assert(seen.size>=5);f.bromCinematicPose="windup";assert.equal(bromPose(f,0).guard,true);});
test("Mareado de pie no usa imágenes de caída",()=>{for(const id of Object.keys(SHEETS)){const f=fighter(id);f.stun=1;f.bromDizzy=true;assert.equal(slashFrame(f,0),SHEETS[id].idle??0);}});
test("La cámara y las poses de transformación ya no contienen multiplicadores de crecimiento",()=>{const s=fs.readFileSync(path.join(root,"src/game/render.ts"),"utf8");assert(!s.includes("ctx.scale(1.14, 1.14)"));assert(s.includes("ctx.scale(camZoom, camZoom)"));assert(s.includes("drawContact(ctx, fx)"));});
console.log(n+" comprobaciones nuevas de render simulado Fase 56.");
