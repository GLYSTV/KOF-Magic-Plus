/** Criaturas visibles al lanzar un súperpoder. */
import { drawBendingDragon } from "./cinematicVisual";
import type { Fighter, Projectile } from "./fighter";
import { GROUND_Y } from "./types";

type Ctx = CanvasRenderingContext2D;
type Beast = "dragon" | "fenix" | "lobo" | "espada" | "titan" | "portal" | "sombra";

const GROUPS: Record<Beast, string[]> = {
  dragon: ["Rey Aldric", "Samurai Hideo", "Maestra Carmesí", "Guerrero Cósmico", "Rey Dorado", "Reina del Hielo"],
  fenix: ["Lyra", "Ícaro Fénix", "Ángel de Luz", "Nayra", "Hechicera Divina"],
  lobo: ["Vel", "Ryn", "Torbellino", "Arquero Verde", "Kunoichi Serena"],
  espada: ["Arcángel Celestial", "Caballero de la Luz", "Espadachín Valiente"],
  titan: ["Titán Esmeralda", "Dios del Trueno", "Cyra"],
  portal: ["Rey Oscuro"],
  // Pantera y cuervo conservan sus imágenes.
  sombra: ["Sombra Letal", "Asesino Sombrío"],
};

/** Imagen opcional: public/powers/rey-aldric.png (mirando a la derecha, fondo transparente). */
const images = new Map<string, HTMLImageElement>();
function customImage(name: string): HTMLImageElement | null {
  let img = images.get(name);
  if (!img) {
    img = new Image();
    const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ /g, "-");
    img.src = `powers/${slug}.png`;
    images.set(name, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// Carga las imágenes al abrir el juego para que salgan desde el primer súper.
if (typeof Image !== "undefined") Object.values(GROUPS).flat().forEach(customImage);

function shape(ctx: Ctx, pts: number[], fill: string | CanvasGradient, edge: string) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function eye(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.shadowColor = "#ff3b1f";
  ctx.shadowBlur = 16;
  shape(ctx, [x - 8, y, x, y - 4, x + 9, y + 1, x, y + 3], "#fff3b0", "#ff3b1f");
  ctx.restore();
}

/** Dibuja la criatura centrada en (0,0), mirando a la derecha; mide unos 300 px. */
function beast(ctx: Ctx, kind: Beast, color: string, t: number) {
  const skin = ctx.createLinearGradient(0, -90, 0, 90);
  skin.addColorStop(0, color);
  skin.addColorStop(0.55, "#1b1024");
  skin.addColorStop(1, "#050308");
  const flap = Math.sin(t * 9);

  if (kind === "dragon") {
    for (let i = 14; i >= 0; i--) {
      const x = 30 - i * 15;
      const y = Math.sin(t * 8 - i * 0.55) * 22;
      const r = 30 - i * 1.6;
      shape(ctx, [x - r * 0.4, y - r, x - r, y - r * 1.8, x + r * 0.4, y - r * 0.8], color, "#000");
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.stroke();
    }
    shape(ctx, [20, -34, -55, -95, -20, -52, -5, -28], "#e9dcc0", "#000"); // cuerno
    shape(ctx, [44, -36, -10, -88, 18, -44], "#e9dcc0", "#000");
    shape(ctx, [20, -30, 70, -42, 150, -14, 138, 0, 70, 4, 20, 12], skin, color); // hocico
    shape(ctx, [25, 14, 72, 14 + flap * 5, 132, 38 + flap * 9, 75, 46, 30, 32], skin, color); // mandíbula
    for (let i = 0; i < 6; i++) {
      const x = 75 + i * 11;
      shape(ctx, [x, 3 - i, x + 4, 17 - i, x + 8, 2 - i], "#fff", "#555");
    }
    eye(ctx, 70, -22);
  } else if (kind === "fenix") {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = -20 - i * 24;
        const y = side * (45 + i * 17 + flap * 22);
        shape(ctx, [20, side * 5, x, y, x - 55, y + side * 8, -35, side * 4], skin, color);
      }
    }
    for (let i = -2; i <= 2; i++) shape(ctx, [-30, i * 6, -170, i * 24 + flap * 8, -60, i * 10 + 8], color, "#7a1500");
    shape(ctx, [-45, 0, 0, -24, 50, -20, 72, -30, 92, -20, 130, -4, 90, -6, 45, 14, 0, 24], skin, color);
    shape(ctx, [62, -28, 20, -68, 80, -34], color, "#000");
    eye(ctx, 78, -18);
  } else if (kind === "lobo") {
    for (let i = 0; i < 7; i++) shape(ctx, [-20, -50 + i * 17, -150 - (i % 2) * 40, -70 + i * 26 + flap * 7, -15, -30 + i * 17], skin, color);
    shape(ctx, [-50, -40, -38, -115, -5, -62, 15, -108, 35, -52, 80, -30, 150, -6, 138, 8, 75, 8, 20, 30, -40, 50], skin, color);
    shape(ctx, [30, 30, 75, 26 + flap * 4, 128, 40 + flap * 9, 70, 60, 5, 55], skin, color);
    for (let i = 0; i < 5; i++) shape(ctx, [78 + i * 12, 7, 82 + i * 12, i % 4 ? 20 : 30, 86 + i * 12, 7], "#fff", "#555");
    eye(ctx, 52, -22);
  } else if (kind === "espada") {
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    shape(ctx, [-70, -20, 120, -20, 175, 0, 120, 20, -70, 20], "#dfe7f5", color);
    shape(ctx, [-70, -4, 130, 0, -70, 4], "#7d8aa8", "#4a5570");
    shape(ctx, [-95, -70, -68, -28, -68, 28, -95, 70, -84, 0], "#c9982f", "#3b2a05");
    shape(ctx, [-90, -9, -145, -9, -162, 0, -145, 9, -90, 9], "#2a1a10", "#c9982f");
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) shape(ctx, [-80, side * 25, -120 - i * 22, side * (75 + i * 14 + flap * 8), -135, side * 30], color, "#fff");
    ctx.shadowBlur = 0;
  } else if (kind === "titan") {
    shape(ctx, [-100, -20, -75, -90, -35, -55, -20, -105, 25, -105, 40, -55, 80, -90, 85, -20, 45, 10, 35, 95, -55, 95, -60, 10], skin, color);
    shape(ctx, [-22, -100, -40, -140, -8, -112, 12, -112, 45, -140, 26, -100, 18, -66, -12, -66], skin, color);
    eye(ctx, -8, -90);
    eye(ctx, 18, -90);
    const reach = 20 + Math.abs(flap) * 30;
    shape(ctx, [50, -55, 90 + reach, -40, 90 + reach, 0, 45, -5], skin, color);
    shape(ctx, [85 + reach, -65, 155 + reach, -55, 165 + reach, -10, 140 + reach, 25, 85 + reach, 15], skin, color);
    for (let i = 0; i < 3; i++) shape(ctx, [150 + reach, -48 + i * 22, 172 + reach, -42 + i * 22, 150 + reach, -30 + i * 22], color, "#000");
  } else {
    // Portal violeta que lanza rayos hacia delante.
    ctx.shadowColor = "#a855f7";
    ctx.shadowBlur = 28;
    const core = ctx.createRadialGradient(-30, 0, 5, -30, 0, 110);
    core.addColorStop(0, "#f5e9ff");
    core.addColorStop(0.35, "#9333ea");
    core.addColorStop(1, "rgba(30,0,60,0.15)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(-30, 0, 75, 120, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    for (let i = 0; i < 4; i++) {
      const a = t * (i % 2 ? -5 : 4) + i * 1.6;
      ctx.strokeStyle = i % 2 ? "#e9d5ff" : "#a855f7";
      ctx.beginPath();
      ctx.ellipse(-30, 0, 80 - i * 14, 125 - i * 22, 0, a, a + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.lineCap = "round";
    for (let b = 0; b < 4; b++) {
      const path: number[] = [];
      for (let k = 0; k <= 7; k++) {
        const jitter = k === 0 ? 0 : Math.sin(Math.floor(t * 18) * 7.3 + b * 4.1 + k * 2.7) * 24;
        path.push(-20 + k * 28, (b - 1.5) * k * 12 + jitter);
      }
      for (const [width, color] of [[11, "#7e22ce"], [3, "#ffffff"]] as const) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (let k = 0; k < path.length; k += 2) ctx.lineTo(path[k], path[k + 1]);
        ctx.stroke();
      }
    }
    ctx.shadowBlur = 0;
  }
}

