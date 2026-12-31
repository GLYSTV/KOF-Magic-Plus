// F125: foot-pivot acting for grounded, ordinary strikes.
// The atlas pose, world coordinates and timing remain those of Fighter.
import type { Fighter } from "./fighter";
import { attackActing } from "./actionMotion";
import { reducedEffects } from "./comfort";
import { cinematicEnabled } from "./cinematicVisual";
export function anchoredStrike(f:Fighter):boolean {
  const m=f.move;
  return cinematicEnabled()&&!reducedEffects()&&!!m&&m.kind==="strike"&&m.motion===null&&
    m.stance==="stand"&&m.button!=="super"&&!m.grab&&f.grounded&&!f.crouching&&
    !f.ko&&!f.won&&!f.presenting&&!f.stun&&!f.flash&&!f.blocking&&!f.blockStun&&!f.parryWindow&&
    !f.defense&&!f.roll&&!f.dash&&!f.downTimer&&!f.iceLock&&!f.bromDizzy&&!f.bromCinematicPose&&!f.bromCaught&&!f.aldricCaught;
}
/** The point (0,0) at the sprite's original foot anchor is invariant.
 * Every other point keeps its exact y; the force comes from the torso. */
export function strikeShear(f:Fighter,height:number):number {
  if (!anchoredStrike(f)||!Number.isFinite(height)||height<=0)return 0;
  const a=attackActing(f.char.id,f.move!,f.moveTime);
  return Math.max(-.12,Math.min(.12,-a.offset*1.18/height));
}
