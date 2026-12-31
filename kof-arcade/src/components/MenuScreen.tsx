import release from "../../native/release.json";
import OfflinePanel from "./OfflinePanel";
import { useState } from "react";
import banner from "../assets/menu_banner.webp";
import floor from "../assets/menu_floor.webp";
import "./menu.css";
import type { Mode } from "../game/types";
import type { ChampionshipStats } from "../game/championship";
import { getFighterStandings, getUnlockedSecretBosses } from "../game/championship";

interface MenuScreenProps {
  onSelect: (mode: Mode) => void;
  onLan: () => void;
  onCodex: () => void;
  championshipStats: ChampionshipStats;
}

const ICONS: Record<string, string> = {
  lan: "M2 9a15 15 0 0 1 20 0l-2 2.4a12 12 0 0 0-16 0zM6 14a9 9 0 0 1 12 0l-2 2.4a6 6 0 0 0-8 0zM12 17.5a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z",
  eliminatorias: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 0 1 3.9 1.2L6.2 15.9A7 7 0 0 1 12 5zm0 14a7 7 0 0 1-3.9-1.2l9.7-9.7A7 7 0 0 1 12 19z",
  jefes: "M12 2l9 3v6c0 5.5-3.8 9.5-9 11-5.2-1.5-9-5.5-9-11V5zm-1 6v2.5H7v3h4V16l5-4z",
  torneo: "M6 3h12v2h4c0 4-1.8 6.5-4.6 7A6 6 0 0 1 13 15.9V18h4v3H7v-3h4v-2.1A6 6 0 0 1 6.6 12C3.8 11.5 2 9 2 5h4zm-1.8 4c.3 1.5 1 2.5 2 3A12 12 0 0 1 6 7zm13.6 3c1-.5 1.7-1.5 2-3H18a12 12 0 0 1-.2 3z",
  supervivencia: "M3 17L2 6l5.5 4L12 3l4.5 7L22 6l-1 11zM3 19h18v2H3z",
  duelo: "M7 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm10 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM5 9h5l3 6-2 1-2-3v8H7v-6l-2 6H2l3-7zm14 0h-5l-3 6 2 1 2-3v8h2v-6l2 6h3l-3-7z",
  versus: "M12 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM4.5 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm15 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM6 20c0-4 2.5-7 6-7s6 3 6 7zM0 19c0-3 2-6 6-5-1.3 1.3-2 3-2 5zm24 0c0-3-2-6-6-5 1.3 1.3 2 3 2 5z",
  entrenamiento: "M6.5 7C9 7 10.5 8.8 12 10.5 13.5 8.8 15 7 17.5 7a5 5 0 0 1 0 10c-2.500 0-4-1.800-5.500-3.500C10.500 15.200 9 17 6.500 17a5 5 0 0 1 0-10zm0 2.800a2.200 2.200 0 0 0 0 4.400c1.200 0 2.100-1 3.300-2.200-1.200-1.200-2.100-2.200-3.300-2.200zm11 0c-1.200 0-2.100 1-3.300 2.200 1.200 1.200 2.100 2.200 3.300 2.200a2.200 2.200 0 0 0 0-4.400z",
  rank: "M7 3h10v2h4c0 3.500-1.600 5.600-4.300 6A5 5 0 0 1 13 14.900V17l3 1v3H8v-3l3-1v-2.100A5 5 0 0 1 7.300 11C4.600 10.600 3 8.500 3 5h4zm5 2.500l-1 2.3-2.5.2 1.9 1.6-.6 2.4 2.2-1.3 2.2 1.3-.6-2.4 1.9-1.6-2.5-.2z",
  help: "M7 7h10a6 6 0 0 1 6 6c0 6-4 6-6 2H7c-2 4-6 4-6-2a6 6 0 0 1 6-6zm0 2v2H5v2h2v2h2v-2h2v-2H9V9zm9 1a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm3 2.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z",
};

