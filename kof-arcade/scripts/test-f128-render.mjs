import assert from "node:assert/strict";
import fs from "node:fs";
import {loadGame,prepare,arena,createCanvas} from "./f108-canvas.mjs";
const g=await loadGame();g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);g.setQuality("high");
const canvas=createCanvas(480,360),ctx=canvas.getContext("2d");
const clear=()=>{ctx.resetTransform();ctx.clearRect(0,0,480,360);ctx.globalAlpha=1;};
const px=()=>Buffer.from(ctx.getImageData(0,0,480,360).data);
const bounds=(data)=>{let l=480,r=-1,t=360,b=-1;for(let y=0;y<360;y++)for(let x=0;x<480;x++)if(data[(y*480+x)*4+3]>16){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return {l,r,t,b};};
let draws=0;
for(const char of g.CHARACTERS){
 await prepare(g,[char.id]);
 for(const face of [1,-1])for(const move of [g.NORMALS.jab,g.NORMALS.heavyKick]){
   const f=new g.Fighter(char,0,240,face);f.presenting=false;f.y=g.GROUND_Y;f.move=move;f.moveTime=move.startup+move.active*.38;
   assert(g.anchoredStrike(f),char.id);const before=JSON.stringify([f.x,f.y,f.moveTime,f.pose,f.hurtbox]);
   const shear=g.strikeShear(f,200);assert(shear<0&&shear>=-.12);
   const transforms=[],shifts=[];
   // Use real Canvas, recording transforms of the actual renderer, not a mock.
   const traced=new Proxy(ctx,{get(target,key){const v=target[key];if(key==="transform")return (...args)=>{transforms.push(args);return v.apply(target,args);};if(key==="translate")return (...args)=>{shifts.push(args);return v.apply(target,args);};return typeof v==="function"?v.bind(target):v;},set(target,key,value){target[key]=value;return true;}});
   clear();ctx.translate(0,315-g.GROUND_Y);const matrix=ctx.getTransform();
   assert(g.drawSprite(traced,f,.4,false));const data=px();
   const bend=transforms.find(a=>a[0]===1&&a[1]===0&&a[2]<0&&a[3]===1&&a[4]===0&&a[5]===0);
   assert(bend,char.id+" no pie anclado");assert(shifts.some(a=>a[0]===f.x&&a[1]===f.y));
   assert.deepEqual(ctx.getTransform(),matrix);assert(bounds(data).t<300,char.id);
   assert.equal(JSON.stringify([f.x,f.y,f.moveTime,f.pose,f.hurtbox]),before);draws++;
   f.blocking=true;assert(!g.anchoredStrike(f));f.blocking=false;f.aldricCaught=true;assert(!g.anchoredStrike(f));f.aldricCaught=false;f.y=g.GROUND_Y-20;assert(!g.anchoredStrike(f));f.y=g.GROUND_Y;
   g.setReducedEffects(true);assert(!g.anchoredStrike(f));g.setReducedEffects(false);g.setVisualProfile("classic");assert(!g.anchoredStrike(f));g.setVisualProfile("anime");
 }
 g.releaseSprites();
}
assert.equal(draws,104);console.log("OK 104 dibujos reales (26 luchadores × 2 sentidos × 2 golpes normales), pivote horizontal, contexto y estado intactos.");
const gallery=createCanvas(1080,780),gg=gallery.getContext("2d");
gg.fillStyle="#0e1727";gg.fillRect(0,0,1080,780);
gg.fillStyle="#f0d39d";gg.font="bold 29px sans-serif";gg.fillText("MAGIC BATTLE ARENA · F128",22,43);
gg.fillStyle="#e0e5f2";gg.font="17px sans-serif";gg.fillText("Transformación elemental · render real",22,70);
const unique=new Set(),raster=new Set();
const representative=new Map();
for(const char of [...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES]){
 const f=new g.Fighter(char,0,240,1);f.presenting=false;f.y=315;f.transTime=11.55;
 const el=g.presentationOf(char.id).element;unique.add(el);
 for(const q of ["low","medium","high"]){
   g.setQuality(q);clear();ctx.globalAlpha=.76;const alpha=ctx.globalAlpha,matrix=ctx.getTransform();
   assert(g.drawTransformationSeal(ctx,f));const a=px(),b=bounds(a);
   assert(b.r>b.l&&b.b>b.t,char.id);assert(b.l>=134&&b.r<=346&&b.t>=115&&b.b<=331,JSON.stringify({char:char.id,b}));
   assert.equal(ctx.globalAlpha,alpha);assert.deepEqual(ctx.getTransform(),matrix);
   clear();ctx.globalAlpha=.76;g.drawTransformationSeal(ctx,f);assert(a.equals(px()),char.id+" nondeterministic");
   if(q==="high"&&!representative.has(el)){representative.set(el,char);raster.add(a.toString("base64"));}
 }
 g.setReducedEffects(true);clear();assert(!g.drawTransformationSeal(ctx,f));assert(!px().some(Boolean));g.setReducedEffects(false);
 g.setVisualProfile("classic");clear();assert(!g.drawTransformationSeal(ctx,f));assert(!px().some(Boolean));g.setVisualProfile("anime");
 f.transTime=12;clear();assert(g.drawTransformationSeal(ctx,f));assert(!px().some(Boolean));
 f.transTime=10.75;clear();assert(!g.drawTransformationSeal(ctx,f));assert(!px().some(Boolean));
 f.transTime=11.5;f.bromCaught=true;clear();assert(!g.drawTransformationSeal(ctx,f));assert(!px().some(Boolean));
}
assert.equal(unique.size,9);assert.equal(raster.size,9);console.log("OK 29 identidades × 3 calidades, 9 sellos únicos: área local, reloj real, contexto restaurado y exclusiones.");
g.setQuality("high");
for(const [i,[el,char]] of [...representative.entries()].entries()){
 await prepare(g,[char.id]);const x=18+i%3*356,y=92+Math.floor(i/3)*225;
 gg.fillStyle="#1c2c3f";gg.fillRect(x,y,344,213);
 gg.fillStyle=g.ELEMENT_COLORS[el].core;gg.font="bold 17px sans-serif";gg.fillText(el.toUpperCase()+" · "+char.name,x+9,y+21,327);
 const f=new g.Fighter(char,0,0,1);f.presenting=false;f.y=g.GROUND_Y;f.transTime=11.55;
 gg.save();gg.beginPath();gg.rect(x+2,y+25,340,186);gg.clip();gg.translate(x+172,y+192);gg.scale(.76,.76);gg.translate(0,-g.GROUND_Y);
 g.drawTransformationSeal(gg,f);g.drawFighter(gg,f,.45,true);gg.restore();g.releaseSprites();
}
if(process.env.F128_GALLERY)fs.writeFileSync(process.env.F128_GALLERY,gallery.toBuffer("image/jpeg",83));
await prepare(g,["f13","f1"]);await g.prepareStage("mba_templo");const z=arena(g,"f13","f1","mba_templo",230);
z.e.fighters[0].trans=100;z.press.add("trans");z.tick();
assert(z.e.fighters[0].transTime>11.8);
for(let i=0;i<33;i++)z.tick();assert(g.transformationSealActive(z.e.fighters[0]));
const hash=g.stateHash(z.e),uhd=createCanvas(3840,2160);g.setVisualProfile("uhd");
g.drawScene(uhd.getContext("2d"),z.e,.45);assert.equal(g.stateHash(z.e),hash);
if(process.env.F128_UHD)fs.writeFileSync(process.env.F128_UHD,uhd.toBuffer("image/jpeg",83));
console.log("OK transformación real por entrada, render de combate UHD 3840×2160 y hash intacto.");
g.releaseStageResources();g.releaseSprites();
