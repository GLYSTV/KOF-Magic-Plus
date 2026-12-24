import { audioContext, bus as channel } from "./audio";
/** Música y fanfarrias originales, sintetizadas en el momento: sin archivos ni descargas. */
const KEY = "kof_music";
const STEP = 60 / 108 / 4; // semicorchea a 108 BPM
const BASS = [45, 45, 57, 45, 41, 41, 53, 41, 43, 43, 55, 43, 40, 40, 52, 44];
const LEAD = [69, 0, 72, 0, 76, 74, 72, 0, 69, 0, 67, 0, 71, 0, 68, 0];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export function musicEnabled(): boolean {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}
export function saveMusicEnabled(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
}

export class ArcadeMusic {
  private ctx: AudioContext | null = null;
  private timer = 0;
  private next = 0;
  private step = 0;
  private tempo = 1;
  private shift = 0;
  private bus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  start() {
    if (this.timer || typeof window === "undefined") return;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = audioContext();
        const len = Math.ceil(this.ctx.sampleRate * 0.2);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      void this.ctx.resume();
      this.bus = this.ctx.createGain();
      this.bus.gain.value = 0.45;
      this.bus.connect(channel("music"));
      this.next = this.ctx.currentTime + 0.05;
      window.addEventListener("pointerdown", this.unlock);
      this.timer = window.setInterval(() => this.schedule(), 40);
    } catch {
      // El audio es opcional.
    }
  }

  private unlock = () => { void this.ctx?.resume(); };

  stop() {
    window.removeEventListener("pointerdown", this.unlock);
    window.clearInterval(this.timer);
    this.timer = 0;
    this.bus?.disconnect();
    this.bus = null;
  }

  mood(m: "normal" | "boss" | "trans") {
    this.tempo = m === "normal" ? 1 : m === "boss" ? 0.85 : 0.75;
    this.shift = m === "normal" ? 0 : m === "boss" ? -4 : 5;
  }

  /** Música de victoria o de derrota. */
  ending(won: boolean) {
    this.stop();
    const ctx = audioContext();
    (won ? [60, 64, 67, 72, 67, 72, 76] : [57, 56, 53, 52, 45]).forEach((n, i) => this.tone(n, ctx.currentTime + i * (won ? 0.18 : 0.34), 0.5, "triangle", 0.2, channel("music")));
  }

  /** Fanfarria corta para "¡PELEA!" y "¡K.O.!". */
  stinger(ko: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    (ko ? [57, 53, 45] : [57, 64, 69]).forEach((n, i) => this.tone(n, now + i * 0.11, i === 2 ? 0.55 : 0.12, "sawtooth", 0.16, channel("music")));
  }

  dispose() {
    this.stop();
    this.ctx = null;
  }

  private schedule() {
    const ctx = this.ctx;
    const bus = this.bus;
    if (!ctx || !bus) return;
    // Si la pestaña estuvo dormida, no se acumulan notas atrasadas.
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.15) {
      const i = this.step % 16;
      const bar = Math.floor(this.step / 16) % 8;
      const t = this.next;
      if (i % 2 === 0) this.tone(BASS[i] + this.shift, t, STEP * 1.6, "triangle", 0.11, bus);
      if (i % 4 === 0) this.kick(t, bus);
      if (i === 4 || i === 12) this.noise(t, 0.12, 1800, 0.05, bus);
      if (i % 2 === 1) this.noise(t, 0.03, 7000, 0.02, bus);
      if (bar >= 4 && LEAD[i]) this.tone(LEAD[i] + this.shift, t, STEP * 1.8, "sine", 0.06, bus);
      this.next += STEP * this.tempo;
      this.step++;
    }
  }

  private tone(note: number, at: number, len: number, type: OscillatorType, level: number, out: AudioNode) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz(note);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + len + 0.02);
  }

  private kick(at: number, out: AudioNode) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(130, at);
    osc.frequency.exponentialRampToValueAtTime(40, at + 0.12);
    gain.gain.setValueAtTime(0.2, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + 0.15);
  }

  private noise(at: number, len: number, freq: number, level: number, out: AudioNode) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = this.noiseBuffer;
    filter.type = "highpass";
    filter.frequency.value = freq;
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(filter).connect(gain).connect(out);
    src.start(at);
    src.stop(at + len);
  }
}
