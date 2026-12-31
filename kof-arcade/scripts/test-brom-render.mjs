import assert from "node:assert/strict";
import path from "node:path";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sources = new Set();
const blocked = new Set();
globalThis.Image = class {
  set src(value) { this.url=value; sources.add(value); }
  get src() { return this.url; }
  get complete() { return ![...blocked].some(key => this.url?.includes(key)); }
  get naturalWidth() { return this.complete ? 360 : 0; }
};
const bundle = await build({
  stdin: {
    contents: `export {drawSprite,preloadSprites} from "./src/game/sprite.ts";
      export {drawCharacter} from "./src/game/model.ts";
      export {SHEETS} from "./src/game/sheets.ts";
      export {CHARACTERS} from "./src/game/characters.ts";
      export {drawBackFx,drawFrontFx} from "./src/game/vfx.ts";
      export {setQuality} from "./src/game/quality.ts";
      export {setCinematicEnabled} from "./src/game/cinematicVisual.ts";`,
    resolveDir:root,sourcefile:"brom-render-fixture.ts"
  },
  bundle:true,write:false,format:"esm",platform:"node",
  plugins:[{name:"asset-identities", setup(b) {
    b.onResolve({filter:/\.(webp|png|jpg)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path),namespace:"test-asset"}));
    b.onLoad({filter:/.*/,namespace:"test-asset"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));
  }}]
});
const {drawSprite,preloadSprites,drawCharacter,SHEETS,CHARACTERS,drawBackFx,drawFrontFx,setQuality,setCinematicEnabled}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const brom=CHARACTERS.find(c=>c.id==="f2");
const calls=[];
const ctx = new Proxy({drawImage:(im,...args)=>calls.push([im.src,...args])},{
  get(target,key){return target[key] ?? (()=>{});}
});
const fighter={char:brom,x:350,y:400,facing:1,ko:false,won:false,downTimer:0,presenting:false,
  tauntTime:0,bromCounterTime:0,defense:null,transTime:0,move:null,stun:0,flash:0,roll:0,
  grounded:true,blocking:false,crouching:false,dash:0,vx:0,vy:0};
