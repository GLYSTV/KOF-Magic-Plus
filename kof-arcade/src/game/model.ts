import { ceremonyShear, ceremonialRigPose, type RoundActing } from "./roundActing";
import { attackActing } from "./actionMotion";
import { reducedEffects } from "./comfort";
import { cinematicEnabled } from "./cinematicVisual";
import { animeEnabled } from "./animeVisual";
import { applyPoseLean } from "./cinematicVisual";
import { drawSprite } from "./sprite";
import { statureFactor } from "./stature";
import { BROM_ID } from "./brom/config";
import { drawBromPreview } from "./brom/sprites";
import { cellOf, drawBody } from "./body";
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
const EDGE = "rgba(4,6,14,0.62)";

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

// ---------------------------------------------------------------------------
// Color helpers
// ---------------------------------------------------------------------------

const shadeCache = new Map<string, string>();

/** Lightens (k > 0) or darkens (k < 0) a #rrggbb color. */
export function shade(hex: string, k: number): string {
  const key = (animeEnabled()?"a":"c")+hex+k;
  const hit = shadeCache.get(key);
  if (hit) return hit;
  const n = parseInt(hex.slice(1), 16);
  const rgb=animeEnabled()&&hex.startsWith("rgb(")?hex.match(/\d+(?:\.\d+)?/g)?.map(Number):null;
  const r = rgb?.[0]??((n >> 16) & 255);
  const g = rgb?.[1]??((n >> 8) & 255);
  const b = rgb?.[2]??(n & 255);
  const target = k < 0 ? 0 : 255;
  const a = Math.abs(k);
  const out = `rgb(${Math.round(r + (target - r) * a)},${Math.round(g + (target - g) * a)},${Math.round(b + (target - b) * a)})`;
  shadeCache.set(key, out);
  return out;
}

export function hexAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------------------------------------------------------------------------
// Shaded primitives
// ---------------------------------------------------------------------------

/** Tapered, muscle-shaped limb with a lit and a shadowed side. */
function limb(ctx: Ctx, a: V, b: V, w0: number, wm: number, w1: number, color: string, bulge = 0.4) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const th = Math.atan2(dy, dx);
  const nx = -dy / len;
  const ny = dx / len;
  const m: V = { x: a.x + dx * bulge, y: a.y + dy * bulge };

  const lx0 = a.x + nx * w0;
  const ly0 = a.y + ny * w0;
  const lx2 = b.x + nx * w1;
  const ly2 = b.y + ny * w1;
  const rx0 = a.x - nx * w0;
  const ry0 = a.y - ny * w0;
  const rx2 = b.x - nx * w1;
  const ry2 = b.y - ny * w1;
  const lmx = m.x + nx * wm;
  const lmy = m.y + ny * wm;
  const rmx = m.x - nx * wm;
  const rmy = m.y - ny * wm;

  ctx.beginPath();
  ctx.moveTo(lx0, ly0);
  ctx.quadraticCurveTo(2 * lmx - (lx0 + lx2) / 2, 2 * lmy - (ly0 + ly2) / 2, lx2, ly2);
  ctx.arc(b.x, b.y, w1, th + Math.PI / 2, th - Math.PI / 2, true);
  ctx.quadraticCurveTo(2 * rmx - (rx0 + rx2) / 2, 2 * rmy - (ry0 + ry2) / 2, rx0, ry0);
  ctx.arc(a.x, a.y, w0, th - Math.PI / 2, th + Math.PI / 2, true);
  ctx.closePath();

  // Light comes from the front and above.
  const s = nx * 1 + ny * -0.6 >= 0 ? 1 : -1;
  const g = ctx.createLinearGradient(m.x + nx * wm * s, m.y + ny * wm * s, m.x - nx * wm * s, m.y - ny * wm * s);
  if(animeEnabled()){
    g.addColorStop(0,shade(color,.28));g.addColorStop(.28,shade(color,.28));
    g.addColorStop(.31,color);g.addColorStop(.59,color);
    g.addColorStop(.62,shade(color,-.48));g.addColorStop(1,shade(color,-.48));
  }else{
    g.addColorStop(0, shade(color, 0.1));g.addColorStop(0.26, shade(color, 0.3));
    g.addColorStop(0.6, color);g.addColorStop(1, shade(color, -0.55));
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

function ball(ctx: Ctx, p: V, r: number, color: string) {
  const g = ctx.createRadialGradient(p.x + r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r * 1.05);
  g.addColorStop(0, shade(color, 0.35));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, -0.55));
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function polyShade(ctx: Ctx, pts: V[], color: string, lit = 0.25) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const g = ctx.createLinearGradient(maxX, minY, minX, maxY);
  if(animeEnabled()){
    g.addColorStop(0,shade(color,lit));g.addColorStop(.27,shade(color,lit));g.addColorStop(.30,color);
    g.addColorStop(.60,color);g.addColorStop(.64,shade(color,-.5));g.addColorStop(1,shade(color,-.5));
  }else{g.addColorStop(0,shade(color,lit));g.addColorStop(.5,color);g.addColorStop(1,shade(color,-.5));}
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function metalGradient(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, base: string): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(base, 0.55));
  g.addColorStop(0.35, shade(base, 0.1));
  g.addColorStop(0.55, shade(base, -0.25));
  g.addColorStop(0.75, shade(base, 0.25));
  g.addColorStop(1, shade(base, -0.5));
  return g;
}

