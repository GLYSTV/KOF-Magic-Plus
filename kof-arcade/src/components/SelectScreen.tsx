import { useState } from "react";
import type { ReactNode } from "react";
import sheet from "../game/body_sheet.webp";
import duoSheet from "../game/duo_sprites.png";
import hideoPortrait from "../game/hideo_portrait.webp";
import arqueroPortrait from "../game/arquero_portrait.webp";
import { CHARACTERS, SECRET_BOSSES } from "../game/characters";
import type { CharacterDef } from "../game/characters";
import { DIFFICULTIES, STAGES, TEAM_SIZE } from "../game/types";
import type { Difficulty, Mode, StageDef } from "../game/types";

export interface Setup {
  mode: Mode;
  team1: CharacterDef[];
  team2: CharacterDef[];
  stage: StageDef;
  difficulty: Difficulty;
  bracketSize?: 8 | 16;
  secretBossId?: string;
}

interface SelectScreenProps {
  mode: Mode;
  onBack: () => void;
  onStart: (setup: Setup) => void;
  unlockedSecretBosses?: string[];
}

const MODE_TITLES: Record<Mode, string> = {
  torneo: "Torneo",
  eliminatorias: "Eliminatorias",
  jefes: "Jefes secretos",
  duelo: "Duelo rápido",
  versus: "2 jugadores",
  supervivencia: "Supervivencia",
  entrenamiento: "Entrenamiento",
};

import f9Portrait from "../game/f9_portrait.webp";
import f24Portrait from "../game/f24_portrait.webp";
import f11Portrait from "../game/f11_portrait.webp";
import f13Portrait from "../game/f13_portrait.webp";
import f14Portrait from "../game/f14_portrait.webp";
import f29Portrait from "../game/f29_portrait.webp";
import f28Portrait from "../game/f28_portrait.webp";
import f27Portrait from "../game/f27_portrait.webp";
import f26Portrait from "../game/f26_portrait.webp";
import f25Portrait from "../game/f25_portrait.webp";
import f23Portrait from "../game/f23_portrait.webp";
import f22Portrait from "../game/f22_portrait.webp";
import f21Portrait from "../game/f21_portrait.webp";
import f20Portrait from "../game/f20_portrait.webp";
import f19Portrait from "../game/f19_portrait.webp";
import f17Portrait from "../game/f17_portrait.webp";
import f16Portrait from "../game/f16_portrait.webp";

import f8Portrait from "../game/f8_portrait.webp";
import f10Portrait from "../game/f10_portrait.webp";
import f6Portrait from "../game/f6_portrait.webp";
import f18Portrait from "../game/f18_portrait.webp";
import f3Portrait from "../game/f3_portrait.webp";

import f1Portrait from "../game/f1_portrait.webp";
import f2Portrait from "../game/f2_portrait.webp";
import f4Portrait from "../game/f4_portrait.webp";
import f5Portrait from "../game/f5_portrait.webp";
import f7Portrait from "../game/f7_portrait.webp";
import f30Portrait from "../game/f30_portrait.webp";

const ART: Record<string, string> = { f1: f1Portrait, f2: f2Portrait, f4: f4Portrait, f5: f5Portrait, f7: f7Portrait, f30: f30Portrait, f8: f8Portrait, f10: f10Portrait, f6: f6Portrait, f18: f18Portrait, f3: f3Portrait, f12: hideoPortrait, f15: arqueroPortrait, f9: f9Portrait, f24: f24Portrait, f11: f11Portrait, f13: f13Portrait, f14: f14Portrait, f29: f29Portrait, f28: f28Portrait, f27: f27Portrait, f26: f26Portrait, f25: f25Portrait, f23: f23Portrait, f22: f22Portrait, f21: f21Portrait, f20: f20Portrait, f19: f19Portrait, f17: f17Portrait, f16: f16Portrait };

