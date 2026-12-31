// Visual strike posture: no simulation, hitbox, or timing mutation.
import type { Fighter } from './fighter';
import { cinematicEnabled } from './cinematicVisual';
import { reducedEffects } from './comfort';

const clamp = (n:number) => Math.max(0, Math.min(1,n));
export function anchoredStrike(f:Fighter):boolean {
  const m=f.move;
  if (!cinematicEnabled() || reducedEffects() || !m || !f.grounded || f.ko || f.won || f.presenting || f.downTimer>0 || f.roll>0 || f.stun>0 || f.iceLock>0 || f.bromDizzy || f.bromCaught || f.aldricCaught || f.bromCinematicPose || f.bromCounterTime>0 || f.blocking || f.blockStun>0 || f.defense || m.button==='super' || m.motion) return false;
  return f.moveTime>=0 && f.moveTime<m.startup+m.active;
}
export function strikeShear(f:Fighter,height:number):number {
  if(!anchoredStrike(f) || !f.move || height<=0)return 0;
  const m=f.move, t=f.moveTime;
  const q=t<m.startup ? .45*clamp(t/Math.max(.001,m.startup)) : .45+.55*clamp((t-m.startup)/Math.max(.001,m.active));
  const low=m.stance==='crouch'?.72:1;
  return -Math.min(.13,18/height)*low*Math.sin(Math.PI*q);
}
