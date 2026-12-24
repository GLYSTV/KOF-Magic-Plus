/** Estilo propio de cada luchador: golpes normales y técnicas. Los súper no se tocan. */
import type { CharacterDef, MoveDef, ProjectileDef } from "./characters";

interface Style {
  /** Cambios a los golpes normales, por id (jab, hook, kick, heavyKick, sweep...). */
  normals?: CharacterDef["normals"];
  /** Cambios a las 4 técnicas, en orden. */
  specials?: Array<Partial<MoveDef>>;
}

const shot = (shape: ProjectileDef["shape"], speed: number, y: number, w: number, h: number, core: string, glow: string): Partial<MoveDef> => ({
  kind: "projectile", box: undefined, hits: undefined, lunge: undefined, rise: undefined, launch: undefined, grab: false, unblockable: false,
  active: 0.06, projectile: { shape, speed, y, w, h, core, glow, life: 1.9 },
});
const strike = (p: Partial<MoveDef>): Partial<MoveDef> => ({
  kind: "strike", projectile: undefined, hits: undefined, lunge: undefined, rise: undefined, launch: undefined,
  grab: false, unblockable: false, invuln: false, knockdown: false, level: undefined, ...p,
});

const STYLES: Record<string, Style> = {
  // Físico pesado: lento, golpea muy fuerte y agarra.
  "Brom": {
    normals: {
      jab: { damage: 6, knockback: 110 },
      hook: { name: "Codazo", damage: 12, knockback: 210 },
      heavyKick: { name: "Rodillazo", damage: 16, box: { xo: 10, yt: 96, w: 58, h: 52 } },
    },
    specials: [{}, {}, {}, strike({ name: "Quebrantahuesos", grab: true, unblockable: true, knockdown: true, startup: 0.14, active: 0.1, recovery: 0.6, damage: 28, knockback: 320, box: { xo: 0, yt: 110, w: 78, h: 90 } })],
  },
  // Física ágil: muchos golpes rápidos y engaños.
  "Kunoichi Serena": {
    normals: {
      jab: { startup: 0.025, recovery: 0.06, damage: 3 },
      kick: { startup: 0.05, recovery: 0.14, damage: 6 },
      sweep: { startup: 0.07, lunge: 260 },
    },
    specials: [
      { ...shot("kunai", 820, 82, 30, 10, "#ffffff", "#f43f5e"), startup: 0.07, recovery: 0.2, damage: 7 },
      strike({ startup: 0.06, active: 0.3, recovery: 0.34, damage: 5, hits: 3, rise: -470, launch: -380, knockdown: true, box: { xo: 0, yt: 140, w: 72, h: 120 } }),
      strike({ startup: 0.1, active: 0.48, recovery: 0.3, damage: 3, hits: 6, lunge: 190, hitstun: 0.18, box: { xo: 8, yt: 108, w: 76, h: 72 } }),
      { ...strike({ startup: 0.18, active: 0.14, damage: 22, knockdown: true, invuln: true }), kind: "warp" },
    ],
  },
  // Maga de fuego: controla la distancia.
  "Lyra": {
    specials: [
      { ...shot("fire", 520, 74, 46, 32, "#fff7d6", "#f97316"), startup: 0.14, damage: 10 },
      strike({ startup: 0.09, active: 0.2, recovery: 0.4, damage: 14, rise: -430, launch: -460, knockdown: true, invuln: true, box: { xo: 4, yt: 150, w: 62, h: 140 } }),
      strike({ startup: 0.2, active: 0.36, recovery: 0.42, damage: 5, hits: 3, knockback: 190, knockdown: true, box: { xo: -90, yt: 130, w: 180, h: 130 } }),
      { ...shot("fire", 280, 105, 110, 60, "#fde68a", "#dc2626"), startup: 0.3, damage: 22, level: "overhead", knockdown: true },
    ],
  },
  // Maga de hielo: deja al rival congelado para rematar.
  "Reina del Hielo": {
    specials: [
      { ...shot("kunai", 700, 78, 46, 10, "#ffffff", "#7dd3fc"), startup: 0.1, damage: 7, hitstun: 0.4 },
      strike({ startup: 0.12, active: 0.14, recovery: 0.4, damage: 8, hitstun: 0.8, knockback: 10, box: { xo: 6, yt: 115, w: 74, h: 70 } }),
      strike({ startup: 0.14, active: 0.26, recovery: 0.45, damage: 15, launch: -500, knockdown: true, box: { xo: 30, yt: 170, w: 80, h: 170 } }),
      { ...shot("wave", 360, 18, 120, 34, "#f0f9ff", "#38bdf8"), startup: 0.26, damage: 18, level: "low", hitstun: 0.75 },
    ],
  },
  // Mixto: conserva sus técnicas de rayo y gana tajos de espada largos.
  "Rey Aldric": {
    normals: {
      hook: { name: "Tajo", damage: 10, box: { xo: 14, yt: 118, w: 70, h: 40 } },
      heavyKick: { name: "Tajo descendente", damage: 14, box: { xo: 14, yt: 130, w: 82, h: 80 } },
    },
  },
};

export function applyStyle(c: CharacterDef): CharacterDef {
  const s = STYLES[c.name];
  if (!s) return c;
  return { ...c, normals: s.normals, specials: c.specials.map((m, i) => ({ ...m, ...s.specials?.[i] })) };
}
