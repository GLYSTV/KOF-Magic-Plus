import { DESPERATION_COST } from "./types";
import type { Pose } from "./pose";

export type Stance = "stand" | "crouch" | "air";
export type Btn = "punch" | "kick" | "super";
export type Dir = "N" | "D" | "F" | "B" | "DF" | "DB";

export interface BoxDef {
  xo: number;
  yt: number;
  w: number;
  h: number;
}

export interface ProjectileDef {
  speed: number;
  y: number;
  w: number;
  h: number;
  core: string;
  glow: string;
  shape: "orb" | "wave" | "fire" | "kunai" | "bigorb";
  life: number;
}

export interface MoveDef {
  id: string;
  name: string;
  kind: "strike" | "projectile" | "warp";
  button: Btn;
  stance: Stance;
  motion: Dir[] | null;
  window?: number;
  charge?: boolean;
  cost: number;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  hitstun: number;
  blockstun: number;
  knockback: number;
  energy: number;
  hits?: number;
  box?: BoxDef;
  launch?: number;
  rise?: number;
  /** Command throw: only hits grounded rivals and cannot be blocked. */
  grab?: boolean;
  unblockable?: boolean;
  /** "low" must be blocked crouching, "overhead" must be blocked standing. */
  level?: "low" | "overhead";
  knockdown?: boolean;
  lunge?: number;
  invuln?: boolean;
  projectile?: ProjectileDef;
  pose: { windup?: Partial<Pose>; hit?: Partial<Pose> };
}

export interface Palette {
  skin: string;
  hair: string;
  main: string;
  second: string;
  trim: string;
  cape: string;
  boot: string;
  eye: string;
  glow: string;
}

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  blurb: string;
  speed: number;
  power: number;
  build: number;
  palette: Palette;
  head: "crown" | "helm" | "hood" | "long" | "ponytail" | "headband";
  weapon: "sword" | "hammer" | "staff" | "kunai" | "none";
  cape: boolean;
  scarf: boolean;
  maxHp?: number;
  boss?: boolean;
  specials: MoveDef[];
  super: MoveDef;
  desperation: MoveDef;
}

const QCF = ["D", "DF", "F"] as Dir[];
const QCB = ["D", "DB", "B"] as Dir[];
const DP = ["F", "D", "DF"] as Dir[];
const DOUBLE_QCF = ["D", "DF", "F", "D", "DF", "F"] as Dir[];
const DOUBLE_QCB = ["D", "DB", "B", "D", "DB", "B"] as Dir[];

/* ----------------------------- Movimientos normales ----------------------------- */

export const NORMALS: Record<
  "jab" | "hook" | "kick" | "heavyKick" | "crouchJab" | "sweep" | "airPunch" | "airKick" | "overhead" | "grab",
  MoveDef
