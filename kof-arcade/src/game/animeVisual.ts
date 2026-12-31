import { ELEMENT_BY_NAME } from "./elements";
import { ELEMENT_COLORS, presentationOf } from "./rosterPresentation";
import { drawElementAccent } from "./rosterEffects";
/** Fase 63: presentation only. No engine, input, hitbox or timing dependencies. */
export type VisualProfile = "classic" | "anime" | "hd" | "uhd";
const STORAGE_KEY = "mba_visual_profile";
let profile: VisualProfile | undefined;

export function getVisualProfile(): VisualProfile {
  if (profile) return profile;
  try {
    const saved = globalThis.localStorage.getItem(STORAGE_KEY);
    if (saved === "classic" || saved === "anime" || saved === "hd" || saved === "uhd") return profile = saved;
  } catch { /* private mode / tests */ }
  return profile = "anime";
}

export function setVisualProfile(value: VisualProfile): void {
  profile = value;
  try { globalThis.localStorage.setItem(STORAGE_KEY, value); } catch { /* local only */ }
}

/** Only changes the backing buffer, never the 960x540 world or CSS layout. */
export function visualScale(value: VisualProfile, touch: boolean): number {
  if (value === "uhd") return 4;
  if (value === "hd") return 2;
  return touch ? 1 : 1.5;
}

export function animeEnabled(): boolean { return getVisualProfile() !== "classic"; }

export function spriteSampling(): ImageSmoothingQuality {
  const p = getVisualProfile();
  return p === "hd" || p === "uhd" ? "high" : "low";
}

/** Screen-space colour grading, applied strictly behind the fighters and HUD.
 * One translucent pass; no pixel reads, canvas filters or new textures. */
export function drawAnimeStageGrade(ctx: CanvasRenderingContext2D, width: number, height: number, night: boolean) {
  ctx.save();
  const res = ctx.canvas.width / width;
  ctx.setTransform(res, 0, 0, res, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  const grade = ctx.createLinearGradient(0, 0, width * 0.32, height);
  if (night) {
    grade.addColorStop(0, "rgba(43,66,150,0.18)");
    grade.addColorStop(0.45, "rgba(104,155,224,0.04)");
    grade.addColorStop(0.72, "rgba(217,141,218,0.08)");
    grade.addColorStop(1, "rgba(15,23,53,0.20)");
  } else {
    grade.addColorStop(0, "rgba(38,92,166,0.15)");
    grade.addColorStop(0.40, "rgba(116,202,239,0.06)");
    grade.addColorStop(0.72, "rgba(255,214,152,0.12)");
    grade.addColorStop(1, "rgba(36,46,76,0.16)");
  }
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

interface Contact { x: number; y: number; t: number; size?: number; color?: string; who?: string; hitDir?: 1 | -1 }

function star(ctx: CanvasRenderingContext2D, radius: number, inner: number, rotation: number) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = rotation + i * Math.PI / 8;
    const r = i % 2 ? radius * inner : radius * (i % 4 ? 0.66 : 1);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r * 0.68;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Hand-inked anime impact: dark outline, cel-like core and tapered action strokes.
 * Uses the existing contact's position/lifetime; does not create any new hits. */
export function drawAnimeContact(ctx: CanvasRenderingContext2D, fx: Contact) {
  if (fx.t < 0 || fx.t >= 0.16) return;
  const k = fx.t / 0.16;
  const r = (25 + 23 * Math.sqrt(k)) * Math.min(1.7, Math.max(0.4, fx.size || 1));
  const dir = fx.hitDir === -1 ? -1 : 1;
  ctx.save();
  ctx.translate(fx.x, fx.y);
  ctx.scale(dir, 1);
  ctx.rotate(-0.18);
  ctx.globalAlpha = (1 - k) * (1 + k);
  ctx.globalCompositeOperation = "source-over";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#251429";
  ctx.lineWidth = 2.5;
  star(ctx, r * 1.1, 0.30, 0);
  const king=fx.who==="Rey Aldric"||fx.who==="f1", brom=fx.who==="Brom"||fx.who==="f2";
  const element=fx.who?ELEMENT_BY_NAME[fx.who]??({Abaddón:"sombra","Abaddón Ascendido":"arcano","Señor del Abismo Eterno":"hojas"} as const)[fx.who as "Abaddón"]??(/^f\d+$/.test(fx.who)?presentationOf(fx.who).element:undefined):undefined;
  const identity=element?ELEMENT_COLORS[element]:undefined;
  ctx.fillStyle = king?"#38aee8":brom?"#e44883":identity?.edge??"#f59c24";
  ctx.fill();
  ctx.stroke();
  star(ctx, r * 0.66, 0.38, Math.PI / 8);
  ctx.fillStyle = king?"#dbf8ff":brom?"#ffc5e6":identity?.core??"#fff1a1";
  ctx.fill();
  star(ctx, r * 0.37, 0.44, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // Directional, tapered ink streaks (fixed count and deterministic).
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.35) * Math.PI / 4;
    const start = r * (0.85 + k * 0.4);
    const end = start + r * (0.44 + (i % 3) * 0.19) * (1 - k);
    const c = Math.cos(a), s = Math.sin(a);
    const w = (2.5 - 1.6 * k) * (i % 2 ? 0.7 : 1);
    ctx.beginPath();
    ctx.moveTo(c * start - s * w, s * start + c * w);
    ctx.lineTo(c * end, s * end);
    ctx.lineTo(c * start + s * w, s * start - c * w);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? (identity?.core??"#fff5d3") : (fx.color || identity?.edge || "#f7a83a");
    ctx.fill();
  }
  if(element&&!king&&!brom)drawElementAccent(ctx,element,0,0,r*.90,(1-k)*.72,k*1.8,1);
  ctx.restore();
}
