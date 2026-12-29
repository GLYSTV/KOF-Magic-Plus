import assert from "node:assert/strict";
import {CHARACTERS} from "../src/game/characters";
import {FightEngine} from "../src/game/engine";
import {InputManager} from "../src/game/input";
import {BROM_SEQUENCE,BROM_BEAM_WEIGHT,bromSequenceDamage} from "../src/game/brom/desperation";
import {BROM_MOVES} from "../src/game/brom/config";
import {DIFFICULTIES,GROUND_Y,STAGES} from "../src/game/types";
const brom=CHARACTERS.find(c=>c.id==="f2")!,rival=CHARACTERS.find(c=>c.id==="f1")!;
let passed=0;
const test=(name:string,fn:()=>void)=>{fn();passed++;console.log("OK "+name);};
function arena(training=true){
  const input=new InputManager(),e=new FightEngine({teams:[[brom],[rival]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:"dummy",training},input);
  e.phase="fight";e.message=e.messageSub="";e.fighters.forEach(f=>f.presenting=false);
  const [a,b]=e.fighters;a.x=400;b.x=485;
  const tick=()=>e.step(1/60);
  const wait=(condition:()=>boolean,limit=800)=>{for(let i=0;i<limit;i++){if(condition())return;tick();}assert(condition());};
  const tap=(down=false)=>{if(down)input.setTouch("down",true);else input.setTouch("left",true);input.setTouch("sup",true);tick();input.setTouch("sup",false);input.setTouch("down",false);input.setTouch("left",false);};
  return {e,a,b,input,tick,wait,tap};
}
test("Reiniciar práctica elimina el cartel que tapaba los luchadores y los efectos viejos",()=>{
  const {e,tap,wait}=arena();e.message="PRÁCTICA REINICIADA";e.messageSub="Vida y energía restauradas";e.resetTraining();
  assert.equal(e.message,"");assert.equal(e.messageSub,"");assert(!e.effects.length);assert.equal(e.shake,0);
  tap();wait(()=>!!e.bromDesperation);assert.equal(e.message,"");assert.equal(e.messageSub,"");
});
test("El remate aporta el 60% del daño, sin cambiar el balance de cada nivel",()=>{
  assert.equal(BROM_BEAM_WEIGHT,.60);
  for(const fraction of [.25,.35,.43]){
    const dmg=BROM_SEQUENCE.hits.map((_,i)=>bromSequenceDamage(100,i,fraction));
    assert(Math.abs(dmg[25]-100*fraction*.60)<1e-7);
    assert(Math.abs(dmg.reduce((a,b)=>a+b,0)-100*fraction)<1e-7);
  }
});
test("El rayo dura más de 1.4 s tras contactar, conserva 26 impactos y no vuelve a descontar vida",()=>{
  const {e,a,b,wait,tap}=arena(false);const hp=b.hp;tap();wait(()=>!!e.bromDesperation);
  wait(()=>e.bromDesperation!.time>=BROM_SEQUENCE.beamHit);
  assert.equal(e.comboHits[0],26);assert(e.effects.some(x=>x.kind==="bromBlast"));
  const pos=b.x,damage=hp-b.hp;
  wait(()=>e.bromDesperation!.time>=BROM_SEQUENCE.beamHit+.95);
  assert.equal(a.bromCinematicPose,"beam");assert.equal(e.comboHits[0],26);
  assert.equal(hp-b.hp,damage);assert(b.x>pos+100);assert(b.y<GROUND_Y);
  assert(e.effects.some(x=>x.kind==="bromBlast"));
  wait(()=>!e.bromDesperation);
  assert.equal(b.y,GROUND_Y);assert.equal(e.comboHits[0],26);assert(a.move===null);
});
test("Eclipse por toque abajo+F es una invocación distinta y funciona tras reinicio",()=>{
 const {e,a,wait,tap}=arena();e.resetTraining();tap(true);assert.equal(a.move?.id,BROM_MOVES.eclipse);
 wait(()=>e.effects.some(f=>f.kind==="bromEclipse"));assert.equal(e.comboHits[0],1);
 assert(!e.bromDesperation&&!e.effects.some(f=>f.kind==="bromBlast"));
});
console.log(passed+" pruebas de impacto Fase 59 correctas.");
