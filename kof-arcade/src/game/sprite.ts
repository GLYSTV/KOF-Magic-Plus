import sheetUrl from "./fighters.webp";
import type { Fighter } from "./fighter";

/** Lámina 10 x 3 con los luchadores recortados (celdas de 200 x 300). */
const sheet = new Image();
sheet.src = sheetUrl;

interface Motion { lean: number; push: number; sx: number; sy: number }
const smooth = new WeakMap<Fighter, Motion>();

/** Arte de cada luchador. El nº 7 y el jefe usan por ahora una variante de color de otro. */
function art(id: string): { cell: number; filter: string } {
  if (id === "f7") return { cell: 12, filter: "hue-rotate(-35deg) saturate(1.3)" };
  if (!id.startsWith("f")) return { cell: 3, filter: "hue-rotate(95deg) saturate(1.6) brightness(0.8)" };
  return { cell: Number(id.slice(1)) - 1, filter: "none" };
}

function target(f: Fighter, t: number): Motion {
  const g: Motion = { lean: 0, push: 0, sx: 1, sy: 1 + Math.sin(t * 3 + f.side * 2) * 0.012 };
  const m = f.move;
  if (m) {
    const kick = m.button === "kick";
    if (f.moveTime < m.startup) Object.assign(g, { lean: -0.2, push: -14, sy: 0.96 });
    else if (f.moveTime < m.startup + m.active) Object.assign(g, { lean: kick ? -0.24 : 0.24, push: 34, sx: 1.08, sy: 0.96 });
  } else if (f.won) {
    g.sy = 1.04 + Math.abs(Math.sin(t * 5)) * 0.05;
  } else if (f.stun > 0) Object.assign(g, { lean: -0.28, push: -10, sy: 0.95 });
  else if (f.blocking) Object.assign(g, { lean: -0.09, sx: 0.95 });
  else if (!f.grounded) Object.assign(g, { lean: f.vy < 0 ? 0.12 : -0.08, sy: 1.04 });
  else if (Math.abs(f.vx) > 20) {
    g.lean = 0.1 * Math.sign(f.vx * f.facing);
    g.sy += Math.abs(Math.sin(t * 13)) * 0.03;
  }
  if (f.crouching) {
    g.sy *= 0.74;
    g.sx *= 1.08;
  }
  return g;
}

export function drawSprite(ctx: CanvasRenderingContext2D, f: Fighter, t: number, reflection: boolean): boolean {
  // Piloto de calidad: los dos primeros luchadores usan el rig articulado de
  // model.ts, el mismo sistema que dibuja sus vistas previas en selección.
  // Evita recortar celdas de un atlas que no está organizado en una cuadrícula real.
  if (f.char.id === "f1" || f.char.id === "f2") return false;
  if (!sheet.complete) return true; // mientras carga no se muestra ningún muñeco
  if (!sheet.naturalWidth) return false;
  const { cell, filter } = art(f.char.id);

  const goal = target(f, t);
  const g = smooth.get(f) ?? goal;
  if (!reflection) {
    for (const k of ["lean", "push", "sx", "sy"] as const) g[k] += (goal[k] - g[k]) * 0.35;
    smooth.set(f, g);
  }

  const m = f.move;
  const striking = !!m && f.moveTime >= m.startup && f.moveTime < m.startup + m.active;
  const h = 150 * (0.94 + f.char.build * 0.06);
  const w = h * (2 / 3);
  const draw = (dx = 0) => ctx.drawImage(sheet, (cell % 10) * 200, Math.floor(cell / 10) * 300, 200, 300, -w / 2 + dx, -h, w, h);

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (f.downTimer > 0 || (f.ko && f.grounded)) {
    ctx.translate(h * 0.4, -18);
    ctx.rotate(-Math.PI / 2);
  } else if (f.roll > 0) {
    ctx.translate(0, -h * 0.35);
    ctx.rotate((1 - f.roll / 0.4) * Math.PI * 2);
    ctx.translate(0, h * 0.35);
    ctx.scale(1, 0.7);
  } else {
    ctx.translate(g.push, 0);
    ctx.rotate(g.lean);
  }
  ctx.scale(g.sx, g.sy);
  if (filter !== "none") ctx.filter = filter;

  // Estela de movimiento al golpear, correr o esquivar.
  if (!reflection && (striking || f.dash > 0 || f.roll > 0)) {
    const alpha = ctx.globalAlpha;
    for (const step of [2, 1]) {
      ctx.globalAlpha = alpha * (0.3 / step);
      draw(-step * 16);
    }
    ctx.globalAlpha = alpha;
  }
  if (!m && f.stun <= 0 && f.grounded && !f.crouching && f.roll <= 0 && !f.ko && Math.abs(f.vx) > 20) {
    // Al caminar, las dos mitades de las piernas avanzan alternadas.
    const col = (cell % 10) * 200;
    const row = Math.floor(cell / 10) * 300;
    const part = (x: number, y: number, pw: number, ph: number) =>
      ctx.drawImage(sheet, col + x, row + y, pw, ph, -w / 2 + (x / 200) * w, -h + (y / 300) * h, (pw / 200) * w, (ph / 300) * h);
    for (const side of [0, 1]) {
      const swing = Math.sin(t * 11 + side * Math.PI);
      ctx.save();
      ctx.translate(0, -h * 0.42);
      ctx.rotate(swing * 0.08);
      ctx.translate(0, h * 0.42 - Math.max(0, swing) * 6);
      part(side * 100, 170, 100, 130);
      ctx.restore();
    }
    part(0, 0, 200, 182);
  } else draw();
  if (f.flash > 0 && !reflection) {
    ctx.globalCompositeOperation = "lighter";
    draw();
  }
  ctx.restore();

  if (!reflection && (striking || f.blocking)) {
    ctx.save();
    ctx.translate(f.x, f.y - 80);
    ctx.scale(f.facing, 1);
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = f.char.palette.glow;
    ctx.lineCap = "round";
    for (const [width, alpha] of [[14, 0.3], [5, 0.9]]) {
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      if (striking) ctx.arc(20, m?.button === "kick" ? 30 : -10, 52, -1, 1);
      else ctx.arc(0, 0, 46, -0.8, 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }
  return true;
}
