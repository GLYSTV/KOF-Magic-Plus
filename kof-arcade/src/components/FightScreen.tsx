import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { moveList } from "../game/characters";
import { defensesOf } from "../game/defenses";
import { FightEngine } from "../game/engine";
import type { MatchConfig } from "../game/engine";
import { InputManager } from "../game/input";
import { drawScene, drawTransBars } from "../game/render";
import { getVisualProfile, setVisualProfile, visualScale, type VisualProfile } from "../game/animeVisual";
import { getCinematicEnabled, setCinematicEnabled } from "../game/cinematicVisual";
import { getQuality, setQuality, type Quality } from "../game/quality";
import { getKingArtEnabled, setKingArtEnabled, getRosterArtEnabled, setRosterArtEnabled } from "../game/animeFighterArt";
import { isAnimatedStage, stageMotionEnabled, setStageMotionEnabled } from "../game/animatedStage";
import { prepareSprites } from "../game/sprite";
import { prepareStage, releaseStageResources } from "../game/stage";
import { createStageAmbience, getStageAudioEnabled, setStageAudioEnabled } from "../game/stageAudio";
import { ArcadeMusic, musicEnabled, saveMusicEnabled } from "../game/music";
import { getEnhancedSfxEnabled,setEnhancedSfxEnabled } from "../game/combatCues";
import { createCombatAudio } from "../game/combatAudio";
import { ArcadeSound, type Clip } from "../game/sound";
import { HEIGHT, WIDTH } from "../game/types";
import type { Action, Mode } from "../game/types";
import { TouchControls } from "./TouchControls";
import ControlsEditor from "./ControlsEditor";
import { loadLayout, saveLayout, type ControlsLayout } from "../game/controlsLayout";
import EndScreen from "./EndScreen";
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
  net?: { session: LanSession; rematchText: string; onLobby: () => void };
}

interface OverlayButton {
  label: string;
  onClick: () => void;
  primary?: boolean;
}

const STEP = 1 / 60;
const isTouchDevice = () => typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;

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

type Combo = { name: string; ids: string[]; keys: string[] };

const COMBO_GUIDES: Combo[] = [
  { name: "Fácil", ids: ["jab", "hook", "heavyKick"], keys: ["A", "C", "D"] },
  { name: "Completo", ids: ["jab", "kick", "hook", "heavyKick"], keys: ["A", "B", "C", "D"] },
  { name: "Aéreo (salta)", ids: ["airPunch", "airKick", "airHeavyKick"], keys: ["A", "B", "D"] },
  { name: "Con súper", ids: ["jab", "hook", "super"], keys: ["A", "C", "F"] },
];