function Item({ icon, tone, title, subtitle, onClick }: { icon: string; tone: string; title: string; subtitle?: string; onClick: () => void }) {
  return (
    <button type="button" className={`mn-btn ${tone}`} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} fill="currentColor" /></svg>
      <span>
        <b>{title}</b>
        {subtitle && <small>{subtitle}</small>}
      </span>
    </button>
  );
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
  { mode: "duelo", title: "Duelo contra CPU", subtitle: "1 vs 1, 2 vs 2 o 3 vs 3" },
  { mode: "versus", title: "2 jugadores", subtitle: "Dos equipos de 3 en el mismo teclado" },
  { mode: "entrenamiento", title: "Entrenamiento", subtitle: "Practica combos y especiales con vida infinita" },
];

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
            <b>Saltar:</b> <Keys>W</Keys> / <Keys>↑</Keys> · <b>Agacharse:</b> <Keys>S</Keys> / <Keys>↓</Keys> · <b>Guardia:</b> atrás o abajo+atrás
          </li>
          <li>
            <b>Golpes:</b> <Keys>J</Keys> directo · <Keys>U</Keys> gancho · <Keys>K</Keys> patada · <Keys>I</Keys> patada
            alta. Agachado y en el aire los cuatro botones también tienen versiones débiles y fuertes. Abajo + I = barrido.
          </li>
          <li>
            <b>Golpe descendente:</b> → + <Keys>U</Keys>. Hay que bloquearlo de pie: gana a quien se agacha
          </li>
          <li>
            <b>Agarre:</b> <Keys>H</Keys>, o → + <Keys>J</Keys>+<Keys>U</Keys> pegado al rival. No se puede bloquear
          </li>
          <li>
            <b>Combos:</b> el directo (<Keys>J</Keys>) enlaza con otros golpes al conectar, y cualquier golpe normal se
            cancela en un especial o súper. Cada golpe del combo hace menos daño
          </li>
          <li>
            <b>Especiales por comando:</b> ↓ ↘ → + golpe (cuarto de círculo), ↓ ↙ ← + golpe, → ↓ ↘ + golpe (dragón).
            Cada luchador conserva su lista propia de especiales.
          </li>
          <li>
            <b>Especiales rápidos:</b> <Keys>L</Keys> <Keys>M</Keys> <Keys>N</Keys> (sin comando) · <b>Súper:</b> comando +
            U, o <Keys>F</Keys>
          </li>
          <li>
            <b>Desesperación:</b> ↓↙← ↓↙← + J/U con 2 POW (los jefes tienen requisitos propios). En MAX: 1 POW. <Keys>F</Keys> sola hace el súper normal; abajo + <Keys>F</Keys> el Desesperado (Brom: atrás + <Keys>F</Keys>; Aldric: F dragón y abajo + F espadas).
          </li>
          <li>
            <b>MAX2:</b> modo MAX, vida al 20% o menos y 1 POW: ↓↙← ↓↙← + U+I. El modo MAX termina.
          </li>
          <li>
            <b>Rodar de emergencia:</b> <Keys>J</Keys>+<Keys>K</Keys> con dirección · <b>Escape en golpeo:</b> J+K con
            1 barra de poder
          </li>
          <li>
            <b>Modo MAX:</b> <Keys>K</Keys>+<Keys>U</Keys> con 1 POW: SDM gratis en neutral, cancelación especial y daño base reducido durante 8 s
          </li>
          <li>
            <b>Ruptura / relevo:</b> <Keys>U</Keys>+<Keys>I</Keys> para derribo; <Keys>S</Keys>+<Keys>U</Keys>+<Keys>I</Keys> para relevo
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

