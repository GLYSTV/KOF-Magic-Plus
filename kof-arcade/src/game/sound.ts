import { makeElementAwakening } from "./awakeningAudio";
import { CueCache } from "./cueCache";
import { EFFORT_RATE, originalEffortsEnabled, synthEffort, type Effort } from "./fighterVoice";
import { makeCombatCue, getEnhancedSfxEnabled, type CombatCue } from "./combatCues";
import { presentationOf } from "./rosterPresentation";
import { BOSS, CHARACTERS } from "./characters";
import { ELEMENT_BY_NAME } from "./elements";
import hit1Sfx from "./voice/hit1.mp3";
import hit2Sfx from "./voice/hit2.mp3";
import hit3Sfx from "./voice/hit3.mp3";
import blockSfx from "./voice/block.mp3";
import superhitSfx from "./voice/superhit.mp3";
import fallSfx from "./voice/fall.mp3";
import wallSfx from "./voice/wall.mp3";
import snapSfx from "./voice/snap.mp3";
import ready from "./voice/ready.mp3";
import finalround from "./voice/finalround.mp3";
import finalfight from "./voice/finalfight.mp3";
import winner from "./voice/winner.mp3";
import victory from "./voice/victory.mp3";
import defeat from "./voice/defeat.mp3";
import gameover from "./voice/gameover.mp3";
import a_atk from "./voice/a_atk.mp3";
import a_hurt from "./voice/a_hurt.mp3";
import a_spec from "./voice/a_spec.mp3";
import a_ko from "./voice/a_ko.mp3";
import a_win from "./voice/a_win.mp3";
import a_cheer from "./voice/a_cheer.mp3";
import a_intro from "./voice/a_intro.mp3";
import k_atk from "./voice/k_atk.mp3";
import k_hurt from "./voice/k_hurt.mp3";
import k_spec from "./voice/k_spec.mp3";
import k_ko from "./voice/k_ko.mp3";
import k_win from "./voice/k_win.mp3";
import k_cheer from "./voice/k_cheer.mp3";
import k_intro from "./voice/k_intro.mp3";
import s_atk from "./voice/s_atk.mp3";
import s_hurt from "./voice/s_hurt.mp3";
import s_spec from "./voice/s_spec.mp3";
import s_ko from "./voice/s_ko.mp3";
import s_win from "./voice/s_win.mp3";
import s_cheer from "./voice/s_cheer.mp3";
import s_intro from "./voice/s_intro.mp3";
import { audioContext, bus } from "./audio";
import round1 from "./voice/round1.mp3";
import round2 from "./voice/round2.mp3";
import round3 from "./voice/round3.mp3";
import round4 from "./voice/round4.mp3";
import round5 from "./voice/round5.mp3";
import round6 from "./voice/round6.mp3";
import round7 from "./voice/round7.mp3";
import fight from "./voice/fight.mp3";
import ko from "./voice/ko.mp3";
import perfect from "./voice/perfect.mp3";
import win from "./voice/win.mp3";
import lose from "./voice/lose.mp3";
import boss from "./voice/boss.mp3";
import uno from "./voice/uno.mp3";
import dos from "./voice/dos.mp3";
import tres from "./voice/tres.mp3";
const CLIPS = { hit1: hit1Sfx, hit2: hit2Sfx, hit3: hit3Sfx, block: blockSfx, superhit: superhitSfx, fall: fallSfx, wall: wallSfx, snap: snapSfx, round1, round2, round3, round4, round5, round6, round7, fight, ko, perfect, win, lose, boss, uno, dos, tres, ready, finalround, finalfight, winner, victory, defeat, gameover, a_atk, a_hurt, a_spec, a_ko, a_win, a_cheer, a_intro, k_atk, k_hurt, k_spec, k_ko, k_win, k_cheer, k_intro, s_atk, s_hurt, s_spec, s_ko, s_win, s_cheer, s_intro };
export type Clip = keyof typeof CLIPS;

// Luchadoras (ids del elenco): Lyra, Glacia, Carmesí, Sombra Letal, Reina del Hielo, Cyra, Hechicera, Serena, Ángel, Psíquica y Nayra.
const FEMALE = new Set(["f5", "f7", "f9", "f11", "f13", "f17", "f19", "f22", "f26", "f28", "f31"]);

