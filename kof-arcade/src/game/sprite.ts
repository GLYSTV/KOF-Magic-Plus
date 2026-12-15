import atlasUrl from "./pilots_atlas.png";
import type { Fighter } from "./fighter";

/**
 * Sprite atlas for the two pilot fighters.
 * 4 columns x 4 rows; every cell is 306 x 322 px.
 * Rey Aldric: cells 0-7. Brom: cells 8-15.
 * Per fighter: idle, run, weapon attack, kick, guard, jump, hurt, knockdown.
 */
const atlas = new Image();
atlas.decoding = "async";
atlas.src = atlasUrl;
const FRAME_W = 306;
const FRAME_H = 322;
const COLS = 4;
const ROWS = 4;
const FRAME_COUNT = COLS * ROWS;

function pilotBase(id: string): number | null {
  if (id === "f1") return 0;
  if (id === "f2") return 8;
  return null;
}

function localFrame(f: Fighter, t: number): number {
  // Knockout takes priority over every other state.
  if (f.ko || f.downTimer > 0) return 7;
  if (f.stun > 0 || f.flash > 0) return 6;
  if (!f.grounded) return 5;
  if (f.blocking) return 4;
  if (f.crouching) return 4;

  if (f.move) {
    const elapsed = f.moveTime;
    const activeStart = f.move.startup;
    const activeEnd = activeStart + f.move.active;
    if (elapsed < activeStart) return 0; // readable anticipation
    if (f.move.button === "kick") return 3;
    return elapsed < activeEnd ? 2 : 0;
  }

  if (Math.abs(f.vx) > 18 || f.dash > 0) {
    // Two distinct running poses create a visible stride cycle.
    return Math.floor(t * 9) % 2 === 0 ? 1 : 0;
  }

  // Subtle idle breathing by alternating between the neutral and stride pose.
  return Math.floor(t * 1.8) % 4 === 0 ? 1 : 0;
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  t: number,
  reflection: boolean,
): boolean {
  const base = pilotBase(f.char.id);
  if (base === null) return false;

  // While the image is loading (or if it fails), let model.ts draw its
  // procedural fighter instead of hiding the character for a blank frame.
  if (!atlas.complete || !atlas.naturalWidth || !atlas.naturalHeight) return false;

  const frame = Math.max(0, Math.min(FRAME_COUNT - 1, base + localFrame(f, t)));
  const sx = (frame % COLS) * FRAME_W;
  const sy = Math.floor(frame / COLS) * FRAME_H;

  // Larger full-body scale; Brom is deliberately broader and slightly taller.
  const baseScale = f.char.id === "f2" ? 0.72 : 0.68;
  const scale = baseScale * (0.96 + f.char.build * 0.04);
  const drawW = FRAME_W * scale;
  const drawH = FRAME_H * scale;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(atlas, sx, sy, FRAME_W, FRAME_H, -drawW * 0.5, -drawH, drawW, drawH);

  // Brief additive flash on hit without drawing a second opaque silhouette.
  if (!reflection && f.flash > 0) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = Math.min(0.42, f.flash * 2.2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-drawW * 0.5, -drawH, drawW, drawH);
  }
  ctx.restore();
  return true;
}
