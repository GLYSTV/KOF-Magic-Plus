import { defensesOf } from "./defenses";
import { DESPERATION_COST, POWER_STOCK } from "./types";
import moves from "./moves.json";
import { diversify } from "./variety";
import { applyStyle } from "./styles";
import { applySpecs } from "./specs";
import { addPhysical } from "./physical";
import { applyBrom, BROM_MOVES } from "./brom/config";
import { applyAldric, ALDRIC_ID, DRAGON_COUNTS } from "./aldric/config";
import type { Pose } from "./pose";

export type Stance = "stand" | "crouch" | "air";
export type Btn = "punch" | "kick" | "super";
export type Dir = "N" | "D" | "F" | "B" | "DF" | "DB" | "U" | "UF" | "UB";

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
  shape: "orb" | "wave" | "fire" | "kunai" | "bigorb" | "quake" | "eclipse" | "aldricDragon" | "aldricSwords";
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
  rotation?: 360 | 720;
  heavyOnly?: boolean;
  tier?: "sdm" | "max" | "hidden";
  hiddenName?: string;
  cancelSuper?: boolean;
  superCancelable?: boolean;
  damageMultiplier?: number;
  armorHits?: number;
  reflectProjectiles?: boolean;
  neutralizeProjectiles?: boolean;
  paralysis?: number;
  wallBounce?: boolean;
  counterWire?: boolean;
  criticalOnCounter?: boolean;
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
  defenses?: string[];
  /** Signature combo route: character-specific normal chain identifiers. */
  comboRoute?: string[];
  /** Combo propio: normales en orden y, si lo tiene, un especial de remate. */
  signature?: { ids: string[]; keys: string[]; finisher?: { id: string; name: string; input: string } };
  /** Golpes normales propios, por id. */
  normals?: Record<string, Partial<MoveDef>>;
  specials: MoveDef[];
  /** Optional advanced commands; keep existing six quick slots stable. */
  advanced?: MoveDef[];
  super: MoveDef;
  desperation: MoveDef;
}

const MOVES = moves as unknown as Array<{ a: [string, string][]; d: string[]; u: string }>;

const QCF = ["D", "DF", "F"] as Dir[];
const QCB = ["D", "DB", "B"] as Dir[];
const DP = ["F", "D", "DF"] as Dir[];
export const DOUBLE_QCF = ["D", "DF", "F", "D", "DF", "F"] as Dir[];
const DOUBLE_QCB = ["D", "DB", "B", "D", "DB", "B"] as Dir[];

/* ----------------------------- Movimientos normales ----------------------------- */

