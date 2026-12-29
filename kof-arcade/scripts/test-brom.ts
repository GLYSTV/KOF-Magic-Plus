import assert from "node:assert/strict";
import { CHARACTERS, moveList, NORMALS } from "../src/game/characters";
import { FightEngine } from "../src/game/engine";
import { defensesOf } from "../src/game/defenses";
import { BROM_MOVES, BROM_DEFENSES, BROM_TRANSFORMATION } from "../src/game/brom/config";
import { BromBrain } from "../src/game/brom/ai";
import { DIFFICULTIES, STAGES, type Action } from "../src/game/types";
import type { InputSource } from "../src/game/input";
import { hitDamage } from "../src/game/damage";

const brom = CHARACTERS.find(c=>c.id==="f2")!, ice = CHARACTERS.find(c=>c.id==="f13")!;
const difficulty=DIFFICULTIES[1]??DIFFICULTIES[0];
let passed=0;
function test(name:string,fn:()=>void){fn();passed++;console.log("OK "+name);}
function arena(gap=84) {
  const pressed:[Set<Action>,Set<Action>]=[new Set(),new Set()];
  const held:[Set<Action>,Set<Action>]=[new Set(),new Set()];
  const input:InputSource={poll(){}, isHeld(p,a){return held[p].has(a);},wasPressed(p,a){return pressed[p].has(a);},consumePresses(){pressed[0].clear();pressed[1].clear();}};
  const e=new FightEngine({teams:[[brom],[ice]],stage:STAGES.find(s=>s.id==="torneo")??STAGES[0],difficulty,player2:"human"},input);
  e.phase="fight";e.phaseTime=0;e.fighters[0].x=340;e.fighters[1].x=340+gap;
  const step=(seconds:number)=>{for(let i=0;i<Math.ceil(seconds*60);i++)e.step(1/60);};
  const tap=(p:0|1,a:Action)=>{pressed[p].add(a);step(1/60);};
  const juicio=()=>{held[0].add("left");tap(0,"sup");held[0].delete("left");};
  return {e,a:e.fighters[0],b:e.fighters[1],tap,juicio,step,held};
}

test("Registro único f2; Reina f13 permanece; retrato/selector conservan ID",()=>{
  assert.equal(CHARACTERS.filter(c=>c.id==="f2").length,1);assert(ice);assert.equal(brom.weapon,"none");
  assert.equal(brom.specials.length,6);assert.deepEqual(brom.specials.slice(0,4).map(m=>m.id),[BROM_MOVES.abyss,BROM_MOVES.rupture,BROM_MOVES.rush,BROM_MOVES.orb]);
  assert(moveList(brom).some(m=>m.name===BROM_TRANSFORMATION));assert.equal(ice.defenses?.length,3);
});
for(const [key,name] of [["a","Puño del Tirano"],["c","Garra Carmesí"],["b","Rodilla Imperial"],["d","Patada del Exterminio"]] as [Action,string][])
  test("Botón "+key+" usa "+name,()=>{const {a,tap}=arena();tap(0,key);assert.equal(a.move?.name,name);});
