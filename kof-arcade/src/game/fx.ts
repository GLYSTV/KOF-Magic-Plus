import { GROUND_Y, HEIGHT, WIDTH } from "./types";
import type { FightEngine } from "./engine";
import type { Fighter } from "./fighter";
import { hexAlpha } from "./model";

type Ctx = CanvasRenderingContext2D;
// r rayo · f fuego · h hielo · n naturaleza · s sombra · e energía · a aire · l luz (orden de los 30)
const ELEMENTS = "rensfhhnfesehfnlelersfeaelaeel";
const rnd = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
const elementOf = (id: string) => (id.startsWith("f") ? ELEMENTS[Number(id.slice(1)) - 1] : "s");

/** Partículas propias de cada elemento alrededor de un punto. */
function burst(ctx: Ctx, el: string, color: string, x: number, y: number, radius: number, t: number, count = 14) {
  ctx.save();
  ctx.globalCompositeOperation = el === "s" || el === "n" ? "source-over" : "lighter";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const life = (t * 1.8 + rnd(i)) % 1;
    const a = rnd(i + 9) * Math.PI * 2 + (el === "a" ? t * 9 : 0);
    const d = radius * (0.25 + life * 0.75);
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d - (el === "f" ? life * radius : 0);
    const s = 3 + rnd(i + 3) * 6;
    ctx.globalAlpha = 1 - life * 0.8;
    ctx.beginPath();
    if (el === "r") {
      ctx.moveTo(x, y);
      for (let k = 1; k <= 4; k++) {
        const j = rnd(i + k + Math.floor(t * 20)) * 18 - 9;
        ctx.lineTo(x + ((px - x) * k) / 4 + j, y + ((py - y) * k) / 4 - j);
      }
      ctx.stroke();
      continue;
    }
    if (el === "h") {
      ctx.moveTo(px, py - s * 2);
      ctx.lineTo(px + s * 0.6, py);
      ctx.lineTo(px, py + s * 2);
      ctx.lineTo(px - s * 0.6, py);
    } else if (el === "n") ctx.ellipse(px, py, s * 1.4, s * 0.5, a + t * 6, 0, Math.PI * 2);
    else if (el === "a") {
      ctx.arc(x, y, d, a, a + 1.1);
      ctx.stroke();
      continue;
    } else if (el === "l") {
      ctx.moveTo(px - s * 2, py);
      ctx.lineTo(px, py - 1.5);
      ctx.lineTo(px + s * 2, py);
      ctx.lineTo(px, py + 1.5);
    } else ctx.arc(px, py, el === "s" ? s * 1.8 : s * 0.7, 0, Math.PI * 2);
    ctx.fill();
    if (el === "s") ctx.stroke();
  }
  ctx.restore();
}

