/** Original short, non-musical Foley/arcade cues.
 * Pure deterministic PCM: no recordings, network, melodies or external model.
 * The same function is used in-game and in the audible regression showcase. */
import type { MotionStyle } from "./rosterPresentation";
export type CombatCue="step"|"jump"|"land"|"dash"|"roll"|"punch"|"kick"|"power"|"guard"|"contact"|"awakening"|"resolve"|"guardBreak"|"parry"|"shield"|"riposte"|"armor"|"impactPunch"|"impactKick";
type Shape={length:number;start:number;end:number;noise:number;cutoff:number;gain:number;attack:number};
const SHAPES:Record<CombatCue,Shape>={
  step:{length:.085,start:120,end:53,noise:.44,cutoff:550,gain:.31,attack:.006},
  jump:{length:.14,start:155,end:430,noise:.54,cutoff:1900,gain:.35,attack:.009},
  land:{length:.16,start:120,end:44,noise:.52,cutoff:750,gain:.53,attack:.004},
  dash:{length:.22,start:450,end:125,noise:.80,cutoff:3000,gain:.40,attack:.014},
  roll:{length:.22,start:285,end:82,noise:.65,cutoff:1200,gain:.36,attack:.016},
  punch:{length:.115,start:320,end:105,noise:.88,cutoff:2700,gain:.38,attack:.008},
  kick:{length:.18,start:410,end:85,noise:.77,cutoff:2200,gain:.45,attack:.008},
  power:{length:.27,start:150,end:610,noise:.61,cutoff:2800,gain:.45,attack:.035},
  guard:{length:.12,start:1450,end:620,noise:.51,cutoff:3200,gain:.37,attack:.003},
  awakening:{length:.42,start:90,end:530,noise:.79,cutoff:2900,gain:.38,attack:.055},
  resolve:{length:.24,start:185,end:56,noise:.83,cutoff:1600,gain:.34,attack:.012},
  guardBreak:{length:.31,start:860,end:58,noise:.86,cutoff:2500,gain:.57,attack:.002},
  parry:{length:.17,start:2200,end:1080,noise:.32,cutoff:3900,gain:.39,attack:.002},
  shield:{length:.21,start:320,end:870,noise:.65,cutoff:1350,gain:.42,attack:.004},
  riposte:{length:.19,start:1700,end:310,noise:.64,cutoff:3100,gain:.43,attack:.002},
  armor:{length:.12,start:170,end:74,noise:.48,cutoff:800,gain:.44,attack:.003},
  impactPunch:{length:.13,start:190,end:52,noise:.74,cutoff:1700,gain:.65,attack:.001},
  impactKick:{length:.20,start:240,end:38,noise:.68,cutoff:1050,gain:.72,attack:.002},
  contact:{length:.15,start:170,end:43,noise:.55,cutoff:1100,gain:.51,attack:.003},
};
const STYLE:Record<MotionStyle,{pitch:number;length:number;cutoff:number;noise:number}> = {
  agile:{pitch:1.28,length:.83,cutoff:1.3,noise:1.06},
  balanced:{pitch:1,length:1,cutoff:1,noise:1},
  heavy:{pitch:.74,length:1.23,cutoff:.76,noise:.92},
  mystic:{pitch:1.12,length:1.13,cutoff:1.15,noise:.78},
  blade:{pitch:1.42,length:.96,cutoff:1.4,noise:1.12},
};
export const COMBAT_CUES=Object.keys(SHAPES) as CombatCue[];
export function makeCombatCue(kind:CombatCue,style:MotionStyle,sampleRate=48000):Float32Array{
  const spec=SHAPES[kind],s=STYLE[style],len=spec.length*s.length;
  const n=Math.max(2,Math.ceil(sampleRate*len)),out=new Float32Array(n);
  let seed=2166136261;
  for(const ch of kind+":"+style)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
  let lp=0,phase=0;
  const filter=1-Math.exp(-2*Math.PI*spec.cutoff*s.cutoff/sampleRate);
  const mix=Math.min(.96,spec.noise*s.noise);
  for(let i=0;i<n;i++){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;
    const noise=seed/2147483648-1;lp+=filter*(noise-lp);
    const u=i/(n-1),time=i/sampleRate;
    phase+=2*Math.PI*spec.start*s.pitch*Math.pow(spec.end/spec.start,u)/sampleRate;
    // Noise-dominant transients with sub/metal resonance, not a pitched melody.
    const tonal=Math.sin(phase)*.80+Math.sin(phase*2.07)*.20;
    const grit=kind==="dash"||kind==="punch"||kind==="kick"?(noise-lp)*.42+lp*.58:lp;
    const envelope=Math.min(1,time/spec.attack)*Math.pow(1-u,1.8)*Math.min(1,(len-time)/.004);
    out[i]=Math.max(-.8,Math.min(.8,(tonal*(1-mix)+grit*mix)*spec.gain*envelope));
  }
  out[0]=out[n-1]=0;
  return out;
}
const KEY="mba_enhanced_combat_sfx";let enabled:boolean|undefined;
export function getEnhancedSfxEnabled(){
  if(enabled!==undefined)return enabled;
  try{return enabled=globalThis.localStorage.getItem(KEY)!=="off";}catch{return enabled=true;}
}
export function setEnhancedSfxEnabled(value:boolean){
  enabled=value;try{globalThis.localStorage.setItem(KEY,value?"on":"off");}catch{}
}