function summon(ctx: Ctx, f: Fighter, x: number, y: number, dir: number, scale: number, alpha: number, t: number) {
  const kind = (Object.keys(GROUPS) as Beast[]).find((k) => GROUPS[k].includes(f.char.name)) ?? "portal";
  // El portal se dibuja por código: no usa la imagen antigua.
  const img = kind === "portal" ? null : customImage(f.char.name);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  if (img) {
    const w = 320;
    const h = (w * img.naturalHeight) / img.naturalWidth;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  } else beast(ctx, kind, f.char.palette.glow, t);
  ctx.restore();
}

/** La criatura reaparece en grande detrás del rival al impactar el definitivo. */
export function drawImpactSummons(ctx: Ctx, fighters: Fighter[], effects: Array<{ x: number; t: number; ult?: boolean; who?: string }>, t: number) {
  for (const fx of effects) {
    if (!fx.ult || fx.t > 0.85) continue;
    const i = fighters.findIndex((f) => f.char.name === fx.who);
    const f = fighters[i];
    if (!f || (f.char.id === "f2" || f.char.id==="f1")) continue;
    const k = fx.t / 0.85;
    const alpha = Math.min(1, k * 8) * Math.min(1, (1 - k) * 2.2) * 0.9;
    summon(ctx, f, fx.x + f.facing * (-30 + k * 50), GROUND_Y - 175 - k * 20, f.facing, 1.05 + k * 0.3, alpha, t);
  }
}