type SoundKind = "hit" | "block" | "guardBreak" | "parry" | "shield" | "riposte" | "armor" | "super" | "hazard" | "assist" | "bromBlast" | "eclipseBlast" | "aldricSlam" | "aldricSwords" | "aldricTick" | "aldricBlade" | "aldricRoar" | "superflash";

/** Tiny synthesized arcade SFX: no external files, network or Android permissions. */
export class ArcadeSound {
  private context: AudioContext | null = null;
  private muted = false;
  private disposed = false;
  private generation = 0;
  private pendingTimers = new Set<number>();
  private sampledSources = new Set<AudioBufferSourceNode>();
  private voiceSources = new Set<AudioBufferSourceNode>();
  private efforts = new Map<string,AudioBuffer>();
  private narration:Promise<void> = Promise.resolve();

  private stopSources(){
    this.generation++;
    for(const id of this.pendingTimers)window.clearTimeout(id);
    this.pendingTimers.clear();
    for(const group of [this.sampledSources,this.voiceSources,this.cueSources]){
      for(const src of group){try{src.stop();}catch{}}
      group.clear();
    }
    this.free=0;
    this.narration=Promise.resolve();
  }
  private canPlay(){return !this.muted&&!this.disposed&&!globalThis.document?.hidden;}
  private bufferSource(ctx:AudioContext,b:AudioBuffer,channel:"voice"|"sfx",vol:number,rate=1,when=ctx.currentTime){
    const group=channel==="voice"?this.voiceSources:this.sampledSources;
    if(!this.canPlay()||ctx.state!=="running"||group.size>=(channel==="voice"?5:16))return false;
    const src=ctx.createBufferSource(),g=ctx.createGain();
    src.buffer=b;src.playbackRate.value=rate;g.gain.value=vol;
    src.connect(g).connect(bus(channel));group.add(src);
    src.onended=()=>{group.delete(src);src.disconnect();g.disconnect();};
    src.start(when);return true;
  }


  private buffers = new Map<Clip, Promise<AudioBuffer>>();
  private cueBuffers=new CueCache<AudioBuffer>();
  private cueLast=new Map<string,number>();
  private cueSources=new Set<AudioBufferSourceNode>();
  /** Original Foley, mixed only on the existing SFX bus. Bounded polyphony. */
  cue(kind:CombatCue,id:string,side=0,volume=1){
    if(!this.canPlay()||!getEnhancedSfxEnabled())return;
    try{
      const ctx=this.context??audioContext();
      if(ctx.state!=="running"||this.cueSources.size>=8)return;
      const now=ctx.currentTime,key=kind+":"+side;
      if(now-(this.cueLast.get(key)??-10)<(kind==="step"?.12:.065))return;
      const {motion:style,element}=presentationOf(id),cacheKey=kind+":"+style+(kind==="awakening"?":"+element:"");
      let buffer=this.cueBuffers.get(cacheKey);
      if(!buffer){
        const pcm=kind==="awakening"?makeElementAwakening(element,style,ctx.sampleRate):makeCombatCue(kind,style,ctx.sampleRate);
        buffer=ctx.createBuffer(1,pcm.length,ctx.sampleRate);
        buffer.getChannelData(0).set(pcm);this.cueBuffers.set(cacheKey,buffer,pcm.byteLength);
      }
      const src=ctx.createBufferSource(),gain=ctx.createGain();
      src.buffer=buffer;gain.gain.value=Math.max(0,Math.min(1,volume))*.64;
      src.connect(gain).connect(bus("sfx"));
      this.cueSources.add(src);this.cueLast.set(key,now);
      src.onended=()=>{this.cueSources.delete(src);src.disconnect();gain.disconnect();};
      src.start(now);
    }catch{/* sound is optional */}
  }

  private unlock = () => { if (this.context?.state === "suspended") void this.context.resume().catch(() => {}); };

  private visibility = () => {if(globalThis.document?.hidden)this.stopSources();};
  constructor() {
    void this.preload().catch(()=>{}); window.addEventListener("pointerdown", this.unlock);
    globalThis.document?.addEventListener("visibilitychange",this.visibility);
  }

  private async preload() {
    const ctx = (this.context ??= audioContext());
    for (const name of Object.keys(CLIPS) as Clip[]) {
      if (!this.buffers.has(name)) {
        const pending=fetch(CLIPS[name]).then((r) => {if(!r.ok)throw new Error("audio unavailable");return r.arrayBuffer();}).then((d) => ctx.decodeAudioData(d));
        void pending.catch(()=>{});this.buffers.set(name,pending);
      }
    }
  }

