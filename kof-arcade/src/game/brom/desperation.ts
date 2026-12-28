import type { MoveDef } from "../characters";
import { MAX_POWER_DAMAGE } from "../damage";

export type BromCinematicPose = "punch" | "knee" | "hook" | "kick" | "uppercut" | "step" | "charge" | "beam" | "recover";
export interface BromDesperation {
  attacker: 0 | 1;
  dir: 1 | -1;
  move: MoveDef;
  time: number;
  hits: number;
  startX: number;
  targetX: number;
  landingX: number;
  firingX: number;
  reduction: number;
}
// Tiempo simulado, no depende del reloj, resolución ni FPS del dispositivo.
export const BROM_SEQUENCE = {
  hits: [0, .24, .49, .73, .98, 2.63] as const,
  land: 1.78,
  beamStart: 2.43,
  beamHit: 2.63,
  beamEnd: 3.08,
  end: 3.34,
} as const;
const weights = [.12, .12, .12, .12, .12, .40] as const;
export function bromSequenceDamage(maxHp: number, hit: number, fraction = MAX_POWER_DAMAGE): number {
  return fraction * maxHp * (weights[hit] ?? 0);
}
export function bromSequencePose(time: number): BromCinematicPose {
  if (time < .21) return "punch";
  if (time < .46) return "knee";
  if (time < .70) return "hook";
  if (time < .95) return "kick";
  if (time < 1.28) return "uppercut";
  if (time < BROM_SEQUENCE.land) return "step";
  if (time < BROM_SEQUENCE.beamStart) return "charge";
  if (time < BROM_SEQUENCE.beamEnd) return "beam";
  return "recover";
}