/** Retrato recortado de la lámina (10 x 3). El nº 7 usa el dibujo del juego. */
function Card({ char, index }: { char: CharacterDef; index: number }) {
  const pilot = index < 2;
  const cell = index === 0 ? 0 : index === 1 ? 8 : index;
  const filter = undefined;
  const image = pilot ? duoSheet : sheet;
  const size = pilot ? "400px 421px" : "1000px 450px";
  const position = pilot
    ? `${-(cell % 4) * 100}px ${-Math.floor(cell / 4) * 105}px`
    : `${-(cell % 10) * 100}px ${-Math.floor(cell / 10) * 150}px`;
  return (
    <div className="rounded-lg" style={{ background: `radial-gradient(circle at 50% 35%, ${char.palette.glow}66, transparent 70%)` }}>
      <div
        className="h-[150px] w-[100px] shrink-0"
        style={{ backgroundImage: `url(${ART[char.id] ?? image})`, backgroundSize: ART[char.id] ? "cover" : size, backgroundPosition: ART[char.id] ? "center" : position, backgroundRepeat: "no-repeat", filter }}
      />
    </div>
  );
}

function StatBar({ label, value }: { label: string; value: number }) {
  const pct = Math.max(10, Math.min(100, Math.round(((value - 0.8) / 0.5) * 100)));
  return (
    <div>
      <span className="text-[10px] uppercase tracking-wide text-slate-400">{label}</span>
      <div className="mt-0.5 h-1.5 rounded-full bg-slate-700">
        <div className="h-1.5 rounded-full bg-gradient-to-r from-red-600 to-red-900" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-300">{title}</h2>
      {children}
    </section>
  );
}

function toggleIn(list: number[], index: number, max = TEAM_SIZE): number[] {
  if (list.includes(index)) return list.filter((i) => i !== index);
  if (max === 1) return [index];
  if (list.length >= max) return list;
  return [...list, index];
}

function thumbStyle(index: number) {
  const pilot = index < 2;
  const cell = index === 0 ? 0 : index === 1 ? 8 : index;
  const art = ART[CHARACTERS[index].id];
  if (art) return { backgroundImage: `url(${art})`, backgroundSize: "cover", backgroundPosition: "center" };
  if (pilot) return { backgroundImage: `url(${duoSheet})`, backgroundSize: "400% 400%", backgroundPosition: `${(cell % 4) / 3 * 100}% ${Math.floor(cell / 4) / 3 * 100}%` };
  return { backgroundImage: `url(${sheet})`, backgroundSize: "1000% 300%", backgroundPosition: `${(cell % 10) / 9 * 100}% ${Math.floor(cell / 10) / 2 * 100}%` };
}

function Portrait({ index, side }: { index: number | null; side: 1 | 2 }) {
  const col = side === 1 ? "#dc2626" : "#2563eb";
  const char = index === null ? null : CHARACTERS[index];
  return (
    <div className="relative h-[250px] overflow-hidden rounded-md border border-white/10" style={{ background: `radial-gradient(ellipse at 50% 100%, ${col}88, transparent 70%), linear-gradient(#050509, #0b0b14)` }}>
      <span className="absolute left-2 top-1 text-[10px] font-black tracking-[0.3em]" style={{ color: col }}>{side === 1 ? "JUGADOR 1" : "JUGADOR 2"}</span>
      {char && ART[char.id] ? (
        <div className="absolute bottom-0 left-1/2 h-[248px] w-[165px] -translate-x-1/2 bg-cover bg-center" style={{ backgroundImage: `url(${ART[char.id]})` }} />
      ) : char && index !== null ? (
        <div className="absolute bottom-0 left-1/2 origin-bottom -translate-x-1/2 scale-[1.65]" style={{ filter: `drop-shadow(0 0 12px ${char.palette.glow})` }}>
          <Card char={char} index={index} />
        </div>
      ) : (
        <div className="flex h-full items-center justify-center text-7xl font-black text-white/10">?</div>
      )}
    </div>
  );
}