export function drawSummons(ctx: Ctx, fighters: Fighter[], projectiles: Projectile[], t: number) {
  // Súper a distancia: la criatura es el propio disparo.
  for (const p of projectiles) {
    if ((fighters[p.owner].char.id === "f2" || fighters[p.owner].char.id==="f1") || p.move.cost < 200 || !p.move.projectile) continue;
    const scale = Math.min(1.2, 0.7 + p.age);
    summon(ctx, fighters[p.owner], p.x, GROUND_Y - Math.max(p.height, 80), p.dir, scale, 1, t);
  }
  // Carga y súper cuerpo a cuerpo: la criatura surge detrás y ataca.
  for (const f of fighters) {
    const m = f.move;
    if ((f.char.id === "f2" || f.char.id==="f1") || !m || m.cost < 200) continue;
    const charge = Math.min(1, f.moveTime / m.startup);
    const after = f.moveTime - m.startup;
    if (m.kind === "projectile" && after >= 0) continue;
    const push = after > 0 ? Math.min(1, after / 0.25) * 110 : -60;
    const fade = after > m.active ? Math.max(0, 1 - (after - m.active) / 0.4) : 1;
    summon(ctx, f, f.x + f.facing * push, f.y - 130, f.facing, 0.5 + charge * 0.6, charge * fade * 0.93, t);
  }
}

/** Mouth is the collision anchor; body trails behind the moving target. */
export function drawAldricDragonSprite(ctx:Ctx,x:number,y:number,dir:1|-1,angle:number,scale:number,alpha:number,t:number){
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.rotate(angle);ctx.scale(scale,scale);ctx.globalAlpha=alpha;
  const img=customImage("Rey Aldric");
  ctx.shadowColor="#8fdcff";ctx.shadowBlur=32;
  if(img)drawBendingDragon(ctx,img,t);
  else {ctx.translate(-115,0);ctx.scale(.8,.8);beast(ctx,"dragon","#51bdff",t);}
  ctx.restore();
}