function ComboGuide({ combos, index, done, onNext }: { combos: Combo[]; index: number; done: string[]; onNext: () => void }) {
  const combo = combos[index % combos.length];
  let step = 0;
  while (step < combo.ids.length && done[step] === combo.ids[step]) step++;
  return (
    <button type="button" onClick={onNext} className="order-last flex w-full items-center gap-2 text-left font-bold text-slate-200">
      <span className="text-cyan-300">{combo.name} ▸</span>
      {combo.keys.map((k, i) => (
        <span key={i} className={`rounded px-2 py-0.5 ${i < step ? "bg-emerald-500 text-black" : "bg-zinc-700"}`}>{k}</span>
      ))}
      {step === combo.ids.length && <span className="text-emerald-300">¡Logrado!</span>}
    </button>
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
  const [stageMotion, setStageMotion] = useState(stageMotionEnabled);
  const [stageAudio,setStageAudio]=useState(getStageAudioEnabled);
  const musicRef = useRef<ArcadeMusic | null>(null);
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const tournamentRecorded = useRef(false);
  const [wins, setWins] = useState(0);
  const [showMoves, setShowMoves] = useState(false);
  const [trainingStats, setTrainingStats] = useState({ hits: 0, damage: 0, playerHp: 100, dummyHp: 100 });
  const [guide, setGuide] = useState(0);
  const [ownCombo, setOwnCombo] = useState<Combo | null>(null);
  const [comboMoves, setComboMoves] = useState<string[]>([]);
  const [layout, setLayout] = useState(loadLayout);
  const [editingControls, setEditingControls] = useState(false);


  // Cambia únicamente el buffer de Canvas; las coordenadas y los controles se mantienen.
  const [visual, setVisual] = useState(getVisualProfile);
  const [kingArt, setKingArt] = useState(getKingArtEnabled);
  const [rosterArt,setRosterArt]=useState(getRosterArtEnabled);
  const [enhancedSfx,setEnhancedSfx]=useState(getEnhancedSfxEnabled);
  const [cinematic, setCinematic] = useState(getCinematicEnabled);
  const [effects, setEffects] = useState(getQuality);
  const scale = visualScale(visual, isTouchDevice());
  const changeVisual = (value: VisualProfile) => {
    setVisualProfile(value);
    setVisual(value);
  };

  const changeLayout = (next: ControlsLayout) => {
    setLayout(next);
    saveLayout(next);
  };
  const [isTouch] = useState(
    () => typeof window !== "undefined" && (navigator.maxTouchPoints > 0 || "ontouchstart" in window),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let ready = false;
    let progress = 0;
    let stageReady = false;
    const start = () => { ready = true; };
    // Si algo tarda demasiado, la pelea empieza igual.
    const limit = window.setTimeout(start, 15000);
    Promise.allSettled([prepareSprites(config.teams.flat().map((c) => c.id), (p) => { progress = p; }),
      prepareStage(config.stage.id).finally(()=>{stageReady=true;})]).then(start);
    const input = new InputManager();
    const engine = new FightEngine(config, lockstep ? lockstep.input : input);
    const sound = new ArcadeSound();
    engine.onSound = (kind, characterId, strength = 0) => {
      sound.play(kind, characterId, strength);
      if ((kind === "bromBlast" || kind === "eclipseBlast") && "vibrate" in navigator) navigator.vibrate(kind === "bromBlast" ? [95, 35, 110, 35, 70] : [50, 25, 85]);
      if ((kind === "aldricSlam" || kind === "aldricSwords") && "vibrate" in navigator) navigator.vibrate(kind === "aldricSlam" ? [115, 30, 85] : [30, 20, 45]);
      if ((kind === "hit" || kind === "super") && "vibrate" in navigator) navigator.vibrate(kind === "super" && strength > 1 ? [45, 30, 90] : [18, 35, 70][strength] ?? 18);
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
    let presented = "";
    let lastAdvance = performance.now();
    const combat = createCombatAudio(sound);
    const ambience=createStageAmbience(config.stage.id);
    const frame = (now: number) => {
      const rawDt = Math.min(0.1, (now - last) / 1000);
      acc += rawDt * 1.45;
      last = now;
      // En red no se espera aquí, para no desincronizar a los dos jugadores.
      if (!ready && !lockstep) {
        acc = 0;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = "#07080d";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#fbbf24";
        ctx.font = `700 ${Math.round(canvas.height / 16)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(`CARGANDO COMBATE ${Math.round((progress*.85+(stageReady?.15:0)) * 100)}%`, canvas.width / 2, canvas.height / 2);
        raf = requestAnimationFrame(frame);
        return;
      }
      if (lockstep) {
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
      const speech = engine.speech();
      const talking = speech && !speech.win ? `${engine.battle}-${speech.side}` : "";
      if (talking && talking !== presented) {
        presented = talking;
        sound.shout(speech!.id, "intro", speech!.side === 0 ? 450 : 0);
      }
      combat(engine.fighters, now / 1000, engine.phase==="fight");
      ambience.sync(engine.phase!=="end"&&!engine.paused);
      const [p1, p2] = engine.fighters;
      const transNow = p1.transTime > 0 || p2.transTime > 0;
      if (engine.message !== "¡VICTORIA!" && engine.message !== "DERROTA") music.mood(transNow ? "trans" : p2.char.boss ? "boss" : "normal");
      if (engine.message !== announced) {
        announced = engine.message;
        const round = /^ROUND (\d+)/.exec(announced);
        const boss = announced === "¡JEFE FINAL!";
        if (round || boss) {
          const last = engine.isFinalRound() && Number(round?.[1]) > 3;
          sound.narrate(boss ? "finalfight" : last ? "finalround" : (`round${Math.min(7, Number(round![1]))}` as Clip));
        } else if (announced === "¡PELEA!") sound.narrate("fight");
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
      window.clearTimeout(limit);
      cancelAnimationFrame(raf);
      input.detach();
      sound.dispose();
      ambience.dispose();
      releaseStageResources();
      music.dispose();
      musicRef.current = null;
      engineRef.current = null;
      inputRef.current = null;
    };
  }, [config, mode, tourIndex, tourTotal, lockstep, me]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    const music = musicRef.current;
    if (!music) return;
    if (musicOn && !paused && winner === null) music.start();
    else music.stop();
  }, [musicOn, paused, winner, config, mode, tourIndex]);

  useEffect(() => {
    if (mode !== "entrenamiento") return;
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine) return;
      setComboMoves([...engine.comboMoves[0]]);
      const sig = engine.fighters[0].char.signature;
      setOwnCombo(sig ? {
        name: "Propio",
        ids: sig.finisher ? [...sig.ids, sig.finisher.id] : sig.ids,
        keys: sig.finisher ? [...sig.keys, sig.finisher.input] : sig.keys,
      } : null);
      setTrainingStats({
        hits: engine.comboHits[0],
        damage: Math.round(engine.comboDamage[0]),
        playerHp: Math.round(engine.fighters[0].hp),
        dummyHp: Math.round(engine.fighters[1].hp),
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [mode]);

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
      /* el navegador no lo permite */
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
      ? "J1: A/D mover · W saltar · S agachar · atrás guardia · S+atrás guardia baja · J/K/U/I golpes · H agarre · L/M/N/V especiales · F poder/súper · C burla · R asistencia  |  J2: ← → ↑ ↓ · 1/2/4/5 golpes · 3 agarre · 6/7/8/+ especiales · 0 súper · Enter asistencia"
      : "A/D mover · W saltar · S agachar · atrás guardia · S+atrás guardia baja · J/K/U/I golpes · H agarre · L/M/N/V especiales · F poder/súper · C burla · R asistencia/rescate · T ataque doble · J+K rodar · K+U modo MAX · U+I derribo · S+U+I cambiar luchador · P pausa";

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

  const arena = (
      <div className={`relative w-full max-w-[960px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl ${full("mobile-combat-arena landscape:h-full landscape:w-full landscape:max-w-none landscape:rounded-none landscape:border-0")}`}>
        <canvas ref={canvasRef} width={WIDTH * scale} height={HEIGHT * scale} className={`block h-auto w-full ${full("landscape:h-full landscape:w-full landscape:object-fill")}`} />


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
            <label className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-slate-100">
              Calidad visual
              <select aria-label="Calidad visual" value={visual}
                onChange={(event) => changeVisual(event.target.value as VisualProfile)}
                className="rounded-lg border border-white/25 bg-slate-900 px-3 py-2 text-white">
                <option value="classic">Clásico · {isTouchDevice() ? "960×540" : "1440×810"}</option>
                <option value="anime">Anime equilibrado · {isTouchDevice() ? "960×540" : "1440×810"}</option>
                <option value="hd">Anime Full HD · 1920×1080</option>
                <option value="uhd">Anime Ultra 4K · 3840×2160 (alto consumo)</option>
              </select>
            </label>
            {visual !== "classic" && config.teams.flat().some(c=>c.id==="f1"||c.id==="f2") &&
              <label className="flex items-center justify-center gap-2 text-sm text-slate-100">
                <input type="checkbox" checked={kingArt} onChange={(event)=>{
                  const value=event.target.checked;setKingArtEnabled(value);setKingArt(value);
                }} className="h-4 w-4 accent-amber-400" />
                Sombreado cel y tinta · Aldric / Brom
              </label>}
            {visual !== "classic" && <label className="flex items-center justify-center gap-2 text-sm text-slate-100">
              <input type="checkbox" checked={rosterArt} onChange={event=>{const v=event.target.checked;setRosterArtEnabled(v);setRosterArt(v);}} className="h-4 w-4 accent-amber-400" />
              Sombreado cel y tinta · resto del elenco
            </label>}
            {visual !== "classic" && <label className="flex items-center justify-center gap-2 text-sm text-slate-100">
              <input type="checkbox" checked={cinematic} onChange={event=>{const v=event.target.checked;setCinematicEnabled(v);setCinematic(v);}} className="h-4 w-4 accent-amber-400" />
              Movimiento y efectos cinematográficos
            </label>}
            <label className="flex items-center justify-center gap-2 text-sm text-slate-100">
              <input type="checkbox" checked={enhancedSfx} onChange={event=>{const v=event.target.checked;setEnhancedSfxEnabled(v);setEnhancedSfx(v);}} className="h-4 w-4 accent-amber-400" />
              Sonidos de combate ampliados
            </label>
            <label className="flex items-center justify-center gap-2 text-sm text-slate-100">
              Calidad de efectos
              <select aria-label="Calidad de efectos" value={effects} onChange={event=>{const q=event.target.value as Quality;setQuality(q);setEffects(q);}} className="rounded-lg bg-slate-900 px-3 py-2 text-white">
                <option value="low">Baja · ahorro</option><option value="medium">Media</option><option value="high">Alta</option>
              </select>
            </label>
            {visual === "uhd" && <p className="max-w-md text-xs text-amber-200">4K requiere más memoria y potencia. Vuelve a Anime equilibrado si notas lentitud.</p>}
            <label className="flex items-center justify-center gap-2 text-sm text-slate-100">
              <input type="checkbox" checked={stageAudio} onChange={event=>{const v=event.target.checked;setStageAudioEnabled(v);setStageAudio(v);}} className="h-4 w-4 accent-amber-400" />
              Sonido ambiental del escenario
            </label>
            {isAnimatedStage(config.stage.id) && <button type="button" className={SECONDARY_BTN} onClick={() => {
              setStageMotionEnabled(!stageMotion); setStageMotion(!stageMotion);
            }}>{stageMotion ? "Escenario animado: sí" : "Escenario animado: no"}</button>}
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className={PRIMARY_BTN} onClick={resume}>
                Continuar
              </button>
              <button type="button" className={SECONDARY_BTN} onClick={openMoves}>
                Movimientos
              </button>
              {isTouch && (
                <button type="button" className={SECONDARY_BTN} onClick={() => setEditingControls(true)}>
                  Controles
                </button>
              )}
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
                A+C parada / → + A+C agarre · A+B evasión · B+C MAX · C+D derribo · ↓ + C+D relevo
              </li>
            </ul>
            <button type="button" className={PRIMARY_BTN} onClick={resume}>
              Continuar
            </button>
          </Overlay>
        )}

        {winner !== null && (
          <EndScreen
            title={title}
            subtitle={subtitle}
            buttons={buttons}
            lost={mode === "supervivencia" ? wins === 0 : mode !== "versus" && winner !== (net ? me : 0)}
            mode={mode}
            tourIndex={tourIndex}
            tourTotal={tourTotal}
            stats={championshipStats}
            runWins={runWins}
            runLosses={runLosses}
            loserId={engineRef.current?.fighters[winner === 0 ? 1 : 0].char.id}
          />
        )}
      </div>
  );

  return (
    <div className={`flex min-h-screen flex-col items-center justify-center gap-4 bg-black p-1 text-white sm:p-6 ${full("fight-mobile landscape:fixed landscape:inset-0 landscape:z-50 landscape:h-[100dvh] landscape:min-h-0 landscape:gap-0 landscape:overflow-hidden landscape:p-0")}`}>
      {isTouch ? (
        <TouchControls onAction={handleAction} layout={layout} inactive={winner !== null} showD4={config.teams[me].some((c) => defensesOf(c).length > 3)} getFacing={() => engineRef.current?.fighters[me].facing ?? 1} bromShortcut={currentChar.id==="f2"} aldricShortcut={currentChar.id==="f1"}>
          {arena}
        </TouchControls>
      ) : arena}

      {mode === "entrenamiento" && winner === null && (
        <div className={`flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/20 bg-zinc-900/90 px-3 py-2 text-xs sm:text-sm ${full("mobile-training-bar")}`}>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-200">
            <span><b className="text-cyan-300">COMBO</b> {trainingStats.hits} golpes</span>
            <span><b className="text-amber-300">DAÑO</b> {trainingStats.damage}</span>
            <span><b className="text-emerald-300">TU VIDA</b> {trainingStats.playerHp}</span>
            <span><b className="text-rose-300">RIVAL</b> {trainingStats.dummyHp}</span>
          </div>
          <ComboGuide combos={ownCombo ? [ownCombo, ...COMBO_GUIDES] : COMBO_GUIDES} index={guide} done={comboMoves} onNext={() => setGuide(guide + 1)} />
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" className="rounded-lg border border-amber-300/40 bg-amber-950 px-3 py-2 font-bold text-amber-100 active:scale-95"
              onClick={() => { const e = engineRef.current; if (e) e.setTrainingLowHealth(!e.trainingLowHealth); }}>Vida MAX2</button>
            <button
              type="button"
              className="rounded-lg border border-cyan-300/40 bg-cyan-950 px-3 py-2 font-bold text-cyan-100 active:scale-95"
              onClick={() => {
                engineRef.current?.resetTraining();
                setTrainingStats({ hits: 0, damage: 0, playerHp: 100, dummyHp: 100 });
                setComboMoves([]);
                setPaused(false);
              }}
            >
              ↻ Reiniciar práctica
            </button>
          </div>
        </div>
      )}

      {editingControls && winner === null && <ControlsEditor layout={layout} onChange={changeLayout} onClose={() => setEditingControls(false)} />}

      <div className={`flex w-full max-w-[960px] flex-wrap items-center justify-between gap-3 ${full("mobile-fight-toolbar")}`}>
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
        {winner === null && <span className="mobile-build-label">Fase 80</span>}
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
