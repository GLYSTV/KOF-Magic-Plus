import type { MoveDef } from "../characters";
import { MAX_POWER_DAMAGE } from "../damage";

export type BromStrikePose = "punch" | "knee" | "hook" | "kick" | "uppercut";
export type BromCinematicPose = BromStrikePose | "windup" | "step" | "charge" | "beam" | "recover";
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
// Veinticinco golpes físicos, cada uno con su propia pose y tiempo de contacto.
// La descarga es el impacto 26; no cambia el daño total de cada nivel.
export const BROM_STRIKES: readonly BromStrikePose[] = [
  "punch","knee","hook","kick","punch",
  "hook","punch","knee","kick","hook",
  "punch","kick","hook","knee","punch",
  "kick","punch","hook","knee","kick",
  "uppercut","punch","knee","hook","kick",
];
const interval=.20;
const beamHit=6.65;
/** Mayor peso en el remate, sin aumentar el daño total de cada nivel. */
export const BROM_BEAM_WEIGHT=.60;
export const BROM_SEQUENCE = {
  physicalHits: BROM_STRIKES.length,
  hits: [...BROM_STRIKES.map((_,i)=>i*interval),beamHit],
  launch:20*interval,
  lastStrike:24*interval,
  land:5.44,
  beamStart:6.40,
  beamHit,
  beamEnd:8.06,
  end:8.34,
} as const;
export function bromSequenceDamage(maxHp: number, hit: number, fraction = MAX_POWER_DAMAGE): number {
  const weight=hit<0?0:hit<BROM_STRIKES.length?(1-BROM_BEAM_WEIGHT)/BROM_STRIKES.length:hit===BROM_STRIKES.length?BROM_BEAM_WEIGHT:0;
  return fraction * maxHp * weight;
}
export function bromStrikeIndex(time:number):number {
  return Math.max(0,Math.min(BROM_STRIKES.length-1,Math.floor((time+1e-7)/interval)));
}
export function bromStrikeGap(p:BromStrikePose):number {
  return p==="knee"?64:p==="uppercut"?70:p==="hook"?76:p==="kick"?91:85;
}
export function bromSequencePose(time: number): BromCinematicPose {
  if (time < BROM_SEQUENCE.lastStrike+.12) {
    const i=bromStrikeIndex(time);
    // Repliega las extremidades antes de cada golpe; el fotograma de impacto
    // aparece exactamente cuando el motor incrementa el contador.
    const local=time-BROM_SEQUENCE.hits[i];
    return local < .115 || i===BROM_STRIKES.length-1 ? BROM_STRIKES[i] : "windup";
  }
  if (time < BROM_SEQUENCE.land) return "step";
  if (time < BROM_SEQUENCE.beamStart) return "charge";
  if (time < BROM_SEQUENCE.beamEnd) return "beam";
  return "recover";
}
