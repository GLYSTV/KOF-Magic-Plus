import { releaseStageDepth } from "./stageDepth";
import mba_templo from "./stages-mba/templo.png";
import mba_playa from "./stages-mba/playa.png";
import mba_montanas from "./stages-mba/montanas.png";
import mba_desierto from "./stages-mba/desierto.png";
import mba_barrio from "./stages-mba/barrio.png";
import mba_boxeo from "./stages-mba/boxeo.png";
import mba_murallas from "./stages-mba/murallas.png";
import mba_volcan from "./stages-mba/volcan.png";
import mba_neblina from "./stages-mba/neblina.png";
import mba_ring_mar from "./stages-mba/ring_mar.png";
import { drawAnimatedStage, isAnimatedStage, releaseAnimatedStage, stageMotionOverlay } from "./animatedStage";
import { getQuality } from "./quality";
import { releaseStagePresentation } from "./stagePresentation";
import castleUrl from "./castle_stage.webp";
import torneoUrl from "./bg_torneo.webp";
import temploUrl from "./bg_templo.webp";
import playaUrl from "./bg_playa.webp";
import dragonUrl from "./bg_dragon.webp";
import castilloUrl from "./bg_castillo.webp";
import bosqueUrl from "./bg_bosque.webp";
import mazmorraUrl from "./bg_mazmorra.webp";
import puertoUrl from "./bg_puerto.webp";
import santuarioUrl from "./bg_santuario.webp";
import volcanUrl from "./bg_volcan.webp";

export const STAGE_IMAGES: Record<string, string> = { mba_templo, mba_playa, mba_montanas, mba_desierto, mba_barrio, mba_boxeo, mba_murallas, mba_volcan, mba_neblina, mba_ring_mar, torneo: torneoUrl, templo: temploUrl, playa: playaUrl, dragon: dragonUrl, castillo: castilloUrl, bosque: bosqueUrl, mazmorra: mazmorraUrl, puerto: puertoUrl, santuario: santuarioUrl, volcan: volcanUrl };
let activeImage: {id:string;img:HTMLImageElement}|undefined;
export function releaseStageResources(){
  activeImage=undefined;releaseAnimatedStage();releaseStagePresentation();releaseStageDepth();
}
function stageImage(id:string){
  if(activeImage?.id===id)return activeImage.img;
  releaseStageResources();
  const url=STAGE_IMAGES[id];if(!url)return;
  const img=new Image();img.src=url;activeImage={id,img};return img;
}
/** Precarga el escenario junto con los luchadores, sin bloquear partidas LAN. */
export async function prepareStage(id:string){
  const img=stageImage(id);if(!img||!img.decode)return;
  try{await img.decode();}catch{/* la pelea puede usar el color de respaldo */}
}
export function stageImageStats(){return activeImage?{entries:1,id:activeImage.id}: {entries:0,id:""};}

import { GROUND_Y, HEIGHT, WIDTH } from "./types";
import type { StageDef } from "./types";
import { shade } from "./model";

type Ctx = CanvasRenderingContext2D;
type Rand = () => number;

function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function vgrad(ctx: Ctx, y0: number, y1: number, stops: Array<[number, string]>): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

// ---------------------------------------------------------------------------
// Shared building blocks (static, rendered once per stage)
// ---------------------------------------------------------------------------

function stoneWall(g: Ctx, r: Rand, x0: number, y0: number, w: number, h: number, base: string, rowH: number, bw: number) {
  g.fillStyle = shade(base, -0.5);
  g.fillRect(x0, y0, w, h);
  let row = 0;
  for (let y = y0; y < y0 + h; y += rowH, row++) {
    let x = x0 - (row % 2 === 0 ? 0 : bw / 2);
    while (x < x0 + w) {
      const ww = bw * (0.8 + r() * 0.4);
      const k = (r() - 0.5) * 0.22;
      const bx = Math.max(x0, x) + 1;
      const bwid = Math.min(x0 + w, x + ww) - bx - 1;
      if (bwid > 2) {
        const gr = g.createLinearGradient(0, y, 0, y + rowH);
        gr.addColorStop(0, shade(base, k + 0.1));
        gr.addColorStop(0.15, shade(base, k + 0.02));
        gr.addColorStop(1, shade(base, k - 0.18));
        g.fillStyle = gr;
        g.fillRect(bx, y + 1, bwid, rowH - 2);
        // chips and stains
        if (r() > 0.55) {
          g.fillStyle = "rgba(0,0,0,0.12)";
          g.fillRect(bx + r() * bwid * 0.6, y + 2 + r() * (rowH - 8), 4 + r() * 12, 2 + r() * 4);
        }
      }
      x += ww;
    }
  }
}

type FloorKind = "stone" | "wood" | "dirt" | "basalt";

