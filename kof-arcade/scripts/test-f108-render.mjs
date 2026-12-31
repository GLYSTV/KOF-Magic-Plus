import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createCanvas,loadGame,prepare,arena} from "./f108-canvas.mjs";
const g=await loadGame(),roster=[...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES];
g.setQuality("low");g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);
g.prepareCinematicPortraits(roster.map(c=>c.id));
await prepare(g,["f1","f2"]);
const c=createCanvas(960,540),ctx=c.getContext("2d");
const rgba=()=>Buffer.from(ctx.getImageData(0,0,c.width,c.height).data);
const hashes=new Set();
for(const char of roster){
 for(const side of [0,1]){
  const f=new g.Fighter(char,side,side?690:270,side?-1:1);
  f.presenting=false;f.move=char.super;f.moveTime=.12;
  ctx.resetTransform();ctx.clearRect(0,0,960,540);
  const before=ctx.getTransform();
  assert(g.drawPowerCutin(ctx,f));assert.deepEqual(ctx.getTransform(),before);
  assert.equal(ctx.globalAlpha,1);
  const px=rgba();let count=0;
  for(let y=0;y<540;y++)for(let x=0;x<960;x++)if(px[(y*960+x)*4+3]){
   assert(x>=(side?766:14)&&x<(side?946:194)&&y>=106&&y<166);count++;
  }
  assert(count>6000);
  if(!side)hashes.add(createHash("sha256").update(px).digest("hex"));
 }
}
assert.equal(hashes.size,roster.length);
console.log("OK "+roster.length+" identidades únicas, dos orientaciones, tarjeta contenida y contexto restaurado.");
g.releaseCleanFrames();
const atlas=createCanvas(512,512),a=atlas.getContext("2d");a.fillStyle="#bd9";a.fillRect(20,20,300,460);
const first=g.cleanFrame(atlas,0,0,512,512,.009);
assert.equal(g.cleanFrame(atlas,0,0,512,512,.009),first);
for(let i=1;i<=27;i++)g.cleanFrame(atlas,0,0,512,512,.009+i*.00001);
const stats=g.cleanFrameStats();
assert.equal(stats.entries,24);assert.equal(stats.bytes,24*1024*1024);assert(stats.bytes<=stats.limit);
assert.notEqual(g.cleanFrame(atlas,0,0,512,512,.009),first);
g.releaseSprites();assert.equal(g.cleanFrameStats().entries,0);assert.equal(g.cleanFrameStats().bytes,0);
console.log("OK caché RGBA limitada a 24 MiB, aciertos, expulsión LRU y liberación.");
await prepare(g,["f1","f2"]);
const {e,press,tick}=arena(g,"f1","f2");
press.add("sup");tick();for(let i=0;i<7;i++)tick();
const state=g.stateHash(e);g.drawScene(ctx,e,.2);
assert.equal(g.stateHash(e),state);
g.setReducedEffects(true);g.drawScene(ctx,e,.2);assert.equal(g.stateHash(e),state);
g.releaseSprites();
console.log("OK escena y cambios de presentación sin alterar estado de combate determinista.");