> = {
  jab: {
    id: "jab", name: "Directo", kind: "strike", button: "punch", stance: "stand", motion: null,
    cost: 0, startup: 0.04, active: 0.06, recovery: 0.1, damage: 4, hitstun: 0.16, blockstun: 0.08,
    knockback: 60, energy: 5, box: { xo: 12, yt: 118, w: 44, h: 28 },
    pose: { windup: { fArm: [0.6, 2.6] }, hit: { fArm: [1.55, 1.6] } },
  },
  hook: {
    id: "hook", name: "Gancho", kind: "strike", button: "punch", stance: "stand", motion: null,
    cost: 0, startup: 0.08, active: 0.08, recovery: 0.2, damage: 8, hitstun: 0.28, blockstun: 0.14,
    knockback: 150, energy: 8, box: { xo: 14, yt: 116, w: 52, h: 34 },
    pose: { windup: { fArm: [-0.3, 2.4], lean: -0.1 }, hit: { fArm: [1.7, 1.8], lean: 0.2 } },
  },
  kick: {
    id: "kick", name: "Patada", kind: "strike", button: "kick", stance: "stand", motion: null,
    cost: 0, startup: 0.08, active: 0.08, recovery: 0.2, damage: 8, hitstun: 0.28, blockstun: 0.15,
    knockback: 170, energy: 8, box: { xo: 14, yt: 72, w: 70, h: 32 },
    pose: { windup: { fLeg: [0.95, 0.5] }, hit: { fLeg: [1.35, 1.45] } },
  },
  heavyKick: {
    id: "heavyKick", name: "Patada alta", kind: "strike", button: "kick", stance: "stand", motion: null,
    cost: 0, startup: 0.12, active: 0.1, recovery: 0.3, damage: 12, hitstun: 0.36, blockstun: 0.2,
    knockback: 260, energy: 12, knockdown: true, box: { xo: 16, yt: 70, w: 80, h: 36 },
    pose: { windup: { fLeg: [0.95, 0.5], lean: -0.15 }, hit: { fLeg: [1.5, 1.6], lean: 0.25 } },
  },
  crouchJab: {
    id: "crouchJab", name: "Directo bajo", kind: "strike", button: "punch", stance: "crouch", motion: null,
    cost: 0, startup: 0.05, active: 0.06, recovery: 0.12, damage: 4, hitstun: 0.16, blockstun: 0.08,
    knockback: 40, energy: 5, box: { xo: 12, yt: 68, w: 44, h: 26 },
    pose: { windup: { fArm: [0.8, 2.2] }, hit: { fArm: [1.4, 1.5] } },
  },
  sweep: {
    id: "sweep", name: "Barrido", kind: "strike", button: "kick", stance: "crouch", motion: null,
    cost: 0, startup: 0.1, active: 0.1, recovery: 0.3, damage: 6, hitstun: 0.3, blockstun: 0.18,
    knockback: 120, energy: 8, knockdown: true, level: "low", box: { xo: 8, yt: 24, w: 84, h: 24 },
    pose: { windup: { lean: -0.1 }, hit: { lean: 0.3, fLeg: [1.45, 1.5] } },
  },
  airPunch: {
    id: "airPunch", name: "Golpe aéreo", kind: "strike", button: "punch", stance: "air", motion: null,
    cost: 0, startup: 0.06, active: 0.14, recovery: 0.1, damage: 6, hitstun: 0.22, blockstun: 0.12,
    knockback: 80, energy: 6, box: { xo: 4, yt: 96, w: 46, h: 40 },
    pose: { windup: { fArm: [2.4, 2.8] }, hit: { fArm: [1.7, 1.7] } },
  },
  airKick: {
    id: "airKick", name: "Patada aérea", kind: "strike", button: "kick", stance: "air", motion: null,
    cost: 0, startup: 0.07, active: 0.16, recovery: 0.1, damage: 8, hitstun: 0.26, blockstun: 0.14,
    knockback: 140, energy: 8, box: { xo: 6, yt: 70, w: 56, h: 36 },
    pose: { windup: { fLeg: [0.9, 1.9] }, hit: { fLeg: [1.3, 1.4], bLeg: [0.8, 0.9] } },
  },
  overhead: {
    id: "overhead", name: "Golpe Descendente", kind: "strike", button: "punch", stance: "stand", motion: null,
    cost: 0, startup: 0.2, active: 0.08, recovery: 0.3, damage: 10, hitstun: 0.32, blockstun: 0.2,
    knockback: 140, energy: 9, level: "overhead", box: { xo: 12, yt: 140, w: 50, h: 60 },
    pose: { windup: { fArm: [2.9, 3.1], lean: -0.1 }, hit: { fArm: [1.9, 2.0], lean: 0.3 } },
  },
  grab: {
    id: "grab", name: "Agarre", kind: "strike", button: "punch", stance: "stand", motion: null,
    cost: 0, startup: 0.1, active: 0.06, recovery: 0.45, damage: 14, hitstun: 0.5, blockstun: 0,
    knockback: 300, energy: 10, knockdown: true, grab: true, unblockable: true,
    box: { xo: 0, yt: 110, w: 60, h: 90 },
    pose: { windup: { fArm: [1.5, 1.6], bArm: [1.4, 1.5] }, hit: { fArm: [1.6, 1.7], bArm: [1.5, 1.6], lean: 0.3 } },
  },
};

/* --------------------------------- Personajes --------------------------------- */

const aldricWave: MoveDef = {
  id: "onda", name: "Onda de Espada", kind: "projectile", button: "punch", stance: "stand", motion: QCF,
  cost: 0, startup: 0.2, active: 0.05, recovery: 0.35, damage: 9, hitstun: 0.3, blockstun: 0.18,
  knockback: 90, energy: 6,
  projectile: { speed: 520, y: 60, w: 44, h: 22, core: "#dbeafe", glow: "#3b82f6", shape: "wave", life: 1.4 },
  pose: { windup: { fArm: [0.6, 2.6] }, hit: { fArm: [1.6, 1.65] } },
};
const aldricRise: MoveDef = {
  id: "corte", name: "Corte Ascendente", kind: "strike", button: "punch", stance: "stand", motion: DP,
  cost: 0, startup: 0.08, active: 0.14, recovery: 0.35, damage: 12, hitstun: 0.35, blockstun: 0.2,
  knockback: 60, energy: 10, launch: -430, rise: -380, knockdown: true, invuln: true,
  box: { xo: 6, yt: 150, w: 60, h: 150 },
  pose: { windup: { fArm: [-0.6, -0.8] }, hit: { fArm: [2.9, 3.1], lean: 0.1 } },
};
const aldricSuper: MoveDef = {
  id: "tormenta", name: "Tormenta de Acero", kind: "strike", button: "super", stance: "stand", motion: DOUBLE_QCF,
  window: 1, cost: 100, startup: 0.2, active: 0.5, recovery: 0.6, damage: 5, hits: 5, hitstun: 0.25,
  blockstun: 0.15, knockback: 40, energy: 0, lunge: 150, box: { xo: 10, yt: 100, w: 90, h: 40 },
  pose: { windup: { fArm: [0.3, 0.5] }, hit: { fArm: [1.5, 1.6], bArm: [1.3, 1.4], lean: 0.3 } },
};

