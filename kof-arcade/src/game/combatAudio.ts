import type { ArcadeSound } from "./sound";
import type { Fighter } from "./fighter";
import { LEFT_WALL, RIGHT_WALL } from "./types";

/** Sigue el estado de cada luchador para sonar justo cuando cambia la animación. */
export function createCombatAudio(sound: ArcadeSound) {
  const prev = [0, 1].map(() => ({ id: "", hp: 0, move: null as unknown, down: 0, roll: 0, wall: false }));
  const combo = [{ n: 0, at: 0 }, { n: 0, at: 0 }];
  return (fighters: readonly Fighter[], now: number) => {
    fighters.forEach((f, i) => {
      const p = prev[i];
      const id = f.char.id;
      const wall = f.stun > 0 && (f.x <= LEFT_WALL + 4 || f.x >= RIGHT_WALL - 4);
      if (p.id === id) {
        if (f.move && f.move !== p.move) {
          if (/kick|sweep|patada/i.test(f.move.id)) sound.fx(900, 200, 0.12, "sine", 0.15);
          if (f.move.cost > 0) sound.shout(id, "spec");
          else if (Math.random() < 0.4) sound.shout(id, "atk");
        }
        if (f.hp < p.hp - 1) {
          const c = combo[1 - i];
          c.n = now - c.at < 1 ? c.n + 1 : 1;
          c.at = now;
          if (c.n >= 2) sound.fx(300 + Math.min(c.n, 5) * 160, 600 + Math.min(c.n, 5) * 200, 0.1, "square", 0.1);
          if (f.hp <= 0) sound.shout(id, "ko");
          else sound.shout(id, "hurt", 60);
        }
        if (f.downTimer > 0 && p.down <= 0) sound.sample(f.hp > 0 ? "fall" : "wall");
        if (f.roll > 0 && p.roll <= 0) sound.fx(250, 1200, 0.18, "sine", 0.14);
        if (wall && !p.wall) sound.sample("snap");
      }
      Object.assign(p, { id, hp: f.hp, move: f.move, down: f.downTimer, roll: f.roll, wall });
    });
  };
}
