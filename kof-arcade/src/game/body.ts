import sheetUrl from "./body_sheet.webp";
import data from "./body_sprites.json";
import type { CharacterDef } from "./characters";
import type { Fighter } from "./fighter";
import { IDLE } from "./pose";
import type { Pose } from "./pose";
import { solve } from "./rig";
import type { Joints, V } from "./rig";

type Ctx = CanvasRenderingContext2D;

interface SpriteInfo {
  cell: number;
  ox: number;
  oy: number;
  w: number;
  h: number;
  leg: string;
  robe: boolean;
  ratio: number;
  hip: number;
}

const CELL_W: number = data.cw;
const CELL_H: number = data.ch;
const INFO = data.chars as SpriteInfo[];
const COLS = 10;
/** Altura (en unidades del esqueleto) del arte pintado, de la cadera a la cabeza. */
const UPPER = 94;
/** Solape del arte sobre las piernas, para fundir el corte del póster. */
const PAD = 12;

let sheet: HTMLImageElement | null = null;
if (typeof Image !== "undefined") {
  sheet = new Image();
  sheet.src = sheetUrl;
}

export function sheetReady(): boolean {
  return !!sheet && sheet.complete && sheet.naturalWidth > 0;
}
export const SHEET_URL: string = sheetUrl;
export const SHEET_CELL = { w: CELL_W, h: CELL_H, cols: COLS };

interface Baked {
  cv: HTMLCanvasElement;
  k: number;
  /** Alto del arte (px de la hoja) por encima de la cadera. */
  above: number;
  /** Desde esta fila (px de la hoja) el arte se difumina. */
  fade: number;
}
const baked = new Map<number, Baked>();

function bake(cell: number): Baked | null {
  const got = baked.get(cell);
  if (got) return got;
  if (!sheetReady() || !sheet) return null;
  const s = INFO[cell];
  if (!s) return null;
  const above = s.h * (1 - s.hip);
  const k = UPPER / above;
  // Solo hay arte hasta el corte del póster: el difuminado se ancla ahí.
  const below = Math.min(PAD / k, s.h * s.hip);
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(s.w);
  cv.height = Math.ceil(above + below);
  const c = cv.getContext("2d");
  if (!c) return null;
  const sx = (cell % COLS) * CELL_W + s.ox;
  const sy = Math.floor(cell / COLS) * CELL_H + s.oy;
  c.drawImage(sheet, sx, sy, s.w, cv.height, 0, 0, s.w, cv.height);
  // Difumina el borde inferior (corte del póster) para que se funda con las piernas animadas.
  const fade = above + below * 0.15;
  const g = c.createLinearGradient(0, fade, 0, cv.height);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,1)");
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = g;
  c.fillRect(0, fade, cv.width, cv.height);
  const out = { cv, k, above, fade };
  baked.set(cell, out);
  return out;
}

/** Casilla de la lámina (0..29) a partir del id "f1".."f30"; -1 si no es del elenco base. */
export function cellOf(c: CharacterDef): number {
  const n = /^f(\d+)$/.exec(c.id);
  const i = n ? Number(n[1]) - 1 : -1;
  return i >= 0 && i < INFO.length ? i : -1;
}

/* ------------------------------ Poses extra ------------------------------ */

const LOSE: Pose = {
  lean: 0.38,
  dip: 26,
  head: 0.5,
  fArm: [0.35, 0.2],
  bArm: [0.15, 0.1],
  fLeg: [1.35, 0.15],
  bLeg: [0.15, -1.5],
};

const CHARGE: Pose = {
  lean: -0.12,
  dip: 8,
  head: -0.2,
  fArm: [2.2, 2.6],
  bArm: [2.0, 2.4],
  fLeg: [0.5, 0.25],
  bLeg: [-0.5, -0.2],
};

const SHIELD: Pose = { lean: 0.1, dip: 5, head: 0, fArm: [1.5, 2.9], bArm: [1.3, 2.7], fLeg: [0.45, 0.2], bLeg: [-0.4, -0.2] };
const POWERUP: Pose = { lean: -0.08, dip: 6, head: -0.15, fArm: [0.9, 0.5], bArm: [0.7, 0.4], fLeg: [0.4, 0.1], bLeg: [-0.4, -0.1] };
const DODGE: Pose = { lean: -0.45, dip: 10, head: -0.2, fArm: [0.6, 1.4], bArm: [0.3, 1.0], fLeg: [0.9, 0.3], bLeg: [-0.5, -0.3] };
const COUNTER: Pose = { lean: 0.15, dip: 4, head: 0, fArm: [1.6, 2.0], bArm: [1.0, 2.6], fLeg: [0.5, 0.2], bLeg: [-0.45, -0.25] };

