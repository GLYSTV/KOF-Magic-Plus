import { contactArtActive, drawContactArt } from "./contactArt";
import { drawDefenseArt, activeDefenseArt } from "./defenseArt";
import { drawTransformationSeal } from "./transformationArt";
import { projectileArtActive } from "./projectileArt";
import { reducedEffects } from "./comfort";
import { cinematicEnabled, visualBudget } from "./cinematicVisual";
import { ALDRIC_MOVES, isAldricPower } from "./aldric/config";
import { DRAGON, SWORDS, SWORD_HITS, dragonTarget, dragonHead, swordsTarget, swordRay, type AldricSequence } from "./aldric/sequence";
import { drawAldricDragonSprite } from "./summons";
/**
 * Efectos de poderes, por capas. Regla: lo grande va DETRÁS de los luchadores;
 * delante solo quedan filos, chispas y partículas finas y transparentes.
 *   drawStageDim  -> capa 1 (escenario, máximo 20% de oscurecimiento)
 *   drawBackFx    -> capa 2 (aura, transformación, explosiones de fondo)
 *   drawFrontFx   -> capa 4 (disparos, tajos, chispas de impacto)
 */
import { ELEMENT_BY_NAME, type Element } from "./elements";
import { BROM_ID, BROM_MOVES } from "./brom/config";
import { BROM_SEQUENCE } from "./brom/desperation";
import { drawBromFx } from "./brom/sprites";
import type { Effect, FightEngine } from "./engine";
import type { Fighter, Projectile } from "./fighter";
import { getQuality } from "./quality";
import { GROUND_Y, HEIGHT, WIDTH } from "./types";

type Ctx = CanvasRenderingContext2D;
/** "tierra" (Brom) y "espada" (Aldric) tienen composición propia. */
type Style = Element | "tierra" | "espada";

const TAU = Math.PI * 2;
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const many = (n: number) => Math.ceil(n * ({ low: 0.5, medium: 0.75, high: 1 }[getQuality()]));

function styleOf(name: string): Style {
  if (name === "Brom") return "tierra";
  if (name === "Rey Aldric") return "espada";
  return ELEMENT_BY_NAME[name] ?? "sombra";
}

/** [color principal, color claro] */
function colors(style: Style, glow: string): [string, string] {
  switch (style) {
    case "espada": return ["#2f8bff", "#ffd766"];
    case "tierra": return ["#ff3159", "#efb5ff"];
    case "sombra": return ["#8b2cf5", "#e2b8ff"];
    case "fuego": return ["#ff5a0a", "#ffd25a"];
    case "hielo": return ["#38c8ff", "#e6fbff"];
    case "rayo": return [glow, "#f2fbff"];
    default: return [glow, "#ffffff"];
  }
}

