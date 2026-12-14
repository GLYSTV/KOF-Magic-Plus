import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { moveList } from "../game/characters";
import { FightEngine } from "../game/engine";
import type { MatchConfig } from "../game/engine";
import { InputManager } from "../game/input";
import { drawScene } from "../game/render";
import { HEIGHT, WIDTH } from "../game/types";
import type { Action, Mode } from "../game/types";
import { TouchControls } from "./TouchControls";

interface FightScreenProps {
  config: MatchConfig;
  mode: Mode;
  tourIndex: number;
  tourTotal: number;
  onRestart: () => void;
  onNext: () => void;
  onMenu: () => void;
}

interface OverlayButton {
  label: string;
  onClick: () => void;
  primary?: boolean;
}

const STEP = 1 / 60;

const PRIMARY_BTN =
  "rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 px-6 py-3 font-bold text-slate-900 shadow-lg transition hover:brightness-110";
const SECONDARY_BTN =
  "rounded-xl border border-white/20 bg-white/10 px-6 py-3 font-semibold text-white transition hover:bg-white/20";

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/60 p-6 text-center backdrop-blur-sm">
      {children}
    </div>
  );
}

export default function FightScreen({
  config,
  mode,
  tourIndex,
  tourTotal,
  onRestart,
  onNext,
  onMenu,
}: FightScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FightEngine | null>(null);
  const inputRef = useRef<InputManager | null>(null);
  const [paused, setPaused] = useState(false);
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const [wins, setWins] = useState(0);
  const [showMoves, setShowMoves] = useState(false);
  const [isTouch] = useState(
    () => typeof window !== "undefined" && (navigator.maxTouchPoints > 0 || "ontouchstart" in window),
  );

  // Game loop: fixed-step simulation, rendered on every animation frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const input = new InputManager();
    const engine = new FightEngine(config, input);
    engine.onEvent = (ev) => {
      setWins(ev.wins);
      setWinner(ev.winner);
    };
    engineRef.current = engine;
    inputRef.current = input;
    input.attach();

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const frame = (now: number) => {
      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      while (acc >= STEP) {
        engine.step(STEP);
        acc -= STEP;
      }
      drawScene(ctx, engine, now / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      input.detach();
      engineRef.current = null;
      inputRef.current = null;
    };
  }, [config]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  // Pause with Esc / P, and automatically when the window loses focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape" && e.code !== "KeyP") return;
      if (!engineRef.current || engineRef.current.phase === "end") return;
      setShowMoves(false);
      setPaused((p) => !p);
    };
    const onBlur = () => {
      if (engineRef.current && engineRef.current.phase !== "end") setPaused(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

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
    } else if (mode === "torneo") {
      if (winner === 0) {
        title = isLast ? "¡Campeón del torneo!" : "¡Equipo derrotado!";
        subtitle = isLast ? "Has vencido al jefe final Abaddón." : tourIndex === tourTotal - 2 ? "Solo queda el jefe final: Abaddón." : "Prepárate para el siguiente equipo.";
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
      ? "J1: A/D mover · W saltar · S bloquear · J/K/U/I golpes · H agarre · L/M/N especiales · O súper  |  J2: ← → ↑ ↓ · 1/2/4/5 golpes · 3 agarre · 6/7/8 especiales · 0 súper"
      : "A/D mover · W saltar · S bloquear · J/K/U/I golpes · H agarre · L/M/N especiales · O súper · J+K rodar · K+U modo MAX · U+I cambiar luchador · P pausa";

  const openMoves = () => {
    setPaused(true);
    setShowMoves(true);
  };
  const resume = () => {
    setShowMoves(false);
    setPaused(false);
  };
  const currentChar = engineRef.current?.fighters[0].char ?? config.teams[0][0];
  const moves = showMoves ? moveList(currentChar) : [];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-3 text-white sm:p-6">
      <div className="relative w-full max-w-[960px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="block h-auto w-full" />

        {paused && winner === null && !showMoves && (
          <Overlay>
            <h2 className="text-4xl font-black text-amber-300">Pausa</h2>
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
            <h2 className="text-2xl font-black text-amber-300 sm:text-3xl">{currentChar.name}: movimientos</h2>
            <ul className="w-full max-w-xl space-y-1 text-left text-sm">
              {moves.map((m) => (
                <li key={m.name} className="rounded-lg bg-white/10 px-3 py-1.5">
                  <span className="font-bold text-amber-200">{m.name}</span>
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
            <h2 className="text-4xl font-black text-amber-300 drop-shadow sm:text-5xl">{title}</h2>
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
          </Overlay>
        )}
      </div>

      {isTouch && (
        <div className="w-full max-w-[960px]">
          <TouchControls onAction={handleAction} />
        </div>
      )}

      <div className="flex w-full max-w-[960px] flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className={SECONDARY_BTN} onClick={onMenu}>
            ← Menú
          </button>
          {winner === null && (
            <button type="button" className={SECONDARY_BTN} onClick={paused ? resume : () => setPaused(true)}>
              {paused ? "Continuar" : "Pausa"}
            </button>
          )}
          {winner === null && (
            <button type="button" className={SECONDARY_BTN} onClick={openMoves}>
              Movimientos
            </button>
          )}
        </div>
        <p className="text-xs text-slate-400">
          {hint}
          <span className="ml-2 text-slate-500">
            {p1Name} · equipo de {config.teams[0].length} vs {p2Name} · equipo de {config.teams[1].length}
          </span>
        </p>
      </div>
    </div>
  );
}