function floor(g: Ctx, r: Rand, kind: FloorKind, base: string) {
  const H = HEIGHT - GROUND_Y;
  g.fillStyle = vgrad(g, GROUND_Y, HEIGHT, [
    [0, shade(base, 0.1)],
    [0.5, base],
    [1, shade(base, -0.55)],
  ]);
  g.fillRect(0, GROUND_Y, WIDTH, H);

  const VY = GROUND_Y - 260;
  const sc = (GROUND_Y - VY) / (HEIGHT - VY);

  if (kind === "wood") {
    let y = GROUND_Y;
    let i = 0;
    while (y < HEIGHT) {
      const k = (y - GROUND_Y) / H;
      const ph = 6 + k * 22;
      g.fillStyle = `rgba(${r() > 0.5 ? "255,220,170" : "0,0,0"},${0.04 + r() * 0.08})`;
      g.fillRect(0, y, WIDTH, ph);
      g.fillStyle = "rgba(0,0,0,0.5)";
      g.fillRect(0, y, WIDTH, 1.4);
      // butt joints and nails
      let x = (i % 2) * 70 + r() * 40;
      while (x < WIDTH) {
        g.fillStyle = "rgba(0,0,0,0.45)";
        g.fillRect(x, y, 1.5, ph);
        g.fillStyle = "rgba(20,14,10,0.7)";
        g.fillRect(x + 6, y + ph / 2, 2, 2);
        x += 150 + r() * 120;
      }
      // grain
      g.strokeStyle = "rgba(0,0,0,0.12)";
      g.lineWidth = 1;
      for (let n = 0; n < 4; n++) {
        const gx = r() * WIDTH;
        g.beginPath();
        g.moveTo(gx, y + 2 + r() * (ph - 4));
        g.lineTo(gx + 60 + r() * 140, y + 2 + r() * (ph - 4));
        g.stroke();
      }
      y += ph;
      i++;
    }
  } else if (kind === "stone" || kind === "basalt") {
    g.lineWidth = 1.6;
    for (let i = -16; i <= 16; i++) {
      const bx = 480 + i * 100;
      const tx = 480 + (bx - 480) * sc;
      g.strokeStyle = "rgba(0,0,0,0.42)";
      g.beginPath();
      g.moveTo(tx, GROUND_Y);
      g.lineTo(bx, HEIGHT);
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.05)";
      g.beginPath();
      g.moveTo(tx + 1.5, GROUND_Y);
      g.lineTo(bx + 1.5, HEIGHT);
      g.stroke();
    }
    for (let k = 0.16; k < 1.02; k += 0.2 + k * 0.12) {
      const y = GROUND_Y + H * Math.pow(k, 1.5);
      g.strokeStyle = "rgba(0,0,0,0.4)";
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(WIDTH, y);
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.05)";
      g.beginPath();
      g.moveTo(0, y + 1.5);
      g.lineTo(WIDTH, y + 1.5);
      g.stroke();
    }
    // slab tint variation
    for (let n = 0; n < 40; n++) {
      g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${0.02 + r() * 0.05})`;
      g.fillRect(r() * WIDTH, GROUND_Y + r() * H, 60 + r() * 140, 10 + r() * 28);
    }
    // cracks
    g.strokeStyle = "rgba(0,0,0,0.5)";
    g.lineWidth = 1.2;
    for (let n = 0; n < 7; n++) {
      let x = r() * WIDTH;
      let y = GROUND_Y + 8 + r() * (H - 20);
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (r() - 0.4) * 26;
        y += (r() - 0.5) * 14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  } else {
    // dirt, leaf litter and pebbles
    for (let n = 0; n < 160; n++) {
      const x = r() * WIDTH;
      const y = GROUND_Y + 4 + r() * (H - 6);
      g.fillStyle = `rgba(${r() > 0.5 ? "70,48,24" : "20,16,10"},${0.15 + r() * 0.3})`;
      g.beginPath();
      g.ellipse(x, y, 3 + r() * 9, 1.2 + r() * 3, r() * 0.6, 0, Math.PI * 2);
      g.fill();
    }
    for (let n = 0; n < 60; n++) {
      const x = r() * WIDTH;
      const y = GROUND_Y + 6 + r() * (H - 10);
      g.fillStyle = r() > 0.5 ? "rgba(120,84,30,0.55)" : "rgba(60,90,40,0.5)";
      g.beginPath();
      g.ellipse(x, y, 2.5 + r() * 3, 1.2 + r(), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }

  // speckle
  for (let n = 0; n < 700; n++) {
    g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${0.03 + r() * 0.09})`;
    g.fillRect(r() * WIDTH, GROUND_Y + r() * H, 1 + r() * 1.5, 1 + r() * 1.5);
  }

  // contact shadow at the base of the back wall, and a soft sheen from the lights above
  g.fillStyle = vgrad(g, GROUND_Y, GROUND_Y + 22, [
    [0, "rgba(0,0,0,0.55)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  g.fillRect(0, GROUND_Y, WIDTH, 22);
  if (kind !== "dirt") {
    g.save();
    g.translate(480, GROUND_Y + 26);
    g.scale(1, 0.22);
    glow(g, 0, 0, 520, "255,240,220", 0.16);
    g.restore();
  }
  g.fillStyle = "rgba(0,0,0,0.5)";
  g.fillRect(0, GROUND_Y - 1, WIDTH, 2);
}

// ---------------------------------------------------------------------------
// Static backdrops
// ---------------------------------------------------------------------------

function buildCastle(g: Ctx, r: Rand) {
  g.fillStyle = vgrad(g, 0, GROUND_Y, [
    [0, "#18233b"],
    [0.4, "#4c4a63"],
    [0.75, "#b9795a"],
    [1, "#f0b878"],
  ]);
  g.fillRect(0, 0, WIDTH, GROUND_Y);
  glow(g, 790, GROUND_Y - 200, 300, "255,196,130", 0.55);
  glow(g, 790, GROUND_Y - 200, 60, "255,240,210", 0.9);

  // mountain ranges
  const ranges: Array<[string, number, number]> = [
    ["rgba(86,78,104,0.9)", 190, 70],
    ["rgba(52,46,70,0.96)", 160, 55],
  ];
  for (const [col, baseOff, amp] of ranges) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, GROUND_Y);
    let h = amp;
    for (let x = 0; x <= WIDTH + 40; x += 36) {
      h = Math.max(20, Math.min(amp * 1.8, h + (r() - 0.5) * amp * 0.9));
      g.lineTo(x, GROUND_Y - baseOff + (amp - h) * 0.6 - 10);
    }
    g.lineTo(WIDTH, GROUND_Y);
    g.closePath();
    g.fill();
  }

  // distant keep with pointed roofs and lit windows
  const keeps: Array<[number, number, number]> = [
    [120, 66, 330],
    [450, 112, 380],
    [790, 70, 320],
  ];
  for (const [x, w, top] of keeps) {
    const y0 = GROUND_Y - top;
    g.fillStyle = "#2a2a3d";
    g.fillRect(x, y0, w, top);
    g.fillStyle = "#1b1b2b";
    g.beginPath();
    g.moveTo(x - 6, y0);
    g.lineTo(x + w / 2, y0 - 58);
    g.lineTo(x + w + 6, y0);
    g.closePath();
    g.fill();
    g.fillStyle = "#f4b25a";
    for (let k = 0; k < 4; k++) {
      if (r() > 0.3) g.fillRect(x + w / 2 - 3, y0 + 26 + k * 44, 6, 12);
    }
    g.fillStyle = "rgba(255,170,110,0.18)";
    g.fillRect(x + w * 0.65, y0, w * 0.35, top);
  }

  // haze between the keep and the wall
  g.fillStyle = vgrad(g, GROUND_Y - 260, GROUND_Y - 120, [
    [0, "rgba(220,150,110,0)"],
    [1, "rgba(220,160,120,0.28)"],
  ]);
  g.fillRect(0, GROUND_Y - 260, WIDTH, 140);

  // curtain wall with battlements
  const wallTop = GROUND_Y - 178;
  stoneWall(g, r, 0, wallTop, WIDTH, 178, "#77716f", 22, 48);
  for (let x = 4; x < WIDTH; x += 58) {
    stoneWall(g, r, x, wallTop - 20, 34, 20, "#7d7775", 20, 34);
  }
  // buttresses
  for (const bx of [60, 890]) {
    g.fillStyle = vgrad(g, wallTop, GROUND_Y, [
      [0, "#8a8481"],
      [1, "#4a4644"],
    ]);
    g.fillRect(bx - 20, wallTop - 6, 40, 184);
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(bx + 12, wallTop - 6, 8, 184);
  }
  // gate arch
  g.save();
  g.beginPath();
  g.moveTo(396, GROUND_Y);
  g.lineTo(396, wallTop + 70);
  g.arc(480, wallTop + 70, 84, Math.PI, 0);
  g.lineTo(564, GROUND_Y);
  g.closePath();
  g.fillStyle = vgrad(g, wallTop, GROUND_Y, [
    [0, "#030308"],
    [1, "#17121a"],
  ]);
  g.fill();
  g.clip();
  g.strokeStyle = "rgba(15,15,20,0.95)";
  g.lineWidth = 3;
  for (let x = 400; x < 564; x += 15) {
    g.beginPath();
    g.moveTo(x, wallTop - 20);
    g.lineTo(x, GROUND_Y);
    g.stroke();
  }
  for (let y = wallTop + 20; y < GROUND_Y; y += 34) {
    g.beginPath();
    g.moveTo(396, y);
    g.lineTo(564, y);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "rgba(255,230,200,0.14)";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(396, GROUND_Y);
  g.lineTo(396, wallTop + 70);
  g.arc(480, wallTop + 70, 84, Math.PI, 0);
  g.lineTo(564, GROUND_Y);
  g.stroke();

  // sunlight from the right, shadow toward the floor
  g.fillStyle = (() => {
    const gr = g.createLinearGradient(WIDTH, 0, 300, 0);
    gr.addColorStop(0, "rgba(255,170,90,0.28)");
    gr.addColorStop(1, "rgba(255,170,90,0)");
    return gr;
  })();
  g.fillRect(0, wallTop - 20, WIDTH, 200);
  g.fillStyle = vgrad(g, wallTop, GROUND_Y, [
    [0, "rgba(0,0,0,0)"],
    [1, "rgba(0,0,0,0.42)"],
  ]);
  g.fillRect(0, wallTop, WIDTH, 178);

  floor(g, r, "stone", "#4a4541");
}

function drawTrunk(g: Ctx, r: Rand, x: number, w: number, color: string, fog: number) {
  const top = -20;
  const grad = g.createLinearGradient(x - w, 0, x + w, 0);
  grad.addColorStop(0, shade(color, -0.4));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shade(color, 0.12));
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(x - w * 0.5, top);
  g.lineTo(x + w * 0.5, top);
  g.lineTo(x + w * 0.62, GROUND_Y);
  g.lineTo(x - w * 0.62, GROUND_Y);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(0,0,0,0.3)";
  g.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const bx = x - w * 0.4 + r() * w * 0.8;
    g.beginPath();
    g.moveTo(bx, 0);
    g.bezierCurveTo(bx + 6, 140, bx - 6, 260, bx + 2, GROUND_Y);
    g.stroke();
  }
  g.fillStyle = `rgba(150,190,160,${fog})`;
  g.fillRect(x - w, 0, w * 2, GROUND_Y);
}

