/**
 * Daño equilibrado: igual para todos los luchadores, en % de la vida máxima del rival.
 * Los estilos y dificultad no aumentan el daño base. MAX reduce normales y especiales; ninguna técnica pasa del 20 %.
 */
import type { MoveDef } from "./characters";

export const MAX_POWER_DAMAGE = 0.20;

const NORMAL: Record<string, number> = {
  jab: 0.03, crouchJab: 0.03, crouchHeavyPunch:.05, crouchLightKick:.03, hook: 0.05, kick: 0.05, sweep: 0.04,
  airPunch: 0.04, airHeavyPunch:.06, airKick: 0.05, airHeavyKick:.07, overhead: 0.06, heavyKick: 0.07, grab: 0.08, blowback: .08, airBlowback: .08,
};

export const isNormal = (m: MoveDef) => m.id in NORMAL;

/** Fracción que quita la técnica completa (todos sus impactos). */
export function totalDamage(m: MoveDef): number {
  const base = m.button === "super" ? (m.tier==="hidden" ? .43 : m.tier==="max" ? .35 : MAX_POWER_DAMAGE) :
    m.id in NORMAL ? NORMAL[m.id] :
    m.id.startsWith("assist-") ? .06 : m.id.startsWith("duo-") ? .09 : m.cost>0 ? .18 : .12;
  // Ninguna técnica (incluidos MAX y MAX2) quita más del límite.
  return Math.min(base*(m.damageMultiplier??1), MAX_POWER_DAMAGE);
}

/** Daño de un solo impacto. */
export function hitDamage(m: MoveDef, maxHp: number): number {
  return (totalDamage(m) * maxHp) / (m.hits ?? 1);
}
