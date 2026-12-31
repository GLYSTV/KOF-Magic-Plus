import assert from "node:assert/strict";
import { CHARACTERS, BOSS, SECRET_BOSSES, NORMALS } from "../src/game/characters";
import { Fighter } from "../src/game/fighter";
import { attackActing } from "../src/game/actionMotion";
import { AdaptiveResolution } from "../src/game/adaptiveResolution";
import { powerCutinAlpha,setCinematicEnabled } from "../src/game/cinematicVisual";
import { setVisualProfile } from "../src/game/animeVisual";
import { setReducedEffects } from "../src/game/comfort";
const roster=[...CHARACTERS,BOSS,...SECRET_BOSSES];
let checked=0;
for(const c of roster){
 const moves=[...Object.entries(NORMALS).map(([id,m])=>({...m,...c.normals?.[id]})),...c.specials,...(c.advanced??[]),c.super,c.desperation];
 for(const m of moves){
  const end=m.startup+Math.max(.001,m.active),total=end+Math.max(.001,m.recovery);
  assert.deepEqual(attackActing(c.id,m,0),{offset:0,shear:0});
  assert.equal(attackActing(c.id,m,total+.01).offset,0);
  for(let i=0;i<=160;i++){
    const a=attackActing(c.id,m,total*i/160);
    assert(Number.isFinite(a.offset)&&Math.abs(a.offset)<22&&Math.abs(a.shear)<.15);
  }
  const edges=[m.startup,end,total];
  if(m.kind==="strike"&&m.hits&&m.hits>1)for(let i=1;i<Math.min(32,m.hits);i++)edges.push(m.startup+m.active*i/Math.min(32,m.hits));
  for(const t of edges)assert(Math.abs(attackActing(c.id,m,t-1e-7).offset-attackActing(c.id,m,t+1e-7).offset)<.01,`${c.id}/${m.id}/${t}`);
  checked++;
 }
}
console.log("OK "+checked+" movimientos y "+roster.length+" luchadores, actuación continua y simetría visual sin alterar el reloj.");
const r=new AdaptiveResolution(), stream=(hz:number,s:number,active=true)=>{for(let i=0;i<hz*s;i++)r.sample(1000/hz,active);};
assert.equal(r.configure("uhd",true,true).scale,4);
stream(30,3);assert.equal(r.reading.scale,3);
stream(30,9);assert.equal(r.reading.scale,1);
stream(60,9);assert.equal(r.reading.scale,1.5);
for(let i=0;i<100;i++)r.sample(3000);stream(20,15,false);assert.equal(r.reading.scale,1.5);
r.configure("hd",false,false);stream(20,12);assert.equal(r.reading.scale,2);
r.configure("classic",true,true);stream(60,12);assert.equal(r.reading.scale,1);
r.configure("uhd",false,true);assert.equal(r.reading.scale,4);
stream(40,1);r.sample(1000,false);stream(40,1);assert.equal(r.reading.scale,4);
console.log("OK resolución con histéresis, límite, pausa, rendimiento simulado y opción fija.");
setVisualProfile("anime");setCinematicEnabled(true);setReducedEffects(false);
for(const c of roster){
 const f=new Fighter(c,0,250,1);f.presenting=false;f.move=c.super;f.moveTime=.1;
 assert(powerCutinAlpha(f)>0,c.id);
 f.moveTime=1;assert.equal(powerCutinAlpha(f),0);
 f.moveTime=.1;f.bromCaught=true;assert.equal(powerCutinAlpha(f),0);f.bromCaught=false;
 setReducedEffects(true);assert.equal(powerCutinAlpha(f),0);setReducedEffects(false);
 setVisualProfile("classic");assert.equal(powerCutinAlpha(f),0);setVisualProfile("anime");
 f.move=NORMALS.jab;assert.equal(powerCutinAlpha(f),0);
}
console.log("OK tarjetas de súper para todo el plantel; se ocultan bajo efecto reducido, clásico, captura y normales.");