function buildForest(g: Ctx, r: Rand) {
  g.fillStyle = vgrad(g, 0, GROUND_Y, [
    [0, "#0a1510"],
    [0.5, "#2c4739"],
    [1, "#9cb59a"],
  ]);
  g.fillRect(0, 0, WIDTH, GROUND_Y);
  glow(g, 690, 120, 320, "255,236,176", 0.4);

  const layers: Array<{ n: number; wMin: number; wMax: number; color: string; fog: number }> = [
    { n: 15, wMin: 14, wMax: 26, color: "#2f4639", fog: 0.34 },
    { n: 10, wMin: 24, wMax: 40, color: "#1e3026", fog: 0.18 },
  ];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      drawTrunk(g, r, (i + r() * 0.8) * (WIDTH / L.n), L.wMin + r() * (L.wMax - L.wMin), L.color, L.fog);
    }
    for (let i = 0; i < 70; i++) {
      glow(g, r() * WIDTH, 10 + r() * 140, 40 + r() * 50, "14,40,26", 0.4);
    }
  }
  // massive foreground trunks at the edges
  for (const x of [20, 150, 820, 940]) drawTrunk(g, r, x, 54 + r() * 30, "#10180f", 0);
  for (let i = 0; i < 40; i++) glow(g, r() * WIDTH, r() * 90, 50 + r() * 60, "6,18,10", 0.55);

  // undergrowth: ferns and bushes
  for (let i = 0; i < 220; i++) {
    const x = r() * WIDTH;
    const len = 18 + r() * 44;
    const lean = (r() - 0.5) * 50;
    g.strokeStyle = `rgba(${20 + r() * 30},${60 + r() * 50},${28 + r() * 20},0.9)`;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, GROUND_Y + 2);
    g.quadraticCurveTo(x + lean * 0.3, GROUND_Y - len * 0.6, x + lean, GROUND_Y - len);
    g.stroke();
  }
  for (const bx of [210, 330, 640, 760]) {
    glow(g, bx, GROUND_Y - 8, 60, "16,44,24", 0.75);
  }
  floor(g, r, "dirt", "#2d2418");
}

