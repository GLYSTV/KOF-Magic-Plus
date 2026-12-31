import assert from "node:assert/strict";
import { loadGame, arena, createCanvas } from "./f108-canvas.mjs";
const g=await loadGame();
g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);g.setQuality("high");
const canvas=createCanvas(300,240),ctx=canvas.getContext("2d");
let checked=0;
const draw=(fx)=>{
 ctx.resetTransform();ctx.clearRect(0,0,300,240);ctx.globalAlpha=.83;
 const before=ctx.getTransform(),alpha=ctx.globalAlpha;
 assert(g.drawContactArt(ctx,fx));assert.deepEqual(ctx.getTransform(),before);assert.equal(ctx.globalAlpha,alpha);
 return Buffer.from(ctx.getImageData(0,0,300,240).data);
};
for(const char of [...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES]){
 for(const dir of [1,-1]){
  const fx={kind:"hit",x:150,y:120,t:.09,size:1.35,contact:{x:150,y:120,type:"strike",id:char.id,dir}};
  const baseline=draw(fx),finished={...fx,contactAccent:"signature"},counter={...fx,contactAccent:"counter"};
  const snapshot=JSON.stringify(finished),accent=draw(finished),gold=draw(counter);
  assert(accent.some(Boolean));assert(!baseline.equals(accent));assert(!baseline.equals(gold));
  assert(accent.equals(draw(finished)));assert.equal(JSON.stringify(finished),snapshot);
  g.setReducedEffects(true);assert(!g.drawContactArt(ctx,finished));g.setReducedEffects(false);
  g.setCinematicEnabled(false);assert(!g.drawContactArt(ctx,finished));g.setCinematicEnabled(true);
  checked++;
 }
}
assert.equal(checked,58);
console.log("OK 58 variantes de contacto real con acento de remate y contraataque, reproducibles, reversibles y sin mutar el efecto.");
// A counter is detected by the actual engine while the opponent starts an attack.
const z=arena(g,"f1","f13","torneo",47);
const [a,b]=z.e.fighters;
b.move=g.NORMALS.hook;b.moveTime=0;
z.press.add("a");for(let i=0;i<20&&!z.e.effects.some(f=>f.contactAccent==="counter");i++)z.tick();
assert(z.e.effects.some(f=>f.contactAccent==="counter"),"contraataque no marcado por el motor");
assert(!z.e.effects.some(f=>f.contactAccent==="signature"),"un golpe nunca completa el combo");
console.log("OK acento del contraataque confirmado por el motor; sin remate falso.");