const bromHammer: MoveDef = {
  id: "martillo", name: "Martillazo", kind: "projectile", button: "punch", stance: "stand", motion: QCF,
  cost: 0, startup: 0.25, active: 0.06, recovery: 0.45, damage: 11, hitstun: 0.35, blockstun: 0.2,
  knockback: 130, energy: 8, knockdown: true,
  projectile: { speed: 380, y: 14, w: 60, h: 22, core: "#fde68a", glow: "#b45309", shape: "wave", life: 1.5 },
  pose: { windup: { fArm: [2.9, 3.1], bArm: [2.6, 2.9] }, hit: { fArm: [2.0, 2.3], bArm: [1.9, 2.2] } },
};
const bromCharge: MoveDef = {
  id: "embestida", name: "Embestida", kind: "strike", button: "kick", stance: "stand", motion: ["F"],
  charge: true, cost: 0, startup: 0.12, active: 0.3, recovery: 0.4, damage: 13, hitstun: 0.35,
  blockstun: 0.22, knockback: 240, energy: 10, lunge: 620, knockdown: true,
  box: { xo: 20, yt: 80, w: 70, h: 60 },
  pose: { windup: { lean: -0.25, bArm: [-0.4, -0.8] }, hit: { lean: 0.35, fArm: [1.2, 1.9], bArm: [0.9, 1.6] } },
};
const bromSuper: MoveDef = {
  id: "terremoto", name: "Terremoto", kind: "strike", button: "super", stance: "stand", motion: QCF,
  cost: 100, startup: 0.35, active: 0.2, recovery: 0.6, damage: 26, hitstun: 0.5, blockstun: 0.3,
  knockback: 280, energy: 0, launch: -260, knockdown: true, box: { xo: 0, yt: 40, w: 150, h: 40 },
  pose: { windup: { fArm: [2.9, 3.1], bArm: [2.8, 3.0], lean: -0.1 }, hit: { fArm: [1.9, 2.2], bArm: [1.8, 2.1], lean: 0.45, dip: 6 } },
};

const velTornado: MoveDef = {
  id: "tornado", name: "Tornado", kind: "strike", button: "kick", stance: "stand", motion: QCB,
  cost: 0, startup: 0.08, active: 0.36, recovery: 0.3, damage: 4, hits: 3, hitstun: 0.2, blockstun: 0.12,
  knockback: 40, energy: 6, lunge: 140, box: { xo: 0, yt: 80, w: 90, h: 70 },
  pose: { windup: { lean: -0.1, fArm: [0.7, 1.2], bArm: [-0.5, -0.8] }, hit: { lean: 0.2, fArm: [1.9, 2.2], bArm: [-1.5, -1.2] } },
};
const velDash: MoveDef = {
  id: "rafaga", name: "Ráfaga", kind: "strike", button: "kick", stance: "stand", motion: QCF,
  cost: 0, startup: 0.07, active: 0.12, recovery: 0.3, damage: 8, hitstun: 0.3, blockstun: 0.15,
  knockback: 220, energy: 8, lunge: 560, box: { xo: 14, yt: 74, w: 80, h: 30 },
  pose: { windup: { lean: -0.15 }, hit: { lean: 0.35, fLeg: [1.35, 1.45], bLeg: [-0.3, -0.4] } },
};
const velSuper: MoveDef = {
  id: "huracan", name: "Huracán", kind: "strike", button: "super", stance: "stand", motion: QCF,
  cost: 100, startup: 0.15, active: 0.6, recovery: 0.5, damage: 3, hits: 8, hitstun: 0.16, blockstun: 0.1,
  knockback: 25, energy: 0, lunge: 300, box: { xo: 10, yt: 110, w: 70, h: 40 },
  pose: { windup: { lean: -0.2 }, hit: { lean: 0.3, fArm: [1.6, 1.7], bArm: [1.4, 1.5] } },
};

