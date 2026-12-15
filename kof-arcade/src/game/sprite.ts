import atlasUrl from "./pilots_atlas.png";
import type { Fighter } from "./fighter";

// 4x4 atlas: Rey Aldric occupies frames 0-7; Brom occupies frames 8-15.
// Each frame is a complete, transparent full-body pose (306 x 322).
const atlas = new Image();
atlas.src = atlasUrl;
const FRAME_W = 306;
const FRAME_H = 322;
const cache = new WeakMap<Fighter, { frame: number; blend: number }>();

function pilotBase(id: string): number | null {
  if (id === "f1") return 0;
  if (id === "f2") return 8;
  return null;
}

function poseFrame(f: Fighter, t: number): number {
  // Frame order per fighter: idle, stride, sword/hammer attack, kick,
  // guard, jump, hit reaction, knockdown.
  if (f.ko || f.downTimer > 0) return 7;
  if (f.stun > 0 || f.flash > 0) return 6;
  if (!f.grounded) return 5;
  if (f.blocking) return 4;
  if (f.move) {
    const kick = f.move.button === "kick";
    const phase = f.moveTime < f.move.startup ? 0 : f.moveTime < f.move.startup + f.move.active ? 1 : 2;
    return kick ? (phase === 0 ? 0 : 3) : (phase === 0 ? 0 : 2);
  }
  if (f.crouching) return 4;
  if (Math.abs(f.vx) > 18 || f.dash > 0) return Math.floor(t * 8) % 2 ? 1 : 0;
  return Math.floor(t * 2.2) % 2 ? 0 : 0;
}

export function drawSprite(ctx: CanvasRenderingContext2D, f: Fighter, t: number, reflection: boolean): boolean {
  const base = pilotBase(f.char.id);
  if (base === null) return false;
  if (!atlas.complete || !atlas.naturalWidth) return true;

  const local = poseFrame(f, t);
  const frame = base + local;
  const sx = (frame % 4) * FRAME_W;
  const sy = Math.floor(frame / 4) * FRAME_H;
  const scale = (f.char.id === "f2" ? 0.59 : 0.54) * (0.94 + f.char.build * 0.06);
  const drawW = FRAME_W * scale;
  const drawH = FRAME_H * scale;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  // Preserve full silhouette and ground contact; never crop at the waist.
  ctx.drawImage(atlas, sx, sy, FRAME_W, FRAME_H, -drawW * 0.5, -drawH, drawW, drawH);
  if (!reflection && f.flash > 0) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(0.55, f.flash * 2.5);
    ctx.drawImage(atlas, sx, sy, FRAME_W, FRAME_H, -drawW * 0.5, -drawH, drawW, drawH);
  }
  ctx.restore();
  return true;
}