  private free = 0;
  private last = new Map<string, number>();

  /** Orden estable aunque los MP3 terminen de cargar en distinto orden. */
  narrate(...names: Clip[]) {
    if(!this.canPlay())return;
    const generation=this.generation;
    this.narration=this.narration.then(async()=>{
      const ctx=this.context??=audioContext();
      for(const name of names){
        const b=await this.buffers.get(name)?.catch(()=>undefined);
        if(generation!==this.generation||!this.canPlay())return;
        if(!b)continue;
        const when=Math.max(this.free,ctx.currentTime);
        if(when-ctx.currentTime>3)continue; // do not queue obsolete announcements
        if(this.bufferSource(ctx,b,"voice",1,1,when))this.free=when+b.duration+.05;
      }
    }).catch(()=>{});
  }

  /** Unique original efforts for combat; supplied speech clips for dialogue. */
  shout(id: string, line: "atk" | "hurt" | "spec" | "ko" | "win" | "cheer" | "intro", delay = 0) {
    if(!this.canPlay())return;
    let sum=0;for(const c of id)sum=(sum*31+c.charCodeAt(0))>>>0;
    const base=FEMALE.has(id)?"s":sum%2?"a":"k";
    const now=performance.now(),key=id+":"+line;
    if(now-(this.last.get(key)??-10000)<(line==="hurt"?720:900))return;
    this.last.set(key,now);
    const timer=window.setTimeout(()=>{
      this.pendingTimers.delete(timer);
      if(!this.canPlay())return;
      if(originalEffortsEnabled()&&(line==="atk"||line==="hurt"||line==="spec"||line==="ko")){
        try{
          const ctx=this.context??=audioContext();
          if(ctx.state!=="running")return;
          const cacheKey=id+":"+line;
          let b=this.efforts.get(cacheKey);
          if(!b){const pcm=synthEffort(id,line as Effort);b=ctx.createBuffer(1,pcm.length,EFFORT_RATE);b.getChannelData(0).set(pcm);this.efforts.set(cacheKey,b);}
          this.bufferSource(ctx,b,"voice",line==="spec"?.75:.57);
          return;
        }catch{/* supplied clips remain a fallback */}
      }
      this.voice(`${base}_${line}` as Clip,base==="s"?1:.9,base==="s"?.94+(sum%16)/100:.8+(sum%45)/100);
    },Math.max(0,delay));
    this.pendingTimers.add(timer);
  }

  /** Efectos cortos: barrido de tono. */
  fx(from: number, to: number, len: number, type: OscillatorType = "triangle", vol = 0.2) {
    if (!this.canPlay()) return;
    const ctx = (this.context ??= audioContext());
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(bus("sfx"));
    o.start(t);
    o.stop(t + len);
  }

  /** Efecto grabado: bounded sources, canceled if the battle ends. */
  sample(name: Clip, vol = 1) {
    if(!this.canPlay())return;
    try{
      const ctx=this.context??=audioContext(),generation=this.generation;
      void this.buffers.get(name)?.then(b=>{
        if(generation!==this.generation||this.context!==ctx)return;
        this.bufferSource(ctx,b,"sfx",vol,.95+Math.random()*.1);
      }).catch(()=>{});
    }catch{}
  }

  setMuted(value: boolean) {if(value&&!this.muted)this.stopSources();this.muted=value;}

  voice(name: Clip, volume = 1, rate = 1) {
    if(!this.canPlay())return;
    try{
      const ctx=this.context??=audioContext(),generation=this.generation;
      let buffer=this.buffers.get(name);
      if(!buffer){buffer=fetch(CLIPS[name]).then(r=>{if(!r.ok)throw Error("audio unavailable");return r.arrayBuffer();}).then(d=>ctx.decodeAudioData(d));this.buffers.set(name,buffer);}
      void buffer.then(b=>{if(generation===this.generation&&this.context===ctx)this.bufferSource(ctx,b,"voice",volume,rate);}).catch(()=>{});
    }catch{}
  }

