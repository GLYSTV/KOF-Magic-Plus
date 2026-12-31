import assert from "node:assert/strict";
import { CHARACTERS, NORMALS, type Dir } from "../src/game/characters";
import { FightEngine } from "../src/game/engine";
import { Fighter, Projectile } from "../src/game/fighter";
import { DIFFICULTIES, STAGES, GROUND_Y, RIGHT_WALL, noCommand, type Action } from "../src/game/types";
import type { InputSource } from "../src/game/input";
import { BROM_MOVES } from "../src/game/brom/config";
import { DOUBLE_BACK, DOUBLE_FORWARD, matchesRotation } from "../src/game/motion";
import { totalDamage, MAX_POWER_DAMAGE } from "../src/game/damage";

const brom=CHARACTERS.find(c=>c.id==="f2")!, ice=CHARACTERS.find(c=>c.id==="f13")!;
let passed=0;
const test=(name:string,fn:()=>void)=>{fn();console.log("OK "+name);passed++};
function arena({team=false,gap=96,char=brom,training=false,facing=1 as 1|-1}={}) {
 const held:[Set<Action>,Set<Action>]=[new Set(),new Set()], pressed:[Set<Action>,Set<Action>]=[new Set(),new Set()];
 const input:InputSource={poll(){},isHeld(p,a){return held[p].has(a)},wasPressed(p,a){return pressed[p].has(a)},consumePresses(){pressed[0].clear();pressed[1].clear()}};
 const e=new FightEngine({teams:[team?[char,ice,brom]:[char],[ice]],stage:STAGES.find(s=>s.id==="torneo")!,difficulty:DIFFICULTIES[1],player2:"human",training},input);
 e.phase="fight";const [a,b]=e.fighters;a.x=480-facing*gap/2;b.x=480+facing*gap/2;a.facing=facing;b.facing=-facing as 1|-1;
 const tick=(n=1)=>{for(let k=0;k<n;k++)e.step(1/60)};
 const tap=(...buttons:Action[])=>{buttons.forEach(btn=>pressed[0].add(btn));tick()};
 const dir=(d:Dir,frames=3)=>{
  const fwd=d==="F"||d==="DF"||d==="UF", back=d==="B"||d==="DB"||d==="UB";
  for(const key of ["left","right","up","down"] as const) {
   const on=key==="left"?(facing===1?back:fwd):key==="right"?(facing===1?fwd:back):key==="up"?d==="U"||d==="UF"||d==="UB":d==="D"||d==="DF"||d==="DB";
   if(on){if(!held[0].has(key))pressed[0].add(key);held[0].add(key)}else held[0].delete(key);
  }tick(frames);
 };
 const gesture=(seq:readonly Dir[],...buttons:Action[])=>{for(const d of seq)dir(d);tap(...buttons)};
 const low=()=>{a.hp=a.maxHp*.2;a.maxTime=8;a.power=200};
 return {e,a,b,tick,tap,dir,gesture,low,held,pressed};
}
const near=(a:number,b:number)=>assert(Math.abs(a-b)<.01,`${a} != ${b}`);
test("3/4/5 POW por posición, límites independientes",()=>{const {e}=arena({team:true});assert.deepEqual(e.teams[0].map(f=>f.powerCapacity),[300,400,500]);for(const f of e.teams[0]){f.gainPower(999);assert.equal(f.power,f.powerCapacity)}});
test("A+B neutro esquiva hacia adelante; hacia atrás con palanca",()=>{const x=arena();x.tap("a","b");assert(x.a.roll>0&&x.a.rollVx>0);const y=arena();y.dir("B");y.tap("a","b");assert(y.a.rollVx<0)});
test("A+B paga una barra en bloqueo",()=>{const {a,tap}=arena();a.blockStun=.4;a.power=200;tap("a","b");assert.equal(a.power,100);assert(a.roll>0&&a.blockStun===0)});
test("Evasión en ataque normal confirmado consume POW",()=>{const {a,tap}=arena();a.move=NORMALS.hook;a.moveTime=.14;a.connected=true;a.power=150;tap("a","b");assert.equal(a.power,50);assert(a.roll>0&&a.move===null)});
test("A+B recupera caída sin gastar POW",()=>{const {a,tap}=arena();a.downTimer=.6;a.power=0;tap("a","b");assert(a.roll>0);assert.equal(a.downTimer,0);assert.equal(a.power,0)});
test("C+D de pie es derribo y no relevo",()=>{const {a,e,tap}=arena({team:true});tap("c","d");assert.equal(e.fighters[0],a);assert.equal(a.move?.id,"blowback")});
test("C+D en el aire ejecuta derribo aéreo",()=>{const {a,tap}=arena();a.y=GROUND_Y-70;tap("c","d");assert.equal(a.move?.id,"airBlowback")});
test("Abajo+C+D mantiene relevo de equipo",()=>{const {a,e,dir,tap}=arena({team:true});dir("D");tap("c","d");assert.notEqual(e.fighters[0],a);assert.equal(e.fighters[0].powerCapacity,400)});
test("Guard Cancel C+D cuesta 1 POW",()=>{const {a,tap}=arena();a.blockStun=.35;a.power=150;tap("c","d");assert.equal(a.power,50);assert.equal(a.move?.name,"Contraataque de guardia")});
test("A+C parry; hacia adelante A+C agarre cercano",()=>{let t=arena({gap:70});t.tap("a","c");assert(t.a.parryWindow>0);t=arena({gap:70});t.dir("F");t.tap("a","c");assert.equal(t.a.move?.id,"grab")});
test("Escapar de agarre con dirección y botón",()=>{const {a,dir,tap}=arena();a.grabEscapeWindow=.4;a.stun=.4;a.downPending=true;dir("B");tap("a");assert.equal(a.grabEscapeWindow,0);assert.equal(a.downPending,false);assert(a.invuln>0)});
test("Doble adelante activa carrera; soltar la cancela",()=>{const {a,dir}=arena({gap:250});dir("F",2);dir("N",2);dir("F",2);assert(a.running&&a.vx>350);dir("N");assert(!a.running)});
test("Salto pequeño y supersalto tienen alturas distintas",()=>{const x=arena();x.dir("U",1);x.dir("N",3);const small=x.a.vy;const y=arena();y.dir("D",3);y.dir("U",1);assert(y.a.vy<small-300)});
test("MAX consume una barra y reduce daño normal",()=>{const {a,tap,tick}=arena();a.power=200;tap("b","c");assert(a.maxMode);assert.equal(a.power,100);tick(7);tap("a");assert(a.move?.damageMultiplier===.85);near(totalDamage(a.move!),.03*.85)});
test("Quick MAX cancela un normal confirmado",()=>{const {a,tap}=arena();a.move=NORMALS.hook;a.connected=true;a.moveTime=.19;a.power=200;tap("b","c");assert(a.maxMode&&a.move===null);assert.equal(a.power,100)});
test("SDM en MAX neutral es gratis y no termina MAX",()=>{const {a,gesture}=arena();a.maxTime=8;a.power=0;gesture(DOUBLE_FORWARD,"a");assert.equal(a.move?.id,BROM_MOVES.super);assert.equal(a.move?.cost,0);assert(a.maxMode);near(totalDamage(a.move!),.20*.85)});
test("MAX SDM cobra 1 POW, termina MAX y respeta el límite 20%",()=>{const {a,b,e,gesture,tick}=arena();a.maxTime=8;a.power=200;gesture(DOUBLE_BACK,"a");assert.equal(a.move?.tier,"max");assert.equal(a.power,100);assert(!a.maxMode);tick(630);assert.equal(e.comboHits[0],26);near((b.maxHp-b.hp)/b.maxHp,.20)});
test("HSDM cobra 1 POW, termina MAX y respeta el límite 20%",()=>{const {a,b,e,gesture,low,tick}=arena();low();gesture(DOUBLE_BACK,"c","d");assert.equal(a.move?.tier,"hidden");assert.equal(a.move?.name,"Apocalipsis Carmesí");assert.equal(a.power,100);assert(!a.maxMode);tick(630);assert.equal(e.comboHits[0],26);near((b.maxHp-b.hp)/b.maxHp,.20)});
test("MAX2 acepta HP y HK en fotogramas consecutivos",()=>{const {a,dir,low,tap}=arena();low();for(const d of DOUBLE_BACK)dir(d);tap("c");assert.equal(a.move,null);tap("d");assert.equal(a.move?.tier,"hidden")});
test("MAX2 no gasta POW si la salud supera el 20%",()=>{const {a,gesture}=arena();a.maxTime=8;a.power=200;gesture(DOUBLE_BACK,"c","d");assert.notEqual(a.move?.tier,"hidden");assert.equal(a.power,200)});
test("MAX2 sin MAX o sin POW no sale",()=>{const x=arena();x.a.hp=10;x.gesture(DOUBLE_BACK,"c","d");assert.notEqual(x.a.move?.tier,"hidden");const y=arena();y.low();y.a.power=0;y.gesture(DOUBLE_BACK,"c","d");assert.notEqual(y.a.move?.tier,"hidden")});
test("Cancelación libre: especial confirmado enlaza otro especial durante MAX",()=>{const {a,tap}=arena();a.move=brom.specials[0];a.moveTime=.33;a.connected=true;a.maxTime=7;tap("s3");assert.equal(a.move?.id,BROM_MOVES.rush)});
test("Especial confirmado en MAX permite Super Cancel de Juicio con atrás + F",()=>{const {a,tap,held}=arena();a.move=brom.specials[0];a.moveTime=.33;a.connected=true;a.maxTime=7;a.power=300;held[0].add("left");tap("sup");assert.equal(a.move?.id,BROM_MOVES.ultimate);assert.equal(a.move?.tier,"max");assert.equal(a.move?.cost,200);assert.equal(a.power,100);assert(!a.maxMode)});
const cw:Dir[]=["F","DF","D","DB","B","UB","U","UF","F","DF","D","DB"];
const ccw:Dir[]=["B","DB","D","DF","F","UF"];
test("Detector 360/720 respeta orden, sentidos y antigüedad",()=>{assert(matchesRotation(cw.slice(0,6).map((d,i)=>({d,t:i*.06})),.31,360));assert(matchesRotation(cw.map((d,i)=>({d,t:i*.06})),.67,720));assert(matchesRotation(ccw.map((d,i)=>({d,t:i*.06})),.31,360));assert(!matchesRotation(cw.map((d,i)=>({d,t:i*.06})),3,720));assert(!matchesRotation(["F","DF","D","DF","F","UF"].map((d,i)=>({d:d as Dir,t:i*.06})),.31,360))});
test("Brom 360 + HP ejecuta Dominio real hacia ambos lados",()=>{for(const facing of [1,-1] as const){const {a,gesture}=arena({facing,gap:75});gesture(cw.slice(0,6),"c");assert.equal(a.move?.id,BROM_MOVES.dominion)}});
test("Brom 720 + HP ejecuta MAX2 con requisitos",()=>{const {a,low,gesture}=arena({gap:100});low();gesture(cw,"c");assert.equal(a.move?.tier,"hidden")});
test("Brom carga continua 2 s + adelante C; una carga corta no sirve",()=>{let t=arena({gap:180});t.dir("B",130);t.dir("F",1);t.tap("c");assert.equal(t.a.move?.id,BROM_MOVES.charge);t=arena({gap:180});t.dir("B",60);t.dir("F",1);t.tap("c");assert.notEqual(t.a.move?.id,BROM_MOVES.charge)});
test("Brom ataque aéreo usa comando y pose propios",()=>{const {a,gesture}=arena();a.y=GROUND_Y-125;a.vy=-120;gesture(["D","DF","F"],"c");assert.equal(a.move?.id,BROM_MOVES.descent)});
test("Guard crush deja al rival aturdido",()=>{const {a,b,held,tap,tick}=arena({gap:63});b.guard=10;b.guardDelay=1;held[1].add("right");tap("a");tick(14);assert(b.guard<50&&b.stun>0&&!b.blocking)});
test("Muro Carmesí refleja proyectil normal al lado opuesto",()=>{const {e,a,tick}=arena({gap:220});a.move=brom.advanced!.find(m=>m.id===BROM_MOVES.charge)!;a.moveTime=a.move.startup+.04;a.armor=1;const shot={...brom.specials[3],cost:0,projectile:{...brom.specials[3].projectile!,speed:0}};e.projectiles=[new Projectile(shot,1,a.x+65,-1)];tick();assert.equal(e.projectiles[0]?.owner,0);assert.equal(e.projectiles[0]?.dir,1)});
test("Armadura de movimiento absorbe un impacto sin interrumpir ataque",()=>{const {a,b,tick}=arena({gap:60});a.move=brom.advanced!.find(m=>m.id===BROM_MOVES.charge)!;a.moveTime=.02;a.armor=1;b.move=NORMALS.jab;b.moveTime=.05;tick();assert.equal(a.armor,0);assert.equal(a.move?.id,BROM_MOVES.charge);assert(a.hp<a.maxHp)});
test("Rebote de pared se produce una sola vez",()=>{const f=new Fighter(brom,0,RIGHT_WALL-32,1);const opp=new Fighter(ice,1,400,-1);f.y=GROUND_Y-35;f.vy=-100;f.vx=420;f.wirePending=true;f.stun=.5;f.update(1/60,noCommand(),opp);assert(f.vx<0);assert(!f.wirePending);assert(f.events.includes("wire"))});
test("Entrenamiento tiene selector de vida MAX2",()=>{const {e,a,tick}=arena({training:true});e.setTrainingLowHealth(true);tick();near(a.hp/a.maxHp,.2);e.resetTraining();near(a.hp/a.maxHp,1);assert(!e.trainingLowHealth)});
test("Reina y todos los personajes conservan remates propios de MAX2",()=>{for(const char of CHARACTERS){const {a,low,gesture}=arena({char});low();gesture(DOUBLE_BACK,"c","d");assert.equal(a.move?.id,char.desperation.id);assert.equal(a.move?.tier,"hidden")}});
test("SC fuera de MAX cuesta 2 POW y solo funciona desde un especial marcado",()=>{
 const {a,tap}=arena();a.move=brom.specials[0];a.moveTime=.33;a.connected=true;a.power=300;tap("sup");
 assert.equal(a.move?.tier,"sdm");assert.equal(a.move?.cost,200);assert.equal(a.power,100);
 const t=arena();t.a.move=brom.specials[1];t.a.moveTime=.55;t.a.connected=true;t.a.power=300;t.tap("sup");assert.equal(t.a.move?.id,brom.specials[1].id);
});
test("Cuatro normales distintos agachado y en el aire",()=>{
 const crouch=["crouchJab","crouchLightKick","crouchHeavyPunch","sweep"],air=["airPunch","airKick","airHeavyPunch","airHeavyKick"];
 (["a","b","c","d"] as const).forEach((btn,i)=>{const g=arena();g.dir("D");g.tap(btn);assert.equal(g.a.move?.id,crouch[i]);
  const v=arena();v.a.y=GROUND_Y-100;v.tap(btn);assert.equal(v.a.move?.id,air[i]);});
});
test("La carga no acumula segmentos separados",()=>{const t=arena({gap:200});t.dir("B",70);t.dir("N",12);t.dir("B",70);t.dir("F",1);t.tap("c");assert.notEqual(t.a.move?.id,BROM_MOVES.charge)});
test("Puño del Abismo neutraliza un proyectil normal durante la caja activa",()=>{const {e,a,tick}=arena({gap:220});a.move=brom.specials[0];a.moveTime=a.move.startup+.01;const shot={...brom.specials[3],cost:0,projectile:{...brom.specials[3].projectile!,speed:0}};e.projectiles=[new Projectile(shot,1,a.x+65,-1)];tick();assert.equal(e.projectiles.length,0)});
test("SDM y desesperación clásica cuestan 1 y 2 POW en todo el reparto",()=>{for(const char of CHARACTERS){assert.equal(char.super.cost,100);assert.equal(char.desperation.cost,200)}});
console.log(passed+" pruebas nuevas Fase 55 correctas.");

assert.equal(MAX_POWER_DAMAGE,.20); // Contrato independiente de la implementación.
