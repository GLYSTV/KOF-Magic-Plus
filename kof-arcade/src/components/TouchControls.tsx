import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Action } from "../game/types";
import { joystickDirections } from "../game/motion";
import "./controls.css";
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
  children?: ReactNode;
  inactive?: boolean;
  bromShortcut?: boolean;
  aldricShortcut?: boolean;
}

const BASE =
  "touch-none select-none flex flex-col items-center justify-center font-black text-white transition active:scale-95 active:brightness-150";

interface PadButtonProps {
  action: Action;
  label: string;
  caption?: string;
  description?: string;
  tone?: string;
  onAction: (action: Action, down: boolean) => void;
  /** Segunda acción que se pulsa a la vez (botón MAX = B + C). */
  extra?: Action;
}

function PadButton({ action, label, caption, description, tone = "", onAction, extra }: PadButtonProps) {
  const send = (down: boolean) => { onAction(action, down); if (extra) onAction(extra, down); };
  return (
    <button
      type="button"
      aria-label={description ?? caption ?? label}
      title={description}
      className={`${BASE} tc-button ${tone}`}
      data-action={extra ? `${action}+${extra}` : action}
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
        send(true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        send(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => send(false)}
      onLostPointerCapture={() => send(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="leading-none">{label}</span>
      {caption && <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/70">{caption}</span>}
    </button>
  );
}

/** Joystick redondo: caminar, saltar, bloquear y marcar movimientos especiales. */
function Joystick({ onAction }: TouchControlsProps) {
  const base = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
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
    const radius = el.offsetWidth / 2;
    const len = Math.hypot(dx, dy);
    const d = joystickDirections(dx, dy, radius);
    const travel = radius * .60;
    if (len > travel) {
      dx = (dx / len) * travel;
      dy = (dy / len) * travel;
    }
    setKnob({ x: dx, y: dy });
    setDir("left", d.left);
    setDir("right", d.right);
    setDir("up", d.up);
    setDir("down", d.down);
  };

  const release = (e: ReactPointerEvent) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    setKnob({ x: 0, y: 0 });
    (["left", "right", "up", "down"] as const).forEach((k) => setDir(k, false));
  };

  return (
    <div
      ref={base}
      className="tc-joystick"
      aria-label="Joystick de ocho direcciones"
      style={{ touchAction: "none", WebkitTapHighlightColor: "transparent" }}
      onPointerDown={(e) => {
        e.preventDefault();
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (pointer.current === e.pointerId && e.currentTarget.hasPointerCapture(e.pointerId)) update(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {["↖","↑","↗","←","→","↙","↓","↘"].map((arrow, i) => <span key={arrow} className={`tc-direction tc-direction-${i}`}>{arrow}</span>)}
      <div
        className="tc-knob"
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

export function TouchControls({ onAction, layout = DEFAULT_LAYOUT, onMove, children, inactive = false, bromShortcut = false, aldricShortcut = false }: TouchControlsProps) {
  const edit = onMove ? " tc-editable" : "";
  const style = (group: "joy" | "pad") => ({
    transform: `translate(${layout[`${group}X`]}px, ${layout[`${group}Y`]}px) scale(${layout[`${group}Scale`]})`,
    transformOrigin: "center",
    opacity: layout.opacity,
  });
  return (
    <div className={`tc-shell${children ? " tc-with-arena" : ""}${inactive ? " tc-inactive" : ""}`}>
      <div className="tc-rail tc-left">
        <div className={`tc-joy-group${edit}`} style={style("joy")} {...dragProps("joy", layout, onMove)}>
          <Joystick onAction={onAction} />
        </div>
      </div>
      {children && <div className="tc-arena">{children}</div>}
      <div className="tc-rail tc-right">
        <div className={`tc-pad-group${edit}`} style={style("pad")} {...dragProps("pad", layout, onMove)}>
          <PadButton action="a" label="A" caption="LP · Puño" tone="tc-blue" onAction={onAction} />
          <PadButton action="b" label="B" caption="LK · Patada" tone="tc-red" onAction={onAction} />
          <PadButton action="c" label="C" caption="HP · Fuerte" tone="tc-amber" onAction={onAction} />
          <PadButton action="d" label="D" caption="HK · Fuerte" tone="tc-green" onAction={onAction} />
        </div>
      </div>
      {/* E, F y burla tienen su propia franja fuera del lienzo, incluso si el
          jugador ajusta el tamaño o arrastra el grupo de ataques. */}
      <div className="tc-special-rail">
        <div className="tc-special-group" style={{ opacity: layout.opacity, pointerEvents: onMove ? "none" : undefined }}>
          <PadButton action="trans" label="E" caption="Transformar" tone="tc-purple" onAction={onAction} />
          <PadButton action="sup" label="F" caption={aldricShortcut && bromShortcut ? "↓+F Alterno" : aldricShortcut ? "↓+F Espadas" : bromShortcut ? "Atrás / ↓ + F" : "Poder / Súper"} description={bromShortcut ? "F: Cólera Carmesí · Atrás + F: Juicio del Emperador · Abajo + F: Eclipse Carmesí" : undefined} tone="tc-cyan" onAction={onAction} />
          <PadButton action="b" extra="c" label="MAX" caption="B + C" description="Activar modo MAX (gasta 1 barra)" tone="tc-max" onAction={onAction} />
          <PadButton action="taunt" label="😊" caption="Burla" tone="tc-taunt" onAction={onAction} />
        </div>
      </div>
    </div>
  );
}
