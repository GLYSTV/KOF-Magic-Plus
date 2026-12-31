import assert from "node:assert/strict";
import { CHARACTERS, moveList, type Dir } from "../src/game/characters";
import { FightEngine } from "../src/game/engine";
import { BROM_MOVES, BROM_ECLIPSE_RANGE } from "../src/game/brom/config";
import { BROM_SEQUENCE } from "../src/game/brom/desperation";
import { DIFFICULTIES, GROUND_Y, STAGES, type Action } from "../src/game/types";
import { DOUBLE_FORWARD } from "../src/game/motion";
import type { InputSource } from "../src/game/input";
import { stateHash } from "../src/net/lockstep";
import { PROTOCOL } from "../src/net/protocol";
const brom=CHARACTERS.find(c=>c.id==="f2")!, queen=CHARACTERS.find(c=>c.id==="f13")!;
let n=0;
const test=(name:string,fn:()=>void)=>{fn();console.log("OK "+name);n++;};
const near=(x:number,y:number)=>assert(Math.abs(x-y)<1e-6,`${x} != ${y}`);
function arena(side:0|1=0,gap=230,training=false){
  const held:[Set<Action>,Set<Action>]=[new Set(),new Set()];
  const pressed:[Set<Action>,Set<Action>]=[new Set(),new Set()];
  const input:InputSource={poll(){},isHeld(p,a){return held[p].has(a);},wasPressed(p,a){return pressed[p].has(a);},consumePresses(){pressed.forEach(p=>p.clear());}};
  const e=new FightEngine({teams:side===0?[[brom],[queen]]:[[queen],[brom]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:"human",training},input);
  e.phase="fight";e.phaseTime=0;
  const a=e.fighters[side],b=e.fighters[1-side],dir=side===0?1:-1;
  a.x=480-dir*gap/2;b.x=480+dir*gap/2;a.facing=dir;b.facing=-dir as 1|-1;
  const tick=(frames=1)=>{for(let i=0;i<frames;i++)e.step(1/60);};
  const tap=(action:Action)=>{pressed[side].add(action);tick();};
  const juicio=()=>{const back:Action=a.facing===1?"left":"right";held[side].add(back);tap("sup");held[side].delete(back);};
  const eclipse=()=>{held[side].add("down");tap("sup");held[side].delete("down");};
  const gesture=(btn:Action)=>{
    for(const d of DOUBLE_FORWARD as Dir[]){
      held[side].clear();
      if(d==="D"||d==="DF")held[side].add("down");
      if(d==="F"||d==="DF")held[side].add(dir===1?"right":"left");
      tick(4);
    }tap(btn);held[side].clear();
  };
  const wait=(fn:()=>boolean,frames=720)=>{for(let j=0;j<frames;j++){if(fn())return;tick();}assert(fn(),"tiempo agotado");};
  const explosion=()=>e.effects.find(f=>f.kind==="bromEclipse");
  return {e,a,b,held,pressed,tick,tap,juicio,eclipse,gesture,wait,explosion};
}
test("Movimiento Eclipse exclusivo y visible en la guía: dos entradas, no cambia los seis slots",()=>{
  assert.equal(brom.specials.length,6);assert(brom.advanced?.find(m=>m.id===BROM_MOVES.eclipse));
  assert(CHARACTERS.filter(c=>c.advanced?.some(m=>m.id===BROM_MOVES.eclipse)).length===1);
  const entry=moveList(brom).find(m=>m.name==="Eclipse Carmesí")!;
  assert(entry.input.includes("↓ + F"));assert(entry.input.includes("B/D"));
});
test("Abajo+F ejecuta Eclipse y descontando una barra, sin daño inmediato",()=>{
  const z=arena(),hp=z.b.hp,p=z.a.power;z.eclipse();
  assert.equal(z.a.move?.id,BROM_MOVES.eclipse);assert.equal(z.a.power,p-100);assert.equal(z.a.bromEclipseX,z.b.x);near(z.b.hp,hp);
  z.tick(20);assert(!z.explosion());near(z.b.hp,hp);
});
test("Doble media luna adelante + B o D funciona hacia AMBOS lados",()=>{
  for(const side of [0,1] as const)for(const btn of ["b","d"] as const){
    const z=arena(side,280);z.gesture(btn);assert.equal(z.a.move?.id,BROM_MOVES.eclipse);
  }
});
test("Una sola media luna sigue produciendo Esfera, no Eclipse",()=>{
  const z=arena();
  z.held[0].add("down");z.tick(4);z.held[0].add("right");z.tick(4);z.held[0].delete("down");z.tick(4);z.tap("b");
  assert.equal(z.a.move?.id,BROM_MOVES.orb);
});
test("Eclipse cae exactamente en la zona marcada, 20% de daño un solo impacto y derribo",()=>{
  const z=arena(),hp=z.b.hp;z.eclipse();const x=z.a.bromEclipseX;
  z.wait(()=>!!z.explosion());assert.equal(z.explosion()!.x,x);near(hp-z.b.hp,z.b.maxHp*.20);
  assert.equal(z.e.comboHits[0],1);assert(z.b.downPending);z.tick(40);near(hp-z.b.hp,z.b.maxHp*.20);
});
test("Si el rival sale del marcador, la detonación NO le persigue ni le daña",()=>{
  const z=arena(),hp=z.b.hp;z.eclipse();const x=z.a.bromEclipseX;z.b.x+=160;z.tick(20);
  assert.equal(z.a.bromEclipseX,x);z.wait(()=>!!z.explosion());assert.equal(z.explosion()!.x,x);near(z.b.hp,hp);z.tick(40);near(z.b.hp,hp);
});
test("Alcance de marcado limitado a 420 y no golpea a distancia imposible",()=>{
  const z=arena(0,650),hp=z.b.hp,initial=z.a.x;z.eclipse();near(z.a.bromEclipseX!,initial+BROM_ECLIPSE_RANGE);z.wait(()=>!!z.explosion());near(z.b.hp,hp);
});
test("Se bloquea y solo causa chip; no captura al rival",()=>{
  const z=arena(),hp=z.b.hp;z.held[1].add("right");z.held[1].add("down");z.eclipse();z.wait(()=>!!z.explosion());near(hp-z.b.hp,z.b.maxHp*.020);assert(!z.e.bromDesperation);assert(!z.b.downPending);
});
test("Sin POW no se activa ni usa la transformación gratuita del otro remate",()=>{
  const z=arena();z.a.power=0;z.a.transTime=9;z.a.novaReady=true;z.eclipse();z.tick(40);assert.equal(z.a.move,null);assert(z.a.novaReady);assert(!z.explosion());
});
test("MAX neutral permite Eclipse sin gastar barra, mantiene reducción del MAX",()=>{
  const z=arena();z.a.maxTime=5;z.a.power=0;z.eclipse();assert.equal(z.a.move?.id,BROM_MOVES.eclipse);assert.equal(z.a.move?.cost,0);
  z.wait(()=>!!z.explosion());near(z.b.maxHp-z.b.hp,z.b.maxHp*.20*.85);assert(z.a.maxTime>0);
});
test("Atrás + F conserva Juicio; el estallido se inicia en contacto 26, nunca antes",()=>{
  const z=arena(0,85);z.juicio();assert.equal(z.a.move?.id,BROM_MOVES.ultimate);z.wait(()=>!!z.e.bromDesperation);
  z.wait(()=>z.e.bromDesperation!.time>=BROM_SEQUENCE.beamHit-.055);assert(!z.e.effects.some(f=>f.kind==="bromBlast"));assert.equal(z.e.bromDesperation!.hits,25);
  z.wait(()=>z.e.bromDesperation!.hits===26);const blast=z.e.effects.filter(f=>f.kind==="bromBlast");
  assert.equal(blast.length,1);assert.equal(blast[0].x,z.e.bromDesperation!.landingX);assert(z.e.shake>=20);near(z.b.maxHp-z.b.hp,z.b.maxHp*.20);
  z.wait(()=>!z.e.bromDesperation);assert.equal(z.e.comboHits[0],26);assert.equal(z.b.y,GROUND_Y);
});
test("Interrumpir Eclipse antes de soltarlo cancela la detonación",()=>{
  const z=arena(0,80);z.eclipse();z.tick(8);z.pressed[1].add("a");z.tick(60);
  assert(!z.e.effects.some(f=>f.kind==="bromEclipse"));assert.equal(z.e.comboHits[0],0);
});
test("Determinismo de Eclipse y protocolo nuevo",()=>{
  const x=arena(),y=arena();x.eclipse();y.eclipse();
  for(let i=0;i<140;i++){x.tick();y.tick();assert.equal(stateHash(x.e),stateHash(y.e));}
  assert.equal(PROTOCOL,11);
});
test("Las detonaciones emiten un evento de audio exclusivo una sola vez",()=>{
  const e=arena(),sounds:string[]=[];e.e.onSound=k=>sounds.push(k);e.eclipse();e.wait(()=>!!e.explosion());e.tick(30);
  assert.equal(sounds.filter(k=>k==="eclipseBlast").length,1);
  const j=arena(0,85),boom:string[]=[];j.e.onSound=k=>boom.push(k);j.juicio();j.wait(()=>!!j.e.bromDesperation);j.wait(()=>!j.e.bromDesperation);
  assert.equal(boom.filter(k=>k==="bromBlast").length,1);
});
console.log(n+" pruebas de poderes Fase 58 correctas.");
