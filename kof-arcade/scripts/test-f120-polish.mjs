// F117–120: original procedural artwork, combat articulation, environmental
// lighting, and bounded surface reuse with real CPU Canvas.
import assert from "node:assert/strict";
import fs from "node:fs";
import {createCanvas,Image,loadGame,prepare,arena} from "./f108-canvas.mjs";
const g=await loadGame(),bosses=[g.BOSS,...g.SECRET_BOSSES];
g.setVisualProfile("anime");g.setQuality("high");g.setCinematicEnabled(true);g.setReducedEffects(false);
await prepare(g,["f1",...bosses.map(c=>c.id)]);
const canvas=createCanvas(600,600),ctx=canvas.getContext("2d");
function clear(){ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.clearRect(0,0,600,600);}
const pixels=(c=canvas)=>Buffer.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data);
function render(f,t=.65){clear();ctx.translate(255,535);ctx.scale(2.6,2.6);ctx.translate(-f.x,-f.y);g.drawFighter(ctx,f,t,true);return pixels();}
const gallery=createCanvas(2304,1180),gg=gallery.getContext("2d");
gg.fillStyle="#0b1424";gg.fillRect(0,0,2304,1180);
gg.font="bold 42px sans-serif";gg.fillStyle="#f7d38d";gg.fillText("MAGIC BATTLE ARENA  /  F120",40,61);
gg.font="22px sans-serif";gg.fillStyle="#b6c5dc";gg.fillText("Metal, grabados y tejido · Mismo rig, pose y escala de combate",42,95);
let motions=0,changed=0,cacheChecks=0,peak=0;
for(const [i,char] of bosses.entries()){
 const f=new g.Fighter(char,0,290,1);f.presenting=false;
 const stateBefore=JSON.stringify({pose:f.pose,char:f.char,x:f.x,y:f.y,hurtbox:f.hurtbox});
 const x=i*768;
 gg.fillStyle="#17263a";gg.fillRect(x+12,125,744,1030);
 gg.fillStyle="#f5e3c2";gg.font="bold 24px sans-serif";gg.fillText(char.name,x+35,166,710);
 // Baseline images are optional evidence, captured by the same renderer before edits.
 const baseline=process.env.F120_BASELINE_DIR?process.env.F120_BASELINE_DIR+"/"+char.id+".png":"";
 render(f);
 if(process.env.F120_BASELINE_DIR&&fs.existsSync(baseline)){
   const im=new Image();im.src=baseline;await im.decode();
   const old=createCanvas(600,600);old.getContext("2d").drawImage(im,0,0);
   assert(!pixels(old).equals(pixels()),char.id+" art unchanged");
   gg.fillStyle="#a9bad0";gg.font="18px sans-serif";gg.fillText("F116",x+45,213);gg.drawImage(im,0,0,600,600,x+18,238,364,364);
   changed++;
 }
 gg.fillStyle="#e4c68a";gg.font="18px sans-serif";gg.fillText("F120",x+411,213);
 gg.drawImage(canvas,0,0,600,600,x+390,238,364,364);
 gg.fillStyle="#293e55";gg.fillRect(x+30,616,708,1);
 g.drawIdentityPortrait(gg,f,x+148,656,472,456);
 for(const q of ["low","medium","high"]){
   g.setQuality(q);const first=render(f),a=g.bossPartCacheStats();const again=render(f),b=g.bossPartCacheStats();
   assert(first.equals(again));assert.equal(a.misses,b.misses);assert(b.hits>a.hits);assert(b.entries>0&&b.bytes<=b.limit);assert.equal(b.limit,({low:2,medium:4,high:8})[q]*1024*1024);
   peak=Math.max(peak,b.bytes);cacheChecks++;
 }
 assert.equal(JSON.stringify({pose:f.pose,char:f.char,x:f.x,y:f.y,hurtbox:f.hurtbox}),stateBefore);
 // Pure secondary motion sampled at boundaries and within all existing powers.
 for(const m of [...char.specials,char.super,char.desperation,g.NORMALS.jab].filter(Boolean)){
   const duration=m.startup+m.active+m.recovery;
   assert.deepEqual(g.bossAttackArt(char.id,m,0),{wrist:0,cape:0,brace:0});
   assert.deepEqual(g.bossAttackArt(char.id,m,duration+.001),{wrist:0,cape:0,brace:0});
   for(let k=0;k<=60;k++){
     const t=duration*k/60,a=g.bossAttackArt(char.id,m,t);
     assert(Object.values(a).every(Number.isFinite));assert(Math.abs(a.wrist)<=.28&&Math.abs(a.cape)<=6&&Math.abs(a.brace)<.14);
     const pose=g.bossActingPose(f.pose,a);
     // F174-F183: torso, cabeza y brazo delantero acompañan el golpe con un margen muy pequeño.
     assert(Math.abs(pose.lean-f.pose.lean)<.01&&Math.abs(pose.head-f.pose.head)<.02);assert.equal(pose.dip,f.pose.dip);
     assert.deepEqual(pose.fLeg,f.pose.fLeg);assert.deepEqual(pose.bLeg,f.pose.bLeg);assert(pose.fArm.every((v,i)=>Math.abs(v-f.pose.fArm[i])<.02));
   }
   for(const boundary of [m.startup,m.startup+m.active]){
     const a=g.bossAttackArt(char.id,m,boundary-1e-6),b=g.bossAttackArt(char.id,m,boundary+1e-6);
     assert(Math.abs(a.wrist-b.wrist)<.002&&Math.abs(a.cape-b.cape)<.002);
   }
   f.move=m;f.moveTime=m.startup+m.active*.4;
   assert.notDeepEqual(g.bossCombatActing(f,true),{wrist:0,cape:0,brace:0});
   assert.deepEqual(g.bossCombatActing(f,false),{wrist:0,cape:0,brace:0});
   f.stun=.2;assert.deepEqual(g.bossCombatActing(f,true),{wrist:0,cape:0,brace:0});f.stun=0;
   f.blocking=true;assert.deepEqual(g.bossCombatActing(f,true),{wrist:0,cape:0,brace:0});f.blocking=false;
   f.bromCaught=true;assert.deepEqual(g.bossCombatActing(f,true),{wrist:0,cape:0,brace:0});f.bromCaught=false;
   f.move=null;motions++;
 }
}
if(process.env.F120_GALLERY)fs.writeFileSync(process.env.F120_GALLERY,gallery.toBuffer("image/png"));
console.log(`OK ${cacheChecks} comprobaciones frío/caliente (3 jefes × 3 calidades); reutilización exacta, máximo observado ${peak} bytes, presupuestos 2/4/8 MiB, ${changed} comparaciones F116 opcionales.`);
console.log(`OK ${motions} movimientos existentes × 61 muestras, continuidad, pose corporal/piernas/altura intactas y exclusiones.`);
// The direct path is required when compositing translucent characters.
clear();ctx.globalAlpha=.55;const beforeCache=g.bossPartCacheStats();let painted=0;
g.cachedBossPart(ctx,"test-alpha",{x:0,y:0,w:20,h:20},c=>{painted++;c.fillStyle="#fff";c.fillRect(0,0,20,20);});
assert.equal(painted,1);assert.deepEqual(g.bossPartCacheStats(),beforeCache);assert(Math.abs(ctx.globalAlpha-.55)<.01);
// Exercise LRU pressure with real surfaces, then drop the quality tier.
g.releaseBossPartCache();clear();g.setQuality("low");
for(let i=0;i<5;i++)g.cachedBossPart(ctx,"pressure:"+i,{x:0,y:0,w:150,h:150},c=>{c.fillStyle="#225577";c.fillRect(0,0,150,150);});
let budget=g.bossPartCacheStats();assert(budget.evictions>0&&budget.bytes<=2*1024*1024);
g.setQuality("medium");g.cachedBossPart(ctx,"new-tier",{x:0,y:0,w:20,h:20},c=>{c.fillStyle="#fff";c.fillRect(0,0,20,20);});
budget=g.bossPartCacheStats();assert.equal(budget.entries,1);assert.equal(budget.bytes,40000);
g.releaseSprites();assert.equal(g.bossPartCacheStats().bytes,0);
console.log("OK presión LRU real en baja, descarte previo al cambiar calidad y liberación al salir.");
await prepare(g,["f1",...bosses.map(c=>c.id)]);
// One bounded weather-light layer, differentiated across every scenario.
const stageCanvas=createCanvas(960,540),sc=stageCanvas.getContext("2d"),unique=new Set();
for(const s of g.STAGES){
 g.setQuality("high");g.setVisualProfile("anime");sc.clearRect(0,0,960,540);
 const transform=sc.getTransform();g.drawStageDepth(sc,s,1,0,false);assert(!pixels(stageCanvas).some(Boolean));
 g.drawStageDepth(sc,s,1,0,true);const a=pixels(stageCanvas);
 assert.deepEqual(sc.getTransform(),transform);assert.equal(sc.globalAlpha,1);
 let visible=0;
 for(let y=0;y<540;y++)for(let x=0;x<960;x++)if(a[(y*960+x)*4+3]){assert(y>=105&&y<435);visible++;}
 assert(visible>2000,s.id);unique.add(a.toString("base64"));
 const first=g.stageDepthStats();sc.clearRect(0,0,960,540);g.drawStageDepth(sc,s,3.1,120,true);
 assert(!pixels(stageCanvas).equals(a));const second=g.stageDepthStats();
 assert.equal(first.builds,second.builds);assert.equal(second.entries,1);assert(second.bytes<1.5*1024*1024);assert(second.hits>first.hits);
 g.setVisualProfile("classic");sc.clearRect(0,0,960,540);g.drawStageDepth(sc,s,1,0,true);assert(!pixels(stageCanvas).some(Boolean));
}
assert.equal(unique.size,g.STAGES.length);g.releaseStageResources();assert.equal(g.stageDepthStats().bytes,0);
console.log(`OK ${unique.size} escenarios: luz única, movimiento por tiempo/pan, sin cabecera/suelo, OFF y Clásico transparentes, 1 textura < 1.5 MiB liberada.`);
// Actual input enters a normal strike in FightEngine; replay state must stay unchanged
// under drawing with new polish, three levels, both facing directions.
g.setVisualProfile("anime");g.setQuality("high");g.setReducedEffects(false);
await g.prepareStage("mba_templo");
let actual=0;
for(const char of bosses){
 for(const pos of [0,1]){
  const z=arena(g,char.id,"f1","mba_templo",220);
  const boss=z.e.fighters[0];if(pos){boss.x=600;boss.facing=-1;z.e.fighters[1].x=360;z.e.fighters[1].facing=1;}
  z.press.add("a");z.tick();assert(boss.move,char.id+" normal not started");
  for(let i=0;i<4;i++)z.tick();assert(boss.move);
  const hash=g.stateHash(z.e),pose=JSON.stringify(boss.pose),hurtbox=JSON.stringify(boss.hurtbox);
  for(const q of ["low","medium","high"]){
   g.setQuality(q);g.drawScene(sc,z.e,.65);
   assert.equal(g.stateHash(z.e),hash);assert.equal(JSON.stringify(boss.pose),pose);assert.equal(JSON.stringify(boss.hurtbox),hurtbox);
  }
  actual++;
 }
}
console.log(`OK ${actual} ataques iniciados por entrada real, 3 calidades y ambos lados, hash intacto.`);
if(process.env.F120_UHD){
 g.setVisualProfile("uhd");g.setQuality("high");g.setReducedEffects(false);
 const z=arena(g,"abaddon_ascendido","f1","mba_templo",210);
 z.e.fighters[0].hp=z.e.fighters[0].maxHp*.3;
 const u=createCanvas(3840,2160);g.drawScene(u.getContext("2d"),z.e,.65);g.drawTransBars(u.getContext("2d"),z.e.fighters,.65);
 fs.writeFileSync(process.env.F120_UHD,u.toBuffer("image/jpeg",94));
}
g.releaseSprites();g.releaseStageResources();