/** Pose que se muestra ahora. */
export function poseFor(f: Fighter, lost: boolean): Pose {
  if (lost && !f.won) return LOSE;
  const m = f.move;
  const d = f.defense;
  if (d && m === null) return d.type === "dodge" ? DODGE : d.type === "counter" ? COUNTER : d.type === "repel" ? POWERUP : SHIELD;
  if (m && m.cost > 0 && f.moveTime < m.startup * 0.6) return CHARGE;
  return f.pose;
}

/* -------------------------------- Dibujo -------------------------------- */

function limb(ctx: Ctx, a: V, b: V, w0: number, w1: number, color: string) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * 0.5;
  const ny = (dx / len) * 0.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
  ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
  ctx.arc(b.x, b.y, w1 / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
  ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
  ctx.arc(a.x, a.y, w0 / 2, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
  ctx.closePath();
  ctx.fill();
}

function mix(a: V, b: V, t: number): V {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function shadeHex(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const t = k < 0 ? 0 : 255;
  const a = Math.abs(k);
  const r = Math.round(((n >> 16) & 255) * (1 - a) + t * a);
  const g = Math.round(((n >> 8) & 255) * (1 - a) + t * a);
  const b = Math.round((n & 255) * (1 - a) + t * a);
  return `rgb(${r},${g},${b})`;
}

function drawLegs(ctx: Ctx, J: Joints, info: SpriteInfo, c: CharacterDef, wScale: number, grounded: boolean) {
  const th = Math.max(11, Math.min(17, 9 + wScale * 0.055));
  const base = info.leg;
  const boot = c.palette.boot;
  const foot = (p: V, toe: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(p.x + toe, p.y - 3.5, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  // pierna trasera
  limb(ctx, J.bHip, J.bKnee, th, th * 0.82, shadeHex(base, -0.28));
  limb(ctx, J.bKnee, J.bFoot, th * 0.82, th * 0.66, shadeHex(base, -0.28));
  foot(J.bFoot, 3, shadeHex(boot, -0.25));
  // pierna delantera
  limb(ctx, J.fHip, J.fKnee, th, th * 0.84, base);
  limb(ctx, J.fKnee, J.fFoot, th * 0.84, th * 0.68, base);
  // brillo suave en la pierna delantera
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(J.fHip.x + 2, J.fHip.y);
  ctx.lineTo(J.fKnee.x + 2, J.fKnee.y);
  ctx.lineTo(J.fFoot.x + 1.5, J.fFoot.y - 4);
  ctx.stroke();
  foot(J.fFoot, 3.5, boot);

  if (info.robe && grounded) {
    // Falda / capa larga: cubre hasta media pantorrilla.
    const hl = mix(J.bKnee, J.bFoot, 0.5);
    const hr = mix(J.fKnee, J.fFoot, 0.5);
    const hw = th * 0.9 + 3;
    const top = J.hip.y - 4;
    const g = ctx.createLinearGradient(0, top, 0, Math.max(hl.y, hr.y));
    g.addColorStop(0, shadeHex(base, 0.08));
    g.addColorStop(1, shadeHex(base, -0.22));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(J.bHip.x - hw, top);
    ctx.lineTo(J.fHip.x + hw, top);
    ctx.lineTo(hr.x + hw * 0.8, hr.y);
    ctx.quadraticCurveTo((hl.x + hr.x) / 2, Math.max(hl.y, hr.y) + 6, hl.x - hw * 0.8, hl.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawArm(ctx: Ctx, sh: V, el: V, hand: V, c: CharacterDef, w: number) {
  limb(ctx, sh, el, w, w * 0.85, c.palette.main);
  limb(ctx, el, hand, w * 0.85, w * 0.7, c.palette.main);
  ctx.fillStyle = c.palette.trim;
  const cuff = mix(el, hand, 0.82);
  ctx.beginPath();
  ctx.arc(cuff.x, cuff.y, w * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.palette.skin;
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, w * 0.58, 0, Math.PI * 2);
  ctx.fill();
}


/** Estela de movimiento al golpear: sigue la extremidad que más se estira. */
function swoosh(ctx: Ctx, J: Joints, c: CharacterDef, k: number, kick: boolean) {
  const pts = kick ? [J.fFoot] : [J.fHand];
  let tip = pts[0];
  let best = -1;
  for (const p of pts) {
    const d = Math.hypot(p.x - J.hip.x, p.y - J.hip.y);
    if (d > best) {
      best = d;
      tip = p;
    }
  }
  if (best < 42) return;
  const dx = tip.x - J.hip.x;
  const dy = tip.y - J.hip.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const tail = { x: J.hip.x + dx * 0.35 + nx * 26, y: J.hip.y + dy * 0.35 + ny * 26 };
  const ctl = { x: J.hip.x + dx * 0.7 + nx * 16 * (1 - k * 0.4), y: J.hip.y + dy * 0.7 + ny * 16 };
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createLinearGradient(tail.x, tail.y, tip.x, tip.y);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.7, c.palette.glow);
  g.addColorStop(1, "#ffffff");
  ctx.fillStyle = g;
  ctx.globalAlpha = 0.75 * (1 - k * 0.5);
  ctx.beginPath();
  ctx.moveTo(tail.x, tail.y);
  ctx.quadraticCurveTo(ctl.x, ctl.y, tip.x + dx * 0.12, tip.y + dy * 0.12);
  ctx.quadraticCurveTo(ctl.x - nx * 10, ctl.y - ny * 10, tail.x, tail.y);
  ctx.fill();
  ctx.restore();
}

/** Arte pintado: se curva por franjas horizontales para inclinar, doblar y retroceder. */
function drawArt(ctx: Ctx, b: Baked, hip: V, pose: Pose, alpha: number, sy: number, sway: number) {
  const cv = b.cv;
  const k = b.k;
  const dw = cv.width * k;
  const lean = pose.lean - IDLE.lean;
  const head = pose.head;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const needStrips = Math.abs(lean) > 0.012 || Math.abs(head) > 0.02 || Math.abs(sway) > 0.2;
  if (!needStrips) {
    ctx.drawImage(cv, hip.x - dw / 2, hip.y - b.above * k, dw, cv.height * k * sy);
    ctx.restore();
    return;
  }
  const strip = 3;
  const fadeFrom = b.fade;
  for (let y0 = 0; y0 < cv.height; y0 += strip) {
    const h = Math.min(strip, cv.height - y0);
    const mid = y0 + h / 2;
    const hh = Math.max(0, b.above - mid) * k; // altura sobre la cadera
    const bend = hh * Math.sin(lean) * 0.95 + Math.max(0, hh - 62) * Math.sin(head) * 0.7 + (hh / UPPER) * sway;
    const dy = hip.y - (b.above - y0) * k * sy;
    ctx.drawImage(cv, 0, y0, cv.width, h, hip.x - dw / 2 + bend, dy, dw, h * k * sy + (y0 + h < fadeFrom ? 0.6 : 0));
  }
  ctx.restore();
}

export interface BodyState {
  lost: boolean;
  t: number;
  reflection: boolean;
}

/** Dibuja el cuerpo completo del luchador (pies en 0,0, mirando a +x). */
export function drawBody(ctx: Ctx, f: Fighter, st: BodyState) {
  const c = f.char;
  const cell = cellOf(c);
  const info = INFO[cell];
  const b = info ? bake(cell) : null;
  const pose = poseFor(f, st.lost);
  const grounded = f.grounded && f.downTimer <= 0 && !f.ko && f.roll <= 0;
  const J = solve(pose, grounded);

  // Movimiento secundario
  const moving = grounded && Math.abs(f.vx) > 30 && !f.move;
  const walkBob = moving ? -Math.abs(Math.sin(f.animTime * 11)) * 2.2 : 0;
  const breathe = !f.move && grounded ? Math.sin(f.animTime * 3) * 0.7 : 0;
  const sway = moving ? Math.sin(f.animTime * 11) * 2.5 : breathe;
  let sy = 1 + (grounded ? 0 : Math.max(-0.07, Math.min(0.07, -f.vy * 0.00007)));
  if (pose.dip > 8) sy *= 1 - (pose.dip - 8) * 0.004;
  let jx = 0;
  if (f.stun > 0 && f.flash > 0) jx = (Math.random() - 0.5) * 5;

  ctx.save();
  ctx.translate(jx, walkBob);
  if (f.won && !st.lost) {
    const hop = Math.abs(Math.sin(st.t * 5)) * 9;
    ctx.translate(0, -hop);
  }
  // Giro en el aire tras un golpe fuerte.
  if (f.stun > 0 && !f.grounded) {
    const ang = f.vy < 0 ? -0.55 : -1.15;
    ctx.translate(0, -52);
    ctx.rotate(ang);
    ctx.translate(0, 52);
  }

  // Brazos extendidos al atacar, celebrar o defender.
  const m = f.move;
  const attacking = !!m && f.moveTime >= m.startup * 0.7 && f.moveTime < m.startup + m.active + m.recovery * 0.6;
  const guarding=f.blocking||f.blockStun>0||f.parryWindow>0||f.defense?.type==="shield"||f.defense?.type==="counter";
  const showArms = guarding || attacking || f.tauntTime > 0 || (f.won && !st.lost) || f.blocking || (f.defense !== null && f.defense.type !== "dodge");
  const w = info ? info.w * (b ? b.k : 0.5) : 60;
  if (b && info) {
    drawLegs(ctx, J, info, c, w, grounded);
  if (showArms) {
    // Los hombros del arte quedan más arriba y los brazos pintados son más largos que los del esqueleto.
    const LIFT = -18;
    const SC = 1.3;
    const up = (sh: V, p: V): V => ({ x: sh.x + (p.x - sh.x) * SC, y: sh.y + LIFT + (p.y - sh.y) * SC });
    const fS = { x: J.fSh.x, y: J.fSh.y + LIFT };
    const bS = { x: J.bSh.x, y: J.bSh.y + LIFT };
    const fE = up(J.fSh, J.fEl);
    const fH = up(J.fSh, J.fHand);
    const bE = up(J.bSh, J.bEl);
    const bH = up(J.bSh, J.bHand);
    const reachF = Math.hypot(J.fHand.x - J.fSh.x, J.fHand.y - J.fSh.y);
    const reachB = Math.hypot(J.bHand.x - J.bSh.x, J.bHand.y - J.bSh.y);
    const aw = Math.max(8, Math.min(11, 6 + w * 0.03));
    if (!guarding && reachB > 30) drawArm(ctx, bS, bE, bH, c, aw * 0.92);
    if (!guarding && reachF > 30) {
      drawArm(ctx, fS, fE, fH, c, aw);
    }
  }
    ctx.save();
    drawArt(ctx, b, J.hip, pose, 1, sy, sway);
    ctx.restore();
    if(guarding){
      const aw=Math.max(8,Math.min(11,6+w*.03));
      const fy=J.fSh.y-14, by=J.bSh.y-14;
      drawArm(ctx,{x:J.bSh.x,y:by},{x:J.bSh.x+19,y:by+13},{x:J.bSh.x+21,y:by-22},c,aw*.92);
      drawArm(ctx,{x:J.fSh.x,y:fy},{x:J.fSh.x+23,y:fy+12},{x:J.fSh.x+28,y:fy-24},c,aw);
    }
    if (f.flash > 0 && !st.reflection) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      drawArt(ctx, b, J.hip, pose, Math.min(0.9, f.flash * 8), sy, sway);
      ctx.restore();
    }
  } else {
    // Mientras carga la hoja de arte: silueta del color del personaje.
    limb(ctx, J.hip, J.neck, 22, 26, c.palette.main);
    ctx.fillStyle = c.palette.skin;
    ctx.beginPath();
    ctx.arc(J.head.x, J.head.y, 11, 0, Math.PI * 2);
    ctx.fill();
    limb(ctx, J.bHip, J.bFoot, 11, 9, c.palette.boot);
    limb(ctx, J.fHip, J.fFoot, 11, 9, c.palette.main);
  }

  if (m && attacking && f.activeSlice() >= 0 && m.kind === "strike") {
    swoosh(ctx, J, c, Math.min(1, (f.moveTime - m.startup) / Math.max(0.05, m.active)), m.button === "kick");
  }
  ctx.restore();
}
