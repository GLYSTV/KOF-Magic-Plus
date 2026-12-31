// F81–88: ambientes originales no musicales, en el mismo bus de efectos.
import type { AmbientKind } from "./stagePresentation";
import { stageArt } from "./stagePresentation";
import { audioContext, bus } from "./audio";
const KEY="mba_stage_audio";
let enabled:boolean|undefined;
export function getStageAudioEnabled(){
  if(enabled!==undefined)return enabled;
  try{return enabled=localStorage.getItem(KEY)!=="off";}catch{return enabled=true;}
}
export function setStageAudioEnabled(on:boolean){
  enabled=on;try{localStorage.setItem(KEY,on?"on":"off");}catch{}
}
const style:Record<AmbientKind,{low:number;mid:number;high:number;pulse:number;grit:number}>={
  wind:{low:.85,mid:.25,high:.04,pulse:.25,grit:0},
  surf:{low:.68,mid:.75,high:.11,pulse:.72,grit:0},
  crowd:{low:.55,mid:.88,high:.045,pulse:.34,grit:.13},
  falls:{low:.42,mid:.83,high:.28,pulse:.12,grit:0},
  fire:{low:.95,mid:.54,high:.18,pulse:.35,grit:.39},
  frost:{low:.25,mid:.42,high:.25,pulse:.45,grit:.055},
  portal:{low:1,mid:.25,high:.04,pulse:.46,grit:.03},
};
export const AMBIENT_KINDS=Object.keys(style) as AmbientKind[];
/** Noise with filtered bands, envelopes and an equal-level periodic splice.
 *  No recordings or music; reproducible and safe to loop continuously. */
export function makeStageAmbience(kind:AmbientKind,sampleRate=48000):Float32Array{
  const rate=Math.max(8000,Math.min(96000,Math.round(sampleRate)));
  const n=rate*8,fade=Math.round(rate*.24),out=new Float32Array(n+fade),cfg=style[kind];
  const tau=2*Math.PI,seed=AMBIENT_KINDS.indexOf(kind)+1;
  let state=(seed*0x9e3779b9)>>>0,lo=0,mid=0,previous=0,crackle=0;
  const alphaLo=1-Math.exp(-tau*92/rate),alphaMid=1-Math.exp(-tau*680/rate),crackleDecay=Math.exp(-1/(rate*.018));
  for(let i=0;i<out.length;i++){
    state^=state<<13;state^=state>>>17;state^=state<<5;
    const noise=(state>>>0)/2147483648-1;
    lo+=alphaLo*(noise-lo);mid+=alphaMid*(noise-mid);
    const hp=noise-previous;previous=noise;
    const t=i/n;
    const wave=.5+.5*Math.sin(tau*t*2+seed),flow=.5+.5*Math.sin(tau*t*3.0+.8);
    const envelope=1-cfg.pulse+cfg.pulse*(.22+.78*wave*flow);
    // Occasional noise bursts; never voice-like samples or musical notes.
    if(cfg.grit&&noise>.9986)crackle=Math.min(1,crackle+.8);
    crackle*=crackleDecay;
    out[i]=(lo*cfg.low*2.8+(mid-lo)*cfg.mid*1.4+hp*cfg.high*.45+noise*crackle*cfg.grit)*envelope;
  }
  const result=new Float32Array(n);
  let peak=0;
  for(let i=0;i<n;i++){
    // At frame 0 use the continuation after n; blend to beginning over fade.
    const a=i<fade?(.5-.5*Math.cos(Math.PI*i/fade)):1;
    const v=i<fade?out[i]*a+out[n+i]*(1-a):out[i];
    result[i]=v;peak=Math.max(peak,Math.abs(v));
  }
  const gain=.64/Math.max(.64,peak);
  for(let i=0;i<n;i++)result[i]*=gain;
  return result;
}
export interface StageAmbienceOutput{
  sync(active:boolean):void;
  dispose():void;
}
/** One looping source per match, no ambient playback on pause, hidden tab or end.
 * The user can turn it off separately; SFX master/volume still applies. */
export function createStageAmbience(stageId:string):StageAmbienceOutput{
  let source:AudioBufferSourceNode|undefined,gain:GainNode|undefined;
  let buffer:AudioBuffer|undefined,disposed=false;
  const stop=()=>{
    if(!source)return;
    const src=source,g=gain;source=undefined;gain=undefined;
    try{src.stop();}catch{}
    src.disconnect();g?.disconnect();
  };
  const onVisibility=()=>{if(globalThis.document?.hidden)stop();};
  globalThis.document?.addEventListener?.("visibilitychange",onVisibility);
  return {
    sync(active){
      if(disposed)return;
      if(!active||!getStageAudioEnabled()||globalThis.document?.hidden){stop();return;}
      try{
        const ctx=audioContext();
        if(ctx.state!=="running"){stop();return;}
        if(source)return;
        if(!buffer){
          const sampleRate=Math.min(24000,ctx.sampleRate);
          const pcm=makeStageAmbience(stageArt(stageId).audio,sampleRate);
          buffer=ctx.createBuffer(1,pcm.length,sampleRate);
          buffer.getChannelData(0).set(pcm);
        }
        const s=ctx.createBufferSource(),g=ctx.createGain();
        s.buffer=buffer;s.loop=true;g.gain.value=.13;
        s.connect(g).connect(bus("sfx"));s.start();source=s;gain=g;
      }catch{stop();/* audio is optional */}
    },
    dispose(){disposed=true;globalThis.document?.removeEventListener?.("visibilitychange",onVisibility);stop();buffer=undefined;},
  };
}
