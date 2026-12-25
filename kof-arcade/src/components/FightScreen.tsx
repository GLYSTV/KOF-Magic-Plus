import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { moveList } from "../game/characters";
import { defensesOf } from "../game/defenses";
import { FightEngine } from "../game/engine";
import type { MatchConfig } from "../game/engine";
import { InputManager } from "../game/input";
import { drawScene } from "../game/render";
import { preloadSprites } from "../game/sprite";
import { ArcadeMusic, musicEnabled, saveMusicEnabled } from "../game/music";
import { drawTransBars } from "../game/render";
import { createCombatAudio } from "../game/combatAudio";
import { ArcadeSound, type Clip } from "../game/sound";
import { HEIGHT, WIDTH } from "../game/types";
import type { Action, Mode } from "../game/types";
import { TouchControls } from "./TouchControls";
import type { ChampionshipStats } from "../game/championship";
import type { LanSession } from "../net/session";

interface FightScreenProps {
  config: MatchConfig;
  mode: Mode;
  tourIndex: number;
  tourTotal: number;
  championshipStats: ChampionshipStats;
  runWins: number;
  runLosses: number;
  onTournamentResult: (playerWon: boolean, isFinalBoss: boolean, playerTeam: Array<{id:string;name:string}>, rivalTeam: Array<{id:string;name:string}>) => void;
  onRestart: () => void;
  onNext: () => void;
  onMenu: () => void;
  /** Presente solo en el combate Wi-Fi: cada teléfono controla a un jugador. */
  net?: { session: LanSession; rematchText: string; onLobby: () => void };
}

interface OverlayButton {
  label: string;
  onClick: () => void;
  primary?: boolean;
}

const STEP = 1 / 60;

const PRIMARY_BTN =
  "rounded-xl bg-gradient-to-b from-red-700 to-red-900 px-6 py-3 font-bold text-white shadow-lg transition hover:brightness-110";
const SECONDARY_BTN =
  "rounded-xl border border-white/20 bg-white/10 px-6 py-3 font-semibold text-white transition hover:bg-white/20";

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-30 overflow-y-auto overscroll-contain bg-black/70 text-center backdrop-blur-sm">
      <div className="flex min-h-full flex-col items-center justify-center gap-3 p-4">{children}</div>
    </div>
  );
}

