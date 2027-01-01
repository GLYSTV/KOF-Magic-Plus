import assert from "node:assert/strict";
import { CHARACTERS, NORMALS } from "../src/game/characters";
import { FightEngine } from "../src/game/engine";
import { BROM_MOVES } from "../src/game/brom/config";
import { BROM_SEQUENCE, BROM_STRIKES, bromSequenceDamage } from "../src/game/brom/desperation";
import { DIFFICULTIES, STAGES, GROUND_Y, LEFT_WALL, RIGHT_WALL, type Action } from "../src/game/types";
import { stateHash } from "../src/net/lockstep";
import type { InputSource } from "../src/game/input";

const brom=CHARACTERS.find(c=>c.id==="f2")!, ice=CHARACTERS.find(c=>c.id==="f13")!;
let n=0;
function test(name:string,fn:()=>void){fn();console.log("OK "+name);n++;}
function arena(side:0|1=0, gap=85, training=false, corner=false) {
  const pressed:[Set<Action>,Set<Action>]=[new Set(),new Set()];
  const held:[Set<Action>,Set<Action>]=[new Set(),new Set()];
  const input:InputSource={poll(){},isHeld(p,a){return held[p].has(a);},wasPressed(p,a){return pressed[p].has(a);},consumePresses(){pressed[0].clear();pressed[1].clear();}};
  const e=new FightEngine({teams:side===0?[[brom],[ice]]:[[ice],[brom]],stage:STAGES.find(s=>s.id==="torneo")??STAGES[0],difficulty:DIFFICULTIES[1]??DIFFICULTIES[0],player2:"human",training},input);
  e.phase="fight";e.phaseTime=0;
  const a=e.fighters[side], b=e.fighters[1-side];
  a.x=side===0?(corner?RIGHT_WALL-30-gap:340):(corner?LEFT_WALL+30+gap:620);
  b.x=a.x+(side===0?gap:-gap);
  const tick=()=>e.step(1/60);
  const step=(s:number)=>{for(let i=0;i<Math.ceil(s*60);i++) tick();};
  const tap=(p:0|1,key:Action)=>{pressed[p].add(key);tick();};
  const juicio=()=>{const back:Action=a.facing===1?"left":"right";held[side].add(back);tap(side,"sup");held[side].delete(back);while(e.superFlash)tick();};
  const wait=(condition:()=>boolean,frames=600)=>{for(let i=0;i<frames;i++){if(condition())return;tick();}assert(condition(),"tiempo de espera agotado");};
  const begin=()=>{juicio();wait(()=>!!e.bromDesperation);};
  const at=(t:number)=>wait(()=>!!e.bromDesperation && e.bromDesperation.time>=t);
  const finish=()=>wait(()=>!e.bromDesperation);
  return {e,a,b,tick,step,tap,juicio,wait,begin,at,finish,held,pressed};
}
const near=(a:number,b:number)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test("Juicio paga dos barras, no aplica daño antes de contacto, inicia con puño",()=>{
 const {e,a,b,juicio,wait}=arena();const hp=b.hp;
 juicio();assert.equal(a.move?.id,BROM_MOVES.ultimate);assert.equal(a.power,100);assert.equal(b.hp,hp);assert.equal(e.bromDesperation,null);
 wait(()=>!!e.bromDesperation);assert.equal(e.bromDesperation?.hits,1);assert.equal(a.bromCinematicPose,"punch");near(hp-b.hp,bromSequenceDamage(b.maxHp,0));
});
test("Cada uno de los 25 golpes físicos tiene su tiempo, pose, daño y reacción",()=>{
 const {e,a,b,begin,at}=arena();const hp=b.hp;begin();
 for(let i=0;i<BROM_STRIKES.length;i++){
   at(BROM_SEQUENCE.hits[i]+.018);
   assert.equal(a.bromCinematicPose,BROM_STRIKES[i]);
   assert.equal(e.bromDesperation?.hits,i+1);
   assert(b.flash>0||i===0);
 }
 assert(b.y<GROUND_Y);near(hp-b.hp,b.maxHp*.08);
});
test("Lanzamiento visible; aterriza y permanece mareado antes del disparo",()=>{
 const {e,a,b,begin,at}=arena();begin();at(BROM_SEQUENCE.launch+.62);assert(b.y<GROUND_Y-110);
 at(BROM_SEQUENCE.land+.02);assert.equal(b.y,GROUND_Y);assert(b.bromDizzy);assert.equal(b.downTimer,0);
 assert.equal(a.bromCinematicPose,"charge");assert.equal(e.bromDesperation?.hits,25);
 at(BROM_SEQUENCE.beamStart+.02);assert.equal(a.bromCinematicPose,"beam");assert(b.bromDizzy);assert.equal(e.bromDesperation?.hits,25);
});
test("Rayo aplica el impacto 26 al llegar y daño total exactamente 20%",()=>{
 const {e,a,b,begin,at,finish}=arena();const hp=b.hp;begin();at(BROM_SEQUENCE.beamHit+.02);
 assert.equal(e.bromDesperation?.hits,26);assert(!b.bromDizzy);near(hp-b.hp,b.maxHp*.20);
 finish();assert.equal(a.bromCinematicPose,null);assert.equal(a.move,null);assert.equal(b.y,GROUND_Y);assert(b.downTimer>0);assert.equal(e.comboHits[0],26);near(e.comboDamage[0],b.maxHp*.20);
});
test("Rival débil no muere antes del rayo; K.O. abre al terminar animación",()=>{
 const {e,b,begin,at,finish}=arena();b.hp=7;begin();at(BROM_SEQUENCE.beamHit-.08);assert.equal(b.hp,1);assert.equal(e.phase,"fight");
 at(BROM_SEQUENCE.beamHit+.05);assert.equal(b.hp,0);assert.equal(e.phase,"fight");finish();assert.equal(e.phase,"ko");assert.equal(e.finisher?.name,brom.desperation.name);
});
test("En entrenamiento el rayo nunca mata y reset limpia cualquier secuencia",()=>{
 const {e,a,b,begin,at,finish}=arena(0,85,true);begin();at(BROM_SEQUENCE.beamHit+.05);assert(b.hp>=1);finish();assert.equal(e.phase,"fight");
 // Forzar otra apertura una vez recuperados sin pasar por la UI.
 a.move=null;a.stun=0;a.power=300;b.downTimer=0;b.stun=0;b.x=a.x+70;begin();e.resetTraining();
 assert.equal(e.bromDesperation,null);assert.equal(a.bromCinematicPose,null);assert.equal(b.bromDizzy,false);
});
test("Bloqueo del primer golpe no encadena ni libera energía",()=>{
 const {e,b,juicio,step,held}=arena();held[1].add("right");const hp=b.hp;juicio();step(9.5);
 assert.equal(e.bromDesperation,null);assert(b.hp<=hp);assert(b.hp>hp*.97);
});
test("Esquiva y proyectil fallido no fuerzan el combo",()=>{
 const {e,b,juicio,step}=arena(0,380);juicio();step(9.5);assert.equal(e.bromDesperation,null);assert.equal(b.hp,b.maxHp);
 const other=arena();other.juicio();other.step(.36);other.tap(1,"evade");other.step(3.8);assert.equal(other.e.bromDesperation,null);assert.equal(other.b.hp,other.b.maxHp);
});
test("Simultáneo se intercambia sin capturar a quien golpea a Brom",()=>{
 const {e,a,b,juicio,step}=arena(0,54);juicio();
 // Preparar una coincidencia exacta de cajas activas en el próximo paso.
 a.moveTime=a.move!.startup-1/120;
 b.move={...NORMALS.jab,box:{xo:0,yt:130,w:130,h:120}};b.moveTime=b.move.startup-1/120;
 step(1/60);assert.equal(e.bromDesperation,null);assert(a.hp<a.maxHp);assert(b.hp<b.maxHp);
});
test("La transformación habilita la misma secuencia gratuita",()=>{
 const {e,a,b,tap,juicio,step,wait,finish}=arena();tap(0,"trans");step(.25);const power=a.power;
 juicio();assert.equal(a.move?.cost,0);wait(()=>!!e.bromDesperation);finish();near(b.maxHp-b.hp,b.maxHp*.20);assert.equal(a.power,power);assert(!a.novaReady);
});
test("Jugador 2 y esquina: rayos hacia izquierda, cuerpos dentro del escenario",()=>{
 const {e,a,b,begin,at,finish}=arena(1,80,false,true);begin();at(BROM_SEQUENCE.beamStart+.02);
 assert.equal(e.bromDesperation?.dir,-1);assert(a.x>b.x);assert(a.x-b.x>=70);
 for(const f of [a,b])assert(f.x>=LEFT_WALL+30&&f.x<=RIGHT_WALL-30);
 finish();near(b.maxHp-b.hp,b.maxHp*.20);
});
test("Determinismo de dos simulaciones con las mismas entradas; reloj pausado",()=>{
 const a=arena(), b=arena();a.begin();b.begin();const timer=a.e.timeLeft;
 for(let i=0;i<650&&a.e.bromDesperation;i++){
   if(i%9===0){a.pressed[1].add("a");b.pressed[1].add("a");}
   a.tick();b.tick();assert.equal(stateHash(a.e),stateHash(b.e));
   if(a.e.bromDesperation)near(a.e.timeLeft,timer);
 }
 assert.equal(a.e.bromDesperation,null);assert.equal(b.e.bromDesperation,null);
});
console.log(n+" pruebas de la nueva desesperación correctas.");