/** Poderes, impactos y definitivos. Se dibuja dentro de la cámara. */
export function drawPowers(ctx: Ctx, e: FightEngine, t: number) {
  for (const f of e.fighters) defenseAura(ctx, f, t);
  e.fighters.forEach((f, idx) => {
    // Prisión glacial: anillos, fragmentos y contorno de hielo alrededor del objetivo.
    if (f.iceLock > 0) {
      const q = Math.max(0, Math.min(1, f.iceLock / 0.82));
      const pulse = 0.5 + 0.5 * Math.sin(t * 18);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = `rgba(125,220,255,${0.48 + pulse * 0.32})`;
      ctx.lineWidth = 3;
      ctx.shadowColor = "#67e8f9";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - 68, 34 + pulse * 4, 68, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(220,250,255,${0.35 + q * 0.35})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + t * 0.35;
        const x1 = f.x + Math.cos(a) * 28;
        const y1 = f.y - 68 + Math.sin(a) * 54;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + Math.cos(a) * 17, y1 + Math.sin(a) * 24);
        ctx.stroke();
      }
      ctx.restore();
    }
    const m = f.move;
    if (!m || !m.motion) return;
    const el = elementOf(f.char.id);
    const color = f.char.palette.glow;
    const rival = e.fighters[1 - idx];
    if (m.cost >= 200 || m.tier==="max" || m.tier==="hidden") {
      // Definitivo: se oscurece el escenario y la tormenta cae sobre el rival.
      ctx.save();
      ctx.fillStyle = "rgba(0,0,12,0.55)";
      ctx.fillRect(-WIDTH, -HEIGHT, WIDTH * 3, HEIGHT * 3);
      ctx.restore();
      burst(ctx, el, color, f.x, f.y - 70, 100, t, 24);
      if (f.moveTime >= m.startup) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = color;
        for (let i = -2; i <= 2; i++) {
          const x = rival.x + i * 42;
          ctx.globalAlpha = 0.18 + 0.2 * rnd(i + Math.floor(t * 14));
          ctx.fillRect(x - 9, GROUND_Y - 340, 18, 340);
          burst(ctx, el, color, x, GROUND_Y - 20 - rnd(i + 5) * 110, 55, t + i, 9);
        }
        // Aldric: el definitivo se representa como un tajo de espada atravesado
        // por relámpagos, en lugar de la tormenta genérica de otros personajes.
        if (f.char.id === "f1") {
          const pulse = 0.65 + 0.35 * Math.sin(t * 26);
          ctx.strokeStyle = "#dbeafe";
          ctx.shadowColor = "#38bdf8";
          ctx.shadowBlur = 24;
          ctx.lineWidth = 5 + pulse * 3;
          for (let bolt = 0; bolt < 3; bolt++) {
            const bx = rival.x + (bolt - 1) * 54;
            const top = GROUND_Y - 350 - bolt * 18;
            ctx.beginPath();
            ctx.moveTo(bx - 18, top);
            ctx.lineTo(bx + 8, top + 54);
            ctx.lineTo(bx - 12, top + 91);
            ctx.lineTo(bx + 20, top + 142);
            ctx.lineTo(bx, GROUND_Y - 22);
            ctx.stroke();
          }
          ctx.strokeStyle = "#60a5fa";
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(f.x + f.facing * 18, f.y - 112);
          ctx.quadraticCurveTo((f.x + rival.x) / 2, f.y - 245, rival.x - f.facing * 20, rival.y - 92);
          ctx.stroke();
          ctx.restore();
        } else if (f.char.id === "f2") {
          // Brom: grietas y ondas de choque a ras del suelo, sin columnas mágicas genéricas.
          const pulse = 0.7 + 0.3 * Math.sin(t * 24);
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = "#ef4444";
          ctx.shadowColor = "#dc2626";
          ctx.shadowBlur = 22;
          ctx.lineWidth = 8;
          for (let ring = 0; ring < 3; ring++) {
            ctx.beginPath();
            ctx.ellipse(rival.x, GROUND_Y - 8, 48 + ring * 48 + pulse * 12, 12 + ring * 5, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.strokeStyle = "#fee2e2";
          ctx.lineWidth = 3;
          for (let crack = -3; crack <= 3; crack++) {
            const cx = rival.x + crack * 24;
            ctx.beginPath();
            ctx.moveTo(cx - 16, GROUND_Y - 5);
            ctx.lineTo(cx, GROUND_Y - 22 - (Math.abs(crack) % 2) * 12);
            ctx.lineTo(cx + 12, GROUND_Y - 3);
            ctx.stroke();
          }
          for (let rock = 0; rock < 9; rock++) {
            const rx = rival.x + (rock - 4) * 28;
            const lift = 18 + ((rock * 17 + Math.floor(t * 30)) % 42);
            ctx.fillStyle = rock % 2 ? "#7f1d1d" : "#b91c1c";
            ctx.beginPath();
            ctx.moveTo(rx - 7, GROUND_Y - 4);
            ctx.lineTo(rx, GROUND_Y - lift);
            ctx.lineTo(rx + 9, GROUND_Y - 5);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        } else {
          ctx.restore();
        }
      }
      ctx.save();
      ctx.font = "italic 900 22px Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillText(m.name.toUpperCase(), (f.x + rival.x) / 2, GROUND_Y - 185);
      ctx.restore();
    } else if (f.moveTime < m.startup + m.active) {
      burst(ctx, el, color, f.x + f.facing * 45, f.y - 80, m.cost ? 80 : 45, t, m.cost ? 22 : 12);
    }
  });
  for (const p of e.projectiles) burst(ctx, elementOf(e.fighters[p.owner].char.id), p.move.projectile?.glow ?? "#fff", p.x, GROUND_Y - p.height, p.box.w * 0.8, t);
  for (const fx of e.effects) if (fx.kind === "hit") burst(ctx, "l", "#fde68a", fx.x, fx.y, 20 + fx.t * 130, fx.t, 12);
}

/** Barrera, ráfaga, estela de esquiva y aura de las defensas especiales. */
function defenseAura(ctx: Ctx, f: Fighter, t: number) {
  const d = f.defense;
  const b = f.buff;
  if (!d && !b) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (d) {
    const q = Math.max(0, Math.min(1, 1 - f.defTime / Math.max(0.05, d.duration)));
    const col = d.color;
    if (d.type === "shield" || d.type === "counter") {
      const rad = 62;
      const g = ctx.createRadialGradient(f.x, f.y - 76, rad * 0.5, f.x, f.y - 76, rad);
      g.addColorStop(0, hexAlpha(col, 0.05));
      g.addColorStop(0.85, hexAlpha(col, 0.35 + 0.1 * Math.sin(t * 20)));
      g.addColorStop(1, hexAlpha(col, 0.8));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(f.x + f.facing * 8, f.y - 76, rad * 0.85, rad * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (d.type === "repel") {
      for (let i = 0; i < 3; i++) {
        const k = Math.max(0, Math.min(1, q * 1.6 - i * 0.2));
        ctx.strokeStyle = hexAlpha(col, (1 - k) * 0.9);
        ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y - 70, 24 + k * (d.range ?? 120), 30 + k * 60, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (d.type === "dodge") {
      const dir = f.dashVx !== 0 ? Math.sign(f.dashVx) : f.facing;
      for (let i = 1; i <= 5; i++) {
        ctx.fillStyle = hexAlpha(col, Math.max(0, 0.28 - i * 0.045));
        ctx.beginPath();
        ctx.ellipse(f.x - dir * i * 16, f.y - 75, 20, 62, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (b) {
    const col = b.color;
    const pulse = 0.5 + 0.5 * Math.sin(t * 10);
    const g = ctx.createRadialGradient(f.x, f.y - 75, 8, f.x, f.y - 75, 95);
    g.addColorStop(0, hexAlpha(col, 0.35 + 0.15 * pulse));
    g.addColorStop(1, hexAlpha(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 75, 95, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    for (let i = 0; i < 8; i++) {
      const ph = (t * 1.1 + i * 0.13) % 1;
      ctx.globalAlpha = 1 - ph;
      ctx.fillRect(f.x + Math.sin(i * 7.3 + t * 2) * 26, f.y - ph * 140, 3, 3);
    }
  }
  ctx.restore();
}