export const NORMALS: Record<
  "jab" | "hook" | "kick" | "heavyKick" | "crouchJab" | "crouchHeavyPunch" | "crouchLightKick" | "sweep" | "airPunch" | "airHeavyPunch" | "airKick" | "airHeavyKick" | "overhead" | "grab" | "blowback" | "airBlowback",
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
  crouchHeavyPunch: {
    id:"crouchHeavyPunch", name:"Puño fuerte bajo",kind:"strike",button:"punch",stance:"crouch",motion:null,
    cost:0,startup:.10,active:.09,recovery:.22,damage:8,hitstun:.27,blockstun:.14,knockback:130,energy:8,
    box:{xo:10,yt:85,w:62,h:42},pose:{windup:{fArm:[.6,2.5]},hit:{fArm:[1.65,1.7],lean:.15}}
  },
  crouchLightKick: {
    id:"crouchLightKick",name:"Patada baja débil",kind:"strike",button:"kick",stance:"crouch",motion:null,
    cost:0,startup:.055,active:.075,recovery:.13,damage:4,hitstun:.15,blockstun:.09,knockback:45,energy:5,level:"low",
    box:{xo:8,yt:28,w:56,h:24},pose:{windup:{fLeg:[.8,.5]},hit:{fLeg:[1.3,1.4]}}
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
  airHeavyPunch: {
    id:"airHeavyPunch",name:"Puño fuerte aéreo",kind:"strike",button:"punch",stance:"air",motion:null,
    cost:0,startup:.10,active:.15,recovery:.19,damage:10,hitstun:.30,blockstun:.17,knockback:135,energy:8,level:"overhead",
    box:{xo:4,yt:100,w:64,h:66},pose:{windup:{fArm:[2.5,2.9]},hit:{fArm:[1.8,1.9],lean:.23}}
  },
  airKick: {
    id: "airKick", name: "Patada aérea", kind: "strike", button: "kick", stance: "air", motion: null,
    cost: 0, startup: 0.07, active: 0.16, recovery: 0.1, damage: 8, hitstun: 0.26, blockstun: 0.14,
    knockback: 140, energy: 8, box: { xo: 6, yt: 70, w: 56, h: 36 },
    pose: { windup: { fLeg: [0.9, 1.9] }, hit: { fLeg: [1.3, 1.4], bLeg: [0.8, 0.9] } },
  },
  airHeavyKick: {
    id:"airHeavyKick",name:"Patada fuerte aérea",kind:"strike",button:"kick",stance:"air",motion:null,
    cost:0,startup:.105,active:.16,recovery:.22,damage:12,hitstun:.32,blockstun:.18,knockback:200,energy:9,level:"overhead",
    box:{xo:6,yt:80,w:74,h:66},pose:{windup:{fLeg:[.85,1.7]},hit:{fLeg:[1.5,1.55],lean:.2}}
  },
  overhead: {
    id: "overhead", name: "Golpe Descendente", kind: "strike", button: "punch", stance: "stand", motion: null,
    cost: 0, startup: 0.2, active: 0.08, recovery: 0.3, damage: 10, hitstun: 0.32, blockstun: 0.2,
    knockback: 140, energy: 9, level: "overhead", box: { xo: 12, yt: 140, w: 50, h: 60 },
    pose: { windup: { fArm: [2.9, 3.1], lean: -0.1 }, hit: { fArm: [1.9, 2.0], lean: 0.3 } },
  },
  blowback: {
    id:"blowback",name:"Ataque de ruptura",kind:"strike",button:"kick",stance:"stand",motion:null,
    cost:0,startup:.16,active:.11,recovery:.32,damage:12,hitstun:.38,blockstun:.19,knockback:420,energy:10,
    knockdown:true,wallBounce:true,counterWire:true,box:{xo:9,yt:116,w:85,h:90},
    pose:{windup:{fLeg:[.85,.8]},hit:{fLeg:[1.55,1.65],lean:.25}}
  },
  airBlowback: {
    id:"airBlowback",name:"Ruptura aérea",kind:"strike",button:"kick",stance:"air",motion:null,
    cost:0,startup:.10,active:.17,recovery:.22,damage:12,hitstun:.35,blockstun:.18,knockback:350,energy:10,
    knockdown:true,wallBounce:true,box:{xo:6,yt:95,w:80,h:84},
    pose:{windup:{fLeg:[.8,1.8]},hit:{fLeg:[1.45,1.5],lean:.22}}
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

/** Jefe final del torneo: no se puede elegir en la selección de personajes. */
export const BOSS: CharacterDef = {
  id: "abaddon", name: "Abaddón", title: "Señor del Abismo", blurb: "El jefe final. Agarres, llamaradas y mucha vida.",
  speed: 1.05, power: 1.25, build: 1.3, maxHp: 170, boss: true,
  palette: { skin: "#9ca3af", hair: "#1c1917", main: "#7f1d1d", second: "#1c1917", trim: "#f59e0b", cape: "#450a0a", boot: "#0c0a09", eye: "#ef4444", glow: "#ef4444" },
  head: "helm", weapon: "sword", cape: true, scarf: false,
  specials: [abaddonWave, abaddonRise, abaddonGrab], super: abaddonSuper, desperation: abaddonDesp,
};

Object.assign(BOSS, addPhysical(applySpecs(BOSS), 0));

/** Variantes de jefes secretos: reutilizan el kit de Abaddón y cambian identidad, atributos y paleta. */
export const SECRET_BOSSES: CharacterDef[] = [
  { ...BOSS, id: "abaddon_ascendido", name: "Abaddón Ascendido", title: "Soberano del Caos", blurb: "Forma ascendente: más resistencia y poder.", maxHp: 210, speed: 1.12, power: 1.42,
    palette: { ...BOSS.palette, main: "#581c87", second: "#1e1b4b", trim: "#e879f9", glow: "#d946ef", eye: "#f0abfc" } },
  { ...BOSS, id: "senor_abismo", name: "Señor del Abismo Eterno", title: "Devorador de Reinos", blurb: "Jefe secreto definitivo: enorme vida y daño.", maxHp: 250, speed: 1.18, power: 1.55,
    palette: { ...BOSS.palette, main: "#064e3b", second: "#022c22", trim: "#a3e635", glow: "#4ade80", eye: "#d9f99d" } },
];

/* ------------------------------ 30 luchadores ------------------------------ */

// nombre|título|brillo|ropa|secundario|pelo|cabeza|arma|extras(c=capa,s=bufanda)|cuerpo
const ROSTER = `Rey Aldric|Caballero de la Tormenta|60a5fa|1d4ed8|172554|5b3416|crown|sword|c|1.05
Brom|Emperador de la destrucción|ef4444|991b1b|450a0a|e8e8f2|headband|none|c|1.22
Vel|Guardián Esmeralda|4ade80|16a34a|14532d|f1f5f9|ponytail|none|s|0.94
Rey Oscuro|Soberano de Sombras|a855f7|4c1d95|1e1b4b|1e1b4b|hood|staff|c|1.08
Lyra|Hechicera Ígnea|f97316|b91c1c|450a0a|dc2626|long|none|c|0.9
Ryn|Guerrero Azul|38bdf8|1d4ed8|172554|111827|hood|none|s|1
Guerrera Glacia Celeste|Dama del Hielo|a5f3fc|0891b2|e0f2fe|0f172a|crown|none||0.9
Titán Esmeralda|Campeón Verde|22c55e|15803d|b91c1c|14532d|headband|none|c|1.2
Maestra Carmesí|Espadachina Roja|fb7185|be123c|4c0519|e5e7eb|long|sword||0.9
Comandante Vex|Soldado Táctico|facc15|3f3f46|18181b|d9a441|headband|none||1.1
Sombra Letal|Cazadora Nocturna|818cf8|1f2937|030712|0b0f19|long|kunai||0.9
Samurai Hideo|Espadachín Honorable|f87171|b91c1c|1c1917|111827|ponytail|sword||1
Reina del Hielo|Soberana Glacial|bae6fd|2563eb|f8fafc|f1f5f9|crown|staff|c|0.92
Ícaro Fénix|Guerrero del Fuego|fb923c|c2410c|7c2d12|f59e0b|headband|none|s|1.05
Arquero Verde|Vigía del Bosque|86efac|166534|052e16|14532d|hood|none|c|0.96
Arcángel Celestial|Guardián de Luz|fef3c7|e5e7eb|b45309|92400e|long|sword|c|1.05
Cyra|Ninja Tecnológica|c084fc|27272a|581c87|1e1b4b|helm|kunai||0.92
Caballero de la Luz|Paladín Dorado|fde68a|e2e8f0|1e40af|eab308|headband|sword|c|1.12
Hechicera Divina|Maga Estelar|d8b4fe|6b21a8|2e1065|1e1b4b|long|staff||0.9
Dios del Trueno|Señor de Rayos|93c5fd|1e3a8a|ca8a04|f8fafc|long|hammer||1.18
Asesino Sombrío|Espadachín Fantasma|a78bfa|3b0764|0f0518|0f0518|hood|sword|s|1
Kunoichi Serena|Ninja Escarlata|f43f5e|be123c|f8fafc|1c1917|ponytail|kunai|s|0.9
Espadachín Valiente|Héroe Azul|7dd3fc|1d4ed8|f1f5f9|111827|ponytail|sword||1
Torbellino|Guerrero de los Vientos|67e8f9|7f1d1d|111827|7f1d1d|long|none|s|1
Guerrero Cósmico|Campeón Estelar|8b5cf6|312e81|0f0a2a|1e1b4b|hood|none|c|1.1
Ángel de Luz|Protectora Celestial|fffbeb|f8fafc|d97706|fbbf24|crown|staff|c|0.92
Ninja del Viento|Maestro del Aire|22d3ee|1e3a5f|0b1220|111827|helm|kunai|s|0.98
Psíquica|Maestra Mental|e879f9|7e22ce|1f0a33|581c87|long|none||0.9
Ninja Maestro|Sombra Azul|06b6d4|18181b|09090b|09090b|hood|sword|s|1.02
Rey Dorado|Soberano Solar|fbbf24|ca8a04|713f12|a16207|crown|sword|c|1.2
Nayra|Tejedora del Alba|fbbf24|b45309|7c2d12|111827|ponytail|none||0.95`;

const SLOTS: Array<{ motion: Dir[]; button: Btn }> = [
  { motion: QCF, button: "punch" },
  { motion: DP, button: "punch" },
  { motion: QCB, button: "kick" },
  { motion: QCF, button: "kick" },
];

const ARMS = { windup: { fArm: [-0.4, 0.4] as [number, number] }, hit: { fArm: [1.6, 1.65] as [number, number], lean: 0.25 } };

function attack(name: string, kind: string, slot: number, glow: string, id: string): MoveDef {
  const s = SLOTS[slot];
  const strong = slot === 3; // el 4º ataque cuesta 1 barra
  const base: MoveDef = {
    id: `${id}-${slot}`, name, kind: "strike", button: s.button, stance: "stand", motion: s.motion,
    cost: strong ? POWER_STOCK : 0, startup: 0.14, active: 0.12, recovery: 0.35, damage: 11, hitstun: 0.32,
    blockstun: 0.18, knockback: 120, energy: strong ? 0 : 9, box: { xo: 8, yt: 110, w: 72, h: 60 }, pose: ARMS,
  };
  const variants: Record<string, Partial<MoveDef>> = {
    p: { kind: "projectile", box: undefined, damage: 9, projectile: { speed: 480, y: 70, w: 44, h: 28, core: "#ffffff", glow, shape: strong ? "bigorb" : "orb", life: 1.7 } },
    r: { launch: -430, rise: -380, knockdown: true, invuln: true, box: { xo: 6, yt: 150, w: 64, h: 150 }, pose: { windup: { fArm: [-0.6, -0.8] }, hit: { fArm: [2.9, 3.1] } } },
    d: { lunge: 560, active: 0.26, knockdown: true },
    m: { hits: 4, active: 0.45, damage: 4, hitstun: 0.2, lunge: 120 },
    w: { kind: "warp", invuln: true },
    g: { grab: true, unblockable: true, damage: 17, knockdown: true, recovery: 0.5, box: { xo: 0, yt: 110, w: 70, h: 80 } },
    a: { damage: 12, knockdown: true, startup: 0.24, box: { xo: -60, yt: 120, w: 180, h: 120 } },
    s: {},
  };
  const m = { ...base, ...variants[kind] };
  if (strong) m.damage = Math.round(m.damage * 1.8);
  return m;
}

/** Definitivo: exige la barra completa. */
function ultimate(name: string, ranged: boolean, glow: string, id: string): MoveDef {
  const base: MoveDef = {
    id: `${id}-u`, name, kind: "strike", button: "super", stance: "stand", motion: DOUBLE_QCB, window: 1,
    cost: DESPERATION_COST, startup: 0.4, active: 0.8, recovery: 0.7, damage: 6, hits: 7, hitstun: 0.28, blockstun: 0.15,
    knockback: 40, energy: 0, lunge: 220, invuln: true, box: { xo: -20, yt: 140, w: 170, h: 140 }, pose: ARMS,
  };
  if (!ranged) return base;
  return {
    ...base, kind: "projectile", box: undefined, lunge: undefined, hits: undefined, active: 0.06, damage: 40,
    knockback: 220, knockdown: true,
    projectile: { speed: 380, y: 80, w: 120, h: 120, core: "#ffffff", glow, shape: "bigorb", life: 2.6 },
  };
}

const ROSTER_CHARACTERS: CharacterDef[] = ROSTER.split("\n").map((row, i) => {
  const [name, title, glow, main, second, hair, head, weapon, extra, size] = row.split("|");
  const id = `f${i + 1}`;
  const build = Number(size);
  const data = MOVES[i];
  const atk = data.a.map(([n, k], slot) => attack(n, k, slot, `#${glow}`, id));

  // Rey Aldric es el personaje piloto: sus cuatro técnicas tienen identidad,
  // comandos y ventanas de combate propias, sin alterar a los otros 29 luchadores.
  if (i === 0) {
    atk[0] = {
      ...atk[0], id: "aldric-rayo-real", name: "Rayo Real", kind: "projectile",
      button: "punch", motion: QCF, startup: 0.18, active: 0.06, recovery: 0.34,
      damage: 10, hitstun: 0.3, blockstun: 0.16, knockback: 145, energy: 10,
      box: undefined, projectile: { speed: 560, y: 68, w: 58, h: 38, core: "#eff6ff", glow: "#60a5fa", shape: "wave", life: 1.5 },
      pose: { windup: { fArm: [2.5, 2.8], bArm: [2.2, 2.5] }, hit: { fArm: [1.65, 1.8], bArm: [1.4, 1.6], lean: 0.18 } },
    };
    atk[1] = {
      ...atk[1], id: "aldric-ascenso-azul", name: "Ascenso del Trueno", kind: "strike",
      button: "punch", motion: DP, startup: 0.1, active: 0.18, recovery: 0.42,
      damage: 15, hitstun: 0.42, blockstun: 0.2, knockback: 85, energy: 12,
      launch: -470, rise: -400, knockdown: true, invuln: true,
      box: { xo: 4, yt: 148, w: 76, h: 150 },
      pose: { windup: { fArm: [-0.6, -0.8], lean: -0.12 }, hit: { fArm: [2.8, 3.05], lean: 0.16 } },
    };
    atk[2] = {
      ...atk[2], id: "aldric-corte-tormenta", name: "Corte de la Tormenta", kind: "strike",
      button: "kick", motion: QCB, startup: 0.13, active: 0.3, recovery: 0.38,
      damage: 5, hits: 3, hitstun: 0.22, blockstun: 0.13, knockback: 75, energy: 14,
      lunge: 135, knockdown: true, box: { xo: 8, yt: 82, w: 104, h: 78 },
      pose: { windup: { fArm: [1.0, 2.4], fLeg: [0.8, 0.5] }, hit: { fArm: [2.0, 2.6], fLeg: [1.45, 1.55], lean: 0.3 } },
    };
    atk[3] = {
      ...atk[3], id: "aldric-carga-celeste", name: "Carga Celeste", kind: "strike",
      button: "kick", motion: QCF, cost: POWER_STOCK, startup: 0.16, active: 0.22, recovery: 0.48,
      damage: 24, hitstun: 0.48, blockstun: 0.24, knockback: 310, energy: 0,
      lunge: 620, knockdown: true, invuln: true, box: { xo: 4, yt: 78, w: 116, h: 92 },
      pose: { windup: { fArm: [-0.5, 2.5], fLeg: [0.8, 0.5] }, hit: { fArm: [1.8, 2.7], fLeg: [1.5, 1.6], lean: 0.4 } },
    };
  }
  // Brom (f2): arquetipo pesado. Sus técnicas priorizan golpes contundentes,
  // embestidas cortas y ondas de choque; se conservan comandos y reglas del motor.
  if (i === 1) {
    atk[0] = {
      ...atk[0], id: "brom-puno-demoledor", name: "Puño Demoledor", kind: "strike",
      button: "punch", motion: QCF, startup: 0.22, active: 0.16, recovery: 0.48,
      damage: 17, hitstun: 0.42, blockstun: 0.24, knockback: 185, energy: 11,
      knockdown: true, box: { xo: 8, yt: 105, w: 100, h: 88 },
      pose: { windup: { fArm: [2.6, 2.9], bArm: [2.2, 2.5], lean: -0.12 }, hit: { fArm: [1.8, 2.0], bArm: [1.5, 1.8], lean: 0.42 } },
    };
    atk[1] = {
      ...atk[1], id: "brom-martillo-de-guerra", name: "Martillo de Guerra", kind: "strike",
      button: "punch", motion: DP, startup: 0.3, active: 0.18, recovery: 0.58,
      damage: 20, hitstun: 0.48, blockstun: 0.28, knockback: 130, energy: 13,
      launch: -330, rise: -300, knockdown: true, box: { xo: 0, yt: 65, w: 122, h: 105 },
      pose: { windup: { fArm: [-0.7, -0.9], lean: -0.2 }, hit: { fArm: [2.8, 3.05], lean: 0.48 } },
    };
    atk[2] = {
      ...atk[2], id: "brom-embestida-hierro", name: "Embestida de Hierro", kind: "strike",
      button: "kick", motion: QCB, startup: 0.16, active: 0.22, recovery: 0.52,
      damage: 16, hitstun: 0.4, blockstun: 0.22, knockback: 260, energy: 12,
      lunge: 470, knockdown: true, box: { xo: 4, yt: 72, w: 112, h: 100 },
      pose: { windup: { fArm: [2.2, 2.6], lean: -0.22 }, hit: { fArm: [1.7, 2.0], lean: 0.5 } },
    };
    atk[3] = {
      ...atk[3], id: "brom-doble-impacto", name: "Doble Impacto", kind: "strike",
      button: "kick", motion: QCF, cost: POWER_STOCK, startup: 0.2, active: 0.42, recovery: 0.56,
      damage: 8, hits: 3, hitstun: 0.24, blockstun: 0.16, knockback: 85, energy: 0,
      lunge: 105, knockdown: true, box: { xo: 0, yt: 88, w: 132, h: 92 },
      pose: { windup: { fArm: [2.4, 2.8], lean: -0.1 }, hit: { fArm: [1.9, 2.2], lean: 0.46 } },
    };
  }
  // Rey Dorado: F sin transformar ejecuta el movimiento en U hacia delante
  // (abajo, diagonal abajo-adelante, adelante). Transformado, F queda reservado
  // para el definitivo que el motor dispara como evento "nova".
  if (i === 29) {
    atk[0] = {
      ...atk[0], id: "rey-dorado-avance-del-monarca", name: "Avance del Monarca",
      kind: "strike", button: "super", stance: "stand", motion: QCF, window: 0.65,
      cost: 0, startup: 0.22, active: 0.5, recovery: 0.48, damage: 7, hits: 5,
      hitstun: 0.22, blockstun: 0.2, knockback: 58, energy: 0, lunge: 520,
      knockdown: true, box: { xo: 8, yt: 92, w: 118, h: 92 },
      pose: { windup: { fArm: [2.7, 2.9], bArm: [2.2, 2.5], lean: -0.18 },
        hit: { fArm: [1.7, 1.9], bArm: [1.5, 1.8], lean: 0.48 } },
    };
  }
  const isAldric = i === 0;
  const isBrom = i === 1;
  const specialUltimate: MoveDef = isAldric ? {
    ...ultimate("Juicio del Rey Celestial", true, "#60a5fa", id),
    id: "aldric-juicio-celestial", startup: 0.48, damage: 48, recovery: 0.82,
    projectile: { speed: 510, y: 82, w: 210, h: 92, core: "#eff6ff", glow: "#2563eb", shape: "wave" as const, life: 2.5 },
  } : isBrom ? {
    ...ultimate("Cólera del Destructor", true, "#dc2626", id),
    id: "brom-colera-destructor", startup: 0.52, active: 0.08, recovery: 0.9,
    damage: 46, knockback: 330,
    projectile: { speed: 430, y: 26, w: 238, h: 58, core: "#fee2e2", glow: "#991b1b", shape: "quake" as const, life: 2.1 },
    pose: { windup: { fArm: [2.9, 3.1], bArm: [2.7, 2.9], lean: -0.2 }, hit: { fArm: [1.9, 2.2], bArm: [1.8, 2.1], lean: 0.5 } },
  } : ultimate(data.u, data.a[0][1] === "p", `#${glow}`, id);
  return {
    id, name, title, blurb: atk.slice(0, 2).map((m) => m.name).join(" y ") + ".",
    speed: Math.round((1 + (1 - build) * 0.8) * 100) / 100,
    power: Math.round((1 + (build - 1) * 0.7) * 100) / 100,
    build,
    palette: { skin: "#e8b98a", hair: `#${hair}`, main: `#${main}`, second: `#${second}`, trim: "#fbbf24", cape: `#${second}`, boot: "#111827", eye: "#0f172a", glow: `#${glow}` },
    head: head as CharacterDef["head"],
    weapon: weapon as CharacterDef["weapon"],
    cape: extra.includes("c"),
    scarf: extra.includes("s"),
    defenses: data.d,
    // Each fighter receives a distinct route selected from their combat archetype,
    // with a deterministic variation based on their roster position.
    comboRoute: (() => {
      const routes = [
        ["jab", "hook", "heavyKick", atk[1].id],
        ["crouchJab", "hook", "sweep", atk[2].id],
        ["jab", "kick", "overhead", atk[0].id],
        ["hook", "heavyKick", "sweep", atk[3].id],
        ["crouchJab", "kick", "overhead", atk[1].id],
        ["jab", "hook", "kick", atk[2].id],
      ];
      return routes[i % routes.length];
    })(),
    specials: atk.slice(0, 4),
    super: {...specialUltimate,cost:POWER_STOCK},
    desperation: isAldric
      ? { ...specialUltimate, id: "aldric-ultima-tormenta", name: "Última Tormenta", cost: DESPERATION_COST, damage: 58, motion: DOUBLE_QCB, window: 1, projectile: { ...specialUltimate.projectile!, w: 250, h: 118, speed: 455, life: 2.8 } }
      : isBrom
        ? { ...specialUltimate, id: "brom-ruina-absoluta", name: "Ruina Absoluta", cost: DESPERATION_COST, damage: 60, motion: DOUBLE_QCB, window: 1, projectile: { ...specialUltimate.projectile!, w: 290, h: 72, speed: 390, life: 2.45 } }
        : ultimate(data.u, data.a[0][1] === "p", `#${glow}`, id),
  };
});

// Retirados a pedido: Ninja del Viento (f27), Psíquica (f28), Ninja Maestro (f29) Guerrera Glacia Celeste (f7) y Comandante Vex (f10).
const RETIRED = new Set(["f7", "f10", "f27", "f28", "f29"]);
export const CHARACTERS: CharacterDef[] = ROSTER_CHARACTERS.map(diversify).map(applyStyle).map(applySpecs).map(addPhysical).map(applyBrom).map(applyAldric).map(c=>({...c,specials:c.specials.map((m,i)=>i===0||i===2?{...m,superCancelable:true}:m)})).filter((c) => !RETIRED.has(c.id));

/* ------------------------------ Lista de movimientos ------------------------------ */

const ARROW: Record<Dir, string> = { N: "·", D: "↓", F: "→", B: "←", DF: "↘", DB: "↙", U: "↑", UF: "↗", UB: "↖" };
const QUICK_KEYS = ["L", "M", "N", "V", "Z", "X"];

export interface MoveListEntry {
  name: string;
  input: string;
  note: string;
}

function buttonLabel(m: MoveDef): string {
  return m.button === "punch" ? "A/C" : m.button === "kick" ? "B/D" : "C/D";
}

function motionLabel(m: MoveDef): string {
  if (m.rotation) return `${m.rotation}° + ${m.heavyOnly ? "C (HP)" : buttonLabel(m)}`;
  if (m.charge) return `← (2 s) → + ${m.heavyOnly ? "C (HP)" : buttonLabel(m)}`;
  if (m.stance === "air") return `(AIRE) ${(m.motion ?? []).map(d=>ARROW[d]).join(" ")} + ${m.heavyOnly ? "C (HP)" : buttonLabel(m)}`;
  return `${(m.motion ?? []).map((d) => ARROW[d]).join(" ")} + ${buttonLabel(m)}`;
}

// Combo propio: los rápidos pegan más veces; los fuertes, menos.
const SIGNATURE_POOLS = {
  fast: ["AABCD","AACBD","ABACD","AABDC","BAACD","ABBCD","AAACD","BAABD","ABABD","AACCD","BABCD","ABAAD","BBACD"],
  mid: ["AACD","ABBD","BACD","AABD","ACBD","BBCD","ABAD","AACB","BAAD","ACCD","ABCA","AADC","BABD"],
  heavy: ["ACC","CCD","BBD","ACB","CBD","ADC","CAD","BDC","ABB","CCB","BDD","CBC","DCD"],
};
const KEY_MOVE: Record<string, string> = { A: "jab", B: "kick", C: "hook", D: "heavyKick" };
{
  const used = new Set<string>();
  for (const c of CHARACTERS) {
    const style = c.speed >= 1.04 ? "fast" : c.power >= 4 || c.speed < .96 ? "heavy" : "mid";
    const all = [...SIGNATURE_POOLS[style], ...SIGNATURE_POOLS.mid, ...SIGNATURE_POOLS.fast, ...SIGNATURE_POOLS.heavy];
    const seq = all.find((s) => !used.has(s)) ?? all[0];
    used.add(seq);
    const m = c.specials.find((x) => x.cost === 0 && x.stance !== "air" && x.stance !== "crouch" && !x.charge && !x.rotation && x.motion && !x.grab);
    c.signature = {
      ids: seq.split("").map((k) => KEY_MOVE[k]), keys: seq.split(""),
      finisher: m ? { id: m.id, name: m.name, input: motionLabel(m) } : undefined,
    };
  }
}

/** Texto de los movimientos de un luchador, para mostrar en pantalla de pausa. */
export function moveList(c: CharacterDef): MoveListEntry[] {
  const list: MoveListEntry[] = c.specials.map((m, i) => ({
    name: m.name,
    input: motionLabel(m),
    note: `${i >= 4 ? (i === 4 ? "Z" : "X") + " teclado · poder físico" : `${QUICK_KEYS[i] ?? "—"} (rápido)`}${m.cost > 0 ? " · consume 1 barra" : ""}${m.grab ? " · agarre" : m.kind === "projectile" ? " · proyectil" : ""}${m.superCancelable ? " · SC" : ""}`,
  }));
  for (const m of c.advanced ?? []) {
    if (m.id===BROM_MOVES.eclipse) list.push({name:m.name,input:"↓ + F o ↓ ↘ → ↓ ↘ → + B/D",note:"1 POW (gratis en MAX neutral) · mantener ↓ y tocar F · sol oscuro descendente · zona marcada y esquivable"});
    else list.push({name:m.name,input:motionLabel(m),note:"Técnica avanzada exclusiva" + (m.reflectProjectiles ? " · refleja proyectiles" : "")});
  }
  if (c.id === "f2") list.unshift(
    {name:"Puño del Tirano",input:"A / J",note:"Golpe rápido para abrir combos"},
    {name:"Garra Carmesí",input:"C / U",note:"Golpe diagonal pesado"},
    {name:"Rodilla Imperial",input:"B / K",note:"Ataque cercano"},
    {name:"Patada del Exterminio",input:"D / I",note:"Patada larga con caída"}
  );
  list.push({ name: c.super.name, input: c.id===ALDRIC_ID?"↓ + F o ↓ ↘ → ↓ ↘ → + A/C/B/D":c.id==="f2"?"F o ↓ ↘ → ↓ ↘ → + A/C":"↓ ↘ → ↓ ↘ → + A/C", note: c.id===ALDRIC_ID?"1 POW · sin transformar · 25 impactos · cinco oleadas de espadas eléctricas · gratis en MAX neutral":"1 POW · gratis en neutral durante MAX · F sola" });
  list.push({
    name: c.desperation.name,
    input: c.id==="f2"?"Atrás + F o ↓ ↙ ← ↓ ↙ ← + A/C":"↓ ↙ ← ↓ ↙ ← + A/C",
    note: c.id===ALDRIC_ID ? `F · 2 POW o una vez tras transformar · ${DRAGON_COUNTS.total} impactos: ${DRAGON_COUNTS.rise} al subir + ${DRAGON_COUNTS.fall} al caer (remate incluido) · captura si conecta` : c.id === "f2" ? "Atrás (opuesto al rival) + F · 2 POW o gratis una vez tras transformar · cerca y de pie · 25 golpes + Rayo del Abismo (60% del daño en el remate)" : c.boss ? "↓ + F con vida baja o modo MAX · 2 barras" : "↓ + F · 2 barras",
  });
  list.push({name:c.desperation.name+" · MAX",input:c.id==="f2"?"Atrás + F o ↓ ↙ ← ↓ ↙ ← + A/C":"↓ ↙ ← ↓ ↙ ← + A/C",note:"MAX activo + 1 POW (2 en Super Cancel) · termina MAX"});
  list.push({name:c.desperation.hiddenName ?? c.desperation.name+" · MAX2",input:"↓ ↙ ← ↓ ↙ ← + C+D"+(c.id==="f2"?" o 720° + C":""),note:"MAX activo + 1 POW · vida ≤ 20% · termina MAX"});
  list.push({name:"Super Cancel (SC)",input:"Especial SC confirmado + doble cuarto adelante + puño",note:c.id==="f2"?"F: Cólera · ↓ + F: Eclipse · 2 POW fuera de MAX desde SC marcado, 1 en MAX · Atrás + F: Juicio solo en MAX (2 POW, termina MAX)":"2 POW fuera de MAX; 1 POW para SDM en MAX · F prioriza el remate"});
  list.push({name:"Modo MAX / Quick MAX",input:"B+C (LK+HP)",note:"1 POW · SDM gratis en neutral; cancelaciones especiales"});
  list.push({name:"Evasión / Guard Cancel / recuperación",input:"A+B",note:"← para atrás · durante bloqueo o normal confirmado: 1 POW · en caída: gratis"});
  list.push({name:"Ataque de ruptura / Guard Cancel",input:"C+D",note:"De pie o aire · derribo / rebote · al bloquear: 1 POW"});
  list.push({name:"Parry / agarre",input:"A+C / → + A+C",note:"Parada breve / agarre cercano · dirección + golpe para escapar"});
  list.push({name:"Relevo",input:"↓ + C+D",note:"Cambio del luchador activo"});
  defensesOf(c).forEach((d, i) => list.push({ name: d.name, input: "O G B Y".split(" ")[i] ?? "—", note: `Defensa · ${d.blurb}` }));
  if (c.id === "f2") list.push({name:"Emperador del Abismo",input:"ESPACIO / botón transformación",note:"100% energía de transformación · 12 s · Atrás + F: Juicio del Emperador gratuito una vez"});
  if (c.defenses) list.push({ name: "Defensas básicas", input: "Atrás bloquear · S agacha · S+atrás guardia baja · Q esquiva · E parada", note: "J+K rodar · J+K golpeado = escapar (1 barra) · doble dirección hacia delante para correr" });
  // Combos básicos, arriba de la lista.
  const strong = c.id === "f2" ? "Atrás + F" : "↓ + F";
  const superLine = c.id === ALDRIC_ID ? "↓ + F (espadas) / F (dragón)" : c.id==="f2"?"F (Cólera) / Atrás + F (Juicio) / ↓ + F (Eclipse)":`F / ${strong}`;
  const own = c.signature;
  list.unshift(
    ...(own ? [{name:"Combo propio",input:own.keys.join(" → ")+(own.finisher ? ` → ${own.finisher.input}` : ""),note:own.finisher ? `Remate: ${own.finisher.name}` : "Exclusivo de este luchador"}] : []),
    {name:"Combo fácil",input:"A → C → D",note:"Cerca del rival · cada golpe debe tocar para seguir"},
    {name:"Combo completo",input:"A → B → C → D",note:"Sin avanzar al pulsar C"},
    {name:"Combo aéreo",input:"Saltar, A → B → D",note:"Pulsar rápido antes de aterrizar"},
    {name:"Combo con súper",input:"A → C → F",note:"Necesita barra de poder"},
    {name:"Súper / Desesperado",input:superLine,note:"← significa alejándose del rival · requiere barras y condiciones"},
  );
  return list;
}
