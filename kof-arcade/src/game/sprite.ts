import atlasUrl from "./pilots_atlas.png";
import type { Fighter } from "./fighter";

/**
 * Sprite atlas de los dos luchadores piloto.
 * Atlas: 4 columnas x 4 filas, celdas de 306 x 322 px.
 * Aldric ocupa las celdas 0-7 y Brom las celdas 8-15.
 * Orden por luchador: reposo, carrera, ataque con arma, patada,
 * defensa, salto, recibir golpe y caída.
 */
const FRAME_W = 306;
const FRAME_H = 322;
const COLS = 4;
const ROWS = 4;
const FRAMES_PER_FIGHTER = 8;
// Alpha bounds por celda (x, y, ancho, alto). Recortar el margen transparente
// evita que algunas poses parezcan flotar por tener distintos márgenes inferiores.
const FRAME_BOUNDS: Array<[number, number, number, number]> = [
  [11, 0, 295, 322], [0, 10, 306, 312], [0, 0, 306, 322], [0, 0, 306, 306],
  [0, 0, 304, 322], [0, 0, 306, 322], [1, 0, 305, 322], [0, 11, 306, 311],
  [0, 0, 306, 322], [0, 0, 304, 322], [9, 0, 297, 322], [0, 0, 306, 322],
  [0, 0, 306, 322], [0, 0, 306, 322], [13, 0, 276, 314], [1, 1, 305, 305],
];
const atlas = new Image();
atlas.decoding = "async";
atlas.src = atlasUrl;

function pilotBase(id: string): number | null {
  if (id === "f1") return 0;
  if (id === "f2") return FRAMES_PER_FIGHTER;
  return null;
}

function frameFor(f: Fighter, time: number): number {
  // La caída y el aturdimiento tienen prioridad sobre cualquier otra acción.
  if (f.ko || f.downTimer > 0) return 7;
  if (f.stun > 0 || f.flash > 0) return 6;

  // El salto se muestra únicamente mientras el luchador está en el aire.
  if (!f.grounded) return 5;

  // Defensa y agacharse comparten la pose defensiva disponible en este atlas.
  if (f.blocking || f.crouching) return 4;

  if (f.move) {
    const elapsed = Math.max(0, f.moveTime);
    const startup = Math.max(0, f.move.startup);
    const activeEnd = startup + Math.max(0, f.move.active);

    // Anticipación: vuelve a reposo antes de que el golpe conecte.
    if (elapsed < startup) return 0;
    if (f.move.button === "kick") return 3;
    return elapsed <= activeEnd ? 2 : 0;
  }

  // Dos poses alternadas dan una zancada visible sin acelerar el reposo.
  if (Math.abs(f.vx) > 18 || f.dash > 0) {
    return Math.floor(time * 8) % 2 === 0 ? 1 : 0;
  }

  // Reposo estable: evita que el luchador parezca correr estando quieto.
  return 0;
}

/**
 * Dibuja los sprites de Aldric y Brom. Devuelve false para el resto del
 * elenco o mientras el atlas aún no está listo, permitiendo el fallback 3D.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  time: number,
  reflection: boolean,
): boolean {
  const base = pilotBase(f.char.id);
  if (base === null) return false;
  if (!atlas.complete || atlas.naturalWidth < COLS * FRAME_W || atlas.naturalHeight < ROWS * FRAME_H) {
    return false;
  }

  const local = frameFor(f, time);
  const cell = base + local;
  const sx = (cell % COLS) * FRAME_W;
  const sy = Math.floor(cell / COLS) * FRAME_H;
  const [bx, by, bw, bh] = FRAME_BOUNDS[cell];

  // La escala se aplica al contenido visible, no al cuadro transparente.
  // Todas las poses quedan ancladas por los pies sobre la misma línea de suelo.
  const baseScale = f.char.id === "f2" ? 0.72 : 0.68;
  const scale = baseScale * (0.96 + f.char.build * 0.04);
  const drawW = bw * scale;
  const drawH = bh * scale;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    atlas,
    sx + bx, sy + by, bw, bh,
    -drawW * 0.5, -drawH, drawW, drawH,
  );

  // Destello corto al recibir un impacto, sin cubrir la transparencia del sprite.
  if (!reflection && f.flash > 0) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = Math.min(0.38, Math.max(0, f.flash * 1.8));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-drawW * 0.5, -drawH, drawW, drawH);
  }
  ctx.restore();
  return true;
}