function poly(ctx: Ctx, pts: number[], fill: string) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Trazo luminoso y definido (sin shadowBlur, que es lento en Android). */
function glowLine(ctx: Ctx, pts: number[], color: string, core: string, w: number, a: number) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const passes: Array<[string, number, number]> = [[color, 3.2, 0.25], [color, 1.5, 0.8], [core, 0.55, 1]];
  for (const [c, k, al] of passes) {
    ctx.globalAlpha = a * al;
    ctx.strokeStyle = c;
    ctx.lineWidth = w * k;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function bolt(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, seed: number, color: string, core: string, w: number, a: number) {
  const pts = [x1, y1];
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  for (let i = 1; i < 8; i++) {
    const j = (rnd(seed + i) - 0.5) * 46;
    pts.push(x1 + ((x2 - x1) * i) / 8 + nx * j, y1 + ((y2 - y1) * i) / 8 + ny * j);
  }
  pts.push(x2, y2);
  glowLine(ctx, pts, color, core, w, a);
}

/** Lengua de fuego / energía que nace en (x, y) y sube h. */
function tongue(ctx: Ctx, x: number, y: number, w: number, h: number, sway: number, color: string, core: string, a: number) {
  for (const [c, k, al] of [[color, 1, 0.75], [core, 0.45, 0.85]] as Array<[string, number, number]>) {
    ctx.globalAlpha = a * al;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - w * k, y);
    ctx.bezierCurveTo(x - w * k, y - h * k * 0.45, x + sway - w * 0.3 * k, y - h * k * 0.6, x + sway, y - h * k);
    ctx.bezierCurveTo(x + w * 0.5 * k, y - h * k * 0.55, x + w * k, y - h * k * 0.35, x + w * k, y);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Cristal de hielo o roca puntiaguda que brota del suelo. */
function spike(ctx: Ctx, x: number, y: number, w: number, h: number, lean: number, dark: string, light: string, a: number) {
  ctx.globalAlpha = a;
  poly(ctx, [x - w, y, x + lean, y - h, x, y], dark);
  poly(ctx, [x, y, x + lean, y - h, x + w, y], light);
  ctx.globalAlpha = 1;
}

/** Espada de energía: hoja azul con guarda dorada, apuntando en `ang`. */
function sword(ctx: Ctx, x: number, y: number, len: number, ang: number, color: string, gold: string, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = a * 0.3;
  poly(ctx, [-len * 0.5, -len * 0.12, len * 0.6, 0, -len * 0.5, len * 0.12], color);
  ctx.globalAlpha = a;
  poly(ctx, [-len * 0.28, -len * 0.055, len * 0.38, -len * 0.045, len * 0.52, 0, len * 0.38, len * 0.045, -len * 0.28, len * 0.055], "#dbeaff");
  poly(ctx, [-len * 0.28, -len * 0.01, len * 0.44, 0, -len * 0.28, len * 0.01], color);
  poly(ctx, [-len * 0.33, -len * 0.16, -len * 0.27, -len * 0.05, -len * 0.27, len * 0.05, -len * 0.33, len * 0.16], gold);
  poly(ctx, [-len * 0.48, -len * 0.025, -len * 0.33, -len * 0.025, -len * 0.33, len * 0.025, -len * 0.48, len * 0.025], gold);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Aro plano a ras del suelo (onda expansiva). No rodea el cuerpo. */
function groundRing(ctx: Ctx, x: number, r: number, color: string, w: number, a: number) {
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y, r, r * 0.17, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Resplandor suave detrás del cuerpo. */
function halo(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx / 100, ry / 100);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 100);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(-100, -100, 200, 200);
  ctx.restore();
}

/** Aura del elemento a los lados y detrás de un luchador. */
function aura(ctx: Ctx, f: Fighter, style: Style, k: number, t: number, a: number) {
  const [c, core] = colors(style, f.char.palette.glow);
  const x = f.x;
  const y = f.y;
  halo(ctx, x, y - 85, 80 + k * 30, 120 + k * 35, c, 0.33 * a);
  const n = many(12);
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const life = (t * (0.9 + rnd(i) * 0.6) + rnd(i + 20)) % 1;
    const bx = x + side * (30 + rnd(i + 3) * 38);
    const fade = a * (1 - life);
    switch (style) {
      case "fuego":
      case "tierra":
        tongue(ctx, bx, y - life * 90, 9 + k * 6, 55 + k * 55 * rnd(i + 5), side * 12, c, core, fade);
        break;
      case "rayo":
        if (i % 2 === 0 || k > 0.6) bolt(ctx, bx, y - life * 40, bx + side * 18, y - 90 - rnd(i) * 90, i + Math.floor(t * 16) * 13, c, core, 2.2, fade);
        break;
      case "espada":
        if (i < 6) sword(ctx, x + side * (52 + (i >> 1) * 22), y - 90 - (i >> 1) * 30 + Math.sin(t * 5 + i) * 6, 62 * (0.4 + k * 0.6), -Math.PI / 2, c, core, a);
        else glowLine(ctx, [bx, y - life * 160, bx, y - life * 160 - 26], c, core, 2, fade);
        break;
      case "hielo":
        spike(ctx, bx + side * 6, y, 8 + rnd(i) * 7, (30 + rnd(i + 2) * 70) * k, side * 14, c, core, a * 0.9);
        break;
      case "sombra": {
        const pts: number[] = [];
        for (let s = 0; s <= 8; s++) pts.push(bx + Math.sin(s * 0.9 + t * 6 + i) * 11 + side * s * 2.5, y - s * (10 + k * 9));
        if (i < 8) glowLine(ctx, pts, c, i % 4 < 2 ? "#14041f" : core, 3, a * 0.75);
        break;
      }
      case "hojas":
        ctx.globalAlpha = fade;
        ctx.fillStyle = i % 3 ? c : core;
        ctx.beginPath();
        ctx.ellipse(x + Math.sin(t * 3 + i * 1.7) * (55 + rnd(i) * 25), y - life * 190, 10, 4, t * 7 + i, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        break;
      case "luz":
        poly(ctx, [x + side * 26, y - 90, bx + side * 50, y - 200 + rnd(i) * 160, bx + side * 50, y - 182 + rnd(i) * 160], `rgba(255,236,160,${0.28 * a})`);
        glowLine(ctx, [bx, y - life * 180, bx, y - life * 180 - 16], c, core, 1.8, fade);
        break;
      case "viento":
      case "arcano": {
        const py = y - life * 180;
        const rx = 40 + life * 34;
        const pts: number[] = [];
        for (let s = 0; s <= 7; s++) {
          const q = t * 7 + i + s * 0.24;
          // solo la mitad trasera de la órbita queda visible
          pts.push(x + Math.cos(q) * rx, py - Math.abs(Math.sin(q)) * 13);
        }
        glowLine(ctx, pts, c, core, style === "viento" ? 2.6 : 1.8, fade);
        break;
      }
      default: // metal
        glowLine(ctx, [bx, y - life * 130, bx + side * 16, y - life * 130 - 24], c, core, 2.2, fade);
    }
  }
}

/** Gran explosión del elemento, siempre detrás de quien recibe el ataque. */
function backdrop(ctx: Ctx, style: Style, x: number, color: string, k: number, a: number, t: number, big = 1) {
  if (a <= 0.01) return;
  const [c, core] = colors(style, color);
  const g = GROUND_Y;
  const grow = 1 - (1 - clamp(k)) ** 3;
  halo(ctx, x, g - 110, 190 * big, 170 * big, c, 0.35 * a);
  groundRing(ctx, x, (40 + grow * 190) * big, c, 8 * (1 - k * 0.6), a * 0.9);
  groundRing(ctx, x, (20 + grow * 130) * big, core, 3, a * 0.8);
  const n = many(11);
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1) - 0.5; // -0.5 .. 0.5
    const px = x + u * 300 * big;
    const h = (150 + rnd(i) * 130) * grow * big * (1 - Math.abs(u) * 0.6);
    switch (style) {
      case "fuego":
        tongue(ctx, px, g + 4, 24, h, u * 60 + Math.sin(t * 14 + i) * 9, c, core, a);
        break;
      case "tierra":
        spike(ctx, px, g + 6, 17, h * 0.55, u * 90, "#5b1208", i % 2 ? "#c2301a" : "#8d1d0e", a);
        if (i % 2 === 0) tongue(ctx, px, g, 15, h * 0.9, u * 50, c, core, a * 0.7);
        break;
      case "hielo":
        spike(ctx, px, g + 6, 19, h, u * 120, "#1673c9", i % 2 ? "#bdefff" : "#6fd6ff", a * 0.92);
        break;
      case "rayo":
        if (i % 2 === 0) bolt(ctx, x + u * 420, g - 390, px, g - 4, i * 31 + Math.floor(t * 18), c, core, 4.5, a);
        break;
      case "espada":
        if (i % 2 === 0) {
          const drop = clamp(k * 2.2 - rnd(i) * 0.5);
          sword(ctx, px, g - 260 + drop * 190 + Math.abs(u) * 60, 150 * big, Math.PI / 2 + u * 0.35, c, core, a);
          if (drop > 0.9) bolt(ctx, px, g - 390, px, g - 190, i * 7 + Math.floor(t * 16), c, core, 3, a * 0.8);
        }
        break;
      case "sombra": {
        const pts: number[] = [];
        for (let s = 0; s <= 9; s++) pts.push(px + Math.sin(s + t * 7 + i) * 16 + u * s * 14, g - (h * s) / 9);
        glowLine(ctx, pts, c, "#1a0529", 8, a * 0.85);
        if (i % 3 === 0) bolt(ctx, x, g - 240, px + u * 100, g - 30 - rnd(i) * 90, i + Math.floor(t * 18) * 7, c, core, 3, a);
        break;
      }
      case "luz":
        poly(ctx, [px - 9, g, px + u * 200 - 24, g - h * 1.7, px + u * 200 + 24, g - h * 1.7, px + 9, g], `rgba(255,230,150,${0.3 * a})`);
        if (i % 2) sword(ctx, px, g - h * 0.8, 70, -Math.PI / 2, c, core, a * 0.8);
        break;
      case "hojas":
        glowLine(ctx, [px, g, px + u * 80, g - h * 0.6, px + u * 30, g - h], c, core, 4, a * 0.85);
        ctx.globalAlpha = a;
        ctx.fillStyle = c;
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          ctx.ellipse(px + u * 70 + Math.sin(t * 5 + i + j) * 22, g - h * (0.35 + j * 0.3), 15, 6, t * 6 + i + j, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      default: {
        // viento, arcano y metal: arcos cortantes que salen del impacto
        const ang = Math.PI + (i / Math.max(1, n - 1)) * Math.PI;
        const r0 = 55 * big;
        const r1 = r0 + h * 0.85;
        const cx = x;
        const cy = g - 80;
        if (style === "viento") {
          const pts: number[] = [];
          for (let s = 0; s <= 8; s++) {
            const q = ang + s * 0.13 + t * 5;
            pts.push(cx + Math.cos(q) * r1 * 0.85, cy + Math.sin(q) * r1 * 0.55);
          }
          glowLine(ctx, pts, c, core, 3.5, a * 0.85);
        } else {
          glowLine(ctx, [cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0, cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1], c, core, 3.5, a);
          if (style === "arcano" && i % 2 === 0) {
            const sx = cx + Math.cos(ang + t) * r1;
            const sy = cy + Math.sin(ang + t) * r1;
            const star: number[] = [];
            for (let q = 0; q < 10; q++) star.push(sx + Math.cos((q * Math.PI) / 5) * (q % 2 ? 6 : 16), sy + Math.sin((q * Math.PI) / 5) * (q % 2 ? 6 : 16));
            ctx.globalAlpha = a;
            poly(ctx, star, core);
            ctx.globalAlpha = 1;
          }
        }
      }
    }
  }
}

/** Fase del ataque definitivo en curso (preparación, liberación, disipación). */
function ultimatePhase(f: Fighter) {
  const m = f.move;
  if (!m || (m.cost < 200 && m.tier!=="max" && m.tier!=="hidden" && m.id !== BROM_MOVES.ultimate && !isAldricPower(m.id))) return null;
  const after = f.moveTime - m.startup;
  return {
    m,
    charge: clamp(f.moveTime / m.startup),
    release: after < 0 ? -1 : clamp(after / Math.max(0.12, m.active)),
    fade: after > m.active ? clamp(1 - (after - m.active) / 0.45) : 1,
  };
}

// F110: true, bounded scenic grading, derived only from combat clocks.
const dramatic=(m: Fighter["move"])=>!!m&&((m.cost??0)>=200||m.tier==="max"||m.tier==="hidden"||m.id===BROM_MOVES.ultimate||m.id===BROM_MOVES.eclipse||isAldricPower(m.id));
const dimEnvelope=(t:number,end:number)=>clamp(t/.18)*clamp((end-t)/.32);
export function stageDimStrength(e:FightEngine):number{
  let dim=0;
  for(const f of e.fighters){
    const m=f.move;if(!m||!dramatic(m))continue;
    dim=Math.max(dim,(isAldricPower(m.id)?.20:.17)*dimEnvelope(f.moveTime,m.startup+m.active+m.recovery));
  }
  for(const p of e.projectiles)if(dramatic(p.move))dim=Math.max(dim,(isAldricPower(p.move.id)?.20:.17)*dimEnvelope(p.age+.18,(p.move.projectile?.life??1)+.18));
  const a=e.aldricSequence;if(a)dim=Math.max(dim,.20*dimEnvelope(a.time+.18,(a.kind==="dragon"?DRAGON.end:SWORDS.end)+.18));
  const b=e.bromDesperation;if(b)dim=Math.max(dim,.18*dimEnvelope(b.time+.18,BROM_SEQUENCE.end+.18));
  for(const fx of e.effects)if(fx.ult||fx.kind==="aldricSlam"||fx.kind==="aldricSwordsHit"||fx.kind==="bromBlast")dim=Math.max(dim,.17*clamp(1-fx.t/.6));
  return Math.max(0,Math.min(.20,dim));
}
/** Capa 1: no oscurece los cuerpos ni el HUD; no depende del número de renderizados. */
export function drawStageDim(ctx: Ctx, e: FightEngine) {
  const dim=stageDimStrength(e);
  if(dim>.005){ctx.save();ctx.fillStyle=`rgba(4,3,16,${dim})`;ctx.fillRect(-WIDTH,-HEIGHT,WIDTH*3,HEIGHT*3);ctx.restore();}
}

/** Capa 2: todo lo que queda detrás de los luchadores. */
export function drawBackFx(ctx: Ctx, e: FightEngine, t: number) {
  ctx.save();
  e.fighters.forEach((f, idx) => {
    const style = styleOf(f.char.name);
    const [c, core] = colors(style, f.char.palette.glow);
    const rival = e.fighters[1 - idx];
    const ult = ultimatePhase(f);
    const seal=drawTransformationSeal(ctx,f);

    if (f.char.id === BROM_ID) {
      const m=f.move;
      if (f.transTime>0) {
        aura(ctx,f,"sombra",.58,reducedEffects()?0:t,.62);
        groundRing(ctx,f.x,49+(reducedEffects()?0:Math.sin(t*8)*5),"#c12afa",3,.63);
        if(!seal&&!reducedEffects()&&f.transTime>11.3) drawBromFx(ctx,"rayo",f.x,f.y-72,130,164,.5);
      }
      if(m?.id===BROM_MOVES.rupture && f.bromRuptureX!==null && f.moveTime<m.startup) {
        groundRing(ctx,f.bromRuptureX,37+10*clamp(f.moveTime/m.startup),"#d946ef",2,.8);
      }
      if(m && f.moveTime<m.startup && (m.id===BROM_MOVES.orb || m.id===BROM_MOVES.super))
        drawBromFx(ctx,"esfera",f.x+f.facing*38,f.y-93,60,60,.7);
      if(m?.id===BROM_MOVES.ultimate && ult && !f.bromCinematicPose){
        aura(ctx,f,"sombra",.82,t,.78*ult.fade);
        groundRing(ctx,f.x,64+ult.charge*29,"#ff3159",4,ult.fade*.75);
        // La descarga real solo se pinta en bromCinematicBack, después de
        // la caída. No inventar una explosión si el rival bloqueó el puño.
      }
      if(m?.id===BROM_MOVES.eclipse&&f.bromEclipseX!==null&&f.moveTime<m.startup)
        bromEclipseCharge(ctx,f,f.bromEclipseX,t);
      if(m?.id===BROM_MOVES.rush && f.moveTime>=m.startup && f.moveTime<m.startup+m.active)
        drawBromFx(ctx,"rayo",f.x-f.facing*38,f.y-65,120,100,.52,f.facing);
      if(f.defense?.type==="dodge")
        drawBromFx(ctx,"onda",f.x-f.facing*27,f.y-48,124,80,.5,f.facing);
      defenseBack(ctx,f,t);
      return;
    }

    if (f.transTime > 0) {
      const age = 12 - f.transTime; // segundos desde la transformación
      if (!seal&&!reducedEffects()&&age < 1.2) {
        const k = age / 1.2;
        backdrop(ctx, style, f.x, f.char.palette.glow, k * 1.6, clamp((1 - k) * 2), t, 0.9);
        for (let i = 0; i < 3; i++) groundRing(ctx, f.x, 30 + clamp(k * 1.5 - i * 0.2) * 260, core, 6, 0.9 - k);
      }
      aura(ctx, f, style, 0.8, reducedEffects()?0:t, 0.8);
      groundRing(ctx, f.x, 52 + (reducedEffects()?0:Math.sin(t * 8) * 6), c, 4, 0.7);
    }

    if (ult) {
      aura(ctx, f, style, ult.charge, t, ult.fade);
      // preparación: energía que converge hacia el luchador
      if (ult.release < 0) {
        const n = many(14);
        for (let i = 0; i < n; i++) {
          const q = rnd(i) * TAU;
          const d = 190 * (1 - ((t * 1.7 + rnd(i + 7)) % 1)) + 45;
          glowLine(ctx, [f.x + Math.cos(q) * d, f.y - 85 + Math.sin(q) * d, f.x + Math.cos(q) * (d + 34), f.y - 85 + Math.sin(q) * (d + 34)], c, core, 2, ult.charge * 0.85);
        }
      }
      groundRing(ctx, f.x, 46 + ult.charge * 44, c, 5, ult.fade * 0.9);
      groundRing(ctx, f.x, 30 + ult.charge * 30, core, 2, ult.fade * 0.9);
      if (ult.release >= 0 && ult.m.kind !== "projectile")
        backdrop(ctx, style, rival.x, f.char.palette.glow, ult.release, ult.fade, t, 1.15);
    } else if (f.move && (f.move.cost > 0 || f.move.button==="super") && f.moveTime < f.move.startup + f.move.active) {
      aura(ctx, f, style, clamp(f.moveTime / f.move.startup) * 0.7, t, 0.8);
    } else if (f.maxMode || f.buff) {
      aura(ctx, f, style, 0.45, t, 0.6);
    }

    defenseBack(ctx, f, t);
  });

  bromCinematicBack(ctx,e,t);
  aldricBack(ctx,e,t);
  for (const p of e.projectiles) if (p.move.id===BROM_MOVES.rupture) {
    drawBromFx(ctx,"ruptura",p.x,GROUND_Y-35,112,84,.85);
  }

  // Explosiones de fondo de los impactos fuertes.
  for (const fx of e.effects) {
    const k = clamp(fx.t / (fx.ult ? 0.85 : 0.5));
    const style = styleOf(fx.who ?? "");
    if(fx.kind==="bromBlast"||fx.kind==="bromEclipse"){
      bromDetonation(ctx,fx);
      continue;
    }
    if(fx.kind==="aldricSlam"||fx.kind==="aldricSwordsHit"||isAldricPower(fx.moveId))continue;
    if (fx.kind === "hit" && fx.who === "Brom" && (fx.size ?? 1) >= 1.8) { drawBromFx(ctx,"impacto",fx.x,fx.y,100,104,.68*(1-k)); }
    else if (fx.kind === "hit" && (fx.size ?? 1) >= 1.8) backdrop(ctx, style, fx.x, fx.color ?? "#ffc14d", k, Math.min(1, (1 - k) * 1.6), t, fx.ult ? 1.25 : 0.85);
    else if (fx.kind === "super" && fx.who) {
      for (let i = 0; i < 2; i++) groundRing(ctx, fx.x, 30 + clamp(k * 1.3 - i * 0.2) * 230, colors(style, fx.color ?? "#fff")[i], 6, 1 - k);
    }
  }
  ctx.restore();
}

/** Filo real: metal luminoso, guardamanos dorado y gema azul. */
function royalBlade(ctx:Ctx,x:number,y:number,len:number,angle:number,a:number,final=false){
  const cyan=final?"#ffe2a0":"#95f4ff",gold="#ffcf6c";
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=a;
  const base=-len*.27,tip=len*.53,h=len*.064;
  const g=ctx.createLinearGradient(0,-h,0,h);
  g.addColorStop(0,"#185dbb");g.addColorStop(.25,cyan);g.addColorStop(.50,"#ffffff");g.addColorStop(.70,"#42a8fa");g.addColorStop(1,"#1547a0");
  ctx.shadowColor=final?gold:"#35bfff";ctx.shadowBlur=7;
  ctx.beginPath();ctx.moveTo(base,-h);ctx.lineTo(tip*.73,-h*.74);ctx.lineTo(tip,0);ctx.lineTo(tip*.73,h*.74);ctx.lineTo(base,h);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.shadowBlur=0;ctx.strokeStyle=cyan;ctx.lineWidth=1.3;ctx.stroke();
  ctx.strokeStyle=gold;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(base+3,0);ctx.lineTo(tip-7,0);ctx.stroke();
  poly(ctx,[base-8,-h*2.45,base+7,-h*1.45,base+3,0,base+7,h*1.45,base-8,h*2.45,base-4,0],gold);
  poly(ctx,[base-22,-h*.43,base-5,-h*.43,base-5,h*.43,base-22,h*.43],"#172743");
  poly(ctx,[base-26,0,base-21,-h*.8,base-16,0,base-21,h*.8],gold);
  poly(ctx,[base-6,0,base,-h*.72,base+6,0,base,h*.72],"#3dd9ff");
  ctx.restore();
}

/** Sello circular detrás del rival; las marcas giran con el reloj real. */
function royalSeal(ctx:Ctx,x:number,y:number,rx:number,ry:number,spin:number,a:number){
  ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);
  ctx.globalAlpha=a;ctx.strokeStyle="#ffd570";ctx.lineWidth=1.6;
  for(const ratio of [1,.76,.47]){ctx.beginPath();ctx.arc(0,0,rx*ratio,0,TAU);ctx.stroke();}
  for(let i=0;i<12;i++){
    const q=i*TAU/12+spin;ctx.save();ctx.rotate(q);
    ctx.beginPath();ctx.moveTo(rx*.80,-4);ctx.lineTo(rx*.94,0);ctx.lineTo(rx*.80,4);ctx.lineTo(rx*.83,0);ctx.closePath();ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle="#52d9ff";ctx.lineWidth=2.3;
  for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,rx*1.05,spin+i*TAU/3,spin+i*TAU/3+.70);ctx.stroke();}
  ctx.restore();
}
/** Estela curvada, doble hélice de luz; cuerpo del dragón y rival
 * conservan su silueta. Todo esto queda detrás del combate. */