const oscuroOrb: MoveDef = {
  id: "orbe", name: "Orbe Sombrío", kind: "projectile", button: "punch", stance: "stand", motion: QCF,
  cost: 0, startup: 0.22, active: 0.06, recovery: 0.4, damage: 10, hitstun: 0.3, blockstun: 0.18,
  knockback: 80, energy: 7,
  projectile: { speed: 300, y: 70, w: 30, h: 30, core: "#e9d5ff", glow: "#7c3aed", shape: "orb", life: 2.6 },
  pose: { windup: { fArm: [0.5, 2.4] }, hit: { fArm: [1.5, 1.5] } },
};
const oscuroWarp: MoveDef = {
  id: "paso", name: "Paso Sombra", kind: "warp", button: "punch", stance: "stand", motion: QCB,
  cost: 0, startup: 0.12, active: 0.1, recovery: 0.3, damage: 8, hitstun: 0.25, blockstun: 0.14,
  knockback: 120, energy: 8, invuln: true, box: { xo: 12, yt: 110, w: 50, h: 30 },
  pose: { windup: { lean: -0.2 }, hit: { fArm: [1.6, 1.7], lean: 0.25 } },
};
const oscuroSuper: MoveDef = {
  id: "eclipse", name: "Eclipse", kind: "projectile", button: "super", stance: "stand", motion: QCF,
  cost: 100, startup: 0.4, active: 0.06, recovery: 0.6, damage: 26, hitstun: 0.5, blockstun: 0.3,
  knockback: 180, energy: 0, knockdown: true,
  projectile: { speed: 420, y: 90, w: 80, h: 80, core: "#c4b5fd", glow: "#312e81", shape: "bigorb", life: 2.2 },
  pose: { windup: { fArm: [2.9, 3.1], bArm: [2.9, 3.1] }, hit: { fArm: [1.6, 1.6], bArm: [1.5, 1.5] } },
};

const lyraFire: MoveDef = {
  id: "bola", name: "Bola de Fuego", kind: "projectile", button: "punch", stance: "stand", motion: QCF,
  cost: 0, startup: 0.16, active: 0.05, recovery: 0.3, damage: 9, hitstun: 0.28, blockstun: 0.16,
  knockback: 90, energy: 7,
  projectile: { speed: 560, y: 80, w: 36, h: 28, core: "#fef08a", glow: "#f97316", shape: "fire", life: 1.6 },
  pose: { windup: { fArm: [0.4, 1.2] }, hit: { fArm: [1.45, 1.5] } },
};
const lyraPillar: MoveDef = {
  id: "columna", name: "Columna Ígnea", kind: "strike", button: "kick", stance: "stand", motion: DP,
  cost: 0, startup: 0.1, active: 0.25, recovery: 0.4, damage: 11, hitstun: 0.35, blockstun: 0.2,
  knockback: 40, energy: 10, launch: -500, knockdown: true, invuln: true, box: { xo: 0, yt: 150, w: 58, h: 150 },
  pose: { windup: { bLeg: [-0.5, -0.7] }, hit: { fArm: [2.9, 3.0], bArm: [2.7, 2.8] } },
};
const lyraSuper: MoveDef = {
  id: "fenix", name: "Fénix", kind: "projectile", button: "super", stance: "stand", motion: QCF,
  cost: 100, startup: 0.3, active: 0.06, recovery: 0.6, damage: 28, hitstun: 0.5, blockstun: 0.3,
  knockback: 150, energy: 0, knockdown: true,
  projectile: { speed: 420, y: 60, w: 70, h: 60, core: "#fed7aa", glow: "#dc2626", shape: "fire", life: 2.0 },
  pose: { windup: { fArm: [2.8, 3.0] }, hit: { fArm: [1.5, 1.6] } },
};

const rynKunai: MoveDef = {
  id: "kunai", name: "Kunai", kind: "projectile", button: "punch", stance: "stand", motion: QCB,
  cost: 0, startup: 0.1, active: 0.04, recovery: 0.22, damage: 5, hitstun: 0.2, blockstun: 0.1,
  knockback: 50, energy: 5,
  projectile: { speed: 760, y: 92, w: 26, h: 8, core: "#e5e7eb", glow: "#60a5fa", shape: "kunai", life: 1.2 },
  pose: { windup: { fArm: [-0.4, -0.8] }, hit: { fArm: [1.6, 1.6] } },
};
const rynFlip: MoveDef = {
  id: "salto", name: "Salto Mortal", kind: "strike", button: "kick", stance: "stand", motion: DP,
  cost: 0, startup: 0.08, active: 0.2, recovery: 0.4, damage: 10, hitstun: 0.3, blockstun: 0.18,
  knockback: 60, energy: 9, launch: -420, rise: -420, knockdown: true, invuln: true,
  box: { xo: 4, yt: 130, w: 50, h: 70 },
  pose: { windup: { bLeg: [-0.6, -0.9] }, hit: { fLeg: [2.5, 2.7], bLeg: [1.8, 2.2], lean: -0.1 } },
};
const rynSuper: MoveDef = {
  id: "cortes", name: "Cien Cortes", kind: "strike", button: "super", stance: "stand", motion: QCF,
  cost: 100, startup: 0.12, active: 0.7, recovery: 0.5, damage: 3, hits: 10, hitstun: 0.14, blockstun: 0.08,
  knockback: 20, energy: 0, lunge: 240, box: { xo: 10, yt: 110, w: 60, h: 40 },
  pose: { windup: { lean: -0.1 }, hit: { fArm: [1.5, 1.6], bArm: [1.2, 1.3], lean: 0.2 } },
};

