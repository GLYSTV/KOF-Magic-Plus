import type { CharacterDef } from "./characters";
import type { Fighter } from "./fighter";
import { IDLE } from "./pose";
import type { Pose } from "./pose";
import { GROUND_Y } from "./types";

type Ctx = CanvasRenderingContext2D;
interface V {
  x: number;
  y: number;
}

const TORSO = 48;
const THIGH = 30;
const SHIN = 29;
const UARM = 22;
const FARM = 21;
const OUTLINE = "#0b1020";

interface Joints {
  hip: V;
  neck: V;
  head: V;
  fSh: V;
  bSh: V;
  fEl: V;
  bEl: V;
  fHand: V;
  bHand: V;
  fHip: V;
  bHip: V;
  fKnee: V;
  bKnee: V;
  fFoot: V;
  bFoot: V;
}

function polar(p: V, len: number, a: number): V {
  return { x: p.x + Math.sin(a) * len, y: p.y + Math.cos(a) * len };
}

/** Forward kinematics for the rig. Feet are grounded when the fighter stands on the floor. */
function solve(pose: Pose, grounded: boolean): Joints {
  const hip = { x: 0, y: -60 + pose.dip };
  const neck = polar(hip, TORSO, Math.PI - pose.lean);
  const head = polar(neck, 19, Math.PI - (pose.lean + pose.head));
  const fSh = { x: neck.x + 3, y: neck.y + 5 };
  const bSh = { x: neck.x - 3, y: neck.y + 5 };
  const fHip = { x: hip.x + 5, y: hip.y };
  const bHip = { x: hip.x - 5, y: hip.y };
  const fEl = polar(fSh, UARM, pose.fArm[0]);
  const fHand = polar(fEl, FARM, pose.fArm[1]);
  const bEl = polar(bSh, UARM, pose.bArm[0]);
  const bHand = polar(bEl, FARM, pose.bArm[1]);
  const fKnee = polar(fHip, THIGH, pose.fLeg[0]);
  const fFoot = polar(fKnee, SHIN, pose.fLeg[1]);
  const bKnee = polar(bHip, THIGH, pose.bLeg[0]);
  const bFoot = polar(bKnee, SHIN, pose.bLeg[1]);
  const off = grounded ? -Math.max(fFoot.y, bFoot.y) : 0;
  const s = (p: V): V => ({ x: p.x, y: p.y + off });
  return {
    hip: s(hip),
    neck: s(neck),
    head: s(head),
    fSh: s(fSh),
    bSh: s(bSh),
    fEl: s(fEl),
    bEl: s(bEl),
    fHand: s(fHand),
    bHand: s(bHand),
    fHip: s(fHip),
    bHip: s(bHip),
    fKnee: s(fKnee),
    bKnee: s(bKnee),
    fFoot: s(fFoot),
    bFoot: s(bFoot),
  };
}

