import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {CHARACTERS,NORMALS} from "../src/game/characters";
import {Fighter} from "../src/game/fighter";
import {GROUND_Y} from "../src/game/types";
import {createCombatAudio} from "../src/game/combatAudio";
import {COMBAT_CUES,makeCombatCue,setEnhancedSfxEnabled} from "../src/game/combatCues";
import type {MotionStyle} from "../src/game/rosterPresentation";
const styles:MotionStyle[]=["agile","balanced","heavy","mystic","blade"];
const rate=48000;
const signatures=new Set<string>();
for(const cue of COMBAT_CUES)for(const style of styles){
  const pcm=makeCombatCue(cue,style,rate);
  assert(pcm.length>1000&&pcm.length<rate);
  assert.equal(pcm[0],0);assert.equal(pcm[pcm.length-1],0);
  let max=0,sum=0;
  for(const x of pcm){assert(Number.isFinite(x));max=Math.max(max,Math.abs(x));sum+=x*x;}
  assert(max>.03&&max<=.8);assert(Math.sqrt(sum/pcm.length)>.005);
  assert.deepEqual(pcm,makeCombatCue(cue,style,rate));
  signatures.add(pcm.length+":"+max.toFixed(8)+":"+sum.toFixed(8));
}
assert.equal(signatures.size,COMBAT_CUES.length*styles.length);
console.log("OK 85 variantes PCM originales (17 sonidos × 5 estilos), distintas, deterministas, sin clipping, extremos a cero.");
const f=new Fighter(CHARACTERS.find(c=>c.id==="f3")!,0,340,1);
const b=new Fighter(CHARACTERS.find(c=>c.id==="f13")!,1,660,-1);
const events:string[]=[];
const watch=createCombatAudio({cue:(k)=>events.push(k),fx:()=>events.push("legacy"),shout:()=>{},sample:()=>{}});
let now=0;const tick=(dt=.04)=>{now+=dt;watch([f,b],now);};
setEnhancedSfxEnabled(true);tick();
f.vx=160;for(let i=0;i<8;i++){f.x+=15;tick();}
assert(events.filter(x=>x==="step").length>=2);
f.vx=0;f.y=GROUND_Y-15;f.vy=-150;tick();assert.equal(events.filter(x=>x==="jump").length,1);
f.y=GROUND_Y;f.vy=0;tick();tick();assert.equal(events.filter(x=>x==="land").length,1);
f.dash=.2;tick();tick();assert.equal(events.filter(x=>x==="dash").length,1);
f.dash=0;f.roll=.3;tick();tick();assert.equal(events.filter(x=>x==="roll").length,1);f.roll=0;
f.move=NORMALS.jab;f.moveSerial++;f.moveTime=0;tick();
f.moveTime=f.move.startup+.01;tick();tick();assert.equal(events.filter(x=>x==="punch").length,1);
f.move=null;tick();f.move=NORMALS.jab;f.moveSerial++;f.moveTime=0;tick();f.moveTime=f.move.startup+.01;tick();assert.equal(events.filter(x=>x==="punch").length,2);
f.move=null;tick();f.bromCaught=true;f.move=NORMALS.kick;f.moveSerial++;f.moveTime=f.move.startup+.01;tick();assert(!events.includes("kick"));
f.bromCaught=false;f.move=null;tick();
setEnhancedSfxEnabled(false);f.move=NORMALS.kick;f.moveSerial++;f.moveTime=0;tick();f.moveTime=f.move.startup+.01;tick();assert(events.includes("legacy"));assert(!events.includes("kick"));
setEnhancedSfxEnabled(true);f.move=null;tick();watch([f,b],now+.1,false);f.move=NORMALS.jab;f.moveSerial++;f.moveTime=f.move.startup+.01;watch([f,b],now+.2,true);
assert.equal(events.filter(x=>x==="punch").length,2);
console.log("OK transiciones de pasos, salto, aterrizaje, dash, rodada, golpe repetido, exclusión captura/pausa y opción de sonido anterior.");
// Reproducible audible showcase: exact waveform implementation from the game.
if(process.env.F80_WAV){
  const gap=Math.round(rate*.09),clips=[];
  for(const k of COMBAT_CUES)for(const style of ["agile","heavy","blade"] as const)clips.push(makeCombatCue(k,style,rate));
  const n=clips.reduce((a,c)=>a+c.length+gap,0);
  const wav=Buffer.alloc(44+n*2);
  wav.write("RIFF",0);wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);
  wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write("data",36);wav.writeUInt32LE(n*2,40);
  let offset=44;
  for(const clip of clips){for(const x of clip){wav.writeInt16LE(Math.round(x*32767),offset);offset+=2;}offset+=gap*2;}
  writeFileSync(process.env.F80_WAV,wav);
}