let count=0;
const test=(name,fn)=>{calls.length=0;fn();console.log("OK "+name);count++;};
test("f2 excluido de hojas generales; configuración sin martillo ni casco",()=>{
  assert.equal(SHEETS.f2,undefined);assert.equal(brom.weapon,"none");assert.notEqual(brom.head,"helm");
});
test("Precarga exclusivamente atlas nuevo, transformación, efectos y reserva",()=>{
  sources.clear();preloadSprites(["f2"]);
  for (const name of ["brom_sheet.webp","brom_trans.webp","effects.webp"]) assert([...sources].some(url=>url.endsWith(name)));
  assert(![...sources].some(url=>url.includes("body_sheet")));
});
test("Reposo recorta una celda del nuevo atlas",()=>{
  assert.equal(drawSprite(ctx,fighter,0,false),true);
  assert(calls[0][0].endsWith("brom_sheet.webp"));assert.deepEqual(calls[0].slice(1,5),[720,0,360,300]);
});
test("Caminata y golpe usan celdas distintas",()=>{
  // Old atlas selection must remain available in classic/non-cinematic mode.
  setCinematicEnabled(false);
  drawSprite(ctx,{...fighter,vx:100},0,false);
  assert.deepEqual(calls[0].slice(1,5),[1440,0,360,300]);
  calls.length=0;setCinematicEnabled(true);
  // F122: at x=3 cycles (heavy stride 59 × 2), start on the first frame;
  // advancing a quarter cycle uses the next original cell.
  drawSprite(ctx,{...fighter,vx:100,x:354},5,false);
  assert.deepEqual(calls[0].slice(1,5),[1440,0,360,300]);
  calls.length=0;drawSprite(ctx,{...fighter,vx:100,x:384},5,false);
  assert.deepEqual(calls[0].slice(1,5),[0,300,360,300]);
  calls.length=0;
  drawSprite(ctx,{...fighter,move:{id:"jab",startup:.1,active:.1},moveTime:.15},0,false);
  assert.deepEqual(calls[0].slice(1,5),[0,600,360,300]);
});
test("Transformación conserva exactamente la pose base f2",()=>{
  drawSprite(ctx,{...fighter,transTime:11.9},0,false);
  assert(calls[0][0].endsWith("brom_sheet.webp"));assert.deepEqual(calls[0].slice(1,5),[720,0,360,300]);
});
test("Enlace de transformación fallido conserva pose de cuerpo completo del atlas",()=>{
  blocked.add("brom_trans.webp");
  drawSprite(ctx,{...fighter,transTime:11.9},0,false);
  assert(calls[0][0].endsWith("brom_sheet.webp"));
  assert.deepEqual(calls[0].slice(1,5),[720,0,360,300]);blocked.clear();
});
test("Derrota y victoria mantienen el nuevo Brom",()=>{
  drawSprite(ctx,{...fighter,ko:true},0,false);
  assert.deepEqual(calls[0].slice(1,5),[1440,1200,360,300]);
  calls.length=0;drawSprite(ctx,{...fighter,won:true},0,false);
  assert.deepEqual(calls[0].slice(1,5),[1080,1200,360,300]);
});
test("Si el atlas no carga, usa respaldo embebido de cabello blanco",()=>{
  blocked.add("brom_sheet.webp");
  assert.equal(drawSprite(ctx,{...fighter,facing:-1},0,true),true);
  assert(calls[0][0].endsWith("idle-reserve.webp?inline"));blocked.clear();
});
test("Si incluso la reserva está pendiente, no cae al personaje antiguo",()=>{
  blocked.add("brom_sheet.webp");blocked.add("idle-reserve.webp");
  assert.equal(drawSprite(ctx,fighter,0,false),true);assert.equal(calls.length,0);
  blocked.clear();
});
test("La vista previa procedural tampoco dibuja el casco antiguo",()=>{
  drawCharacter(ctx,brom,{}, {grounded:true,t:0,flash:0});
  assert(calls[0][0].endsWith("brom_sheet.webp"));
});
test("La secuencia alterna puño, rodilla, garra, patada, ascenso, carga y rayo",()=>{
  for(const [phase,index] of [["punch",10],["knee",12],["hook",11],["kick",13],["uppercut",8],["charge",1],["beam",10]]){
    calls.length=0;
    drawSprite(ctx,{...fighter,bromCinematicPose:phase},0,false);
    assert.deepEqual(calls[0].slice(1,5),[(index%5)*360,Math.floor(index/5)*300,360,300]);
  }
});
setQuality("low");
const rival={...fighter,char:CHARACTERS.find(c=>c.id==="f13"),x:610,y:440,facing:-1,bromDizzy:true};
const drawing={...fighter,x:360,y:440,bromCinematicPose:"charge"};
const e={fighters:[drawing,rival],projectiles:[],effects:[],bromDesperation:{attacker:0,dir:1,time:5.7,landingX:rival.x}};
let currentPath=[],strokes=[],fills=[];
const visualCtx=new Proxy({
  beginPath(){currentPath=[];},lineTo(x,y){currentPath.push([x,y]);},moveTo(x,y){currentPath.push([x,y]);},
  stroke(){strokes.push([...currentPath]);},fill(){fills.push(this.fillStyle);},
  createRadialGradient(){return {addColorStop(){}};},createLinearGradient(){return {addColorStop(){}};}
},{get(target,key){return target[key]??(()=>{});}});
test("La carga no dibuja un rayo hasta después del aterrizaje",()=>{
  strokes=[];drawBackFx(visualCtx,e,5.7);
  assert(strokes.length>0 && strokes.every(path=>path.every(([x])=>x<530)));
});
test("El haz de energía se extiende hasta el rival al llegar",()=>{
  e.bromDesperation.time=6.65;drawing.bromCinematicPose="beam";strokes=[];
  drawBackFx(visualCtx,e,6.65);
  const span=rival.x-(drawing.x+56);
  // El nuevo haz se dibuja en coordenadas locales del emisor.
  assert(strokes.some(path=>path.some(([x])=>Math.abs(x-span)<1e-6)&&path.some(([x])=>x===0)));
});
test("Las estrellas amarillas se dibujan solo cuando el rival está mareado",()=>{
  fills=[];drawFrontFx(visualCtx,e,5.7);assert.equal(fills.filter(x=>x==="#ffdc76").length,3);
  rival.bromDizzy=false;fills=[];drawFrontFx(visualCtx,e,6.44);assert(!fills.includes("#ffdc76"));
});
console.log(count+" comprobaciones de rutas de render aprobadas (Image y Canvas simulados).");
