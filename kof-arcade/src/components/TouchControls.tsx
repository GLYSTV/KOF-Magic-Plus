import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Action } from "../game/types";

interface TouchControlsProps {
  onAction: (action: Action, down: boolean) => void;
  /** Hacia dónde mira el jugador (1 derecha, -1 izquierda). */
  getFacing?: () => number;
  /** Algún luchador del equipo tiene una cuarta defensa. */
  showD4?: boolean;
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
const MOTION_MS = 700; // tiempo máximo para completar la "U"
const DOUBLE_MS = 420; // espera tras una U por si viene una segunda (poder 3 o 4)

type Step = { s: string; t: number };

/** Joystick redondo: mover = caminar, saltar o bloquear; la "U" lanza un poder. */
function Joystick({ onAction, getFacing }: TouchControlsProps) {
  const base = useRef<HTMLDivElement>(null);
  const dirs = useRef({ left: false, right: false, up: false, down: false });
  const trail = useRef<Step[]>([]);
  const pending = useRef<{ side: "fwd" | "back"; timer: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const setDir = (key: "left" | "right" | "up" | "down", on: boolean) => {
    if (dirs.current[key] === on) return;
    dirs.current[key] = on;
    onAction(key, on);
  };

  const fire = (action: Action) => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(18);
    onAction(action, true);
    window.setTimeout(() => onAction(action, false), 90);
    trail.current = [];
  };

  // Abajo → abajo-adelante → adelante (o atrás) completa una U.
  const detectU = (state: string) => {
    const now = performance.now();
    const last = trail.current[trail.current.length - 1];
    if (last?.s !== state) trail.current.push({ s: state, t: now });
    trail.current = trail.current.filter((p) => now - p.t < MOTION_MS).slice(-6);
    const names = trail.current.map((p) => p.s);
    const face = (getFacing?.() ?? 1) >= 0 ? 1 : -1;
    const fwd = face > 0 ? "r" : "l";
    const back = face > 0 ? "l" : "r";
    const has = (side: string) => {
      const a = names.lastIndexOf(side);
      const m = names.lastIndexOf("d" + side, a);
      const d = names.lastIndexOf("d", m);
      return a >= 0 && m >= 0 && d >= 0;
    };
    const side = has(fwd) ? "fwd" : has(back) ? "back" : null;
    if (!side) return;
    trail.current = [];
    const p = pending.current;
    if (p && p.side === side) {
      // Segunda U seguida: poder 3 (adelante) o 4 (atrás).
      window.clearTimeout(p.timer);
      pending.current = null;
      fire(side === "fwd" ? "s3" : "s4");
      return;
    }
    if (p) {
      window.clearTimeout(p.timer);
      fire(p.side === "fwd" ? "s1" : "s2");
    }
    // La primera U espera un instante: si no llega otra, sale el poder 1 o 2.
    const timer = window.setTimeout(() => {
      pending.current = null;
      fire(side === "fwd" ? "s1" : "s2");
    }, DOUBLE_MS);
    pending.current = { side, timer };
  };

  const update = (e: ReactPointerEvent) => {
    const el = base.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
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
    if (dn || l || rt) detectU((dn ? "d" : "") + (l ? "l" : rt ? "r" : ""));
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

export function TouchControls({ onAction, getFacing }: TouchControlsProps) {
  return (
    <div className="flex w-full items-end justify-between gap-4 px-2 pt-3 landscape:pointer-events-none landscape:pt-0 landscape:[&_button]:pointer-events-auto landscape:[&>div]:pointer-events-auto">
      <Joystick onAction={onAction} getFacing={getFacing} />
      <div className="grid grid-cols-2 gap-3">
        <PadButton action="s5" label="👊" caption="Puños" tone="!rounded-full border-4 !border-slate-300/80 bg-orange-700" onAction={onAction} />
        <PadButton action="s6" label="🦵" caption="Patadas" tone="!rounded-full border-4 !border-slate-300/80 bg-rose-800" onAction={onAction} />
        <div data-e className="rounded-full opacity-60">
          <PadButton action="trans" label="E" caption="Transformar" tone="!rounded-full border-4 !border-slate-300/80 bg-purple-700" onAction={onAction} />
        </div>
        <div data-f className="rounded-full">
          <PadButton action="sup" label="F" caption="Súper" tone="!rounded-full border-4 !border-slate-300/80 bg-cyan-600" onAction={onAction} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <PadButton action="a" label="A" caption="Directo" tone="!rounded-full border-4 !border-slate-300/80 bg-blue-600" onAction={onAction} />
        <PadButton action="b" label="B" caption="Patada" tone="!rounded-full border-4 !border-slate-300/80 bg-red-600" onAction={onAction} />
        <PadButton action="c" label="C" caption="Gancho" tone="!rounded-full border-4 !border-slate-300/80 bg-amber-500" onAction={onAction} />
        <PadButton action="d" label="D" caption="Alta" tone="!rounded-full border-4 !border-slate-300/80 bg-green-600" onAction={onAction} />
      </div>
    </div>
  );
}
