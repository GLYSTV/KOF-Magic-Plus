// F122: phase locked to the real world position. No simulation fields written,
// no wall clock, and backwards movement traverses the same cycle backwards.
import type { Fighter } from "./fighter";
import { motionProfile } from "./rosterPresentation";
export function gaitPhase(f: Pick<Fighter,"x"|"facing"|"char">):number {
  const cycle=motionProfile(f.char.id).stride*2;
  const step=f.x*f.facing/cycle;
  return step-Math.floor(step);
}
export function gaitFrame(f:Pick<Fighter,"x"|"facing"|"char">,frames:number):number {
  return Math.min(frames-1,Math.floor(gaitPhase(f)*frames));
}