function buildDungeon(g: Ctx, r: Rand) {
  g.fillStyle = "#06060c";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  stoneWall(g, r, 0, 0, WIDTH, GROUND_Y, "#34304a", 40, 92);

  // central alcove
  g.save();
  g.beginPath();
  g.moveTo(370, GROUND_Y);
  g.lineTo(370, 190);
  g.arc(480, 190, 110, Math.PI, 0);
  g.lineTo(590, GROUND_Y);
  g.closePath();
  g.fillStyle = vgrad(g, 80, GROUND_Y, [
    [0, "#020204"],
    [1, "#0c0a16"],
  ]);
  g.fill();
  g.restore();
  g.strokeStyle = "rgba(180,170,230,0.12)";
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(370, GROUND_Y);
  g.lineTo(370, 190);
  g.arc(480, 190, 110, Math.PI, 0);
  g.lineTo(590, GROUND_Y);
  g.stroke();

  // columns
  for (const cx of [110, 850]) {
    const gr = g.createLinearGradient(cx - 40, 0, cx + 40, 0);
    gr.addColorStop(0, "#14121f");
    gr.addColorStop(0.35, "#4a4666");
    gr.addColorStop(0.65, "#35324c");
    gr.addColorStop(1, "#0d0c16");
    g.fillStyle = gr;
    g.fillRect(cx - 40, 40, 80, GROUND_Y - 40);
    g.fillStyle = "#2a2740";
    g.fillRect(cx - 52, 28, 104, 24);
    g.fillRect(cx - 50, GROUND_Y - 24, 100, 24);
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 2;
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(cx + k * 14, 52);
      g.lineTo(cx + k * 14, GROUND_Y - 24);
      g.stroke();
    }
  }

  // chains
  for (const cx of [300, 680]) {
    for (let y = 0; y < 180; y += 12) {
      g.strokeStyle = "#0b0b12";
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(cx + Math.sin(y * 0.05) * 3, y, 3.4, 6, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "rgba(160,160,190,0.25)";
      g.lineWidth = 1;
      g.stroke();
    }
  }

  // moonlight shaft
  g.fillStyle = (() => {
    const gr = g.createLinearGradient(0, 0, 0, GROUND_Y);
    gr.addColorStop(0, "rgba(140,170,255,0.16)");
    gr.addColorStop(1, "rgba(140,170,255,0)");
    return gr;
  })();
  g.beginPath();
  g.moveTo(430, 0);
  g.lineTo(530, 0);
  g.lineTo(720, GROUND_Y);
  g.lineTo(560, GROUND_Y);
  g.closePath();
  g.fill();

  // darkness toward the corners
  g.fillStyle = (() => {
    const gr = g.createLinearGradient(0, 0, WIDTH, 0);
    gr.addColorStop(0, "rgba(0,0,0,0.6)");
    gr.addColorStop(0.3, "rgba(0,0,0,0)");
    gr.addColorStop(0.7, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0,0.6)");
    return gr;
  })();
  g.fillRect(0, 0, WIDTH, GROUND_Y);
  floor(g, r, "stone", "#2b283a");
}