/** Remate sobre el rival caído: carga, rayo, rocas, humo y fuego. Solo visual. */
function dragonFinisher(ctx:Ctx,e:FightEngine,x:number,t:number,who?:string){
  const blue="#269eff",white="#eaffff";
  const att=e.fighters.find(f=>f.char.name===who)??e.fighters[0];
  const dir:1|-1=x>=att.x?1:-1;
  const scale=1.25,angle=.3,hover=Math.sin(t*9)*5;
  const dx=x-dir*105,dy=GROUND_Y-225+hover-60*(1-clamp(t/.3));
  const alpha=Math.min(clamp(t/.15),clamp((1.75-t)/.35));
  // Boca del dragón: punto (11,-13) de la imagen, girado como ella.
  const mx=dx+dir*(Math.cos(angle)*11+Math.sin(angle)*13)*scale;
  const my=dy+(Math.sin(angle)*11-Math.cos(angle)*13)*scale;
  drawAldricDragonSprite(ctx,dx,dy,dir,angle,scale,alpha,t);
  // 1) Esfera de energía que crece en la boca.
  if(t>.1&&t<1.15){
    const q=clamp((t-.1)/.35),r=8+22*q+Math.sin(t*50)*3;
    halo(ctx,mx,my,r*2.8,r*2.8,blue,.85);
    halo(ctx,mx,my,r,r,white,1);
    for(let i=0;i<many(6);i++){
      const a=i*TAU/6+t*7;
      bolt(ctx,mx,my,mx+Math.cos(a)*(45+50*q),my+Math.sin(a)*(45+50*q),i+Math.floor(t*30),blue,white,2.5,.9);
    }
  }
  // 2) Rayo hasta el rival.
  if(t>.45&&t<1.15){
    const fade=clamp((1.15-t)/.15),wob=Math.sin(t*60)*5;
    glowLine(ctx,[mx,my,(mx+x)/2+wob,(my+GROUND_Y)/2,x,GROUND_Y-10],blue,white,20,.95*fade);
    for(let i=0;i<3;i++)bolt(ctx,mx,my,x+(i-1)*30,GROUND_Y-8,i*5+Math.floor(t*24),blue,white,4,fade);
    halo(ctx,x,GROUND_Y-20,130+wob*3,70,white,.9*fade);
    groundRing(ctx,x,40+((t*260)%130),blue,4,fade);
  }
  // 3) Rocas, humo, fuego y grietas eléctricas.
  if(t>.5){
    const s=t-.5,left=clamp((1.75-t)/.45);
    for(let i=0;i<many(8);i++){
      const sx=x+(rnd(i+21)-.5)*(90+s*190);
      halo(ctx,sx,GROUND_Y-12-s*34*rnd(i+2),24+s*45,18+s*30,"#8393a8",.34*left);
    }
    ctx.globalAlpha=left;
    for(let i=0;i<many(16);i++){
      const vx=(rnd(i+5)-.5)*430,vy=190+240*rnd(i+9),r=3+6*rnd(i+13);
      const px=x+vx*s,py=Math.min(GROUND_Y-r,GROUND_Y-vy*s+420*s*s);
      poly(ctx,[px-r,py,px-r*.2,py-r,px+r,py-r*.3,px+r*.5,py+r*.7],i%3?"#2b3140":"#515b70");
    }
    for(let i=0;i<many(10);i++){
      const fxp=x+(i-4.5)*17+(rnd(i)-.5)*12,h=(28+40*rnd(i+3))*(.7+.3*Math.sin(t*23+i*2));
      poly(ctx,[fxp-7,GROUND_Y,fxp-1,GROUND_Y-h,fxp+7,GROUND_Y],"#ff7a1a");
      poly(ctx,[fxp-3,GROUND_Y,fxp,GROUND_Y-h*.55,fxp+3,GROUND_Y],"#ffd35a");
    }
    ctx.globalAlpha=1;
    for(let i=0;i<4;i++){
      const side=i%2?1:-1;
      bolt(ctx,x,GROUND_Y-4,x+side*(50+i*22),GROUND_Y-4-rnd(i)*14,i+Math.floor(t*14),blue,white,2,left);
    }
  }
}

