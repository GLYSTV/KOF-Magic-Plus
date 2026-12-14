import type { Action } from "../game/types";

interface TouchControlsProps {
  onAction: (action: Action, down: boolean) => void;
}

const BASE =
  "touch-none select-none flex flex-col items-center justify-center rounded-xl border border-white/15 bg-black/50 font-black text-white shadow-lg backdrop-blur-sm transition active:scale-95 active:bg-white/30";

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
      className={`${BASE} ${tone} h-14 w-14 text-lg sm:h-16 sm:w-16 landscape:h-11 landscape:w-11`}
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
    <div className="flex w-full items-end justify-between gap-4 px-2 pt-3 landscape:pointer-events-none landscape:pt-0 landscape:[&_button]:pointer-events-auto">
      <div className="grid grid-cols-2 gap-2">
        <PadButton action="left" label="◀" caption="Atrás" onAction={onAction} />
        <PadButton action="right" label="▶" caption="Avanzar" onAction={onAction} />
        <PadButton action="up" label="⤒" caption="Saltar" tone="bg-white/10" onAction={onAction} />
        <PadButton action="down" label="BLQ" caption="Bloquear" tone="bg-white/10" onAction={onAction} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <PadButton action="a" label="A" caption="Directo" tone="bg-red-900/40" onAction={onAction} />
        <PadButton action="b" label="B" caption="Patada" tone="bg-zinc-600/40" onAction={onAction} />
        <PadButton action="s1" label="S1" caption="Especial" tone="bg-slate-400/20" onAction={onAction} />
        <PadButton action="c" label="C" caption="Gancho" tone="bg-red-900/50" onAction={onAction} />
        <PadButton action="d" label="D" caption="Alta" tone="bg-zinc-600/50" onAction={onAction} />
        <PadButton action="s2" label="S2" caption="Especial" tone="bg-slate-400/20" onAction={onAction} />
        <PadButton action="grab" label="GRB" caption="Agarre" tone="bg-white/10" onAction={onAction} />
        <PadButton action="s3" label="S3" caption="Especial" tone="bg-slate-400/25" onAction={onAction} />
        <PadButton action="sup" label="SUP" caption="Súper" tone="bg-red-700/50" onAction={onAction} />
      </div>
    </div>
  );
}