/* ---------------- Tercer especial y ataque desesperado de cada luchador ---------------- */

const aldricThrust: MoveDef = {
  id: "estocada", name: "Estocada Real", kind: "strike", button: "kick", stance: "stand", motion: QCB,
  cost: 0, startup: 0.14, active: 0.14, recovery: 0.4, damage: 12, hitstun: 0.3, blockstun: 0.18,
  knockback: 200, energy: 9, lunge: 520, knockdown: true, box: { xo: 14, yt: 112, w: 90, h: 30 },
  pose: { windup: { lean: -0.2, fArm: [0.6, 0.7] }, hit: { lean: 0.4, fArm: [1.55, 1.55] } },
};
const aldricDesp: MoveDef = {
  id: "juicio", name: "Juicio del Rey", kind: "strike", button: "super", stance: "stand", motion: DOUBLE_QCB,
  window: 1, cost: DESPERATION_COST, startup: 0.3, active: 0.8, recovery: 0.7, damage: 4, hits: 9,
  hitstun: 0.22, blockstun: 0.14, knockback: 30, energy: 0, lunge: 200, invuln: true,
  box: { xo: 10, yt: 120, w: 100, h: 70 },
  pose: { windup: { fArm: [2.9, 3.1] }, hit: { fArm: [1.5, 1.6], bArm: [1.3, 1.4], lean: 0.3 } },
};

const bromGrab: MoveDef = {
  id: "abrazo", name: "Abrazo de Oso", kind: "strike", button: "punch", stance: "stand", motion: QCB,
  cost: 0, startup: 0.1, active: 0.08, recovery: 0.5, damage: 20, hitstun: 0.5, blockstun: 0,
  knockback: 260, energy: 12, knockdown: true, grab: true, unblockable: true,
  box: { xo: 0, yt: 110, w: 72, h: 80 },
  pose: { windup: { fArm: [1.5, 1.6], bArm: [1.5, 1.6] }, hit: { fArm: [1.7, 1.9], bArm: [1.7, 1.9], lean: 0.35 } },
};
const bromDesp: MoveDef = {
  id: "cataclismo", name: "Cataclismo", kind: "strike", button: "super", stance: "stand", motion: DOUBLE_QCB,
  window: 1, cost: DESPERATION_COST, startup: 0.5, active: 0.15, recovery: 0.8, damage: 40, hitstun: 0.6,
  blockstun: 0.3, knockback: 320, energy: 0, launch: -340, knockdown: true, invuln: true,
  box: { xo: 0, yt: 60, w: 260, h: 60 },
  pose: { windup: { fArm: [2.9, 3.1], bArm: [2.9, 3.1], lean: -0.2 }, hit: { fArm: [1.9, 2.2], bArm: [1.8, 2.1], lean: 0.5, dip: 8 } },
};

const velComet: MoveDef = {
  id: "cometa", name: "Patada Cometa", kind: "strike", button: "punch", stance: "stand", motion: DP,
  cost: 0, startup: 0.06, active: 0.2, recovery: 0.4, damage: 11, hitstun: 0.3, blockstun: 0.18,
  knockback: 60, energy: 9, launch: -460, rise: -420, knockdown: true, invuln: true,
  box: { xo: 4, yt: 150, w: 56, h: 130 },
  pose: { windup: { bLeg: [-0.5, -0.8] }, hit: { fLeg: [2.6, 2.8], bLeg: [1.6, 2.0] } },
};
const velDesp: MoveDef = {
  id: "milpatadas", name: "Mil Patadas", kind: "strike", button: "super", stance: "stand", motion: DOUBLE_QCB,
  window: 1, cost: DESPERATION_COST, startup: 0.1, active: 0.9, recovery: 0.6, damage: 2, hits: 18,
  hitstun: 0.12, blockstun: 0.08, knockback: 15, energy: 0, lunge: 260, invuln: true,
  box: { xo: 10, yt: 100, w: 80, h: 60 },
  pose: { windup: { lean: -0.2 }, hit: { lean: 0.3, fLeg: [1.4, 1.5], bLeg: [-0.4, -0.5] } },
};

