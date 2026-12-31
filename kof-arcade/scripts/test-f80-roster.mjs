// F73–80: real Canvas, all roster, bosses, portraits and visual-only isolation.
// Ejecutar desde kof-arcade: node scripts/test-f80-roster.mjs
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
export {CHARACTERS,NORMALS,BOSS,SECRET_BOSSES} from "./src/game/characters.ts";
export {SHEETS} from "./src/game/sheets.ts";
export {GROUND_Y,WIDTH,HEIGHT,STAGES,DIFFICULTIES} from "./src/game/types.ts";
export * from "./src/game/animeFighterArt.ts";
export * from "./src/game/animeVisual.ts";
export * from "./src/game/cinematicVisual.ts";
export {drawFighter} from "./src/game/model.ts";
export {drawScene} from "./src/game/render.ts";
export {FightEngine} from "./src/game/engine.ts";
export {stateHash} from "./src/net/lockstep.ts";
export {setQuality} from "./src/game/quality.ts";
export {defensesOf} from "./src/game/defenses.ts";
export {presentationOf,motionProfile,isRosterArtId} from "./src/game/rosterPresentation.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f57"}));b.onLoad({filter:/.*/,namespace:"f57"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {drawSprite,preloadSprites,slashFrame,Fighter,CHARACTERS,NORMALS,BOSS,SECRET_BOSSES,SHEETS,GROUND_Y,setVisualProfile,setCinematicEnabled,setRosterArtEnabled,setKingArtEnabled,artCacheStats,drawTransformationPortraits,drawAnimeContact,drawFighter,drawScene,FightEngine,STAGES,DIFFICULTIES,stateHash,setQuality,presentationOf,motionProfile,isRosterArtId,poseLean,applyPoseLean,defensesOf}=await import("data:text/javascript;base64,"+Buffer.from(code.outputFiles[0].text).toString("base64"));
const roster=CHARACTERS.filter(c=>isRosterArtId(c.id));assert.equal(roster.length,24);
preloadSprites(CHARACTERS.map(c=>c.id));await Promise.all(pending);
setCinematicEnabled(false);setRosterArtEnabled(true);setKingArtEnabled(true);setQuality("medium");
function fighter(c,side=0){const f=new Fighter(c,side,230,side===0?1:-1);f.presenting=false;return f;}
const pixels=c=>Buffer.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data);
const alpha=d=>{const a=Buffer.alloc(d.length/4);for(let i=0;i<a.length;i++)a[i]=d[i*4+3];return a;};
const raster=(f,prof,t=.21,boss=false)=>{
  setVisualProfile(prof);const c=createCanvas(460,330),g=c.getContext("2d");
  g.translate(0,300-GROUND_Y);
  if(boss)drawFighter(g,f,t,true);else assert(drawSprite(g,f,t,true),f.char.id);
  return pixels(c);
};
const pose=(f,m)=>{f.move=m;f.moveTime=m.startup+m.active*.45;};
const poses=[["reposo",()=>{}],["marcha",f=>f.vx=110*f.facing],["guardia",f=>f.blocking=true],
 ["guardia baja",f=>{f.blocking=true;f.crouching=true;}],["golpe",f=>pose(f,NORMALS.hook)],
 ["patada",f=>pose(f,NORMALS.heavyKick)],["aéreo",f=>{f.y=GROUND_Y-55;f.vy=-200;pose(f,NORMALS.airKick);}],
 ["especial",f=>pose(f,f.char.specials[0])]];
let count=0;
for(const c of roster)for(const side of [0,1])for(const [name,setup] of poses){
  const f=fighter(c,side);setup(f);
  const snap=JSON.stringify([f.x,f.y,f.hp,f.power,f.moveTime,f.move?.id,f.facing,f.transTime]);
  const classic=raster(f,"classic"),anime=raster(f,"anime");
  const label=c.name+" "+name+" lado "+side;
  assert(alpha(classic).some(Boolean),label+" sin píxeles");
  assert.deepEqual(alpha(anime),alpha(classic),label+" cambió cobertura o estatura");
  assert(!anime.equals(classic),label+" sin tratamiento RGB");
  assert.equal(JSON.stringify([f.x,f.y,f.hp,f.power,f.moveTime,f.move?.id,f.facing,f.transTime]),snap);
  count++;
}
assert.equal(count,384);
console.log("OK "+count+" comparaciones RGBA: 24 luchadores × 8 poses × 2 lados, alfa/estado idénticos y RGB diferente.");
setVisualProfile("anime");setRosterArtEnabled(false);
for(const c of roster){
  const f=fighter(c);assert.deepEqual(raster(f,"anime"),raster(f,"classic"),c.name+" apagar no restaura original");
}
setRosterArtEnabled(true);setVisualProfile("anime");
const stats=artCacheStats();assert(stats.bytes<=stats.limit&&stats.entries>0);
console.log("OK opción independiente para 24, caché de superficies dentro de 48 MiB ("+Math.round(stats.bytes/1048576)+" MiB).");
// Portraits for every selectable fighter, including old F72 pair.
setCinematicEnabled(true);
for(const c of CHARACTERS){
  const f=fighter(c);f.transTime=11.7;
  const can=createCanvas(960,540),g=can.getContext("2d");
  drawTransformationPortraits(g,[f]);assert(pixels(can).some(Boolean),c.name+" retrato no visible");
  g.clearRect(0,0,960,540);f.transTime=10;drawTransformationPortraits(g,[f]);assert(!pixels(can).some(Boolean));
}
console.log("OK 26 retratos reales visibles solo dentro de la ventana de transformación.");
const bosses=[BOSS,...SECRET_BOSSES];
for(const c of bosses){
  const f=fighter(c);
  const classic=raster(f,"classic",.21,true),anime=raster(f,"anime",.21,true);
  assert(alpha(classic).some(Boolean));assert(!classic.equals(anime),c.name+" bandas no visibles");
  function extent(buf){let top=330,bottom=-1;for(let y=0;y<330;y++)for(let x=0;x<460;x++)if(buf[(y*460+x)*4+3]>32){top=Math.min(top,y);bottom=Math.max(bottom,y);}return [top,bottom];}
  assert.deepEqual(extent(classic),extent(anime),c.name+" altura de rig modificada");
}
console.log("OK las 3 formas de jefe conservan la altura de rig y reciben bandas cel y armadura articulada.");
// Preserve mechanical state through real render with existing inputs, all roster.
let pairs=0;
for(let i=0;i<CHARACTERS.length;i+=2){
  const a=CHARACTERS[i],b=CHARACTERS[(i+1)%CHARACTERS.length],press=new Set();
  const e=new FightEngine({teams:[[a],[b]],stage:STAGES.find(s=>s.id==="bosque"),difficulty:DIFFICULTIES[0],player2:"human",training:false},{poll(){},isHeld(){return false;},wasPressed(p,k){return press.has(p+":"+k);},consumePresses(){press.clear();}});
  e.phase="fight";e.message=e.messageSub="";e.fighters.forEach(f=>f.presenting=false);
  e.fighters[0].x=390;e.fighters[1].x=570;
  press.add("0:a");press.add("1:b");e.step(1/60);assert(e.fighters[0].move?.button==="punch",a.name+" entrada A");assert(e.fighters[1].move?.button==="kick",b.name+" entrada B");
  const h=stateHash(e);const c=createCanvas(960,540);drawScene(c.getContext("2d"),e,1);await Promise.all(pending);drawScene(c.getContext("2d"),e,1);
  assert.equal(stateHash(e),h);assert(pixels(c).some(Boolean));pairs++;
}
console.log("OK "+pairs+" parejas de combate reales, entradas A/B y stateHash inalterado al dibujar.");
// All nine elemental colors and local extent of the accent.
const samples=new Map();
for(const c of roster){
  const el=presentationOf(c.id).element;if(samples.has(el))continue;
  const cn=createCanvas(320,260),g=cn.getContext("2d");drawAnimeContact(g,{who:c.name,x:160,y:130,t:.045,size:1,hitDir:1});
  const buf=pixels(cn);
  for(let y=0;y<260;y++)for(let x=0;x<320;x++)if(buf[(y*320+x)*4+3])assert(Math.abs(x-160)<115&&Math.abs(y-130)<115);
  samples.set(el,buf);
}
assert.equal(samples.size,9);
assert.equal(new Set([...samples.values()].map(b=>b.toString("base64"))).size,9);
console.log("OK nueve familias elementales diferenciadas con contacto localizado.");
// Adjustable motion without affecting the vertical transform, including the bosses.
for(const c of [...roster,...bosses]){
  const f=fighter(c);f.move=NORMALS.hook;f.moveTime=f.move.startup+f.move.active*.5;
  assert(poseLean(f,1)<0);const cn=createCanvas(16,16),g=cn.getContext("2d");
  g.translate(8,12);g.scale(f.facing,1);const a=g.getTransform();applyPoseLean(g,f,1);
  const b=g.getTransform();assert.equal(a.f,b.f);assert.equal(a.d,b.d);assert.equal(a.b,b.b);assert.notEqual(a.c,b.c);
}
console.log("OK movimiento por perfil: matriz horizontal en 27 personajes restantes/jefes.");
let dodges=0;
for(const c of roster){
  const def=defensesOf(c).find(d=>d.type==="dodge");if(!def)continue;
  const f=fighter(c);f.defense=def;f.defTime=def.duration*.5;f.dashVx=-360*f.facing;
  assert(poseLean(f,1)>.04);f.dashVx=360*f.facing;assert(poseLean(f,1)<-.04);
  f.defTime=def.duration;assert(Math.abs(poseLean(f,1))<1e-9);dodges++;
}
assert(dodges>0);console.log("OK "+dodges+" defensas de esquiva con inclinación según desplazamiento real.");

// Roster sheet and optional animation frames use the game's actual sprite renderer.
if(process.env.F80_PREVIEW||process.env.F80_FRAMES){
  const all=[...CHARACTERS,...bosses],W=180,H=198,cols=6,rows=Math.ceil(all.length/cols);
  const frames=process.env.F80_FRAMES?16:1;
  if(process.env.F80_FRAMES)fs.mkdirSync(process.env.F80_FRAMES,{recursive:true});
  for(let n=0;n<frames;n++){
    const cn=createCanvas(cols*W,rows*H),g=cn.getContext("2d");
    g.fillStyle="#0b1020";g.fillRect(0,0,cn.width,cn.height);
    for(let i=0;i<all.length;i++){
      const c=all[i],x=(i%cols)*W,y=Math.floor(i/cols)*H;
      g.save();g.translate(x,y);g.beginPath();g.rect(1,1,W-2,H-2);g.clip();
      const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,"#121b30");grad.addColorStop(1,"#1c2c3f");g.fillStyle=grad;g.fillRect(0,0,W,H);
      g.fillStyle=c.palette.glow;g.globalAlpha=.65;g.fillRect(10,6,W-20,2);g.globalAlpha=1;
      const f=fighter(c);f.x=0;
      if(!c.boss){
        if(n>=1&&n<=3){f.vx=135;f.running=true;}
        else if(n>=4&&n<=6){f.move=NORMALS.jab;const m=f.move;f.moveTime=(n-4)/2*(m.startup+m.active*.8);}
        else if(n>=7&&n<=10){f.move=NORMALS.heavyKick;const m=f.move;f.moveTime=(n-7)/3*(m.startup+m.active+m.recovery);}
        else if(n===11||n===12){f.blocking=true;f.crouching=n===12;}
        else if(n===13){f.crouching=true;}
        else if(n===14){f.y=GROUND_Y-20;f.vy=-150;}
      }
      g.save();g.translate(90,165);g.scale(.64,.64);g.translate(0,-GROUND_Y);
      drawFighter(g,f,n/10,false);g.restore();
      g.fillStyle="#101625";g.fillRect(0,H-30,W,30);
      g.fillStyle="#f4f4f8";g.font="bold 12px Arial";g.textAlign="center";g.textBaseline="middle";g.fillText(c.name,W/2,H-15,W-10);
      g.restore();
    }
    if(n===0&&process.env.F80_PREVIEW)fs.writeFileSync(process.env.F80_PREVIEW,cn.toBuffer("image/png"));
    if(process.env.F80_FRAMES)fs.writeFileSync(path.join(process.env.F80_FRAMES,String(n).padStart(3,"0")+".png"),cn.toBuffer("image/png"));
  }
}
