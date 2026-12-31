// F127 — deterministic original non-musical sound design; filtered noise,
// resonant transients and a fading sub sweep. No samples or music are fetched.
import type { Element } from "./elements";
import type { MotionStyle } from "./rosterPresentation";
type Profile={duration:number;low:number;high:number;cutoff:number;grit:number;flutter:number;brightness:number};
export const AWAKENING_PROFILES:Record<Element,Profile>={
  fuego:{duration:.83,low:88,high:42,cutoff:1050,grit:.82,flutter:17,brightness:.62},
  hielo:{duration:.83,low:180,high:790,cutoff:4200,grit:.57,flutter:9,brightness:.92},
  rayo:{duration:.65,low:370,high:68,cutoff:3600,grit:.86,flutter:43,brightness:.92},
  sombra:{duration:.90,low:68,high:34,cutoff:490,grit:.69,flutter:7,brightness:.32},
  hojas:{duration:.78,low:165,high:82,cutoff:2300,grit:.89,flutter:12,brightness:.58},
  luz:{duration:.86,low:260,high:680,cutoff:2800,grit:.50,flutter:10,brightness:.83},
  viento:{duration:.74,low:105,high:275,cutoff:1700,grit:.96,flutter:6,brightness:.75},
  metal:{duration:.70,low:190,high:62,cutoff:3900,grit:.76,flutter:31,brightness:.89},
  arcano:{duration:.88,low:123,high:460,cutoff:1600,grit:.71,flutter:21,brightness:.63},
};
const STYLES:Record<MotionStyle,{pitch:number;stretch:number}>={agile:{pitch:1.18,stretch:.90},balanced:{pitch:1,stretch:1},heavy:{pitch:.73,stretch:1.10},mystic:{pitch:1.08,stretch:1.06},blade:{pitch:1.23,stretch:.95}};
export function makeElementAwakening(el:Element,style:MotionStyle,rate=48000):Float32Array{
  const p=AWAKENING_PROFILES[el],s=STYLES[style],len=p.duration*s.stretch;
  const n=Math.max(2,Math.round(rate*len)),out=new Float32Array(n);
  let seed=2166136261;for(const ch of "mba-awakening:"+el+style)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
  let lp=0,slow=0,phase=0;
  const beta=1-Math.exp(-2*Math.PI*p.cutoff/rate),gamma=1-Math.exp(-2*Math.PI*160/rate);
  for(let i=0;i<n;i++){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;
    const noise=seed/2147483648-1,u=i/(n-1),t=i/rate;
    lp+=beta*(noise-lp);slow+=gamma*(lp-slow);
    phase+=2*Math.PI*p.low*s.pitch*Math.pow(p.high/p.low,u)/rate;
    const fill=Math.min(1,u/.19),tail=Math.pow(1-u,1.48);
    const envelope=fill*tail*Math.min(1,(len-t)/.018);
    const flutter=.65+.35*Math.sin(t*Math.PI*2*p.flutter+u*3);
    const texture=(lp-slow)*p.brightness+slow*(1-p.brightness);
    const resonant=Math.sin(phase)*.64+Math.sin(phase*2.71)*.24+Math.sin(phase*4.17)*.12;
    const smack=Math.exp(-Math.pow((u-.26)/.075,2))*(lp*.5+Math.sin(phase*.51)*.22);
    out[i]=Math.max(-.75,Math.min(.75,(texture*p.grit*flutter+resonant*(1-p.grit)+smack)*envelope*.69));
  }
  out[0]=out[n-1]=0;return out;
}