const oscuroPillar: MoveDef = {
  id: "pilar", name: "Pilar de Sombras", kind: "strike", button: "kick", stance: "stand", motion: QCB,
  cost: 0, startup: 0.25, active: 0.12, recovery: 0.45, damage: 14, hitstun: 0.35, blockstun: 0.2,
  knockback: 40, energy: 10, launch: -380, knockdown: true, box: { xo: 70, yt: 150, w: 60, h: 150 },
  pose: { windup: { fArm: [0.4, 0.5], bArm: [0.4, 0.5] }, hit: { fArm: [2.9, 3.0], bArm: [2.9, 3.0] } },
};
const oscuroDesp: MoveDef = {
  id: "abismo", name: "Abismo", kind: "projectile", button: "super", stance: "stand", motion: DOUBLE_QCB,
  window: 1, cost: DESPERATION_COST, startup: 0.5, active: 0.06, recovery: 0.7, damage: 38, hitstun: 0.6,
  blockstun: 0.3, knockback: 240, energy: 0, knockdown: true,
  projectile: { speed: 360, y: 80, w: 110, h: 110, core: "#ddd6fe", glow: "#1e1b4b", shape: "bigorb", life: 2.6 },
  pose: { windup: { fArm: [2.9, 3.1], bArm: [2.9, 3.1] }, hit: { fArm: [1.6, 1.6], bArm: [1.5, 1.5] } },
};

const lyraRain: MoveDef = {
  id: "lluvia", name: "Lluvia de Fuego", kind: "projectile", button: "punch", stance: "stand", motion: QCB,
  cost: 0, startup: 0.18, active: 0.05, recovery: 0.35, damage: 10, hitstun: 0.28, blockstun: 0.16,
  knockback: 90, energy: 7,
  projectile: { speed: 460, y: 110, w: 34, h: 30, core: "#fef08a", glow: "#ea580c", shape: "fire", life: 1.6 },
  pose: { windup: { fArm: [2.6, 3.0] }, hit: { fArm: [1.9, 2.0] } },
};
const lyraDesp: MoveDef = {
  id: "inferno", name: "Inferno", kind: "projectile", button: "super", stance: "stand", motion: DOUBLE_QCB,
  window: 1, cost: DESPERATION_COST, startup: 0.45, active: 0.06, recovery: 0.7, damage: 40, hitstun: 0.6,
  blockstun: 0.3, knockback: 220, energy: 0, knockdown: true,
  projectile: { speed: 340, y: 70, w: 130, h: 100, core: "#fed7aa", glow: "#b91c1c", shape: "fire", life: 2.4 },
  pose: { windup: { fArm: [2.8, 3.0], bArm: [2.8, 3.0] }, hit: { fArm: [1.5, 1.6], bArm: [1.5, 1.6] } },
};

const rynGhost: MoveDef = {
  id: "fantasma", name: "Paso Fantasma", kind: "warp", button: "kick", stance: "stand", motion: QCF,
  cost: 0, startup: 0.1, active: 0.12, recovery: 0.3, damage: 9, hitstun: 0.25, blockstun: 0.14,
  knockback: 130, energy: 8, invuln: true, box: { xo: 12, yt: 100, w: 60, h: 50 },
  pose: { windup: { lean: -0.2 }, hit: { fLeg: [1.4, 1.5], lean: 0.3 } },
};
const rynDesp: MoveDef = {
  id: "hojas", name: "Danza de Mil Hojas", kind: "strike", button: "super", stance: "stand", motion: DOUBLE_QCB,
  window: 1, cost: DESPERATION_COST, startup: 0.1, active: 1.0, recovery: 0.6, damage: 2, hits: 20,
  hitstun: 0.1, blockstun: 0.08, knockback: 15, energy: 0, lunge: 300, invuln: true,
  box: { xo: 10, yt: 110, w: 70, h: 50 },
  pose: { windup: { lean: -0.1 }, hit: { fArm: [1.5, 1.6], bArm: [1.2, 1.3], lean: 0.25 } },
};

/* ------------------------------ Jefe final: Abaddón ------------------------------ */

