type SoundKind = "hit" | "block" | "super" | "hazard" | "assist";

/** Tiny synthesized arcade SFX: no external files, network or Android permissions. */
export class ArcadeSound {
  private context: AudioContext | null = null;
  private muted = false;

  setMuted(value: boolean) { this.muted = value; }

  play(kind: SoundKind, characterId = "") {
    if (this.muted || typeof window === "undefined") return;
    try {
      const AudioCtor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.context ??= new AudioCtor();
      if (this.context.state === "suspended") void this.context.resume();
      const ctx = this.context;
      const now = ctx.currentTime;
      // Firma tímbrica estable por personaje: misma identidad sonora en cada combate.
      let signature = 0;
      for (let i = 0; i < characterId.length; i++) signature = (signature * 31 + characterId.charCodeAt(i)) >>> 0;
      const tone = 0.88 + (signature % 25) / 100;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const profile = kind === "super" ? [115, 42, 0.24, "sawtooth"] : kind === "hazard" ? [72, 28, 0.32, "triangle"] : kind === "assist" ? [330, 120, 0.18, "sine"] : kind === "block" ? [520, 190, 0.09, "square"] : [190, 75, 0.11, "triangle"];
      osc.type = profile[3] as OscillatorType;
      osc.frequency.setValueAtTime((profile[0] as number) * tone, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, (profile[1] as number) * tone), now + (profile[2] as number));
      filter.type = "lowpass";
      filter.frequency.value = kind === "super" ? 900 : 1800;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(kind === "super" ? 0.22 : 0.12, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (profile[2] as number));
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (profile[2] as number) + 0.02);
    } catch {
      // Audio is optional: unsupported devices continue playing silently.
    }
  }

  dispose() {
    if (this.context) void this.context.close();
    this.context = null;
  }
}