// Tamaño visual del dragón. No cambia el daño ni el alcance.
const DRAGON_SIZE=1.6;

function dragonCinematic(ctx:Ctx,seq:AldricSequence){
  const time=seq.time,blue="#269eff",gold="#ffd56c",white="#eaffff";
  const p=dragonTarget(seq,time),head=dragonHead(seq,time);
  const rising=time<DRAGON.rise,turn=time>=DRAGON.rise&&time<DRAGON.dive+.25;
  const down=clamp((time-DRAGON.dive)/(DRAGON.slam-DRAGON.dive));
  const phase=time<DRAGON.dive?time*3.9:(time-DRAGON.dive)*5+DRAGON.dive*3.9;
  const ringY=p.y-63;
  halo(ctx,p.x,ringY,83+down*28,93,blue,.20);
  royalSeal(ctx,p.x,GROUND_Y,54+down*30,13+down*5,phase*.33,.62);
  royalSeal(ctx,p.x,ringY+24,63,18,-phase*.8,.54);
  // Dos cintas helicoidales se cruzan por detrás del cuerpo, no por la cara.
  for(let side=0;side<2;side++){
    const pts:number[]=[];
    for(let j=0;j<=24;j++){
      const u=j/24,angle=phase+u*TAU*1.25+side*Math.PI;
      const taper=.72+.28*Math.sin(Math.PI*u);
      pts.push(p.x+Math.cos(angle)*67*taper,p.y-120+u*153+Math.sin(angle)*8);
    }
    glowLine(ctx,pts,side?gold:blue,side?"#fff1b6":white,side?1.9:3.1,.65);
  }
  // Huella de movimiento real de la cabeza: forma una curva continua mientras
  // el dragón sube, gira de lado y apunta hacia el suelo.
  if(time>.05){
    for(let layer=0;layer<2;layer++){
      const pts:number[]=[];
      for(let j=0;j<=14;j++){
        const q=dragonHead(seq,Math.max(0,time-(1-j/14)*.75)),u=j/14;
        pts.push(q.x+seq.dir*(layer?10:-12)*(1-u),q.y+(layer?13:26)*(1-u));
      }
      glowLine(ctx,pts,layer?gold:blue,white,layer?1.6:4,.45+down*.20);
    }
  }
  if(turn){
    const q=clamp((time-DRAGON.rise)/.40);
    royalSeal(ctx,p.x,ringY,90+12*q,45,phase,.72*(1-.30*q));
    // Al coronar la espiral, las chispas convergen hacia la mandíbula.
    for(let i=0;i<6;i++){
      const a=phase*.9+i*TAU/6,r=78-q*40;
      glowLine(ctx,[p.x+Math.cos(a)*r,ringY+Math.sin(a)*r*.8,head.x,head.y],gold,white,2,.45);
    }
  }
  // Estela: copias del dragón en instantes anteriores, para dar velocidad.
  for(let i=cinematicEnabled()?visualBudget().trails:3;i>=1;i--){
    const past=dragonHead(seq,Math.max(0,time-i*.07));
    drawAldricDragonSprite(ctx,past.x,past.y,seq.dir,past.angle,past.scale*DRAGON_SIZE,.30/i,Math.max(0,time-i*.07));
  }
  // Relámpagos que caen del cielo sobre el rival, cambiando de forma.
  for(let i=0;i<many(3);i++){
    const beat=Math.floor(time*14)+i*7;
    bolt(ctx,p.x+(rnd(beat)-.5)*260,GROUND_Y-330,p.x+(rnd(beat+3)-.5)*40,p.y-60,beat,blue,white,3.5,.85);
  }
  drawAldricDragonSprite(ctx,head.x,head.y,seq.dir,head.angle,head.scale*DRAGON_SIZE,1,time);
  // Partículas en espiral adheridas al recorrido; su cantidad baja en móviles.
  for(let i=0;i<many(19);i++){
    const u=(i*.067+time*(rising?.48:.72))%1,ang=phase+i*2.39;
    const x=p.x+Math.cos(ang)*(52+u*24),y=p.y-18-126*u;
    ctx.globalAlpha=(1-u)*.78;poly(ctx,[x,y-5,x+2.3,y,x,y+5,x-2.3,y],i%4===0?gold:white);
  }ctx.globalAlpha=1;
  if(down>.68){
    const q=(down-.68)/.32;
    for(let i=-2;i<=2;i++){
      const x=head.x+i*22;
      glowLine(ctx,[x-seq.dir*12,head.y-125*q-25,x,head.y+10],blue,white,2.3,.24+q*.34);
    }
    groundRing(ctx,seq.landingX,25+q*62,gold,3,.85);
  }
}

/** Cinco oleadas, una espada distinta por cada contacto confirmado. */
function swordCinematic(ctx:Ctx,seq:AldricSequence){
  const t=seq.time,p=swordsTarget(seq,t),blue="#269eff",gold="#ffd56c",white="#eaffff";
  royalSeal(ctx,p.x,GROUND_Y,62,14,t*.8,.65);
  const wave=Math.min(4,Math.floor(t/.85));
  const local=t-wave*.85;
  if(local<.3){
    const q=clamp(local/.30);
    royalSeal(ctx,p.x,p.y-92,70+q*30,45+q*16,-t*1.8,.44*(1-q));
  }
  for(let i=0;i<SWORD_HITS.length;i++){
    const h=SWORD_HITS[i],delta=t-h,final=i===24,lead=final?.35:.27,after=final?.18:.13;
    if(delta < -lead || delta>after)continue;
    const r=swordRay(i,seq.dir),contact=swordsTarget(seq,h),sign=i%2?1:-1;
    const cx=contact.x+seq.dir*sign*13,cy=contact.y-r.height;
    const ux=Math.cos(r.angle),uy=Math.sin(r.angle);
    const progress=delta<0?1+delta/lead:delta/after;
    const travel=delta<0?-r.travel*(1-progress)**1.17:70*progress;
    const x=cx+ux*(travel-r.length*.53),y=cy+uy*(travel-r.length*.53);
    const alpha=delta<0?Math.min(1,progress*4):1-progress;
    halo(ctx,x,y,final?74:40,final?46:28,blue,.33*alpha);
    glowLine(ctx,[x-ux*73,y-uy*73,x+ux*r.length*.50,y+uy*r.length*.50],blue,final?gold:white,final?5:2.5,.85*alpha);
    royalBlade(ctx,x,y,r.length,r.angle,alpha,final);
  }
  // Los cinco puntos de la corona muestran la oleada, no sustituyen los golpes.
  for(let i=0;i<5;i++){
    const a=-Math.PI*.83+i*Math.PI*.165,rx=92,ry=66;
    const x=p.x+Math.cos(a)*rx,y=p.y-92+Math.sin(a)*ry;
    if(i<=wave){ctx.globalAlpha=.78;poly(ctx,[x,y-5,x+3,y,x,y+5,x-3,y],gold);}
    else{ctx.globalAlpha=.30;poly(ctx,[x,y-4,x+2,y,x,y+4,x-2,y],blue);}
  }ctx.globalAlpha=1;
}