function buildHarbor(g: Ctx, r: Rand) {
  g.fillStyle = vgrad(g, 0, GROUND_Y, [
    [0, "#02040a"],
    [0.55, "#0d1a31"],
    [1, "#2b4264"],
  ]);
  g.fillRect(0, 0, WIDTH, GROUND_Y);
  for (let i = 0; i < 170; i++) {
    g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.7})`;
    const s = r() > 0.92 ? 2 : 1;
    g.fillRect(r() * WIDTH, r() * (GROUND_Y - 200), s, s);
  }
  glow(g, 790, 96, 220, "170,200,255", 0.32);
  const mg = g.createRadialGradient(780, 90, 4, 790, 96, 32);
  mg.addColorStop(0, "#fffdf0");
  mg.addColorStop(1, "#c9d3e6");
  g.fillStyle = mg;
  g.beginPath();
  g.arc(790, 96, 32, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(120,130,150,0.35)";
  for (const [dx, dy, rr] of [[-9, -6, 6], [8, 8, 8], [4, -12, 4]] as Array<[number, number, number]>) {
    g.beginPath();
    g.arc(790 + dx, 96 + dy, rr, 0, Math.PI * 2);
    g.fill();
  }
  // thin clouds
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(r() * WIDTH, 60 + r() * 200);
    g.scale(4 + r() * 3, 0.5);
    glow(g, 0, 0, 60, "120,140,180", 0.12);
    g.restore();
  }

  const seaTop = GROUND_Y - 150;
  g.fillStyle = vgrad(g, seaTop, GROUND_Y, [
    [0, "#1c3050"],
    [1, "#050a14"],
  ]);
  g.fillRect(0, seaTop, WIDTH, 150);
  // far shore with lit windows
  g.fillStyle = "#05080f";
  g.beginPath();
  g.moveTo(0, seaTop + 6);
  for (let x = 0; x <= WIDTH; x += 30) g.lineTo(x, seaTop - 6 - r() * 26 - (x > 600 ? 12 : 0));
  g.lineTo(WIDTH, seaTop + 6);
  g.closePath();
  g.fill();
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,${180 + r() * 50},${90 + r() * 60},${0.5 + r() * 0.5})`;
    g.fillRect(r() * WIDTH, seaTop - 4 - r() * 24, 2, 2);
  }
  // lighthouse
  g.fillStyle = "#0a0f1a";
  g.beginPath();
  g.moveTo(106, seaTop + 4);
  g.lineTo(114, seaTop - 74);
  g.lineTo(130, seaTop - 74);
  g.lineTo(138, seaTop + 4);
  g.closePath();
  g.fill();
  g.fillRect(108, seaTop - 88, 28, 14);

  // moon path
  g.fillStyle = (() => {
    const gr = g.createLinearGradient(0, seaTop, 0, GROUND_Y - 30);
    gr.addColorStop(0, "rgba(190,215,255,0.16)");
    gr.addColorStop(1, "rgba(190,215,255,0.01)");
    return gr;
  })();
  g.beginPath();
  g.moveTo(775, seaTop);
  g.lineTo(805, seaTop);
  g.lineTo(870, GROUND_Y - 30);
  g.lineTo(720, GROUND_Y - 30);
  g.closePath();
  g.fill();

  // ship
  g.fillStyle = "#04070d";
  g.beginPath();
  g.moveTo(150, seaTop + 8);
  g.lineTo(480, seaTop + 8);
  g.lineTo(440, seaTop + 62);
  g.lineTo(190, seaTop + 62);
  g.closePath();
  g.fill();
  g.fillRect(250, seaTop - 40, 60, 48);
  g.fillRect(205, seaTop - 120, 5, 128);
  g.fillRect(330, seaTop - 150, 5, 158);
  g.strokeStyle = "#04070d";
  g.lineWidth = 1.2;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.moveTo(207, seaTop - 118);
    g.lineTo(160 + i * 55, seaTop + 8);
    g.moveTo(332, seaTop - 148);
    g.lineTo(255 + i * 38, seaTop + 8);
    g.stroke();
  }
  for (let i = 0; i < 9; i++) {
    g.fillStyle = "rgba(255,200,110,0.85)";
    g.fillRect(200 + i * 30, seaTop + 22, 5, 5);
  }
  // crane
  g.fillStyle = "#04070d";
  g.fillRect(660, seaTop - 130, 12, 140);
  g.fillRect(660, seaTop - 130, 190, 9);
  g.strokeStyle = "#04070d";
  g.beginPath();
  g.moveTo(666, seaTop - 128);
  g.lineTo(790, seaTop - 128);
  g.lineTo(666, seaTop - 40);
  g.stroke();

  // pier railing
  const railY = GROUND_Y - 52;
  g.fillStyle = "#1a1510";
  g.fillRect(0, railY, WIDTH, 7);
  g.fillStyle = "rgba(255,255,255,0.1)";
  g.fillRect(0, railY, WIDTH, 1.5);
  for (let x = 20; x < WIDTH; x += 95) {
    g.fillStyle = "#120e0a";
    g.fillRect(x, railY - 6, 10, 56);
    g.fillStyle = "rgba(255,255,255,0.06)";
    g.fillRect(x + 7, railY - 6, 3, 56);
  }
  for (const lx of [60, 480, 900]) {
    g.fillStyle = "#0e0e14";
    g.fillRect(lx - 3, GROUND_Y - 190, 6, 190);
    g.fillRect(lx - 10, GROUND_Y - 198, 20, 6);
    g.fillStyle = "#ffe29a";
    g.fillRect(lx - 7, GROUND_Y - 190, 14, 16);
  }
  // sea mist at the horizon
  g.fillStyle = vgrad(g, seaTop - 30, seaTop + 40, [
    [0, "rgba(130,160,200,0)"],
    [0.5, "rgba(130,160,200,0.2)"],
    [1, "rgba(130,160,200,0)"],
  ]);
  g.fillRect(0, seaTop - 30, WIDTH, 70);
  floor(g, r, "wood", "#3b2d20");
}

interface Crack {
  pts: Array<[number, number]>;
}
let volcanoCracks: Crack[] = [];

