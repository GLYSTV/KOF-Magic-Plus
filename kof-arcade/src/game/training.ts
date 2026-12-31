import type { Fighter } from "./fighter";
import { noCommand, type Command } from "./types";

/** Behaviour is only enabled in local training, never in competitive matches. */
export type DummyMode = "idle" | "standGuard" | "lowGuard" | "reactive" | "counter";
export const DUMMY_MODES: readonly { id: DummyMode; label: string }[] = [
  { id: "idle", label: "Inmóvil" },
  { id: "standGuard", label: "Guardia alta" },
  { id: "lowGuard", label: "Guardia baja" },
  { id: "reactive", label: "Bloqueo por altura" },
  { id: "counter", label: "Contraataca" },
];
export function dummyCommand(mode: DummyMode, self: Fighter, player: Fighter, clock: number, dt: number): Command {
  const cmd = noCommand();
  const away = self.x >= player.x ? 1 : -1;
  if(mode === "standGuard" || mode === "lowGuard" || (mode === "reactive" && player.move)) {
    cmd.moveX = away;
    cmd.down = mode === "lowGuard" || (mode === "reactive" && player.move?.level === "low");
  } else if(mode === "counter" && !self.move && !self.stun && !self.blockStun && !self.downTimer) {
    const distance = Math.abs(self.x - player.x);
    if(distance > 78) cmd.moveX = away === 1 ? -1 : 1;
    else if(Math.floor(clock / .65) !== Math.floor((clock + dt) / .65)) cmd.a = true;
  }
  return cmd;
}
export type DrillRecord = { hits: number; damage: number };
export function loadDrillRecord(id: string): DrillRecord {
  try {
    const d = JSON.parse(localStorage.getItem("mba_drill_v1_" + id) ?? "{}");
    return { hits: Number.isFinite(d.hits) ? Math.max(0, Math.floor(d.hits)) : 0,
      damage: Number.isFinite(d.damage) ? Math.max(0, d.damage) : 0 };
  } catch { return { hits: 0, damage: 0 }; }
}
export function improveDrillRecord(old: DrillRecord, hits: number, damage: number): DrillRecord {
  return { hits: Math.max(old.hits, Number.isFinite(hits) ? Math.floor(hits) : 0),
    damage: Math.max(old.damage, Number.isFinite(damage) ? Math.round(damage * 10) / 10 : 0) };
}
export function saveDrillRecord(id: string, record: DrillRecord) {
  try { localStorage.setItem("mba_drill_v1_" + id, JSON.stringify(record)); } catch {}
}
