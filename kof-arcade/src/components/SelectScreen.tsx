import BossPortrait from "./BossPortrait";
import { STAGE_IMAGES } from "../game/stage";
import logo from "../assets/logo.webp";
import "./select.css";
import { useState } from "react";
import sheet from "../game/body_sheet.webp";
import duoSheet from "../game/duo_sprites.png";
import hideoPortrait from "../game/hideo_portrait.webp";
import arqueroPortrait from "../game/arquero_portrait.webp";
import { NEW_ART } from "../game/newArt";
import { CHARACTERS, SECRET_BOSSES } from "../game/characters";
import type { CharacterDef } from "../game/characters";
import { ANIMATED_STAGES, DIFFICULTIES, STAGES, TEAM_SIZE } from "../game/types";
import type { Difficulty, Mode, StageDef } from "../game/types";

export interface Setup {
  mode: Mode;
  team1: CharacterDef[];
  team2: CharacterDef[];
  stage: StageDef;
  difficulty: Difficulty;
  bracketSize?: 8 | 16;
  duelSize?: 1 | 2 | 3;
  secretBossId?: string;
}

interface SelectScreenProps {
  mode: Mode;
  onBack: () => void;
  onStart: (setup: Setup) => void;
  unlockedSecretBosses?: string[];
}

const MODE_TITLES: Record<Mode, string> = {
  historia: "Crónicas de la Arena",
  torneo: "Torneo",
  eliminatorias: "Eliminatorias",
  jefes: "Jefes secretos",
  duelo: "Duelo rápido",
  versus: "2 jugadores",
  supervivencia: "Supervivencia",
  entrenamiento: "Entrenamiento",
};

import f25Portrait from "../game/f25_portrait.webp";
import f22Portrait from "../game/f22_portrait.webp";
import f17Portrait from "../game/f17_portrait.webp";
import f16Portrait from "../game/f16_portrait.webp";

import f18Portrait from "../game/f18_portrait.webp";