function buildVolcano(g: Ctx, r: Rand) {
  g.fillStyle = vgrad(g, 0, GROUND_Y, [
    [0, "#0a0302"],
    [0.55, "#3b0f08"],
    [1, "#c14a1c"],
  ]);
  g.fillRect(0, 0, WIDTH, GROUND_Y);

  // mountain
  g.fillStyle = "#120807";
  g.beginPath();
  g.moveTo(40, GROUND_Y);
  g.lineTo(190, GROUND_Y - 120);
  g.lineTo(380, GROUND_Y - 250);
  g.lineTo(430, GROUND_Y - 300);
  g.lineTo(530, GROUND_Y - 300);
  g.lineTo(590, GROUND_Y - 250);
  g.lineTo(790, GROUND_Y - 110);
  g.lineTo(930, GROUND_Y);
  g.closePath();
  g.fill();
  glow(g, 480, GROUND_Y - 304, 190, "255,150,60", 0.85);
  glow(g, 480, GROUND_Y - 304, 70, "255,230,170", 0.9);
  // rim light along the ridge
  g.strokeStyle = "rgba(255,130,50,0.55)";
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(190, GROUND_Y - 120);
  g.lineTo(380, GROUND_Y - 250);
  g.lineTo(430, GROUND_Y - 300);
  g.moveTo(530, GROUND_Y - 300);
  g.lineTo(590, GROUND_Y - 250);
  g.lineTo(790, GROUND_Y - 110);
  g.stroke();
  // lava rivers down the slope
  for (const [x0, x1, bend] of [[450, 330, -30], [510, 580, 40], [485, 470, -10]] as Array<[number, number, number]>) {
    g.strokeStyle = "#ff7a22";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x0, GROUND_Y - 296);
    g.bezierCurveTo(x0 + bend, GROUND_Y - 220, x1 - bend, GROUND_Y - 120, x1, GROUND_Y - 12);
    g.stroke();
    g.strokeStyle = "rgba(255,220,140,0.8)";
    g.lineWidth = 1.5;
    g.stroke();
  }
  // lava lake in the distance
  g.fillStyle = vgrad(g, GROUND_Y - 40, GROUND_Y, [
    [0, "rgba(255,110,30,0.0)"],
    [0.4, "rgba(255,120,40,0.55)"],
    [1, "rgba(120,30,10,0.9)"],
  ]);
  g.fillRect(0, GROUND_Y - 40, WIDTH, 40);

  // jagged basalt walls on both sides
  for (const side of [0, 1]) {
    g.fillStyle = "#070304";
    g.beginPath();
    const x0 = side === 0 ? 0 : WIDTH;
    const dir = side === 0 ? 1 : -1;
    g.moveTo(x0, 0);
    g.lineTo(x0 + dir * 150, 0);
    let x = 150;
    for (let y = 0; y <= GROUND_Y; y += 36) {
      x = Math.max(70, Math.min(190, x + (r() - 0.5) * 60));
      g.lineTo(x0 + dir * x, y);
    }
    g.lineTo(x0, GROUND_Y);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(255,110,40,0.28)";
    g.lineWidth = 2;
    g.stroke();
  }

  floor(g, r, "basalt", "#1e1513");
  // dark crack outlines on the floor
  volcanoCracks = [];
  g.strokeStyle = "#050202";
  g.lineWidth = 3;
  for (let n = 0; n < 9; n++) {
    let x = r() * WIDTH;
    let y = GROUND_Y + 10 + r() * 80;
    const pts: Array<[number, number]> = [[x, y]];
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (r() - 0.45) * 50;
      y = Math.max(GROUND_Y + 6, Math.min(HEIGHT - 4, y + (r() - 0.5) * 22));
      g.lineTo(x, y);
      pts.push([x, y]);
    }
    g.stroke();
    volcanoCracks.push({ pts });
  }
}

const cache = new Map<string, HTMLCanvasElement>();

function backdrop(stage: StageDef): HTMLCanvasElement {
  const hit = cache.get(stage.id);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = WIDTH;
  c.height = HEIGHT;
  const g = c.getContext("2d");
  if (!g) return c;
  const r = rng(hash(stage.id));
  switch (stage.id) {
    case "castillo":
      buildCastle(g, r);
      break;
    case "bosque":
      buildForest(g, r);
      break;
    case "puerto":
      buildHarbor(g, r);
      break;
    case "volcan":
      buildVolcano(g, r);
      break;
    default:
      buildDungeon(g, r);
      break;
  }
  cache.set(stage.id, c);
  return c;
}

// ---------------------------------------------------------------------------
// Animated layers
// ---------------------------------------------------------------------------

