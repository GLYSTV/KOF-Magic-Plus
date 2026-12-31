import assert from "node:assert/strict";
import {CHARACTERS,moveList} from "../src/game/characters";
import {FightEngine} from "../src/game/engine";
import {InputManager} from "../src/game/input";
import {ALDRIC_MOVES,DRAGON_COUNTS} from "../src/game/aldric/config";
import {DRAGON,DRAGON_HITS,SWORD_HITS,SWORDS,aldricHitWeight,aldricCapturedMeter,aldricPhaseLabel,dragonTarget,swordRay} from "../src/game/aldric/sequence";
import {GROUND_Y,STAGES,DIFFICULTIES} from "../src/game/types";
import {Lockstep,stateHash} from "../src/net/lockstep";
import {PROTOCOL,type NetMessage} from "../src/net/protocol";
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
for(const side of [0,1] as const)test("Dragón levanta y derriba con 20 impactos, lado "+side,()=>{
 const {e,a,b,tap,wait}=arena(side);const hp=b.hp,pow=a.power;
 tap();assert.equal(a.move?.id,ALDRIC_MOVES.dragon);assert.equal(a.power,pow-200);
 wait(()=>e.projectiles.length>0);assert.equal(e.projectiles.length,1);
 wait(()=>!!e.aldricDragon);const pause=e.timeLeft, initial=b.hp;
 assert(initial<hp&&b.aldricCaught);assert(stateHash(e).includes("aldric:"));
 wait(()=>e.aldricDragon!.time>=DRAGON.rise);
 assert(b.y<=GROUND_Y-DRAGON.height+1);assert(b.hp<initial);assert.equal(e.aldricDragon!.hits,12);assert.equal(e.comboHits[side],12);assert(Math.abs(hp-b.hp-b.maxHp*.20*.35)<1e-6);assert.equal(e.timeLeft,pause);
 wait(()=>e.aldricDragon!.slammed);
 assert.equal(b.y,GROUND_Y);assert(b.downTimer>0);assert.equal(e.comboHits[side],20);
 assert(Math.abs(hp-b.hp-b.maxHp*.20)<1e-6);assert(e.effects.some(x=>x.kind==="aldricSlam"));
 wait(()=>!e.aldricDragon);assert(!b.aldricCaught&&b.downTimer>0&&a.move===null);
});
test("Flechas abajo + F activa espadas sin transformar y sin usar atlas transformado",()=>{
 const {e,a,b,tap,wait}=arena();a.power=100;const hp=b.hp;
 tap(true);assert.equal(a.move?.id,ALDRIC_MOVES.swords);assert.equal(a.power,0);assert.equal(a.transTime,0);assert(!a.crouching);assert(slashFrame(a,0)<100);
 wait(()=>e.projectiles.length>0);assert.equal(e.projectiles[0].move.projectile?.shape,"aldricSwords");
 wait(()=>!!e.aldricSwords);assert.equal(e.comboHits[0],1);assert(!e.aldricDragon);wait(()=>e.effects.some(x=>x.kind==="aldricSwordsHit"));assert.equal(e.comboHits[0],25);assert(Math.abs(hp-b.hp-b.maxHp*.20)<1e-6);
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
test("20 marcas distintas y 25 marcas distintas; suma de daño 100%",()=>{
 assert.equal(DRAGON_HITS.length,20);assert.equal(SWORD_HITS.length,25);
 assert.equal(DRAGON_HITS[11],DRAGON.rise);assert.equal(DRAGON_HITS[19],DRAGON.slam);assert.equal(SWORD_HITS[24],SWORDS.last);
 for(const kind of ["dragon","swords"] as const){const times=kind==="dragon"?DRAGON_HITS:SWORD_HITS;
  assert(times.every((t,i)=>i===0||t>times[i-1]));assert(Math.abs(times.reduce((v,_,i)=>v+aldricHitWeight(kind,i),0)-1)<1e-8);}
 assert.equal(new Set(Array.from({length:25},(_,i)=>JSON.stringify(swordRay(i,1)))).size,25);
});
for(const side of [0,1] as const)for(const alt of [false,true])test("Cada contacto "+(alt?"espadas 25":"dragón 20")+" produce daño y reacción, lado "+side,()=>{
 const {e,a,b,tap,tick,wait}=arena(side);const hp=b.hp,indices:number[]=[],sounds:string[]=[];
 e.onSound=(kind)=>{sounds.push(kind);};
 tap(alt);wait(()=>!!e.aldricSequence);
 let count=0,lastHp=hp;const clock=e.timeLeft,seq=e.aldricSequence!;
 while(e.aldricSequence){
  if(seq.hits!==count){assert.equal(seq.hits,count+1);count=seq.hits;assert(b.hp<lastHp);lastHp=b.hp;
   const f=e.effects.find(x=>x.kind==="aldricContact"&&x.hitIndex===count-1);assert(f);indices.push(f!.hitIndex!);
   if(!seq.slammed)assert(b.aldricCaught&&b.flash>0);
  }
  if(seq.kind==="dragon"&&seq.hits===12)assert(b.y<GROUND_Y-110);
  assert.equal(e.timeLeft,clock);tick();
 }
 assert.equal(indices.length,alt?25:20);assert.deepEqual(indices,Array.from({length:indices.length},(_,i)=>i));
 assert.equal(sounds.filter(k=>k===(alt?"aldricBlade":"aldricTick")).length,alt?24:19);assert.equal(sounds.filter(k=>k===(alt?"aldricSwords":"aldricSlam")).length,1);
 assert(Math.abs(hp-b.hp-b.maxHp*.20)<1e-6);assert(Math.abs(e.comboDamage[side]-(hp-b.hp))<1e-6);assert.equal(e.comboHits[side],indices.length);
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
 assert.equal(e.comboHits[0],20);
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
test("Fase 89: reparto exacto, HUD, apertura y compensación de carga",()=>{
 assert.deepEqual(DRAGON_COUNTS,{rise:12,fall:8,total:20});
 assert.equal(DRAGON_HITS.filter(t=>t<=DRAGON.rise).length,12);
 assert.equal(DRAGON_HITS.filter(t=>t>=DRAGON.dive).length,8);
 assert.equal(aldricHitWeight("dragon",0),.35/20);
 assert.equal(aldricHitWeight("dragon",19),.30);
 assert(Math.abs(Array.from({length:12},(_,i)=>aldricHitWeight("dragon",i)).reduce((a,b)=>a+b,0)-.35)<1e-10);
 assert(Math.abs(Array.from({length:7},(_,i)=>aldricHitWeight("dragon",i+12)).reduce((a,b)=>a+b,0)-.35)<1e-10);
 assert(Math.abs(19*aldricCapturedMeter("dragon")-34*.45)<1e-10);
 assert.equal(aldricCapturedMeter("swords"),.45);
 const label=(time:number,hits:number,slammed=false)=>aldricPhaseLabel({kind:"dragon",time,hits,slammed});
 assert.equal(label(1,6),"ASCENSO · 6/12");
 assert.equal(label(DRAGON.rise,12),"GIRO · 12/20");
 assert.equal(label(DRAGON.dive,12),"DESCENSO · 0/8");
 assert.equal(label(DRAGON.slam-.02,19),"DESCENSO · 7/8");
 assert.equal(label(DRAGON.slam,20,true),"REMATE · 20/20");
 assert(moveList(king).some(m=>m.name.includes("Dragón")&&m.note.includes("20 impactos: 12 al subir + 8 al caer")));
});
test("Fase 89: carga total del defensor y remate exactamente en el golpe 20",()=>{
 const {e,b,tap,wait}=arena();b.power=0;b.trans=0;tap();
 wait(()=>!!e.aldricDragon);const powAtCapture=b.power,transAtCapture=b.trans;
 wait(()=>e.aldricDragon!.hits===19);assert(!e.aldricDragon!.slammed&&b.aldricCaught);
 wait(()=>e.aldricDragon!.slammed);assert.equal(e.aldricDragon!.hits,20);
 assert(Math.abs(b.power-powAtCapture-34*.45)<1e-8);
 assert(Math.abs(b.trans-transAtCapture-34*.45)<1e-8);
});
test("Fase 89: LAN lockstep con dragón de 20 golpes y protocolo 12",()=>{
 const a0=new InputManager(),a1=new InputManager();
 const to0:NetMessage[]=[],to1:NetMessage[]=[];
 const l0=new Lockstep(0,89,4,m=>to1.push(m)),l1=new Lockstep(1,89,4,m=>to0.push(m));
 const z=arena(),w=arena();z.e.input=l0.input;w.e.input=l1.input;
 a0.setTouch("sup",true);let captured=false;
 for(let i=0;i<1200;i++){
   if(i===1)a0.setTouch("sup",false);
   l0.tick(z.e,a0,1/60);l1.tick(w.e,a1,1/60);
   while(to0.length)l0.receive(to0.shift()!);while(to1.length)l1.receive(to1.shift()!);
   assert(!l0.desync&&!l1.desync);
   if(l0.frame===l1.frame){
     assert.equal(stateHash(z.e),stateHash(w.e));
     if(z.e.aldricDragon)captured=true;
     if(captured&&!z.e.aldricDragon&&z.e.comboHits[0]===20)break;
   }
 }
 assert(captured);assert.equal(z.e.comboHits[0],20);assert.equal(w.e.comboHits[0],20);assert.equal(PROTOCOL,13);
});
console.log(n+" pruebas específicas de Aldric (actualizadas Fase 89) correctas.");
