import { useState } from "react";
import type { ReactNode } from "react";
import sheet from "../game/fighters_original.webp";
import duoSheet from "../game/duo_sprites.png";
import { CHARACTERS } from "../game/characters";
import type { CharacterDef } from "../game/characters";
import { DIFFICULTIES, STAGES, TEAM_SIZE } from "../game/types";
import type { Difficulty, Mode, StageDef } from "../game/types";

export interface Setup {
  mode: Mode;
  team1: CharacterDef[];
  team2: CharacterDef[];
  stage: StageDef;
  difficulty: Difficulty;
}

interface SelectScreenProps {
  mode: Mode;
  onBack: () => void;
  onStart: (setup: Setup) => void;
}

const MODE_TITLES: Record<Mode, string> = {
  torneo: "Torneo",
  duelo: "Duelo rápido",
  versus: "2 jugadores",
  supervivencia: "Supervivencia",
  entrenamiento: "Entrenamiento",
};

/** Retrato recortado de la lámina (10 x 3). El nº 7 usa el dibujo del juego. */
function Card({ char, index }: { char: CharacterDef; index: number }) {
  const pilot = index < 2;
  const cell = index === 0 ? 0 : index === 1 ? 8 : index === 6 ? 12 : index;
  const filter = index === 6 ? "hue-rotate(-35deg) saturate(1.3)" : undefined;
  const image = pilot ? duoSheet : sheet;
  const size = pilot ? "400px 421px" : "1000px 450px";
  const position = pilot
    ? `${-(cell % 4) * 100}px ${-Math.floor(cell / 4) * 105}px`
    : `${-(cell % 10) * 100}px ${-Math.floor(cell / 10) * 150}px`;
  return (
    <div className="rounded-lg" style={{ background: `radial-gradient(circle at 50% 35%, ${char.palette.glow}66, transparent 70%)` }}>
      <div
        className="h-[150px] w-[100px] shrink-0"
        style={{ backgroundImage: `url(${image})`, backgroundSize: size, backgroundPosition: position, backgroundRepeat: "no-repeat", filter }}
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

function TeamPicker({
  title,
  picks,
  onToggle,
  max = TEAM_SIZE,
}: {
  title: string;
  picks: number[];
  onToggle: (i: number) => void;
  max?: number;
}) {
  return (
    <Section title={`${title} (${picks.length}/${max})`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {CHARACTERS.map((c, i) => {
          const order = picks.indexOf(i);
          const selected = order >= 0;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onToggle(i)}
              className={`relative rounded-2xl border p-2 text-left transition ${
                selected
                  ? "border-red-600 bg-white/10 ring-2 ring-red-600"
                  : "border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10"
              }`}
            >
              {selected && (
                <span className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs font-black text-white">
                  {order + 1}
                </span>
              )}
              <div className="flex justify-center">
                <Card char={c} index={i} />
              </div>
              <div className="font-bold leading-tight">{c.name}</div>
              <div className="text-[11px] text-stone-300/80">{c.title}</div>
              <p className="mt-1 min-h-[30px] text-[10px] leading-snug text-slate-300">{c.blurb}</p>
              <div className="mt-1 space-y-1">
                <StatBar label="Velocidad" value={c.speed} />
                <StatBar label="Poder" value={c.power} />
              </div>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

export default function SelectScreen({ mode, onBack, onStart }: SelectScreenProps) {
  const [team1, setTeam1] = useState<number[]>([]);
  const [team2, setTeam2] = useState<number[]>([]);
  const [stage, setStage] = useState(0);
  const [diff, setDiff] = useState(1);

  const isVersus = mode === "versus";
  const isDuel = mode === "duelo";
  const isTorneo = mode === "torneo";
  const isSurvival = mode === "supervivencia";
  const isTraining = mode === "entrenamiento";
  const teamMax = isTraining ? 1 : TEAM_SIZE;
  const ready = team1.length === teamMax && (!isVersus || team2.length === TEAM_SIZE);
  const startLabel = isTorneo
    ? "Empezar torneo"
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
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-black via-zinc-950 to-neutral-900 px-4 py-8 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold transition hover:bg-white/10"
          >
            ← Volver
          </button>
          <h1 className="text-2xl font-black text-stone-200 sm:text-3xl">{MODE_TITLES[mode]}</h1>
          <span className="w-20" />
        </div>

        <p className="mt-4 text-center text-sm text-slate-300">
          {isTraining
            ? "Elige 1 luchador para practicar."
            : `Elige ${TEAM_SIZE} luchadores en orden de combate. Cada combate es 1 contra 1: el que pierde queda eliminado.`}
        </p>

        <TeamPicker
          title={isVersus ? "Equipo del Jugador 1" : "Tu equipo"}
          picks={team1}
          max={teamMax}
          onToggle={(i) => setTeam1((l) => toggleIn(l, i, teamMax))}
        />

        {isVersus && (
          <TeamPicker title="Equipo del Jugador 2" picks={team2} onToggle={(i) => setTeam2((l) => toggleIn(l, i))} />
        )}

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
