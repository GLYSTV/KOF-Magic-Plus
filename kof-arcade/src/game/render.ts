import { drawSuperBackdrop } from "./superFlash";
import { drawContactArt } from "./contactArt";
import { drawProjectileArt, drawProjectileCore } from "./projectileArt";
import { drawStageDepth } from "./stageDepth";
import { roundActing, type RoundActing } from "./roundActing";
import { drawCeremonyAccent } from "./ceremonyFx";
import { reducedEffects } from "./comfort";
import { aldricPhaseLabel } from "./aldric/sequence";
import { drawBackFx, drawFrontFx, drawPowerTitle, drawStageDim } from "./vfx";
import { drawImpactSummons, drawSummons } from "./summons";
import { drawCinematicActions, drawTransformationPortraits, drawPowerCutin, drawIdentityPortrait, cinematicEnabled } from "./cinematicVisual";
import { getQuality } from "./quality";
import { animeEnabled, drawAnimeContact } from "./animeVisual";
import { CAM_ZOOM, GROUND_Y, HEIGHT, POWER_STOCK, WIDTH } from "./types";
import type { Fighter, Projectile } from "./fighter";
import type { Effect, FightEngine, Popup } from "./engine";
import { INTRO_TURN } from "./engine";
import { drawStage, drawStageForeground } from "./stage";
import { drawStageLighting, drawStageAtmosphere, drawStageFootwork, drawStageLanding, drawStageImpactLight } from "./stagePresentation";
import { stageMotionEnabled } from "./animatedStage";
import { drawFighter } from "./model";

type Ctx = CanvasRenderingContext2D;

const lagHp = new WeakMap<Fighter, number>();
type CameraState={x:number;lift:number;last:number};
const cameras=new WeakMap<FightEngine,CameraState>();

const DISPLAY = "Impact, 'Arial Narrow Bold', 'Arial Black', sans-serif";
const UI = "'Segoe UI', Roboto, Arial, sans-serif";

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

let vignetteCanvas: HTMLCanvasElement | null = null;

function getVignette(): HTMLCanvasElement {
  if (vignetteCanvas) return vignetteCanvas;
  const c = makeCanvas(WIDTH, HEIGHT);
  const g = c.getContext("2d");
  if (g) {
    const gr = g.createRadialGradient(WIDTH / 2, HEIGHT * 0.52, HEIGHT * 0.32, WIDTH / 2, HEIGHT * 0.52, WIDTH * 0.66);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(0.65, "rgba(0,0,0,0.14)");
    gr.addColorStop(1, "rgba(0,0,0,0.42)");
    g.fillStyle = gr;
    g.fillRect(0, 0, WIDTH, HEIGHT);
  }
  vignetteCanvas = c;
  return c;
}



