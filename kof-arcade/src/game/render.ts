import { GROUND_Y, HEIGHT, POWER_STOCK, WIDTH } from "./types";
import type { Fighter, Projectile } from "./fighter";
import type { Effect, FightEngine, Popup } from "./engine";
import { drawStage } from "./stage";
import { drawFighter } from "./model";

type Ctx = CanvasRenderingContext2D;

const lagHp = new WeakMap<Fighter, number>();
let lastTime = 0;

export function drawScene(ctx: Ctx, e: FightEngine, time: number) {
  const dt = Math.min(0.05, Math.max(0, time - lastTime));
  lastTime = time;

  ctx.save();
  if (e.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * e.shake, (Math.random() - 0.5) * e.shake);
  }
  drawStage(ctx, e.config.stage, time);
  for (const f of e.fighters) drawFighter(ctx, f, time);
  for (const p of e.projectiles) drawProjectile(ctx, p, time);
  for (const fx of e.effects) drawEffect(ctx, fx);
  for (const p of e.popups) drawPopup(ctx, p);
  ctx.restore();

  if (e.flashTime > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.5, e.flashTime * 1.4);
    ctx.fillStyle = e.flashColor;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  drawHUD(ctx, e, dt);
  drawMessage(ctx, e);
}

function drawProjectile(ctx: Ctx, p: Projectile, t: number) {
  const def = p.move.projectile;
  if (!def) return;
  const flick = Math.sin(t * 30 + p.x) * 3;
  ctx.save();
  ctx.translate(p.x, GROUND_Y - p.height);
  ctx.scale(p.dir, 1);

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

function drawEffect(ctx: Ctx, fx: Effect) {
  const k = fx.t / 0.5;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - k);
  ctx.translate(fx.x, fx.y);
  if (fx.kind === "hit") {
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const r1 = 10 + k * 20;
      const r2 = 26 + k * 34;
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
    }
    ctx.stroke();
  } else if (fx.kind === "block") {
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + k * 26, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === "shot") {
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + k * 30, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === "super") {
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 20 + k * 130, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 14, 20);
      ctx.lineTo(i * 14, 20 - (40 + k * 60));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHUD(ctx: Ctx, e: FightEngine, dt: number) {
  drawPanel(ctx, e, 0, dt);
  drawPanel(ctx, e, 1, dt);
  drawCombo(ctx, e, 0);
  drawCombo(ctx, e, 1);

  ctx.save();
  ctx.fillStyle = "rgba(15,23,42,0.75)";
  ctx.fillRect(440, 20, 80, 56);
  const urgent = e.phase === "fight" && e.timeLeft <= 10;
  ctx.fillStyle = urgent ? "#f87171" : "#f8fafc";
  ctx.font = "900 40px Impact, 'Arial Black', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(e.config.training ? "∞" : String(Math.ceil(e.timeLeft)), 480, 48);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "bold 11px sans-serif";
  const label = e.config.training
    ? "ENTRENAMIENTO"
    : e.config.survival
      ? `RACHA ${e.wins}`
      : `COMBATE ${e.battle}`;
  ctx.fillText(label, 480, 92);
  ctx.restore();
}

function drawCombo(ctx: Ctx, e: FightEngine, idx: 0 | 1) {
  const hits = e.comboHits[idx];
  if (hits < 2 || e.comboShow[idx] <= 0) return;
  const mirror = idx === 1;
  const k = Math.min(1, e.comboShow[idx] / 0.4);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.textAlign = mirror ? "right" : "left";
  ctx.textBaseline = "middle";
  const x = mirror ? WIDTH - 40 : 40;
  ctx.font = "900 46px Impact, 'Arial Black', sans-serif";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.strokeText(`${hits} COMBO`, x, 170);
  ctx.fillStyle = hits >= 6 ? "#f87171" : "#fde047";
  ctx.fillText(`${hits} COMBO`, x, 170);
  ctx.font = "700 18px sans-serif";
  ctx.lineWidth = 4;
  ctx.strokeText(`${e.comboDamage[idx]} de daño`, x, 204);
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText(`${e.comboDamage[idx]} de daño`, x, 204);
  ctx.restore();
}

function drawPopup(ctx: Ctx, p: Popup) {
  const k = p.t / 0.9;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - k * k);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 24px Impact, 'Arial Black', sans-serif";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  const y = p.y - k * 28;
  ctx.strokeText(p.text, p.x, y);
  ctx.fillStyle = p.color;
  ctx.fillText(p.text, p.x, y);
  ctx.restore();
}

