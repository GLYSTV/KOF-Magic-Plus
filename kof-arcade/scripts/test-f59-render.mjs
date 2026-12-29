// Render real Fase 59. Opcional: F59_VIDEO=/ruta/video.mp4 y ffmpeg instalado.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {once} from "node:events";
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
const brom=CHARACTERS.find(c=>c.id==="f2"),rival=CHARACTERS.find(c=>c.id==="f1");
preloadSprites([brom.id,rival.id]);await Promise.all(pending);
let now=0;
function arena(side=0,gap=85){
 const held=new Set(),press=new Set();
 const input={poll(){},isHeld(p,a){return p===side&&held.has(a);},wasPressed(p,a){return p===side&&press.has(a);},consumePresses(){press.clear();}};
 const e=new FightEngine({teams:side===0?[[brom],[rival]]:[[rival],[brom]],stage:STAGES.find(s=>s.id==="bosque")??STAGES[0],difficulty:DIFFICULTIES[0],player2:"human",training:false},input);
 e.phase="fight";e.message=e.messageSub="";e.fighters.forEach(f=>f.presenting=false);
 const a=e.fighters[side],b=e.fighters[1-side],dir=side===0?1:-1;a.x=480-dir*gap/2;b.x=480+dir*gap/2;
 const tick=()=>{e.step(1/60);now+=1/60;};
 const wait=fn=>{for(let i=0;i<800;i++){if(fn())return;tick();}assert(fn(),"tiempo agotado");};
 const tap=alt=>{if(alt)held.add("down");else held.add(side===0?"left":"right");press.add("sup");tick();held.clear();};
 return {e,a,b,tap,tick,wait};
}
const canvas=createCanvas(960,540),ctx=canvas.getContext("2d");
setQuality("high");
const first=arena();drawScene(ctx,first.e,now);await Promise.all(pending);
function back(e){const c=createCanvas(960,540),g=c.getContext("2d");drawBackFx(g,e,now);return g.getImageData(0,0,960,540).data;}
for(const side of [0,1]){
 const z=arena(side);z.tap(false);z.wait(()=>!!z.e.bromDesperation);
 z.wait(()=>z.e.bromDesperation.time>=BROM_SEQUENCE.beamHit+.04);
 const seq=z.e.bromDesperation,from=z.a.x+seq.dir*56,mid=Math.round((from+seq.landingX)/2);
 for(const quality of ["low","high"]){
  setQuality(quality);
  const px=back(z.e);let thick=0;
  for(let y=220;y<470;y++)if(px[(y*960+mid)*4+3]>125)thick++;
  assert(thick>=95,"el haz no ocupa el grosor previsto: "+thick);
  console.log("OK grosor de energía en "+quality+", lado "+side+": "+thick+" px opacos/semiopacos en mundo");
 }
 z.wait(()=>z.e.bromDesperation.time>=BROM_SEQUENCE.beamHit+.96);
 assert(z.a.bromCinematicPose==="beam");assert(back(z.e).some((v,i)=>i%4===3&&v>125));
 console.log("OK láser continúa visible después de casi un segundo de impacto, lado "+side);
}
setQuality("high");
const v=arena();drawScene(ctx,v.e,now);await Promise.all(pending);
const preview=process.env.F59_VIDEO;
if(preview){
 const fps=24,w=640,h=360;
 const c=createCanvas(w,h),g=c.getContext("2d");
 const ff=spawn("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","rawvideo","-pixel_format","rgba","-video_size",w+"x"+h,"-framerate",String(fps),"-i","-","-c:v","libx264","-preset","fast","-crf","24","-pix_fmt","yuv420p","-movflags","+faststart",preview],{stdio:["pipe","ignore","inherit"]});
 const ended=once(ff,"close");let acc=0,frames=0;
 async function frame(z,label){
   drawScene(g,z.e,now);
   g.save();g.setTransform(1,0,0,1,0,0);
   g.fillStyle="rgba(5,7,15,.82)";g.fillRect(9,h-23,w-18,18);
   g.font="bold 11px sans-serif";g.textAlign="left";g.fillStyle="#fff";g.fillText(label,16,h-10);
   g.textAlign="right";g.fillStyle="#9ce1ef";g.fillText("FASE 59 · PRUEBA DEL MOTOR",w-16,h-10);g.restore();
   if(!ff.stdin.write(Buffer.from(g.getImageData(0,0,w,h).data)))await once(ff.stdin,"drain");
   frames++;
 }
 async function run(z,label,seconds){
   for(let i=0;i<Math.ceil(seconds*60);i++){
    z.tick();acc+=fps/60;
    if(acc>=1-1e-8){acc-=1;await frame(z,label);}
   }
 }
 await run(v,"Atrás + F · Juicio del Emperador",.3);v.tap(false);
 await run(v,"Atrás + F · Juicio del Emperador",10.4);
 const e=arena(0,225);e.tap(true);await run(e,"↓ + F · Eclipse Carmesí",2.45);
 ff.stdin.end();const [status]=await ended;assert.equal(status,0);
 console.log("VIDEO: "+frames+" fotogramas reales (sin música/audio).");
}