export default function MenuScreen({ onSelect, onLan, onCodex, championshipStats }: MenuScreenProps) {
  const [showHelp, setShowHelp] = useState(false);
  const [showRankings, setShowRankings] = useState(false);
  const standings = getFighterStandings(championshipStats);
  const secretBosses = getUnlockedSecretBosses(championshipStats);

  return (
    <div className="mn" style={{ ["--mn-floor" as string]: `url("${floor}")` }}>
      <header className="mn-head">
        <h1><img src={banner} alt="Magic Battle Arena" /></h1>
        <p><b>Edición Arcade · v{release.versionName}</b> · Lucha por equipos con asistencias, combos, agarres, especiales y ataques desesperados.</p>
      </header>
      <div className="mn-cols">
        <div className="mn-col">
          <Item icon="rank" tone="gold" title="Crónicas de la Arena" subtitle="Historia · 6 capítulos con progreso local" onClick={()=>onSelect("historia")} />
          <Item icon="lan" tone="cyan" title="Multijugador Wi-Fi" subtitle="Dos teléfonos en la misma red · sin Internet" onClick={onLan} />
          {OPTIONS.slice(0, 3).map((o) => (
            <Item key={o.mode} icon={o.mode} tone={o.primary ? "red" : "blue"} title={o.title} subtitle={o.subtitle} onClick={() => onSelect(o.mode)} />
          ))}
        </div>
        <div className="mn-col">
          {OPTIONS.slice(3).map((o) => (
            <Item key={o.mode} icon={o.mode} tone="blue" title={o.title} subtitle={o.subtitle} onClick={() => onSelect(o.mode)} />
          ))}
          <Item icon="rank" tone="gold" title="Clasificación, récords y campeones" subtitle="Tabla de los 26 luchadores · títulos · jefes secretos" onClick={() => setShowRankings(true)} />
          <Item icon="help" tone="gold" title="Galería y movimientos" subtitle="Retratos, poderes, comandos y perfiles" onClick={onCodex} />
          <Item icon="help" tone="blue" title="Cómo jugar" onClick={() => setShowHelp(true)} />
        </div>
      </div>

      <OfflinePanel/>
      {showRankings && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/90 p-3 backdrop-blur-sm sm:p-6">
          <div className="mx-auto my-4 max-w-3xl rounded-2xl border border-amber-300/25 bg-zinc-950 p-4 text-left sm:p-6">
            <div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-black text-amber-200">SALÓN DE CAMPEONES</h2><button onClick={()=>setShowRankings(false)} className="rounded-lg bg-white/10 px-3 py-2 text-sm">Cerrar</button></div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[['Puntos',championshipStats.points],['Victorias',championshipStats.wins],['Derrotas',championshipStats.losses],['Títulos arcade',championshipStats.titles],['Títulos eliminatorias',championshipStats.bracketTitles]].map(([label,value])=><div key={String(label)} className="rounded-xl bg-white/5 p-3"><div className="text-2xl font-black text-amber-200">{value}</div><div className="text-xs uppercase text-slate-400">{label}</div></div>)}
            </div>
            <h3 className="mt-6 font-black text-white">Clasificación individual · 26 luchadores</h3>
            <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-white/10">
              <table className="w-full text-sm"><thead className="sticky top-0 bg-zinc-900 text-xs uppercase text-slate-400"><tr><th className="p-2 text-left"># / Luchador</th><th className="p-2">V</th><th className="p-2">D</th><th className="p-2">Pts</th></tr></thead><tbody>{standings.map((f,i)=><tr key={f.id} className="border-t border-white/5"><td className="p-2"><b className="mr-2 text-amber-300">{i+1}.</b>{f.name}</td><td className="p-2 text-center text-emerald-300">{f.wins}</td><td className="p-2 text-center text-rose-300">{f.losses}</td><td className="p-2 text-center font-bold">{f.points}</td></tr>)}</tbody></table>
            </div>
            <h3 className="mt-6 font-black text-white">Jefes secretos y recompensas</h3>
            <p className="mt-1 text-xs text-slate-400">Desbloqueo registrado en este dispositivo según tus resultados.</p>
            <div className="mt-2 space-y-2">{[['Abaddón Ascendido','Gana 10 combates en el campeonato'],['Señor del Abismo Eterno','Consigue 3 títulos del Torneo Arcade']].map(([name,rule])=>{const unlocked=secretBosses.includes(name);return <div key={name} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3"><div><b className="text-white">{name}</b><p className="text-xs text-slate-400">{rule}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${unlocked?'bg-emerald-400/15 text-emerald-300':'bg-white/10 text-slate-400'}`}>{unlocked?'DESBLOQUEADO':'BLOQUEADO'}</span></div>})}</div>
            <h3 className="mt-6 font-black text-white">Historial de campeones</h3>
            {championshipStats.champions.length===0?<p className="mt-2 rounded-xl bg-white/5 p-3 text-sm text-slate-400">Aún no hay campeones registrados. Gana el torneo o las eliminatorias y tu equipo aparecerá aquí.</p>:<ol className="mt-2 max-h-40 space-y-2 overflow-auto">{championshipStats.champions.map((c,i)=><li key={`${c.date}-${i}`} className="rounded-xl bg-white/5 p-3"><b className="text-amber-200">#{championshipStats.champions.length-i} · {c.title}</b><p className="text-sm text-white">{c.team.join(' · ')}</p><p className="text-xs text-slate-400">{new Date(c.date).toLocaleDateString()}</p></li>)}</ol>}
            <p className="mt-4 text-[11px] text-slate-500">Los récords se guardan localmente en este dispositivo. El formato conserva las estadísticas anteriores de la fase 24.</p>
          </div>
        </div>
      )}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}
