/**
 * Daño equilibrado: igual para todos los luchadores, en % de la vida máxima del rival.
 * Los multiplicadores (fuerza, dificultad, MAX, transformación) no lo aumentan.
 */
import type { MoveDef } from "./characters";

export const MAX_POWER_DAMAGE = 0.25;

const NORMAL: Record<string, number> = {
  jab: 0.03, crouchJab: 0.03, hook: 0.05, kick: 0.05, sweep: 0.04,
  airPunch: 0.04, airKick: 0.05, overhead: 0.06, heavyKick: 0.07, grab: 0.08,
};

export const isNormal = (m: MoveDef) => m.id in NORMAL;

/** Fracción que quita la técnica completa (todos sus impactos). */
export function totalDamage(m: MoveDef): number {
  if (m.button === "super") return MAX_POWER_DAMAGE;
  if (m.id in NORMAL) return NORMAL[m.id];
  if (m.id.startsWith("assist-")) return 0.06;
  if (m.id.startsWith("duo-")) return 0.09; // dos proyectiles: 18 % en total
  return m.cost > 0 ? 0.18 : 0.12;
}

/** Daño de un solo impacto. */
export function hitDamage(m: MoveDef, maxHp: number): number {
  return (totalDamage(m) * maxHp) / (m.hits ?? 1);
}
