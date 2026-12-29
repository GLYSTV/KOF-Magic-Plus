import assert from "node:assert/strict";
import {InputManager} from "../src/game/input";
import {FightEngine} from "../src/game/engine";
import {CHARACTERS} from "../src/game/characters";
import {STAGES, DIFFICULTIES, GROUND_Y} from "../src/game/types";
import {BROM_MOVES} from "../src/game/brom/config";
import {joystickDirections} from "../src/game/motion";
const brom=CHARACTERS.find(c=>c.id==="f2")!,dummy=CHARACTERS[0];
function arena(gap=245,trans=false){
 const input=new InputManager();
 const e=new FightEngine({teams:[[brom],[dummy]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:"dummy",training:true},input);
 e.phase="fight";e.phaseTime=0;e.fighters[0].x=480-gap/2;e.fighters[1].x=480+gap/2;e.fighters.forEach(f=>f.presenting=false);
 const [a,b]=e.fighters;
 if(trans){a.transTime=9;a.novaReady=true;}
 const step=(n=1)=>{for(let i=0;i<n;i++)e.step(1/60)};
 // same calculation used by TouchControls for joystick
 const moveStick=(x:number,y:number)=>{const d=joystickDirections(x,y,60);for(const k of ["left","right","down","up"] as const)input.setTouch(k,d[k]);};
 return {a,b,e,step,input,moveStick};
}
for(const trans of [false,true])for(const gap of [85,245,385]){
 const z=arena(gap,trans);
 z.moveStick(0,42);z.step(4);assert(z.a.crouching);
 const before=z.b.hp;
 z.input.setTouch("sup",true);z.step(2);assert.equal(z.a.move?.id,BROM_MOVES.eclipse);z.input.setTouch("sup",false);z.moveStick(0,0);
 let det=false;for(let i=0;i<110;i++){z.step();if(z.e.effects.some(x=>x.kind==="bromEclipse")){det=true;assert(z.b.hp<before);break;}}
 assert(det);assert.equal(z.e.comboHits[0],1);
 if(trans)assert(z.a.novaReady,"Eclipse no consume Juicio de transformación");
 console.log("OK palanca abajo + F por InputManager — distancia "+gap+", "+(trans?"transformado":"normal"));
}
const z=arena(85);z.input.setTouch("sup",true);z.step(2);assert.equal(z.a.move?.id,BROM_MOVES.super);console.log("OK F solo activa Cólera, no Eclipse ni Juicio");
console.log("7 comprobaciones adicionales con la ruta real joystick → InputManager → motor.");