const abaddonWave: MoveDef = {
  id: "llamarada", name: "Llamarada Abisal", kind: "projectile", button: "punch", stance: "stand", motion: QCF,
  cost: 0, startup: 0.22, active: 0.05, recovery: 0.4, damage: 12, hitstun: 0.32, blockstun: 0.2,
  knockback: 140, energy: 8, knockdown: true,
  projectile: { speed: 440, y: 40, w: 70, h: 30, core: "#fecaca", glow: "#b91c1c", shape: "wave", life: 1.6 },
  pose: { windup: { fArm: [2.8, 3.0], bArm: [2.6, 2.9] }, hit: { fArm: [1.9, 2.1], bArm: [1.8, 2.0] } },
};
const abaddonRise: MoveDef = {
  id: "guadana", name: "Guadaña Ascendente", kind: "strike", button: "punch", stance: "stand", motion: DP,
  cost: 0, startup: 0.08, active: 0.16, recovery: 0.4, damage: 14, hitstun: 0.35, blockstun: 0.22,
  knockback: 60, energy: 10, launch: -450, rise: -380, knockdown: true, invuln: true,
  box: { xo: 6, yt: 160, w: 70, h: 160 },
  pose: { windup: { fArm: [-0.6, -0.8] }, hit: { fArm: [2.9, 3.1], lean: 0.1 } },
};
const abaddonGrab: MoveDef = {
  id: "garra", name: "Garra del Abismo", kind: "strike", button: "kick", stance: "stand", motion: QCB,
  cost: 0, startup: 0.1, active: 0.08, recovery: 0.5, damage: 18, hitstun: 0.5, blockstun: 0,
  knockback: 280, energy: 12, knockdown: true, grab: true, unblockable: true,
  box: { xo: 0, yt: 110, w: 76, h: 80 },
  pose: { windup: { fArm: [1.5, 1.6], bArm: [1.5, 1.6] }, hit: { fArm: [1.7, 1.9], bArm: [1.7, 1.9], lean: 0.35 } },
};
const abaddonSuper: MoveDef = {
  id: "eclipse-negro", name: "Eclipse Negro", kind: "projectile", button: "super", stance: "stand", motion: QCF,
  cost: 100, startup: 0.35, active: 0.06, recovery: 0.6, damage: 28, hitstun: 0.5, blockstun: 0.3,
  knockback: 200, energy: 0, knockdown: true,
  projectile: { speed: 400, y: 80, w: 90, h: 90, core: "#fecaca", glow: "#450a0a", shape: "bigorb", life: 2.4 },
  pose: { windup: { fArm: [2.9, 3.1], bArm: [2.9, 3.1] }, hit: { fArm: [1.6, 1.6], bArm: [1.5, 1.5] } },
};
const abaddonDesp: MoveDef = {
  id: "fin", name: "Fin del Mundo", kind: "strike", button: "super", stance: "stand", motion: DOUBLE_QCB,
  window: 1, cost: DESPERATION_COST, startup: 0.4, active: 0.6, recovery: 0.8, damage: 6, hits: 6,
  hitstun: 0.3, blockstun: 0.18, knockback: 40, energy: 0, lunge: 120, invuln: true,
  box: { xo: 0, yt: 130, w: 200, h: 130 },
  pose: { windup: { fArm: [2.9, 3.1], bArm: [2.9, 3.1] }, hit: { fArm: [1.9, 2.2], bArm: [1.8, 2.1], lean: 0.4 } },
};

const aldric: CharacterDef = {
  id: "aldric", name: "Rey Aldric", title: "Caballero Real", blurb: "Espada veloz y ataques ascendentes.",
  speed: 1, power: 1, build: 1,
  palette: { skin: "#fcd7b0", hair: "#78350f", main: "#2563eb", second: "#1e3a8a", trim: "#fbbf24", cape: "#b91c1c", boot: "#1e293b", eye: "#0f172a", glow: "#60a5fa" },
  head: "crown", weapon: "sword", cape: true, scarf: false,
  specials: [aldricWave, aldricRise, aldricThrust], super: aldricSuper, desperation: aldricDesp,
};

const brom: CharacterDef = {
  id: "brom", name: "Brom", title: "Coloso de Piedra", blurb: "Lento pero devastador, con golpes que tiran al suelo.",
  speed: 0.85, power: 1.2, build: 1.2,
  palette: { skin: "#e0b48a", hair: "#92400e", main: "#7f1d1d", second: "#44403c", trim: "#facc15", cape: "#1c1917", boot: "#292524", eye: "#1c1917", glow: "#f59e0b" },
  head: "helm", weapon: "hammer", cape: false, scarf: false,
  specials: [bromHammer, bromCharge, bromGrab], super: bromSuper, desperation: bromDesp,
};

const vel: CharacterDef = {
  id: "vel", name: "Vel", title: "Relámpago", blurb: "Rapidísimo, con ráfagas y tornados.",
  speed: 1.25, power: 0.85, build: 0.92,
  palette: { skin: "#fcd7b0", hair: "#e2e8f0", main: "#15803d", second: "#14532d", trim: "#e2e8f0", cape: "#0f766e", boot: "#0f172a", eye: "#0f172a", glow: "#4ade80" },
  head: "ponytail", weapon: "none", cape: false, scarf: true,
  specials: [velTornado, velDash, velComet], super: velSuper, desperation: velDesp,
};