function drawPanel(ctx: Ctx, e: FightEngine, idx: 0 | 1, dt: number) {
  const f = e.fighters[idx];
  const team = e.teams[idx];
  const mirror = idx === 1;
  const W = 400;
  const x0 = mirror ? 520 : 40;
  const isCpu = idx === 1 && e.config.player2 === "cpu";

  ctx.save();
  ctx.fillStyle = "rgba(15,23,42,0.72)";
  ctx.fillRect(x0 - 10, 14, W + 20, 96);

  ctx.textBaseline = "middle";
  ctx.textAlign = mirror ? "right" : "left";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(`${f.char.name}${isCpu ? " · CPU" : ""}`, mirror ? x0 + W : x0, 30);
  if (f.canDesperation() && !f.maxMode) {
    ctx.fillStyle = "#fb7185";
    ctx.font = "900 12px sans-serif";
    ctx.textAlign = mirror ? "left" : "right";
    ctx.fillText("¡DESESPERADO LISTO!", mirror ? x0 : x0 + W, 30);
  } else if (f.maxMode) {
    ctx.fillStyle = "#fde047";
    ctx.font = "900 13px sans-serif";
    ctx.textAlign = mirror ? "left" : "right";
    ctx.fillText("MAX", mirror ? x0 : x0 + W, 30);
  }

  const lag = Math.max(f.hp, (lagHp.get(f) ?? f.hp) - 60 * dt);
  lagHp.set(f, lag);
  ctx.fillStyle = "#450a0a";
  ctx.fillRect(x0, 40, W, 18);
  const lagW = (W * lag) / f.maxHp;
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(mirror ? x0 + W - lagW : x0, 40, lagW, 18);
  const hpW = (W * f.hp) / f.maxHp;
  const hpPct = f.hp / f.maxHp;
  ctx.fillStyle = hpPct > 0.5 ? "#22c55e" : hpPct > 0.25 ? "#f59e0b" : "#ef4444";
  ctx.fillRect(mirror ? x0 + W - hpW : x0, 40, hpW, 18);
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, 40, W, 18);

  const seg = (W - 8) / 3;
  for (let i = 0; i < 3; i++) {
    const sx = x0 + i * (seg + 4);
    const fill = Math.max(0, Math.min(1, (f.power - i * POWER_STOCK) / POWER_STOCK));
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(sx, 64, seg, 8);
    ctx.fillStyle = f.maxMode ? "#fb7185" : "#facc15";
    ctx.fillRect(mirror ? sx + seg - seg * fill : sx, 64, seg * fill, 8);
  }

  for (let i = 0; i < team.length; i++) {
    const m = team[i];
    const cx = mirror ? x0 + W - 14 - i * 34 : x0 + 14 + i * 34;
    const cy = 92;
    const active = m === f;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fillStyle = m.eliminated ? "#334155" : m.char.palette.main;
    ctx.fill();
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.strokeStyle = active ? "#fde047" : "rgba(255,255,255,0.6)";
    ctx.stroke();
    ctx.fillStyle = m.eliminated ? "#64748b" : "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(m.eliminated ? "✕" : m.char.id.charAt(0).toUpperCase(), cx, cy + 1);
    if (!m.eliminated) {
      ctx.fillStyle = "#450a0a";
      ctx.fillRect(cx - 12, cy + 16, 24, 3);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(cx - 12, cy + 16, (24 * m.hp) / m.maxHp, 3);
    }
  }
  ctx.restore();
}

function drawMessage(ctx: Ctx, e: FightEngine) {
  if (!e.message) return;
  const pop = Math.min(1, 0.6 + e.phaseTime * 6);
  ctx.save();
  ctx.translate(WIDTH / 2, 230);
  ctx.scale(pop, pop);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 72px Impact, 'Arial Black', sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.strokeText(e.message, 0, 0);
  ctx.fillStyle = e.message.includes("K.O") || e.message.includes("DERROTA") ? "#f87171" : "#fef08a";
  ctx.fillText(e.message, 0, 0);
  if (e.messageSub) {
    ctx.font = "600 22px sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeText(e.messageSub, 0, 52);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(e.messageSub, 0, 52);
  }
  ctx.restore();
}
