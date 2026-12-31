// Render real Fase 61. Opcional: F61_VIDEO=/ruta/video.mp4 y ffmpeg instalado.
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
export {DRAGON,DRAGON_HITS,SWORD_HITS,SWORDS} from "./src/game/aldric/sequence.ts";
export {setQuality} from "./src/game/quality.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f58"}));b.onLoad({filter:/.*/,namespace:"f58"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {drawScene,preloadSprites,drawBackFx,drawFrontFx,FightEngine,CHARACTERS,STAGES,DIFFICULTIES,DRAGON,DRAGON_HITS,SWORD_HITS,SWORDS,setQuality}=await import("data:text/javascript;base64,"+Buffer.from(code.outputFiles[0].text).toString("base64"));
const brom=CHARACTERS.find(c=>c.id==="f1"),rival=CHARACTERS.find(c=>c.id==="f2");
preloadSprites([brom.id,rival.id]);await Promise.all(pending);
let now=0;
function arena(side=0,gap=240){
 const held=new Set(),press=new Set();
 const input={poll(){},isHeld(p,a){return p===side&&held.has(a);},wasPressed(p,a){return p===side&&press.has(a);},consumePresses(){press.clear();}};
 const e=new FightEngine({teams:side===0?[[brom],[rival]]:[[rival],[brom]],stage:STAGES.find(s=>s.id==="bosque")??STAGES[0],difficulty:DIFFICULTIES[0],player2:"human",training:false},input);
 e.phase="fight";e.message=e.messageSub="";e.fighters.forEach(f=>f.presenting=false);
 const a=e.fighters[side],b=e.fighters[1-side],dir=side===0?1:-1;a.x=480-dir*gap/2;b.x=480+dir*gap/2;
 const tick=()=>{e.step(1/60);now+=1/60;};
 const wait=fn=>{for(let i=0;i<800;i++){if(fn())return;tick();}assert(fn(),"tiempo agotado");};
 const tap=alt=>{if(alt)held.add("down");press.add("sup");tick();held.clear();};
 return {e,a,b,tap,tick,wait};
}
const canvas=createCanvas(960,540),ctx=canvas.getContext("2d");
setQuality("high");
const first=arena();drawScene(ctx,first.e,now);await Promise.all(pending);

function capture(z,name){drawScene(ctx,z.e,now);if(process.env.F61_FRAMES)fs.writeFileSync(path.join(process.env.F61_FRAMES,name+".png"),canvas.toBuffer("image/png"));}
function back(e){const c=createCanvas(960,540),g=c.getContext("2d");drawBackFx(g,e,now);return g.getImageData(0,0,960,540).data;}
for(const side of [0,1]){
 const z=arena(side,350);z.tap(false);
 z.wait(()=>z.e.projectiles.length>0);for(let i=0;i<12;i++)z.tick();capture(z,"dragon-vuelo-"+side);
 assert(back(z.e).some((v,i)=>i%4===3&&v>180));
 z.wait(()=>!!z.e.aldricDragon);
 z.wait(()=>z.e.aldricDragon.time>=DRAGON.rise*.48);capture(z,"dragon-espiral-"+side);
 z.wait(()=>z.e.aldricDragon.hits===12);capture(z,"dragon-eleva-"+side);
 assert(z.b.y<330 && z.b.aldricCaught && z.e.comboHits[side]===12);
 for(const quality of ["low","high"]){setQuality(quality);assert(back(z.e).some((v,i)=>i%4===3&&v>180));}
 z.wait(()=>z.e.aldricDragon.time>=DRAGON.dive+.08);capture(z,"dragon-giro-"+side);
 z.wait(()=>z.e.aldricDragon.time>=DRAGON.slam-.20);capture(z,"dragon-caida-"+side);
 z.wait(()=>z.e.aldricDragon.slammed);capture(z,"dragon-impacto-"+side);
 assert(z.e.comboHits[side]===20);
 assert(z.e.effects.some(f=>f.kind==="aldricSlam"));assert(z.b.downTimer>0);
 const sword=arena(side,280);sword.tap(true);sword.wait(()=>sword.e.projectiles.length>0);for(let i=0;i<8;i++)sword.tick();capture(sword,"espadas-vuelo-"+side);
 assert(back(sword.e).some((v,i)=>i%4===3&&v>220));assert(sword.a.transTime===0);
 sword.wait(()=>!!sword.e.aldricSwords);
 sword.wait(()=>sword.e.aldricSwords.time>=SWORD_HITS[7]-.06);capture(sword,"espadas-oleada-"+side);
 sword.wait(()=>sword.e.aldricSwords.time>=SWORD_HITS[17]-.04);capture(sword,"espadas-oleada4-"+side);
 sword.wait(()=>sword.e.aldricSwords.slammed);capture(sword,"espadas-impacto-"+side);
 assert(sword.e.comboHits[side]===25);
 assert(!sword.e.aldricDragon);
 console.log("OK dragón animado, ascenso, caída y espadas sin transformación, lado "+side);
}
const preview=process.env.F89_DRAGON_VIDEO||process.env.F61_VIDEO;
if(preview){
 const fps=30,w=960,h=540,c=createCanvas(w,h),g=c.getContext("2d");
 const ff=spawn("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","rawvideo","-pixel_format","rgba","-video_size",w+"x"+h,"-framerate",String(fps),"-i","-","-c:v","libx264","-preset","fast","-crf","23","-pix_fmt","yuv420p","-movflags","+faststart",preview],{stdio:["pipe","ignore","inherit"]});
 const ended=once(ff,"close");let acc=0,frames=0;
 async function run(z,label,seconds){
  for(let i=0;i<Math.ceil(seconds*60);i++){
   z.tick();acc+=fps/60;if(acc<1-1e-8)continue;acc-=1;
   drawScene(g,z.e,now);g.save();g.setTransform(1,0,0,1,0,0);
   g.fillStyle="rgba(5,7,15,.82)";g.fillRect(9,h-23,w-18,18);g.font="bold 11px sans-serif";g.textAlign="left";g.fillStyle="#fff";g.fillText(label,16,h-10);g.textAlign="right";g.fillStyle="#9ce1ef";g.fillText("FASE 89 · PRUEBA DEL MOTOR",w-16,h-10);g.restore();
   if(!ff.stdin.write(Buffer.from(g.getImageData(0,0,w,h).data)))await once(ff.stdin,"drain");frames++;
  }
 }
 const v=arena(0,330);await run(v,"F · Dragón | 12 arriba + 8 al caer (20 en total)",.35);v.tap(false);await run(v,"F · Dragón | 12 arriba + 8 al caer (20 en total)",9.2);
 if(!process.env.F89_DRAGON_VIDEO){const s=arena(0,360);await run(s,"↓ + F · Corona de Espadas | 25 golpes",.35);s.tap(true);await run(s,"↓ + F · Corona de Espadas | 25 golpes",7.0);}
 ff.stdin.end();const [status]=await ended;assert.equal(status,0);console.log("VIDEO: "+frames+" fotogramas reales.");
}
