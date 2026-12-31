// F107. Renderer only: never imports or adjusts the simulation, input or network.
import { visualScale, type VisualProfile } from "./animeVisual";

const KEY="mba_adaptive_resolution";
let preference:boolean|undefined;
export function adaptiveResolutionEnabled(touch:boolean){
  if(preference!==undefined)return preference;
  try{const saved=localStorage.getItem(KEY);if(saved==="on"||saved==="off")return preference=saved==="on";}catch{}
  return touch;
}
export function setAdaptiveResolutionEnabled(value:boolean){preference=value;try{localStorage.setItem(KEY,value?"on":"off");}catch{}}
const LEVELS=[1,1.5,2,3,4] as const;
export type ResolutionReading={scale:number;fps:number;ceiling:number;adaptive:boolean};
export class AdaptiveResolution{
  private level=0;
  private ceiling=0;
  private auto=false;
  private elapsed=0;
  private count=0;
  private slow=0;
  private fast=0;
  private fps=0;
  private ready=false;
  configure(profile:VisualProfile,touch:boolean,enabled:boolean){
    const next=LEVELS.indexOf(visualScale(profile,touch) as typeof LEVELS[number]);
    const ceiling=Math.max(0,next);
    if(!this.ready||ceiling!==this.ceiling||enabled!==this.auto){
      this.ready=true;this.ceiling=ceiling;this.auto=enabled;
      this.level=ceiling;this.resetSamples();this.fps=0;
    }
    return this.reading;
  }
  resetSamples(){this.elapsed=0;this.count=0;this.slow=0;this.fast=0;}
  sample(ms:number,active=true){
    // Background tab, pause and loading not used to calibrate. No huge deltas.
    if(!active||!Number.isFinite(ms)||ms<=0||ms>220){this.resetSamples();return this.reading;}
    this.elapsed+=ms;this.count++;
    if(this.elapsed<1000)return this.reading;
    this.fps=Math.round(this.count*1000/this.elapsed);
    this.elapsed=0;this.count=0;
    if(this.auto){
      if(this.fps<45){this.slow++;this.fast=0;}
      else if(this.fps>=55){this.fast++;this.slow=0;}
      else{this.fast=0;this.slow=0;}
      if(this.slow>=2&&this.level>0){this.level--;this.slow=0;this.fast=0;}
      if(this.fast>=8&&this.level<this.ceiling){this.level++;this.slow=0;this.fast=0;}
    }
    return this.reading;
  }
  get reading():ResolutionReading{return {scale:LEVELS[this.level],fps:this.fps,ceiling:LEVELS[this.ceiling],adaptive:this.auto};}
}
