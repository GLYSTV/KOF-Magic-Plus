import { useEffect, useState } from "react";
import { audioContext, bus, setVolume, volume, type Channel } from "../game/audio";

const LABELS: Array<[Channel, string]> = [["music", "Música"], ["sfx", "Golpes y poderes"], ["voice", "Voces y narrador"]];

export function AudioPanel() {
  const [open, setOpen] = useState(false);
  const [vol, setVol] = useState(() => ({ music: volume("music"), sfx: volume("sfx"), voice: volume("voice") }));
  const set = (ch: Channel, v: number) => { setVolume(ch, v); setVol((o) => ({ ...o, [ch]: v })); };

  // Sonido de selección en los menús (no durante el combate).
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (document.querySelector("canvas") || !(e.target as Element).closest("button")) return;
      const ctx = audioContext();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.setValueAtTime(660, ctx.currentTime);
      o.frequency.setValueAtTime(990, ctx.currentTime + 0.05);
      g.gain.setValueAtTime(0.1, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      o.connect(g).connect(bus("sfx"));
      o.start();
      o.stop(ctx.currentTime + 0.15);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);

  return (
    <div style={{ position: "fixed", right: 0, top: "34%", zIndex: 60 }} className="flex items-start gap-1">
      {open && (
        <div className="w-52 rounded-lg bg-black/90 p-3 text-xs text-white">
          {LABELS.map(([ch, label]) => (
            <label key={ch} className="mb-2 block">
              {label} {Math.round(vol[ch] * 100)}%
              <input type="range" min={0} max={1} step={0.05} value={vol[ch]} onChange={(e) => set(ch, Number(e.target.value))} className="w-full" />
            </label>
          ))}
          <button onClick={() => LABELS.forEach(([ch]) => set(ch, vol.music + vol.sfx + vol.voice > 0 ? 0 : 1))}>
            {vol.music + vol.sfx + vol.voice > 0 ? "Desactivar sonido" : "Activar sonido"}
          </button>
        </div>
      )}
      <button aria-label="Volumen" onClick={() => setOpen(!open)} className="rounded-l-lg bg-black/60 p-2">🔊</button>
    </div>
  );
}
