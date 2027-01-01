import type { FightEngine } from "./engine";

/** Activación de supertécnica: congela, oscurece y estalla sobre el atacante. */
export interface SuperFlash { side: 0 | 1; time: number; duration: number }

/** Segundos de congelado según el nivel. Ajusta aquí el "peso" de cada técnica. */
export function superFlashDuration(tier?: string): number {
  return tier === "hidden" ? 0.75 : tier === "max" ? 0.65 : 0.5;
}

type View = { width: number; height: number; x: number; y: number };

/**
 * Se dibuja en coordenadas de pantalla, encima del escenario y detrás de los luchadores.
 * `at` es la posición en pantalla del atacante.
 */
export function drawSuperBackdrop(ctx: CanvasRenderingContext2D, e: FightEngine, time: number, at: (side: 0 | 1) => View, calm: boolean) {
  const flash = e.superFlash;
  const max = e.phase === "fight" ? e.fighters.find((f) => f.move?.button === "super" && (f.move.tier === "max" || f.move.tier === "hidden")) : undefined;
  if (!flash && !max) return;
  const side: 0 | 1 = flash ? flash.side : max === e.fighters[0] ? 0 : 1;
  const { width, height, x, y } = at(side);
  const color = e.fighters[side].char.palette.glow;
  ctx.save();
  if (flash) {
    ctx.fillStyle = `rgba(0,0,8,${calm ? 0.45 : 0.85})`;
    ctx.fillRect(0, 0, width, height);
    if (!calm) {
      const k = Math.min(1, flash.time / flash.duration);
      ctx.translate(x, y);
      ctx.globalAlpha = 1 - k * k;
      ctx.strokeStyle = color;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.13;
        const inner = 14 + k * 40;
        const outer = inner + (i % 2 ? 170 : 360) * (0.35 + k);
        ctx.lineWidth = i % 2 ? 5 : 11;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 70 * (1 - k), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (!calm) {
    // MAX / MAX2: fondo azul con líneas de velocidad mientras dura el movimiento.
    ctx.fillStyle = "rgba(4,10,70,.8)";
    ctx.fillRect(0, 0, width, height);
    const dir = e.fighters[side].facing;
    ctx.fillStyle = "#49a6ff";
    for (let i = 0; i < 38; i++) {
      const len = 60 + ((i * 53) % 180);
      const span = width + len;
      const p = (i * 137 + time * (700 + (i % 5) * 160)) % span;
      ctx.globalAlpha = 0.25 + (i % 4) * 0.13;
      ctx.fillRect(dir > 0 ? width - p : p - len, (i * 71) % height, len, i % 3 ? 2 : 4);
    }
  }
  ctx.restore();
}
