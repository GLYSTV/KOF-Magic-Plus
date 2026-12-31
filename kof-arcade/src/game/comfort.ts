// Presentation preferences only. No timing, hitbox, damage or network dependency.
const KEY="mba_comfort_effects";
let reduced:boolean|undefined;
export function reducedEffects():boolean{
 if(reduced!==undefined)return reduced;
 try{const value=localStorage.getItem(KEY);if(value==="on"||value==="off")return reduced=value==="on";}catch{}
 return reduced=!!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
export function setReducedEffects(value:boolean){reduced=value;try{localStorage.setItem(KEY,value?"on":"off");}catch{}}