export default function FightScreen({
  config,
  mode,
  tourIndex,
  tourTotal,
  championshipStats,
  runWins,
  runLosses,
  onTournamentResult,
  onRestart,
  onNext,
  onMenu,
  net,
}: FightScreenProps) {
  const me: 0 | 1 = net?.session.role ?? 0;
  const lockstep = net?.session.lockstep ?? null;
  const [netNotice, setNetNotice] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FightEngine | null>(null);
  const inputRef = useRef<InputManager | null>(null);
  const [paused, setPaused] = useState(false);
  const [musicOn, setMusicOn] = useState(musicEnabled);
  const musicRef = useRef<ArcadeMusic | null>(null);
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const tournamentRecorded = useRef(false);
  const [wins, setWins] = useState(0);
  const [showMoves, setShowMoves] = useState(false);
  const [trainingStats, setTrainingStats] = useState({ hits: 0, damage: 0, playerHp: 100, dummyHp: 100 });
  const [isTouch] = useState(
    () => typeof window !== "undefined" && (navigator.maxTouchPoints > 0 || "ontouchstart" in window),
  );

  // Game loop: fixed-step simulation, rendered on every animation frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    preloadSprites(config.teams.flat().map((c) => c.id));
    const input = new InputManager();
    const engine = new FightEngine(config, lockstep ? lockstep.input : input);
    const sound = new ArcadeSound();
    engine.onSound = (kind, characterId, strength = 0) => {
      sound.play(kind, characterId, strength);
      // Vibración solo al conectar golpes, proporcional a su fuerza.
      if ((kind === "hit" || kind === "super") && "vibrate" in navigator) navigator.vibrate([15, 30, 60][strength] ?? 15);
    };
    engine.onEvent = (ev) => {
      setWins(ev.wins);
      setWinner(ev.winner);
      if ((mode === "torneo" || mode === "eliminatorias" || mode === "jefes") && !tournamentRecorded.current) {
        tournamentRecorded.current = true;
        onTournamentResult(ev.winner === 0, mode === "torneo" && tourIndex === tourTotal - 1, config.teams[0], config.teams[1]);
      }
    };
    engine.onMagic = (kind) => sound.magic(kind);
    engineRef.current = engine;
    inputRef.current = input;
    input.attach();

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const music = new ArcadeMusic();
    musicRef.current = music;
    if (musicEnabled()) music.start();
    let announced = "";
    let lastAdvance = performance.now();
    const combat = createCombatAudio(sound);
    const frame = (now: number) => {
      // 1.3 = velocidad del juego. Súbelo para ir más rápido.
      acc += Math.min(0.1, (now - last) / 1000) * 1.3;
      last = now;
      if (lockstep) {
        // En red cada paso espera los botones del rival; si va atrasado, se pone al día.
        let steps = 0;
        while (!lockstep.desync && steps < 8 && (acc >= STEP || lockstep.backlog > lockstep.delay + 3)) {
          if (!lockstep.tick(engine, input, STEP)) {
            acc = Math.min(acc, STEP);
            break;
          }
          acc = Math.max(0, acc - STEP);
          lastAdvance = now;
          steps++;
        }
        setNetNotice(lockstep.desync ? "Las dos partidas dejaron de coincidir. Vuelve a la sala e inicia otra." : now - lastAdvance > 600 && engine.phase !== "end" ? "Esperando al otro jugador…" : "");
      } else {
        while (acc >= STEP) {
          engine.step(STEP);
          acc -= STEP;
        }
      }
      // Fanfarria cuando aparece un anuncio nuevo.
      combat(engine.fighters, now / 1000);
      const [p1, p2] = engine.fighters;
      if (engine.message !== "¡VICTORIA!" && engine.message !== "DERROTA") music.mood(p1.transTime > 0 || p2.transTime > 0 ? "trans" : p2.char.boss ? "boss" : "normal");
      if (engine.message !== announced) {
        announced = engine.message;
        const round = /^ROUND (\d+)/.exec(announced);
        const boss = announced === "¡JEFE FINAL!";
        if (round || boss) {
          const last = engine.isFinalRound() && Number(round?.[1]) > 3;
          sound.narrate(boss ? "finalfight" : last ? "finalround" : (`round${Math.min(7, Number(round![1]))}` as Clip));
        }
        else if (announced === "¡PELEA!") sound.narrate("fight");
        else if (announced.includes("K.O")) {
          const alive = p1.hp > 0 ? p1 : p2;
          sound.shout(alive.char.id, "win", 1100);
        } else if (announced === "¡PERFECTO!") sound.narrate("perfect");
        else if ((announced === "¡VICTORIA!" && me === 0) || (announced === "DERROTA" && me === 1 && engine.matchWinner === 1)) {
          sound.narrate("win");
          sound.shout(engine.fighters[me].char.id, "cheer", 2800);
          music.ending(true);
        } else if (announced === "DERROTA" || announced === "¡VICTORIA!") {
          sound.narrate("lose");
          sound.shout(engine.fighters[me].char.id, "ko", 3000);
          music.ending(false);
        }
        if (announced === "¡PELEA!") music.stinger(false);
        else if (announced.includes("K.O")) music.stinger(true);
      }
      drawScene(ctx, engine, now / 1000);
      drawTransBars(ctx, engine.fighters, now / 1000);
      const mine = engine.fighters[me];
      document.body.classList.toggle("trans-ready", mine.trans >= 100);
      document.body.classList.toggle("ult-ready", mine.transTime > 0 && mine.novaReady);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      input.detach();
      sound.dispose();
      music.dispose();
      musicRef.current = null;
      engineRef.current = null;
      inputRef.current = null;
    };
  }, [config, mode, tourIndex, tourTotal, lockstep, me]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  // La música se detiene en pausa, al terminar el combate o si se desactiva.
  useEffect(() => {
    const music = musicRef.current;
    if (!music) return;
    if (musicOn && !paused && winner === null) music.start();
    else music.stop();
  }, [musicOn, paused, winner, config, mode, tourIndex]);

  // Compact live training telemetry; sampled at 4 Hz to keep Android rendering light.
  useEffect(() => {
    if (mode !== "entrenamiento") return;
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine) return;
      setTrainingStats({
        hits: engine.comboHits[0],
        damage: Math.round(engine.comboDamage[0]),
        playerHp: Math.round(engine.fighters[0].hp),
        dummyHp: Math.round(engine.fighters[1].hp),
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [mode]);

  // Pause with Esc / P, and automatically when the window loses focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (net || (e.code !== "Escape" && e.code !== "KeyP")) return;
      if (!engineRef.current || engineRef.current.phase === "end") return;
      setShowMoves(false);
      setPaused((p) => !p);
    };
    const onBlur = () => {
      if (!net && engineRef.current && engineRef.current.phase !== "end") setPaused(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const full = (classes: string) => (isTouch ? classes : "");
  const goFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      await (screen.orientation as unknown as { lock: (o: string) => Promise<void> }).lock("landscape");
    } catch {
      /* el navegador no lo permite: basta con girar el teléfono */
    }
  };

  const handleAction = (action: Action, down: boolean) => {
    inputRef.current?.setTouch(action, down);
  };

  const p1Name = config.teams[0][0].name;
  const p2Name = config.teams[1][0].name;
  const isLast = tourIndex >= tourTotal - 1;

  let title = "";
  let subtitle = "";
  let buttons: OverlayButton[] = [];

  if (winner !== null) {
    if (mode === "supervivencia") {
      title = wins > 0 ? `¡Racha de ${wins}!` : "Derrota";
      subtitle = wins > 0 ? `Derrotaste a ${wins} rival${wins === 1 ? "" : "es"} seguidos.` : "Cayeron a la primera. ¡Inténtalo otra vez!";
      buttons = [
        { label: "Jugar de nuevo", onClick: onRestart, primary: true },
        { label: "Menú", onClick: onMenu },
      ];
    } else if (mode === "torneo" || mode === "eliminatorias") {
      if (winner === 0) {
        title = isLast ? (mode === "eliminatorias" ? "¡CAMPEÓN DE LAS ELIMINATORIAS!" : "¡Campeón del torneo!") : "¡Ronda superada!";
        subtitle = isLast ? (mode === "eliminatorias" ? "Has ganado todas las rondas del cuadro." : "Has vencido al jefe final Abaddón.") : mode === "eliminatorias" ? "Avanzas a la siguiente ronda del cuadro." : tourIndex === tourTotal - 2 ? "Solo queda el jefe final: Abaddón." : "Prepárate para el siguiente equipo.";
        buttons = isLast
          ? [{ label: "Menú principal", onClick: onMenu, primary: true }]
          : [
              { label: "Siguiente rival", onClick: onNext, primary: true },
              { label: "Menú", onClick: onMenu },
            ];
      } else {
        title = "Derrota";
        subtitle = "Tu equipo fue eliminado.";
        buttons = [
          { label: "Reintentar", onClick: onRestart, primary: true },
          { label: "Menú", onClick: onMenu },
        ];
      }
    } else if (mode === "jefes") {
      title = winner === 0 ? "¡JEFE SECRETO DERROTADO!" : "EL JEFE TE HA VENCIDO";
      subtitle = winner === 0 ? "Has superado el desafío y sumado una victoria a tu historial." : "Entrena, mejora tu equipo y vuelve a intentarlo.";
      buttons = [{ label: "Reintentar desafío", onClick: onRestart, primary: true }, { label: "Menú", onClick: onMenu }];
    } else if (net) {
      title = winner === me ? "¡Ganaste!" : "Perdiste";
      subtitle = net.rematchText;
      buttons = [
        { label: "Revancha", onClick: onRestart, primary: true },
        { label: "Cambiar equipos", onClick: net.onLobby },
        { label: "Menú", onClick: onMenu },
      ];
    } else if (mode === "versus") {
      title = winner === 0 ? "¡Gana Jugador 1!" : "¡Gana Jugador 2!";
      subtitle = "¿Quieres la revancha?";
      buttons = [
        { label: "Revancha", onClick: onRestart, primary: true },
        { label: "Menú", onClick: onMenu },
      ];
    } else {
      title = winner === 0 ? "¡Victoria!" : "Derrota";
      subtitle = winner === 0 ? `Tu equipo derrotó a ${p2Name} y compañía.` : "El equipo rival fue más fuerte.";
      buttons = [
        { label: "Revancha", onClick: onRestart, primary: true },
        { label: "Menú", onClick: onMenu },
      ];
    }
  }

  const hint =
    mode === "versus"
      ? "J1: A/D mover · W saltar · S bloquear · J/K/U/I golpes · H agarre · L/M/N/V especiales · F poder/súper · C burla · R asistencia  |  J2: ← → ↑ ↓ · 1/2/4/5 golpes · 3 agarre · 6/7/8/+ especiales · 0 súper · Enter asistencia"
      : "A/D mover · W saltar · S bloquear · J/K/U/I golpes · H agarre · L/M/N/V especiales · F poder/súper · C burla · R asistencia/rescate · T ataque doble · J+K rodar · K+U modo MAX · U+I cambiar luchador (también durante combo) · P pausa";

  const openMoves = () => {
    setPaused(true);
    setShowMoves(true);
  };
  const resume = () => {
    setShowMoves(false);
    setPaused(false);
  };
  const currentChar = engineRef.current?.fighters[me].char ?? config.teams[me][0];
  const moves = showMoves ? moveList(currentChar) : [];

  return (
    <div className={`flex min-h-screen flex-col items-center justify-center gap-4 bg-black p-1 text-white sm:p-6 ${full("landscape:fixed landscape:inset-0 landscape:z-50 landscape:h-[100dvh] landscape:min-h-0 landscape:gap-0 landscape:overflow-hidden landscape:p-0")}`}>
      <div className={`relative w-full max-w-[960px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl ${full("landscape:h-full landscape:w-full landscape:max-w-none landscape:rounded-none landscape:border-0")}`}>
        <canvas ref={canvasRef} width={WIDTH * 1.5} height={HEIGHT * 1.5} className={`block h-auto w-full ${full("landscape:h-full landscape:w-full landscape:object-fill")}`} />

        {net && winner === null && (
          <div className="pointer-events-none absolute left-1/2 top-[14%] z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white">
            {netNotice || `Tú: ${me === 0 ? "JUGADOR 1 (izquierda)" : "JUGADOR 2 (derecha)"}`}
          </div>
        )}
        {netNotice && lockstep?.desync && winner === null && net && (
          <Overlay>
            <p className="max-w-md text-lg font-bold">{netNotice}</p>
            <button type="button" className={PRIMARY_BTN} onClick={net.onLobby}>Volver a la sala</button>
          </Overlay>
        )}

        {paused && winner === null && !showMoves && (
          <Overlay>
            <h2 className="text-4xl font-black text-stone-200">Pausa</h2>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className={PRIMARY_BTN} onClick={resume}>
                Continuar
              </button>
              <button type="button" className={SECONDARY_BTN} onClick={openMoves}>
                Movimientos
              </button>
              <button type="button" className={SECONDARY_BTN} onClick={onMenu}>
                Menú
              </button>
            </div>
          </Overlay>
        )}

        {paused && winner === null && showMoves && (
          <Overlay>
            <h2 className="text-2xl font-black text-stone-200 sm:text-3xl">{currentChar.name}: movimientos</h2>
            <ul className="w-full max-w-xl space-y-1 text-left text-sm">
              {moves.map((m) => (
                <li key={m.name} className="rounded-lg bg-white/10 px-3 py-1.5">
                  <span className="font-bold text-stone-300">{m.name}</span>
                  <span className="ml-2 font-mono text-slate-100">{m.input}</span>
                  <span className="block text-[11px] text-slate-300">{m.note}</span>
                </li>
              ))}
              <li className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-slate-300">
                Agarre: H (o J+K pegado) · Golpe descendente: → + U · Barrido: ↓ + K · J enlaza combos
              </li>
            </ul>
            <button type="button" className={PRIMARY_BTN} onClick={resume}>
              Continuar
            </button>
          </Overlay>
        )}

        {winner !== null && (
          <Overlay>
            <h2 className="text-4xl font-black text-stone-200 drop-shadow sm:text-5xl">{title}</h2>
            <p className="text-slate-200">{subtitle}</p>
            <div className="flex flex-wrap justify-center gap-3">
              {buttons.map((b) => (
                <button
                  key={b.label}
                  type="button"
                  className={b.primary ? PRIMARY_BTN : SECONDARY_BTN}
                  onClick={b.onClick}
                >
                  {b.label}
                </button>
              ))}
            </div>
            {(mode === "torneo" || mode === "eliminatorias" || mode === "jefes") && (
              <div className="w-full max-w-lg rounded-2xl border border-amber-300/25 bg-zinc-950/90 p-4 text-left shadow-xl">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-black tracking-wide text-amber-200">{mode === "jefes" ? "DESAFÍO DE JEFE SECRETO" : mode === "eliminatorias" ? "CUADRO DE ELIMINATORIAS" : "CAMPEONATO ARCADE"}</h3>
                  <span className="rounded-full bg-amber-300/15 px-3 py-1 text-xs font-bold text-amber-100">RONDA {tourIndex + 1}/{tourTotal}</span>
                </div>
                {mode === "eliminatorias" && <div className="mb-3 rounded-xl border border-white/10 bg-black/30 p-3"><p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">Tu recorrido · {tourTotal === 4 ? "16" : "8"} equipos</p><div className="grid grid-cols-4 gap-1">{Array.from({length: tourTotal}, (_,i)=><div key={i} className={`rounded-lg p-2 text-center text-[10px] ${i<=tourIndex?"bg-amber-300/20 text-amber-100":"bg-white/5 text-slate-500"}`}><b className="block">{["Octavos","Cuartos","Semifinal","Final"][tourTotal===3?i+1:i] ?? `Ronda ${i+1}`}</b><span>{i<tourIndex?"SUPERADA":i===tourIndex?"EN CURSO":"PENDIENTE"}</span></div>)}</div><p className="mt-2 text-[10px] text-slate-400">Los rivales se disputan en orden hasta definir al campeón.</p></div>}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white/5 p-2"><div className="text-xl font-black text-emerald-300">{runWins}</div><div className="text-[10px] uppercase text-slate-400">Victorias</div></div>
                  <div className="rounded-lg bg-white/5 p-2"><div className="text-xl font-black text-rose-300">{runLosses}</div><div className="text-[10px] uppercase text-slate-400">Derrotas</div></div>
                  <div className="rounded-lg bg-white/5 p-2"><div className="text-xl font-black text-amber-200">{championshipStats.points}</div><div className="text-[10px] uppercase text-slate-400">Puntos históricos</div></div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-300">
                  <span>Campeonatos: <b className="text-white">{championshipStats.titles}</b></span>
                  <span>Combates: <b className="text-white">{championshipStats.played}</b></span>
                  <span>Mejor racha: <b className="text-white">{championshipStats.bestStreak}</b></span>
                  <span>Victorias históricas: <b className="text-white">{championshipStats.wins}</b></span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-200" style={{ width: `${Math.min(100, ((tourIndex + 1) / tourTotal) * 100)}%` }} /></div>
                <p className="mt-2 text-[10px] text-slate-400">La clasificación y las estadísticas se guardan en este dispositivo.</p>
              </div>
            )}
          </Overlay>
        )}
      </div>

      {mode === "entrenamiento" && winner === null && (
        <div className="flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/20 bg-zinc-900/90 px-3 py-2 text-xs sm:text-sm">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-200">
            <span><b className="text-cyan-300">COMBO</b> {trainingStats.hits} golpes</span>
            <span><b className="text-amber-300">DAÑO</b> {trainingStats.damage}</span>
            <span><b className="text-emerald-300">TU VIDA</b> {trainingStats.playerHp}</span>
            <span><b className="text-rose-300">RIVAL</b> {trainingStats.dummyHp}</span>
          </div>
          <button
            type="button"
            className="rounded-lg border border-cyan-300/40 bg-cyan-950 px-3 py-2 font-bold text-cyan-100 active:scale-95"
            onClick={() => {
              engineRef.current?.resetTraining();
              setTrainingStats({ hits: 0, damage: 0, playerHp: 100, dummyHp: 100 });
              setPaused(false);
            }}
          >
            ↻ Reiniciar práctica
          </button>
        </div>
      )}

      {isTouch && winner === null && (
        <div className="w-full max-w-[960px] landscape:absolute landscape:inset-x-0 landscape:bottom-0 landscape:z-20 landscape:max-w-none landscape:opacity-95">
          <TouchControls onAction={handleAction} showD4={config.teams[me].some((c) => defensesOf(c).length > 3)} getFacing={() => engineRef.current?.fighters[me].facing ?? 1} />
        </div>
      )}

      <div className={`flex w-full max-w-[960px] flex-wrap items-center justify-between gap-3 ${full("justify-center landscape:absolute landscape:left-1/2 landscape:top-[20%] landscape:z-10 landscape:w-max landscape:-translate-x-1/2 landscape:scale-75 landscape:opacity-45")}`}>
        <div className="flex items-center gap-2">
          <button type="button" className={SECONDARY_BTN} onClick={onMenu}>
            ← Menú
          </button>
          {winner === null && !net && (
            <button type="button" className={SECONDARY_BTN} onClick={paused ? resume : () => setPaused(true)}>
              {paused ? "Continuar" : "Pausa"}
            </button>
          )}
          {winner === null && !net && (
            <button type="button" className={SECONDARY_BTN} onClick={openMoves}>
              Movimientos
            </button>
          )}
        </div>
        <button type="button" className={SECONDARY_BTN} onClick={() => { saveMusicEnabled(!musicOn); setMusicOn(!musicOn); }}>
          {musicOn ? "♪ Música: sí" : "♪ Música: no"}
        </button>
        {isTouch && (
          <button type="button" className={SECONDARY_BTN} onClick={goFullscreen}>
            ⛶ Pantalla completa
          </button>
        )}
        <p className={`text-xs text-slate-400 ${isTouch ? "hidden" : ""}`}>
          {hint}
          <span className="ml-2 text-slate-500">
            {p1Name} · equipo de {config.teams[0].length} vs {p2Name} · equipo de {config.teams[1].length}
          </span>
        </p>
      </div>
    </div>
  );
}