function seg(ctx: Ctx, a: V, b: V, w: number, color: string) {
  ctx.lineCap = "round";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = w + 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function disc(ctx: Ctx, p: V, r: number, color: string, outline = true) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function poly(ctx: Ctx, pts: V[], color: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function halfDome(ctx: Ctx, c: V, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawHead(ctx: Ctx, c: CharacterDef, J: Joints, t: number) {
  const p = c.palette;
  const h = J.head;
  const r = 15;
  const flutter = Math.sin(t * 8) * 3;

  switch (c.head) {
    case "long":
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.ellipse(h.x - 8, h.y + 16, 11, 26, -0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "ponytail":
      seg(ctx, { x: h.x - 9, y: h.y - 4 }, { x: h.x - 30 - flutter, y: h.y + 12 }, 6, p.hair);
      break;
    case "hood":
      disc(ctx, { x: h.x - 3, y: h.y - 1 }, r + 5, p.main);
      break;
    default:
      break;
  }

  disc(ctx, h, r, p.skin);

  switch (c.head) {
    case "crown":
      halfDome(ctx, h, r + 1, p.hair);
      poly(ctx, [
        { x: h.x - 9, y: h.y - 11 },
        { x: h.x + 9, y: h.y - 11 },
        { x: h.x + 9, y: h.y - 18 },
        { x: h.x + 4, y: h.y - 14 },
        { x: h.x, y: h.y - 21 },
        { x: h.x - 4, y: h.y - 14 },
        { x: h.x - 9, y: h.y - 18 },
      ], p.trim);
      disc(ctx, { x: h.x, y: h.y - 13 }, 1.8, "#ef4444", false);
      break;
    case "long":
    case "ponytail":
      halfDome(ctx, h, r + 1, p.hair);
      break;
    case "headband":
      halfDome(ctx, h, r + 1, p.hair);
      seg(ctx, { x: h.x - 13, y: h.y - 4 }, { x: h.x + 13, y: h.y - 4 }, 3.5, p.trim);
      seg(ctx, { x: h.x - 12, y: h.y - 4 }, { x: h.x - 29 - flutter, y: h.y - 1 }, 3, p.trim);
      break;
    case "hood":
      halfDome(ctx, h, r + 1, p.main);
      break;
    case "helm":
      halfDome(ctx, h, r + 2, "#94a3b8");
      poly(ctx, [
        { x: h.x - 9, y: h.y - 12 },
        { x: h.x - 17, y: h.y - 25 },
        { x: h.x - 3, y: h.y - 15 },
      ], p.trim);
      poly(ctx, [
        { x: h.x + 3, y: h.y - 15 },
        { x: h.x + 14, y: h.y - 25 },
        { x: h.x + 9, y: h.y - 11 },
      ], p.trim);
      break;
    default:
      break;
  }

  if (c.head === "helm") {
    poly(ctx, [
      { x: h.x - 2, y: h.y - 3 },
      { x: h.x + 15, y: h.y - 3 },
      { x: h.x + 14, y: h.y + 4 },
      { x: h.x - 2, y: h.y + 3 },
    ], OUTLINE);
  } else {
    disc(ctx, { x: h.x + 6, y: h.y + 3 }, 2.2, p.eye, false);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(h.x + 1, h.y - 1.5);
    ctx.lineTo(h.x + 10, h.y - 0.5);
    ctx.stroke();
  }
}

function drawWeapon(ctx: Ctx, c: CharacterDef, J: Joints, t: number) {
  const p = c.palette;
  const hand = J.fHand;
  const dx = J.fHand.x - J.fEl.x;
  const dy = J.fHand.y - J.fEl.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  switch (c.weapon) {
    case "sword": {
      const tip = { x: hand.x + ux * 40, y: hand.y + uy * 40 };
      seg(ctx, hand, tip, 4, "#e2e8f0");
      seg(ctx, { x: hand.x - uy * 6, y: hand.y + ux * 6 }, { x: hand.x + uy * 6, y: hand.y - ux * 6 }, 4, p.trim);
      break;
    }
    case "hammer": {
      const head = { x: hand.x + ux * 28, y: hand.y + uy * 28 };
      seg(ctx, hand, head, 5, "#78350f");
      disc(ctx, head, 9, "#57534e");
      break;
    }
    case "staff": {
      const top = { x: hand.x + 6, y: hand.y - 76 };
      seg(ctx, { x: hand.x, y: hand.y + 8 }, top, 4, "#78350f");
      const glow = ctx.createRadialGradient(top.x, top.y - 4, 2, top.x, top.y - 4, 16);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.4, p.glow);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(top.x, top.y - 4, 16 + Math.sin(t * 9) * 2, 0, Math.PI * 2);
      ctx.fill();
      disc(ctx, { x: top.x, y: top.y - 4 }, 6, p.glow);
      break;
    }
    case "kunai": {
      const tip = { x: hand.x + ux * 17, y: hand.y + uy * 17 };
      poly(ctx, [
        { x: hand.x - uy * 3, y: hand.y + ux * 3 },
        tip,
        { x: hand.x + uy * 3, y: hand.y - ux * 3 },
      ], "#e5e7eb");
      break;
    }
    default:
      break;
  }
}

interface ModelOpts {
  grounded: boolean;
  t: number;
  flash: number;
}

export function drawCharacter(ctx: Ctx, c: CharacterDef, pose: Pose, o: ModelOpts) {
  const J = solve(pose, o.grounded);
  const p = c.palette;
  const b = c.build;
  const perp: V = { x: Math.cos(pose.lean), y: Math.sin(pose.lean) };
  const at = (base: V, k: number): V => ({ x: base.x + perp.x * k, y: base.y + perp.y * k });
  const flutter = Math.sin(o.t * 8) * 4;

  ctx.save();
  ctx.lineJoin = "round";

  if (c.cape) {
    const top = at(J.neck, -11 * b);
    const bottom = at(J.hip, -9 * b);
    poly(ctx, [
      top,
      bottom,
      { x: bottom.x - 30 - flutter, y: bottom.y + 28 },
      { x: top.x - 40 - flutter, y: top.y + 42 },
    ], p.cape);
  }

  if (c.scarf) {
    seg(ctx, at(J.neck, -2), { x: J.neck.x - 24 - flutter, y: J.neck.y + 10 }, 6, p.trim);
  }

  // Pierna trasera
  seg(ctx, J.bHip, J.bKnee, 11 * b, p.second);
  seg(ctx, J.bKnee, J.bFoot, 10 * b, p.second);
  seg(ctx, J.bFoot, { x: J.bFoot.x + 9, y: J.bFoot.y }, 9, p.boot);

  // Brazo trasero
  seg(ctx, J.bSh, J.bEl, 9 * b, p.main);
  seg(ctx, J.bEl, J.bHand, 8 * b, p.main);
  disc(ctx, J.bHand, 5, p.skin);

  // Torso y cinturón
  poly(ctx, [at(J.neck, -12 * b), at(J.neck, 12 * b), at(J.hip, 9 * b), at(J.hip, -9 * b)], p.main);
  seg(ctx, at(J.hip, -9 * b), at(J.hip, 9 * b), 5, p.trim);
  if (b >= 1.15) {
    disc(ctx, J.bSh, 8 * b, p.trim);
  }

  // Pierna delantera
  seg(ctx, J.fHip, J.fKnee, 11 * b, p.second);
  seg(ctx, J.fKnee, J.fFoot, 10 * b, p.second);
  seg(ctx, J.fFoot, { x: J.fFoot.x + 9, y: J.fFoot.y }, 9, p.boot);

  drawHead(ctx, c, J, o.t);

  if (b >= 1.15) disc(ctx, J.fSh, 8 * b, p.trim);

  // Brazo delantero
  seg(ctx, J.fSh, J.fEl, 9 * b, p.main);
  seg(ctx, J.fEl, J.fHand, 8 * b, p.main);
  disc(ctx, J.fHand, 5.5, p.skin);

  drawWeapon(ctx, c, J, o.t);

  if (o.flash > 0) {
    const mid = { x: (J.neck.x + J.hip.x) / 2, y: (J.neck.y + J.hip.y) / 2 };
    ctx.globalAlpha = Math.min(0.75, o.flash * 4);
    ctx.beginPath();
    ctx.arc(mid.x, mid.y, 34, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function hexAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Draws a fighter in the arena. Feet are at (f.x, f.y). */
export function drawFighter(ctx: Ctx, f: Fighter, t: number) {
  const air = Math.max(0, GROUND_Y - f.y);

  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.3 - air * 0.0015)})`;
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 2, Math.max(14, 34 - air * 0.08), 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.maxMode) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 12);
    const g = ctx.createRadialGradient(f.x, f.y - 70, 10, f.x, f.y - 70, 115);
    g.addColorStop(0, hexAlpha(f.char.palette.glow, 0.5 + 0.2 * pulse));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 70, 115, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const lying = f.downTimer > 0 || f.ko;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (lying) ctx.rotate(-Math.PI / 2);
  if (f.roll > 0) {
    const prog = 1 - f.roll / 0.4;
    ctx.translate(0, -60);
    ctx.rotate(prog * Math.PI * 2);
    ctx.translate(0, 60);
  }
  drawCharacter(ctx, f.char, f.pose, { grounded: f.grounded && !lying && f.roll <= 0, t, flash: f.flash });
  ctx.restore();
}

/** Idle portrait used on the selection screen. */
export function drawPreview(ctx: Ctx, c: CharacterDef, t: number) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const s = h / 205;
  ctx.save();
  ctx.translate(w / 2, h * 0.9);
  ctx.scale(s, s);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  drawCharacter(ctx, c, IDLE, { grounded: true, t, flash: 0 });
  ctx.restore();
}
