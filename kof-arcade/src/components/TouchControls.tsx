import type { Action } from "../game/types";

interface TouchControlsProps {
  onAction: (action: Action, down: boolean) => void;
}

const BASE =
  "touch-none select-none flex flex-col items-center justify-center rounded-2xl border border-white/20 bg-white/10 font-black text-white shadow-lg backdrop-blur-sm transition active:scale-95 active:bg-white/30";

interface PadButtonProps {
  action: Action;
  label: string;
  caption?: string;
  tone?: string;
  onAction: (action: Action, down: boolean) => void;
}

function PadButton({ action, label, caption, tone = "", onAction }: PadButtonProps) {
  return (
    <button
      type="button"
      aria-label={caption ?? label}
      className={`${BASE} ${tone} h-14 w-14 text-lg sm:h-16 sm:w-16`}
      onPointerDown={(e) => {
        e.preventDefault();
        onAction(action, true);
      }}
      onPointerUp={() => onAction(action, false)}
      onPointerLeave={() => onAction(action, false)}
      onPointerCancel={() => onAction(action, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="leading-none">{label}</span>
      {caption && <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/70">{caption}</span>}
    </button>
  );
}

export function TouchControls({ onAction }: TouchControlsProps) {
  return (
    <div className="flex w-full items-end justify-between gap-4 px-2 pt-3">
      <div className="grid grid-cols-2 gap-2">
        <PadButton action="left" label="◀" caption="Atrás" onAction={onAction} />
        <PadButton action="right" label="▶" caption="Avanzar" onAction={onAction} />
        <PadButton action="up" label="⤒" caption="Saltar" tone="bg-emerald-500/30" onAction={onAction} />
        <PadButton action="down" label="🛡" caption="Bloquear" tone="bg-sky-500/30" onAction={onAction} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <PadButton action="a" label="A" caption="Directo" tone="bg-orange-500/40" onAction={onAction} />
        <PadButton action="b" label="B" caption="Patada" tone="bg-rose-500/40" onAction={onAction} />
        <PadButton action="s1" label="⚡1" caption="Especial" tone="bg-violet-500/40" onAction={onAction} />
        <PadButton action="c" label="C" caption="Gancho" tone="bg-orange-600/50" onAction={onAction} />
        <PadButton action="d" label="D" caption="Alta" tone="bg-rose-600/50" onAction={onAction} />
        <PadButton action="s2" label="⚡2" caption="Especial" tone="bg-violet-500/40" onAction={onAction} />
        <PadButton action="grab" label="✋" caption="Agarre" tone="bg-emerald-500/40" onAction={onAction} />
        <PadButton action="s3" label="⚡3" caption="Especial" tone="bg-violet-600/50" onAction={onAction} />
        <PadButton action="sup" label="🔥" caption="Súper" tone="bg-amber-400/50" onAction={onAction} />
      </div>
    </div>
  );
}
