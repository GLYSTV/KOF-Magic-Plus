// Prueba con Canvas real, opcional: npm install --no-save @napi-rs/canvas
// Ejecutar desde kof-arcade: node scripts/test-f57-visual.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
import {createRequire} from "node:module";
const {Image,createCanvas}=createRequire(import.meta.url)("@napi-rs/canvas");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const pending=[];
globalThis.Image=class extends Image{
  set src(v){
    const file=String(v).startsWith("/sprites/")?root+"/public"+v:path.isAbsolute(String(v))?String(v):path.join(root,"public",String(v));
    if(!fs.existsSync(file))return;
    super.src=fs.readFileSync(file);pending.push(this.decode());
  }
};
globalThis.document={createElement:()=>createCanvas(1,1)};
const code=await build({stdin:{contents:`
export {drawSprite,preloadSprites,slashFrame} from "./src/game/sprite.ts";
export {Fighter} from "./src/game/fighter.ts";
export {CHARACTERS,NORMALS} from "./src/game/characters.ts";
export {SHEETS} from "./src/game/sheets.ts";
export {GROUND_Y} from "./src/game/types.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f57"}));b.onLoad({filter:/.*/,namespace:"f57"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {drawSprite,preloadSprites,slashFrame,Fighter,CHARACTERS,NORMALS,SHEETS,GROUND_Y}=await import("data:text/javascript;base64,"+Buffer.from(code.outputFiles[0].text).toString("base64"));
const ids=["f2",...Object.keys(SHEETS)];
preloadSprites(ids);await Promise.all(pending);
function fighter(id){const f=new Fighter(CHARACTERS.find(c=>c.id===id),0,0,1);f.x=250;f.y=GROUND_Y;return f;}
function raster(f){const c=createCanvas(500,340),g=c.getContext("2d");g.translate(0,320-GROUND_Y);assert(drawSprite(g,f,0,true));return Buffer.from(g.getImageData(0,0,500,340).data);}
let n=0;
for(const id of ids){
 const f=fighter(id),idle=raster(f);assert(idle.some(v=>v>0),id);
 f.transTime=11.9;assert(raster(f).equals(idle),id+" transformación cambió píxeles del cuerpo");f.transTime=0;
 f.blocking=true;const guard=raster(f);assert(!guard.equals(idle),id+" guardia sin cambios");f.crouching=true;const low=raster(f);assert(!low.equals(guard),id+" guardia baja sin cambios");f.blocking=false;const crouch=raster(f);assert(!crouch.equals(low),id+" agachado y guardia baja iguales");f.crouching=false;
 for(const name of ["jab","kick","hook","heavyKick"]){
  f.move=NORMALS[name];f.moveTime=f.move.startup*.5;const before=raster(f);f.moveTime=f.move.startup+.02;const strike=raster(f);assert(!strike.equals(before),id+" "+name+" no cambia durante el golpe");
 }
 n++;
}
console.log("OK: "+n+" luchadores, Canvas RGBA real: cuerpo idéntico al transformarse; guardias, agachado y cuatro golpes cambian de pose.");
const g=fighter("f30");g.move=NORMALS.kick;g.moveTime=g.move.startup+.02;assert.deepEqual(SHEETS.f30.frames[slashFrame(g,0)],[0,520,384,274]);g.move=NORMALS.heavyKick;g.moveTime=g.move.startup+.02;assert.deepEqual(SHEETS.f30.frames[slashFrame(g,0)],[384,520,384,274]);
console.log("OK: Rey Dorado usa dos patadas auténticas del atlas.");
