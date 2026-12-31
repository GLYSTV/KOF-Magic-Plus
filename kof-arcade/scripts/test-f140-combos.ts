import assert from "node:assert/strict";
import { CHARACTERS, BOSS, SECRET_BOSSES, moveList, type CharacterDef } from "../src/game/characters";
import { FightEngine } from "../src/game/engine";
import { comboGuides, comboGuideProgress, PRACTICE_POSITIONS, practiceSpawns, type PracticePosition } from "../src/game/training";
import { DIFFICULTIES, STAGES, type Action } from "../src/game/types";
import type { InputSource } from "../src/game/input";

const roster=[...CHARACTERS,BOSS,...SECRET_BOSSES], dummy=CHARACTERS.find(c=>c.id==="f13")!;
const stage=STAGES.find(s=>s.id==="torneo")!;
function arena(char:CharacterDef,training=true,enemy=dummy) {
  const held=new Set<Action>(), press=new Set<Action>();
  const input:InputSource={poll(){},isHeld(p,a){return p===0&&held.has(a)},wasPressed(p,a){return p===0&&press.has(a)},consumePresses(){press.clear()}};
  const e=new FightEngine({teams:[[char],[enemy]],stage,difficulty:DIFFICULTIES[0],player2:training?"dummy":"human",training},input);
  e.phase="fight";
  const [a,b]=e.fighters;
  const tick=(n=1)=>{for(let i=0;i<n;i++)e.step(1/60)};
  return {e,a,b,held,press,tick};
}
type Arena=ReturnType<typeof arena>;
function hit(z:Arena,action:Action,expected:string,step:number) {
  z.press.add(action);
  for(let i=0;i<100;i++){
    z.tick();
    if(z.e.comboMoves[0][step]===expected)return;
    if(i>8&&!z.a.move&&!z.press.size&&!z.e.projectiles.length)break;
  }
  assert.fail(`${z.a.char.id} paso ${step+1} (${action}) esperaba ${expected}; recibió ${z.e.comboMoves[0].join(",")}`);
}
let routes=0,unique=new Set<string>();
for(const c of roster){
  const sig=c.signature!;
  assert(sig&&sig.finisher,c.id+" sin remate");
  const seq=sig.keys.join("");
  assert(!unique.has(seq),c.id+" ruta duplicada");unique.add(seq);
  const [guide,opener,normals]=comboGuides(c);
  assert(guide.finisher&&moveList(c)[0].note?.includes(sig.finisher.name));
  assert.equal(comboGuideProgress(guide,[...guide.ids.slice(0,-1),"super"]),guide.ids.length-1);
  assert.equal(comboGuideProgress(guide,[]),0);
  for(const p of ["close","rightCorner","leftCorner","closeReverse"] as const){
    const z=arena(c);
    z.e.setTrainingPosition(p==="closeReverse"?"close":p);
    if(p==="closeReverse"){[z.a.x,z.b.x]=[z.b.x,z.a.x];z.a.facing=-1;z.b.facing=1;}
    const actions=[...sig.keys.map(k=>k.toLowerCase() as Action),guide.finisher.action];
    actions.forEach((key,j)=>hit(z,key,guide.ids[j],j));
    assert.deepEqual(z.e.comboMoves[0],guide.ids);
    assert.equal(z.e.effects.filter(fx=>fx.contactAccent==="signature").length,1);
    assert(z.e.popups.some(p=>p.text==="¡COMBO PROPIO!"));
    assert.equal(comboGuideProgress(guide,z.e.comboMoves[0]),guide.ids.length);
    assert.equal(comboGuideProgress(opener,z.e.comboMoves[0]),opener.ids.length);
    assert.equal(comboGuideProgress(normals,z.e.comboMoves[0]),normals.ids.length);
    assert.equal(z.a.roll,0);assert.equal(z.a.maxMode,false);assert.equal(z.a.parryWindow,0);
    routes++;
  }
}
assert.equal(routes,116);
console.log("OK 29 rutas únicas, 116 ejecuciones completas con remate confirmado y sin acordes involuntarios.");
const c=CHARACTERS[0];
for(const {id} of PRACTICE_POSITIONS){
  const z=arena(c);z.e.setTrainingPosition(id);
  const [ax,bx,face]=practiceSpawns(id,c.id);
  assert.deepEqual([z.a.x,z.b.x,z.a.facing],[ax,bx,face]);
  z.e.resetTraining();assert.deepEqual([z.a.x,z.b.x,z.a.facing],[ax,bx,face]);
  assert.deepEqual(z.e.comboMoves,[[],[]]);
}
const vs=arena(c,false), before=vs.a.x;vs.e.setTrainingPosition("leftCorner");assert.equal(vs.a.x,before);assert.equal(vs.e.trainingPosition,"classic");
console.log("OK cuatro posiciones y reinicio exclusivamente en entrenamiento.");
{
  const z=arena(c);z.e.setTrainingPosition("close");z.press.add("a");z.press.add("b");z.tick();assert(z.a.roll>0);
}
{
  const z=arena(c);z.e.setTrainingPosition("close");z.press.add("a");z.tick();z.press.add("b");z.tick();assert(z.a.roll>0);
}
{
  const z=arena(c);z.e.setTrainingPosition("close");z.held.add("down");
  hit(z,"a","crouchJab",0);z.held.delete("down");hit(z,"c","hook",1);assert.equal(z.a.crouching,false);
}
{
  const z=arena(c);z.e.setTrainingPosition("close");hit(z,"a","jab",0);
  z.held.add("down");hit(z,"c","crouchHeavyPunch",1);assert.equal(z.a.crouching,true);
}
console.log("OK acordes simultáneos y secuenciales antes del contacto, cambios de altura en cadenas confirmadas.");
// Verify all matchups from the same close neutral state, without infinite power,
// infinite life, or the training dummy logic. This includes every boss as rival.
let matchups=0;
for(const c of roster)for(const enemy of roster){
  const z=arena(c,false,enemy),[ax,bx]=practiceSpawns("close",c.id);
  z.a.x=ax;z.b.x=bx;z.a.facing=1;z.b.facing=-1;z.a.power=z.a.powerCapacity;
  const guide=comboGuides(c)[0];
  const actions=[...c.signature!.keys.map(k=>k.toLowerCase() as Action),guide.finisher!.action];
  actions.forEach((key,j)=>hit(z,key,guide.ids[j],j));
  assert.deepEqual(z.e.comboMoves[0],guide.ids);
  matchups++;
}
assert.equal(matchups,841);
console.log("OK matriz de 841 cruces (29×29) en duelo, sin la reposición de vida/POW de entrenamiento.");