/** El destello se genera solo cuando el motor registra el impacto. */
function aldricContactFx(ctx:Ctx,fx:Effect){
  const k=clamp(fx.t/.23),a=1-k,index=fx.hitIndex??0,dir=fx.hitDir??1,swords=fx.moveId===ALDRIC_MOVES.swords;
  const blue="#40bfff",gold="#ffd875",white="#f7ffff";
  const angle=swords?swordRay(index,dir).angle:(index%2===0?-.64:.78)*dir;
  const radius=(fx.size??1)*(18+24*k);
  ctx.save();ctx.translate(fx.x,fx.y);ctx.rotate(angle);
  // Un corte en media luna (dos capas) o mordida de electricidad.
  const pts:number[]=[];
  for(let j=0;j<=10;j++){const q=-.9+j*.18;pts.push(Math.cos(q)*radius*.47,Math.sin(q)*radius*1.02);}
  glowLine(ctx,pts,blue,index%5===4?gold:white,3.2*(1-k)+.7,a*.95);
  const nr=many(8);
  for(let j=0;j<nr;j++){
    const q=(j*TAU/nr)+index*.41,rr=radius*(.45+.65*k);
    glowLine(ctx,[Math.cos(q)*rr*.42,Math.sin(q)*rr*.42,Math.cos(q)*rr,Math.sin(q)*rr],j%3===0?gold:blue,white,1.5,a*.82);
  }
  ctx.globalAlpha=a*.95;poly(ctx,[-6,0,0,-4,6,0,0,4],white);ctx.restore();
}

/** Efectos reales de los dos supers del Rey: no se simulan impactos fallidos. */
function aldricBack(ctx:Ctx,e:FightEngine,t:number){
  const blue="#269eff", gold="#ffd56c", white="#eaffff";
  for(const p of e.projectiles){
    const y=GROUND_Y-p.height;
    if(p.move.id===ALDRIC_MOVES.dragon){
      const scale=.84+Math.min(.16,p.age*.8);
      halo(ctx,p.x-p.dir*55,y,160,72,blue,.45);
      drawAldricDragonSprite(ctx,p.x+p.dir*18,y,p.dir,0,scale*DRAGON_SIZE,1,t);
      for(let i=0;i<3;i++)bolt(ctx,p.x-p.dir*(120+i*24),y+Math.sin(i*4+t*10)*30,p.x+p.dir*28,y+i*10-10,i+Math.floor(t*24),blue,white,2.3,.8);
    }else if(p.move.id===ALDRIC_MOVES.swords){
      // Una espada de apertura, no cinco colisiones simultáneas ficticias.
      // Las otras 24 se crean después de confirmar el primer contacto.
      const angle=p.dir===1?0:Math.PI,x=p.x-p.dir*36;
      halo(ctx,x,y,95,48,blue,.40);
      glowLine(ctx,[x-p.dir*105,y+12,x-p.dir*70,y-8,x+p.dir*56,y],blue,white,4,.85);
      royalBlade(ctx,x,y,128,angle,1);
    }
  }
  const seq=e.aldricSequence;
  if(seq&&!seq.slammed){
    if(seq.kind==="dragon")dragonCinematic(ctx,seq);
    else swordCinematic(ctx,seq);
  }
  for(const fx of e.effects){
    if(fx.kind!=="aldricSlam" && fx.kind!=="aldricSwordsHit")continue;
    const slam=fx.kind==="aldricSlam",k=clamp(fx.t/1.05),fade=1-k;
    if(slam)dragonFinisher(ctx,e,fx.x,fx.t,fx.who);
    halo(ctx,fx.x,fx.y-(slam?55:0),slam?190:108,slam?131:83,blue,.67*fade);
    if(slam){
      const pulse=Math.max(0,1-k*2);
      halo(ctx,fx.x,GROUND_Y-35,140+80*k,72+60*k,white,.75*pulse);
      ctx.save();ctx.globalAlpha=.63*pulse;
      const g=ctx.createLinearGradient(fx.x,GROUND_Y-180,fx.x,GROUND_Y);
      g.addColorStop(0,"rgba(62,160,255,0)");g.addColorStop(.65,"#2aa5ff");g.addColorStop(1,"#f8ffff");
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(fx.x-64-28*k,GROUND_Y);ctx.lineTo(fx.x-20,GROUND_Y-150);ctx.lineTo(fx.x+20,GROUND_Y-150);ctx.lineTo(fx.x+64+28*k,GROUND_Y);ctx.closePath();ctx.fill();ctx.restore();
      for(let i=0;i<4;i++)groundRing(ctx,fx.x,35+k*(120+i*44),i%2?gold:blue,5*fade+1,.85*fade);
      royalSeal(ctx,fx.x,GROUND_Y,55+k*118,15+k*14,k*2.5,.9*fade);
      for(let i=0;i<11;i++){
        const q=(i-5)*.20,r=70+k*(86+15*rnd(i+4));
        const ex=fx.x+Math.sin(q)*r*1.7,ey=GROUND_Y-Math.cos(q)*r;
        glowLine(ctx,[fx.x+(i-5)*9,GROUND_Y-4,ex,ey],blue,i%3===0?gold:white,2.5*fade,.75*fade);
      }
      for(let i=0;i<7;i++){
        const x=fx.x+(i-3)*(18+28*k);
        bolt(ctx,fx.x,GROUND_Y-8,x,GROUND_Y-40-(1-k)*(110+40*rnd(i)),i+Math.floor(t*12),blue,i%2?gold:white,4,fade*.9);
      }
    }else{
      for(let i=-2;i<=2;i++)royalBlade(ctx,fx.x+i*(8+45*k),fx.y-i*8,106,(-.8+i*.38)+k*.35,fade*.87,true);
      royalSeal(ctx,fx.x,fx.y,48+k*106,30+k*42,k*2.3,.8*fade);
      groundRing(ctx,fx.x,30+k*100,blue,4,fade);
    }
    for(let i=0;i<many(18);i++){
      const q=i*TAU/18,rr=24+k*(62+60*rnd(i));
      const x=fx.x+Math.cos(q)*rr,y=fx.y+Math.sin(q)*rr*.75-k*38;
      ctx.globalAlpha=fade;poly(ctx,[x,y-6,x+3,y,x,y+6,x-3,y],i%3?white:gold);
    }ctx.globalAlpha=1;
  }
}

/** Disparos: cabeza compacta con forma propia y estela, en vez de bolas de luz. */
function projectile(ctx: Ctx, p: Projectile, f: Fighter, t: number) {
  const def = p.move.projectile;
  if (!def) return;
  const style = styleOf(f.char.name);
  const [c, core] = colors(style, def.glow);
  const rx = Math.min(46, def.w * 0.5);
  const ry = Math.min(34, def.h * 0.5);
  ctx.save();
  ctx.translate(p.x, GROUND_Y - p.height);
  ctx.scale(p.dir, 1);
  for (let i = -1; i <= 1; i++) glowLine(ctx, [-rx * (2.6 - Math.abs(i)), i * ry * 0.75, -rx * 0.3, i * ry * 0.45], c, core, 3, 0.55);
  if (style === "espada" || style === "metal") {
    // media luna cortante
    for (let i = 0; i < 2; i++) {
      const pts: number[] = [];
      for (let s = -5; s <= 5; s++) pts.push(Math.cos(s * 0.26) * rx - rx * 0.4 - i * 20, Math.sin(s * 0.26) * ry * 1.7);
      glowLine(ctx, pts, c, core, i ? 3 : 6, i ? 0.55 : 0.95);
    }
    if (style === "espada") sword(ctx, 0, 0, rx * 2, 0, c, core, 0.95);
  } else if (style === "hielo") {
    ctx.rotate(Math.PI / 2);
    for (let i = -1; i <= 1; i++) spike(ctx, i * ry * 0.6, rx * 0.6, ry * 0.4, rx * (1.7 - Math.abs(i) * 0.6), 0, c, core, 0.95);
    ctx.rotate(-Math.PI / 2);
  } else {
    ctx.rotate(Math.PI / 2);
    tongue(ctx, 0, -rx * 0.55, ry * 0.85, -rx * 0.55, 0, c, core, 0.95);
    tongue(ctx, 0, -rx * 0.55, ry * 0.85, rx * 2.1, Math.sin(t * 22 + p.x) * 8, c, core, 0.85);
    ctx.rotate(-Math.PI / 2);
    if (style === "rayo" || style === "sombra")
      for (let i = 0; i < 3; i++) bolt(ctx, -rx, 0, rx * 0.6, (i - 1) * ry, i * 11 + Math.floor(t * 18), c, core, 2, 0.8);
  }
  ctx.restore();
}

/** Chispas de impacto: centro libre, rayos cortos hacia fuera. */
function impact(ctx: Ctx, fx: Effect) {
  const k = clamp(fx.t / 0.3);
  if (k >= 1) return;
  const style = styleOf(fx.who ?? "");
  const [c, core] = colors(style, fx.color ?? "#ff9a3c");
  const size = fx.size ?? 1;
  const n = many(9);
  for (let i = 0; i < n; i++) {
    const q = (i / n) * TAU + rnd(fx.x + i);
    const inner = (10 + k * 34) * size;
    const outer = inner + (20 + rnd(i + fx.y) * 20) * size * (1 - k);
    glowLine(ctx, [fx.x + Math.cos(q) * inner, fx.y + Math.sin(q) * inner, fx.x + Math.cos(q) * outer, fx.y + Math.sin(q) * outer], c, core, 2.4, (1 - k) * 0.9);
  }
  if (k < 0.35) {
    const s = 15 * size;
    ctx.globalAlpha = 0.6 * (1 - k / 0.35);
    poly(ctx, [fx.x - s, fx.y, fx.x - 3, fx.y - 3, fx.x, fx.y - s, fx.x + 3, fx.y - 3, fx.x + s, fx.y, fx.x + 3, fx.y + 3, fx.x, fx.y + s, fx.x - 3, fx.y + 3], "#fff6d8");
    ctx.globalAlpha = 1;
  }
}