function NameBar({ text, side }: { text: string; side: 1 | 2 }) {
  return (
    <div className={`truncate px-3 py-1 text-sm font-black uppercase tracking-widest text-white ${side === 1 ? "bg-gradient-to-r from-red-800 to-transparent" : "bg-gradient-to-l from-blue-800 to-transparent text-right"}`}>{text}</div>
  );
}

function KofSelect({ team1, team2, versus, max, onPick, onRemove }: {
  team1: number[]; team2: number[]; versus: boolean; max: number;
  onPick: (i: number) => void; onRemove: (player: 1 | 2, i: number) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const active: 1 | 2 = versus && team1.length >= max ? 2 : 1;
  const last1 = team1.length ? team1[team1.length - 1] : null;
  const last2 = team2.length ? team2[team2.length - 1] : null;
  const left = active === 1 ? (hover ?? last1) : last1;
  const right = versus ? (active === 2 ? (hover ?? last2) : last2) : null;
  const shown = hover ?? (active === 1 ? last1 : last2);
  const slots = (team: number[], player: 1 | 2) => (
    <div className="space-y-1">
      {Array.from({ length: max }, (_, k) => (
        <button key={k} type="button" disabled={team[k] === undefined} onClick={() => onRemove(player, team[k])}
          className={`block w-full truncate border-y px-1 py-0.5 text-[10px] font-bold uppercase ${team[k] === undefined ? "border-white/10 text-white/20" : player === 1 ? "border-red-500/60 bg-red-900/40 text-white" : "border-blue-500/60 bg-blue-900/40 text-white"}`}>
          {team[k] === undefined ? `${k + 1}` : CHARACTERS[team[k]].name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="mt-4 rounded-xl border border-red-900/60 bg-black/60 p-2 shadow-[0_0_40px_#7f1d1d55]">
      <div className="grid grid-cols-[1fr_92px_1fr] items-stretch gap-2 sm:grid-cols-[1fr_160px_1fr]">
        <Portrait index={left} side={1} />
        <div className="flex flex-col justify-center gap-4">
          {slots(team1, 1)}
          <div className="text-center text-2xl font-black text-white/80">VS</div>
          {versus ? slots(team2, 2) : <div className="text-center text-[10px] font-bold tracking-widest text-blue-300">CPU</div>}
        </div>
        <Portrait index={right} side={2} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <NameBar side={1} text={left !== null ? CHARACTERS[left].name : "—"} />
        <NameBar side={2} text={right !== null ? CHARACTERS[right].name : versus ? "—" : "CPU"} />
      </div>
      <p className="mt-1 min-h-[28px] px-1 text-center text-[11px] text-slate-300">
        {shown !== null ? `${CHARACTERS[shown].title} · ${CHARACTERS[shown].blurb}` : "Toca un luchador para elegirlo"}
      </p>
      <div className="mt-1 grid grid-cols-6 gap-1 sm:grid-cols-10">
        {CHARACTERS.map((c, i) => {
          const o1 = team1.indexOf(i), o2 = team2.indexOf(i);
          const ring = o1 >= 0 ? "ring-2 ring-orange-400" : o2 >= 0 ? "ring-2 ring-blue-400" : hover === i ? "ring-2 ring-white" : "ring-1 ring-white/10";
          return (
            <button key={c.id} type="button" title={c.name} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onPick(i)}
              className={`relative aspect-[2/3] overflow-hidden rounded-sm bg-zinc-900 ${ring} ${o1 >= 0 || o2 >= 0 ? "" : "opacity-85"}`}
              style={thumbStyle(i)}>
              {(o1 >= 0 || o2 >= 0) && (
                <span className={`absolute left-0 top-0 px-1 text-[10px] font-black text-white ${o1 >= 0 ? "bg-orange-500" : "bg-blue-500"}`}>{o1 >= 0 ? `1P·${o1 + 1}` : `2P·${o2 + 1}`}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function SelectScreen({ mode, onBack, onStart, unlockedSecretBosses = [] }: SelectScreenProps) {
  const [team1, setTeam1] = useState<number[]>([]);
  const [team2, setTeam2] = useState<number[]>([]);
  const [stage, setStage] = useState(0);
  const [diff, setDiff] = useState(1);
  const [bracketSize, setBracketSize] = useState<8 | 16>(8);
  const [secretBossId, setSecretBossId] = useState("");

  const isVersus = mode === "versus";
  const isDuel = mode === "duelo";
  const isTorneo = mode === "torneo";
  const isBracket = mode === "eliminatorias";
  const isSecretBoss = mode === "jefes";
  const availableBosses = SECRET_BOSSES.filter((b) => unlockedSecretBosses.includes(b.name));
  const isSurvival = mode === "supervivencia";
  const isTraining = mode === "entrenamiento";
  const teamMax = isTraining ? 1 : TEAM_SIZE;
  const ready = team1.length === teamMax && (!isVersus || team2.length === TEAM_SIZE) && (!isSecretBoss || availableBosses.some((b) => b.id === secretBossId));
  const startLabel = isTorneo
    ? "Empezar torneo"
    : isBracket
      ? `Empezar eliminatorias (${bracketSize} equipos)`
      : isSecretBoss
        ? "Enfrentar jefe secreto"
    : isVersus
      ? "¡Que empiece el duelo!"
      : isSurvival
        ? "¡A sobrevivir!"
        : isTraining
          ? "Entrenar"
          : "¡Pelear!";

  const handleStart = () => {
    if (!ready) return;
    onStart({
      mode,
      team1: team1.map((i) => CHARACTERS[i]),
      team2: isVersus ? team2.map((i) => CHARACTERS[i]) : [],
      stage: STAGES[stage],
      difficulty: DIFFICULTIES[diff],
      bracketSize: isBracket ? bracketSize : undefined,
      secretBossId: isSecretBoss ? secretBossId : undefined,
    });
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#3b0a0a,#050505_60%)] px-3 py-6 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold transition hover:bg-white/10"
          >
            ← Volver
          </button>
          <h1 className="text-xl font-black uppercase tracking-[0.35em] text-stone-200 sm:text-2xl">{MODE_TITLES[mode]}</h1>
          <span className="w-20" />
        </div>

        {isBracket && <div className="mt-6 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => setBracketSize(8)} className={`rounded-xl border px-5 py-3 font-bold ${bracketSize===8?"border-amber-300 bg-amber-300/20 text-amber-100":"border-white/20 bg-white/5"}`}>8 equipos · 3 rondas</button><button type="button" onClick={() => setBracketSize(16)} className={`rounded-xl border px-5 py-3 font-bold ${bracketSize===16?"border-amber-300 bg-amber-300/20 text-amber-100":"border-white/20 bg-white/5"}`}>16 equipos · 4 rondas</button></div>}
        {isBracket && <div className="mx-auto mt-5 w-full max-w-5xl overflow-x-auto rounded-2xl border border-amber-300/20 bg-black/30 p-3"><h2 className="mb-3 text-left text-xs font-black uppercase tracking-widest text-amber-200">Vista previa del cuadro · {bracketSize} equipos</h2><div className="flex min-w-[680px] items-stretch gap-3">{Array.from({length: Math.log2(bracketSize)},(_,round)=>{const count=bracketSize/(2**(round+1));const labels=round===0?Array.from({length:count},(_,i)=>`Equipo ${i*2+1} vs ${i*2+2}`):Array.from({length:count},(_,i)=>`Ganador ${i*2+1} / ${i*2+2}`);return <div key={round} className="flex min-w-[145px] flex-1 flex-col justify-around gap-2"><p className="text-center text-[10px] font-bold uppercase text-slate-400">{["Primera ronda","Cuartos","Semifinales","Final"][Math.log2(bracketSize)===3?round+1:round]??`Ronda ${round+1}`}</p>{labels.map((label,i)=><div key={i} className="rounded-lg border border-white/10 bg-white/5 p-2 text-center text-[10px] text-slate-200">{label}</div>)}</div>})}</div><p className="mt-2 text-left text-[10px] text-slate-500">Vista del avance por rondas. En cada victoria avanzas hasta la final.</p></div>}
        {isSecretBoss && <Section title="Elige el jefe desbloqueado"><div className="grid gap-3 sm:grid-cols-2">{availableBosses.map((boss)=><button key={boss.id} type="button" onClick={()=>setSecretBossId(boss.id)} className={`rounded-xl border p-4 text-left ${secretBossId===boss.id?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/15 bg-white/5"}`}><b>{boss.name}</b><p className="text-xs text-slate-300">{boss.title} · {boss.blurb}</p><p className="mt-1 text-xs text-fuchsia-200">Vida: {boss.maxHp} · Poder: {boss.power}</p></button>)}</div>{availableBosses.length===0&&<p className="rounded-xl bg-white/5 p-3 text-sm text-slate-300">Todavía no has desbloqueado jefes secretos. Gana 10 combates para desbloquear Abaddón Ascendido o consigue 3 títulos para desbloquear al Señor del Abismo Eterno.</p>}</Section>}
        <p className="mt-4 text-center text-sm text-slate-300">
          {isTraining
            ? "Elige 1 luchador para practicar."
            : `Elige ${TEAM_SIZE} luchadores en orden de combate. Cada combate es 1 contra 1: el que pierde queda eliminado.`}
        </p>

        <KofSelect
          team1={team1}
          team2={team2}
          versus={isVersus}
          max={teamMax}
          onPick={(i) => {
            if (isVersus && team1.length >= teamMax) setTeam2((l) => toggleIn(l, i));
            else setTeam1((l) => toggleIn(l, i, teamMax));
          }}
          onRemove={(p, i) => (p === 1 ? setTeam1((l) => l.filter((x) => x !== i)) : setTeam2((l) => l.filter((x) => x !== i)))}
        />

        {isTorneo && (
          <Section title="Torneo">
            <p className="text-sm text-slate-300">
              Te enfrentarás a 3 equipos CPU, uno tras otro, y al final al jefe Abaddón en el Cráter del Volcán. Cada
              equipo es más difícil que el anterior.
            </p>
          </Section>
        )}

        {!isTorneo && (
          <Section title="Escenario">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {STAGES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStage(i)}
                  className={`overflow-hidden rounded-2xl border text-left transition ${
                    stage === i ? "border-red-600 ring-2 ring-red-600" : "border-white/10 hover:border-white/30"
                  }`}
                >
                  <div
                    className="h-20 w-full"
                    style={{
                      background: `linear-gradient(to bottom, ${s.skyTop}, ${s.skyBottom} 62%, ${s.ground} 62%)`,
                    }}
                  />
                  <div className="bg-white/5 px-4 py-2 font-semibold">{s.name}</div>
                </button>
              ))}
            </div>
          </Section>
        )}

        {isSurvival && (
          <Section title="Supervivencia">
            <p className="text-sm text-slate-300">
              Cada victoria cura un poco a tu luchador y trae un rival más duro. Cada 5 victorias aparece Abaddón.
            </p>
          </Section>
        )}

        {(isDuel || isSurvival) && (
          <Section title="Dificultad de la CPU">
            <div className="flex flex-wrap gap-3">
              {DIFFICULTIES.map((d, i) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDiff(i)}
                  className={`rounded-xl border px-5 py-2 font-semibold transition ${
                    diff === i
                      ? "border-red-600 bg-red-600/20 text-stone-300"
                      : "border-white/15 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
          </Section>
        )}

        <div className="mt-10 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={handleStart}
            disabled={!ready}
            className="rounded-2xl bg-gradient-to-b from-red-700 to-red-900 px-10 py-4 text-lg font-black text-white shadow-xl shadow-red-900/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {startLabel}
          </button>
          {!ready && <p className="text-xs text-slate-400">Elige {isTraining ? 1 : TEAM_SIZE} luchador(es) para continuar.</p>}
        </div>
      </div>
    </div>
  );
}
