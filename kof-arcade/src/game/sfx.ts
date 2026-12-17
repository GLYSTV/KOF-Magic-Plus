// Motor de SFX por Web Audio. Sin assets externos, ligero para móvil.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let volume = 0.5;

export function initAudio() {
  if (ctx) return;
  const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx!.createGain();
  master.gain.value = muted ? 0 : volume;
  master.connect(ctx!.destination);
}

export function setMuted(m: boolean) {
  muted = m;
  if (master) master.gain.value = m ? 0 : volume;
}
export function setVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  if (master && !muted) master.gain.value = volume;
}
export function isMuted() { return muted; }
export function getVolume() { return volume; }

function tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.15, slideTo?: number, delay = 0) {
  if (muted || !ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol = 0.15, filterHz = 1200) {
  if (muted || !ctx || !master) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const flt = ctx.createBiquadFilter();
  flt.type = "lowpass";
  flt.frequency.value = filterHz;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt).connect(g).connect(master);
  src.start(t0);
}

export type SfxName =
  | "hitLight" | "hitMedium" | "hitHeavy" | "hitCounter"
  | "block" | "whiff" | "fireball" | "superStart" | "superHit"
  | "ko" | "roundStart" | "ui" | "uiConfirm"
  | "jump" | "land" | "grab" | "grabTech"
  | "dash" | "maxMode" | "switch" | "powerUp";

export function playSfx(name: SfxName) {
  switch (name) {
    case "hitLight": tone(220, 0.07, "square", 0.13, 140); break;
    case "hitMedium": tone(170, 0.1, "square", 0.16, 110); break;
    case "hitHeavy": tone(110, 0.14, "sawtooth", 0.2, 50); noise(0.08, 0.12, 900); break;
    case "hitCounter": tone(300, 0.08, "square", 0.15, 200); tone(500, 0.05, "triangle", 0.1, 400, 0.03); break;
    case "block": tone(520, 0.06, "triangle", 0.12, 380); break;
    case "whiff": tone(160, 0.07, "sine", 0.05, 90); break;
    case "fireball": tone(300, 0.25, "sawtooth", 0.12, 700); break;
    case "superStart": tone(90, 0.5, "sawtooth", 0.2, 400); tone(180, 0.6, "square", 0.12, 800, 0.05); break;
    case "superHit": tone(60, 0.3, "sawtooth", 0.25, 40); noise(0.15, 0.15, 600); break;
    case "ko": tone(80, 0.7, "sawtooth", 0.3, 30); tone(200, 0.5, "square", 0.2, 60, 0.05); noise(0.2, 0.15, 400); break;
    case "roundStart": tone(660, 0.15, "triangle", 0.1); tone(990, 0.15, "triangle", 0.1, 990, 0.1); break;
    case "ui": tone(440, 0.05, "triangle", 0.07); break;
    case "uiConfirm": tone(660, 0.08, "triangle", 0.1); tone(880, 0.08, "triangle", 0.1, 880, 0.06); break;
    case "jump": tone(320, 0.1, "sine", 0.06, 500); break;
    case "land": noise(0.06, 0.08, 500); break;
    case "grab": tone(120, 0.1, "square", 0.14, 90); break;
    case "grabTech": tone(400, 0.1, "triangle", 0.1, 600); break;
    case "dash": noise(0.08, 0.07, 800); break;
    case "maxMode": tone(220, 0.2, "square", 0.14, 660); tone(440, 0.25, "sawtooth", 0.1, 880, 0.05); break;
    case "switch": tone(500, 0.1, "triangle", 0.08, 700); break;
    case "powerUp": tone(200, 0.08, "square", 0.06, 300); break;
  }
}

export function vibrate(ms: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try { navigator.vibrate(ms); } catch {}
  }
    }
