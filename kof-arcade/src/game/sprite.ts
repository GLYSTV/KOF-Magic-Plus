import { SHEETS } from "./sheets";
import type { Fighter } from "./fighter";
import { GROUND_Y } from "./types";

const cache: Record<string, HTMLImageElement> = {};
function load(url: string): HTMLImageElement {
  let img = cache[url];
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = url;
    cache[url] = img;
  }
  return img;
}

/** Último instante en el aire y comienzo de cada caída. */
const lastAir = new WeakMap<Fighter, number>();
const downAt = new WeakMap<Fighter, number>();

/** Cuadro de la hoja nueva de Aldric, o -1 para los demás luchadores. */
function slashFrame(f: Fighter, time: number): number {
  if (!SHEETS[f.char.id]) return -1;
  if (f.ko || f.downTimer > 0) {
    const start = downAt.get(f) ?? time;
    downAt.set(f, start);
    return 34 + Math.min(3, Math.floor(Math.max(0, time - start) * 10));
  }
  downAt.delete(f);
  if (f.stun > 0 || f.flash > 0) return f.flash > 0 ? 32 : 33;
  if (f.won) {
    const seq = SHEETS[f.char.id].winAnim;
    return seq ? seq[Math.floor(time * 5) % seq.length] : SHEETS[f.char.id].win ?? 0;
  }
  if (f.roll > 0) return 20;
  if (!f.grounded) {
    lastAir.set(f, time);
    return f.vy < -450 ? 21 : f.vy < -150 ? 22 : f.vy < 180 ? 23 : 24;
  }
  const m = f.move;
  if (m) {
    const t = Math.max(0, f.moveTime);
    const part = (k: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(k * n)));
    const startK = t / Math.max(0.01, m.startup);
    const endK = (t - m.startup - m.active) / Math.max(0.01, m.recovery);
    const sd = SHEETS[f.char.id];
    if (m.button === "super" && sd.sup) {
      // Transformación: aura, alas y forma final (en la hoja extra si existe).
      const off = sd.ex ? 100 : 0;
      if (t < m.startup) return off + sd.sup[0];
      const a = (t - m.startup) / Math.max(0.01, m.active);
      return off + (t <= m.startup + m.active && a < 0.5 ? sd.sup[1] : sd.sup[2]);
    }
    if (m.motion && m.button !== "super" && sd.spec) {
      if (t < m.startup) return sd.spec[0];
      if (t <= m.startup + m.active) return sd.spec[1 + part((t - m.startup) / Math.max(0.01, m.active), 2)];
      return sd.spec[3];
    }
    if (m.button === "kick") {
      if (t < m.startup) return 26 + part(startK, 2);
      return t <= m.startup + m.active ? 28 : 29;
    }
    if (t < m.startup) return part(startK, 4);
    if (t <= m.startup + m.active) return 4 + part((t - m.startup) / Math.max(0.01, m.active), 4);
    return 8 + part(endK, 4);
  }
  if (f.blocking) return 30 + (Math.floor(time * 4) % 2);
  if (f.crouching) return 20;
  if (time - (lastAir.get(f) ?? -1) < 0.12) return 25;
  if (f.dash > 0 || Math.abs(f.vx) > 18) {
    // Al retroceder, el ciclo de pasos se reproduce al revés.
    const i = Math.floor(time * (f.dash > 0 ? 18 : 11)) % 8;
    return 12 + (f.vx * f.facing < 0 ? 7 - i : i);
  }
  const idle = SHEETS[f.char.id].idle;
  if (idle !== undefined) return idle;
  return [0, 1, 0, 11][Math.floor(time * 4) % 4];
}

