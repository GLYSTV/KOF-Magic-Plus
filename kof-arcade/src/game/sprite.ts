import duoSheetUrl from "./duo_sprites.png";
import originalSheetUrl from "./fighters_original.webp";
import type { Fighter } from "./fighter";

const duoSheet = new Image();
duoSheet.src = duoSheetUrl;
const originalSheet = new Image();
originalSheet.src = originalSheetUrl;

// The new 4x4 sheet contains 8 poses for Rey Aldric (cells 0-7)
// and 8 poses for Brom (cells 8-15). Other roster members keep their
// original artwork until their own sprite sheets are produced.
const COLS = 4;
const ROWS = 4;
const CELL_W = 1222 / COLS;
const CELL_H = 1287 / ROWS;

type PoseName = "idle" | "walk" | "attack" | "kick" | "guard" | "jump" | "hurt" | "down";
const POSE_INDEX: Record<PoseName, number> = {
  idle: 0, walk: 1, attack: 2, kick: 3, guard: 4, jump: 5, hurt: 6, down: 7,
};

function poseFor(f: Fighter, t: number): PoseName {
  if (f.ko || f.downTimer > 0) return "down";
  if (f.stun > 0 || f.flash > 0) return "hurt";
  if (f.blocking) return "guard";
  if (!f.grounded) return "jump";
  if (f.move) {
    if (f.move.button === "kick") return "kick";
    return "attack";
  }
  if (Math.abs(f.vx) > 20 || f.dash > 0) return "walk";
  return "idle";
}

function drawAtlas(ctx: CanvasRenderingContext2D, f: Fighter, t: number): boolean {
  if (!duoSheet.complete || !duoSheet.naturalWidth) return false;
  const characterOffset = f.char.id === "f1" ? 0 : 8;
  const pose = poseFor(f, t);
  const poseIndex = POSE_INDEX[pose];
  // Small idle breathing variation without deforming the fighter's body.
  const frame = pose === "idle" && Math.sin(t * 3.2) > 0.78 ? 0 : poseIndex;
  const cell = characterOffset + frame;
  const sx = (cell % COLS) * CELL_W;
  const sy = Math.floor(cell / COLS) * CELL_H;
  const scale = f.char.id === "f2" ? 0.49 : 0.47;
  const h = 290 * scale;
  const w = 250 * scale;
  ctx.drawImage(duoSheet, sx, sy, CELL_W, CELL_H, -w / 2, -h, w, h);
  return true;
}

function drawLegacy(ctx: CanvasRenderingContext2D, f: Fighter): boolean {
  if (!originalSheet.complete) return true;
  if (!originalSheet.naturalWidth) return false;
  const index = Math.max(0, Math.min(29, Number(f.char.id.slice(1)) - 1));
  const cellW = originalSheet.naturalWidth / 10;
  const cellH = originalSheet.naturalHeight / 3;
  const h = 150 * (0.94 + f.char.build * 0.06);
  const w = h * (2 / 3);
  ctx.drawImage(originalSheet, (index % 10) * cellW, Math.floor(index / 10) * cellH, cellW, cellH, -w / 2, -h, w, h);
  return true;
}

export function drawSprite(ctx: CanvasRenderingContext2D, f: Fighter, t: number, reflection: boolean): boolean {
  const isPilot = f.char.id === "f1" || f.char.id === "f2";
  const sheetReady = isPilot ? duoSheet.complete && !!duoSheet.naturalWidth : originalSheet.complete && !!originalSheet.naturalWidth;
  if (!sheetReady) return true;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (f.ko || f.downTimer > 0) {
    ctx.translate(0, -12);
    ctx.rotate(-Math.PI / 2);
  }
  if (!reflection && f.flash > 0) {
    ctx.shadowColor = f.char.palette.glow;
    ctx.shadowBlur = 24;
  }
  if (isPilot) drawAtlas(ctx, f, t);
  else drawLegacy(ctx, f);
  ctx.restore();
  return true;
}