test("Puño del Abismo impacta y respeta daño balanceado",()=>{const {a,b,tap,step}=arena(90);tap(0,"s1");assert.equal(a.move?.id,BROM_MOVES.abyss);step(.55);assert(b.hp<b.maxHp);assert(Math.abs(b.maxHp-b.hp-hitDamage(brom.specials[0],b.maxHp))<.01);});
test("Puño del Abismo causa chip superior al bloqueo básico, no lo atraviesa entero",()=>{const {a,b,tap,step,held}=arena(90);held[1].add("right");tap(0,"s1");step(.55);assert(a.connected);assert(b.hp<b.maxHp&&b.hp>b.maxHp*.90);});
test("Ruptura fija coordenada en el arranque; el rival puede esquivarla",()=>{const {a,b,tap,step}=arena(230);const x=b.x;tap(0,"s2");assert.equal(a.bromRuptureX,x);b.x+=125;step(.65);assert.equal(b.hp,b.maxHp);});
test("Ruptura alcanza suelo y levanta al rival",()=>{const {a,b,tap,step}=arena(230);tap(0,"s2");step(.70);assert(b.hp<b.maxHp);assert(b.downPending||b.vy<0||b.downTimer>0);assert.equal(a.move?.id,BROM_MOVES.rupture);});
test("Embestida desplaza a Brom y conecta",()=>{const {a,b,tap,step}=arena(175);const x=a.x;tap(0,"s3");step(.75);assert(a.x>x+30);assert(b.hp<b.maxHp);});
test("Esfera consume una barra y actúa como proyectil",()=>{const {a,b,tap,step}=arena(230);tap(0,"s4");assert.equal(a.power,200);step(.55);assert(a.shotFired);step(.8);assert(b.hp<b.maxHp);});
test("Defensas propias con tipos explícitos",()=>{assert.deepEqual(defensesOf(brom).map(d=>d.name),[...BROM_DEFENSES]);assert.deepEqual(defensesOf(brom).map(d=>d.type),["shield","counter","dodge"]);});
test("Armadura reduce un golpe real y gana energía de transformación",()=>{const {a,b,tap,step}=arena(65);a.trans=50;tap(0,"d1");assert.equal(a.defense?.type,"shield");tap(1,"a");step(.22);assert(a.hp<a.maxHp);assert(a.hp>a.maxHp*(1-.03));assert(a.trans>50);assert.equal(b.hp,b.maxHp);assert(a.defCd[0]>0);});
test("Contraataque intercepta golpe y aplica respuesta",()=>{const {a,b,tap,step}=arena(65);tap(0,"d2");tap(1,"a");step(.20);assert.equal(a.hp,a.maxHp);assert(b.hp<b.maxHp);assert(a.bromCounterTime>0);});
test("Escape tiene desplazamiento e invulnerabilidad",()=>{const {a,tap,step}=arena(90);const x=a.x;tap(0,"d3");step(.12);assert(a.x<x);assert(a.invuln>0);assert(a.defCd[2]>0);});
test("Sin energía suficiente no hay esfera",()=>{const {a,tap}=arena();a.power=99;tap(0,"s4");assert.equal(a.move,null);assert.equal(a.power,99);});
test("Transformación usa barra propia y definitivo real sin daño instantáneo",()=>{const {a,b,tap,juicio,step}=arena(100);tap(0,"trans");assert(a.transTime>11&&a.novaReady);assert.equal(a.trans,0);step(.22);juicio();assert.equal(a.move?.id,BROM_MOVES.ultimate);assert.equal(a.move?.cost,0);assert(!a.novaReady);assert.equal(b.hp,b.maxHp);step(.8);assert(b.hp<b.maxHp);});
test("Definitivo fallido fuera de alcance no daña",()=>{const {a,b,juicio,step}=arena(380);juicio();assert.equal(a.move?.id,BROM_MOVES.ultimate);step(1.4);assert.equal(b.hp,b.maxHp);});
test("IA personal elige ruptura/embestida y no usa el comportamiento de hielo",()=>{const {a,b}=arena(250);a.trans=0;let brain=new BromBrain();assert.equal(brain.decide(1/60,a,b,difficulty,()=>.1).special,1);brain=new BromBrain();b.x=a.x+180;assert.equal(brain.decide(1/60,a,b,difficulty,()=>.1).special,2);});
test("IA espera una apertura en rango para definitivo transformado",()=>{const {a,b}=arena(100);a.trans=0;a.transTime=9;a.novaReady=true;b.move={...NORMALS.kick};b.moveTime=b.move.startup+b.move.active+.01;const brain=new BromBrain();const cmd=brain.decide(.016,a,b,difficulty,()=>.1);assert.equal(cmd.super,true);assert.equal(cmd.moveX,-a.facing);a.update(1/60,cmd,b);assert.equal(a.move?.id,BROM_MOVES.ultimate);assert.equal(a.move?.cost,0);});
console.log(passed+" comprobaciones de Brom correctas sobre FightEngine.");
