/** Efectos visuales propios de cada luchador, según su elemento. */
import type { Fighter, Projectile } from "./fighter";
import { GROUND_Y } from "./types";

type Ctx = CanvasRenderingContext2D;
export type Element = "fuego" | "hielo" | "rayo" | "sombra" | "hojas" | "luz" | "viento" | "metal" | "arcano";

export const ELEMENT_BY_NAME: Record<string, Element> = {
  "Rey Aldric": "rayo", "Brom": "metal", "Vel": "hojas", "Rey Oscuro": "sombra", "Lyra": "fuego",
  "Ryn": "viento", "Titán Esmeralda": "hojas", "Maestra Carmesí": "fuego", "Sombra Letal": "sombra",
  "Samurai Hideo": "metal", "Reina del Hielo": "hielo", "Ícaro Fénix": "fuego", "Arquero Verde": "hojas",
  "Arcángel Celestial": "luz", "Cyra": "rayo", "Caballero de la Luz": "luz", "Hechicera Divina": "arcano",
  "Dios del Trueno": "rayo", "Asesino Sombrío": "sombra", "Kunoichi Serena": "viento",
  "Espadachín Valiente": "metal", "Torbellino": "viento", "Guerrero Cósmico": "arcano",
  "Ángel de Luz": "luz", "Rey Dorado": "luz", "Nayra": "arcano",
};

/** Número pseudoaleatorio estable para la partícula i. */
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Partículas del elemento repartidas en un óvalo de semiejes rx, ry. */
function particles(ctx: Ctx, el: Element, color: string, rx: number, ry: number, t: number) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  const count = 14;
  for (let i = 0; i < count; i++) {
    const life = (t * 1.8 + rnd(i)) % 1;
    const a = rnd(i + 40) * Math.PI * 2;
    let x = Math.cos(a) * rx * (0.5 + life * 0.7);
    let y = Math.sin(a) * ry * (0.5 + life * 0.7);
    const s = 4 + rnd(i + 80) * 7;
    ctx.globalAlpha = 1 - life;
    ctx.beginPath();
    switch (el) {
      case "fuego": // llamas que suben
        y -= life * 45;
        ctx.moveTo(x, y - s * 2);
        ctx.quadraticCurveTo(x + s, y, x, y + s);
        ctx.quadraticCurveTo(x - s, y, x, y - s * 2);
        ctx.fill();
        break;
      case "hielo": // cristales
        ctx.moveTo(x, y - s * 1.8);
        ctx.lineTo(x + s * 0.6, y);
        ctx.lineTo(x, y + s * 1.8);
        ctx.lineTo(x - s * 0.6, y);
        ctx.fill();
        break;
      case "rayo": // descargas en zigzag
        ctx.moveTo(x, y);
        ctx.lineTo(x + s, y - s);
        ctx.lineTo(x + s * 0.3, y - s * 1.3);
        ctx.lineTo(x + s * 1.8, y - s * 3);
        ctx.stroke();
        break;
      case "sombra": // humo oscuro
        ctx.fillStyle = i % 2 ? "#14051f" : color;
        ctx.arc(x, y - life * 20, s * (0.8 + life), 0, Math.PI * 2);
        ctx.fill();
        break;
      case "hojas": // hojas girando
        y += life * 25;
        ctx.ellipse(x, y, s * 1.4, s * 0.55, a + t * 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "luz": // destellos en cruz
        ctx.moveTo(x - s * 1.5, y);
        ctx.lineTo(x + s * 1.5, y);
        ctx.moveTo(x, y - s * 1.5);
        ctx.lineTo(x, y + s * 1.5);
        ctx.stroke();
        break;
      case "viento": // arcos en remolino
        ctx.ellipse(0, y * 0.7, Math.abs(x) + s, 8 + s, 0, t * 9 + i, t * 9 + i + 1.6);
        ctx.stroke();
        break;
      case "metal": // chispas rápidas
        ctx.moveTo(x, y);
        x *= 1.35;
        y = y * 1.35 + life * 30;
        ctx.lineTo(x, y);
        ctx.stroke();
        break;
      case "arcano": // estrellas en órbita
        x = Math.cos(a + t * 4) * rx;
        y = Math.sin(a + t * 4) * ry;
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? s * 0.45 : s * 1.2;
          const q = (k * Math.PI) / 5;
          ctx.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r);
        }
        ctx.fill();
        break;
    }
  }
  ctx.globalAlpha = 1;
}

export function drawElements(ctx: Ctx, fighters: Fighter[], projectiles: Projectile[], t: number) {
  for (const p of projectiles) {
    const f = fighters[p.owner];
    const def = p.move.projectile;
    const el = ELEMENT_BY_NAME[f.char.name];
    if (!def || !el) continue;
    ctx.save();
    ctx.translate(p.x, GROUND_Y - p.height);
    ctx.scale(p.dir, 1);
    particles(ctx, el, f.char.palette.glow, def.w * 0.7, def.h * 0.7, t);
    ctx.restore();
  }

  for (const f of fighters) {
    const m = f.move;
    const el = ELEMENT_BY_NAME[f.char.name];
    if (!m || !m.motion || !el) continue; // los golpes normales no llevan efecto
    const color = f.char.palette.glow;
    const hit = f.hitRect();
    ctx.save();
    if (hit) {
      ctx.translate(hit.x + hit.w / 2, hit.y + hit.h / 2);
      particles(ctx, el, color, hit.w / 2, hit.h / 2, t);
    } else if (m.cost > 0 && f.moveTime < m.startup) {
      // carga del súper alrededor del luchador
      ctx.translate(f.x, f.y - 65);
      particles(ctx, el, color, 70, 90, t);
    }
    ctx.restore();
  }
}