export const ART: Record<string, string> = { ...NEW_ART, f18: f18Portrait, f12: hideoPortrait, f15: arqueroPortrait, f25: f25Portrait, f22: f22Portrait, f17: f17Portrait, f16: f16Portrait };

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
      {char && index !== null ? (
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

export function KofSelect({ team1, team2, versus, max, onPick, onRemove, rivalLabel = "CPU" }: {
  team1: number[]; team2: number[]; versus: boolean; max: number; rivalLabel?: string;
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
          {versus ? slots(team2, 2) : <div className="text-center text-[10px] font-bold tracking-widest text-blue-300">{rivalLabel}</div>}
        </div>
        <Portrait index={right} side={2} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <NameBar side={1} text={left !== null ? CHARACTERS[left].name : "—"} />
        <NameBar side={2} text={right !== null ? CHARACTERS[right].name : versus ? "—" : rivalLabel} />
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
  const [classicStages, setClassicStages] = useState(false);
  const [diff, setDiff] = useState(1);
  const [duelSize,setDuelSize]=useState<1|2|3>(2);
  const [dummyId,setDummyId]=useState("");
  const [bracketSize, setBracketSize] = useState<8 | 16>(8);
  const [secretBossId, setSecretBossId] = useState("");
  const boss = SECRET_BOSSES.find((b) => b.id === secretBossId);

  const isVersus = mode === "versus";
  const isDuel = mode === "duelo";
  const isStory = mode === "historia";
  const isTorneo = mode === "torneo";
  const isBracket = mode === "eliminatorias";
  const isSecretBoss = mode === "jefes";
  const availableBosses = SECRET_BOSSES.filter((b) => unlockedSecretBosses.includes(b.name));
  const isSurvival = mode === "supervivencia";
  const isTraining = mode === "entrenamiento";
  const teamMax = isTraining ? 1 : isDuel ? duelSize : TEAM_SIZE;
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
      team2: isVersus ? team2.map((i) => CHARACTERS[i]) : isTraining ? CHARACTERS.filter(c=>c.id===dummyId) : [],
      duelSize: isDuel ? duelSize : undefined,
      stage: STAGES[stage],
      difficulty: DIFFICULTIES[diff],
      bracketSize: isBracket ? bracketSize : undefined,
      secretBossId: isSecretBoss ? secretBossId : undefined,
    });
  };

  const pick = (i: number) => {
    if (isVersus && team1.length >= teamMax) setTeam2((l) => toggleIn(l, i));
    else setTeam1((l) => toggleIn(l, i, teamMax));
  };

  const teamCards = (team: number[], player: 1 | 2, names = true) =>
    Array.from({ length: teamMax }, (_, k) => {
      const i = team[k];
      if (i === undefined) return <div key={k} className="sel-card empty">{k + 1}</div>;
      return (
        <button key={k} type="button" aria-label={`Quitar ${CHARACTERS[i].name}`} className={`sel-card p${player}`} style={{ ...thumbStyle(i), ...(ART[CHARACTERS[i].id] ? { backgroundPosition: "center 8%" } : {}) }}
          onClick={() => (player === 1 ? setTeam1 : setTeam2)((l) => l.filter((x) => x !== i))}>
          {names && <span>{CHARACTERS[i].name}</span>}
        </button>
      );
    });

  const rivalCards = (names = true) => {
    if (isVersus) return teamCards(team2, 2, names);
    const label = isSecretBoss ? (boss?.name ?? "?") : isTraining ? (CHARACTERS.find(c=>c.id===dummyId)?.name??"?") : "?";
    const count = isTraining || isSurvival || isSecretBoss ? 1 : isDuel ? duelSize : 3;
    return Array.from({ length: count }, (_, k) => <div key={k} className="sel-card p2 empty" style={isSecretBoss && boss ? { fontSize: "1em" } : undefined}>{label}</div>);
  };
  const rivalCount = isTraining || isSurvival || isSecretBoss ? " one" : "";

  return (
    <div className="sel">
      <header className="sel-head">
        <img src={logo} alt="Magic Battle Arena" />
        <h1>{MODE_TITLES[mode]}</h1>
        <p>El torneo de los campeones</p>
      </header>

      <div className="sel-versus">
        <section className="sel-panel">
          {isBracket ? (
            <>
              <h2>Configuración del torneo</h2>
              <div className="sel-fill">
                {([8, 16] as const).map((n) => (
                  <button key={n} type="button" className={`sel-opt ${bracketSize === n ? "on" : ""}`} onClick={() => setBracketSize(n)}>
                    {n} equipos<br />{n === 8 ? 3 : 4} rondas
                  </button>
                ))}
              </div>
              <p className="sel-note">Juegas los cruces de tu equipo; los demás se simulan.</p>
            </>
          ) : isDuel || isSurvival ? (
            <>
              {isDuel&&<><h2>Formato de duelo</h2><div className="sel-fill">{([1,2,3] as const).map(n=><button key={n} type="button" className={`sel-opt ${duelSize===n?"on":""}`} onClick={()=>{setDuelSize(n);setTeam1(t=>t.slice(0,n));}}>{n} vs {n}</button>)}</div></>}
              <h2>Dificultad de la CPU</h2>
              <div className="sel-fill">
                {DIFFICULTIES.map((d, i) => <button key={d.id} type="button" className={`sel-opt ${diff === i ? "on" : ""}`} onClick={() => setDiff(i)}>{d.name}</button>)}
              </div>
            </>
          ) : (
            <>
              <h2>{MODE_TITLES[mode]}</h2>
              <p className="sel-note">
                {isStory ? "Seis capítulos, con guardado entre combates." : isTorneo ? "3 equipos CPU y el jefe final Abaddón." : isSecretBoss ? "Elige el jefe abajo." : isVersus ? "Primero elige J1 y luego J2." : "Practica con vida infinita."}
              </p>
            </>
          )}
        </section>
        <section className="sel-panel" style={{ borderColor: "#ff3b30" }}>
          <h2>Jugador 1</h2>
          <div className={`sel-team${isTraining ? " one" : ""}`}>{teamCards(team1, 1)}</div>
        </section>
        <div className="vs">VS</div>
        <section className="sel-panel">
          <h2>{isVersus ? "Jugador 2" : "CPU rival"}</h2>
          {isTraining&&<select aria-label="Luchador de práctica" value={dummyId} onChange={e=>setDummyId(e.target.value)} className="w-full rounded bg-slate-950 p-2 text-xs"><option value="">Rival automático</option>{CHARACTERS.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
          <div className={`sel-team${rivalCount}`}>{rivalCards()}</div>
        </section>
      </div>

      <section className="sel-panel">
        <h2>Selección de luchadores · elige {teamMax}</h2>
        <div className="sel-roster">
          {CHARACTERS.map((c, i) => {
            const o1 = team1.indexOf(i), o2 = team2.indexOf(i);
            const art = ART[c.id];
            return (
              <button key={c.id} type="button" title={c.name} aria-label={c.name} aria-pressed={o1 >= 0 || o2 >= 0} onClick={() => pick(i)}
                className={`sel-card ${o1 >= 0 ? "p1" : o2 >= 0 ? "p2" : ""}`}
                style={{ ...thumbStyle(i), ...(art ? { backgroundSize: "175%", backgroundPosition: c.id === "f31" ? "90% 9%" : "center 9%" } : {}) }}>
                <span className="sel-name">{c.name}</span>
                {(o1 >= 0 || o2 >= 0) && <span className="tag">{[o1>=0?`1P·${o1+1}`:"",o2>=0?`2P·${o2+1}`:""].filter(Boolean).join(" / ")}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <div className="sel-bottom">
        <section className="sel-panel">
          <h2>{isTorneo || isStory ? "Recorrido" : (
            <span className="sel-stage-head">Escenarios
              <button type="button" className="sel-stage-switch" onClick={() => {
                setClassicStages(!classicStages);
                setStage(classicStages ? 0 : ANIMATED_STAGES.length);
              }}>{classicStages ? "Clásicos ▸" : "Modernos ▸"}</button>
            </span>
          )}</h2>
          {isTorneo || isStory ? (
            <p className="sel-note">Cada rival es más difícil y el escenario cambia en cada combate.</p>
          ) : (
            <>
            <div className="sel-stage-selected" aria-live="polite">{STAGES[stage].name.replace(/ · Animad[oa]s?$/,"")}</div>
            <div className="sel-stages">
              {STAGES.map((st, i) => ({ st, i })).filter(({i}) => classicStages ? i >= ANIMATED_STAGES.length : i < ANIMATED_STAGES.length).map(({st, i}) => (
                <button key={st.id} type="button" title={st.name} aria-label={st.name} aria-pressed={stage===i} onClick={() => setStage(i)} className={`sel-opt ${stage === i ? "on" : ""}`}
                  style={{ background: STAGE_IMAGES[st.id] ? `center / cover url("${STAGE_IMAGES[st.id]}")` : `linear-gradient(${st.skyTop}, ${st.skyBottom} 65%, ${st.ground} 65%)` }} />
              ))}
            </div>
            </>
          )}
        </section>

        <section className="sel-panel">
          {isBracket ? (
            <>
              <h2>Cuadro de eliminatorias</h2>
              <Bracket teams={bracketSize} />
            </>
          ) : isSecretBoss ? (
            <>
              <h2>Jefes secretos</h2>
              {availableBosses.length === 0 ? (
                <p className="sel-note">Gana 10 combates o consigue 3 títulos del Torneo Arcade para desbloquearlos.</p>
              ) : (
                <div className="sel-fill">
                  {availableBosses.map((b) => (
                    <button key={b.id} type="button" className={`sel-opt ${secretBossId === b.id ? "on" : ""}`} onClick={() => setSecretBossId(b.id)}>
                      <BossPortrait char={b} className="mx-auto mb-1 h-16 w-14 rounded object-cover"/>
                      {b.name}<br /><small>Vida {b.maxHp}</small>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <h2>Último elegido</h2>
              <p className="sel-note">
                {team1.length === 0 ? "Toca un luchador para elegirlo." : (() => { const c = CHARACTERS[(isVersus && team2.length ? team2 : team1).slice(-1)[0]]; return <><b>{c.name}</b><br />{c.title} · {c.blurb}</>; })()}
              </p>
            </>
          )}
        </section>

        <section className="sel-panel">
          <h2>Jugadores</h2>
          <div className="sel-mini">
            <div>{teamCards(team1, 1, false)}</div>
            <div>{rivalCards(false)}</div>
          </div>
        </section>
      </div>

      <div className="sel-actions">
        <button type="button" className="sel-back" onClick={onBack}>← Volver</button>
        <button type="button" className="sel-go" onClick={handleStart} disabled={!ready}>
          {ready ? `⚔ ${startLabel}` : isSecretBoss && team1.length === teamMax ? "Elige un jefe" : `Elige ${teamMax} luchador(es)${isVersus ? " por jugador" : ""}`}
        </button>
      </div>
    </div>
  );
}

/** Dibujo del cuadro: equipos a la izquierda y las rondas hasta la final. */
function Bracket({ teams }: { teams: 8 | 16 }) {
  const rounds = Math.log2(teams);
  const row = 160 / teams;
  const step = 170 / rounds;
  const y = (round: number, i: number) => row * (2 ** round) * (i + 0.5);
  return (
    <svg className="sel-bracket" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Cuadro de ${teams} equipos`}>
      {Array.from({ length: teams }, (_, i) => (
        <g key={i}>
          <rect x="0" y={y(0, i) - row * 0.42} width="68" height={row * 0.84} rx="3" fill="#0b1f6b" stroke="#3b82ff" />
          <text x="34" y={y(0, i)} textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize={row * 0.66} fontWeight="700">Equipo {i + 1}</text>
        </g>
      ))}
      {Array.from({ length: rounds }, (_, r) =>
        Array.from({ length: teams / 2 ** (r + 1) }, (_, i) => {
          const x = 68 + r * step;
          return <path key={`${r}-${i}`} fill="none" stroke="#3b82ff" strokeWidth="1.5" d={`M${x} ${y(r, i * 2)}H${x + step / 2}V${y(r, i * 2 + 1)}H${x} M${x + step / 2} ${y(r + 1, i)}H${x + step}`} />;
        }),
      )}
      <text x="278" y="66" textAnchor="middle" fontSize="42">🏆</text>
      <rect x="244" y="92" width="70" height="24" rx="5" fill="#3a2600" stroke="#ffd23c" />
      <text x="279" y="104" textAnchor="middle" dominantBaseline="central" fill="#ffd23c" fontSize="15" fontWeight="900">FINAL</text>
    </svg>
  );
}