// ---------------------------------------------------------------------------
// Head
// ---------------------------------------------------------------------------

function hairFill(ctx: Ctx, hair: string, top: number, bottom: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, shade(hair, 0.28));
  g.addColorStop(0.5, hair);
  g.addColorStop(1, shade(hair, -0.5));
  return g;
}

function hairCap(ctx: Ctx, hair: string, sideburn = true) {
  ctx.beginPath();
  ctx.moveTo(-11, 1);
  ctx.bezierCurveTo(-13, -14, -2, -18, 6, -16);
  ctx.bezierCurveTo(12, -14, 13, -8, 11, -4);
  ctx.lineTo(8, -8);
  ctx.lineTo(4, -5.5);
  ctx.lineTo(-1, -8);
  ctx.lineTo(-6, -4);
  if (sideburn) {
    ctx.lineTo(-7, 2);
  }
  ctx.closePath();
  ctx.fillStyle = hairFill(ctx, hair, -18, 2);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawFace(ctx: Ctx, skin: string, eye: string, brow: string, angry: boolean) {
  // Skull and jaw
  ctx.beginPath();
  ctx.moveTo(-9, -4);
  ctx.bezierCurveTo(-11, -15, 9, -16, 10, -5);
  ctx.bezierCurveTo(11, -2, 11.5, 1, 11, 3);
  ctx.bezierCurveTo(10, 9, 6, 13.5, 1, 13.5);
  ctx.bezierCurveTo(-5, 13.5, -9, 8, -9, 2);
  ctx.closePath();
  const g = ctx.createRadialGradient(4, -4, 1, 0, 0, 17);
  g.addColorStop(0, shade(skin, 0.2));
  g.addColorStop(0.5, skin);
  g.addColorStop(1, shade(skin, -0.5));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Cheekbone and jaw shadow
  ctx.fillStyle = "rgba(0,0,0,0.13)";
  ctx.beginPath();
  ctx.moveTo(-2, 5);
  ctx.quadraticCurveTo(4, 9, 10, 4);
  ctx.quadraticCurveTo(7, 13, 1, 13.5);
  ctx.quadraticCurveTo(-4, 13, -2, 5);
  ctx.fill();

  // Nose
  ctx.beginPath();
  ctx.moveTo(10.5, -1);
  ctx.lineTo(14, 4.5);
  ctx.lineTo(10, 5.2);
  ctx.closePath();
  ctx.fillStyle = shade(skin, -0.12);
  ctx.fill();
  ctx.stroke();

  // Ear
  ctx.beginPath();
  ctx.ellipse(-4, 2, 2.4, 3.6, 0.1, 0, Math.PI * 2);
  ctx.fillStyle = shade(skin, -0.2);
  ctx.fill();

  // Eye
  ctx.fillStyle = "rgba(10,6,12,0.32)";
  ctx.beginPath();
  ctx.ellipse(6.2, -1.3, 3.6, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e5e7eb";
  ctx.beginPath();
  ctx.ellipse(6.4, -1.2, 2.1, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(7, -1.2, 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Brow
  ctx.strokeStyle = brow;
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(2.2, angry ? -5.8 : -4.8);
  ctx.lineTo(9.8, angry ? -3.4 : -4);
  ctx.stroke();

  // Mouth
  ctx.strokeStyle = "rgba(70,20,24,0.85)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(5.5, 8);
  ctx.lineTo(10, 7.6);
  ctx.stroke();
}

function drawHead(ctx: Ctx, c: CharacterDef, J: Joints, pose: Pose, t: number) {
  const p = c.palette;
  const flutter = Math.sin(t * 8) * 3;
  const tilt = pose.lean + pose.head;
  const angry = c.boss === true;

  ctx.save();
  ctx.translate(J.head.x, J.head.y);
  ctx.rotate(tilt);

  // Things behind the face
  switch (c.head) {
    case "long": {
      ctx.fillStyle = hairFill(ctx, p.hair, -16, 40);
      ctx.beginPath();
      ctx.moveTo(-8, -12);
      ctx.bezierCurveTo(-24, -4, -22, 28, -12, 38 + flutter * 0.5);
      ctx.bezierCurveTo(-6, 30, -2, 12, 2, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = EDGE;
      ctx.stroke();
      break;
    }
    case "ponytail": {
      ctx.strokeStyle = EDGE;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-9, -5);
      ctx.quadraticCurveTo(-24, -6, -30 - flutter, 10);
      ctx.stroke();
      ctx.strokeStyle = shade(p.hair, -0.05);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-9, -5);
      ctx.quadraticCurveTo(-24, -6, -30 - flutter, 10);
      ctx.stroke();
      break;
    }
    case "hood": {
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.bezierCurveTo(-24, -12, -22, 16, -14, 20);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fillStyle = shade(p.main, -0.5);
      ctx.fill();
      break;
    }
    default:
      break;
  }

  if (c.head === "helm") {
    // Full helm: dome, cheek guards, narrow visor.
    ctx.beginPath();
    ctx.moveTo(-11, 5);
    ctx.bezierCurveTo(-14, -16, 8, -19, 12, -4);
    ctx.lineTo(12, 7);
    ctx.lineTo(8, 14);
    ctx.lineTo(-3, 15);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fillStyle = metalGradient(ctx, 10, -16, -10, 14, c.boss&&animeEnabled()?p.second:"#94a3b8");
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if(c.boss&&animeEnabled()){
      ctx.save();ctx.clip();
      // Angular plated helmet cheek/beak decoration within original profile.
      polyShade(ctx,[{x:-8,y:-10},{x:2,y:-15},{x:11,y:-6},{x:7,y:-3},{x:0,y:-7}],p.main,.38);
      polyShade(ctx,[{x:-9,y:3},{x:-1,y:1},{x:9,y:4},{x:7,y:12},{x:-3,y:13}],p.main,.26);
      ctx.strokeStyle=p.trim;ctx.lineWidth=1.15;ctx.beginPath();
      ctx.moveTo(-7,-9);ctx.lineTo(2,-13);ctx.lineTo(9,-6);
      ctx.moveTo(-7,5);ctx.lineTo(-1,9);ctx.lineTo(6,10);ctx.stroke();
      // Los tres jefes conservan la silueta, pero llevan grabados distintos.
      ctx.strokeStyle=hexAlpha(p.glow,.9);ctx.lineWidth=.85;
      ctx.beginPath();
      if(c.id==="abaddon_ascendido"){
        ctx.moveTo(-5,-9);ctx.lineTo(0,-5);ctx.lineTo(5,-9);
        ctx.moveTo(-3,-12);ctx.lineTo(0,-9);ctx.lineTo(3,-12);
      }else if(c.id==="senor_abismo"){
        ctx.moveTo(-7,-7);ctx.lineTo(-2,-13);ctx.lineTo(2,-7);
        ctx.lineTo(6,-13);ctx.lineTo(9,-8);
      }else{ctx.moveTo(-3,-12);ctx.lineTo(1,-6);ctx.lineTo(4,-12);}
      ctx.stroke();ctx.restore();
    }
    // visor slit with faint glow
    ctx.beginPath();
    ctx.moveTo(-1, -3.5);
    ctx.lineTo(13, -3.5);
    ctx.lineTo(12, 1.5);
    ctx.lineTo(-1, 1.2);
    ctx.closePath();
    ctx.fillStyle = "#05060b";
    ctx.fill();
    ctx.fillStyle = hexAlpha(p.glow, 0.85);
    ctx.fillRect(5, -2, 6, 1.6);
    // ridge
    ctx.strokeStyle = shade(p.trim, 0.1);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, -12);
    ctx.quadraticCurveTo(1, -19, 11, -8);
    ctx.stroke();
    // horns
    polyShade(ctx, [{ x: -8, y: -11 }, { x: -18, y: -27 }, { x: -2, y: -15 }], p.trim, 0.4);
    polyShade(ctx, [{ x: 4, y: -16 }, { x: 15, y: -28 }, { x: 10, y: -10 }], p.trim, 0.4);
    ctx.restore();
    return;
  }

  drawFace(ctx, p.skin, p.eye, shade(p.hair, -0.45), angry);

  switch (c.head) {
    case "crown": {
      hairCap(ctx, p.hair);
      polyShade(
        ctx,
        [
          { x: -9, y: -10 },
          { x: 9, y: -10 },
          { x: 9, y: -18 },
          { x: 4.5, y: -14 },
          { x: 0, y: -22 },
          { x: -4.5, y: -14 },
          { x: -9, y: -18 },
        ],
        p.trim,
        0.45,
      );
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(239,68,68,0.9)";
      ctx.beginPath();
      ctx.arc(0, -13, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      break;
    }
    case "long":
    case "ponytail":
      hairCap(ctx, p.hair);
      if (c.head === "long") {
        ctx.fillStyle = hairFill(ctx, p.hair, -4, 20);
        ctx.beginPath();
        ctx.moveTo(-9, -3);
        ctx.quadraticCurveTo(-12, 10, -6, 20);
        ctx.quadraticCurveTo(-4, 8, -3, -3);
        ctx.fill();
      }
      break;
    case "headband": {
      hairCap(ctx, p.hair);
      ctx.strokeStyle = p.trim;
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10.5, -5.5);
      ctx.quadraticCurveTo(0, -8, 11, -6);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-10, -5.5);
      ctx.quadraticCurveTo(-20, -6 - flutter * 0.4, -30 - flutter, -3 + flutter * 0.5);
      ctx.stroke();
      break;
    }
    case "hood": {
      ctx.beginPath();
      ctx.moveTo(-13, 4);
      ctx.bezierCurveTo(-18, -20, 10, -22, 13, -6);
      ctx.lineTo(8, -6);
      ctx.bezierCurveTo(4, -9, -3, -8, -6, 0);
      ctx.closePath();
      ctx.fillStyle = hairFill(ctx, p.main, -20, 4);
      ctx.fill();
      ctx.strokeStyle = EDGE;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // deep shadow across the eyes
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(5, -2, 9, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = hexAlpha(p.eye, 0.9);
      ctx.beginPath();
      ctx.arc(7, -1.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Weapons
// ---------------------------------------------------------------------------

function drawWeapon(ctx: Ctx, c: CharacterDef, J: Joints, t: number) {
  const p = c.palette;
  const hand = J.fHand;
  const dx = J.fHand.x - J.fEl.x;
  const dy = J.fHand.y - J.fEl.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const th = Math.atan2(uy, ux);

  switch (c.weapon) {
    case "sword": {
      ctx.save();
      ctx.translate(hand.x, hand.y);
      ctx.rotate(th);
      // grip and pommel
      ctx.fillStyle = "#1c1410";
      ctx.fillRect(-8, -1.8, 10, 3.6);
      ball(ctx, { x: -9, y: 0 }, 2.6, p.trim);
      // crossguard
      polyShade(ctx, [{ x: 2, y: -7 }, { x: 5, y: -7 }, { x: 5, y: 7 }, { x: 2, y: 7 }], p.trim, 0.5);
      // blade
      ctx.beginPath();
      ctx.moveTo(5, -3);
      ctx.lineTo(44, -2.2);
      ctx.lineTo(52, 0);
      ctx.lineTo(44, 2.2);
      ctx.lineTo(5, 3);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -3, 0, 3);
      g.addColorStop(0, "#f8fafc");
      g.addColorStop(0.45, "#cbd5e1");
      g.addColorStop(0.5, "#64748b");
      g.addColorStop(1, "#94a3b8");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = EDGE;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // glint
      const gl = (Math.sin(t * 3) + 1) / 2;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(255,255,255,${0.2 + gl * 0.5})`;
      ctx.beginPath();
      ctx.arc(8 + gl * 36, -0.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      ctx.restore();
      break;
    }
    case "hammer": {
      ctx.save();
      ctx.translate(hand.x, hand.y);
      ctx.rotate(th);
      limb(ctx, { x: -10, y: 0 }, { x: 30, y: 0 }, 2.6, 2.8, 2.6, "#6b3f1d", 0.5);
      ctx.beginPath();
      ctx.rect(24, -12, 20, 24);
      ctx.fillStyle = metalGradient(ctx, 24, -12, 44, 12, "#6b7280");
      ctx.fill();
      ctx.strokeStyle = EDGE;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(26, -10, 2.2, 20);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(24, -2, 20, 4);
      ctx.restore();
      break;
    }
    case "staff": {
      const top = { x: hand.x + 6, y: hand.y - 76 };
      limb(ctx, { x: hand.x, y: hand.y + 12 }, top, 2.4, 2.8, 2.2, "#5b3a1a", 0.5);
      // metal collar holding the crystal
      limb(ctx, { x: top.x - 0.5, y: top.y + 6 }, { x: top.x, y: top.y }, 3.8, 4.4, 3.4, "#9ca3af", 0.5);
      const cx = top.x;
      const cy = top.y - 6;
      const pulse = 1 + Math.sin(t * 7) * 0.1;
      ctx.globalCompositeOperation = "lighter";
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 26 * pulse);
      glow.addColorStop(0, "rgba(255,255,255,0.95)");
      glow.addColorStop(0.25, hexAlpha(p.glow, 0.7));
      glow.addColorStop(1, hexAlpha(p.glow, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      // faceted crystal
      polyShade(
        ctx,
        [
          { x: cx, y: cy - 8 },
          { x: cx + 5, y: cy },
          { x: cx, y: cy + 6 },
          { x: cx - 5, y: cy },
        ],
        p.glow,
        0.6,
      );
      break;
    }
    case "kunai": {
      ctx.save();
      ctx.translate(hand.x, hand.y);
      ctx.rotate(th);
      ctx.fillStyle = "#111827";
      ctx.fillRect(-5, -1.5, 6, 3);
      ctx.beginPath();
      ctx.moveTo(1, -3);
      ctx.lineTo(17, 0);
      ctx.lineTo(1, 3);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -3, 0, 3);
      g.addColorStop(0, "#f1f5f9");
      g.addColorStop(1, "#64748b");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = EDGE;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
      break;
    }
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// Whole body
// ---------------------------------------------------------------------------

interface ModelOpts {
  grounded: boolean;
  t: number;
  flash: number;
}

function drawFoot(ctx: Ctx, ankle: V, boot: string) {
  ctx.beginPath();
  ctx.moveTo(ankle.x - 5, ankle.y - 6);
  ctx.lineTo(ankle.x + 3, ankle.y - 7);
  ctx.quadraticCurveTo(ankle.x + 11, ankle.y - 5, ankle.x + 13, ankle.y);
  ctx.quadraticCurveTo(ankle.x + 13, ankle.y + 2.5, ankle.x + 9, ankle.y + 2.5);
  ctx.lineTo(ankle.x - 6, ankle.y + 2.5);
  ctx.quadraticCurveTo(ankle.x - 8, ankle.y, ankle.x - 5, ankle.y - 6);
  ctx.closePath();
  const g = ctx.createLinearGradient(ankle.x, ankle.y - 7, ankle.x, ankle.y + 3);
  g.addColorStop(0, shade(boot, 0.3));
  g.addColorStop(0.6, boot);
  g.addColorStop(1, shade(boot, -0.6));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(ankle.x - 6, ankle.y + 1.2, 15, 1.3);
}

function drawLeg(ctx: Ctx, hip: V, knee: V, foot: V, b: number, p: CharacterDef["palette"], back: boolean) {
  const cloth = back ? shade(p.second, -0.25) : p.second;
  limb(ctx, hip, knee, 9.4 * b, 10.4 * b, 6.8 * b, cloth, 0.35);
  limb(ctx, knee, foot, 6.6 * b, 7.4 * b, 4.6 * b, cloth, 0.28);
  // boot upper
  const bootTop = { x: knee.x + (foot.x - knee.x) * 0.58, y: knee.y + (foot.y - knee.y) * 0.58 };
  limb(ctx, bootTop, foot, 6 * b, 6 * b, 4.9 * b, back ? shade(p.boot, -0.2) : p.boot, 0.5);
  drawFoot(ctx, foot, back ? shade(p.boot, -0.2) : p.boot);
}

function drawArm(ctx: Ctx, sh: V, el: V, hand: V, b: number, p: CharacterDef["palette"], back: boolean) {
  const cloth = back ? shade(p.main, -0.25) : p.main;
  limb(ctx, sh, el, 6.4 * b, 7.2 * b, 5 * b, cloth, 0.38);
  limb(ctx, el, hand, 5 * b, 5.6 * b, 3.7 * b, back ? shade(p.skin, -0.2) : p.skin, 0.35);
  // wrist wrap
  const w0 = { x: el.x + (hand.x - el.x) * 0.58, y: el.y + (hand.y - el.y) * 0.58 };
  limb(ctx, w0, hand, 4.4 * b, 4.5 * b, 3.9 * b, back ? shade(p.second, -0.15) : p.second, 0.5);
  ball(ctx, hand, 4.8, back ? shade(p.skin, -0.2) : p.skin);
}

function bossJointPlate(ctx:Ctx,a:V,b:V,width:number,p:CharacterDef["palette"]){
  const len=Math.hypot(b.x-a.x,b.y-a.y);
  if(len<1)return;
  ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
  const st=len*.15,en=len*.86,w=width;
  polyShade(ctx,[{x:st,y:-w*.8},{x:en,y:-w*.62},{x:len*.91,y:0},{x:en,y:w*.62},{x:st,y:w*.8},{x:len*.08,y:0}],p.main,.32);
  ctx.strokeStyle=p.trim;ctx.lineWidth=.9;ctx.beginPath();
  ctx.moveTo(st+1,-w*.58);ctx.lineTo(en-2,-w*.38);ctx.stroke();
  ctx.strokeStyle=hexAlpha(p.glow,.65);ctx.lineWidth=.8;ctx.beginPath();
  ctx.moveTo(len*.36,-w*.2);ctx.lineTo(len*.70,0);ctx.lineTo(len*.36,w*.2);ctx.stroke();
  ctx.restore();
}

function engravePauldron(ctx:Ctx,c:CharacterDef,b:number){
  const p=c.palette;ctx.save();ctx.clip();
  ctx.fillStyle=shade(p.second,-.08);ctx.beginPath();
  ctx.moveTo(-10*b,1*b);ctx.lineTo(-5*b,-6*b);ctx.lineTo(3*b,-6*b);ctx.lineTo(10*b,0);ctx.lineTo(5*b,5*b);ctx.lineTo(-5*b,5*b);ctx.closePath();ctx.fill();
  ctx.strokeStyle=p.trim;ctx.lineWidth=.9;ctx.stroke();
  ctx.strokeStyle=p.glow;ctx.lineWidth=1.2;ctx.beginPath();
  const n=c.id==="abaddon_ascendido"?3:c.id==="senor_abismo"?2:1;
  for(let i=0;i<n;i++){const x=(i-(n-1)/2)*4*b;ctx.moveTo(x-1.5*b,1*b);ctx.lineTo(x,-3*b);ctx.lineTo(x+1.5*b,1*b);}
  ctx.stroke();ctx.restore();
}

export function drawCharacter(ctx: Ctx, c: CharacterDef, pose: Pose, o: ModelOpts) {
  if (c.id === BROM_ID) { drawBromPreview(ctx); return; }
  const J = solve(pose, o.grounded);
  const p = c.palette;
  const b = c.build;
  const perp: V = { x: Math.cos(pose.lean), y: Math.sin(pose.lean) };
  const at = (base: V, k: number): V => ({ x: base.x + perp.x * k, y: base.y + perp.y * k });
  const along = (k: number): V => ({ x: J.hip.x + (J.neck.x - J.hip.x) * k, y: J.hip.y + (J.neck.y - J.hip.y) * k });
  const flutter = Math.sin(o.t * 8) * 4;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (c.cape) {
    const top = at(J.neck, -11 * b);
    const bottom = at(J.hip, -9 * b);
    const f2 = Math.sin(o.t * 6 + 1) * 3;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.quadraticCurveTo(top.x - 26 - flutter, top.y + 20, top.x - 40 - flutter, top.y + 44);
    ctx.quadraticCurveTo(bottom.x - 34 - f2, bottom.y + 34, bottom.x - 30 - flutter, bottom.y + 30);
    ctx.quadraticCurveTo(bottom.x - 14, bottom.y + 18, bottom.x, bottom.y);
    ctx.closePath();
    const g = ctx.createLinearGradient(top.x, top.y, top.x - 40, top.y + 44);
    const capeColor=c.boss&&animeEnabled()&&c.id!=="abaddon"?p.main:p.cape;
    g.addColorStop(0, shade(capeColor, 0.12));
    g.addColorStop(0.5, shade(capeColor, -0.25));
    g.addColorStop(1, shade(capeColor, -0.65));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    if(c.boss&&animeEnabled()){
      ctx.save();ctx.clip();ctx.strokeStyle=hexAlpha(p.trim,.85);ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(top.x-4,top.y+3);
      ctx.quadraticCurveTo(top.x-27-flutter,top.y+24,top.x-37-flutter,top.y+44);
      ctx.quadraticCurveTo(bottom.x-25-f2,bottom.y+30,bottom.x-27-flutter,bottom.y+27);
      ctx.stroke();ctx.restore();
    }
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(top.x - i * 6, top.y + 6 + i * 3);
      ctx.quadraticCurveTo(top.x - 16 - i * 7 - flutter * 0.5, top.y + 24 + i * 6, top.x - 22 - i * 7 - flutter, top.y + 40 + i * 2);
      ctx.stroke();
    }
  }

  if (c.scarf) {
    const s0 = at(J.neck, -2);
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.quadraticCurveTo(s0.x - 12, s0.y + 2 + flutter * 0.4, J.neck.x - 28 - flutter, J.neck.y + 12);
    ctx.stroke();
    ctx.strokeStyle = shade(p.trim, -0.1);
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // Back leg and arm
  drawLeg(ctx, J.bHip, J.bKnee, J.bFoot, b, p, true);
  drawArm(ctx, J.bSh, J.bEl, J.bHand, b, p, true);
  if(c.boss&&animeEnabled()){
    bossJointPlate(ctx,J.bHip,J.bKnee,5.5*b,p);
    bossJointPlate(ctx,J.bKnee,J.bFoot,4.1*b,p);
    bossJointPlate(ctx,J.bEl,J.bHand,3.4*b,p);
  }

  // Torso: broad chest tapering to the waist
  const bSh = at(along(0.97), -11 * b);
  const fSh = at(along(0.97), 13 * b);
  const fCh = at(along(0.78), 15.5 * b);
  const fWa = at(along(0.36), 10 * b);
  const fHi = at(along(0.02), 11 * b);
  const bHi = at(along(0.02), -10 * b);
  const bWa = at(along(0.36), -9 * b);
  const bCh = at(along(0.74), -13 * b);

  ctx.beginPath();
  ctx.moveTo(bSh.x, bSh.y);
  ctx.quadraticCurveTo(along(1.04).x, along(1.04).y - 1, fSh.x, fSh.y);
  ctx.quadraticCurveTo(fCh.x, fCh.y, fWa.x, fWa.y);
  ctx.lineTo(fHi.x, fHi.y);
  ctx.lineTo(bHi.x, bHi.y);
  ctx.lineTo(bWa.x, bWa.y);
  ctx.quadraticCurveTo(bCh.x, bCh.y, bSh.x, bSh.y);
  ctx.closePath();
  const mid = along(0.5);
  const tg = ctx.createLinearGradient(at(mid, 14 * b).x, at(mid, 14 * b).y, at(mid, -12 * b).x, at(mid, -12 * b).y);
  tg.addColorStop(0, shade(p.main, 0.1));
  tg.addColorStop(0.28, shade(p.main, 0.3));
  tg.addColorStop(0.62, p.main);
  tg.addColorStop(1, shade(p.main, -0.6));
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if(c.boss&&animeEnabled()){
    ctx.save();ctx.clip();
    // Three articulated cuirass plates and inset emblem, following the torso.
    for(let i=0;i<3;i++){
      const u=.88-i*.23,v=u-.20,w=(14-i*2)*b;
      polyShade(ctx,[at(along(u),-w),at(along(u),w),at(along(v),w*.69),at(along(v-.045),0),at(along(v),-w*.69)],i%2?p.second:p.main,.30);
      ctx.strokeStyle=p.trim;ctx.lineWidth=.9;ctx.beginPath();
      const a=at(along(u-.015),-w*.85),z=at(along(u-.015),w*.85);
      ctx.moveTo(a.x,a.y);ctx.lineTo(z.x,z.y);ctx.stroke();
    }
    const core=along(.65);
    ctx.save();ctx.translate(core.x,core.y);ctx.rotate(pose.lean);
    const crest=c.id==="abaddon_ascendido"?6:c.id==="senor_abismo"?5:4;
    ctx.fillStyle=shade(p.second,-.40);ctx.strokeStyle=p.trim;ctx.lineWidth=1.1;
    ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(crest+3,-3);ctx.lineTo(crest+2,4);ctx.lineTo(0,8);ctx.lineTo(-crest-2,4);ctx.lineTo(-crest-3,-3);ctx.closePath();ctx.fill();ctx.stroke();
    if(c.id==="abaddon_ascendido"){
      ctx.strokeStyle=p.glow;ctx.beginPath();ctx.moveTo(-5,3);ctx.lineTo(0,-6);ctx.lineTo(5,3);ctx.lineTo(0,1);ctx.closePath();ctx.stroke();
    }else if(c.id==="senor_abismo"){
      ctx.strokeStyle=p.glow;ctx.beginPath();ctx.moveTo(-5,-3);ctx.lineTo(-3,4);ctx.lineTo(0,-2);ctx.lineTo(3,4);ctx.lineTo(5,-3);ctx.stroke();
    }else{
      polyShade(ctx,[{x:0,y:-5},{x:3,y:0},{x:0,y:5},{x:-3,y:0}],p.glow,.38);
    }
    ctx.restore();ctx.restore();
  }
  // Chest opening showing skin, fabric folds
  ctx.beginPath();
  ctx.moveTo(at(along(0.99), -2).x, at(along(0.99), -2).y);
  ctx.lineTo(at(along(0.99), 8 * b).x, at(along(0.99), 8 * b).y);
  ctx.lineTo(at(along(0.84), 2 * b).x, at(along(0.84), 2 * b).y);
  ctx.closePath();
  ctx.fillStyle = c.boss&&animeEnabled()?shade(p.second,-.22):shade(p.skin, -0.18);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const a0 = at(along(0.7 - i * 0.14), 9 * b);
    const a1 = at(along(0.58 - i * 0.14), -4 * b);
    ctx.beginPath();
    ctx.moveTo(a0.x, a0.y);
    ctx.quadraticCurveTo(at(along(0.64 - i * 0.14), 3 * b).x, at(along(0.64 - i * 0.14), 3 * b).y + 2, a1.x, a1.y);
    ctx.stroke();
  }

  // Cold rim light on the back edge
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = hexAlpha(p.glow, 0.32);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(bSh.x, bSh.y);
  ctx.quadraticCurveTo(bCh.x, bCh.y, bWa.x, bWa.y);
  ctx.lineTo(bHi.x, bHi.y);
  ctx.stroke();
  ctx.restore();

  // Belt
  limb(ctx, at(J.hip, -10 * b), at(J.hip, 11 * b), 3.2, 3.4, 3.2, p.trim, 0.5);
  polyShade(
    ctx,
    [at(at(J.hip, 4 * b), 0), { x: at(J.hip, 8 * b).x, y: at(J.hip, 8 * b).y }, { x: at(J.hip, 8 * b).x, y: at(J.hip, 8 * b).y + 6 }, { x: at(J.hip, 4 * b).x, y: at(J.hip, 4 * b).y + 6 }],
    "#cbd5e1",
    0.5,
  );

  // Pauldron on heavy builds
  if (b >= 1.15) {
    ctx.save();
    ctx.translate(J.bSh.x, J.bSh.y - 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5 * b, 7.5 * b, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = metalGradient(ctx, 8, -8, -8, 8, p.trim);
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.stroke();
    if(c.boss&&animeEnabled())engravePauldron(ctx,c,b);
    ctx.restore();
  }

  // Neck
  const nb = at(along(1.0), 0);
  limb(ctx, nb, { x: J.head.x, y: J.head.y + 8 }, 5.4, 5, 4.8, p.skin, 0.5);

  // Front leg
  drawLeg(ctx, J.fHip, J.fKnee, J.fFoot, b, p, false);
  if(c.boss&&animeEnabled()){
    bossJointPlate(ctx,J.fHip,J.fKnee,5.5*b,p);
    bossJointPlate(ctx,J.fKnee,J.fFoot,4.1*b,p);
  }

  drawHead(ctx, c, J, pose, o.t);

  if (b >= 1.15) {
    ctx.save();
    ctx.translate(J.fSh.x, J.fSh.y - 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 10 * b, 8 * b, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = metalGradient(ctx, 9, -9, -9, 9, p.trim);
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.stroke();
    if(c.boss&&animeEnabled())engravePauldron(ctx,c,b);
    ctx.restore();
  }

  drawArm(ctx, J.fSh, J.fEl, J.fHand, b, p, false);
  if(c.boss&&animeEnabled()){
    bossJointPlate(ctx,J.fSh,J.fEl,4.6*b,p);
    bossJointPlate(ctx,J.fEl,J.fHand,3.4*b,p);
  }
  drawWeapon(ctx, c, J, o.t);

  if (o.flash > 0) {
    const m = { x: (J.neck.x + J.hip.x) / 2, y: (J.neck.y + J.hip.y) / 2 };
    const k = Math.min(0.35, o.flash * 3);
    const g = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, 48);
    g.addColorStop(0, `rgba(255,255,255,${k})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }

  ctx.restore();
}

/** Draws a fighter in the arena. Feet are at (f.x, f.y). */
export function drawFighter(ctx: Ctx, f: Fighter, t: number, reflection = false, lost = false,acting?:RoundActing) {
  // Boss transformation aura is drawn before either sprite or procedural rig,
  // so it remains visible with every supported character rendering path.
  if (!reflection && f.char.boss && f.bossPhase > 1) {
    const phase = f.bossPhase;
    const pulse = reducedEffects()?.55:0.55 + 0.45 * Math.sin(t * (phase === 3 ? 15 : 9));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const radius = phase === 3 ? 142 : 112;
    const aura = ctx.createRadialGradient(f.x, f.y - 72, 8, f.x, f.y - 72, radius);
    aura.addColorStop(0, hexAlpha(f.char.palette.glow, 0.08 + pulse * 0.16));
    aura.addColorStop(0.55, hexAlpha(phase === 3 ? "#f97316" : f.char.palette.glow, 0.14 + pulse * 0.14));
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 72, radius, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; !reducedEffects()&&i < (phase === 3 ? 16 : 10); i++) {
      const angle = t * (phase === 3 ? 2.2 : 1.2) + i * Math.PI * 2 / 10;
      const orbit = 42 + (i % 3) * 13;
      ctx.fillStyle = hexAlpha(phase === 3 ? "#fb923c" : f.char.palette.glow, 0.35 + pulse * 0.35);
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(angle) * orbit, f.y - 72 + Math.sin(angle) * orbit, phase === 3 ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (!reflection && f.tauntTime > 0 && !f.presenting) {
    // Señal visual compartida por los sprites y el modelo articulado.
    const pulse = 0.85 + 0.15 * Math.sin(t * 18);
    const bx = f.x + f.facing * 38;
    const by = f.y - 158;
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.tauntTime * 3) * pulse;
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - 24, by - 15, 48, 28, 9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - f.facing * 4, by + 12);
    ctx.lineTo(bx - f.facing * 12, by + 23);
    ctx.lineTo(bx + f.facing * 3, by + 12);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("¡JA!", bx, by - 1);
    ctx.restore();
  }
  if (drawSprite(ctx, f, t, reflection, lost,acting)) return;
  const air = Math.max(0, GROUND_Y - f.y);

  if (!reflection) {
    ctx.save();
    const sw = Math.max(16, 40 - air * 0.1);
    const sa = Math.max(0.1, 0.5 - air * 0.0022);
    ctx.translate(f.x, GROUND_Y + 3);
    ctx.scale(1, 0.2);
    const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, sw);
    sg.addColorStop(0, `rgba(0,0,0,${sa})`);
    sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, sw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (f.maxMode) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const pulse = 0.5 + 0.5 * Math.sin(t * 12);
      const g = ctx.createRadialGradient(f.x, f.y - 70, 8, f.x, f.y - 70, 120);
      g.addColorStop(0, hexAlpha(f.char.palette.glow, 0.42 + 0.18 * pulse));
      g.addColorStop(1, hexAlpha(f.char.palette.glow, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 70, 120, 0, Math.PI * 2);
      ctx.fill();
      // rising embers
      for (let i = 0; i < 10; i++) {
        const ph = (t * 0.9 + i * 0.37) % 1;
        const ex = f.x + Math.sin(i * 12.9 + t * 2) * 26;
        const ey = f.y - 6 - ph * 130;
        ctx.fillStyle = hexAlpha(f.char.palette.glow, (1 - ph) * 0.9);
        ctx.beginPath();
        ctx.arc(ex, ey, 1.6 * (1 - ph) + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  const lying = f.downTimer > 0 || f.ko;
  ctx.save();
  ctx.translate(f.x, f.y);
  const stature=statureFactor(f.char);
  ctx.scale(f.facing*stature, stature);
  if(!reflection&&f.char.boss){
    if(acting)ctx.transform(1,0,ceremonyShear(f.char.id,acting),1,0,0);else applyPoseLean(ctx,f,t);
    if(!acting&&cinematicEnabled()&&!reducedEffects()&&f.move&&!lying&&!f.blocking&&!f.stun&&!f.bromCaught&&!f.aldricCaught){
      const a=attackActing(f.char.id,f.move,f.moveTime);ctx.translate(a.offset*.7,0);
    }
  }
  const painted = cellOf(f.char) >= 0;
  if (lying) {
    if (painted) {
      // Cae de espaldas y se levanta al final del derribo.
      const k = f.ko ? 1 : Math.min(1, f.downTimer / 0.3);
      ctx.translate(0, -16 * k);
      ctx.rotate((-Math.PI / 2) * k);
    } else ctx.rotate(-Math.PI / 2);
  }
  if (f.roll > 0) {
    const prog = 1 - f.roll / 0.4;
    ctx.translate(0, -60);
    ctx.rotate(prog * Math.PI * 2);
    ctx.translate(0, 60);
  }
  if (painted) drawBody(ctx, f, { lost, t, reflection });
  else drawCharacter(ctx, f.char, acting?ceremonialRigPose(f.pose,f.char.id,acting):f.pose, { grounded: f.grounded && !lying && f.roll <= 0, t, flash: reflection ? 0 : f.flash });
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
  ctx.save();
  ctx.translate(0, 3);
  ctx.scale(1, 0.2);
  const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  sg.addColorStop(0, "rgba(0,0,0,0.5)");
  sg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawCharacter(ctx, c, IDLE, { grounded: true, t, flash: 0 });
  ctx.restore();
}
