import { ART } from "./SelectScreen";
import type { CharacterDef } from "../game/characters";
import type { StageDef } from "../game/types";

interface Props {
  team1: CharacterDef[];
  team2: CharacterDef[];
  stage: StageDef;
  rivalLabel: string;
  onFight: () => void;
  onBack: () => void;
}

function FighterCard({ character, index, side }: { character: CharacterDef; index: number; side: "left" | "right" }) {
  return (
    <div className={`relative min-w-0 overflow-hidden rounded-xl border ${side === "left" ? "border-red-500/50 bg-red-950/30" : "border-cyan-400/40 bg-cyan-950/30"}`}>
      <div className="absolute inset-0 opacity-30" style={{ background: `radial-gradient(circle at 50% 25%, ${character.palette.glow}, transparent 68%)` }} />
      <div className="relative px-2 pb-3 pt-4 text-center">
        {ART[character.id] ? (
          <img src={ART[character.id]} alt={character.name} className="mx-auto mb-2 aspect-[2/3] w-full max-w-[120px] rounded-lg border border-white/20 object-cover shadow-lg" />
        ) : (
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-black/50 text-2xl font-black text-white shadow-lg sm:h-20 sm:w-20 sm:text-3xl">{character.name.slice(0, 1)}</div>
        )}
        <div className="text-[9px] font-black tracking-[0.2em] text-white/50">FIGHTER 0{index + 1}</div>
        <div className="mt-1 truncate text-xs font-black text-white sm:text-sm">{character.name}</div>
        <div className="mt-1 truncate text-[9px] text-slate-300 sm:text-[10px]">{character.title}</div>
      </div>
    </div>
  );
}

export default function VersusScreen({ team1, team2, stage, rivalLabel, onFight, onBack }: Props) {
  const rivalTeam = team2.length ? team2 : [];
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07080d] px-3 py-8 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_45%,rgba(185,28,28,.28),transparent_42%),radial-gradient(ellipse_at_82%_45%,rgba(8,145,178,.22),transparent_42%)]" />
      <div className="relative z-10 w-full max-w-5xl">
        <header className="text-center">
          <p className="text-[10px] font-black tracking-[.5em] text-amber-300">MAGIC BATTLE ARENA · MATCH INTRO</p>
          <h1 className="mt-2 text-5xl font-black italic tracking-tight sm:text-7xl"><span className="text-red-500">V</span><span className="text-white">S</span></h1>
          <p className="mt-1 text-xs font-bold tracking-[.25em] text-slate-400">PREPÁRATE PARA COMBATIR</p>
        </header>
        <section className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5">
          <div>
            <div className="mb-3 text-center text-[10px] font-black tracking-[.2em] text-red-300 sm:text-xs">JUGADOR 1</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{team1.map((c, i) => <FighterCard key={c.id} character={c} index={i} side="left" />)}</div>
          </div>
          <div className="text-xl font-black italic text-amber-300 sm:text-3xl">VS</div>
          <div>
            <div className="mb-3 text-center text-[10px] font-black tracking-[.2em] text-cyan-300 sm:text-xs">{rivalLabel}</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{rivalTeam.map((c, i) => <FighterCard key={c.id} character={c} index={i} side="right" />)}</div>
          </div>
        </section>
        <div className="mx-auto mt-6 max-w-xl rounded-xl border border-white/10 bg-black/50 p-3 text-center">
          <div className="text-[9px] font-black tracking-[.3em] text-slate-500">ESCENARIO SELECCIONADO</div>
          <div className="mt-1 text-sm font-black uppercase tracking-widest text-white">{stage.name}</div>
        </div>
        <div className="mt-7 flex flex-col-reverse justify-center gap-3 sm:flex-row">
          <button type="button" onClick={onBack} className="rounded-xl border border-white/20 bg-white/5 px-7 py-3 text-sm font-bold text-slate-200 hover:bg-white/10">← Volver</button>
          <button type="button" onClick={onFight} className="rounded-xl border border-red-400/60 bg-gradient-to-b from-red-600 to-red-900 px-10 py-3 text-sm font-black tracking-widest text-white shadow-xl shadow-red-950/60 transition hover:brightness-110">¡COMENZAR COMBATE! ▶</button>
        </div>
        <p className="mt-5 text-center text-[9px] font-bold tracking-[.25em] text-slate-600">MAGIC BATTLE ARENA · ANDROID READY</p>
      </div>
    </main>
  );
}
