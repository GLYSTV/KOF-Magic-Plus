import assert from "node:assert/strict";
import {CHARACTERS,moveList} from "../src/game/characters";
import {FightEngine} from "../src/game/engine";
import {InputManager} from "../src/game/input";
import {ALDRIC_MOVES} from "../src/game/aldric/config";
import {DRAGON,DRAGON_HITS,SWORD_HITS,SWORDS,aldricHitWeight,dragonTarget,swordRay} from "../src/game/aldric/sequence";
import {GROUND_Y,STAGES,DIFFICULTIES} from "../src/game/types";
import {stateHash} from "../src/net/lockstep";
import {slashFrame} from "../src/game/sprite";
const king=CHARACTERS.find(c=>c.id==="f1")!, rival=CHARACTERS.find(c=>c.id==="f2")!;
let n=0;
function test(label:string,fn:()=>void){fn();console.log("OK "+label);n++;}
function arena(side:0|1=0,training=false,gap=240) {
 const input=new InputManager();
 const e=new FightEngine({teams:side===0?[[king],[rival]]:[[rival],[king]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:"human",training},input);
 e.phase="fight";e.message=e.messageSub="";e.fighters.forEach(f=>f.presenting=false);
 const a=e.fighters[side],b=e.fighters[1-side],dir=side===0?1:-1;
 a.x=480-dir*gap/2;b.x=480+dir*gap/2;
 const tick=()=>e.step(1/60);
 const wait=(condition:()=>boolean,limit=1000)=>{for(let i=0;i<limit;i++){if(condition())return;tick();}assert(condition(),"tiempo agotado");};
 const held=new Set<string>(), pressed=new Set<string>();
 if(side===1)e.input={poll(){},isHeld(p,act){return p===side&&held.has(act);},wasPressed(p,act){return p===side&&pressed.has(act);},consumePresses(){pressed.clear();}};
 const tap=(alt=false)=>{if(side===0){if(alt)input.setTouch("down",true);input.setTouch("sup",true);tick();input.setTouch("sup",false);input.setTouch("down",false);}else{if(alt)held.add("down");pressed.add("sup");tick();held.clear();}};
 return {e,a,b,input,tick,wait,tap};
}
for(const side of [0,1] as const)test("Dragón levanta y derriba con 35 impactos, lado "+side,()=>{
 const {e,a,b,tap,wait}=arena(side);const hp=b.hp,pow=a.power;
 tap();assert.equal(a.move?.id,ALDRIC_MOVES.dragon);assert.equal(a.power,pow-200);
 wait(()=>e.projectiles.length>0);assert.equal(e.projectiles.length,1);
 wait(()=>!!e.aldricDragon);const pause=e.timeLeft, initial=b.hp;
 assert(initial<hp&&b.aldricCaught);assert(stateHash(e).includes("aldric:"));
 wait(()=>e.aldricDragon!.time>=DRAGON.rise);
 assert(b.y<=GROUND_Y-DRAGON.height+1);assert(b.hp<initial);assert.equal(e.aldricDragon!.hits,20);assert.equal(e.comboHits[side],20);assert(Math.abs(hp-b.hp-b.maxHp*.25*.35)<1e-6);assert.equal(e.timeLeft,pause);
 wait(()=>e.aldricDragon!.slammed);
 assert.equal(b.y,GROUND_Y);assert(b.downTimer>0);assert.equal(e.comboHits[side],35);
 assert(Math.abs(hp-b.hp-b.maxHp*.25)<1e-6);assert(e.effects.some(x=>x.kind==="aldricSlam"));
 wait(()=>!e.aldricDragon);assert(!b.aldricCaught&&b.downTimer>0&&a.move===null);
});
test("Flechas abajo + F activa espadas sin transformar y sin usar atlas transformado",()=>{
 const {e,a,b,tap,wait}=arena();a.power=100;const hp=b.hp;
 tap(true);assert.equal(a.move?.id,ALDRIC_MOVES.swords);assert.equal(a.power,0);assert.equal(a.transTime,0);assert(!a.crouching);assert(slashFrame(a,0)<100);
 wait(()=>e.projectiles.length>0);assert.equal(e.projectiles[0].move.projectile?.shape,"aldricSwords");
 wait(()=>!!e.aldricSwords);assert.equal(e.comboHits[0],1);assert(!e.aldricDragon);wait(()=>e.effects.some(x=>x.kind==="aldricSwordsHit"));assert.equal(e.comboHits[0],25);assert(Math.abs(hp-b.hp-b.maxHp*.25)<1e-6);
});
test("Sin POW, abajo+F no transforma ni lanza ni otro súper",()=>{
 const {e,a,tap,tick}=arena();a.power=0;tap(true);for(let i=0;i<100;i++)tick();assert(!a.move&&!e.projectiles.length&&!e.aldricDragon);
});
test("F transformado con 0 POW lanza dragón gratis una vez, sin duplicar",()=>{
 const {e,a,tap,wait,input,tick}=arena();a.power=0;input.setTouch("trans",true);tick();input.setTouch("trans",false);assert(a.transTime>0&&a.novaReady);
 wait(()=>e.hitstop<=0);tap();assert.equal(a.move?.id,ALDRIC_MOVES.dragon);assert(!a.novaReady);wait(()=>e.projectiles.length>0);assert.equal(e.projectiles.length,1);
});
test("Espadas con una barra no consumen el dragón gratuito de la transformación",()=>{
 const {e,a,tap,wait}=arena();a.transTime=9;a.novaReady=true;a.power=100;
 tap(true);assert.equal(a.move?.id,ALDRIC_MOVES.swords);assert(a.novaReady);wait(()=>e.projectiles.length>0);assert.equal(e.projectiles.length,1);
});
test("Bloqueo de dragón impide secuencia; solo chip",()=>{
 const {e,a,b,tap,wait}=arena(0,false,230);tap();
 // Guardia directamente por pasos humanos para conservar postura.
 e.input={poll(){},isHeld(p,act){return p===1&&act==="right";},wasPressed(){return false;},consumePresses(){}};
 wait(()=>e.effects.some(x=>x.kind==="block"));assert(!e.aldricDragon);assert.equal(b.y,GROUND_Y);assert(b.hp>b.maxHp*.9);
});
test("Dragón no atrapa si falla contra objetivo invulnerable",()=>{
 const {e,b,tap,tick}=arena();tap();b.invuln=4;
 for(let i=0;i<180;i++)tick();assert(!e.aldricDragon);assert.equal(b.hp,b.maxHp);assert.equal(b.y,GROUND_Y);
});
test("KO al estrellarse, no durante elevación",()=>{
 const {e,b,tap,wait}=arena();b.hp=3;tap();wait(()=>!!e.aldricDragon);
 assert(b.hp>0&&e.phase==="fight");wait(()=>e.aldricDragon!.slammed);assert.equal(b.hp,0);wait(()=>e.phase==="ko");
});
test("Reiniciar entrenamiento limpia captura, proyectil y efectos",()=>{
 const {e,a,b,tap,wait}=arena(0,true);tap();wait(()=>!!e.aldricDragon);e.resetTraining();assert(!e.aldricDragon&&!b.aldricCaught&&!e.projectiles.length&&!e.effects.length);assert.equal(b.y,GROUND_Y);assert.equal(a.transTime,0);
});
test("Lista de comandos nombra dragón y espadas",()=>{const list=moveList(king);assert(list.some(m=>m.name==="Corona de Espadas"&&m.input.includes("↓ + F")));assert(list.some(m=>m.name.includes("Dragón")&&m.note.includes("2 POW")));});
test("35 marcas distintas y 25 marcas distintas; suma de daño 100%",()=>{
 assert.equal(DRAGON_HITS.length,35);assert.equal(SWORD_HITS.length,25);
 assert.equal(DRAGON_HITS[19],DRAGON.rise);assert.equal(DRAGON_HITS[34],DRAGON.slam);assert.equal(SWORD_HITS[24],SWORDS.last);
 for(const kind of ["dragon","swords"] as const){const times=kind==="dragon"?DRAGON_HITS:SWORD_HITS;
  assert(times.every((t,i)=>i===0||t>times[i-1]));assert(Math.abs(times.reduce((v,_,i)=>v+aldricHitWeight(kind,i),0)-1)<1e-8);}
 assert.equal(new Set(Array.from({length:25},(_,i)=>JSON.stringify(swordRay(i,1)))).size,25);
});
for(const side of [0,1] as const)for(const alt of [false,true])test("Cada contacto "+(alt?"espadas 25":"dragón 35")+" produce daño y reacción, lado "+side,()=>{
 const {e,a,b,tap,tick,wait}=arena(side);const hp=b.hp,indices:number[]=[],sounds:string[]=[];
 e.onSound=(kind)=>{sounds.push(kind);};
 tap(alt);wait(()=>!!e.aldricSequence);
 let count=0,lastHp=hp;const clock=e.timeLeft,seq=e.aldricSequence!;
 while(e.aldricSequence){
  if(seq.hits!==count){assert.equal(seq.hits,count+1);count=seq.hits;assert(b.hp<lastHp);lastHp=b.hp;
   const f=e.effects.find(x=>x.kind==="aldricContact"&&x.hitIndex===count-1);assert(f);indices.push(f!.hitIndex!);
   if(!seq.slammed)assert(b.aldricCaught&&b.flash>0);
  }
  if(seq.kind==="dragon"&&seq.hits===20)assert(b.y<GROUND_Y-110);
  assert.equal(e.timeLeft,clock);tick();
 }
 assert.equal(indices.length,alt?25:35);assert.deepEqual(indices,Array.from({length:indices.length},(_,i)=>i));
 assert.equal(sounds.filter(k=>k===(alt?"aldricBlade":"aldricTick")).length,alt?24:34);assert.equal(sounds.filter(k=>k===(alt?"aldricSwords":"aldricSlam")).length,1);
 assert(Math.abs(hp-b.hp-b.maxHp*.25)<1e-6);assert(Math.abs(e.comboDamage[side]-(hp-b.hp))<1e-6);assert.equal(e.comboHits[side],indices.length);
 assert(!a.move&&!b.aldricCaught&&b.downTimer>0);
});
test("La hélice asciende continuamente, da vuelta y acelera al suelo",()=>{
 const {e,b,tap,wait}=arena();tap();wait(()=>!!e.aldricDragon);const seq=e.aldricDragon!;
 const p1=dragonTarget(seq,DRAGON.rise*.25),p2=dragonTarget(seq,DRAGON.rise*.75);
 assert(p1.y>p2.y);assert(Math.abs(p1.x-p2.x)>20);
 assert.equal(dragonTarget(seq,DRAGON.rise).y,GROUND_Y-DRAGON.height);
 const d=DRAGON.slam-DRAGON.dive,early=dragonTarget(seq,DRAGON.dive+.25*d).y-dragonTarget(seq,DRAGON.dive).y,late=dragonTarget(seq,DRAGON.slam).y-dragonTarget(seq,DRAGON.slam-.25*d).y;assert(late>early*2);
 assert.equal(dragonTarget(seq,DRAGON.slam).y,GROUND_Y);
});
test("En esquina, ninguna posición cruza los límites del escenario",()=>{
 const {e,a,b,tap,wait,tick}=arena();a.x=745;b.x=870;tap();wait(()=>!!e.aldricDragon);
 while(e.aldricSequence){assert(b.x>=70&&b.x<=890);assert(b.y<=GROUND_Y);tick();}
 assert.equal(e.comboHits[0],35);
});
test("Espadas bloqueadas no capturan ni generan 25 impactos",()=>{
 const {e,b,tap,wait,tick}=arena();tap(true);
 e.input={poll(){},isHeld(p,act){return p===1&&act==="right";},wasPressed(){return false;},consumePresses(){}};
 wait(()=>e.effects.some(x=>x.kind==="block"));for(let i=0;i<40;i++)tick();assert(!e.aldricSequence);assert.equal(e.comboHits[0],0);assert(b.hp>b.maxHp*.9);
});
test("Espadas esquivadas no capturan ni descuentan vida",()=>{
 const {e,b,tap,tick}=arena();tap(true);b.invuln=4;
 for(let i=0;i<180;i++)tick();assert(!e.aldricSequence);assert.equal(b.hp,b.maxHp);assert.equal(e.comboHits[0],0);
});
test("KO de espadas solo en la espada 25",()=>{
 const {e,b,tap,wait}=arena();b.hp=2;tap(true);wait(()=>!!e.aldricSwords);wait(()=>e.aldricSwords!.hits===24);
 assert(b.hp>=1&&e.phase==="fight");wait(()=>e.aldricSwords!.slammed);assert.equal(b.hp,0);wait(()=>e.phase==="ko");
});
test("Reinicio de práctica corta también Corona de Espadas",()=>{
 const {e,b,tap,wait}=arena(0,true);tap(true);wait(()=>!!e.aldricSwords);e.resetTraining();assert(!e.aldricSequence&&!b.aldricCaught&&!e.effects.length);
});
test("Dos motores con las mismas entradas producen exactamente los mismos estados",()=>{
 for(const alt of [false,true]){
  const z=arena(),y=arena();z.tap(alt);y.tap(alt);
  for(let i=0;i<550;i++){z.tick();y.tick();assert.equal(stateHash(z.e),stateHash(y.e));}
 }
});
console.log(n+" pruebas específicas de Aldric Fase 61 correctas.");
