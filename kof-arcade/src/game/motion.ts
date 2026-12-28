import type { Dir } from "./characters";

export const DOUBLE_FORWARD: Dir[] = ["D", "DF", "F", "D", "DF", "F"];
export const DOUBLE_BACK: Dir[] = ["D", "DB", "B", "D", "DB", "B"];
export type DirectionSample = { d: Dir; t: number };

/** Motions are relative to the opponent. A brief neutral release is allowed.
 * A total duration limit prevents combining old, unrelated movements. */
export function matchesMotion(hist: readonly DirectionSample[], seq: readonly Dir[], now: number, window: number): boolean {
  if (!seq.length) return false;
  let end = hist.length - 1;
  while (end >= 0 && hist[end].d === "N") end--;
  if (end < 0 || hist[end].d !== seq[seq.length - 1] || now - hist[end].t > .36) return false;
  let si = seq.length - 1;
  for (let i = end; i >= 0 && now - hist[i].t <= window; i--) {
    if (hist[i].d === seq[si] && --si < 0) return true;
  }
  return false;
}

/** Eight equal angular sectors, with a circular dead zone. */
export function joystickDirections(dx: number, dy: number, radius: number) {
  if (Math.hypot(dx, dy) < radius * .22) return {left:false,right:false,up:false,down:false};
  const sector = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
  return {
    left: sector >= 3 && sector <= 5,
    right: sector === 0 || sector === 1 || sector === 7,
    up: sector >= 5 && sector <= 7,
    down: sector >= 1 && sector <= 3,
  };
}

/** Six / twelve successive sectors along one rotation. Neutral samples are
 * ignored only within the total time window; reversal breaks the sequence. */
const RING: Dir[] = ["F","DF","D","DB","B","UB","U","UF"];
export function rotationCount(hist: readonly DirectionSample[], now: number, window: number): number {
  let prev=-1, sign=0, count=0, previousTime=now;
  for(let i=hist.length-1;i>=0;i--){
    const h=hist[i];
    if(now-h.t>window || previousTime-h.t>.34) break;
    if(h.d==="N") continue;
    const at=RING.indexOf(h.d);
    if(at<0) break;
    if(prev<0){ if(now-h.t>.36) break; prev=at; previousTime=h.t; count=1; continue; }
    const delta=(prev-at+8)%8;
    if(delta!==1 && delta!==7) break;
    const step=delta===1?1:-1;
    if(sign && sign!==step) break;
    sign=step; count++; prev=at; previousTime=h.t;
  }
  return count;
}
export const matchesRotation=(hist:readonly DirectionSample[],now:number,rotation:360|720)=>
  rotationCount(hist,now,rotation===360?1.15:2.25)>=(rotation===360?6:12);