/** Eclipse: un sol negro comprimido en un portal, con una caída vertical
 * que coincide con el instante de la caja activa. El círculo del suelo
 * permanece fijo y deja ver qué zona debe abandonar el rival. */
function bromEclipseCharge(ctx:Ctx,f:Fighter,x:number,t:number){
  const m=f.move!;
  const q=clamp(f.moveTime/m.startup), fall=clamp((q-.52)/.48), cy=GROUND_Y-265+203*fall*fall;
  const r=23+28*clamp(q/.52)+8*fall;
  ctx.save();
  groundRing(ctx,x,64,"#d52aff",4,.86);
  groundRing(ctx,x,44+12*q,"#ffe18a",1.5,.75);
  // Dientes del sello: el marcador no se mueve aunque el rival se aleje.
  for(let i=0;i<8;i++){
    const a=i*TAU/8+t*.8;
    const gx=x+Math.cos(a)*60, gy=GROUND_Y+Math.sin(a)*10;
    poly(ctx,[gx-4,gy,gx,gy-6,gx+4,gy,gx,gy+3],"#edb3ff");
  }
  // Portal separado del cuerpo y esfera de energía con núcleo oscuro.
  const portalY=GROUND_Y-265;
  halo(ctx,x,portalY,103,45,"#aa28ff",.68*(1-fall));
  ctx.globalAlpha=.90*(1-fall);
  ctx.strokeStyle="#b348ff";ctx.lineWidth=4;
  ctx.beginPath();ctx.ellipse(x,portalY,68+q*16,18,0,0,TAU);ctx.stroke();
  ctx.strokeStyle="#ffd893";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,portalY,56+q*14,13,0,0,TAU);ctx.stroke();
  ctx.globalAlpha=1;
  if(fall>0){
    const tail=65+100*fall;
    for(let i=-1;i<=1;i++) glowLine(ctx,[x+i*12,cy-tail,x+i*20,cy-tail*.45,x,cy],"#9e27f6","#ffe3ff",3+fall*2,.56);
  }
  const g=ctx.createRadialGradient(x-r*.18,cy-r*.22,r*.08,x,cy,r*1.55);
  g.addColorStop(0,"#15051a");g.addColorStop(.47,"#260938");g.addColorStop(.60,"#7d1ce6");g.addColorStop(.69,"#f6aaff");g.addColorStop(.75,"#ffecb5");g.addColorStop(.82,"#a72cfa");g.addColorStop(1,"rgba(121,25,218,0)");
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,cy,r*1.55,0,TAU);ctx.fill();
  ctx.fillStyle="#140a27";ctx.beginPath();ctx.arc(x,cy,r*.81,0,TAU);ctx.fill();
  ctx.strokeStyle="#ffdeb0";ctx.lineWidth=2.7;ctx.beginPath();ctx.arc(x,cy,r*.91,0,TAU);ctx.stroke();
  for(let i=0;i<many(10);i++){
    const a=t*5+i*TAU/many(10),rr=r+12+10*rnd(i);
    glowLine(ctx,[x+Math.cos(a)*rr,cy+Math.sin(a)*rr,x+Math.cos(a+.5)*r*.9,cy+Math.sin(a+.5)*r*.9,x+Math.cos(a+.7)*r*.62,cy+Math.sin(a+.7)*r*.62],"#e04aff","#fff0b7",2,.78);
  }
  halo(ctx,f.x+f.facing*20,f.y-115,50,48,"#ad31ff",.45*(1-fall));
  ctx.restore();
}

/** Explosión localizada, únicamente visual. Todos los elementos sólidos
 * se dibujan DETRÁS de los personajes; las chispas delanteras son finas. */
function bromDetonation(ctx:Ctx,fx:Effect){
  const eclipse=fx.kind==="bromEclipse",k=clamp(fx.t/(eclipse?1.18:1.45));
  const fade=(1-k)*(1-k), burst=1-Math.pow(1-k,3);
  const x=fx.x,y=fx.y, hot=eclipse?"#f6d4ff":"#fff0ba",c=eclipse?"#b329ff":"#ff3159",outer=eclipse?"#5622dc":"#9b22e8";
  ctx.save();
  // Nubes radiales luminosas con centro que se disipa, sin cubrir toda la pantalla.
  halo(ctx,x,y-22,84+burst*170,78+burst*145,outer,.94*fade);
  // Corona dentada de energía: silueta clara incluso sobre escenarios
  // muy iluminados. Forma radial en Juicio, vertical en Eclipse.
  const crown=44+burst*(eclipse?126:194),cy0=y-30*burst;
  const flare=(1-k)*Math.min(1,.62+k*6);
  for(const [scale,color,opacity] of [[1.15,outer,.76],[.91,c,.92],[.56,hot,.84]] as [number,string,number][]){
    const pts:number[]=[];
    for(let i=0;i<32;i++){
      const a=i*TAU/32;
      const radius=crown*scale*(i%2===0?.93+.32*rnd(i):.54+.16*rnd(i+6));
      const sx=eclipse?.75:1.24,sy=eclipse?1.40:1.04;
      pts.push(x+Math.cos(a)*radius*sx,cy0+Math.sin(a)*radius*sy);
    }
    ctx.globalAlpha=flare*opacity;poly(ctx,pts,color);
  }
  ctx.globalAlpha=1;
  for(let i=0;i<many(10);i++){
    const a=i*TAU/many(10), r=18+burst*(62+34*rnd(i+4));
    const cx=x+Math.cos(a)*r,cy=y+Math.sin(a)*r*.72-35*burst;
    halo(ctx,cx,cy,34+35*burst,31+37*burst,i%3===0?outer:c,.80*fade);
  }
  // Núcleo al instante de contacto: cae a cero rápidamente; no hay parpadeo.
  if(k<.48){
    const r=31+burst*92, light=1-k/.48;
    const g=ctx.createRadialGradient(x,y,0,x,y,r*1.6);
    g.addColorStop(0,hot);g.addColorStop(.35,hot);g.addColorStop(.6,c);g.addColorStop(1,"rgba(130,30,220,0)");
    ctx.globalAlpha=.96*light;ctx.fillStyle=g;
    ctx.beginPath();ctx.arc(x,y,r*1.6,0,TAU);ctx.fill();ctx.globalAlpha=1;
  }
  if(eclipse){
    const shaft=clamp(k/.09)*(1-clamp((k-.55)/.4));
    const cy=GROUND_Y-300;
    const grad=ctx.createLinearGradient(x-66,0,x+66,0);
    grad.addColorStop(0,"rgba(95,32,248,0)");grad.addColorStop(.20,"#6723ce");
    grad.addColorStop(.43,"#c26aff");grad.addColorStop(.50,"#fff3d8");grad.addColorStop(.57,"#c26aff");
    grad.addColorStop(.80,"#6723ce");grad.addColorStop(1,"rgba(95,32,248,0)");
    ctx.globalAlpha=.78*shaft;ctx.fillStyle=grad;
    ctx.beginPath();ctx.moveTo(x-47,GROUND_Y);ctx.lineTo(x-66,cy);ctx.lineTo(x+66,cy);ctx.lineTo(x+47,GROUND_Y);ctx.closePath();ctx.fill();
    ctx.globalAlpha=1;
    for(let i=0;i<3;i++){
      const r=64+105*burst-i*18;
      ctx.globalAlpha=shaft*(.8-i*.15);ctx.strokeStyle=i===0?"#ffdc9a":"#c669ff";ctx.lineWidth=4-i;
      ctx.beginPath();ctx.ellipse(x,GROUND_Y-55-i*74,r,14+6*i,0,0,TAU);ctx.stroke();
    }
    ctx.globalAlpha=1;
    // Una detonación VERTICAL, distinta al haz horizontal.
    for(let i=-2;i<=2;i++){
      const h=(136+45*rnd(i+23))*Math.sin(Math.PI*Math.min(1,k+.20));
      const base=x+i*15;
      tongue(ctx,base,GROUND_Y,18+burst*10,h,Math.sin(i*2)*24,outer,hot,.65*fade);
    }
  }else{
    // Las lenguas del estallido empujan hacia arriba, con bordes de fuego.
    for(let i=-2;i<=2;i++)tongue(ctx,x+i*22,y+45,18,65+burst*82,Math.sin(i*2)*28,c,hot,.6*fade);
  }
  for(let i=0;i<3;i++){
    const q=clamp(k*1.4-i*.13);
    if(q<=0||q>=1)continue;
    const rr=40+q*(eclipse?210:300);
    ctx.globalAlpha=(1-q)*.9;
    ctx.strokeStyle=i===0?hot:c;ctx.lineWidth=6-i;
    ctx.beginPath();ctx.ellipse(x,y,rr,rr*(eclipse?.85:.68),0,0,TAU);ctx.stroke();
    ctx.globalAlpha=1;
    groundRing(ctx,x,rr,i===0?hot:outer,6-i,(1-q)*.90);
  }
  // Esquirlas de energía y rayo quebrado que salen de la explosión.
  const n=many(22);
  for(let i=0;i<n;i++){
    const a=i*TAU/n+rnd(i)*.45;
    const inner=28+burst*(90+77*rnd(i+19)),len=(28+57*rnd(i+36))*fade;
    glowLine(ctx,[x+Math.cos(a)*inner,y+Math.sin(a)*inner*.80-17*burst,
      x+Math.cos(a)*(inner+len),y+Math.sin(a)*(inner+len)*.80-17*burst],i%3===0?outer:c,hot,2.9,fade*.83);
  }
  ctx.restore();
}

