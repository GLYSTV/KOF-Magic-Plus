// F118: secondary articulation driven only by the existing move clock.
// Body/legs/head are untouched; wrist, free hand and cloth follow the attack.
import type { Fighter } from "./fighter";
import type { Pose } from "./pose";
import type { MoveDef } from "./characters";

export type BossActing={wrist:number;cape:number;brace:number};
const ZERO:BossActing=Object.freeze({wrist:0,cape:0,brace:0});
const ease=(v:number)=>{const k=Math.max(0,Math.min(1,v));return k*k*(3-2*k);};
const blend=(a:number,b:number,k:number)=>a+(b-a)*ease(k);

export function bossAttackArt(id:string,m:MoveDef,t:number):BossActing{
  if(!Number.isFinite(t)||t<=0)return ZERO;
  const startup=Math.max(0,m.startup),active=Math.max(.001,m.active),recovery=Math.max(.001,m.recovery);
  const end=startup+active,duration=end+recovery;
  if(t>=duration)return ZERO;
  const style=id==="abaddon"?1:id==="abaddon_ascendido"?.85:1.12;
  // Keep the held weapon distinct from a projectile/grab/kick: no new strike indication.
  const thrust=m.kind==="projectile"?.10:m.grab?.04:m.button==="kick"?.08:m.id==="guadana"?.24:.20;
  const wind=-thrust*.65,follow=thrust*.32;
  let angle=0,flow=0;
  if(t<startup){
    const p=ease(t/Math.max(.001,startup));angle=wind*p;flow=-.6*p;
  }else if(t<end){
    const n=m.kind==="strike"?Math.max(1,Math.min(24,Math.round(m.hits??1))):1;
    const pos=(t-startup)/active*n,idx=Math.floor(pos),phase=pos-idx;
    const start=idx===0&&startup===0?0:wind;
    const stop=idx===n-1?follow:wind;
    angle=phase<.4?blend(start,thrust,phase/.4):blend(thrust,stop,(phase-.4)/.6);
    flow=blend(-.6,1,(t-startup)/active);
  }else{
    const p=(t-end)/recovery;
    const settled=ease(p);
    // A short, damped recoil gives the existing attack a readable follow-through.
    // It is purely decorative: the move clock, hit windows and Fighter pose stay untouched.
    const recoil=Math.sin(Math.PI*p)*Math.sin(Math.PI*p*2)*.12;
    angle=follow*(1-settled)-recoil;
    flow=(1-settled)+Math.sin(Math.PI*p)*.12;
  }
  // F171: cloth reacts to the movement family, not as a constant flap.
  // Projectile/grab actions stay restrained; physical kicks carry a little more follow-through.
  const clothScale=m.kind==="projectile"?.72:m.grab?.58:m.button==="kick"?1.08:1;
  return {wrist:angle*style,cape:flow*4.8*style*clothScale,brace:angle*.48*(m.grab?0:1)};
}
type F=Pick<Fighter,"char"|"move"|"moveTime"|"ko"|"won"|"stun"|"blocking"|"blockStun"|"downTimer"|"roll"|"bromCaught"|"aldricCaught"|"iceLock"|"bromCinematicPose"|"presenting">;
export function bossCombatActing(f:F,enabled:boolean):BossActing{
  if(!enabled||!f.char.boss||!f.move||f.ko||f.won||f.stun>0||f.blocking||f.blockStun>0||f.downTimer>0||f.roll>0||f.bromCaught||f.aldricCaught||f.iceLock||f.bromCinematicPose||f.presenting)return ZERO;
  return bossAttackArt(f.char.id,f.move,f.moveTime);
}
/** Only the free arm is changed in the render copy, never in Fighter.pose. */
export function bossActingPose(pose:Pose,a:BossActing):Pose{
  if(!a.brace&&!a.wrist)return pose;
  // F170: the rear elbow and forearm counter-rotate with the wrist follow-through.
  // Small angular offsets improve the silhouette without changing the authored pose.
  const counter=a.wrist*.12;
  const fold=Math.abs(a.wrist)*.08;
  return {...pose,bArm:[pose.bArm[0]-a.brace*.5-counter,pose.bArm[1]+a.brace+fold]};
}
