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
      className={`${BASE} ${tone} h-14 w-14 text-lg sm:h-16 sm:w-16 landscape:h-12 landscape:w-12`}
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
        className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full border border-white/40 bg-white/25 shadow-md landscape:h-14 landscape:w-14"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

export function TouchControls({ onAction, getFacing, showD4 }: TouchControlsProps) {
  const [more, setMore] = useState(false);
  // CAM y MAX equivalen a pulsar dos botones a la vez (C+D y B+C).
  const pair = (x: Action, y: Action) => (_: Action, down: boolean) => {
    onAction(x, down);
    onAction(y, down);
  };
  return (
    <div className="flex w-full items-end justify-between gap-4 px-2 pt-3 landscape:pointer-events-none landscape:pt-0 landscape:[&_button]:pointer-events-auto landscape:[&>div]:pointer-events-auto">
      <Joystick onAction={onAction} getFacing={getFacing} />
      <div className="flex flex-col items-end gap-2">
        {more && (
          <div className="grid grid-cols-6 gap-1.5">
            <PadButton action="s1" label="S1" caption="Especial" tone="bg-slate-400/20" onAction={onAction} />
            <PadButton action="s2" label="S2" caption="Especial" tone="bg-slate-400/20" onAction={onAction} />
            <PadButton action="s3" label="S3" caption="Especial" tone="bg-slate-400/25" onAction={onAction} />
            <PadButton action="s4" label="S4" caption="Especial" tone="bg-slate-400/30" onAction={onAction} />
            <PadButton action="parry" label="PAR" caption="Parada" tone="bg-cyan-700/50" onAction={onAction} />
            <PadButton action="team" label="DUO" caption="Doble" tone="bg-fuchsia-800/50" onAction={onAction} />
            <PadButton action="d1" label="D1" caption="Defensa 1" tone="bg-sky-800/50" onAction={onAction} />
            <PadButton action="d2" label="D2" caption="Defensa 2" tone="bg-sky-800/50" onAction={onAction} />
            <PadButton action="d3" label="D3" caption="Defensa 3" tone="bg-sky-800/50" onAction={onAction} />
            {showD4 && <PadButton action="d4" label="D4" caption="Defensa 4" tone="bg-sky-800/50" onAction={onAction} />}
            <PadButton action="c" label="CAM" caption="Cambiar" tone="bg-amber-700/50" onAction={pair("c", "d")} />
            <PadButton action="b" label="MAX" caption="Modo MAX" tone="bg-orange-700/50" onAction={pair("b", "c")} />
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <PadButton action="a" label="A" caption="Directo" tone="bg-red-900/40" onAction={onAction} />
          <PadButton action="b" label="B" caption="Patada" tone="bg-zinc-600/40" onAction={onAction} />
          <PadButton action="c" label="C" caption="Gancho" tone="bg-red-900/50" onAction={onAction} />
          <PadButton action="d" label="D" caption="Alta" tone="bg-zinc-600/50" onAction={onAction} />
          <PadButton action="grab" label="GRB" caption="Agarre" tone="bg-white/10" onAction={onAction} />
          <PadButton action="evade" label="ESQ" caption="Esquiva" tone="bg-cyan-900/40" onAction={onAction} />
          <PadButton action="sup" label="SUP" caption="Súper" tone="bg-red-700/50" onAction={onAction} />
          <PadButton action="assist" label="AS" caption="Asistir" tone="bg-emerald-700/50" onAction={onAction} />
          <button
            type="button"
            aria-label="Más botones"
            className={`${BASE} h-14 w-14 text-lg sm:h-16 sm:w-16 landscape:h-12 landscape:w-12 ${more ? "bg-white/30" : ""}`}
            style={{ touchAction: "none" }}
            onClick={() => setMore((v) => !v)}
          >
            {more ? "✕" : "⋯"}
          </button>
        </div>
      </div>
    </div>
  );
}
