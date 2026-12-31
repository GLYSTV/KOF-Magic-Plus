import assert from "node:assert/strict";
import fs from "node:fs";
import { AMBIENT_KINDS, makeStageAmbience, createStageAmbience, setStageAudioEnabled } from "../src/game/stageAudio";
import { STAGES } from "../src/game/types";
import { stageArt } from "../src/game/stagePresentation";
const samples:Float32Array[]=[];
assert.equal(AMBIENT_KINDS.length,7);
assert.equal(new Set(STAGES.map(s=>stageArt(s.id).audio)).size,7);
for(const name of AMBIENT_KINDS){
  const a=makeStageAmbience(name,48000),b=makeStageAmbience(name,48000);
  assert.equal(a.length,384000);
  assert.deepEqual(a,b);
  let peak=0,energy=0,sum=0,delta=0;
  for(let i=0;i<a.length;i++){
    const v=a[i];assert(Number.isFinite(v));
    peak=Math.max(peak,Math.abs(v));energy+=v*v;sum+=v;
    if(i>0)delta+=(v-a[i-1])**2;
  }
  const rms=Math.sqrt(energy/a.length),diffRms=Math.sqrt(delta/(a.length-1));
  assert(peak<=.64001&&rms>.005&&Math.abs(sum/a.length)<.02,name+" nivel");
  assert(Math.abs(a[0]-a[a.length-1])<Math.max(.045,diffRms*5),name+" unión audible");
  assert.equal(makeStageAmbience(name,44100).length,352800);
  samples.push(makeStageAmbience(name,24000));
  console.log("OK "+name+" 8s, pico "+peak.toFixed(3)+", RMS "+rms.toFixed(3)+", unión "+Math.abs(a[0]-a[a.length-1]).toFixed(5));
}
assert.equal(new Set(samples.map(a=>Buffer.from(a.buffer).toString("base64"))).size,7);
// Lifecycle mock: no actual audio device in the headless environment.
let starts=0,stops=0,connected=0,created=0,state="suspended",hidden=false;
let visibilityListener:(()=>void)|undefined;
class Gain {gain={value:0};connect(){return this;}disconnect(){}}
class Source {
  buffer:unknown;loop=false;
  connect(g:Gain){connected++;return g;}disconnect(){}
  start(){starts++;assert(this.loop);}
  stop(){stops++;}
}
class Context {
  sampleRate=48000;destination={};
  get state(){return state;}
  createDynamicsCompressor(){return new Gain();}
  createGain(){return new Gain();}
  createBuffer(_c:number,n:number){created++;const data=new Float32Array(n);return {getChannelData:()=>data};}
  createBufferSource(){return new Source();}
}
Object.defineProperty(globalThis,"AudioContext",{configurable:true,value:Context});
Object.defineProperty(globalThis,"window",{configurable:true,value:{addEventListener(){}}});
Object.defineProperty(globalThis,"document",{configurable:true,value:{get hidden(){return hidden;},addEventListener(type:string,fn:()=>void){assert.equal(type,"visibilitychange");visibilityListener=fn;},removeEventListener(type:string,fn:()=>void){assert.equal(fn,visibilityListener);visibilityListener=undefined;}}});
const ambient=createStageAmbience("mba_playa");setStageAudioEnabled(true);
ambient.sync(true);assert.equal(starts,0);
state="running";ambient.sync(true);ambient.sync(true);assert.equal(starts,1);assert.equal(created,1);
ambient.sync(false);assert.equal(stops,1);
ambient.sync(true);assert.equal(starts,2);assert.equal(created,1);
hidden=true;visibilityListener?.();assert.equal(stops,2);ambient.sync(true);ambient.sync(true);assert.equal(starts,2);
hidden=false;ambient.sync(true);assert.equal(starts,3);
setStageAudioEnabled(false);ambient.sync(true);assert.equal(stops,3);ambient.sync(true);assert.equal(starts,3);
setStageAudioEnabled(true);ambient.sync(true);assert.equal(starts,4);
ambient.dispose();assert.equal(visibilityListener,undefined);assert.equal(stops,4);ambient.sync(true);assert.equal(starts,4);assert.equal(connected,4);
console.log("OK ciclo de vida audio: desbloqueo, una fuente, pausa/reanudación, pestaña oculta, opción OFF y disposición. WebAudio simulado.");
if(process.env.F88_AUDIO){
  // Muestra de los mismos 7 buffers, 2.4s cada uno, separadores de 0.2s, sin música.
  const rate=24000,clip=Math.round(2.4*rate),gap=Math.round(.2*rate),n=(clip+gap)*samples.length-gap;
  const out=Buffer.alloc(44+n*2);
  out.write("RIFF",0);out.writeUInt32LE(out.length-8,4);out.write("WAVEfmt ",8);out.writeUInt32LE(16,16);
  out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*2,28);
  out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write("data",36);out.writeUInt32LE(n*2,40);
  samples.forEach((sample,k)=>{for(let i=0;i<clip;i++){const f=Math.max(0,Math.min(1,i/(rate*.06),(clip-i-1)/(rate*.06)));out.writeInt16LE(Math.round(sample[i+rate]*f*30000),44+(k*(clip+gap)+i)*2);}});
  fs.writeFileSync(process.env.F88_AUDIO,out);
}