const oscuro: CharacterDef = {
  id: "oscuro", name: "Rey Oscuro", title: "Usurpador", blurb: "Magia de sombras, teletransporte y un eclipse final.",
  speed: 1.05, power: 1.1, build: 1,
  palette: { skin: "#d6c3b0", hair: "#1e1b4b", main: "#4c1d95", second: "#1e1b4b", trim: "#a78bfa", cape: "#020617", boot: "#0f0a1f", eye: "#e879f9", glow: "#a78bfa" },
  head: "hood", weapon: "staff", cape: true, scarf: false,
  specials: [oscuroOrb, oscuroWarp, oscuroPillar], super: oscuroSuper, desperation: oscuroDesp,
};

const lyra: CharacterDef = {
  id: "lyra", name: "Lyra", title: "Hechicera de Fuego", blurb: "Proyectiles de fuego y una columna ardiente.",
  speed: 1.05, power: 1, build: 0.9,
  palette: { skin: "#fcd7b0", hair: "#f97316", main: "#b91c1c", second: "#7f1d1d", trim: "#fb923c", cape: "#7f1d1d", boot: "#451a03", eye: "#0f172a", glow: "#f97316" },
  head: "long", weapon: "staff", cape: false, scarf: true,
  specials: [lyraFire, lyraPillar, lyraRain], super: lyraSuper, desperation: lyraDesp,
};

const ryn: CharacterDef = {
  id: "ryn", name: "Ryn", title: "Sombra Ninja", blurb: "Acrobacias, kunais y cien cortes.",
  speed: 1.2, power: 0.9, build: 0.95,
  palette: { skin: "#e8b98a", hair: "#111827", main: "#0f766e", second: "#111827", trim: "#22d3ee", cape: "#0f766e", boot: "#0b1220", eye: "#22d3ee", glow: "#22d3ee" },
  head: "headband", weapon: "kunai", cape: false, scarf: true,
  specials: [rynKunai, rynFlip, rynGhost], super: rynSuper, desperation: rynDesp,
};

/** Jefe final del torneo: no se puede elegir en la selección de personajes. */
export const BOSS: CharacterDef = {
  id: "abaddon", name: "Abaddón", title: "Señor del Abismo", blurb: "El jefe final. Agarres, llamaradas y mucha vida.",
  speed: 1.05, power: 1.25, build: 1.3, maxHp: 170, boss: true,
  palette: { skin: "#9ca3af", hair: "#1c1917", main: "#7f1d1d", second: "#1c1917", trim: "#f59e0b", cape: "#450a0a", boot: "#0c0a09", eye: "#ef4444", glow: "#ef4444" },
  head: "helm", weapon: "sword", cape: true, scarf: false,
  specials: [abaddonWave, abaddonRise, abaddonGrab], super: abaddonSuper, desperation: abaddonDesp,
};

export const CHARACTERS: CharacterDef[] = [aldric, brom, vel, oscuro, lyra, ryn];

/* ------------------------------ Lista de movimientos ------------------------------ */

const ARROW: Record<Dir, string> = { N: "·", D: "↓", F: "→", B: "←", DF: "↘", DB: "↙" };
const QUICK_KEYS = ["L", "M", "N"];

export interface MoveListEntry {
  name: string;
  input: string;
  note: string;
}

function buttonLabel(m: MoveDef): string {
  return m.button === "punch" ? "A/C" : m.button === "kick" ? "B/D" : "C/D";
}

function motionLabel(m: MoveDef): string {
  if (m.charge) return `mantén ← y pulsa → + ${buttonLabel(m)}`;
  return `${(m.motion ?? []).map((d) => ARROW[d]).join(" ")} + ${buttonLabel(m)}`;
}

/** Texto de los movimientos de un luchador, para mostrar en pantalla de pausa. */
export function moveList(c: CharacterDef): MoveListEntry[] {
  const list: MoveListEntry[] = c.specials.map((m, i) => ({
    name: m.name,
    input: motionLabel(m),
    note: `${QUICK_KEYS[i] ?? "—"} (rápido)${m.grab ? " · agarre" : m.kind === "projectile" ? " · proyectil" : ""}`,
  }));
  list.push({ name: c.super.name, input: motionLabel(c.super), note: "O (rápido) · 1 barra" });
  list.push({
    name: c.desperation.name,
    input: motionLabel(c.desperation),
    note: "O con vida baja o modo MAX · 2 barras",
  });
  return list;
}
