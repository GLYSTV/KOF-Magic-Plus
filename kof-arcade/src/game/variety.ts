/** Da identidad propia a las técnicas y definitivos de cada luchador. */
import type { CharacterDef, MoveDef } from "./characters";

type Mod = (m: MoveDef) => Partial<MoveDef>;
const n = Math.round;
const shot = (m: MoveDef, p: Partial<NonNullable<MoveDef["projectile"]>>) => ({ ...m.projectile!, ...p });
const hitPose = (fArm: [number, number], lean: number, fLeg?: [number, number]): MoveDef["pose"] => ({
  windup: { fArm: [-fArm[0] / 3, fArm[1]], lean: -lean / 2 },
  hit: fLeg ? { fArm, lean, fLeg } : { fArm, lean },
});

/** Tres versiones por cada tipo de técnica. */
const FLAVORS: Record<string, Mod[]> = {
  projectile: [
    (m) => ({ startup: 0.09, recovery: 0.28, damage: n(m.damage * 0.8), projectile: shot(m, { speed: 720, w: 34, h: 16, shape: "kunai" }), pose: hitPose([1.6, 1.6], 0.15) }),
    (m) => ({ startup: 0.28, recovery: 0.45, damage: n(m.damage * 1.4), knockdown: true, projectile: shot(m, { speed: 260, w: 74, h: 74, life: 2.8, shape: "bigorb" }), pose: hitPose([2.4, 2.6], -0.1) }),
    (m) => ({ level: "low", projectile: shot(m, { speed: 400, y: 20, w: 62, h: 30, shape: "wave" }), pose: hitPose([0.7, 0.9], 0.45) }),
  ],
  rise: [
    () => ({}),
    (m) => ({ startup: 0.07, damage: n(m.damage * 0.55), hits: 3, active: 0.3, rise: -520, pose: hitPose([3.0, 3.1], 0.05) }),
    (m) => ({ startup: 0.2, damage: n(m.damage * 1.35), invuln: false, launch: -560, rise: -260, box: { xo: 0, yt: 170, w: 104, h: 170 }, pose: hitPose([2.5, 2.9], 0.35) }),
  ],
  dash: [
    () => ({}),
    (m) => ({ level: "low", lunge: 640, damage: n(m.damage * 0.9), box: { xo: 6, yt: 30, w: 86, h: 30 }, pose: hitPose([0.8, 1.2], 0.5, [1.5, 1.6]) }),
    (m) => ({ level: "overhead", startup: 0.24, rise: -520, lunge: 380, damage: n(m.damage * 1.2), box: { xo: 6, yt: 130, w: 78, h: 110 }, pose: hitPose([2.0, 2.4], 0.4) }),
  ],
  multi: [
    () => ({}),
    (m) => ({ hits: 6, active: 0.54, damage: n(m.damage * 0.7), lunge: 60, pose: hitPose([1.5, 1.5], 0.1) }),
    (m) => ({ hits: 2, active: 0.24, damage: n(m.damage * 2), startup: 0.18, knockback: 230, knockdown: true, box: { xo: -10, yt: 130, w: 110, h: 100 }, pose: hitPose([2.3, 2.7], 0.3) }),
  ],
};

function kindOf(m: MoveDef): string | null {
  if (m.kind === "projectile") return "projectile";
  if (m.rise !== undefined) return "rise";
  if (m.hits) return "multi";
  if (m.lunge !== undefined) return "dash";
  return null;
}

/** Ocho definitivos distintos. Cada uno parte del daño y coste originales. */
function ultimateStyle(u: MoveDef, style: number, glow: string): MoveDef {
  const total = u.cost >= 300 ? 42 : 46;
  const base: MoveDef = {
    ...u, kind: "strike", projectile: undefined, hits: undefined, lunge: undefined, rise: undefined, launch: undefined,
    level: undefined, grab: false, unblockable: false, knockdown: true, invuln: true,
    startup: 0.4, active: 0.2, recovery: 0.7, damage: total, knockback: 240,
  };
  const orb = { speed: 380, y: 80, w: 120, h: 120, core: "#ffffff", glow, shape: "bigorb" as const, life: 2.6 };
  const styles: Array<Partial<MoveDef>> = [
    // Ráfaga de golpes
    { hits: 8, active: 0.85, damage: n(total / 7), lunge: 240, knockback: 40, knockdown: false, box: { xo: -20, yt: 140, w: 170, h: 140 }, pose: hitPose([1.6, 1.65], 0.25) },
    // Esfera gigante y lenta
    { kind: "projectile", box: undefined, startup: 0.55, active: 0.06, projectile: { ...orb, speed: 240, w: 180, h: 180, life: 3.6 }, pose: hitPose([2.8, 3.0], -0.15) },
    // Onda relámpago
    { kind: "projectile", box: undefined, startup: 0.2, active: 0.06, damage: total - 6, projectile: { ...orb, speed: 820, w: 220, h: 46, shape: "wave" }, pose: hitPose([1.7, 1.7], 0.3) },
    // Terremoto: hay que bloquearlo agachado
    { kind: "projectile", box: undefined, active: 0.06, level: "low", projectile: { ...orb, y: 24, speed: 470, w: 230, h: 52, shape: "quake" }, pose: hitPose([0.6, 0.8], 0.55) },
    // Asalto por teletransporte
    { kind: "warp", startup: 0.34, hits: 5, active: 0.5, damage: n(total / 5), knockback: 50, box: { xo: -10, yt: 130, w: 130, h: 130 }, pose: hitPose([2.0, 2.3], 0.35) },
    // Agarre definitivo: imbloqueable
    { grab: true, unblockable: true, startup: 0.22, active: 0.45, lunge: 520, damage: total + 4, box: { xo: 0, yt: 115, w: 74, h: 90 }, pose: hitPose([1.6, 1.8], 0.4) },
    // Explosión alrededor del luchador
    { startup: 0.3, active: 0.25, damage: total - 4, knockback: 360, box: { xo: -190, yt: 210, w: 380, h: 210 }, pose: hitPose([3.0, 3.1], -0.05) },
    // Pilar ascendente
    { startup: 0.18, active: 0.5, hits: 4, damage: n(total / 4), rise: -640, launch: -500, lunge: 190, knockback: 50, box: { xo: -5, yt: 185, w: 105, h: 185 }, pose: hitPose([2.9, 3.1], 0.1) },
  ];
  return { ...base, ...styles[style % styles.length] };
}

/** Iguala el daño total de los definitivos; los difíciles de esquivar pegan menos. */
function balance(u: MoveDef, total: number): MoveDef {
  const hard = u.grab || (u.box !== undefined && u.box.w >= 300);
  return { ...u, damage: n((hard ? total * 0.82 : total) / (u.hits ?? 1)) };
}

function balanced(c: CharacterDef): CharacterDef {
  return { ...c, super: balance(c.super, 44), desperation: balance(c.desperation, 40) };
}

export function diversify(c: CharacterDef, index: number): CharacterDef {
  // Rey Aldric y Brom ya tienen técnicas propias.
  if (index < 2) return balanced(c);
  const specials = c.specials.map((m, slot) => {
    const kind = kindOf(m);
    if (!kind) return m;
    return { ...m, ...FLAVORS[kind][(index + slot) % 3](m) };
  });
  const style = index - 2;
  return balanced({
    ...c,
    specials,
    blurb: specials.slice(0, 2).map((m) => m.name).join(" y ") + ".",
    super: ultimateStyle(c.super, style, c.palette.glow),
    desperation: ultimateStyle(c.desperation, style, c.palette.glow),
  });
}