  /** Transformación (tono que sube) o lanzamiento de un poder (ráfaga). */
  magic(kind: "transform" | "power",identity?:{id:string;side:0|1}) {
    if (!this.canPlay()) return;
    if(kind==="transform"&&identity&&getEnhancedSfxEnabled()){
      try{
        const ctx=this.context??=audioContext(),generation=this.generation;
        if(ctx.state==="running")this.cue("awakening",identity.id,identity.side,.9);
        else void ctx.resume().then(()=>{if(this.generation===generation&&this.context===ctx)this.cue("awakening",identity.id,identity.side,.9);}).catch(()=>{});
      }catch{/* optional sound */}
      return;
    }
    try {
      this.context ??= audioContext();
      const ctx = this.context;
      void ctx.resume();
      const now = ctx.currentTime;
      const long = kind === "transform";
      const len = long ? 1.1 : 0.35;
      for (const mult of long ? [1, 1.5, 2.01] : [1, 1.03]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime((long ? 90 : 700) * mult, now);
        osc.frequency.exponentialRampToValueAtTime((long ? 720 : 140) * mult, now + len);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.09, now + (long ? 0.7 : 0.03));
        gain.gain.exponentialRampToValueAtTime(0.001, now + len);
        osc.connect(gain).connect(bus("sfx"));
        osc.start(now);
        osc.stop(now + len);
      }
    } catch {
      // El audio es opcional.
    }
  }

  /** Estallido original sintetizado: golpe seco, grave descendente y
   * cola de ruido filtrado. No es música ni requiere otro archivo. */
  private detonation(eclipse:boolean){
    try{
      const ctx=(this.context??=audioContext());
      if(ctx.state==="suspended")void ctx.resume();
      const now=ctx.currentTime,len=eclipse?.65:1.18;
      const out=bus("sfx");
      this.fx(eclipse?138:96,32,len,"triangle",.29);
      if(!eclipse)this.fx(62,28,.85,"sine",.25);
      this.fx(eclipse?490:280,eclipse?82:43,eclipse?.23:.37,"sawtooth",.10);
      const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*len),ctx.sampleRate);
      const data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++){
        const u=i/data.length;
        // Una cola rápida y otra más grave, evitando cortes y saturación.
        data[i]=(Math.random()*2-1)*(Math.exp(-u*15)*.72+Math.exp(-u*5)*.28);
      }
      const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      noise.buffer=buffer;filter.type="lowpass";
      filter.frequency.setValueAtTime(eclipse?2600:1800,now);
      filter.frequency.exponentialRampToValueAtTime(eclipse?360:230,now+len);
      gain.gain.setValueAtTime(.31,now);gain.gain.exponentialRampToValueAtTime(.001,now+len);
      noise.connect(filter).connect(gain).connect(out);noise.start(now);noise.stop(now+len);
    }catch{/* Audio opcional. */}
  }

  play(kind: SoundKind, characterId = "", strength = 0, attack: "punch" | "kick" = "punch") {
    if (!this.canPlay() || typeof window === "undefined") return;
    if(kind==="bromBlast"||kind==="eclipseBlast"){this.detonation(kind==="eclipseBlast");return;}
    if(kind==="aldricRoar"){
      this.fx(142,54,.66,"sawtooth",.11);this.fx(218,92,.42,"triangle",.07);this.fx(340,68,.32,"sawtooth",.065);
      return;
    }
    if(kind==="aldricTick"){this.fx(strength?620:420,86,.085,"triangle",.085);return;}
    if(kind==="aldricBlade"){this.fx(strength?1150:830,280,.085,"triangle",.075);return;}
    if(kind==="aldricSlam"){this.detonation(false);this.fx(720,64,.28,"sawtooth",.11);return;}
    if(kind==="aldricSwords"){this.fx(960,240,.23,"triangle",.18);this.fx(540,130,.30,"triangle",.12);return this.sample("superhit");}
    // Golpes grabados; el resto de efectos sigue sintetizado.
    if(kind==="armor"){this.cue("armor",characterId,2,.55);return;}
    if(kind==="guardBreak"||kind==="parry"||kind==="shield"||kind==="riposte"){
      this.cue(kind,characterId,2,.78);return this.sample("block");
    }
    if (kind === "block") {this.cue("guard",characterId,2,.6);return this.sample("block");}
    if (kind === "superflash") {
      // Barrido metálico ascendente + golpe grave, sintetizado.
      this.fx(220, 1800, .3, "sawtooth", .07); this.fx(880, 2600, .24, "triangle", .06); this.fx(110, 45, .36, "sine", .18);
      return;
    }
    if (kind === "super") {
      this.elemental(characterId);
      return this.sample("superhit");
    }
    // F153: un único sonido inmediato por contacto confirmado. No MP3 tardío.
    if (kind === "hit") {
      const heavy = strength > 0;
      const cue = attack === "kick" ? "impactKick" : "impactPunch";
      this.cue(cue, characterId, attack === "kick" ? 1 : 0, heavy ? 1 : .72);
      return;
    }
    try {
      const AudioCtor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.context ??= audioContext();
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
      const profile = kind === "hazard" ? [72, 28, 0.32, "triangle"] : [330, 120, 0.18, "sine"];
      osc.type = profile[3] as OscillatorType;
      osc.frequency.setValueAtTime((profile[0] as number) * tone, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, (profile[1] as number) * tone), now + (profile[2] as number));
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (profile[2] as number));
      osc.connect(filter).connect(gain).connect(bus("sfx"));
      osc.start(now);
      osc.stop(now + (profile[2] as number) + 0.02);


    } catch {
      // Audio is optional: unsupported devices continue playing silently.
    }
  }

  private lastElement = 0;

  /** Sonido propio de cada elemento (sintetizado, sin archivos). */
  private elemental(id: string, power = 1) {
    const name = [...CHARACTERS, BOSS].find((c) => c.id === id)?.name ?? "";
    const el = name === "Rey Aldric" ? "espada" : ELEMENT_BY_NAME[name] ?? "sombra";
    const ctx = (this.context ??= audioContext());
    const t = ctx.currentTime;
    if (t - this.lastElement < 0.14) return; // los golpes múltiples no se amontonan
    this.lastElement = t;

    const envelope = (node: AudioNode, at: number, len: number, vol: number) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol * power, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      node.connect(g).connect(bus("sfx"));
    };
    const tone = (type: OscillatorType, from: number, to: number, len: number, vol: number, delay = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(from, t + delay);
      o.frequency.exponentialRampToValueAtTime(to, t + delay + len);
      envelope(o, t + delay, len, vol);
      o.start(t + delay);
      o.stop(t + delay + len);
    };
    const noise = (type: BiquadFilterType, from: number, to: number, len: number, vol: number) => {
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(to, t + len);
      src.connect(f);
      envelope(f, t, len, vol);
      src.start(t);
    };

    switch (el) {
      case "fuego": noise("lowpass", 2600, 180, 0.55, 0.5); tone("sawtooth", 130, 45, 0.4, 0.12); break;
      case "hielo": [2300, 3100, 4200, 2700].forEach((f, i) => tone("sine", f, f * 0.92, 0.22, 0.14, i * 0.05)); noise("highpass", 5000, 7000, 0.2, 0.12); break;
      case "rayo": for (let i = 0; i < 6; i++) tone("square", 300 + Math.random() * 1800, 90, 0.06, 0.12, i * 0.045); noise("highpass", 3000, 1200, 0.35, 0.3); break;
      case "sombra": tone("sawtooth", 220, 32, 0.6, 0.22); tone("sine", 110, 28, 0.7, 0.3); break;
      case "luz":
      case "arcano": [523, 784, 1047, 1568].forEach((f, i) => tone("triangle", f, f * 1.5, 0.35, 0.1, i * 0.04)); break;
      case "viento": noise("bandpass", 300, 2600, 0.5, 0.5); break;
      case "hojas": noise("bandpass", 4200, 1400, 0.35, 0.35); tone("triangle", 320, 160, 0.2, 0.1); break;
      case "espada": [2600, 3900, 5200].forEach((f) => tone("sine", f, f * 0.97, 0.45, 0.09)); noise("highpass", 6000, 2500, 0.18, 0.25); break;
      default: tone("square", 900, 700, 0.18, 0.1); tone("square", 1340, 1100, 0.22, 0.07); noise("lowpass", 900, 120, 0.3, 0.4); // metal y tierra
    }
  }

  dispose() {
    window.removeEventListener("pointerdown", this.unlock);
    globalThis.document?.removeEventListener("visibilitychange",this.visibility);
    this.disposed=true;this.stopSources();this.efforts.clear();
    // El contexto pertenece a audio.ts: también lo usan música y voces.
    // No cerrarlo al salir de un combate o al remontar el componente.
    this.muted = true;
    this.context = null;
    this.buffers.clear();
    for(const src of this.cueSources){try{src.stop();}catch{}}
    this.cueSources.clear();this.cueBuffers.clear();this.cueLast.clear();
  }
}
