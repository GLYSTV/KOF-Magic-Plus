/** Shared, deterministic arcade mechanics. No browser or wall-clock dependency. */
import type { MoveDef } from "./characters";
import { POWER_STOCK } from "./types";

export const MAX_DAMAGE_FACTOR = .85;
export const HIDDEN_HP = .20;
export const CHARGE_SECONDS = 2;
export const GUARD_MAX = 100;
export const COMMAND_PAIR_WINDOW = .085;

export type SuperTier = "sdm" | "max" | "hidden";
export const stocksForSlot = (slot: number) => 3 + Math.max(0, Math.min(2, slot));
export const capacityForSlot = (slot: number) => stocksForSlot(slot) * POWER_STOCK;
export const hiddenReady = (hp: number, maxHp: number, maxMode: boolean, power: number) =>
  hp > 0 && hp <= maxHp * HIDDEN_HP + 1e-6 && maxMode && power >= POWER_STOCK;

/** Costs are determined at command time and saved on the move, not re-evaluated on hit. */
export function tierMove(base: MoveDef, tier: SuperTier, cost: number, cancel = false): MoveDef {
  return { ...base, cost, tier, cancelSuper: cancel,
    name: tier === "hidden" ? (base.hiddenName ?? base.name + " · MAX2") :
      tier === "max" ? base.name + " · MAX" : base.name };
}
export function guardCost(move: MoveDef) {
  return move.button === "super" ? 34 : move.motion || move.kind === "projectile" ? 21 : 12;
}
export function projectileLevel(move: MoveDef) {
  return move.tier === "hidden" ? 5 : move.tier === "max" ? 4 : move.button === "super" ? 3 : move.cost > 0 ? 2 : 1;
}
