/** Un solo contexto de audio con tres volúmenes: música, efectos y voces. */
export type Channel = "music" | "sfx" | "voice";
let ctx: AudioContext | null = null;
const gains: Partial<Record<Channel, GainNode>> = {};

export function volume(ch: Channel): number {
  const fallback=ch === "music" ? 0.5 : 1;
  try {const raw=localStorage.getItem("vol_" + ch);const v=raw===null?fallback:Number(raw);return Number.isFinite(v)?Math.max(0,Math.min(1,v)):fallback;} catch { return fallback; }
}
export function audioContext(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);
    for (const ch of ["music", "sfx", "voice"] as const) {
      const g = ctx.createGain();
      g.gain.value = volume(ch);
      g.connect(limiter);
      gains[ch] = g;
    }
    window.addEventListener("pointerdown", () => void ctx?.resume());
  }
  return ctx;
}
export function bus(ch: Channel): GainNode {
  audioContext();
  return gains[ch]!;
}
export function setVolume(ch: Channel, v: number) {
  if(!Number.isFinite(v))return;
  v=Math.max(0,Math.min(1,v));
  try{bus(ch).gain.value = v;}catch{/* Settings still persist on unsupported devices. */}
  try { localStorage.setItem("vol_" + ch, String(v)); } catch {}
}
