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
