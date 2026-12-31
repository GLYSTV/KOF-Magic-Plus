// F81–88: pruebas de Canvas reales usando arte original, 20 arenas, estado y UHD.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
import {createRequire} from "node:module";
import {performance} from "node:perf_hooks";
const {Image,createCanvas}=createRequire(import.meta.url)("@napi-rs/canvas");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const pending=[];
globalThis.Image=class extends Image{
  set src(v){
    const file=String(v).startsWith("/sprites/")?root+"/public"+v:path.isAbsolute(String(v))?String(v):path.join(root,"public",String(v));
    if(fs.existsSync(file)){super.src=file;pending.push(this.decode());}
  }
};
globalThis.document={createElement:()=>createCanvas(1,1)};
const bundle=await build({stdin:{contents:`
export * from "./src/game/stage.ts";
export * from "./src/game/animatedStage.ts";
export * from "./src/game/stagePresentation.ts";
export * from "./src/game/animeVisual.ts";
export * from "./src/game/cinematicVisual.ts";
export {drawScene} from "./src/game/render.ts";
export {Fighter} from "./src/game/fighter.ts";
export {FightEngine} from "./src/game/engine.ts";
export {CHARACTERS,BOSS,SECRET_BOSSES,NORMALS} from "./src/game/characters.ts";
export {STAGES,WIDTH,HEIGHT,GROUND_Y,DIFFICULTIES} from "./src/game/types.ts";
export {preloadSprites, releaseSprites, spriteCacheEntries} from "./src/game/sprite.ts";
export {artCacheStats} from "./src/game/animeFighterArt.ts";
export {stateHash} from "./src/net/lockstep.ts";
export {setQuality} from "./src/game/quality.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|jpeg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f88"}));b.onLoad({filter:/.*/,namespace:"f88"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const m=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const {STAGES,STAGE_IMAGES,STAGE_PRESENTATION,CHARACTERS,BOSS,SECRET_BOSSES,NORMALS,DIFFICULTIES,WIDTH,HEIGHT,GROUND_Y,Fighter,FightEngine,setQuality,setVisualProfile,setCinematicEnabled,setStageMotionEnabled,stageMotionStats,stageMotionBudget,drawStageLighting,drawStageAtmosphere,drawStageFootwork,drawStageImpactLight,prepareStage,stageImageStats,releaseStageResources,stagePresentationBytes,drawStage,drawScene,stateHash,preloadSprites,isAnimatedStage}=m;
assert.equal(STAGES.length,20);assert.equal(Object.keys(STAGE_PRESENTATION).length,20);
assert(STAGES.every(s=>STAGE_PRESENTATION[s.id]&&isAnimatedStage(s.id)&&fs.existsSync(STAGE_IMAGES[s.id])));
const p1=CHARACTERS[0],p2=CHARACTERS[1];
preloadSprites([p1.id,p2.id]);await Promise.all(pending);
const pixels=c=>Buffer.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data);
const can=createCanvas(WIDTH,HEIGHT),g=can.getContext("2d");
function frame(s,t,pan=0,grade=false){
  g.resetTransform();g.clearRect(0,0,WIDTH,HEIGHT);drawStage(g,s,t,pan);if(grade)drawStageLighting(g,s);return pixels(can);
}
function coverage(buf){for(let i=3;i<buf.length;i+=4)if(buf[i]!==255)return false;return true;}
const gallery=process.env.F88_PREVIEW?createCanvas(1440,Math.ceil(STAGES.length/4)*233):null;
const gg=gallery?.getContext("2d");
if(gg){gg.fillStyle="#080e1c";gg.fillRect(0,0,gallery.width,gallery.height);}
const input={poll(){},isHeld(){return false;},wasPressed(){return false;},consumePresses(){}};
function battle(stage,first=p1,second=p2){
  const e=new FightEngine({teams:[[first],[second]],stage,difficulty:DIFFICULTIES[0],player2:"human",training:false},input);
  e.phase="fight";e.message=e.messageSub="";e.fighters.forEach(f=>f.presenting=false);
  e.fighters[0].x=380;e.fighters[1].x=580;return e;
}
const battleCanvas=createCanvas(WIDTH,HEIGHT),bg=battleCanvas.getContext("2d");
setVisualProfile("anime");setCinematicEnabled(true);
let maxBytes=0,patchMax=0,gradeCount=0,frames=0;
const grades=new Set();
for(const [i,s] of STAGES.entries()){
  await prepareStage(s.id);await Promise.all(pending);
  assert.equal(stageImageStats().id,s.id);assert.equal(stageImageStats().entries,1);
  setQuality("high");setStageMotionEnabled(false);
  const flat=frame(s,0);
  assert(coverage(flat),s.id+" bordes transparentes");assert(flat.equals(frame(s,1.3)),s.id+" off no es estático");
  assert.equal(stageMotionStats().bytes,0);
  assert(coverage(frame(s,0,460)));assert(coverage(frame(s,0,-460)));
  const grade=frame(s,0,0,true);
  assert(!flat.equals(grade),s.id+" sin corrección visual");
  assert.equal(stagePresentationBytes(),WIDTH*HEIGHT*4);
  gradeCount++;
  g.clearRect(0,0,WIDTH,HEIGHT);drawStageLighting(g,s);
  grades.add(pixels(can).toString("base64"));
  setVisualProfile("classic");assert(flat.equals(frame(s,0,0,true)),s.id+" clásico no recupera imagen");setVisualProfile("anime");
  setStageMotionEnabled(true);
  const mov=frame(s,0);const mov2=frame(s,1.37);
  assert(coverage(mov)&&coverage(mov2),s.id+" movimiento con huecos");
  assert(!mov.equals(mov2),s.id+" sin movimiento real");
  assert(mov.equals(frame(s,12)),s.id+" ciclo de 12s no coincide");
  const high=stageMotionStats();maxBytes=Math.max(maxBytes,high.bytes);patchMax=Math.max(patchMax,high.patches);
  setQuality("low");frame(s,1.37);const low=stageMotionStats();
  assert(low.patches<=stageMotionBudget().patches&&low.bytes<=high.bytes,s.id+" presupuesto bajo");
  setQuality("medium");const e=battle(s);e.fighters[0].vx=112;e.fighters[1].blocking=true;
  const hash=stateHash(e);drawScene(bg,e,2.5+i*.05);drawScene(bg,e,2.6+i*.05);
  assert.equal(stateHash(e),hash,s.id+" cambió simulación tras render");assert(coverage(pixels(battleCanvas)));frames++;
  if(gg){const x=i%4*360,y=Math.floor(i/4)*233;gg.drawImage(battleCanvas,x,y,360,202.5);gg.fillStyle="#d6e6ff";gg.font="bold 13px sans-serif";gg.fillText(s.name.replace(/ · Animad[oa]s?$/,""),x+9,y+220);}
}
assert.equal(grades.size,20);assert.equal(gradeCount,20);
console.log("OK 20 arenas: perfiles únicos, imagen, ciclo, opción OFF idéntica, modo clásico, cobertura con extremos cámara y stateHash ("+frames+" combates).");
console.log("OK un fondo a la vez; máximo superficies de movimiento "+(maxBytes/1048576).toFixed(2)+" MiB, "+patchMax+" máscaras en alta, <=8 en baja.");
// Atmospheric layer doesn't touch HUD or floor; disabled remains transparent.
setQuality("high");
for(const s of STAGES){
  g.clearRect(0,0,WIDTH,HEIGHT);drawStageAtmosphere(g,s,2.4,17,false);assert(!pixels(can).some(Boolean));
  drawStageAtmosphere(g,s,2.4,17,true);const p=pixels(can);assert(p.some(Boolean));
  for(let i=3;i<p.length;i+=4){if(p[i]){let y=Math.floor((i>>2)/WIDTH);assert(y>=105&&y<435);}}
}
console.log("OK atmósferas detrás del combate; sin píxeles en cabecera ni piso.");
const f=new Fighter(p1,0,480,1);f.vx=120;
const snap=JSON.stringify([f.x,f.y,f.hp,f.vx,f.grounded]);
const surfaces=new Set();
for(const s of STAGES){g.clearRect(0,0,WIDTH,HEIGHT);drawStageFootwork(g,s,f,.95);surfaces.add(pixels(can).toString("base64"));}
assert.equal(surfaces.size,6);assert.equal(JSON.stringify([f.x,f.y,f.hp,f.vx,f.grounded]),snap);
f.y=GROUND_Y-45;g.clearRect(0,0,WIDTH,HEIGHT);drawStageFootwork(g,STAGES[0],f,.95);assert(!pixels(can).some(Boolean));
console.log("OK seis materiales de piso y partículas de apoyo sin desplazamiento ni efecto en vuelo.");
g.clearRect(0,0,WIDTH,HEIGHT);drawStageImpactLight(g,STAGES[0],[{x:480,y:340,t:.03,kind:"hit",size:1}]);assert(!pixels(can).some(Boolean));
drawStageImpactLight(g,STAGES[0],[{x:480,y:340,t:.03,kind:"hit",size:1.8,color:"#ffcc22"}]);const light=pixels(can);assert(light.some(Boolean));
for(let i=3;i<light.length;i+=4)if(light[i]){const y=Math.floor((i>>2)/WIDTH);assert(y>=439&&y<484);}
g.clearRect(0,0,WIDTH,HEIGHT);drawStageImpactLight(g,STAGES[0],[{x:480,y:340,t:.23,kind:"super"}]);assert(!pixels(can).some(Boolean));
console.log("OK luz de contacto fuerte restringida al piso; golpes débiles/caducados sin iluminación.");

// En 3840×2160, las coordenadas y el resultado mecánico son idénticos.
const stage=STAGES.find(s=>s.id==="mba_montanas");await prepareStage(stage.id);
const e=battle(stage,p1,p2);e.fighters[0].move=NORMALS.hook;e.fighters[0].moveTime=e.fighters[0].move.startup+.04;e.fighters[0].x=420;e.fighters[1].x=540;
const hash=stateHash(e);setVisualProfile("uhd");setQuality("high");
const uhd=createCanvas(3840,2160),ug=uhd.getContext("2d");
const timings=[];
for(let i=0;i<4;i++){const t=performance.now();drawScene(ug,e,4+i/24);timings.push(performance.now()-t);}
assert.equal(stateHash(e),hash);assert.equal(uhd.width,3840);assert.equal(uhd.height,2160);assert(coverage(pixels(uhd)));
console.log("OK salida real 3840×2160 (4 frames Canvas CPU, "+timings.slice(1).map(t=>t.toFixed(1)).join(", ")+" ms de dibujo/encolado; no FPS de Android).");
if(process.env.F88_UHD)fs.writeFileSync(process.env.F88_UHD,uhd.toBuffer("image/jpeg",90));
if(gallery)fs.writeFileSync(process.env.F88_PREVIEW,gallery.toBuffer("image/png"));
if(process.env.F88_BOSSES){
  const c=createCanvas(960,540),ctx=c.getContext("2d");ctx.fillStyle="#121426";ctx.fillRect(0,0,960,540);
  // Toma real de pelea con las tres formas, tres paneles (no arte inventado).
  for(const [i,b] of [BOSS,...SECRET_BOSSES].entries()){
    const e=battle(STAGES[17],b,p1);await prepareStage(e.config.stage.id);e.fighters[0].x=460;e.fighters[1].x=760;
    setVisualProfile("anime");drawScene(bg,e,5+i*.1);ctx.drawImage(battleCanvas,230,100,380,435,i*320,0,320,475);
    ctx.fillStyle="#dce6ff";ctx.font="bold 14px sans-serif";ctx.fillText(b.name,i*320+12,510);
  }
  fs.writeFileSync(process.env.F88_BOSSES,c.toBuffer("image/png"));
}
if(process.env.F88_FRAMES){
  const target=process.env.F88_FRAMES;fs.mkdirSync(target,{recursive:true});
  const stages=["mba_montanas","mba_volcan","mba_ring_mar","mba_templo"].map(id=>STAGES.find(s=>s.id===id));
  const frames=Array.from({length:16},()=>createCanvas(960,570));
  const w=480,h=270;
  for(const [i,s] of stages.entries()){
    await prepareStage(s.id);setQuality("high");setVisualProfile("anime");
    const e=battle(s);e.fighters[0].x=365;e.fighters[1].x=595;
    const hash=stateHash(e),x=i%2*w,y=Math.floor(i/2)*285;
    for(let n=0;n<frames.length;n++){
      drawScene(bg,e,.4+n*.16);
      const ctx=frames[n].getContext("2d");ctx.drawImage(battleCanvas,x,y,w,h);
      ctx.fillStyle="#0a101d";ctx.fillRect(x,y+h,w,15);
      ctx.fillStyle="#e6edf9";ctx.font="bold 11px sans-serif";ctx.fillText(s.name.replace(/ · Animad[oa]s?$/,""),x+8,y+h+12);
    }
    assert.equal(stateHash(e),hash);
  }
  frames.forEach((f,n)=>fs.writeFileSync(path.join(target,String(n).padStart(3,"0")+".png"),f.toBuffer("image/png")));
  console.log("OK 16 fotogramas reales de cuatro campos para demostración.");
}
releaseStageResources();assert.equal(stageImageStats().entries,0);assert.equal(stageMotionStats().bytes,0);assert.equal(stagePresentationBytes(),0);
console.log("OK liberación de un fondo, máscaras y gradación al cerrar combate.");

assert(m.spriteCacheEntries()>0);m.releaseSprites();assert.equal(m.spriteCacheEntries(),0);assert.equal(m.artCacheStats().bytes,0);console.log("OK liberación de atlas y caché de tinta al salir; memoria de escena no retenida por esas cachés.");