/**
 * Dibuja a Aldric, Brom y Vel con sus hojas de animación. Devuelve false para el
 * resto del elenco o mientras la hoja no está lista, y se usa el modelo 3D.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  time: number,
  reflection: boolean,
): boolean {
  const sheet = SHEETS[f.char.id];
  const img = sheet ? load(sheet.url) : undefined;
  if (!sheet || !img || !img.complete || img.naturalWidth === 0) return false;

  let extra = slashFrame(f, time);
  const exImg = sheet.ex ? load(sheet.ex.url) : undefined;
  const isEx = extra >= 100 && !!exImg && exImg.complete && exImg.naturalWidth > 0;
  if (extra >= 100 && !isEx) extra = 0;
  const fi = isEx ? extra - 100 : extra;
  const [bx, by, bw, bh] = isEx ? sheet.ex!.frames[fi] : sheet.frames[fi];
  const footX = isEx ? sheet.ex!.foot[fi] : sheet.foot[fi];
  const mult = isEx ? sheet.ex!.mult : (sheet.mult[fi] ?? 1);
  const srcImg = isEx ? exImg! : img;

  // Todas las poses quedan ancladas por los pies sobre la misma línea de suelo.
  const baseScale = f.char.id === "f2" ? 0.72 : 0.68;
  const scale = baseScale * (0.96 + f.char.build * 0.04) * mult;
  const drawW = bw * scale;
  const drawH = bh * scale;

  // Animación procedural: da peso e inercia a las poses dibujadas.
  const air = Math.max(0, GROUND_Y - f.y);
  const lying = f.ko || f.downTimer > 0;
  const moving = f.grounded && !f.move && !lying && Math.abs(f.vx) > 18;
  const forward = Math.sign(f.vx) * f.facing;
  const step = Math.sin(time * (f.dash > 0 ? 24 : 15));
  let dx = 0, dy = 0, rot = 0, sx2 = 1, sy2 = 1;
  if ((f.stun > 0 || f.flash > 0) && slashFrame(f, time) >= 0) {
    dx = -8;
  } else if (f.stun > 0 || f.flash > 0) {
    dx = -10 - f.flash * 30;
    rot = -0.12;
  } else if (f.roll > 0) {
    rot = (1 - f.roll / 0.4) * Math.PI * 2;
  } else if (f.move && !lying && slashFrame(f, time) < 0) {
    const m = f.move;
    const t = Math.max(0, f.moveTime);
    if (t < m.startup) {
      const k = t / Math.max(0.01, m.startup); // toma impulso
      dx = -12 * k; rot = -0.1 * k; sy2 = 1 - 0.04 * k;
    } else {
      const k = Math.max(0, 1 - (t - m.startup) / Math.max(0.05, m.active + m.recovery)); // estocada y regreso
      dx = 30 * k; rot = 0.12 * k; sx2 = 1 + 0.07 * k; sy2 = 1 - 0.03 * k;
    }
  } else if (!f.grounded && slashFrame(f, time) < 0) {
    rot = Math.max(-0.16, Math.min(0.16, f.vy * 0.00018 + forward * 0.08));
    sy2 = 1 + Math.min(0.08, Math.abs(f.vy) * 0.00008);
    sx2 = 2 - sy2;
  } else if (moving && (slashFrame(f, time) < 0 || sheet.bob)) {
    dy = -Math.abs(step) * 6;
    rot = forward * 0.07 + step * 0.025;
    sy2 = 1 + Math.abs(step) * 0.025;
  } else if (!lying) {
    const breathe = Math.sin(time * 3.2 + (f.facing > 0 ? 0 : 2));
    sy2 = 1 + breathe * 0.018;
    sx2 = 1 - breathe * 0.01;
    rot = Math.sin(time * 1.6) * 0.012;
  }

  if (!reflection) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.45 - air * 0.002)})`;
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 2, Math.max(22, 52 - air * 0.15), 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.translate(dx, dy);
  if (f.roll > 0) {
    ctx.translate(0, -drawH * 0.45);
    ctx.rotate(rot);
    ctx.translate(0, drawH * 0.45);
  } else ctx.rotate(rot);
  ctx.scale(sx2, sy2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const left = -footX * scale;
  const paint = (offset: number) =>
    ctx.drawImage(srcImg, bx, by, bw, bh, left + offset, -drawH, drawW, drawH);

  // Estela al atacar o correr.
  if (!reflection && (f.dash > 0 || (f.move && f.moveTime >= f.move.startup && f.moveTime <= f.move.startup + f.move.active))) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * 0.18;
    paint(-32);
    ctx.globalAlpha = alpha * 0.32;
    paint(-16);
    ctx.globalAlpha = alpha;
  }
  paint(0);

  // Destello corto al recibir un impacto, solo sobre la silueta.
  if (!reflection && f.flash > 0) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(0.5, f.flash * 2);
    paint(0);
  }
  ctx.restore();
  return true;
}