/** Rayo del Juicio: núcleo grueso, bordes turbulentos y hélices de
 * electricidad entre las manos de Brom y el punto de impacto confirmado. */
function bromCinematicBack(ctx: Ctx, e: FightEngine, t: number) {
  const seq = e.bromDesperation;
  if (!seq) return;
  const f = e.fighters[seq.attacker];
  const age = seq.time;
  const dx = seq.dir, y = f.y - 87;
  const from = f.x + dx * 56;
  if (age >= BROM_SEQUENCE.land && age < BROM_SEQUENCE.beamStart) {
    const q = clamp((age-BROM_SEQUENCE.land)/(BROM_SEQUENCE.beamStart-BROM_SEQUENCE.land));
    const r = 17+q*38;
    ctx.save();
    halo(ctx,from,y,r*2.1,r*2.1,"#b828ff",.85*q);
    const g=ctx.createRadialGradient(from-r*.1,y-r*.15,0,from,y,r*1.65);
    g.addColorStop(0,"#ffffff");g.addColorStop(.26,"#fff0bd");g.addColorStop(.48,"#ff7943");
    g.addColorStop(.68,"#ed287d");g.addColorStop(.83,"#9a21f5");g.addColorStop(1,"rgba(145,35,255,0)");
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(from,y,r*1.65,0,TAU);ctx.fill();
    for(let i=0;i<many(14);i++){
      const a=t*5+i*TAU/many(14),rr=r+26+(1-q)*43;
      glowLine(ctx,[from+Math.cos(a)*rr,y+Math.sin(a)*rr,from+Math.cos(a+.6)*r*.78,y+Math.sin(a+.6)*r*.78,from,y],"#ef3096","#fff1da",2.7,.76);
    }
    // Anillos de compresión y presión a ras de suelo; no cubren a Brom.
    for(let i=0;i<3;i++){
      const v=1-(q*2.4+i/3)%1;
      ctx.globalAlpha=.7*(1-v);ctx.strokeStyle=i===0?"#fff1bc":"#fb4a94";ctx.lineWidth=4;
      ctx.beginPath();ctx.ellipse(from,y,(11+r*.82+v*36)*.62,11+r*.82+v*36,0,0,TAU);ctx.stroke();
      ctx.globalAlpha=1;
      groundRing(ctx,f.x,48+q*76+v*35,"#ff416b",3,.38*(1-v));
    }
    ctx.restore();return;
  }
  if(age < BROM_SEQUENCE.beamStart || age >= BROM_SEQUENCE.beamEnd) return;
  const arrival=clamp((age-BROM_SEQUENCE.beamStart)/(BROM_SEQUENCE.beamHit-BROM_SEQUENCE.beamStart));
  // El núcleo conserva su grosor más de un segundo y solo se disipa al final.
  const tail=clamp((BROM_SEQUENCE.beamEnd-age)/.38);
  const grow=Math.pow(arrival,.62);
  const strength=clamp(arrival*3)*Math.sqrt(tail);
  const post=clamp((age-BROM_SEQUENCE.beamHit)/.20);
  const endX=seq.landingX+dx*(230*post);
  const tip=from+(endX-from)*grow;
  const span=Math.abs(tip-from);
  if(span<2)return;
  const w=(62+6*Math.sin(age*17))*strength;
  ctx.save();
  ctx.translate(from,y);ctx.scale(dx,1);
  // Perfil de un cañón de plasma: boca ancha, onda de presión y centro incandescente.
  const shape=(mul:number,rough:number,fill:string|CanvasGradient,alpha:number)=>{
    ctx.beginPath();
    for(let i=0;i<=28;i++){
      const u=i/28;
      const profile=.49+.48*(1-Math.exp(-u*7))+.10*Math.sin(Math.PI*u);
      const edge= w*mul*profile*(1+rough*Math.sin(u*25-age*18)+rough*.42*Math.sin(u*61+age*13));
      const yy=3*Math.sin(u*9+age*9)*u;
      if(i===0)ctx.moveTo(0,yy-edge);else ctx.lineTo(span*u,yy-edge);
    }
    for(let i=28;i>=0;i--){
      const u=i/28,profile=.49+.48*(1-Math.exp(-u*7))+.10*Math.sin(Math.PI*u);
      const edge=w*mul*profile*(1+rough*Math.sin(u*28+age*17)+rough*.42*Math.cos(u*58-age*16));
      ctx.lineTo(span*u,3*Math.sin(u*9+age*9)*u+edge);
    }
    ctx.closePath();ctx.globalAlpha=alpha*tail;ctx.fillStyle=fill;ctx.fill();
  };
  const outer=ctx.createLinearGradient(0,-w*1.95,0,w*1.95);
  outer.addColorStop(0,"rgba(88,22,230,0)");outer.addColorStop(.20,"#8f27f3");
  outer.addColorStop(.40,"#f21b58");outer.addColorStop(.60,"#f21b58");outer.addColorStop(.80,"#8f27f3");outer.addColorStop(1,"rgba(88,22,230,0)");
  shape(1.95,.13,outer,.82);
  const body=ctx.createLinearGradient(0,-w*1.18,0,w*1.18);
  body.addColorStop(0,"#ed1569");body.addColorStop(.18,"#ff5854");body.addColorStop(.39,"#ffce84");
  body.addColorStop(.50,"#fff9e7");body.addColorStop(.61,"#ffce84");body.addColorStop(.82,"#ff5854");body.addColorStop(1,"#ed1569");
  shape(1.18,.09,body,.98);
  shape(.54,.06,"#fff6d7",.96);
  shape(.26,.035,"#ffffff",.98);
  ctx.globalAlpha=1;
  // Fibras de plasma que se desplazan DE LAS MANOS HACIA EL RIVAL.
  for(let i=0;i<many(12);i++){
    const phase=((age*2.6+rnd(i+37))%1+1)%1;
    const start=phase*span, len=(46+95*rnd(i+14))*Math.min(1,span/220);
    const end=Math.min(span,start+len);
    const off=(rnd(i+71)-.5)*w*1.2;
    const a=Math.min(1,(end-start)/30);
    glowLine(ctx,[start,off,end,off+(rnd(i+3)-.5)*12],i%3===0?"#ff8c6a":"#fbaaff","#fff8dc",1.6+2*rnd(i),a*.75*tail);
  }
  // Corrientes eléctricas en forma helicoidal y relámpagos en los bordes.
  for(let i=0;i<3;i++){
    const pts:number[]=[];
    for(let j=0;j<=25;j++){
      const u=j/25;
      pts.push(span*u,Math.sin(u*TAU*2.3-age*21+i*TAU/3)*w*.95*(.45+.55*u));
    }
    glowLine(ctx,pts,i===0?"#e13bfb":"#ff863b","#fff4e2",3.3,tail*.79);
  }
  for(let i=0;i<2;i++){
    const sign=i===0?-1:1,pts:number[]=[];
    for(let j=0;j<=15;j++){
      const u=j/15;
      const rad=w*(.53+.80*u)*(1+.16*Math.sin(j*9-age*16));
      pts.push(span*u,sign*rad);
    }
    glowLine(ctx,pts,"#ce48ff","#ffe2fd",2.2,tail*.62);
  }
  // Núcleo de salida y ondas de choque viajeras, dibujados detrás del sprite.
  halo(ctx,0,0,w*.90,w*1.22,"#e92a85",.9*tail);
  const muzzle=ctx.createRadialGradient(0,0,0,0,0,Math.max(1,w*.72));
  muzzle.addColorStop(0,"#fff");muzzle.addColorStop(.46,"#fff2b5");muzzle.addColorStop(.73,"#ff684b");muzzle.addColorStop(1,"rgba(201,35,244,0)");
  ctx.globalAlpha=.96*tail;ctx.fillStyle=muzzle;ctx.beginPath();ctx.arc(0,0,Math.max(1,w*.72),0,TAU);ctx.fill();
  ctx.globalAlpha=1;
  for(let i=0;i<4;i++){
    const u=((age*2.15+i*.25)%1+1)%1;
    const radius=w*(.75+.55*u);
    ctx.globalAlpha=(1-u)*tail*.76;ctx.strokeStyle=i%2===0?"#fff6b9":"#ff90ce";
    ctx.lineWidth=4-i*.4;ctx.beginPath();ctx.ellipse(span*u,0,12+radius*.18,Math.max(1,radius),0,0,TAU);ctx.stroke();
  }
  ctx.globalAlpha=1;ctx.restore();
  // Ondas a ras del suelo recorren el trayecto sin ocultar manos ni piernas.
  for(let i=0;i<3;i++){
    const u=((age*1.8+i/3)%1+1)%1;
    groundRing(ctx,from+dx*span*u,35+w*.8+u*26,"#ff3d78",3.5,(1-u)*tail*.65);
  }
}
/** Indicador de mareo sobre la cabeza: sin cubrir la cara del rival. */
function bromCinematicFront(ctx: Ctx, e: FightEngine, t: number) {
  const seq=e.bromDesperation;
  if(!seq) return;
  const rival=e.fighters[1-seq.attacker];
  if(!rival.bromDizzy) return;
  ctx.save();
  for(let i=0;i<3;i++){
    const a=t*7+i*TAU/3, x=rival.x+Math.cos(a)*31, y=rival.y-172+Math.sin(a)*8;
    const r=6+Math.sin(a)*1.4;
    const points:number[]=[];
    for(let j=0;j<10;j++){const p=-Math.PI/2+j*Math.PI/5, rr=j%2?r*.47:r;points.push(x+Math.cos(p)*rr,y+Math.sin(p)*rr);}
    ctx.globalAlpha=.85;poly(ctx,points,"#ffdc76");
    ctx.globalAlpha=1;
  }
  ctx.restore();
}

