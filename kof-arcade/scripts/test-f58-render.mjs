// Canvas real, opcional: npm install --no-save @napi-rs/canvas
// Genera una galería solo si se indica F58_PREVIEW=/ruta/vista.png.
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
  set src(v){const file=path.isAbsolute(String(v))?String(v).startsWith("/sprites/")?root+"/public"+v:String(v):path.join(root,"public",String(v));
    if(fs.existsSync(file)){super.src=fs.readFileSync(file);pending.push(this.decode());}}
};
globalThis.document={createElement:()=>createCanvas(1,1)};
const code=await build({stdin:{contents:`
export {drawScene} from "./src/game/render.ts";
export {preloadSprites} from "./src/game/sprite.ts";
export {drawBackFx,drawFrontFx} from "./src/game/vfx.ts";
export {FightEngine} from "./src/game/engine.ts";
export {CHARACTERS} from "./src/game/characters.ts";
export {STAGES,DIFFICULTIES} from "./src/game/types.ts";
export {BROM_SEQUENCE} from "./src/game/brom/desperation.ts";
export {setQuality} from "./src/game/quality.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f58"}));b.onLoad({filter:/.*/,namespace:"f58"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {drawScene,preloadSprites,drawBackFx,drawFrontFx,FightEngine,CHARACTERS,STAGES,DIFFICULTIES,BROM_SEQUENCE,setQuality}=await import("data:text/javascript;base64,"+Buffer.from(code.outputFiles[0].text).toString("base64"));
const brom=CHARACTERS.find(c=>c.id==="f2"),rival=CHARACTERS.find(c=>c.id==="f30");
preloadSprites([brom.id,rival.id]);await Promise.all(pending);setQuality("high");
const gallery=createCanvas(1440,3*432),g=gallery.getContext("2d");
const rgba=c=>Buffer.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data);
let time=0,index=0;
async function arena(gap){
 const held=new Set(),press=new Set();
 const input={poll(){},isHeld(p,a){return p===0&&held.has(a);},wasPressed(p,a){return p===0&&press.has(a);},consumePresses(){press.clear();}};
 const e=new FightEngine({teams:[[brom],[rival]],stage:STAGES.find(s=>s.id==="torneo")??STAGES[0],difficulty:DIFFICULTIES[0],player2:"human"},input);
 e.phase="fight";e.message="";e.messageSub="";e.fighters[0].x=480-gap/2;e.fighters[1].x=480+gap/2;e.fighters.forEach(f=>f.presenting=false);
 const step=()=>{e.step(1/60);time+=1/60;};
 const wait=fn=>{for(let i=0;i<720;i++){if(fn())return;step();}assert(fn());};
 const tap=alt=>{if(alt)held.add("down");else held.add("left");press.add("sup");step();held.clear();};
 const pre=createCanvas(960,540);drawScene(pre.getContext("2d"),e,time);await Promise.all(pending);
 return {e,step,wait,tap};
}
function capture(e,label){
 const c=createCanvas(960,540);drawScene(c.getContext("2d"),e,time);
 const back=createCanvas(960,540),front=createCanvas(960,540);
 setQuality("low");drawBackFx(back.getContext("2d"),e,time);drawFrontFx(front.getContext("2d"),e,time);setQuality("high");
 assert(rgba(back).some(v=>v>0),label+" sin efectos rasterizados");
 const x=(index%2)*720,y=Math.floor(index/2)*432;
 g.fillStyle="#100c1b";g.fillRect(x,y,720,432);g.drawImage(c,x,y,720,405);g.font="bold 17px sans-serif";g.fillStyle="#fff";g.fillText(label,x+12,y+425);index++;
 return rgba(c);
}
const a=await arena(85);a.tap(false);a.wait(()=>!!a.e.bromDesperation);
a.wait(()=>a.e.bromDesperation.time>=BROM_SEQUENCE.beamStart-.12);const charge=capture(a.e,"JUICIO · carga tras 25 golpes");
a.wait(()=>a.e.bromDesperation.time>=BROM_SEQUENCE.beamHit-.016);const beam=capture(a.e,"JUICIO · rayo carmesí");
a.wait(()=>a.e.bromDesperation.time>=BROM_SEQUENCE.beamHit+.16);const blast=capture(a.e,"JUICIO · estallido y onda expansiva");
assert(!charge.equals(beam)&&!beam.equals(blast));
const b=await arena(245);b.tap(true);
b.wait(()=>b.e.fighters[0].moveTime>=.35);const eclipse=capture(b.e,"ECLIPSE · sol oscuro y zona marcada");
b.wait(()=>b.e.fighters[0].moveTime>=.80);const fall=capture(b.e,"ECLIPSE · descenso vertical");
b.wait(()=>b.e.effects.some(f=>f.kind==="bromEclipse"&&f.t>=.16));const impact=capture(b.e,"ECLIPSE · detonación violeta");
assert(!eclipse.equals(fall)&&!fall.equals(impact)&&!blast.equals(impact));
if(process.env.F58_PREVIEW)fs.writeFileSync(process.env.F58_PREVIEW,gallery.toBuffer("image/png"));
console.log("OK: seis fases de los dos poderes renderizadas con Canvas RGBA real, efectos diferenciados, también composiciones en calidad baja.");
