import assert from "node:assert/strict";
import {ArcadeSound} from "../src/game/sound";
import {setOriginalEffortsEnabled} from "../src/game/fighterVoice";
const live=new Set<FakeSource>(),starts:{at:number;duration:number}[]=[];
class FakeNode {connect(node:FakeNode){return node;}disconnect(){}}
class FakeSource extends FakeNode {
 buffer:{duration:number}|null=null;playbackRate={value:1};onended:(()=>void)|null=null;
 start(at=0){starts.push({at,duration:this.buffer?.duration??0});live.add(this);}
 stop(){live.delete(this);this.onended?.();}
}
class FakeContext{
 state="running";currentTime=1;sampleRate=48000;destination=new FakeNode();
 createDynamicsCompressor(){return new FakeNode();}
 createGain(){return Object.assign(new FakeNode(),{gain:{value:1}});}
 createBufferSource(){return new FakeSource();}
 createBuffer(_channels:number,n:number,rate:number){const pcm=new Float32Array(n);return {duration:n/rate,getChannelData:()=>pcm};}
 decodeAudioData(data:ArrayBuffer){return Promise.resolve({duration:new Uint8Array(data)[0]/10});}
 resume(){return Promise.resolve();}
}
const listeners=new Map<string,Set<()=>void>>();
const events={addEventListener(k:string,fn:()=>void){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k)!.add(fn);},removeEventListener(k:string,fn:()=>void){listeners.get(k)?.delete(fn);}};
Object.defineProperty(globalThis,"AudioContext",{configurable:true,value:FakeContext});
Object.defineProperty(globalThis,"window",{configurable:true,value:{...events,setTimeout,clearTimeout}});
Object.defineProperty(globalThis,"document",{configurable:true,value:{...events,hidden:false}});
Object.defineProperty(globalThis,"fetch",{configurable:true,value:async(path:string)=>{
 // Deliberately complete first announcement after the second.
 const round=path.includes("round1.mp3");if(round)await new Promise(r=>setTimeout(r,15));
 return {ok:true,arrayBuffer:async()=>Uint8Array.of(round?12:3).buffer};
}});
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const sound=new ArcadeSound();await wait(30);
sound.narrate("round1","fight");await wait(15);
assert.equal(starts.length,2);assert.equal(starts[0].duration,1.2);assert.equal(starts[1].duration,.3);assert(starts[1].at>=starts[0].at+1.2);
sound.setMuted(true);assert.equal(live.size,0);sound.setMuted(false);
setOriginalEffortsEnabled(true);
const before=starts.length;sound.shout("f1","atk");await wait(12);assert.equal(starts.length,before+1);assert(starts.at(-1)!.duration>.2);
sound.shout("f1","atk");await wait(12);assert.equal(starts.length,before+1);
sound.shout("f2","spec",40);sound.dispose();await wait(65);assert.equal(starts.length,before+1);assert.equal(live.size,0);
const another=new ArcadeSound();await wait(30);
another.shout("f3","hurt",50);another.setMuted(true);await wait(70);assert.equal(starts.length,before+1);
another.dispose();assert.equal(live.size,0);
console.log("OK WebAudio mock: narrator order, first effort, repetition throttling, cancel delayed voices on pause/dispose, stop sampled sources.");
