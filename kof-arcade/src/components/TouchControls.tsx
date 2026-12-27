import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Action } from "../game/types";
import { DEFAULT_LAYOUT, type ControlsLayout } from "../game/controlsLayout";

interface TouchControlsProps {
  onAction: (action: Action, down: boolean) => void;
  /** Hacia dónde mira el jugador (1 derecha, -1 izquierda). */
  getFacing?: () => number;
  /** Algún luchador del equipo tiene una cuarta defensa. */
  showD4?: boolean;
  layout?: ControlsLayout;
  /** Modo ajuste: los grupos se arrastran en vez de pulsarse. */
  onMove?: (layout: ControlsLayout) => void;
}

const BASE =
  "touch-none select-none flex flex-col items-center justify-center rounded-xl border border-white/15 bg-black/50 font-black text-white shadow-lg backdrop-blur-sm transition active:scale-95 active:brightness-150 active:bg-white/30";

interface PadButtonProps {
  action: Action;
  label: string;
  caption?: string;
  tone?: string;
  onAction: (action: Action, down: boolean) => void;
}

function PadButton({ action, label, caption, tone = "", onAction }: PadButtonProps) {
  return (
    <button
      type="button"
      aria-label={caption ?? label}
      className={`${BASE} ${tone} h-16 w-16 text-xl sm:h-20 sm:w-20 landscape:h-16 landscape:w-16`}
      style={{ touchAction: "none", WebkitTapHighlightColor: "transparent" }}
      onPointerDown={(e) => {
        e.preventDefault();
        // Capture keeps the button pressed even if the finger slides outside it.
        e.currentTarget.setPointerCapture(e.pointerId);
        // Vibración háptica breve en Android: confirma cada pulsación sin retrasar el combate.
        // El navegador solo la ejecuta cuando el dispositivo y sus permisos lo permiten.
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate(action === "sup" ? 24 : action.startsWith("s") ? 14 : 8);
        }
        onAction(action, true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        onAction(action, false);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => onAction(action, false)}
      onLostPointerCapture={() => onAction(action, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="leading-none">{label}</span>
      {caption && <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/70">{caption}</span>}
    </button>
  );
}

const RADIUS = 56; // radio del joystick en px
/** Joystick redondo: caminar, saltar, bloquear y marcar movimientos especiales. */
function Joystick({ onAction }: TouchControlsProps) {
  const base = useRef<HTMLDivElement>(null);
  const dirs = useRef({ left: false, right: false, up: false, down: false });
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const setDir = (key: "left" | "right" | "up" | "down", on: boolean) => {
    if (dirs.current[key] === on) return;
    dirs.current[key] = on;
    onAction(key, on);
  };

  const update = (e: ReactPointerEvent) => {
    const el = base.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // El joystick puede estar agrandado o reducido: se mide en su propia escala.
    const scale = el.offsetWidth ? r.width / el.offsetWidth : 1;
    let dx = (e.clientX - (r.left + r.width / 2)) / scale;
    let dy = (e.clientY - (r.top + r.height / 2)) / scale;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    const dead = RADIUS * 0.34;
    const l = dx < -dead;
    const rt = dx > dead;
    const up = dy < -dead;
    const dn = dy > dead;
    setDir("left", l);
    setDir("right", rt);
    setDir("up", up);
    setDir("down", dn);
  };

  const release = () => {
    setKnob({ x: 0, y: 0 });
    (["left", "right", "up", "down"] as const).forEach((k) => setDir(k, false));
  };

  return (
    <div
      ref={base}
      className="relative h-28 w-28 shrink-0 touch-none select-none rounded-full border border-white/20 bg-black/45 shadow-lg backdrop-blur-sm landscape:h-32 landscape:w-32"
      style={{ touchAction: "none", WebkitTapHighlightColor: "transparent" }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="absolute left-1/2 top-1 -translate-x-1/2 text-[10px] text-white/40">▲</span>
      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] text-white/40">▼</span>
      <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-white/40">◀</span>
      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-white/40">▶</span>
      <div
        className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full border border-white/40 bg-red-600 shadow-md landscape:h-14 landscape:w-14"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

/** Arrastre de un grupo sin dejar que salga de la pantalla. */
function dragProps(group: "joy" | "pad", layout: ControlsLayout, onMove?: (l: ControlsLayout) => void) {
  if (!onMove) return {};
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);
      const r = el.getBoundingClientRect();
      const start = { x: e.clientX, y: e.clientY };
      const base = { x: layout[`${group}X`], y: layout[`${group}Y`] };
      const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
      const move = (ev: PointerEvent) => {
        const dx = clamp(ev.clientX - start.x, -r.left, window.innerWidth - r.right);
        const dy = clamp(ev.clientY - start.y, -r.top, window.innerHeight - r.bottom);
        onMove({ ...layout, [`${group}X`]: base.x + dx, [`${group}Y`]: base.y + dy });
      };
      const end = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", end);
        el.removeEventListener("pointercancel", end);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
    },
  };
}

export function TouchControls({ onAction, layout = DEFAULT_LAYOUT, onMove }: TouchControlsProps) {
  const edit = onMove ? " tc-editable" : "";
  const style = (group: "joy" | "pad") => ({
    transform: `translate(${layout[`${group}X`]}px, ${layout[`${group}Y`]}px) scale(${layout[`${group}Scale`]})`,
    transformOrigin: group === "joy" ? "bottom left" : "bottom right",
    opacity: layout.opacity,
  });
  return (
    <div className="pointer-events-none relative h-36 w-full px-3 pb-2 landscape:h-40 landscape:px-5">
      {/* Joystick fijo a la esquina inferior izquierda. */}
      <div className={`pointer-events-auto absolute bottom-3 left-3 landscape:bottom-4 landscape:left-5${edit}`} style={style("joy")} {...dragProps("joy", layout, onMove)}>
        <Joystick onAction={onAction} />
      </div>

      {/* Todos los botones quedan juntos en la esquina inferior derecha; ninguno tapa el centro del combate. */}
      <div className={`pointer-events-auto absolute bottom-2 right-3 flex flex-col items-end gap-2 landscape:bottom-3 landscape:right-5${edit}`} style={style("pad")} {...dragProps("pad", layout, onMove)}>
        <div className="flex items-center justify-end gap-2">
          <PadButton action="trans" label="E" caption="Transformar" tone="!rounded-full border-2 !border-slate-300/80 bg-purple-700" onAction={onAction} />
          <PadButton action="sup" label="F" caption="Poder / Súper" tone="!rounded-full border-2 !border-slate-300/80 bg-cyan-600" onAction={onAction} />
          <PadButton action="taunt" label="😏" caption="Burla" tone="!rounded-full border-2 !border-amber-200/80 bg-amber-700" onAction={onAction} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <PadButton action="a" label="A" caption="Puño" tone="!rounded-full border-4 !border-slate-300/80 bg-blue-600" onAction={onAction} />
          <PadButton action="b" label="B" caption="Patada" tone="!rounded-full border-4 !border-slate-300/80 bg-red-600" onAction={onAction} />
          <PadButton action="c" label="C" caption="Gancho" tone="!rounded-full border-4 !border-slate-300/80 bg-amber-500" onAction={onAction} />
          <PadButton action="d" label="D" caption="Patada alta" tone="!rounded-full border-4 !border-slate-300/80 bg-green-600" onAction={onAction} />
        </div>
        <span className="text-right text-[8px] font-bold leading-tight text-white/75">REY DORADO: ↓↘→ + F</span>
      </div>
    </div>
  );
}
