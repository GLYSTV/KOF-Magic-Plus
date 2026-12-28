import assert from "node:assert/strict";
import {Fighter} from "../src/game/fighter";
import {CHARACTERS} from "../src/game/characters";
import {targetPose} from "../src/game/pose";
import {noCommand} from "../src/game/types";
import {statureFactor} from "../src/game/stature";
import {BROM_SEQUENCE,BROM_STRIKES,bromSequencePose,bromSequenceDamage} from "../src/game/brom/desperation";
const b=CHARACTERS.find(c=>c.id==="f2")!,ice=CHARACTERS.find(c=>c.id==="f13")!;
function arena(dir:1|-1=1){const a=new Fighter(b,0,480-dir*50,dir),o=new Fighter(ice,1,480+dir*50,-dir as 1|-1);return {a,o,step:(c= noCommand())=>a.update(1/60,c,o)}}
let n=0;
function test(name:string,fn:()=>void){fn();n++;console.log("OK "+name)}
test("Abajo neutro nunca activa guardia (mirando a ambos lados)",()=>{for(const d of [1,-1] as const){const {a,step}=arena(d);step({...noCommand(),down:true});assert(a.crouching);assert(!a.blocking);assert.equal(a.move,null);assert.equal(a.tauntTime,0);}});
test("Atrás = guardia alta, diagonal atrás/abajo = guardia baja",()=>{for(const d of [1,-1] as const){const {a,step}=arena(d);step({...noCommand(),moveX:-d as 1|-1});assert(a.blocking&&!a.crouching);step({...noCommand(),moveX:-d as 1|-1,down:true});assert(a.blocking&&a.crouching);}});
test("Diagonal abajo/adelante no bloquea",()=>{const {a,step}=arena();step({...noCommand(),down:true,moveX:1});assert(a.crouching&&!a.blocking)});
test("Soltar guardia vuelve a agacharse sin cubrirse",()=>{const {a,step}=arena();step({...noCommand(),moveX:-1,down:true});step({...noCommand(),down:true});assert(a.crouching&&!a.blocking)});
test("Bloqueo confirmado conserva brazos y altura hasta fin de blockstun",()=>{const {a,step}=arena();step({...noCommand(),moveX:-1,down:true});a.blockStun=.2;step();assert(a.blocking&&a.crouching);for(let i=0;i<18;i++)step();assert(!a.blocking&&!a.crouching)});
test("Golpe bajo conserva su postura durante la ejecución",()=>{const {a,step}=arena();step({...noCommand(),down:true,a:true});assert.equal(a.move?.id,"crouchJab");step();assert(a.crouching&&!a.blocking)});
test("Guardia baja permanece inmóvil, no camina agachado",()=>{const {a,step}=arena();for(let i=0;i<12;i++)step({...noCommand(),down:true,moveX:-1});assert.equal(a.vx,0);});
test("Esqueleto tiene brazos relajados en agachado y elevados en guardia",()=>{const {a,step}=arena();step({...noCommand(),down:true});const low=targetPose(a);step({...noCommand(),down:true,moveX:-1});const guard=targetPose(a);assert.equal(low.dip,guard.dip);assert(guard.fArm[1]>low.fArm[1]+1&&guard.bArm[1]>low.bArm[1]+1);});
test("Talla individual solo depende del personaje, no de estados de combate",()=>{const small=statureFactor(CHARACTERS.find(c=>c.id==="f5")!);const big=statureFactor(CHARACTERS.find(c=>c.id==="f30")!);assert(small<big);for(const c of CHARACTERS){const f=new Fighter(c,0,340,1),v=statureFactor(f.char);f.transTime=11.9;f.maxTime=8;f.hp=2;assert.equal(statureFactor(f.char),v);}});
test("25 contactos individuales + un rayo, con repliegue entre contactos",()=>{assert.equal(BROM_STRIKES.length,25);assert.equal(BROM_SEQUENCE.hits.length,26);for(let i=0;i<25;i++){assert.equal(bromSequencePose(BROM_SEQUENCE.hits[i]+.02),BROM_STRIKES[i]);if(i<24)assert.equal(bromSequencePose(BROM_SEQUENCE.hits[i]+.15),"windup");}assert(BROM_SEQUENCE.lastStrike<BROM_SEQUENCE.land&&BROM_SEQUENCE.land<BROM_SEQUENCE.beamStart&&BROM_SEQUENCE.beamStart<BROM_SEQUENCE.beamHit)});
test("Daño total de 26 impactos conserva todos los niveles",()=>{for(const f of [.25,.35,.43]){const hits=BROM_SEQUENCE.hits.map((_,i)=>bromSequenceDamage(100,i,f));assert(Math.abs(hits.reduce((a,b)=>a+b,0)-100*f)<1e-7);assert(hits.slice(0,25).every(x=>x>0));assert(Math.abs(hits[25]-100*f*.4)<1e-7);}});
console.log(n+" nuevas comprobaciones de combate Fase 56.");