/** Acabado de escena: viñeta (más ligera en anime) y aviso de vida baja. */
function postFX(ctx: Ctx, e: FightEngine, time: number) {
  ctx.save();
  // Vignette.
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = animeEnabled() ? 0.48 : 1;
  ctx.drawImage(getVignette(), 0, 0);
  ctx.globalAlpha = 1;

  // Danger pulse when someone is almost dead.
  if (e.phase === "fight" && !e.config.training) {
    const low = Math.min(...e.fighters.map((f) => f.hp / f.maxHp));
    if (low < 0.22 && low > 0) {
      const pulse = reducedEffects()?0:0.5 + 0.5 * Math.sin(time * 5);
      const g = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.4, WIDTH / 2, HEIGHT / 2, WIDTH * 0.62);
      g.addColorStop(0, "rgba(140,0,0,0)");
      g.addColorStop(1, `rgba(150,0,0,${0.18 + 0.2 * pulse})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }
  ctx.restore();
}

/** El rival ganó la ronda: este luchador muestra la animación de derrota. */
function lostOf(e: FightEngine, f: Fighter): boolean {
  return !f.won && e.fighters.some((o) => o !== f && o.won);
}

const camZoom = CAM_ZOOM;
const CAM_ANCHOR = HEIGHT * 0.9; // altura de la pantalla donde quedan los pies

/** Cámara de pelea con zoom fijo: los luchadores mantienen siempre su tamaño.
 *  Solo se desplaza a los lados y, en los saltos altos, baja un poco. */
function updateCamera(e: FightEngine, camera:CameraState, dt: number) {
  const [a, b] = e.fighters;
  const k = 1 - Math.exp(-dt * 7);
  const air = Math.max(0, GROUND_Y - Math.min(a.y, b.y));
  const lift = Math.min(40, Math.max(0, (210 + air) * camZoom - (CAM_ANCHOR - 60)));
  camera.lift += (lift - camera.lift) * k;
  const half = WIDTH / (2 * camZoom);
  const target = Math.max(half, Math.min(WIDTH - half, (a.x + b.x) / 2));
  camera.x += (target - camera.x) * k;
  camera.x = Math.max(half, Math.min(WIDTH - half, camera.x));
}

/** Sombra en el suelo: se encoge y se aclara cuando el luchador salta. */
function drawShadows(ctx: Ctx, e: FightEngine) {
  for (const f of e.fighters) {
    const k = Math.max(0.35, 1 - Math.max(0, GROUND_Y - f.y) / 380);
    ctx.save();
    ctx.translate(f.x, GROUND_Y + 3);
    ctx.scale(70 * k, 13 * k);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(0,0,0,${0.62 * k})`);
    g.addColorStop(0.55, `rgba(0,0,0,${0.4 * k})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawScene(ctx: Ctx, e: FightEngine, time: number) {
  let camera=cameras.get(e);
  if(!camera){camera={x:WIDTH/2,lift:0,last:time};cameras.set(e,camera);}
  const dt=Math.min(0.05,Math.max(0,time-camera.last));
  camera.last=time;

  const res = ctx.canvas.width / WIDTH;
  ctx.setTransform(res, 0, 0, res, 0, 0);
  updateCamera(e,camera,dt);
  const camX=camera.x,camLift=camera.lift;

  ctx.save();
  const calm=reducedEffects();
  if (!calm && e.shake > 0.5) {
    const s = Math.min(e.shake * 0.6, 8);
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  ctx.translate(WIDTH / 2, CAM_ANCHOR + camLift);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-camX, -GROUND_Y);
  drawStage(ctx, e.config.stage, time, (camX - WIDTH / 2) * camZoom, camZoom);
  drawStageLighting(ctx,e.config.stage);
  drawStageDepth(ctx,e.config.stage,time,(camX-WIDTH/2)*camZoom,!calm&&stageMotionEnabled()&&cinematicEnabled());
  drawStageAtmosphere(ctx,e.config.stage,time,(camX-WIDTH/2)*camZoom,!calm&&stageMotionEnabled()&&cinematicEnabled());

  // Piso mate: sin reflejo invertido de los luchadores.

  // Capa 1: escenario (atenuado como mucho un 20%) y destello, sin teñir a nadie.
  drawStageDim(ctx, e);
  if(!calm&&cinematicEnabled())drawStageImpactLight(ctx,e.config.stage,e.effects);
  if (!calm && e.flashTime > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.16, e.flashTime * 0.5);
    ctx.fillStyle = e.flashColor;
    ctx.fillRect(-WIDTH, -HEIGHT, WIDTH * 3, HEIGHT * 3);
    ctx.restore();
  }
  if(!calm)drawPowerBurst(ctx, e, time);
  ctx.save();
  ctx.setTransform(res, 0, 0, res, 0, 0);
  drawSuperBackdrop(ctx, e, time, (side) => ({ width: WIDTH, height: HEIGHT,
    x: WIDTH / 2 + (e.fighters[side].x - camX) * camZoom,
    y: CAM_ANCHOR + camLift + (e.fighters[side].y - 80 - GROUND_Y) * camZoom }), calm);
  ctx.restore();
  // Capa 2: auras, criaturas y explosiones DETRÁS.
  drawBackFx(ctx, e, time);
  for(const p of e.projectiles)drawProjectileArt(ctx,p,e.fighters[p.owner]);
  ctx.save();
  ctx.globalAlpha = 0.85;
  drawSummons(ctx, e.fighters, e.projectiles, time);
  ctx.restore();
  drawImpactSummons(ctx, e.fighters, e.effects, time);
  drawShadows(ctx, e);
  for (const f of e.fighters) {
    if(cinematicEnabled()){if(!drawStageLanding(ctx,e.config.stage,f))drawStageFootwork(ctx,e.config.stage,f,time);}
    drawCinematicActions(ctx,f,time,false);
  }
  // Capa 3: luchadores.
  const talking = e.speech();
  const actors=e.fighters.map(f=>cinematicEnabled()?roundActing(f,e.phase,e.phaseTime,talking&&e.fighters[talking.side]===f?talking:undefined,lostOf(e,f),calm):undefined);
  // All entry accents go behind both fighters, so no body/command is obscured.
  e.fighters.forEach((f,i)=>{const a=actors[i];if(a)drawCeremonyAccent(ctx,f,a);});
  e.fighters.forEach((f,i)=>{
    const acting=actors[i],talk=!!talking&&e.fighters[talking.side]===f;
    const draw=()=>drawPowered(ctx,f,time,lostOf(e,f),acting);
    if(talk&&talking&&!cinematicEnabled()&&!calm)drawPosing(ctx,f,talking,draw);else draw();
  });
  // Capa 4: disparos, tajos y chispas finas.
  for (const p of e.projectiles) {
    if(drawProjectileCore(ctx,p,e.fighters[p.owner]))continue;
    if(p.move.cost < 200 && (p.move.projectile?.shape === "kunai" || p.move.projectile?.shape === "quake"))drawProjectile(ctx,p,time);
  }
  for (const fx of e.effects) if (fx.kind === "block" || fx.kind === "shot") {if(!drawContactArt(ctx,fx))drawEffect(ctx,fx);}
  drawStageForeground(ctx, e.config.stage, time);
  drawFrontFx(ctx, e, time);
  // Destello localizado DELANTE de cada contacto, sin cubrir los cuerpos.
  for (const fx of e.effects) if (fx.kind === "hit" && !drawContactArt(ctx,fx) && fx.t < .16) drawContact(ctx, fx);
  for (const p of e.popups) drawPopup(ctx, p);
  ctx.restore();

  postFX(ctx, e, time);
  if(!calm)drawComboRush(ctx, e, time);
  if(e.phase==="fight" && !e.aldricSequence && !e.bromDesperation && e.comboShow.every(x=>x<=0)) drawTransformationPortraits(ctx,e.fighters);
  // Never cover the live hit counter, dedicated capture cinematics or airborne action.
  if(e.phase==="fight"&&!e.finisher&&!e.aldricSequence&&!e.bromDesperation&&e.comboShow.every(x=>x<=0)&&e.fighters.every(f=>f.y>270&&f.transTime<=11.15)){
    for(const f of e.fighters)drawPowerCutin(ctx,f);
  }
  drawHUD(ctx, e, dt);
  drawPowerTitle(ctx, e);
  drawMessage(ctx, e);
  drawSpeech(ctx, e);
  drawFinisherCinematic(ctx, e, time);
  drawHazardWarning(ctx, e, time);
}

/** Pose común a todos: luz de su color, conserva su estatura y, si ganó, celebra con saltitos. */
function drawPosing(ctx: Ctx, f: FightEngine["fighters"][number], s: { age: number; win: boolean }, draw: () => void) {
  const k = Math.min(1, s.age * 4);
  const hop = s.win ? Math.abs(Math.sin(s.age * 6)) * 12 * Math.max(0, 1 - s.age / 1.8) : 0;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.42 * k;
  ctx.translate(f.x, f.y - 90);
  ctx.scale(1, 1.45);
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 105);
  glow.addColorStop(0, f.char.palette.glow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-105, -105, 210, 210);
  ctx.restore();
  ctx.save();
  ctx.translate(f.x, f.y - hop);
  ctx.translate(-f.x, -f.y);
  draw();
  ctx.restore();
}

/** Placa con la frase del luchador, abajo y al centro para no tapar a nadie ni a los controles. */
function drawSpeech(ctx: Ctx, e: FightEngine) {
  const s = e.speech();
  if (!s) return;
  const k = Math.min(1, s.age * 8);
  const color = s.side === 0 ? "#ef4444" : "#3b82f6";
  const w = 430;
  const x = (WIDTH - w) / 2;
  const y = 462 + (reducedEffects()?0:(1 - k) * 20);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = "rgba(8,9,14,0.9)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 62, 10);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(s.side === 0 ? x + 4 : x + w - 10, y + 8, 6, 46);
  if(cinematicEnabled()&&!reducedEffects()){
    const f=e.fighters[s.side],px=s.side===0?x-54:x+w+4;
    drawIdentityPortrait(ctx,f,px,y+5,50,52);
    ctx.strokeStyle=f.char.palette.glow;ctx.lineWidth=2;ctx.strokeRect(px,y+5,50,52);
  }
  ctx.textBaseline = "middle";
  ctx.font = `600 13px ${UI}`;
  fitText(ctx, `${s.win ? "VICTORIA · " : ""}${s.name.toUpperCase()}`, WIDTH / 2, y + 18, "center", "#fbbf24");
  ctx.font = `600 20px ${UI}`;
  fitText(ctx, `«${s.text}»`, WIDTH / 2, y + 42, "center", "#f8fafc");
  ctx.restore();
}

function drawFinisherCinematic(ctx: Ctx, e: FightEngine, _time: number) {
  if (!e.finisher || e.finisher.time > 2.1) return;
  const t = e.finisher.time;
  const alpha = Math.max(0, 1 - t / 2.1);
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${0.48 * alpha})`;
  ctx.fillRect(0, 0, WIDTH, 58);
  ctx.fillRect(0, HEIGHT - 58, WIDTH, 58);
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.shadowColor = e.finisher.color;
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#fff";
  ctx.font = "900 42px Impact, Arial Black, sans-serif";
  ctx.fillText("REMATE FINAL", WIDTH / 2, 92);
  ctx.font = "900 22px Arial, sans-serif";
  ctx.fillStyle = e.finisher.color;
  ctx.fillText(e.finisher.name.toUpperCase(), WIDTH / 2, 122);
  ctx.restore();
}

function drawHazardWarning(ctx: Ctx, e: FightEngine, time: number) {
  if (e.config.stage.id !== "volcan" || e.stageHazardTime < 6.8 || e.stageHazardTime >= 7.95) return;
  const erupting = e.stageHazardTime >= 7.5;
  ctx.save();
  ctx.globalAlpha = erupting ? 0.4 : 0.35 + 0.2 * Math.sin(time * 18);
  ctx.fillStyle = erupting ? "#fb4b16" : "#fbbf24";
  ctx.fillRect(390, GROUND_Y - (erupting ? 170 : 8), 180, erupting ? 170 : 8);
  ctx.textAlign = "center";
  ctx.font = "900 18px Arial, sans-serif";
  ctx.fillText(erupting ? "¡ERUPCIÓN!" : "¡ZONA PELIGROSA!", 480, GROUND_Y - 185);
  ctx.restore();
}

function drawProjectile(ctx: Ctx, p: Projectile, t: number) {
  const def = p.move.projectile;
  if (!def) return;
  const flick = Math.sin(t * 30 + p.x) * 3;
  ctx.save();
  ctx.translate(p.x, GROUND_Y - p.height);
  ctx.scale(p.dir, 1);
  if (def.shape !== "kunai") ctx.globalCompositeOperation = "lighter";

  switch (def.shape) {
    case "orb": {
      const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 30);
      g.addColorStop(0, def.core);
      g.addColorStop(0.5, def.glow);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.core;
      ctx.beginPath();
      ctx.arc(0, 0, 9 + flick * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "bigorb": {
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 58);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.35, def.core);
      g.addColorStop(0.7, def.glow);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(15,10,40,0.85)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + flick, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "fire": {
      const rx = def.w / 2 + 4;
      const ry = def.h / 2 + 4;
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.35 / i;
        ctx.fillStyle = def.glow;
        ctx.beginPath();
        ctx.ellipse(-i * 12 - flick, flick * 0.4, rx * 0.8, ry * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx + 4);
      g.addColorStop(0, def.core);
      g.addColorStop(0.55, def.glow);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx + 4 + flick * 0.3, ry + 4, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "wave": {
      const g = ctx.createLinearGradient(-def.w / 2, 0, def.w / 2, 0);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.5, def.core);
      g.addColorStop(1, def.glow);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, def.w / 2, def.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.core;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-def.w / 2, -def.h / 3);
      ctx.lineTo(-def.w / 2 - 14, -def.h / 3 - 4);
      ctx.moveTo(-def.w / 2, def.h / 3);
      ctx.lineTo(-def.w / 2 - 14, def.h / 3 + 4);
      ctx.stroke();
      break;
    }
    case "quake": {
      // Onda de choque rasante: tres arcos carmesí y fragmentos de roca.
      const pulse = 0.72 + 0.28 * Math.sin(t * 34 + p.x * 0.02);
      ctx.globalAlpha = 0.82;
      ctx.strokeStyle = def.glow;
      ctx.shadowColor = def.glow;
      ctx.shadowBlur = 20;
      ctx.lineWidth = 7;
      for (let i = 0; i < 3; i++) {
        const spread = 0.55 + i * 0.23;
        ctx.beginPath();
        ctx.ellipse(0, 5 + i * 3, def.w * spread * 0.5, Math.max(5, def.h * (0.22 + i * 0.08)) * pulse, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = def.core;
      for (let i = 0; i < 7; i++) {
        const x = -def.w * 0.42 + i * (def.w * 0.14);
        const h = 8 + ((i * 13) % 17);
        ctx.beginPath();
        ctx.moveTo(x - 7, 8);
        ctx.lineTo(x, -h);
        ctx.lineTo(x + 8, 8);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "kunai": {
      ctx.strokeStyle = "rgba(96,165,250,0.6)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.fillStyle = def.core;
      ctx.beginPath();
      ctx.moveTo(-def.w / 2, -def.h / 2);
      ctx.lineTo(def.w / 2, 0);
      ctx.lineTo(-def.w / 2, def.h / 2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function seeded(seed: number): () => number {
  let a = Math.floor(Math.abs(seed)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sparks(ctx: Ctx, seed: number, k: number, count: number, speed: number, rgb: string, spread = Math.PI * 2, base = 0) {
  const r = seeded(seed);
  const tt = k * 0.5;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const a = base + (r() - 0.5) * spread;
    const v = speed * (0.35 + r() * 0.9);
    const px = Math.cos(a) * v * tt;
    const py = Math.sin(a) * v * tt + 520 * tt * tt;
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v + 1040 * tt;
    const tl = Math.min(0.05, tt);
    const alpha = Math.max(0, 1 - k * 1.1);
    ctx.strokeStyle = `rgba(${rgb},${alpha})`;
    ctx.lineWidth = 2.2 * (1 - k) + 0.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - vx * tl, py - vy * tl);
    ctx.stroke();
  }
}

function effectRgb(hex: string | undefined, fallback: string): string {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return fallback;
  return `${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)}`;
}

function drawEffect(ctx: Ctx, fx: Effect) {
  const k = Math.min(1, fx.t / 0.5);
  const seed = fx.x * 31 + fx.y * 17 + (fx.kind === "hit" ? 1 : 2);
  ctx.save();
  ctx.translate(fx.x, fx.y);
  if (fx.size) ctx.scale(fx.size, fx.size);
  ctx.globalCompositeOperation = "lighter";

  if (fx.kind === "hit") {
    sparks(ctx, seed, k, 18, 420, "255,190,70");
    sparks(ctx, seed + 9, k, 10, 260, "255,255,255");
  } else if (fx.kind === "block") {
    const flash = Math.max(0, 1 - k * 3);
    if (flash > 0) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
      g.addColorStop(0, `rgba(210,235,255,${flash})`);
      g.addColorStop(1, "rgba(120,180,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(190,225,255,${0.8 * (1 - k)})`;
    ctx.lineWidth = 3.2 * (1 - k) + 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + k * 22, -1.1, 1.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 14 + k * 22, Math.PI - 1.1, Math.PI + 1.1);
    ctx.stroke();
    sparks(ctx, seed, k, 10, 260, "170,215,255");
  } else if (fx.kind === "shot") {
    const flash = Math.max(0, 1 - k * 2.4);
    const rgb = effectRgb(fx.color, "255,150,60");
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 44);
    g.addColorStop(0, `rgba(255,255,255,${flash})`);
    g.addColorStop(0.5, `rgba(${rgb},${flash * 0.72})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${rgb},${0.72 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + k * 34, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fase 6: anillos de choque y chispas angulares para dar más lectura al impacto.
  // Se mantienen deterministas para evitar parpadeos y trabajo aleatorio por fotograma.
  if (fx.kind === "block" || fx.kind === "shot" || fx.kind === "super") {
    const alpha = Math.max(0, 1 - k);
    const base = fx.kind === "block" ? "150,215,255" : fx.kind === "super" ? "255,220,125" : "185,225,255";
    ctx.globalAlpha = alpha * (fx.kind === "super" ? 0.35 : 0.9);
    ctx.strokeStyle = `rgba(${base},${alpha * 0.85})`;
    ctx.lineWidth = fx.kind === "super" ? 3.5 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 + k * (fx.kind === "super" ? 190 : 72), 7 + k * (fx.kind === "super" ? 72 : 28), -0.18, 0, Math.PI * 2);
    ctx.stroke();
    const rays = fx.kind === "super" ? 18 : 8;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + seed * 0.001;
      const inner = 16 + k * 18;
      const outer = inner + (fx.kind === "super" ? 70 : 28) * alpha;
      const bend = Math.sin(seed + i * 7) * 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * (inner + outer) / 2 + bend, Math.sin(a) * (inner + outer) / 2 - bend);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function slantPath(ctx: Ctx, x: number, y: number, w: number, h: number, skew: number, mirror: boolean) {
  const k = mirror ? -skew : skew;
  ctx.beginPath();
  ctx.moveTo(x + (k > 0 ? k : 0), y);
  ctx.lineTo(x + w + (k > 0 ? 0 : k), y);
  ctx.lineTo(x + w - (k > 0 ? k : 0), y + h);
  ctx.lineTo(x - (k > 0 ? 0 : k), y + h);
  ctx.closePath();
}

function fitText(ctx: Ctx, text: string, x: number, y: number, align: CanvasTextAlign, fill: string) {
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function drawHUD(ctx: Ctx, e: FightEngine, dt: number) {
  // Soft dark band so the HUD reads over any stage.
  const band = ctx.createLinearGradient(0, 0, 0, 128);
  band.addColorStop(0, "rgba(0,0,0,0.6)");
  band.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, WIDTH, 128);

  drawPanel(ctx, e, 0, dt);
  drawPanel(ctx, e, 1, dt);
  drawCombo(ctx, e, 0);
  drawCombo(ctx, e, 1);

  ctx.save();
  const urgent = e.phase === "fight" && !e.config.training && e.timeLeft <= 10;
  // timer plate
  ctx.beginPath();
  ctx.moveTo(446, 16);
  ctx.lineTo(514, 16);
  ctx.lineTo(522, 46);
  ctx.lineTo(506, 74);
  ctx.lineTo(454, 74);
  ctx.lineTo(438, 46);
  ctx.closePath();
  const plate = ctx.createLinearGradient(0, 16, 0, 74);
  plate.addColorStop(0, "rgba(34,36,44,0.95)");
  plate.addColorStop(1, "rgba(8,9,12,0.95)");
  ctx.fillStyle = plate;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = urgent ? "rgba(239,68,68,0.9)" : "rgba(190,170,120,0.75)";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 38px ${DISPLAY}`;
  const txt = e.config.training ? "∞" : String(Math.ceil(e.timeLeft));
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.9)";
  ctx.strokeText(txt, 480, 47);
  ctx.fillStyle = urgent ? "#f87171" : "#f1f5f9";
  ctx.fillText(txt, 480, 47);

  ctx.font = `600 10px ${UI}`;
  const label = e.config.training ? "ENTRENAMIENTO" : e.config.survival ? `RACHA ${e.wins}` : `ROUND ${e.battle}`;
  ctx.fillStyle = "rgba(226,232,240,0.85)";
  ctx.fillText(label, 480, 88);
  ctx.restore();
}

/** Fondo de velocidad azul durante combos largos, inspirado en los juegos arcade clásicos. */
/** Estrella de impacto de puntas afiladas: contorno rojo, cuerpo naranja y centro blanco. */
function burst(ctx: Ctx, seed: number, r: number, points: number, color: string) {
  const rnd = seeded(seed);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + 0.3;
    const d = i % 2 ? r * 0.24 : r * (0.6 + rnd() * 0.75);
    if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawContact(ctx: Ctx, fx: FightEngine["effects"][number]) {
  if (animeEnabled()) { drawAnimeContact(ctx, fx); return; }
  const k = Math.min(1, fx.t / 0.16);
  const size = Math.min(1.7, fx.size || 1);
  const r = (34 + 26 * Math.sqrt(k)) * size;
  const seed = Math.round(Math.abs(fx.x * 31 + fx.y * 17)) + 1;
  ctx.save();
  ctx.translate(fx.x, fx.y);
  ctx.globalAlpha = 1 - k * k;
  burst(ctx, seed, r * 1.12, 9, "#d9240f");
  burst(ctx, seed, r * 0.88, 9, "#ff9d12");
  burst(ctx, seed + 5, r * 0.6, 7, "#ffe94a");
  burst(ctx, seed + 9, r * 0.36 * (1 - k * 0.5), 6, "#ffffff");
  // líneas de velocidad que salen disparadas
  const rnd = seeded(seed + 13);
  ctx.lineCap = "round";
  ctx.strokeStyle = fx.color ?? "#fff3c4";
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    const from = r * (0.6 + k * 1.1);
    const to = from + r * (0.5 + rnd() * 0.7) * (1 - k);
    ctx.lineWidth = 3.5 * (1 - k) + 0.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * from, Math.sin(a) * from);
    ctx.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    ctx.stroke();
  }
  ctx.restore();
}

/** Destello de desesperación: rayos de concentración al activar un súper poder. */
const powerStart = new WeakMap<Fighter, { id: string; time: number }>();
function drawPowerBurst(ctx: Ctx, e: FightEngine, time: number) {
  for (const f of e.fighters) {
    const m = f.move;
    if (!m || !(m.cost >= 200 || m.tier === "max" || m.tier === "hidden")) { powerStart.delete(f); continue; }
    let st = powerStart.get(f);
    if (!st || st.id !== m.id) powerStart.set(f, (st = { id: m.id, time }));
    const k = (time - st.time) / 0.6;
    if (k < 0 || k >= 1) continue;
    const rnd = seeded(Math.floor(time * 24) + 7);
    ctx.save();
    ctx.translate(f.x, f.y - 100);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1 - k * k;
    ctx.fillStyle = f.char.palette.glow;
    for (let i = 0; i < 34; i++) {
      const a = rnd() * Math.PI * 2;
      const from = 70 + rnd() * 90;
      const w = 0.008 + rnd() * 0.022;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * from, Math.sin(a) * from);
      ctx.lineTo(Math.cos(a - w) * 900, Math.sin(a - w) * 900);
      ctx.lineTo(Math.cos(a + w) * 900, Math.sin(a + w) * 900);
      ctx.fill();
    }
    burst(ctx, 11, 40 + 130 * k, 12, "#ffffff");
    ctx.restore();
  }
}

function drawComboRush(ctx: Ctx, e: FightEngine, time: number) {
  const hits = Math.max(e.comboHits[0], e.comboHits[1]);
  const show = Math.max(e.comboShow[0], e.comboShow[1]);
  if (e.bromDesperation || e.aldricSequence || e.fighters.some((f,i)=>f.char.id==="f1"&&e.comboHits[i]===hits) || hits < 10 || show <= 0) return;
  const strength = Math.min(1, (hits - 8) / 28);
  const alpha = Math.min(0.30, (0.08 + strength * 0.18) * Math.min(1, show / 0.18));
  ctx.save();
  ctx.globalAlpha = alpha;
  const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bg.addColorStop(0, "rgba(0,35,115,0.92)");
  bg.addColorStop(0.5, "rgba(0,105,220,0.78)");
  bg.addColorStop(1, "rgba(0,24,90,0.92)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 112, WIDTH, 310);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 24; i++) {
    const y = 124 + ((i * 37 + time * (260 + (i % 4) * 55)) % 292);
    const length = 90 + ((i * 67) % 280);
    const x = ((i * 113 + time * (420 + (i % 3) * 120)) % (WIDTH + length)) - length;
    ctx.strokeStyle = i % 4 === 0 ? "#d9f4ff" : "#168bff";
    ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCombo(ctx: Ctx, e: FightEngine, idx: 0 | 1) {
  const hits = e.comboHits[idx];
  const a=e.aldricSequence?.attacker===idx?e.aldricSequence:null;
  if ((!a&&hits < 2) || e.comboShow[idx] <= 0) return;
  const mirror = idx === 1;
  const k = Math.min(1, e.comboShow[idx] / 0.4);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.textBaseline = "middle";
  const x = mirror ? WIDTH - 40 : 40;
  ctx.textAlign = mirror ? "right" : "left";
  ctx.font = `400 ${a?42:52}px ${DISPLAY}`;
  const tier = hits >= 50 ? "¡IMPARABLE!" : hits >= 25 ? "ÉPICO" : hits >= 10 ? "BRUTAL" : hits >= 5 ? "¡BUEN COMBO!" : "GOLPES";
  const label = a?`${hits} ${hits===1?"GOLPE":"GOLPES"}`:`${hits} ${tier}`;
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.9)";
  ctx.strokeText(label, x, 172);
  const g = ctx.createLinearGradient(0, 148, 0, 196);
  if (hits >= 10) {
    g.addColorStop(0, "#fef08a");
    g.addColorStop(1, "#d97706");
  } else if (hits >= 5) {
    g.addColorStop(0, "#a5f3fc");
    g.addColorStop(1, "#0891b2");
  } else {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#d6b25e");
  }
  ctx.fillStyle = g;
  ctx.fillText(label, x, 172);
  ctx.font = `600 15px ${UI}`;
  fitText(ctx, `${Math.round(e.comboDamage[idx])} de daño`, x, 206, mirror ? "right" : "left", "#e2e8f0");
  if(a){
    const phase=aldricPhaseLabel(a);
    ctx.font=`700 15px ${UI}`;fitText(ctx,phase,x,228,mirror?"right":"left","#b7eaff");
  }
  ctx.restore();
}

function drawPopup(ctx: Ctx, popup: Popup) {
  // Los avisos van por encima de la cabeza para no tapar rostros.
  const p = { ...popup, y: popup.y - 55 };
  const k = p.t / 0.9;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - k * k);
  ctx.textBaseline = "middle";
  ctx.font = `italic 400 17px ${DISPLAY}`;
  fitText(ctx, p.text, p.x, p.y - k * 28, "center", p.color);
  ctx.restore();
}

function drawPanel(ctx: Ctx, e: FightEngine, idx: 0 | 1, dt: number) {
  const f = e.fighters[idx];
  const team = e.teams[idx];
  const mirror = idx === 1;
  const W = 400;
  const x0 = mirror ? 520 : 40;
  const isCpu = idx === 1 && e.config.player2 === "cpu";
  const edge = mirror ? x0 + W : x0;
  const align: CanvasTextAlign = mirror ? "right" : "left";
  const opp: CanvasTextAlign = mirror ? "left" : "right";
  const oppX = mirror ? x0 : x0 + W;

  ctx.save();
  ctx.textBaseline = "middle";

  // name
  ctx.font = `400 21px ${DISPLAY}`;
  fitText(ctx, f.char.name.toUpperCase(), edge, 27, align, "#f1f5f9");
  if (isCpu) {
    ctx.font = `400 21px ${DISPLAY}`;
    const nameW = ctx.measureText(f.char.name.toUpperCase()).width;
    ctx.font = `600 10px ${UI}`;
    ctx.textAlign = align;
    ctx.fillStyle = "rgba(148,163,184,0.9)";
    ctx.fillText("CPU", mirror ? edge - nameW - 10 : edge + nameW + 10, 29);
  }
  ctx.font = `800 11px ${UI}`;
  if (f.canDesperation() && !f.maxMode) {
    fitText(ctx, "¡DESESPERADO LISTO!", oppX, 27, opp, "#fb7185");
  } else if (f.maxMode) {
    fitText(ctx, f.canHidden?"¡MAX2 LISTO!":`MAX ${f.maxTime.toFixed(1)}s`, oppX, 27, opp, "#fde047");
  }

  // health bar
  const by = 42;
  const bh = 20;
  const skew = 10;
  slantPath(ctx, x0, by, W, bh, skew, mirror);
  ctx.fillStyle = "rgba(8,8,12,0.88)";
  ctx.fill();
  ctx.save();
  slantPath(ctx, x0, by, W, bh, skew, mirror);
  ctx.clip();
  const lag = Math.max(f.hp, (lagHp.get(f) ?? f.hp) - 60 * dt);
  lagHp.set(f, lag);
  const lagW = (W * lag) / f.maxHp;
  ctx.fillStyle = "rgba(235,225,190,0.85)";
  ctx.fillRect(mirror ? x0 + W - lagW : x0, by, lagW, bh);
  const hpW = (W * f.hp) / f.maxHp;
  const pct = f.hp / f.maxHp;
  const hg = ctx.createLinearGradient(0, by, 0, by + bh);
  if (pct > 0.5) {
    hg.addColorStop(0, "#7ddc92");
    hg.addColorStop(1, "#1e8a43");
  } else if (pct > 0.25) {
    hg.addColorStop(0, "#f5c452");
    hg.addColorStop(1, "#b7791f");
  } else {
    hg.addColorStop(0, "#ff6b6b");
    hg.addColorStop(1, "#a11a1a");
  }
  ctx.fillStyle = hg;
  ctx.fillRect(mirror ? x0 + W - hpW : x0, by, hpW, bh);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(x0, by, W, bh * 0.4);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  for (let i = 1; i < 10; i++) ctx.fillRect(x0 + (W * i) / 10, by, 1, bh);
  ctx.restore();
  slantPath(ctx, x0, by, W, bh, skew, mirror);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(205,190,150,0.8)";
  ctx.stroke();

  if (cinematicEnabled()) {
    ctx.fillStyle=idx===0?"#f2b963":"#8bcfff";
    ctx.fillRect(x0+12,by-3,W-24,1);
  }

  // power stocks
  const gap = 5;
  const stocks = f.powerCapacity / POWER_STOCK;
  const seg = (W-gap*(stocks-1))/stocks;
  for(let i=0;i<stocks;i++){
    const sx = x0 + i * (seg + gap);
    const fill = Math.max(0, Math.min(1, (f.power - i * POWER_STOCK) / POWER_STOCK));
    slantPath(ctx, sx, 68, seg, 7, 4, mirror);
    ctx.fillStyle = "rgba(8,8,12,0.85)";
    ctx.fill();
    if (fill > 0) {
      ctx.save();
      slantPath(ctx, sx, 68, seg, 7, 4, mirror);
      ctx.clip();
      const pg = ctx.createLinearGradient(0, 68, 0, 75);
      pg.addColorStop(0, f.maxMode ? "#fda4af" : "#fde68a");
      pg.addColorStop(1, f.maxMode ? "#be123c" : "#b45309");
      ctx.fillStyle = pg;
      ctx.fillRect(mirror ? sx + seg - seg * fill : sx, 68, seg * fill, 7);
      ctx.restore();
    }
    slantPath(ctx, sx, 68, seg, 7, 4, mirror);
    ctx.lineWidth = fill >= 1 ? 1.4 : 1;
    ctx.strokeStyle = fill >= 1 ? "rgba(253,224,130,0.95)" : "rgba(160,150,120,0.55)";
    ctx.stroke();
  }

  // Guard meter: separate from POW and health; warns before guard crush.
  const guardW=W*.48, gx=mirror?x0+W-guardW:x0;
  ctx.fillStyle="#111827";ctx.fillRect(gx,78,guardW,4);
  ctx.fillStyle=f.guard<30?"#ff674d":"#74d8ea";
  ctx.fillRect(mirror?gx+guardW*(1-f.guard/100):gx,78,guardW*f.guard/100,4);
  // team roster
  for (let i = 0; i < team.length; i++) {
    const m = team[i];
    const cx = mirror ? x0 + W - 14 - i * 34 : x0 + 14 + i * 34;
    const cy = 96;
    const active = m === f;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    const rg = ctx.createRadialGradient(cx - 4, cy - 5, 1, cx, cy, 14);
    if (m.eliminated) {
      rg.addColorStop(0, "#3a3f4a");
      rg.addColorStop(1, "#14161b");
    } else {
      rg.addColorStop(0, "#9aa3b2");
      rg.addColorStop(0.25, m.char.palette.main);
      rg.addColorStop(1, "#06070a");
    }
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.lineWidth = active ? 2.6 : 1.4;
    ctx.strokeStyle = active ? "#e8d28a" : "rgba(180,185,195,0.55)";
    ctx.stroke();
    ctx.fillStyle = m.eliminated ? "#64748b" : "#f1f5f9";
    ctx.font = `700 12px ${UI}`;
    ctx.textAlign = "center";
    if(!m.eliminated&&m.char.boss&&animeEnabled()){
      ctx.save();ctx.beginPath();ctx.arc(cx,cy,11,0,Math.PI*2);ctx.clip();
      drawIdentityPortrait(ctx,m,cx-11,cy-13,22,26);ctx.restore();
    }else ctx.fillText(m.eliminated ? "✕" : m.char.name.charAt(0).toUpperCase(), cx, cy + 1);
    if (!m.eliminated) {
      ctx.fillStyle = "rgba(8,8,12,0.9)";
      ctx.fillRect(cx - 12, cy + 16, 24, 3);
      ctx.fillStyle = "#6fd08a";
      ctx.fillRect(cx - 12, cy + 16, (24 * m.hp) / m.maxHp, 3);
    }
  }
  ctx.restore();
}

function drawMessage(ctx: Ctx, e: FightEngine) {
  if (!e.message) return;
  // Los anuncios entran en grande y se asientan de golpe.
  const age = e.message === "¡PELEA!" ? e.phaseTime - INTRO_TURN * 2 : e.message === "¡PERFECTO!" ? e.phaseTime - 1.1 : e.phaseTime;
  const pop = 1 + Math.max(0, 1 - age * 7) * 1.2;
  const bad = e.message.includes("K.O") || e.message.includes("DERROTA");
  ctx.save();
  ctx.translate(WIDTH / 2, 230);
  ctx.scale(pop, pop);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // dark streak behind the text
  const band = ctx.createLinearGradient(-WIDTH / 2, 0, WIDTH / 2, 0);
  band.addColorStop(0, "rgba(0,0,0,0)");
  band.addColorStop(0.5, "rgba(0,0,0,0.55)");
  band.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = band;
  ctx.fillRect(-WIDTH / 2, -52, WIDTH, e.messageSub ? 130 : 104);

  ctx.font = `400 84px ${DISPLAY}`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(0,0,0,0.92)";
  ctx.strokeText(e.message, 0, 0);
  const g = ctx.createLinearGradient(0, -40, 0, 40);
  if (bad) {
    g.addColorStop(0, "#fecaca");
    g.addColorStop(0.5, "#ef4444");
    g.addColorStop(1, "#7f1d1d");
  } else {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, "#e5d6a5");
    g.addColorStop(1, "#8a6d2b");
  }
  ctx.shadowColor = bad ? "rgba(239,68,68,0.6)" : "rgba(255,230,160,0.45)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = g;
  ctx.fillText(e.message, 0, 0);
  ctx.shadowBlur = 0;
  if (e.messageSub) {
    ctx.font = `600 20px ${UI}`;
    fitText(ctx, e.messageSub, 0, 58, "center", "#e2e8f0");
  }
  ctx.restore();
}

/** Luchador con su forma transformada: mismo tamaño, más brillante, con aura y rayos. */
export function drawPowered(ctx: CanvasRenderingContext2D, f: Parameters<typeof drawFighter>[1], t: number, lost: Parameters<typeof drawFighter>[4],acting?:RoundActing) {
  if (f.transTime <= 0) return drawFighter(ctx, f, t, false, lost,acting);
  const color = f.char.palette.glow;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = getQuality() === "low" || reducedEffects() ? 0 : 14;
  drawFighter(ctx, f, t, false, lost,acting);
  ctx.restore();
}

/** Barras de energía de transformación, abajo, en coordenadas de pantalla (960x540). */
export function drawTransBars(ctx: CanvasRenderingContext2D, fighters: Array<{ trans: number; transTime: number; novaReady: boolean }>, t: number) {
  const res = ctx.canvas.width / 960;
  ctx.save();
  ctx.setTransform(res, 0, 0, res, 0, 0);
  fighters.forEach((f, i) => {
    const x = i === 0 ? 215 : 575;
    const active = f.transTime > 0;
    const full = f.trans >= 100;
    const fill = active ? f.transTime / 12 : f.trans / 100;
    ctx.shadowBlur = full || active ? (reducedEffects()?0:12 + Math.sin(t * 9) * 8) : 0;
    ctx.shadowColor = "#fde047";
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(x, 515, 170, 14);
    ctx.fillStyle = full ? (!reducedEffects()&&Math.sin(t * 12) > 0 ? "#fff" : "#fde047") : active ? "#f97316" : "#22d3ee";
    ctx.fillRect(x + 2, 517, 166 * fill, 10);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText(active ? (f.novaReady ? "PULSA F: DEFINITIVO" : "TRANSFORMADO") : full ? "¡LISTO! PULSA E" : `ENERGÍA ${Math.floor(f.trans)}%`, x, 511);
  });
  ctx.restore();
}
