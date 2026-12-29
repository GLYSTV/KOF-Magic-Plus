import assert from "node:assert/strict";
import { FightEngine } from "../src/game/engine";
import { Fighter } from "../src/game/fighter";
import { InputManager, type InputSource } from "../src/game/input";
import { CHARACTERS, NORMALS, moveList } from "../src/game/characters";
import { DIFFICULTIES, STAGES, POWER_STOCK, type Action } from "../src/game/types";
import { BROM_MOVES } from "../src/game/brom/config";
import { BromBrain } from "../src/game/brom/ai";
import { joystickDirections, DOUBLE_FORWARD, DOUBLE_BACK } from "../src/game/motion";
import { stateHash, Lockstep, ACTIONS } from "../src/net/lockstep";
import type { NetMessage } from "../src/net/protocol";
import { PROTOCOL } from "../src/net/protocol";
const brom=CHARACTERS.find(c=>c.id==="f2")!, rival=CHARACTERS.find(c=>c.id==="f1")!;
const dt=1/60;
type Shortcut="neutral"|"back"|"down";
const ids={neutral:BROM_MOVES.super,back:BROM_MOVES.ultimate,down:BROM_MOVES.eclipse} as const;
let n=0;
const test=(name:string,fn:()=>void)=>{fn();n++;console.log("OK "+name);};
function arena(side:0|1=0,facing:1|-1=1,gap=85,cpu=false){
  const local=new InputManager();
  // El mando táctil local controla al jugador seleccionado mediante el
  // adaptador, igual que la capa de sincronización remapea la entrada LAN.
  const input:InputSource={
    poll(){local.poll();},
    isHeld(p,act){return p===side&&local.isHeld(0,act);},
    wasPressed(p,act){return p===side&&local.wasPressed(0,act);},
    consumePresses(){local.consumePresses();}
  };
  const e=new FightEngine({teams:side===0?[[brom],[rival]]:[[rival],[brom]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:cpu?"cpu":"human"},input);
  e.phase="fight";e.message=e.messageSub="";e.fighters.forEach(f=>f.presenting=false);
  const a=e.fighters[side],b=e.fighters[1-side];
  a.x=480-facing*gap/2;b.x=480+facing*gap/2;a.facing=facing;b.facing=-facing as 1|-1;
  const tick=(frames=1)=>{for(let i=0;i<frames;i++)e.step(dt);};
  const wait=(fn:()=>boolean,limit=900)=>{for(let i=0;i<limit;i++){if(fn())return;tick();}assert(fn(),"tiempo agotado");};
  const stick=(x:number,y:number)=>{const dir=joystickDirections(x,y,60);for(const k of ["left","right","up","down"] as const)local.setTouch(k,dir[k]);};
  const tap=(key:Action)=>{local.setTouch(key,true);tick();local.setTouch(key,false);};
  const shortcut=(which:Shortcut)=>{stick(which==="back"?-a.facing*45:0,which==="down"?45:0);tap("sup");stick(0,0);};
  const readySpecial=()=>{a.move=brom.specials[0];a.moveTime=a.move.startup+a.move.active+.025;a.connected=true;};
  return {e,a,b,tick,wait,tap,shortcut,stick,readySpecial,local};
}

for(const facing of [1,-1] as const){
 for(const side of [0,1] as const)test("Tres atajos y 0/1/2 POW, jugador "+(side+1)+", orientación "+facing,()=>{
   for(const which of ["neutral","back","down"] as const)for(const pow of [0,100,200]){
     const z=arena(side,facing);z.a.power=pow;const cost=which==="back"?200:100;z.shortcut(which);
     if(pow>=cost){assert.equal(z.a.move?.id,ids[which]);assert.equal(z.a.power,pow-cost);}
     else{z.tick(30);assert.equal(z.a.move,null);assert.equal(z.a.power,pow);assert(!z.e.projectiles.length);}
   }
 });
 test("F y abajo+F no consumen el Juicio gratuito de E, orientación "+facing,()=>{
   for(const which of ["neutral","down"] as const){
     const z=arena(0,facing);z.a.power=100;z.a.transTime=9;z.a.novaReady=true;
     z.shortcut(which);assert.equal(z.a.move?.id,ids[which]);assert(z.a.novaReady);assert.equal(z.a.power,0);
   }
   const z=arena(0,facing);z.a.power=0;z.a.transTime=9;z.a.novaReady=true;
   z.shortcut("neutral");z.tick(30);assert.equal(z.a.move,null);assert(z.a.novaReady);
   z.shortcut("back");assert.equal(z.a.move?.id,BROM_MOVES.ultimate);assert.equal(z.a.move?.cost,0);assert(!z.a.novaReady);
   z.wait(()=>!!z.e.bromDesperation);z.wait(()=>!z.e.bromDesperation);
   assert.equal(z.e.comboHits[0],26);assert(Math.abs(z.b.maxHp-z.b.hp-z.b.maxHp*.25)<1e-6);
   // Otro intento sin POW no repite el Juicio gratis.
   z.a.power=0;z.shortcut("back");z.tick(30);assert.equal(z.a.move,null);assert(!z.a.novaReady);
 });
 test("MAX: Cólera/Eclipse gratis y Juicio cuesta una barra, orientación "+facing,()=>{
   for(const which of ["neutral","down"] as const){
     const z=arena(0,facing);z.a.maxTime=8;z.a.power=0;z.shortcut(which);
     assert.equal(z.a.move?.id,ids[which]);assert.equal(z.a.move?.cost,0);assert(z.a.maxMode);
   }
   const z=arena(0,facing);z.a.maxTime=8;z.a.power=100;z.shortcut("back");assert.equal(z.a.move?.id,BROM_MOVES.ultimate);assert.equal(z.a.move?.tier,"max");assert.equal(z.a.power,0);assert(!z.a.maxMode);
   const poor=arena(0,facing);poor.a.maxTime=8;poor.a.power=0;poor.shortcut("back");poor.tick(30);assert.equal(poor.a.move,null);assert(poor.a.maxMode);
 });
 test("Super Cancel MAX: F y abajo+F cuestan 1, atrás+F cuesta 2 y termina MAX, orientación "+facing,()=>{
   for(const which of ["neutral","back","down"] as const){
     const z=arena(0,facing);z.a.maxTime=8;z.a.power=300;z.readySpecial();z.shortcut(which);
     assert.equal(z.a.move?.id,ids[which]);assert.equal(z.a.move?.tier,which==="back"?"max":"sdm");
     assert.equal(z.a.power,which==="back"?100:200);assert.equal(z.a.maxMode,which!=="back");
   }
   const z=arena(0,facing);z.a.maxTime=8;z.a.power=100;z.a.transTime=9;z.a.novaReady=true;z.readySpecial();
   z.shortcut("back");assert.equal(z.a.move?.id,brom.specials[0].id);assert.equal(z.a.power,100);assert(z.a.novaReady);
 });
 test("Super Cancel fuera de MAX: no sustituye Juicio por Cólera, orientación "+facing,()=>{
   for(const which of ["neutral","down"] as const){
     const z=arena(0,facing);z.a.power=300;z.readySpecial();z.shortcut(which);
     assert.equal(z.a.move?.id,ids[which]);assert.equal(z.a.move?.cost,2*POWER_STOCK);assert.equal(z.a.power,100);
   }
   const z=arena(0,facing);z.a.power=300;z.readySpecial();z.shortcut("back");
   assert.equal(z.a.move?.id,brom.specials[0].id);assert.equal(z.a.power,300);
 });
 test("Cola recuerda dirección pulsada aunque se suelte la palanca, orientación "+facing,()=>{
   for(const which of ["neutral","back","down"] as const){
     const z=arena(0,facing,170);z.a.power=300;
     // Recuperación sin impacto: F se encola, no puede cancelar el golpe.
     z.a.move=NORMALS.hook;z.a.moveTime=NORMALS.hook.startup+NORMALS.hook.active+NORMALS.hook.recovery-.045;
     z.shortcut(which);z.tick(8);assert.equal(z.a.move?.id,ids[which]);
   }
 });
 test("Comandos clásicos de los tres poderes, orientación "+facing,()=>{
   for(const [motion,key,id] of [[DOUBLE_FORWARD,"a",BROM_MOVES.super],[DOUBLE_BACK,"a",BROM_MOVES.ultimate],[DOUBLE_FORWARD,"b",BROM_MOVES.eclipse]] as const){
     const z=arena(0,facing,180);z.a.power=300;
     for(const d of motion){z.stick(d==="DF"||d==="F"?facing*45:d==="DB"||d==="B"?-facing*45:0,d==="D"||d==="DF"||d==="DB"?45:0);z.tick(3);}
     z.tap(key);assert.equal(z.a.move?.id,id);
   }
 });
 test("Cólera y Eclipse impactan sin iniciar Juicio ni duplicar daño, orientación "+facing,()=>{
   for(const which of ["neutral","down"] as const){
     const z=arena(0,facing,245);z.a.power=100;z.shortcut(which);
     z.wait(()=>z.e.comboHits[0]===1);
     assert(!z.e.bromDesperation);assert(Math.abs(z.b.maxHp-z.b.hp-z.b.maxHp*.25)<1e-6);
     z.tick(100);assert.equal(z.e.comboHits[0],1);assert(Math.abs(z.b.maxHp-z.b.hp-z.b.maxHp*.25)<1e-6);
   }
 });
 test("CPU conserva Eclipse como técnica distante, orientación "+facing,()=>{
   const previous=Math.random;Math.random=()=>.1;
   try{
     const z=arena(1,facing,350,true);z.a.trans=0;z.a.power=100;
     z.b.move=NORMALS.kick;z.b.moveTime=z.b.move.startup+z.b.move.active+.02;
     z.tick();assert.equal(z.a.move?.id,BROM_MOVES.eclipse);assert.equal(z.a.power,0);
     z.wait(()=>z.e.comboHits[1]===1);assert(!z.e.bromDesperation);
     assert(Math.abs(z.b.maxHp-z.b.hp-z.b.maxHp*.25)<1e-6);
   }finally{Math.random=previous;}
 });
 test("CPU ejecuta Juicio real pagado, transformado gratis y MAX, orientación "+facing,()=>{
   const previous=Math.random;Math.random=()=>.1;
   try{
     for(const mode of ["paid","free","max"] as const){
       const z=arena(1,facing,90,true);
       z.a.trans=0;z.a.power=mode==="paid"?200:mode==="max"?100:0;
       if(mode==="free"){z.a.transTime=9;z.a.novaReady=true;}
       if(mode==="max")z.a.maxTime=8;
       z.b.move=NORMALS.kick;z.b.moveTime=z.b.move.startup+z.b.move.active+.02;
       z.tick();assert.equal(z.a.move?.id,BROM_MOVES.ultimate);assert.equal(z.a.power,0);
       if(mode==="free")assert(!z.a.novaReady);
       if(mode==="max")assert.equal(z.a.move?.tier,"max");
       z.wait(()=>!!z.e.bromDesperation);z.wait(()=>!z.e.bromDesperation);
       assert.equal(z.e.comboHits[1],26);const damage=mode==="max"?.35:.25;
       assert(Math.abs(z.b.maxHp-z.b.hp-z.b.maxHp*damage)<1e-6);
     }
   }finally{Math.random=previous;}
 });
 test("CPU espera giro antes de Juicio para no lanzar hacia el lado equivocado",()=>{
   const a=new Fighter(brom,0,400,facing),b=new Fighter(rival,1,400-facing*90,-facing as 1|-1);
   a.trans=0;a.power=200;b.move=NORMALS.kick;b.moveTime=b.move.startup+b.move.active+.02;
   const brain=new BromBrain(),cmd=brain.decide(dt,a,b,DIFFICULTIES[0],()=>.1);
   assert(!cmd.super);a.update(dt,cmd,b);assert.equal(a.facing,-facing);
   const next=brain.decide(dt,a,b,DIFFICULTIES[0],()=>.1);assert(next.super);assert.equal(next.moveX,facing);
   a.update(dt,next,b);assert.equal(a.move?.id,BROM_MOVES.ultimate);
 });
}

test("Guía de Brom separa atajos y explica dirección relativa",()=>{
 const list=moveList(brom);
 assert(list.some(x=>x.name==="Cólera Carmesí"&&x.input.startsWith("F o")));
 assert(list.some(x=>x.name==="Juicio del Emperador"&&x.input.startsWith("Atrás + F")&&x.note.includes("opuesto al rival")));
 assert(list.some(x=>x.name==="Eclipse Carmesí"&&x.input.startsWith("↓ + F")));
});
test("Lockstep con dos motores: entradas Atrás+F y hashes coinciden, protocolo 11",()=>{
 const a0=new InputManager(),a1=new InputManager();const to0:NetMessage[]=[],to1:NetMessage[]=[];
 const l0=new Lockstep(0,1,4,m=>to1.push(m)),l1=new Lockstep(1,1,4,m=>to0.push(m));
 const mk=(input:InputSource)=>{const e=new FightEngine({teams:[[brom],[rival]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:"human"},input);e.phase="fight";e.fighters.forEach(f=>f.presenting=false);e.fighters[0].x=430;e.fighters[1].x=515;e.fighters[0].facing=1;e.fighters[1].facing=-1;return e;};
 const e0=mk(l0.input),e1=mk(l1.input);let captured=false;
 a0.setTouch("left",true);a0.setTouch("sup",true);
 for(let i=0;i<1200;i++){
   if(i===1){a0.setTouch("sup",false);a0.setTouch("left",false);}
   l0.tick(e0,a0,dt);l1.tick(e1,a1,dt);
   while(to0.length)l0.receive(to0.shift()!);while(to1.length)l1.receive(to1.shift()!);
   if(l0.frame===l1.frame){assert.equal(stateHash(e0),stateHash(e1));if(e0.bromDesperation)captured=true;if(captured&&!e0.bromDesperation&&e0.comboHits[0]===26)break;}
   assert(!l0.desync&&!l1.desync);
 }
 assert(captured);assert.equal(e0.comboHits[0],26);assert.equal(e1.comboHits[0],26);assert(!l0.desync&&!l1.desync);assert.equal(PROTOCOL,11);assert.equal(ACTIONS.filter(x=>x==="sup").length,1);
});
console.log(n+" pruebas específicas Fase 62 correctas (incluyen matrices de comandos, CPU y LAN simulado).");
