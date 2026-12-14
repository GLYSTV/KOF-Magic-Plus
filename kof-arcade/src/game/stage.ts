import { GROUND_Y, HEIGHT, WIDTH } from "./types";
import type { StageDef } from "./types";

type Ctx = CanvasRenderingContext2D;

export function drawStage(ctx: Ctx, stage: StageDef, t: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, stage.skyTop);
  sky.addColorStop(1, stage.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (stage.id === "castillo") drawDaySky(ctx, t);
  else if (stage.id === "bosque") drawForest(ctx, t);
  else if (stage.id === "puerto") drawHarbor(ctx, t);
  else if (stage.id === "volcan") drawVolcano(ctx, t);
  else drawDungeon(ctx, t);

  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(0, GROUND_Y, WIDTH, 4);
  ctx.strokeStyle = "rgba(0,0,0,0.2)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    const y = GROUND_Y + 22 + row * 28;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 40;
    for (let x = offset; x < WIDTH; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 28);
      ctx.stroke();
    }
  }
}

function drawCloud(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 28 * s, y - 10 * s, 28 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y, 20 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawTower(ctx: Ctx, x: number, w: number, top: number, t: number) {
  const wallTop = GROUND_Y - 150;
  ctx.fillStyle = "#475569";
  ctx.fillRect(x, top, w, wallTop - top);
  for (let mx = x; mx < x + w; mx += 16) ctx.fillRect(mx, top - 12, 10, 12);
  ctx.fillStyle = "#334155";
  ctx.fillRect(x + w / 2 - 1, top - 52, 2, 52);
  const wave = Math.sin(t * 4 + x) * 4;
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(x + w / 2 + 1, top - 52);
  ctx.lineTo(x + w / 2 + 30, top - 44 + wave);
  ctx.lineTo(x + w / 2 + 1, top - 34);
  ctx.closePath();
  ctx.fill();
}

function drawDaySky(ctx: Ctx, t: number) {
  ctx.fillStyle = "rgba(254, 240, 138, 0.95)";
  ctx.beginPath();
  ctx.arc(820, 96, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.85)";
  const clouds: Array<[number, number, number]> = [
    [180, 90, 1],
    [520, 70, 0.8],
    [700, 150, 0.6],
  ];
  for (const [cx, cy, s] of clouds) {
    const x = ((cx + t * 12 * s) % (WIDTH + 200)) - 100;
    drawCloud(ctx, x, cy, s);
  }

  ctx.fillStyle = "#64748b";
  ctx.fillRect(0, GROUND_Y - 150, WIDTH, 150);
  ctx.fillStyle = "#475569";
  for (let x = 0; x < WIDTH; x += 40) ctx.fillRect(x, GROUND_Y - 162, 22, 14);
  ctx.fillStyle = "#1e293b";
  for (let x = 30; x < WIDTH; x += 120) ctx.fillRect(x, GROUND_Y - 110, 14, 26);

  drawTower(ctx, 110, 74, GROUND_Y - 300, t);
  drawTower(ctx, 420, 92, GROUND_Y - 330, t);
  drawTower(ctx, 760, 74, GROUND_Y - 290, t);
}

function drawTree(ctx: Ctx, x: number, baseY: number, s: number, color: string) {
  ctx.fillStyle = "#3f2a1d";
  ctx.fillRect(x - 8 * s, baseY - 90 * s, 16 * s, 90 * s);
  ctx.fillStyle = color;
  const blobs: Array<[number, number, number]> = [
    [0, -130, 46],
    [-30, -100, 36],
    [30, -100, 36],
    [0, -160, 36],
  ];
  for (const [dx, dy, r] of blobs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, baseY + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawForest(ctx: Ctx, t: number) {
  ctx.fillStyle = "#14532d";
  ctx.beginPath();
  ctx.ellipse(WIDTH * 0.25, GROUND_Y, 360, 120, 0, Math.PI, 0);
  ctx.ellipse(WIDTH * 0.8, GROUND_Y, 320, 100, 0, Math.PI, 0);
  ctx.fill();

  for (let i = 0; i < 8; i++) drawTree(ctx, i * 140 + 40, GROUND_Y, 1 + (i % 3) * 0.15, "#166534");
  for (let i = 0; i < 6; i++) drawTree(ctx, i * 180 + 90, GROUND_Y + 10, 1.4 + (i % 2) * 0.2, "#15803d");

  for (let i = 0; i < 18; i++) {
    const x = (i * 97 + t * 20 * ((i % 3) + 1)) % WIDTH;
    const y = 150 + ((i * 53) % 250) + Math.sin(t * 2 + i) * 12;
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i);
    ctx.fillStyle = "rgba(254,240,138,0.95)";
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTorch(ctx: Ctx, x: number, y: number, t: number) {
  const flick = Math.sin(t * 13 + x) * 2;
  const glow = ctx.createRadialGradient(x, y - 10, 4, x, y - 10, 110);
  glow.addColorStop(0, "rgba(251,146,60,0.35)");
  glow.addColorStop(1, "rgba(251,146,60,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 10, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#78350f";
  ctx.fillRect(x - 4, y, 8, 26);
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 8 + flick * 0.3, 14 + flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 4, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDungeon(ctx: Ctx, t: number) {
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 2;
  for (let row = 0; row * 40 < GROUND_Y; row++) {
    const y = row * 40;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 50;
    for (let x = offset; x < WIDTH; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 40);
      ctx.stroke();
    }
  }

  for (const x of [130, 830]) {
    ctx.fillStyle = "#312e81";
    ctx.fillRect(x - 30, 60, 60, GROUND_Y - 60);
    ctx.fillStyle = "#4338ca";
    ctx.fillRect(x - 38, 52, 76, 14);
  }

  drawTorch(ctx, 90, 150, t);
  drawTorch(ctx, 480, 110, t);
  drawTorch(ctx, 870, 150, t);
}

function drawHarbor(ctx: Ctx, t: number) {
  // Stars and moon.
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  for (let i = 0; i < 40; i++) {
    const x = (i * 163) % WIDTH;
    const y = (i * 71) % 200;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.arc(760, 90, 34, 0, Math.PI * 2);
  ctx.fill();

  // Sea with moving highlights.
  ctx.fillStyle = "#172554";
  ctx.fillRect(0, GROUND_Y - 120, WIDTH, 120);
  ctx.strokeStyle = "rgba(148,163,184,0.35)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const y = GROUND_Y - 100 + row * 24;
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 20) {
      const yy = y + Math.sin(t * 2 + x * 0.03 + row) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Ship silhouette and crane.
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(120, GROUND_Y - 120);
  ctx.lineTo(420, GROUND_Y - 120);
  ctx.lineTo(380, GROUND_Y - 70);
  ctx.lineTo(160, GROUND_Y - 70);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(250, GROUND_Y - 190, 60, 70);
  ctx.fillRect(700, GROUND_Y - 260, 10, 140);
  ctx.fillRect(700, GROUND_Y - 260, 120, 8);

  // Lanterns on the pier.
  for (const x of [70, 480, 890]) {
    const g = ctx.createRadialGradient(x, GROUND_Y - 170, 4, x, GROUND_Y - 170, 90);
    g.addColorStop(0, "rgba(253,224,71,0.45)");
    g.addColorStop(1, "rgba(253,224,71,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, GROUND_Y - 170, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - 3, GROUND_Y - 170, 6, 170);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(x - 8, GROUND_Y - 184, 16, 16);
  }
}

function drawVolcano(ctx: Ctx, t: number) {
  // Distant volcano with glowing crater.
  ctx.fillStyle = "#292524";
  ctx.beginPath();
  ctx.moveTo(180, GROUND_Y);
  ctx.lineTo(420, GROUND_Y - 260);
  ctx.lineTo(540, GROUND_Y - 260);
  ctx.lineTo(780, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(480, GROUND_Y - 262, 4, 480, GROUND_Y - 262, 140);
  glow.addColorStop(0, "rgba(253,186,116,0.9)");
  glow.addColorStop(1, "rgba(234,88,12,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(480, GROUND_Y - 262, 140, 0, Math.PI * 2);
  ctx.fill();

  // Lava streams.
  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 5;
  for (const [x0, x1] of [
    [450, 330],
    [510, 560],
    [480, 460],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, GROUND_Y - 258);
    ctx.lineTo(x1, GROUND_Y - 20);
    ctx.stroke();
  }

  // Rising embers.
  for (let i = 0; i < 30; i++) {
    const x = (i * 83 + Math.sin(t + i) * 30 + WIDTH) % WIDTH;
    const y = GROUND_Y - ((t * 40 * ((i % 4) + 1) + i * 57) % GROUND_Y);
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i);
    ctx.fillStyle = i % 2 === 0 ? "#fdba74" : "#fb923c";
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
