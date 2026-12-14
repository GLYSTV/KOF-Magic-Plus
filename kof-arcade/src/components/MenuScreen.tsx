import { useState } from "react";
import type { Mode } from "../game/types";

interface MenuScreenProps {
  onSelect: (mode: Mode) => void;
}

const OPTIONS: Array<{ mode: Mode; title: string; subtitle: string; primary?: boolean }> = [
  {
    mode: "torneo",
    title: "Torneo Arcade",
    subtitle: "Vence a 3 equipos CPU y al jefe final Abaddón",
    primary: true,
  },
  { mode: "supervivencia", title: "Supervivencia", subtitle: "Rivales sin fin, cada uno más duro. ¿Hasta dónde llegas?" },
  { mode: "duelo", title: "Duelo rápido", subtitle: "Tu equipo de 3 contra la CPU" },
  { mode: "versus", title: "2 jugadores", subtitle: "Dos equipos de 3 en el mismo teclado" },
  { mode: "entrenamiento", title: "Entrenamiento", subtitle: "Practica combos y especiales con vida infinita" },
];

const TOWERS = Array.from({ length: 12 }, (_, i) => ({ x: i * 110, h: 60 + ((i * 37) % 70) }));

function CrownIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M8 46 L4 18 L20 30 L32 10 L44 30 L60 18 L56 46 Z" fill="currentColor" />
      <rect x="8" y="46" width="48" height="8" rx="2" fill="currentColor" opacity="0.8" />
      <circle cx="32" cy="36" r="3" fill="#dc2626" />
    </svg>
  );
}

function Keys({ children }: { children: string }) {
  return (
    <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-amber-200">{children}</kbd>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="my-auto max-w-xl rounded-2xl border border-white/10 bg-slate-900 p-6 text-left shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-2xl font-black text-amber-300">Cómo jugar</h2>
        <p className="mt-2 text-sm text-slate-300">
          Equipos de 3 luchadores. Cada combate es 1 contra 1: el que pierde queda eliminado y el que gana conserva su
          vida. Gana quien deje sin luchadores al equipo rival. Pausa → «Movimientos» muestra la lista de tu luchador.
        </p>
        <ul className="mt-4 space-y-2 text-sm text-slate-200">
          <li>
            <b>Mover:</b> <Keys>A</Keys> <Keys>D</Keys> (J1) · <Keys>←</Keys> <Keys>→</Keys> (J2). Doble toque = correr
          </li>
          <li>
            <b>Saltar:</b> <Keys>W</Keys> / <Keys>↑</Keys> · <b>Bloquear:</b> <Keys>S</Keys> / <Keys>↓</Keys> o atrás
          </li>
          <li>
            <b>Golpes:</b> <Keys>J</Keys> directo · <Keys>U</Keys> gancho · <Keys>K</Keys> patada · <Keys>I</Keys> patada
            alta. Agachado + golpe = ataques bajos (el barrido hay que bloquearlo agachado y tira al suelo)
          </li>
          <li>
            <b>Golpe descendente:</b> → + <Keys>U</Keys>. Hay que bloquearlo de pie: gana a quien se agacha
          </li>
          <li>
            <b>Agarre:</b> <Keys>H</Keys>, o <Keys>J</Keys>+<Keys>K</Keys> pegado al rival. No se puede bloquear
          </li>
          <li>
            <b>Combos:</b> el directo (<Keys>J</Keys>) enlaza con otros golpes al conectar, y cualquier golpe normal se
            cancela en un especial o súper. Cada golpe del combo hace menos daño
          </li>
          <li>
            <b>Especiales por comando:</b> ↓ ↘ → + golpe (cuarto de círculo), ↓ ↙ ← + golpe, → ↓ ↘ + golpe (dragón).
            Cada luchador tiene 3 especiales y un súper.
          </li>
          <li>
            <b>Especiales rápidos:</b> <Keys>L</Keys> <Keys>M</Keys> <Keys>N</Keys> (sin comando) · <b>Súper:</b> comando +
            U/I, o <Keys>O</Keys>
          </li>
          <li>
            <b>Ataque desesperado:</b> con 2 barras y poca vida (o en modo MAX): ↓↙← ↓↙← + U/I, o <Keys>O</Keys>
          </li>
          <li>
            <b>Rodar de emergencia:</b> <Keys>J</Keys>+<Keys>K</Keys> con dirección · <b>Escape en golpeo:</b> J+K con
            1 barra de poder
          </li>
          <li>
            <b>Modo MAX:</b> <Keys>K</Keys>+<Keys>U</Keys> con 1 barra llena: más daño y más velocidad un rato
          </li>
          <li>
            <b>Cambiar luchador:</b> <Keys>U</Keys>+<Keys>I</Keys> (con el luchador actual libre)
          </li>
          <li>
            <b>Pausa:</b> <Keys>P</Keys> o <Keys>Esc</Keys>
          </li>
        </ul>
        <p className="mt-4 text-sm text-slate-400">
          La barra de poder se llena al atacar, bloquear y recibir golpes. En móvil usa los botones de la pantalla.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 py-3 font-bold text-slate-900"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}

export default function MenuScreen({ onSelect }: MenuScreenProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-950 text-white">
      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full opacity-60"
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {TOWERS.map((t) => (
          <rect key={t.x} x={t.x} y={200 - t.h} width="70" height={t.h} fill="#1e1b4b" />
        ))}
      </svg>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-12 text-center">
        <CrownIcon className="h-16 w-16 text-amber-300 drop-shadow-lg" />
        <h1 className="mt-4 bg-gradient-to-b from-amber-200 via-amber-300 to-amber-500 bg-clip-text text-5xl font-black tracking-tight text-transparent sm:text-7xl">
          KOF MAGIC PLUS
        </h1>
        <p className="mt-3 max-w-md text-slate-300">
          The King of Fighters · Edición Arcade. Lucha 3 contra 3 con combos, agarres, especiales y ataques desesperados.
        </p>

        <div className="mt-10 grid w-full max-w-md gap-3 sm:grid-cols-1">
          {OPTIONS.map((o) => (
            <button
              key={o.mode}
              type="button"
              onClick={() => onSelect(o.mode)}
              className={`rounded-2xl px-5 py-4 text-left transition hover:scale-[1.02] ${
                o.primary
                  ? "bg-gradient-to-b from-amber-300 to-amber-500 text-slate-900 shadow-xl shadow-amber-500/20"
                  : "border border-white/15 bg-white/5 hover:bg-white/10"
              }`}
            >
              <span className="block text-lg font-black">{o.title}</span>
              <span className={`block text-xs ${o.primary ? "text-slate-800" : "text-slate-300"}`}>{o.subtitle}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="rounded-2xl border border-white/15 px-5 py-3 font-semibold text-slate-200 transition hover:bg-white/10"
          >
            Cómo jugar
          </button>
        </div>
      </div>

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}
