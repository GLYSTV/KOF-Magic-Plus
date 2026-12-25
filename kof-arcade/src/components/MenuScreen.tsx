import { useState } from "react";
import type { Mode } from "../game/types";
import type { ChampionshipStats } from "../game/championship";
import { getFighterStandings, getUnlockedSecretBosses } from "../game/championship";

interface MenuScreenProps {
  onSelect: (mode: Mode) => void;
  onLan: () => void;
  championshipStats: ChampionshipStats;
}

const OPTIONS: Array<{ mode: Mode; title: string; subtitle: string; primary?: boolean }> = [
  { mode: "eliminatorias", title: "Eliminatorias", subtitle: "Cuadro de 8 o 16 equipos · 3 o 4 rondas", primary: true },
  { mode: "jefes", title: "Jefes secretos", subtitle: "Desafíos independientes contra jefes desbloqueados" },
  {
    mode: "torneo",
    title: "Torneo Arcade",
    subtitle: "Vence a 3 equipos CPU y al jefe final Abaddón",
    primary: true,
  },
  { mode: "supervivencia", title: "Supervivencia", subtitle: "Rivales sin fin, cada uno más duro. ¿Hasta dónde llegas?" },
  { mode: "duelo", title: "Duelo 2 contra 2", subtitle: "Dos luchadores por equipo con relevos tácticos" },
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
    <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-stone-300">{children}</kbd>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="my-auto max-w-xl rounded-2xl border border-white/10 bg-zinc-950 p-6 text-left shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-2xl font-black text-stone-200">Cómo jugar</h2>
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
            <b>Asistencia:</b> <Keys>R</Keys> (consume 25 de poder; recarga 6 s) · <b>Pausa:</b> <Keys>P</Keys> o <Keys>Esc</Keys>
          </li>
        </ul>
        <p className="mt-4 text-sm text-slate-400">
          La barra de poder se llena al atacar, bloquear y recibir golpes. En móvil usa los botones de la pantalla.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-gradient-to-b from-red-700 to-red-900 py-3 font-bold text-white"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}

export default function MenuScreen({ onSelect, onLan, championshipStats }: MenuScreenProps) {
  const [showHelp, setShowHelp] = useState(false);
  const [showRankings, setShowRankings] = useState(false);
  const standings = getFighterStandings(championshipStats);
  const secretBosses = getUnlockedSecretBosses(championshipStats);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-black via-zinc-950 to-neutral-900 text-white">
      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full opacity-60"
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {TOWERS.map((t) => (
          <rect key={t.x} x={t.x} y={200 - t.h} width="70" height={t.h} fill="#0b0b10" />
        ))}
      </svg>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-12 text-center">
        <CrownIcon className="h-16 w-16 text-stone-200 drop-shadow-lg" />
        <h1 className="mt-4 bg-gradient-to-b from-stone-100 via-stone-300 to-stone-500 bg-clip-text text-5xl font-black tracking-tight text-transparent sm:text-7xl">
          KOF MAGIC PLUS
        </h1>
        <p className="mt-3 max-w-md text-slate-300">
          The King of Fighters · Edición Arcade. Lucha por equipos con asistencias, combos, agarres, especiales y ataques desesperados.
        </p>

        <div className="mt-10 grid w-full max-w-md gap-3 sm:grid-cols-1">
          <button type="button" onClick={onLan} className="rounded-2xl border border-cyan-300/40 bg-cyan-700/30 px-5 py-4 text-left transition hover:scale-[1.02]">
            <span className="block text-lg font-black">Multijugador Wi-Fi</span>
            <span className="block text-xs text-cyan-100">Dos teléfonos en la misma red · sin Internet</span>
          </button>
          {OPTIONS.map((o) => (
            <button
              key={o.mode}
              type="button"
              onClick={() => onSelect(o.mode)}
              className={`rounded-2xl px-5 py-4 text-left transition hover:scale-[1.02] ${
                o.primary
                  ? "bg-gradient-to-b from-red-700 to-red-900 text-white shadow-xl shadow-red-900/40"
                  : "border border-white/15 bg-white/5 hover:bg-white/10"
              }`}
            >
              <span className="block text-lg font-black">{o.title}</span>
              <span className={`block text-xs ${o.primary ? "text-red-100" : "text-slate-300"}`}>{o.subtitle}</span>
            </button>
          ))}
          <button type="button" onClick={() => setShowRankings(true)} className="rounded-2xl border border-amber-300/30 bg-amber-300/10 px-5 py-3 text-left font-bold text-amber-100 transition hover:bg-amber-300/20">
            Clasificación, récords y campeones <span className="block text-xs font-normal text-amber-100/70">Tabla de los 27 luchadores · títulos · jefes secretos</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="rounded-2xl border border-white/15 px-5 py-3 font-semibold text-slate-200 transition hover:bg-white/10"
          >
            Cómo jugar
          </button>
        </div>
      </div>

      {showRankings && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/90 p-3 backdrop-blur-sm sm:p-6">
          <div className="mx-auto my-4 max-w-3xl rounded-2xl border border-amber-300/25 bg-zinc-950 p-4 text-left sm:p-6">
            <div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-black text-amber-200">SALÓN DE CAMPEONES</h2><button onClick={()=>setShowRankings(false)} className="rounded-lg bg-white/10 px-3 py-2 text-sm">Cerrar</button></div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[['Puntos',championshipStats.points],['Victorias',championshipStats.wins],['Derrotas',championshipStats.losses],['Títulos',championshipStats.titles]].map(([label,value])=><div key={String(label)} className="rounded-xl bg-white/5 p-3"><div className="text-2xl font-black text-amber-200">{value}</div><div className="text-xs uppercase text-slate-400">{label}</div></div>)}
            </div>
            <h3 className="mt-6 font-black text-white">Clasificación individual · 27 luchadores</h3>
            <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-white/10">
              <table className="w-full text-sm"><thead className="sticky top-0 bg-zinc-900 text-xs uppercase text-slate-400"><tr><th className="p-2 text-left"># / Luchador</th><th className="p-2">V</th><th className="p-2">D</th><th className="p-2">Pts</th></tr></thead><tbody>{standings.map((f,i)=><tr key={f.id} className="border-t border-white/5"><td className="p-2"><b className="mr-2 text-amber-300">{i+1}.</b>{f.name}</td><td className="p-2 text-center text-emerald-300">{f.wins}</td><td className="p-2 text-center text-rose-300">{f.losses}</td><td className="p-2 text-center font-bold">{f.points}</td></tr>)}</tbody></table>
            </div>
            <h3 className="mt-6 font-black text-white">Jefes secretos y recompensas</h3>
            <p className="mt-1 text-xs text-slate-400">Desbloqueo registrado en este dispositivo según tus resultados.</p>
            <div className="mt-2 space-y-2">{[['Abaddón Ascendido','Gana 10 combates en el campeonato'],['Señor del Abismo Eterno','Consigue 3 títulos de campeón']].map(([name,rule])=>{const unlocked=secretBosses.includes(name);return <div key={name} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3"><div><b className="text-white">{name}</b><p className="text-xs text-slate-400">{rule}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${unlocked?'bg-emerald-400/15 text-emerald-300':'bg-white/10 text-slate-400'}`}>{unlocked?'DESBLOQUEADO':'BLOQUEADO'}</span></div>})}</div>
            <h3 className="mt-6 font-black text-white">Historial de campeones</h3>
            {championshipStats.champions.length===0?<p className="mt-2 rounded-xl bg-white/5 p-3 text-sm text-slate-400">Aún no hay campeones registrados. Gana el torneo y tu equipo aparecerá aquí.</p>:<ol className="mt-2 max-h-40 space-y-2 overflow-auto">{championshipStats.champions.map((c,i)=><li key={`${c.date}-${i}`} className="rounded-xl bg-white/5 p-3"><b className="text-amber-200">#{championshipStats.champions.length-i} · {c.title}</b><p className="text-sm text-white">{c.team.join(' · ')}</p><p className="text-xs text-slate-400">{new Date(c.date).toLocaleDateString()}</p></li>)}</ol>}
            <p className="mt-4 text-[11px] text-slate-500">Los récords se guardan localmente en este dispositivo. El formato conserva las estadísticas anteriores de la fase 24.</p>
          </div>
        </div>
      )}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}
