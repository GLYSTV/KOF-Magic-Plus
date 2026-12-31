// F105: continuous, horizontal-only acting for the existing attack clock.
// No state, hitbox, timing, height, or physics changes.
import type { MoveDef } from "./characters";
import { motionProfile, presentationOf } from "./rosterPresentation";

const unit=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(v:number)=>{const k=unit(v);return k*k*(3-2*k);};
const mix=(a:number,b:number,k:number)=>a+(b-a)*ease(k);
export type AttackActing = { offset:number; shear:number };
export function attackActing(id:string, m:MoveDef, time:number):AttackActing {
  if(!Number.isFinite(time)||time<=0)return {offset:0,shear:0};
  const profile=motionProfile(id);
  const start=Math.max(0,m.startup),active=Math.max(.001,m.active),end=start+active;
  const recovery=Math.max(.001,m.recovery);
  const style=presentationOf(id).motion;
  const wind=-4.2*profile.lean,reach=(m.button==="kick"?10:8)*profile.lean;
  const extension=style==="heavy"?.43:style==="blade"?.32:style==="mystic"?.55:.38;
  const follow=1.8*profile.recovery;
  let offset=0;
  if(time<start) offset=mix(0,wind,time/Math.max(.001,start));
  else if(time<end){
    const hits=m.kind==="strike"?Math.max(1,Math.min(32,Math.round(m.hits??1))):1;
    const cycle=unit((time-start)/active)*hits;
    const index=Math.floor(cycle),p=cycle-index;
    const finish=index===hits-1?follow:wind;
    const begin=index===0&&start===0?0:wind;
    offset=p<extension?mix(begin,reach,p/extension):mix(reach,finish,(p-extension)/(1-extension));
  } else if(time<end+recovery) offset=mix(follow,0,(time-end)/recovery);
  return {offset,shear:-offset*.0048};
}
