import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {writeFileSync} from "node:fs";
import {CHARACTERS,BOSS,SECRET_BOSSES} from "../src/game/characters";
import {EFFORT_RATE,synthEffort,voiceProfile,setOriginalEffortsEnabled,originalEffortsEnabled} from "../src/game/fighterVoice";
import {reducedEffects,setReducedEffects} from "../src/game/comfort";
import {volume} from "../src/game/audio";
const roster=[...CHARACTERS,BOSS,...SECRET_BOSSES],kinds=["atk","hurt","spec","ko"] as const;
assert.equal(roster.length,29);
const signatures=new Set<string>(),profiles=new Set<string>();
const demo:Float32Array[]=[];
for(const c of roster){
 profiles.add(JSON.stringify(voiceProfile(c.id)));
 for(const kind of kinds){
  const pcm=synthEffort(c.id,kind);
  assert(pcm.length>2000&&pcm.length<30000);
  assert.equal(pcm[0],0);assert.equal(pcm[pcm.length-1],0);
  let peak=0,sum=0;
  for(const x of pcm){assert(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));sum+=x*x;}
  assert(peak>.7&&peak<.8&&Math.sqrt(sum/pcm.length)>.04);
  assert.deepEqual(pcm,synthEffort(c.id,kind));
  signatures.add(createHash("sha256").update(Buffer.from(pcm.buffer)).digest("hex"));
  if(kind==="atk"||kind==="spec")demo.push(pcm);
 }
}
assert.equal(profiles.size,29);assert.equal(signatures.size,116);
console.log("OK 29 perfiles y 116 esfuerzos originales distintos, deterministas, amplitud limitada y sin discontinuidad extrema.");
const store=new Map<string,string>();
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}});
setOriginalEffortsEnabled(false);assert.equal(originalEffortsEnabled(),false);assert.equal(store.get("mba_original_efforts"),"off");
setOriginalEffortsEnabled(true);assert.equal(originalEffortsEnabled(),true);
setReducedEffects(true);assert(reducedEffects());assert.equal(store.get("mba_comfort_effects"),"on");setReducedEffects(false);assert(!reducedEffects());
assert.equal(volume("music"),.5);store.set("vol_music","NaN");assert.equal(volume("music"),.5);store.set("vol_voice","-3");assert.equal(volume("voice"),0);store.set("vol_voice","8");assert.equal(volume("voice"),1);
console.log("OK preferencias persistentes y volúmenes inválidos normalizados.");
if(process.env.F104_WAV){
 const gap=Math.round(EFFORT_RATE*.17),n=demo.reduce((a,b)=>a+b.length+gap,0);
 const wav=Buffer.alloc(44+n*2);wav.write("RIFF",0);wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(EFFORT_RATE,24);wav.writeUInt32LE(EFFORT_RATE*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(n*2,40);
 let offset=44;for(const pcm of demo){for(const x of pcm){wav.writeInt16LE(Math.round(x*32767),offset);offset+=2;}offset+=gap*2;}
 writeFileSync(process.env.F104_WAV,wav);
}
