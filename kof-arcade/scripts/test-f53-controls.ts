import assert from "node:assert/strict";
import { CHARACTERS, type Dir } from "../src/game/characters";
import { FightEngine } from "../src/game/engine";
import { InputManager } from "../src/game/input";
import { BROM_MOVES } from "../src/game/brom/config";
import { DIFFICULTIES, STAGES, type Action } from "../src/game/types";
import { DOUBLE_BACK, DOUBLE_FORWARD, joystickDirections, matchesMotion } from "../src/game/motion";
const brom=CHARACTERS.find(c=>c.id==="f2")!, ice=CHARACTERS.find(c=>c.id==="f13")!;
let n=0;
const test=(name:string,fn:()=>void)=>{fn();console.log("OK "+name);n++;};
function practice(char= brom, facing:1|-1=1) {
  const input=new InputManager();
  const e=new FightEngine({teams:[[char],[ice]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:"dummy",training:true},input);
  e.resetTraining();
  const [a,b]=e.fighters;
  a.x=480-facing*55; b.x=480+facing*55; a.facing=facing;b.facing=-facing as 1|-1;
  const tick=(frames=1)=>{for(let i=0;i<frames;i++)e.step(1/60);};
  const hold=(action:Action,on:boolean)=>input.setTouch(action,on);
  const tap=(action:Action)=>{hold(action,true);tick();hold(action,false);};
  const juicio=()=>{const back:Action=a.facing===1?"left":"right";hold(back,true);tap("sup");hold(back,false);};
  const dir=(d:Dir,frames=4)=>{
    hold("left",facing===1?d==="B"||d==="DB":d==="F"||d==="DF");
    hold("right",facing===1?d==="F"||d==="DF":d==="B"||d==="DB");
    hold("down",d==="D"||d==="DF"||d==="DB");
    tick(frames);
  };
  const gesture=(seq:readonly Dir[],btn:Action)=>{
    for(const d of seq)dir(d);
    tap(btn);dir("N");
  };
  return{e,a,b,input,hold,tap,juicio,tick,dir,gesture};
}
test("Joystick reconoce ocho sectores y círculo muerto",()=>{
  assert.deepEqual(joystickDirections(0,0,70),{left:false,right:false,up:false,down:false});
  assert.deepEqual(joystickDirections(0,60,70),{left:false,right:false,up:false,down:true});
  assert.deepEqual(joystickDirections(40,40,70),{left:false,right:true,up:false,down:true});
  assert.deepEqual(joystickDirections(-40,40,70),{left:true,right:false,up:false,down:true});
  assert.deepEqual(joystickDirections(-60,0,70),{left:true,right:false,up:false,down:false});
  assert.deepEqual(joystickDirections(60,0,70),{left:false,right:true,up:false,down:false});
});
test("Media luna adelante más A activa Puño del Abismo",()=>{
  const {a,gesture}=practice();gesture(["D","DF","F"],"a");assert.equal(a.move?.id,BROM_MOVES.abyss);
});
test("Media luna atrás más A activa Furia de los Nudillos",()=>{
  const {a,gesture}=practice();gesture(["D","DB","B"],"a");assert.equal(a.move?.name,"Furia de los Nudillos");
});
test("Media luna adelante más B activa Esfera de Condenación",()=>{
  const {a,gesture}=practice();gesture(["D","DF","F"],"b");assert.equal(a.move?.id,BROM_MOVES.orb);
});
test("Media luna atrás más B activa Embestida del Tirano",()=>{
  const {a,gesture}=practice();gesture(["D","DB","B"],"b");assert.equal(a.move?.id,BROM_MOVES.rush);
});
test("Dos medias lunas adelante más A tienen prioridad: Cólera Carmesí",()=>{
  const {a,gesture}=practice();gesture(DOUBLE_FORWARD,"a");assert.equal(a.move?.id,BROM_MOVES.super);
});
test("Dos medias lunas atrás más A ejecutan 26 impactos de Juicio",()=>{
  const {a,e,tick,gesture}=practice();gesture(DOUBLE_BACK,"a");assert.equal(a.move?.id,BROM_MOVES.ultimate);
  tick(630);assert.equal(e.comboHits[0],26);
});
test("El comando de Juicio se invierte correctamente al mirar hacia la izquierda",()=>{
  const {a,gesture,e,tick}=practice(brom,-1);gesture(DOUBLE_BACK,"a");assert.equal(a.move?.id,BROM_MOVES.ultimate);
  tick(630);assert.equal(e.comboHits[0],26);
});
test("E y doble media luna atrás activan el Juicio transformado gratuito",()=>{
  const {tap,a,tick,gesture}=practice();tap("trans");tick(20);gesture(DOUBLE_BACK,"a");assert.equal(a.move?.id,BROM_MOVES.ultimate);assert.equal(a.move?.cost,0);assert(!a.novaReady);
});
test("Atrás + F activa Juicio con la barra lista después de reiniciar",()=>{
  const {e,a,b,juicio,tick}=practice();assert(Math.abs(a.x-b.x)<=110);
  juicio();assert.equal(a.move?.id,BROM_MOVES.ultimate);tick(630);assert.equal(e.comboHits[0],26);
});
test("Atrás + F pulsado cerca del final de recuperación queda en cola",()=>{
  const {a,tap,juicio,tick}=practice();a.x=360;
  tap("a");tick(11);juicio();tick(15);assert.equal(a.move?.id,BROM_MOVES.ultimate);
});
test("Doble media luna conserva técnicas únicas de Reina del Hielo",()=>{
  const {a,gesture}=practice(ice);gesture(DOUBLE_BACK,"a");assert.equal(a.move?.id,ice.desperation.id);
});
test("El comando rechaza movimientos viejos y permite soltar la palanca antes de pulsar",()=>{
  const seq:Dir[]=["D","DF","F"];
  assert(matchesMotion([{d:"D",t:.2},{d:"DF",t:.3},{d:"F",t:.4},{d:"N",t:.48}],seq,.5,.78));
  assert(!matchesMotion([{d:"D",t:.2},{d:"DF",t:.3},{d:"F",t:.4}],seq,1.8,.78));
  assert(!matchesMotion([{d:"D",t:.2},{d:"DF",t:.3},{d:"F",t:.4},{d:"B",t:.5}],seq,.55,.78));
});
test("A y joystick simultáneos: la última dirección y A en el mismo paso",()=>{
 const {a,dir,hold,tick}=practice();dir("D");dir("DF");hold("down",false);hold("right",true);hold("a",true);tick();assert.equal(a.move?.id,BROM_MOVES.abyss);
});
console.log(n+" pruebas de los controles de Fase 53 correctas.");
