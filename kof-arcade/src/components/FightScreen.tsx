import { useEffect, useRef, useState } from "react";
import { moveList } from "../game/characters";
import { FightEngine } from "../game/engine";
import { InputManager } from "../game/input";
import { drawScene } from "../game/render";
import { HEIGHT, WIDTH } from "../game/types";
import type { Action, Mode } from "../game/types";
import { TouchControls } from "./TouchControls";
import { initAudio, playSfx, setMuted, isMuted, vibrate } from "../game/sfx";
import { getQuality, setQuality } from "../game/quality";
import { storage } from "../game/storage";

interface Props { config: any; mode: Mode; tourIndex: number; tourTotal: number; onRestart: () => void; onNext: () => void; onMenu: () => void; }
const STEP = 1 / 60;
const P = "rounded-xl bg-gradient-to-b from-red-700 to-red-900 px-5 py-2.5 font-bold text-white shadow-lg";
const S = "rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 font-semibold text-white";

export default function FightScreen({ config, mode, tourIndex, tourTotal, onRestart, onNext, onMenu }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FightEngine | null>(null);
  const inputRef = useRef<InputManager | null>(null);
  const pausedRef = useRef(false);
  const winnerRef = useRef<0 | 1 | null>(null);
  const [paused, setPaused] = useState(false);
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const [wins, setWins] = useState(0);
  const [showMoves, setShowMoves] = useState(false);
  const [quality, setQ] = useState(getQuality());
  const [muted, setM] = useState(isMuted());
  const [isTouch] = useState(() => typeof window !== "undefined" && (navigator.maxTouchPoints > 0 || "ontouchstart" in window));

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { winnerRef.current = winner; }, [winner]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    initAudio();
    const input = new InputManager();
    const engine = new FightEngine(config, input);
    engine.onEvent = (ev) => {
      setWins(ev.wins);
      setWinner(ev.winner);
      if (ev.winner !== null) {
        if (ev.winner === 0 && mode === "supervivencia") storage.bestStreak.set(ev.wins);
        if (ev.winner === 0 && mode === "torneo" && tourIndex >= tourTotal - 1) storage.tournamentWins.add();
        playSfx(ev.winner === 0 ? "uiConfirm" : "ko");
        if (storage.vibration.get()) vibrate(ev.winner === 0 ? [30, 40, 60] : 80);
      }
    };
    (engine as any).onSfx = (n: string) => playSfx(n as any);
    engineRef.current = engine;
    inputRef.current = input;
    input.attach();

    let raf = 0, last = performance.now(), acc = 0, vt = 0, drawAcc = 0;
    const frame = (now: number) => {
      const delta = Math.min(0.1, (now - last) / 1000);
      last = now;
      const run = !pausedRef.current && winnerRef.current === null;
      if (run) vt += delta;
      acc += delta;
      if (run) { while (acc >= STEP) { engine.step(STEP); acc -= STEP; } } else acc = 0;
      drawAcc += delta;
      if (run || drawAcc >= 1 / 20) { drawScene(ctx, engine, vt); drawAcc = 0; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); input.detach(); engineRef.current = null; inputRef.current = null; };
  }, [config, mode, tourIndex, tourTotal]);

  useEffect(() => { engineRef.current?.setPaused(paused); }, [paused]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape" && e.code !== "KeyP") return;
      if (!engineRef.current || engineRef.current.phase === "end") return;
      setShowMoves(false); setPaused((p) => !p);
    };
    const onBlur = () => { if (engineRef.current && engineRef.current.phase !== "end") setPaused(true); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("blur", onBlur); };
  }, []);

  const isLast = tourIndex >= tourTotal - 1;
  const currentChar = engineRef.current?.fighters[0].char ?? config.teams[0][0];
  const moves = showMoves ? moveList(currentChar) : [];
  const p2Name = config.teams[1][0].name;

  let title = "", sub = "";
  let btns: { label: string; fn: () => void; p?: boolean }[] = [];
  if (winner !== null) {
    if (mode === "supervivencia") {
      title = wins > 0 ? `¡Racha de ${wins}!` : "Derrota";
      sub = wins > 0 ? `Derrotaste a ${wins} rivales seguidos.` : "Cayeron a la primera.";
      btns = [{ label: "Jugar de nuevo", fn: onRestart, p: true }, { label: "Menú", fn: onMenu }];
    } else if (mode === "torneo") {
      if (winner === 0) {
        title = isLast ? "¡Campeón del torneo!" : "¡Combate superado!";
        sub = isLast ? "Venciste al jefe final Abaddón." : "Prepárate para el siguiente equipo.";
        btns = isLast ? [{ label: "Menú", fn: onMenu, p: true }] : [{ label: "Siguiente rival", fn: onNext, p: true }, { label: "Menú", fn: onMenu }];
      } else {
        title = "Derrota"; sub = "Tu equipo fue eliminado.";
        btns = [{ label: "Reintentar", fn: onRestart, p: true }, { label: "Menú", fn: onMenu }];
      }
    } else if (mode === "versus") {
      title = winner === 0 ? "¡Gana Jugador 1!" : "¡Gana Jugador 2!";
      sub = "¿Revancha?";
      btns = [{ label: "Revancha", fn: onRestart, p: true }, { label: "Menú", fn: onMenu }];
    } else {
      title = winner === 0 ? "¡Victoria!" : "Derrota";
      sub = winner === 0 ? `Derrotaste a ${p2Name} y compañía.` : "El rival fue más fuerte.";
      btns = [{ label: "Revancha", fn: onRestart, p: true }, { label: "Menú", fn: onMenu }];
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-black p-1 text-white sm:p-4">
      <div className="relative w-full max-w-[960px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
        <canvas ref={canvasRef} width={WIDTH * 1.5} height={HEIGHT * 1.5} className="block h-auto w-full" />
        {(paused || winner !== null) && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-black/70 p-4 text-center backdrop-blur-sm">
            {winner !== null ? (
              <>
                <h2 className="text-3xl font-black text-stone-200 sm:text-4xl">{title}</h2>
                <p className="text-sm text-slate-200">{sub}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {btns.map((b) => <button key={b.label} type="button" className={b.p ? P : S} onClick={b.fn}>{b.label}</button>)}
                </div>
              </>
            ) : showMoves ? (
              <>
                <h2 className="text-xl font-black text-stone-200">{currentChar.name}: movimientos</h2>
                <ul className="w-full max-w-lg space-y-1 text-left text-xs">
                  {moves.map((m) => (
                    <li key={m.name} className="rounded bg-white/10 px-2 py-1">
                      <b className="text-stone-300">{m.name}</b> <span className="font-mono">{m.input}</span>
                      <span className="block text-[10px] text-slate-300">{m.note}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" className={P} onClick={() => { setShowMoves(false); setPaused(false); }}>Continuar</button>
              </>
            ) : (
              <>
                <h2 className="text-3xl font-black text-stone-200">Pausa</h2>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" className={P} onClick={() => setPaused(false)}>Continuar</button>
                  <button type="button" className={S} onClick={() => { setPaused(true); setShowMoves(true); }}>Movimientos</button>
                  <button type="button" className={S} onClick={() => { const m = !muted; setMuted(m); setM(m); storage.muted.set(m); }}>{muted ? "🔇 Off" : "🔊 On"}</button>
                  <button type="button" className={S} onClick={() => { const nq = quality === "high" ? "medium" : quality === "medium" ? "low" : "high"; setQuality(nq); setQ(nq); }}>Calidad: {quality.toUpperCase()}</button>
                  <button type="button" className={S} onClick={onMenu}>Menú</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
      {isTouch && <div className="w-full max-w-[960px]"><TouchControls onAction={(a: Action, d: boolean) => inputRef.current?.setTouch(a, d)} /></div>}
      <div className="flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex gap-2">
          <button type="button" className={S} onClick={onMenu}>← Menú</button>
          {winner === null && <button type="button" className={S} onClick={() => setPaused((p) => !p)}>{paused ? "Continuar" : "Pausa"}</button>}
          {winner === null && <button type="button" className={S} onClick={() => { setPaused(true); setShowMoves(true); }}>Movimientos</button>}
        </div>
      </div>
    </div>
  );
}