/** Capa 4: delante de los luchadores, siempre fino o transparente. */
export function drawFrontFx(ctx: Ctx, e: FightEngine, t: number) {
  ctx.save();
  e.fighters.forEach((f, idx) => {
    const style = styleOf(f.char.name);
    const [c, core] = colors(style, f.char.palette.glow);
    const rival = e.fighters[1 - idx];
    const ult = ultimatePhase(f);
    const m = f.move;

    if (f.char.id === BROM_ID) {
      if(m && !f.bromCinematicPose && f.moveTime>=m.startup && f.moveTime<m.startup+m.active) {
        const hit=f.hitRect();
        if(hit){
          const x=hit.x+hit.w/2,y=hit.y+hit.h/2;
          const pts=[x-f.facing*24,y-13,x,y-22,x+f.facing*12,y+5,x+f.facing*34,y-7];
          glowLine(ctx,pts,"#ff3159","#f5c7ff",3,.73);
        }
      }
      if(!drawDefenseArt(ctx,f)&&(f.defense?.type==="shield"||f.defense?.type==="counter")){
        const pts:number[]=[];
        for(let i=-5;i<=5;i++)pts.push(f.x+f.facing*(12+Math.cos(i*.25)*39),f.y-68+Math.sin(i*.25)*66);
        glowLine(ctx,pts,f.defense.color,"#ffd4fa",2.5,.66);
      }
      return;
    }

    // Liberación: el poder viaja hacia el rival.
    if (ult && ult.release >= 0 && ult.m.kind !== "projectile") {
      const from = f.x + f.facing * 42;
      const to = rival.x - f.facing * 18;
      const reach = clamp(ult.release * 2.5);
      const tip = from + (to - from) * reach;
      const a = 0.75 * ult.fade * (1 - ult.release * 0.5);
      for (let i = 0; i < 2; i++) {
        const lift = (i ? 34 : -30) + Math.sin(t * 20 + i) * 4;
        glowLine(ctx, [from, f.y - 85, (from + tip) / 2, f.y - 85 + lift, tip, rival.y - 85], c, core, i ? 3 : 5, a);
      }
      if (style === "espada") sword(ctx, tip, rival.y - 85, 92, f.facing > 0 ? 0 : Math.PI, c, core, a);
    } else if (m && m.motion && m.cost >= 0 && f.moveTime >= m.startup && f.moveTime < m.startup + m.active) {
      // especiales cuerpo a cuerpo: un tajo delante del golpe
      const hit = f.hitRect();
      if (hit) {
        const pts: number[] = [];
        const cx = hit.x + hit.w / 2;
        for (let s = -5; s <= 5; s++) pts.push(cx + f.facing * Math.cos(s * 0.27) * hit.w * 0.45, hit.y + hit.h / 2 + Math.sin(s * 0.27) * Math.max(34, hit.h * 0.6));
        glowLine(ctx, pts, c, core, 4, 0.7);
      }
    }

    // Unas pocas partículas frontales, muy transparentes.
    if (ult || f.transTime > 0) {
      ctx.fillStyle = core;
      const n = many(8);
      for (let i = 0; i < n; i++) {
        const life = (t * 1.2 + rnd(i)) % 1;
        ctx.globalAlpha = 0.28 * (1 - life);
        ctx.fillRect(f.x + Math.sin(i * 7.3 + t * 2) * 38, f.y - life * 70, 3, 6);
      }
      ctx.globalAlpha = 1;
    }

    // Prisión glacial: cristales en los pies y contorno fino.
    if (f.iceLock > 0) {
      for (let i = -2; i <= 2; i++) spike(ctx, f.x + i * 20, f.y + 3, 9, 34 - Math.abs(i) * 7, i * 5, "#2aa8e8", "#d8f6ff", 0.6);
      for (let i = -1; i <= 1; i += 2) glowLine(ctx, [f.x + i * 34, f.y - 20, f.x + i * 44, f.y - 80, f.x + i * 30, f.y - 140], "#67d8ff", "#eafcff", 2, 0.55);
    }

    // Barrera: solo el borde delantero.
    const d = f.defense;
    if (!drawDefenseArt(ctx,f) && d && (d.type === "shield" || d.type === "counter")) {
      const pts: number[] = [];
      for (let s = -6; s <= 6; s++) pts.push(f.x + f.facing * (8 + Math.cos(s * 0.23) * 52), f.y - 78 + Math.sin(s * 0.23) * 82);
      glowLine(ctx, pts, d.color, "#ffffff", 3, 0.7);
    }
  });

  bromCinematicFront(ctx,e,t);
  for (const p of e.projectiles) {
    const def = p.move.projectile;
    if(isAldricPower(p.move.id)||projectileArtActive(p,e.fighters[p.owner]))continue;
    if (p.move.id===BROM_MOVES.orb || p.move.id===BROM_MOVES.super) {
      const size=p.move.id===BROM_MOVES.super?104:76;
      if (!drawBromFx(ctx,"esfera",p.x,GROUND_Y-p.height,size,size,.89,p.dir)) projectile(ctx,p,e.fighters[p.owner],t);
    } else if (p.move.cost < 200 && def && def.shape !== "kunai" && def.shape !== "quake" && def.shape !== "eclipse") projectile(ctx, p, e.fighters[p.owner], t);
  }
  for (const fx of e.effects) {
    if(fx.kind==="aldricContact"){aldricContactFx(ctx,fx);continue;}
    if (fx.kind === "max" && drawContactArt(ctx,fx)) continue;
    if ((fx.kind === "hit" || fx.kind === "max")&&!contactArtActive(fx)) impact(ctx, fx);
    if(fx.kind==="bromBlast"||fx.kind==="bromEclipse"){
      const k=clamp(fx.t/(fx.kind==="bromBlast"?1.45:1.18)),fade=1-k;
      for(let i=0;i<many(14);i++){
        const a=i*TAU/14,rr=38+k*(96+rnd(i)*42);
        const x=fx.x+Math.cos(a)*rr,y=fx.y+Math.sin(a)*rr*.7-k*30;
        ctx.globalAlpha=fade*.85;poly(ctx,[x,y-4,x+2.7,y,x,y+4,x-2.7,y],i%3===0?"#ffc8ff":"#fff3b4");
      }ctx.globalAlpha=1;
    }
    // Ataque definitivo de la transformación: onda dirigida al rival.
    if (fx.to && fx.who) {
      const k = clamp(fx.t / 0.5);
      const [c, core] = colors(styleOf(fx.who), fx.color ?? "#fff");
      const tip = fx.x + (fx.to.x - fx.x) * clamp(k * 2.5);
      for (let i = -1; i <= 1; i++) bolt(ctx, fx.x, fx.y, tip, fx.to.y + i * 26, i * 17 + Math.floor(t * 20), c, core, 4, 0.7 * (1 - k));
    }
  }
  ctx.restore();
}

/** Nombre del definitivo, arriba y sin tapar a nadie (coordenadas de pantalla). */
export function drawPowerTitle(ctx: Ctx, e: FightEngine) {
  const f = e.fighters.find((x) => (x.move?.cost ?? 0) >= 200 || x.move?.tier==="max" || x.move?.tier==="hidden" || (x.move?.id === BROM_MOVES.ultimate||x.move?.id===BROM_MOVES.eclipse||isAldricPower(x.move?.id)));
  if (!f?.move || e.finisher || (e.aldricSequence && e.aldricSequence.time>.17 && !e.aldricSequence.slammed)) return;
  const [c] = colors(styleOf(f.char.name), f.char.palette.glow);
  ctx.save();
  ctx.font = "italic 900 24px Impact, 'Arial Black', sans-serif";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6;
  ctx.strokeStyle = c;
  ctx.strokeText(f.move.name.toUpperCase(), WIDTH / 2, 128);
  ctx.fillStyle = "#fff";
  ctx.fillText(f.move.name.toUpperCase(), WIDTH / 2, 128);
  ctx.restore();
}

/** Ráfaga, esquiva, escudo y mejoras: se dibujan detrás del cuerpo. */
function defenseBack(ctx: Ctx, f: Fighter, t: number) {
  const d = f.defense;
  if (!d) return;
  const q = clamp(1 - f.defTime / Math.max(0.05, d.duration));
  if (d.type === "shield" || d.type === "counter") halo(ctx, f.x + f.facing * 8, f.y - 78, 80, 120, d.color, activeDefenseArt(f)?.20:0.35 + 0.08 * Math.sin(t * 20));
  else if (d.type === "repel") {
    for (let i = 0; i < 3; i++) {
      const k = clamp(q * 1.6 - i * 0.2);
      groundRing(ctx, f.x, 24 + k * (d.range ?? 120), d.color, 7 * (1 - k) + 1, (1 - k) * 0.9);
    }
  } else if (d.type === "dodge") {
    const dir = f.dashVx !== 0 ? Math.sign(f.dashVx) : f.facing;
    for (let i = 1; i <= 4; i++) glowLine(ctx, [f.x - dir * (20 + i * 14), f.y - 30 - i * 25, f.x - dir * (60 + i * 18), f.y - 30 - i * 25], d.color, "#ffffff", 2.5, 0.5 - i * 0.09);
  }
}