function flame(ctx: Ctx, x: number, y: number, t: number, s = 1) {
  const f = Math.sin(t * 13 + x) * 2 + Math.sin(t * 7.3 + x * 0.3) * 1.5;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, x, y - 10, 150 * s, "255,140,50", 0.26 + 0.05 * Math.sin(t * 11 + x));
  const g = ctx.createRadialGradient(x, y - 4, 1, x, y - 8, 20 * s);
  g.addColorStop(0, "rgba(255,250,200,0.95)");
  g.addColorStop(0.35, "rgba(255,170,60,0.85)");
  g.addColorStop(1, "rgba(255,70,10,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 9 * s, y);
  ctx.quadraticCurveTo(x - 10 * s + f, y - 14 * s, x + f * 0.6, y - 32 * s - f);
  ctx.quadraticCurveTo(x + 10 * s + f, y - 14 * s, x + 9 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function animCastle(ctx: Ctx, t: number) {
  // drifting dusk clouds
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const x = ((i * 260 + t * (6 + i * 2)) % (WIDTH + 400)) - 200;
    ctx.save();
    ctx.translate(x, 70 + i * 34);
    ctx.scale(3.4, 0.5);
    glow(ctx, 0, 0, 70, i % 2 ? "60,50,80" : "255,170,120", 0.24);
    ctx.restore();
  }
  ctx.restore();

  // banners
  for (const bx of [235, 730]) {
    const y0 = GROUND_Y - 160;
    ctx.fillStyle = "#18181c";
    ctx.fillRect(bx - 22, y0 - 4, 44, 5);
    ctx.beginPath();
    ctx.moveTo(bx - 17, y0);
    const w1 = Math.sin(t * 2.2 + bx) * 4;
    ctx.lineTo(bx + 17, y0);
    ctx.lineTo(bx + 17 + w1, y0 + 80);
    ctx.lineTo(bx + w1 * 0.6, y0 + 94);
    ctx.lineTo(bx - 17 + w1 * 0.2, y0 + 80);
    ctx.closePath();
    const g = ctx.createLinearGradient(bx - 17, 0, bx + 17, 0);
    g.addColorStop(0, "#4d0d10");
    g.addColorStop(0.5, "#8d1a1f");
    g.addColorStop(1, "#5a0f12");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(210,170,70,0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "rgba(210,170,70,0.85)";
    ctx.beginPath();
    ctx.moveTo(bx, y0 + 26);
    ctx.lineTo(bx + 8, y0 + 44);
    ctx.lineTo(bx, y0 + 60);
    ctx.lineTo(bx - 8, y0 + 44);
    ctx.closePath();
    ctx.fill();
  }

  // braziers
  for (const bx of [330, 630]) {
    const by = GROUND_Y - 6;
    ctx.fillStyle = "#17151a";
    ctx.beginPath();
    ctx.moveTo(bx - 14, by - 46);
    ctx.lineTo(bx + 14, by - 46);
    ctx.lineTo(bx + 8, by - 32);
    ctx.lineTo(bx - 8, by - 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(bx - 2.5, by - 32, 5, 32);
    ctx.fillRect(bx - 12, by - 3, 24, 4);
    flame(ctx, bx, by - 46, t, 1.15);
  }
}

function animForest(ctx: Ctx, t: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const sway = Math.sin(t * 0.5 + i * 1.7) * 12;
    const x0 = 360 + i * 100 + sway;
    const g = ctx.createLinearGradient(x0, 0, x0 + 120, GROUND_Y);
    const a = 0.1 + 0.05 * Math.sin(t * 0.8 + i);
    g.addColorStop(0, `rgba(255,236,170,${a})`);
    g.addColorStop(1, "rgba(255,236,170,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + 46, 0);
    ctx.lineTo(x0 + 190, GROUND_Y);
    ctx.lineTo(x0 + 70, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
  // pollen and fireflies
  for (let i = 0; i < 26; i++) {
    const x = (i * 97 + t * 7 * ((i % 3) + 1) + Math.sin(t + i) * 14) % WIDTH;
    const y = 120 + ((i * 53) % 280) + Math.sin(t * 1.4 + i) * 12;
    glow(ctx, x, y, 7, "230,255,150", 0.35 + 0.35 * Math.sin(t * 2.5 + i));
  }
  ctx.restore();
}

function animDungeon(ctx: Ctx, t: number) {
  for (const x of [250, 710]) {
    ctx.fillStyle = "#12100f";
    ctx.fillRect(x - 3, 170, 6, 38);
    ctx.fillRect(x - 9, 164, 18, 8);
    flame(ctx, x, 164, t, 0.95);
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 24; i++) {
    const px = 470 + ((i * 41 + Math.sin(t * 0.6 + i) * 20) % 190) + (i % 5) * 8;
    const py = (i * 37 + t * 8 * ((i % 3) + 1)) % GROUND_Y;
    glow(ctx, px, py, 5, "170,190,255", 0.25);
  }
  ctx.restore();
}

function animHarbor(ctx: Ctx, t: number) {
  const seaTop = GROUND_Y - 150;
  // lighthouse beam sweeping over the sea
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const ang = Math.sin(t * 0.5) * 0.5;
  const bx = 122;
  const by = seaTop - 80;
  const g = ctx.createLinearGradient(bx, by, bx + 500, by + 40);
  g.addColorStop(0, "rgba(255,244,200,0.2)");
  g.addColorStop(1, "rgba(255,244,200,0)");
  ctx.fillStyle = g;
  ctx.translate(bx, by);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(560, -12);
  ctx.lineTo(560, 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // water glints
  ctx.save();
  ctx.lineCap = "round";
  for (let row = 0; row < 11; row++) {
    const y = seaTop + 14 + row * 10.5;
    ctx.strokeStyle = `rgba(190,215,255,${0.06 + row * 0.012})`;
    ctx.lineWidth = 1 + row * 0.12;
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 14) {
      const yy = y + Math.sin(t * 1.6 + x * 0.04 + row * 1.3) * (1 + row * 0.25);
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    // moon sparkles
    ctx.fillStyle = `rgba(230,240,255,${0.3 + 0.3 * Math.sin(t * 3 + row * 2)})`;
    ctx.fillRect(780 + Math.sin(t + row) * (14 + row * 6), y, 14 + row * 3, 1.4);
  }
  ctx.restore();

  // lamps
  for (const lx of [60, 480, 900]) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, lx, GROUND_Y - 182, 130, "255,214,120", 0.28 + 0.03 * Math.sin(t * 9 + lx));
    ctx.restore();
  }
}

function animVolcano(ctx: Ctx, t: number) {
  // ash plume
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const ph = (t * 0.05 + i / 9) % 1;
    const x = 480 + Math.sin(i * 2.3) * 40 + ph * 160;
    const y = GROUND_Y - 310 - ph * 250;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.5, 1);
    glow(ctx, 0, 0, 40 + ph * 90, "20,10,8", 0.5 * (1 - ph));
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const pulse = 0.55 + 0.45 * Math.sin(t * 1.7);
  glow(ctx, 480, GROUND_Y - 304, 140, "255,120,40", 0.35 * pulse);
  // lava lake shimmer
  for (let i = 0; i < 14; i++) {
    const x = (i * 71 + t * 16 * ((i % 3) + 1)) % WIDTH;
    ctx.fillStyle = `rgba(255,170,70,${0.12 + 0.12 * Math.sin(t * 2 + i)})`;
    ctx.fillRect(x, GROUND_Y - 26 + (i % 4) * 6, 40 + (i % 3) * 20, 2);
  }
  // glowing floor cracks
  ctx.lineCap = "round";
  for (const c of volcanoCracks) {
    ctx.strokeStyle = `rgba(255,${100 + 50 * pulse},30,${0.45 + 0.35 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(c.pts[0][0], c.pts[0][1]);
    for (let i = 1; i < c.pts.length; i++) ctx.lineTo(c.pts[i][0], c.pts[i][1]);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,210,120,${0.2 * pulse})`;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  // embers
  for (let i = 0; i < 46; i++) {
    const sp = (i % 4) + 1;
    const x = (i * 83 + Math.sin(t * 0.8 + i) * 30 + WIDTH * 2) % WIDTH;
    const y = GROUND_Y - ((t * 34 * sp + i * 57) % (GROUND_Y + 40)) + 20;
    ctx.fillStyle = `rgba(255,${130 + (i % 3) * 40},50,${0.4 + 0.5 * Math.abs(Math.sin(t * 3 + i))})`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const OVERSCAN = 1.12; // margen para mover el fondo sin mostrar bordes

/** 2.5D: el fondo se desplaza poco y el suelo, por franjas, cada vez más cerca de la cámara. */
function drawDepth(ctx: Ctx, img: HTMLImageElement, pan: number, zoom: number) {
  const scale = OVERSCAN * (1 + Math.max(0, zoom - 1.4) * 0.1);
  const w = 960 * scale, h = 540 * scale;
  const margin = (w - 960) / 2;
  const top = 486 - 486 * scale;
  const shift = (k: number) => Math.max(-margin, Math.min(margin, -pan * k));
  const sx = img.naturalWidth / 960, sy = img.naturalHeight / 540;
  const horizon = 360, step = getQuality()==="low"?15:getQuality()==="medium"?10:6; // en coordenadas de la imagen (960x540)
  const strip = (y0: number, y1: number, k: number) =>
    ctx.drawImage(img, 0, y0 * sy, 960 * sx, (y1 - y0) * sy, -margin + shift(k), top + y0 * scale, w, (y1 - y0) * scale + 0.8);
  strip(0, horizon, 0.07);
  for (let y = horizon; y < h / scale; y += step) strip(y, Math.min(540, y + step), 0.07 + 0.17 * ((y - horizon) / (540 - horizon)));
}

export function drawStage(ctx: Ctx, stage: StageDef, t: number, pan = 0, zoom = 1.4) {
  const img=stageImage(stage.id);
  if (img) {
    const res=ctx.canvas.width/WIDTH;
    ctx.save();ctx.setTransform(res,0,0,res,0,0);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=getQuality()==="high"?"high":"medium";
    if(img.complete&&img.naturalWidth>0){
      // Base opaca evita halos/huecos de interpolación entre franjas y bordes.
      ctx.fillStyle=stage.skyBottom;ctx.fillRect(0,0,WIDTH,HEIGHT);
      if(stage.id.startsWith("mba_")&&isAnimatedStage(stage.id)){
        const x=Math.max(-57,Math.min(57,-pan*.12));
        ctx.translate(480+x,486);ctx.scale(OVERSCAN,OVERSCAN);ctx.translate(-480,-486);
        drawAnimatedStage(ctx,stage.id,img,t);
      }else{
        drawDepth(ctx,img,pan,zoom);
        // Todas las zonas de estos fondos están detrás del piso. Se conserva la
        // misma transformación del tramo superior de drawDepth (sin desplazar el suelo).
        const overlay=stageMotionOverlay(stage.id,img,t);
        if(overlay){
          const scale=OVERSCAN*(1+Math.max(0,zoom-1.4)*.1);
          const margin=(WIDTH*scale-WIDTH)/2;
          const x=-margin+Math.max(-margin,Math.min(margin,-pan*.07));
          ctx.drawImage(overlay,x,486-486*scale,WIDTH*scale,HEIGHT*scale);
        }
      }
    }else{
      const g=ctx.createLinearGradient(0,0,0,HEIGHT);
      g.addColorStop(0,stage.skyTop);g.addColorStop(.75,stage.skyBottom);g.addColorStop(1,stage.ground);
      ctx.fillStyle=g;ctx.fillRect(0,0,WIDTH,HEIGHT);
    }
    ctx.restore();return;
  }
  // Escenario pintado del castillo; el suelo de la imagen queda bajo los pies.
  if (stage.id === "castillo" && castleArt.complete && castleArt.naturalWidth > 0) {
    // Fondo fijo en pantalla: la cámara se acerca sin recortar el castillo.
    const res = ctx.canvas.width / 960;
    ctx.save();
    ctx.setTransform(res, 0, 0, res, 0, 0);
    ctx.drawImage(castleArt, -41, 0, 1042, 586);
    // Velo suave para que los luchadores destaquen.
    ctx.fillStyle = "rgba(8,14,36,0.18)";
    ctx.fillRect(0, 0, 960, 540);
    ctx.restore();
    return;
  }
  ctx.drawImage(backdrop(stage), 0, 0);
  switch (stage.id) {
    case "castillo":
      animCastle(ctx, t);
      break;
    case "bosque":
      animForest(ctx, t);
      break;
    case "puerto":
      animHarbor(ctx, t);
      break;
    case "volcan":
      animVolcano(ctx, t);
      break;
    default:
      animDungeon(ctx, t);
      break;
  }
}

/** Atmosphere drawn in front of the fighters: ground haze and floating dust. */
export function drawStageForeground(ctx: Ctx, stage: StageDef, t: number) {
  if (isAnimatedStage(stage.id)) return; // todos los efectos ambientales van detrás de los luchadores
  const tint: Record<string, string> = {
    castillo: "255,200,150",
    bosque: "170,210,180",
    mazmorra: "120,110,170",
    santuario: "170,220,255",
    puerto: "120,150,200",
    volcan: "255,110,50",
  };
  const rgb = tint[stage.id] ?? "200,200,220";
  ctx.save();
  const g = ctx.createLinearGradient(0, GROUND_Y - 70, 0, HEIGHT);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.45, `rgba(${rgb},0.07)`);
  g.addColorStop(1, `rgba(${rgb},0.02)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, GROUND_Y - 70, WIDTH, HEIGHT - GROUND_Y + 70);

  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i++) {
    const x = (i * 131 + t * (8 + (i % 4) * 5)) % (WIDTH + 40) - 20;
    const y = 80 + ((i * 67) % 380) + Math.sin(t * 0.9 + i) * 10;
    ctx.fillStyle = `rgba(${rgb},${0.1 + 0.1 * Math.sin(t * 1.3 + i)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const castleArt = new Image();
castleArt.src = castleUrl;
