export const WIDTH = 960;
export const HEIGHT = 540;
export const GROUND_Y = 440;
/** Zoom fijo de la cámara: los luchadores siempre miden lo mismo. */
export const CAM_ZOOM = 1.4;
export const LEFT_WALL = 40;
export const RIGHT_WALL = WIDTH - 40;
export const GRAVITY = 2600;
export const JUMP_VELOCITY = -920;
export const ROUND_TIME = 60;
export const MAX_HP = 100;
export const POWER_MAX = 300;
export const POWER_STOCK = 100;
export const DESPERATION_COST = 200;
export const DESPERATION_HP = 0.35;
export const MAX_MODE_TIME = 8;
export const TEAM_SIZE = 3;

export type Action = "left" | "right" | "up" | "down" | "a" | "b" | "c" | "d" | "s1" | "s2" | "s3" | "s4" | "s5" | "s6" | "d1" | "d2" | "d3" | "d4" | "sup" | "trans" | "taunt" | "grab" | "evade" | "parry" | "assist" | "team";
export type Mode = "torneo" | "eliminatorias" | "jefes" | "duelo" | "versus" | "supervivencia" | "entrenamiento";

export interface Command {
  moveX: -1 | 0 | 1;
  trans?: boolean;
  taunt: boolean;
  down: boolean;
  jump: boolean;
  a: boolean;
  b: boolean;
  c: boolean;
  d: boolean;
  special: number;
  /** Defensa especial del luchador (0..3) o -1. */
  defense: number;
  super: boolean;
  grab: boolean;
  evade: boolean;
  parry: boolean;
  assist: boolean;
  team: boolean;
}

export function noCommand(): Command {
  return {
    moveX: 0,
    taunt: false,
    down: false,
    jump: false,
    a: false,
    b: false,
    c: false,
    d: false,
    special: -1,
    defense: -1,
    super: false,
    grab: false,
    evade: false,
    parry: false,
    assist: false,
    team: false,
  };
}

export interface Difficulty {
  id: string;
  name: string;
  reaction: number;
  aggression: number;
  damageScale: number;
}

export interface StageDef {
  id: string;
  name: string;
  skyTop: string;
  skyBottom: string;
  accent: string;
  ground: string;
  night: boolean;
}

export const STAGES: StageDef[] = [
  { id: "torneo", name: "Arena del Torneo", skyTop: "#14225a", skyBottom: "#8a4a9a", accent: "#e8a040", ground: "#3a3458", night: true },
  { id: "templo", name: "Templo de la Luna", skyTop: "#14225a", skyBottom: "#8a4a9a", accent: "#e8a040", ground: "#3a3458", night: true },
  { id: "playa", name: "Ciudad Neón", skyTop: "#14225a", skyBottom: "#8a4a9a", accent: "#e8a040", ground: "#3a3458", night: true },
  { id: "dragon", name: "Ciudad Celeste", skyTop: "#14225a", skyBottom: "#8a4a9a", accent: "#e8a040", ground: "#3a3458", night: true },
  {
    id: "castillo",
    name: "Coliseo Real",
    skyTop: "#18233b",
    skyBottom: "#e3a56a",
    accent: "#6b6560",
    ground: "#4a4541",
    night: false,
  },
  {
    id: "bosque",
    name: "Jardín de Sakura",
    skyTop: "#0a1510",
    skyBottom: "#7f9d86",
    accent: "#1e3026",
    ground: "#2d2418",
    night: false,
  },
  {
    id: "mazmorra",
    name: "Portal Púrpura",
    skyTop: "#06060c",
    skyBottom: "#1d1a33",
    accent: "#34304a",
    ground: "#2b283a",
    night: true,
  },
  {
    id: "puerto",
    name: "Puerto al Atardecer",
    skyTop: "#02040a",
    skyBottom: "#2b4264",
    accent: "#0f172a",
    ground: "#3b2d20",
    night: true,
  },
  { id: "santuario", name: "Palacio de Hielo", skyTop: "#0c2a6a", skyBottom: "#7ac8ff", accent: "#9fe4ff", ground: "#2a4a78", night: true },
  {
    id: "volcan",
    name: "Cráter del Volcán",
    skyTop: "#0a0302",
    skyBottom: "#c14a1c",
    accent: "#3b0f08",
    ground: "#1e1513",
    night: true,
  },
];

export const DIFFICULTIES: Difficulty[] = [
  { id: "facil", name: "Fácil", reaction: 0.25, aggression: 0.35, damageScale: 0.75 },
  { id: "normal", name: "Normal", reaction: 0.5, aggression: 0.6, damageScale: 1 },
  { id: "dificil", name: "Difícil", reaction: 0.8, aggression: 0.85, damageScale: 1.25 },
];
