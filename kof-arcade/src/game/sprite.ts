import firstTwoUrl from "./fighters.webp";
import rosterUrl from "./fighters_roster.webp";
import type { Fighter } from "./fighter";

const firstTwo = new Image();
firstTwo.src = firstTwoUrl;
const roster = new Image();
roster.src = rosterUrl;

interface Motion { lean: number; push: number; sx: number; sy: number }
const smooth = new WeakMap<Fighter, Motion>();

function target(f: Fighter, t: number): Motion {
  const g: Motion = { lean: 0, push: 0, sx: 1, sy: 1 + Math.sin(t * 3 + f.side * 2) * 0.008 };
  if (f.move) {
    if (f.moveTime < f.move.startup) Object.assign(g, { lean: -0.12, push: -7, sy: 0.98 });
    else if (f.moveTime < f.move.startup + f.move.active) Object.assign(g, { lean: f.move.button === "kick" ? -0.12 : 0.12, push: 13, sx: 1.025, sy: 0.98 });
  } else if (f.stun > 0) Object.assign(g, { lean: -0.16, push: -7, sy: 0.98 });
  else if (f.blocking) Object.assign(g, { lean: -0.06, sx: 0.98 });
  else if (!f.grounded) Object.assign(g, { lean: f.vy < 0 ? 0.08 : -0.06, sy: 1.015 });
  else if (Math.abs(f.vx) > 20) g.sy += Math.abs(Math.sin(t * 12)) * 0.018;
  if (f.crouching) { g.sy *= 0.82; g.sx *= 1.04; }
  return g;
}

/** First two fighters use dedicated full-body pose cells; the remaining roster keeps its original atlas. */
export function drawSprite(ctx: CanvasRenderingContext2D, f: Fighter, t: number, reflection: boolean): boolean {
  const isAldric = f.char.id === "f1";
  const isBrom = f.char.id === "f2";
  if (isAldric || isBrom) {
    if (!firstTwo.complete || !firstTwo.naturalWidth) return true;
    const offset = isAldric ? 0 : 8;
    let pose = 0; // idle
    if (f.downTimer > 0 || (f.ko && f.grounded)) pose = 7;
    else if (f.stun > 0 || f.flash > 0) pose = 6;
    else if (f.blocking) pose = 4;
    else if (!f.grounded) pose = 5;
    else if (f.move) {
      const special = f.move.button === "super" || f.move.kind === "projectile";
      pose = special ? 5 : (f.move.button === "kick" ? 3 : 2);
    } else if (Math.abs(f.vx) > 20 || f.dash > 0) pose = 1;
    else if (f.won) pose = 0;

    const sx = 320, sy = 340;
    const cell = offset + pose;
    const goal = target(f, t);
    const g = smooth.get(f) ?? { ...goal };
    if (!reflection) {
      for (const k of ["lean", "push", "sx", "sy"] as const) g[k] += (goal[k] - g[k]) * 0.28;
      smooth.set(f, g);
    }
    const height = 224 * (isBrom ? 1.08 : 1.02);
    const width = height * (sx / sy);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);
    if (pose === 7) {
      ctx.translate(height * 0.38, -10);
      ctx.rotate(-Math.PI / 2);
    } else {
      ctx.translate(g.push, 0);
      ctx.rotate(g.lean);
    }
    ctx.scale(g.sx, g.sy);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(firstTwo, (cell % 4) * sx, Math.floor(cell / 4) * sy, sx, sy, -width / 2, -height, width, height);
    if (f.flash > 0 && !reflection) {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = Math.min(0.65, f.flash * 2);
      ctx.drawImage(firstTwo, (cell % 4) * sx, Math.floor(cell / 4) * sy, sx, sy, -width / 2, -height, width, height);
    }
    ctx.restore();
    return true;
  }

  if (!roster.complete) return true;
  if (!roster.naturalWidth) return false;
  const cell = f.char.id === "f7" ? 12 : Number(f.char.id.replace("f", "")) - 1;
  const goal = target(f, t);
  const g = smooth.get(f) ?? { ...goal };
  if (!reflection) {
    for (const k of ["lean", "push", "sx", "sy"] as const) g[k] += (goal[k] - g[k]) * 0.28;
    smooth.set(f, g);
  }
  const h = 150 * (0.94 + f.char.build * 0.06);
  const w = h * (2 / 3);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (f.downTimer > 0 || (f.ko && f.grounded)) { ctx.translate(h * 0.4, -18); ctx.rotate(-Math.PI / 2); }
  else { ctx.translate(g.push, 0); ctx.rotate(g.lean); }
  ctx.scale(g.sx, g.sy);
  if (f.move || f.dash > 0) {
    ctx.globalAlpha = 0.3; ctx.drawImage(roster, (cell % 10) * 200, Math.floor(cell / 10) * 300, 200, 300, -w / 2 - 12, -h, w, h);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(roster, (cell % 10) * 200, Math.floor(cell / 10) * 300, 200, 300, -w / 2, -h, w, h);
  ctx.restore();
  return true;
}
