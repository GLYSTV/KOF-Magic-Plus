export const WIDTH = 960;
export const HEIGHT = 540;
export const GROUND_Y = 440;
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

export type Action = "left" | "right" | "up" | "down" | "a" | "b" | "c" | "d" | "s1" | "s2" | "s3" | "sup" | "grab";
export type Mode = "torneo" | "duelo" | "versus" | "supervivencia" | "entrenamiento";

export interface Command {
  moveX: -1 | 0 | 1;
  down: boolean;
  jump: boolean;
  a: boolean;
  b: boolean;
  c: boolean;
  d: boolean;
  special: number;
  super: boolean;
  grab: boolean;
}

export function noCommand(): Command {
  return {
    moveX: 0,
    down: false,
    jump: false,
    a: false,
    b: false,
    c: false,
    d: false,
    special: -1,
    super: false,
    grab: false,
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
  {
    id: "castillo",
    name: "Patio del Castillo",
    skyTop: "#38bdf8",
    skyBottom: "#e0f2fe",
    accent: "#94a3b8",
    ground: "#78716c",
    night: false,
  },
  {
    id: "bosque",
    name: "Bosque Encantado",
    skyTop: "#14532d",
    skyBottom: "#65a30d",
    accent: "#166534",
    ground: "#44403c",
    night: false,
  },
  {
    id: "mazmorra",
    name: "Mazmorra Real",
    skyTop: "#1e1b4b",
    skyBottom: "#4c1d95",
    accent: "#312e81",
    ground: "#3f3f46",
    night: true,
  },
  {
    id: "puerto",
    name: "Puerto Nocturno",
    skyTop: "#020617",
    skyBottom: "#1e3a8a",
    accent: "#0f172a",
    ground: "#292524",
    night: true,
  },
  {
    id: "volcan",
    name: "Cráter del Volcán",
    skyTop: "#450a0a",
    skyBottom: "#ea580c",
    accent: "#7f1d1d",
    ground: "#27272a",
    night: true,
  },
];

export const DIFFICULTIES: Difficulty[] = [
  { id: "facil", name: "Fácil", reaction: 0.25, aggression: 0.35, damageScale: 0.75 },
  { id: "normal", name: "Normal", reaction: 0.5, aggression: 0.6, damageScale: 1 },
  { id: "dificil", name: "Difícil", reaction: 0.8, aggression: 0.85, damageScale: 1.25 },
];
