import { DRAGON, SWORDS, aldricKind, aldricHitWeight, aldricCapturedMeter, hitTimes, sequenceEnd, makeAldricSequence, dragonTarget, swordsTarget, swordRay, type AldricSequence } from "./aldric/sequence";
import { ALDRIC_ID, ALDRIC_MOVES, isAldricPower } from "./aldric/config";
import { introLine, winLine } from "./phrases";
import { BROM_ID, BROM_MOVES, BROM_TRANSFORMATION } from "./brom/config";
import { hitDamage, totalDamage, isNormal, MAX_POWER_DAMAGE } from "./damage";
import { guardCost, HIDDEN_HP, projectileLevel } from "./combatRules";
import { BROM_SEQUENCE, BROM_STRIKES, bromStrikeIndex, bromStrikeGap, bromSequenceDamage, bromSequencePose, type BromDesperation } from "./brom/desperation";
import { superFlashDuration, type SuperFlash } from "./superFlash";
import type { DefSpec } from "./defenses";
import { lerpPose, targetPose } from "./pose";
import { CpuBrain, recordCpuMatch } from "./ai";
import { dummyCommand, practiceSpawns, type PracticePosition, type DummyMode, type PracticeFeedback } from "./training";
import { BOSS, CHARACTERS } from "./characters";
import { Fighter, Projectile, overlaps, type Rect } from "./fighter";
import type { InputSource } from "./input";
import { CAM_ZOOM, GROUND_Y, LEFT_WALL, RIGHT_WALL, ROUND_TIME, WIDTH, noCommand } from "./types";
import type { Command, Difficulty, StageDef } from "./types";
import type { CharacterDef, MoveDef } from "./characters";

export interface MatchConfig {
  teams: [CharacterDef[], CharacterDef[]];
  stage: StageDef;
  difficulty: Difficulty;
  player2: "cpu" | "human" | "dummy";
  /** Supervivencia: el rival se renueva sin parar y cada vez es más duro. */
  survival?: boolean;
  /** Entrenamiento: vida infinita, sin tiempo, rival inmóvil. */
  training?: boolean;
  /** Formato de equipos: 2v2 o 3v3 con relevos. */
  teamSize?: 1 | 2 | 3;
}

export type Phase = "intro" | "fight" | "ko" | "end";

/** Render-only metadata from the actual overlap, never consulted by gameplay. */
export type ContactPoint = {x:number;y:number};
export type ContactMark = ContactPoint & { type:"strike"|"guard"|"shield"|"parry"|"counter"|"break"|"armor"; id:string; dir:1|-1 };
function contactPoint(a:Rect,b:Rect):ContactPoint {
  return {x:(Math.max(a.x,b.x)+Math.min(a.x+a.w,b.x+b.w))/2,y:(Math.max(a.y,b.y)+Math.min(a.y+a.h,b.y+b.h))/2};
}
function markContact(point:ContactPoint|undefined,type:ContactMark["type"],id:string,dir:1|-1,move:MoveDef):ContactMark|undefined {
  // Royal capture cinematics retain their dedicated exact impact timelines.
  if(!point||isAldricPower(move.id)||move.id===BROM_MOVES.ultimate)return;
  return {...point,type,id,dir};
}
export interface Effect {
  contact?: ContactMark;
  /** Visual only: verified completion of the full personal route, or counter hit. */
  contactAccent?: "signature"|"counter";
  /** Tamaño del destello según la fuerza del golpe. */
  size?: number;
  /** Solo visual: quién lo produjo, su color y hacia dónde va. */
  who?: string;
  moveId?: string;
  hitIndex?: number;
  hitDir?: 1|-1;
  ult?: boolean;
  color?: string;
  to?: { x: number; y: number };
  x: number;
  y: number;
  t: number;
  kind: "hit" | "block" | "shot" | "super" | "max" | "bromBlast" | "bromEclipse" | "aldricSlam" | "aldricSwordsHit" | "aldricContact";
}

export interface Popup {
  x: number;
  y: number;
  t: number;
  text: string;
  color: string;
}

export interface EngineEvent {
  type: "matchEnd";
  winner: 0 | 1;
  wins: number;
}

const clampX = (x: number) => Math.max(LEFT_WALL + 30, Math.min(RIGHT_WALL - 30, x));

function rivalryLine(a: string, b: string): string | null {
  const pair = [a, b].sort().join("|");
  const rivalries: Record<string, string> = {
    [ ["Rey Aldric", "Rey Oscuro"].sort().join("|") ]: "Una antigua rivalidad decidirá este combate.",
    [ ["Brom", "Titán Esmeralda"].sort().join("|") ]: "La fuerza contra la resistencia: nadie retrocede.",
    [ ["Lyra", "Ícaro Fénix"].sort().join("|") ]: "Dos llamas se enfrentan por la supremacía.",
    [ ["Comandante Vex", "Cyra"].sort().join("|") ]: "Una disputa táctica llega al campo de batalla.",
    [ ["Samurai Hideo", "Asesino Sombrío"].sort().join("|") ]: "Honor y sombras se cruzan una vez más.",
    [ ["Reina del Hielo", "Guerrera Glacia Celeste"].sort().join("|") ]: "El poder glacial será puesto a prueba.",
  };
  return rivalries[pair] ?? null;
}

/** Presentación: cada luchador habla por turno antes de "¡PELEA!". */
export const INTRO_TURN = 1.3;
export const INTRO_TIME = INTRO_TURN * 2 + 0.8;
/** El ganador posa y dice su frase antes del siguiente combate. */
const KO_TIME = 3.2;

/** A 3 vs 3 match: each battle is a 1 vs 1 fight; losers are eliminated, winners keep their damage. */
export class FightEngine {
  readonly config: MatchConfig;
  readonly teams: [Fighter[], Fighter[]];
  fighters: [Fighter, Fighter];
  projectiles: Projectile[] = [];
  /** Combo cinematográfico exclusivo de Brom, solo después de confirmar el primer golpe. */
  bromDesperation: BromDesperation | null = null;
  aldricDragon: AldricSequence | null = null;
  aldricSwords: AldricSequence | null = null;
  get aldricSequence(){return this.aldricDragon??this.aldricSwords;}
  trainingLowHealth = false;
  trainingDummy: DummyMode = "idle";
  trainingPosition: PracticePosition = "classic";
  trainingFeedback: PracticeFeedback | null = null;
  effects: Effect[] = [];
  popups: Popup[] = [];
  /** Hits and damage of the combo each side is currently landing. */
  comboHits: [number, number] = [0, 0];
  comboDamage: [number, number] = [0, 0];
  /** Técnicas acertadas en el combo actual (guía de Entrenamiento). */
  comboMoves: [string[], string[]] = [[], []];
  private comboMoveKey: [string, string] = ["", ""];
  comboShow: [number, number] = [0, 0];
  /** Survival mode: opponents beaten so far. */
  wins = 0;
  phase: Phase = "intro";
  phaseTime = 0;
  battle = 0;
  timeLeft = ROUND_TIME;
  message = "";
  messageSub = "";
  paused = false;
  shake = 0;
  /** Pausa breve al conectar un golpe: da peso al impacto. */
  hitstop = 0;
  /** Congelado de activación de una supertécnica. */
  superFlash: SuperFlash | null = null;
  flashTime = 0;
  flashColor = "#ffffff";
  matchWinner: 0 | 1 | null = null;
  /** Local instant replay records resolved commands; override never reads live buttons or CPU. */
  onCommands: ((commands:[Command,Command])=>void)|null=null;
  replayCommands: (()=>[Command,Command])|null=null;
  onEvent: ((e: EngineEvent) => void) | null = null;
  private brain: CpuBrain | null;
  private difficulty: Difficulty;
  private baseDifficulty: Difficulty;
  private input: InputSource;
  private roundWinner: 0 | 1 | null = null;
  private clock = 0;
  private tapC: [number, number] = [-10, -10];
  private tapD: [number, number] = [-10, -10];
  private swapCooldown: [number, number] = [0, 0];
  private assistCooldown: [number, number] = [0, 0];
  private teamAttackCooldown: [number, number] = [0, 0];
  private bossAreaClock = 0;
  private bossAreaWarned = false;
  /** Tracks the last distinct special landed by each side for two-power fusion. */
  private lastPowerHit: [ { id: string; time: number } | null, { id: string; time: number } | null ] = [null, null];
  /** Presentación cinematográfica del remate final. */
  finisher: { name: string; color: string; time: number } | null = null;
  /** Temporizador de peligros ambientales; solo el volcán tiene erupción activa. */
  stageHazardTime = 0;
  stageHazardWarning = false;
  onSound: ((kind: "hit" | "block" | "guardBreak" | "parry" | "shield" | "riposte" | "armor" | "super" | "hazard" | "assist" | "bromBlast" | "eclipseBlast" | "aldricSlam" | "aldricSwords" | "aldricTick" | "aldricBlade" | "aldricRoar" | "superflash", characterId?: string, strength?: number, attack?: "punch" | "kick") => void) | null = null;
  onMagic: ((kind: "transform" | "power", identity?:{id:string;side:0|1}) => void) | null = null;

  constructor(config: MatchConfig, input: InputSource) {
    this.config = config;
    this.input = input;
    const teamSize = config.teamSize ?? 3;
    const t0 = config.teams[0].slice(0, teamSize).map((c, i) => new Fighter(c, 0, LEFT_WALL + 180, 1, i));
    const t1 = config.teams[1].slice(0, teamSize).map((c, i) => new Fighter(c, 1, RIGHT_WALL - 180, -1, i));
    this.baseDifficulty = config.difficulty;
    this.difficulty = { ...config.difficulty };
    const cpuScale = config.player2 === "cpu" ? config.difficulty.damageScale : 1;
    for (const f of t1) f.damageScale = cpuScale * (f.char.boss ? 1.1 : 1);
    this.teams = [t0, t1];
    this.fighters = [t0[0], t1[0]];
    this.brain = config.player2 === "cpu" ? new CpuBrain(this.difficulty) : null;
    this.startBattle();
  }

  setPaused(value: boolean) {
    this.paused = value;
  }

  /** Restarts a training drill without rebuilding the React scene. */
  resetTraining() {
    if (!this.config.training) return;
    const [a, b] = this.fighters;
    const [ax,bx,face]=practiceSpawns(this.trainingPosition,a.char.id);
    a.enter(ax,face); b.enter(bx,face===1?-1:1);
    a.trans = b.trans = 100;
    this.hitstop = 0;
    this.superFlash = null;
    a.hp = a.maxHp;
    b.hp = b.maxHp;
    a.power = a.powerCapacity;
    b.power = b.powerCapacity;
    this.trainingLowHealth=false;
    this.trainingFeedback=null;
    a.eliminated = false;
    b.eliminated = false;
    this.bromDesperation = null;
    this.aldricDragon = null;
    this.aldricSwords = null;
    this.projectiles = [];
    this.effects = [];
    this.popups = [];
    this.comboHits = [0, 0];
    this.comboDamage = [0, 0];
    this.comboMoves = [[], []];
    this.comboMoveKey = ["", ""];
    this.comboShow = [0, 0];
    this.lastPowerHit=[null,null];
    this.tapC=[-10,-10];this.tapD=[-10,-10];
    this.timeLeft = ROUND_TIME;
    this.phase = "fight";
    this.phaseTime = 0;
    // El marcador y las barras ya confirman el reinicio. No cubrir el combate.
    this.message = "";
    this.messageSub = "";
    this.shake = 0; this.flashTime = 0; this.finisher = null;
    a.presenting = b.presenting = false;
    this.matchWinner = null;
    this.roundWinner = null;
    this.paused = false;
  }

  private startBattle() {
    const a = !this.fighters[0].eliminated
      ? this.fighters[0]
      : (this.teams[0].find((f) => !f.eliminated) ?? this.teams[0][0]);
    const b = !this.fighters[1].eliminated
      ? this.fighters[1]
      : (this.teams[1].find((f) => !f.eliminated) ?? this.teams[1][0]);
    this.fighters = [a, b];
    const practiceBrom = this.config.training && a.char.id === BROM_ID;
    a.enter(practiceBrom ? WIDTH / 2 - 55 : a.char.id===ALDRIC_ID && this.config.training ? WIDTH/2-120 : LEFT_WALL + 180, 1);
    b.enter(practiceBrom ? WIDTH / 2 + 55 : a.char.id===ALDRIC_ID && this.config.training ? WIDTH/2+120 : RIGHT_WALL - 180, -1);
    // Barra llena al empezar cada combate, para usar los superpoderes.
    for (const f of this.teams.flat()) {
      f.power = f.powerCapacity; // barra de súper
      f.trans = 100; // energía de transformación
    }
    this.bromDesperation = null;
    this.aldricDragon = null;
    this.aldricSwords = null;
    this.projectiles = [];
    this.effects = [];
    this.timeLeft = ROUND_TIME;
    this.phase = "intro";
    this.phaseTime = 0;
    this.roundWinner = null;
    this.shake = 0;
    this.hitstop = 0;
    this.superFlash = null;
    this.battle += 1;
    this.comboHits = [0, 0];
    this.comboDamage = [0, 0];
    this.comboMoves = [[], []];
    this.comboMoveKey = ["", ""];
    this.comboShow = [0, 0];
    this.popups = [];
    this.message = ""; // F153: sin contador visual al inicio
    const rivalry = rivalryLine(a.char.name, b.char.name);
    this.messageSub = rivalry
      ? `¡RIVALIDAD! ${rivalry}`
      : `EQUIPO ${this.teams[0].filter((f) => !f.eliminated).map((f) => f.char.name).join(" / ")}  VS  ${this.teams[1].filter((f) => !f.eliminated).map((f) => f.char.name).join(" / ")}`;
    this.brain?.reset();
    this.lastPowerHit = [null, null];
    this.finisher = null;
    this.stageHazardTime = 0;
    this.stageHazardWarning = false;
    this.bossAreaClock = 0;
    this.bossAreaWarned = false;
  }

  /** Último luchador en pie de cada equipo. */
  isFinalRound(): boolean {
    return this.battle > 1 && this.teams.every((t) => t.filter((f) => !f.eliminated).length === 1);
  }

  battleLabel(): string {
    if (this.config.training) return "ENTRENAMIENTO";
    if (this.fighters[1].char.boss) return "¡JEFE FINAL!";
    if (this.config.survival) return `RACHA ${this.wins}`;
    return `ROUND ${this.battle}`;
  }

  step(dt: number) {
    if (this.paused || this.phase === "end") {
      this.input.consumePresses();
      return;
    }
    // Activación de super: el combate se detiene y las pulsaciones se conservan.
    if (this.superFlash) {
      this.superFlash.time += dt;
      this.flashTime = Math.max(0, this.flashTime - dt);
      if (this.superFlash.time >= this.superFlash.duration) this.superFlash = null;
      return;
    }
    // Congelado por impacto: no se consumen las pulsaciones, así no se pierden botones.
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    this.phaseTime += dt;
    if (this.finisher) this.finisher.time += dt;
    this.flashTime = Math.max(0, this.flashTime - dt);
    for (const e of this.effects) e.t += dt;
    // El rayo final del dragón hace temblar la pantalla mientras cae.
    if (this.effects.some((e) => e.kind === "aldricSlam" && e.t > .45 && e.t < 1.15)) this.shake = Math.max(this.shake, 14);
    this.effects = this.effects.filter((e) => e.t < (e.kind==="bromBlast" ? 1.45 : e.kind==="bromEclipse" ? 1.18 : e.kind==="aldricSlam" ? 1.75 : e.kind==="aldricSwordsHit" ? 1.05 : e.kind==="aldricContact" ? .23 : e.ult ? 0.85 : 0.5));
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < 0.9);
    for (const i of [0, 1] as const) this.comboShow[i] = Math.max(0, this.comboShow[i] - dt);
    this.shake = Math.max(0, this.shake - dt * 30);

    if (this.phase === "intro") {
      this.message = this.phaseTime < INTRO_TURN * 2 ? "" : "¡PELEA!";
      this.presentFighters(dt);
      this.updateFighters(dt, noCommand(), noCommand());
      if (this.phaseTime >= INTRO_TIME) {
        for (const f of this.fighters) f.presenting = false;
        this.phase = "fight";
        this.phaseTime = 0;
        this.message = "";
      }
    } else if (this.phase === "ko") {
      this.updateFighters(dt, noCommand(), noCommand());
      this.updateProjectiles(dt);
      // Victoria sin recibir daño.
      if (this.roundWinner !== null && this.phaseTime >= 1.1 && this.fighters[this.roundWinner].hp >= this.fighters[this.roundWinner].maxHp) this.message = "¡PERFECTO!";
      if (this.phaseTime >= (this.roundWinner === null ? 2.2 : KO_TIME)) this.finishBattle();
    } else if (this.bromDesperation) {
      // La presa y el atacante permanecen en la escena; reloj, cambios de
      // equipo, proyectiles y peligros quedan en pausa durante la secuencia.
      this.input.poll();
      this.advanceBromDesperation(dt);
    } else if(this.aldricSequence){
      this.input.poll();
      this.advanceAldricSequence(dt);
    } else {
      if (this.config.training) this.refillTraining(dt);
      else this.timeLeft = Math.max(0, this.timeLeft - dt / 1.3); // el reloj sigue en segundos reales
      const [c1, c2] = this.replayCommands?this.replayCommands():this.readCommands(dt);
      this.onCommands?.([c1,c2]);
      this.clock += dt;
      this.handleSwap(0, dt, c1);
      this.handleAssist(0, dt, c1);
      this.handleTeamAttack(0, dt, c1);
      if (this.config.player2 === "human") { this.handleSwap(1, dt, c2); this.handleAssist(1, dt, c2); this.handleTeamAttack(1, dt, c2); }
      this.updateFighters(dt, c1, c2);
      this.spawnShots();
      this.updateProjectiles(dt);
      this.resolveHits();
      if (!this.bromDesperation && !this.aldricSequence) {
        this.updateStageHazard(dt);
        this.separate();
        this.checkRoundEnd();
      }
    }

    this.processEvents();
    this.input.consumePresses();
  }

  private humanCommand(p: 0 | 1): Command {
    const i = this.input;
    const left = i.isHeld(p, "left");
    const right = i.isHeld(p, "right");
    const moveX: -1 | 0 | 1 = right && !left ? 1 : left && !right ? -1 : 0;
    const s1 = i.wasPressed(p, "s1");
    const s2 = i.wasPressed(p, "s2");
    const s3 = i.wasPressed(p, "s3");
    const s4 = i.wasPressed(p, "s4");
    const s5 = i.wasPressed(p, "s5");
    const s6 = i.wasPressed(p, "s6");
    const d1 = i.wasPressed(p, "d1");
    const d2 = i.wasPressed(p, "d2");
    const d3 = i.wasPressed(p, "d3");
    const d4 = i.wasPressed(p, "d4");
    return {
      moveX,
      down: i.isHeld(p, "down"),
      jump: i.wasPressed(p, "up"),
      upHeld: i.isHeld(p,"up"),
      a: i.wasPressed(p, "a"),
      b: i.wasPressed(p, "b"),
      c: i.wasPressed(p, "c"),
      d: i.wasPressed(p, "d"),
      special: s1 ? 0 : s2 ? 1 : s3 ? 2 : s4 ? 3 : s5 ? 4 : s6 ? 5 : -1,
      defense: d1 ? 0 : d2 ? 1 : d3 ? 2 : d4 ? 3 : -1,
      super: i.wasPressed(p, "sup"),
      trans: i.wasPressed(p, "trans"),
      taunt: i.wasPressed(p, "taunt"),
      grab: i.wasPressed(p, "grab"),
      evade: i.wasPressed(p, "evade"),
      parry: i.wasPressed(p, "parry"),
      assist: i.wasPressed(p, "assist"),
      team: i.wasPressed(p, "team"),
    };
  }

  private readCommands(dt: number): [Command, Command] {
    this.input.poll();
    const c1 = this.humanCommand(0);
    const c2 = this.brain
      ? this.brain.decide(dt, this.fighters[1], this.fighters[0])
      : this.config.player2 === "dummy"
        ? (this.config.training ? dummyCommand(this.trainingDummy, this.fighters[1], this.fighters[0], this.clock, dt) : noCommand())
        : this.humanCommand(1);
    if (this.brain && this.fighters[1].char.id !== BROM_ID && this.fighters[1].trans >= 100) c2.trans = true;
    const cpu = this.fighters[1];
    if (this.brain && cpu.char.id !== BROM_ID && cpu.transTime > 0 && cpu.novaReady && Math.abs(cpu.x - this.fighters[0].x) < 300) {c2.super = true;if(cpu.char.id===ALDRIC_ID)c2.down=false;}
    return [c1, c2];
  }

  private updateFighters(dt: number, c1: Command, c2: Command) {
    this.fighters[0].update(dt, c1, this.fighters[1]);
    this.fighters[1].update(dt, c2, this.fighters[0]);
  }

  setTrainingDummy(value: DummyMode) {
    if (this.config.training) this.trainingDummy = value;
  }

  setTrainingPosition(value: PracticePosition) {
    if(!this.config.training)return;
    this.trainingPosition=value;
    this.resetTraining();
  }

  setTrainingLowHealth(value: boolean) {
    if(!this.config.training || this.bromDesperation || this.aldricSequence) return;
    this.trainingLowHealth=value;
    const f=this.fighters[0]; f.hp=f.maxHp*(value?HIDDEN_HP:1); f.power=f.powerCapacity;
  }

  /** Training: the player never runs out of health or power, the dummy heals once the combo ends. */
  private refillTraining(dt: number) {
    this.timeLeft = ROUND_TIME;
    const [a, b] = this.fighters;
    a.hp = a.maxHp*(this.trainingLowHealth?HIDDEN_HP:1);
    a.power = a.powerCapacity;
    a.gainTrans(40 * dt);
    if (b.stun <= 0 && b.downTimer <= 0 && b.blockStun <= 0 && !b.downPending) {
      b.hp = Math.min(b.maxHp, b.hp + 120 * dt);
      if (b.hp > b.maxHp - 1) b.hp = b.maxHp;
    }
    for (const i of [0, 1] as const) {
      const f = this.fighters[i];
      if(f.power<f.powerCapacity) f.gainPower(40*dt);
    }
  }

  private spawnShots() {
    for (const idx of [0, 1] as const) {
      const f = this.fighters[idx];
      const m = f.wantShot;
      if (!m) continue;
      const eclipse=m.id===BROM_MOVES.eclipse;
      const x = eclipse && f.bromEclipseX!==null ? f.bromEclipseX :
        m.id === BROM_MOVES.rupture && f.bromRuptureX !== null ? f.bromRuptureX : f.x + f.facing * 46;
      const dir=eclipse?(x>=f.x?1:-1):f.facing;
      this.projectiles.push(new Projectile(m, idx, x, dir));
      if(eclipse){
        // Detona en el lugar marcado, incluso si el adversario lo esquiva.
        // El daño real sigue dependiendo de la caja del proyectil.
        this.effects.push({x,y:GROUND_Y-62,t:0,kind:"bromEclipse",who:f.char.name,color:"#d52aff",ult:true});
        this.shake=Math.max(this.shake,10);
        this.onSound?.("eclipseBlast",f.char.id,2);
      }else this.effects.push({ x, y: f.y - 80, t: 0, kind: "shot" });
      if (f.transTime > 0 && f.char.id !== BROM_ID && !isAldricPower(m.id)) this.projectiles.push(new Projectile(m, idx, x - f.facing * 70, f.facing));
      f.wantShot = null;
      this.onMagic?.("power");
    }
  }

  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) p.update(dt);
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private resolveHits() {
    // Collect every hit first so simultaneous attacks both land (fair trades).
    const pending: Array<{ att: 0 | 1; dir: 1 | -1; move: MoveDef; point:ContactPoint }> = [];

    for (const idx of [0, 1] as const) {
      const att = this.fighters[idx];
      const def = this.fighters[1 - idx];
      const m = att.move;
      if (!m || m.kind === "projectile") continue;
      const slice = att.activeSlice();
      if (slice < 0 || slice < att.hitsDone) continue;
      if (m.grab && (!def.grounded || def.downTimer > 0)) continue;
      if (m.id === BROM_MOVES.ultimate && !def.grounded) continue;
      const hb = att.hitRect();
      if (!hb || !overlaps(hb, def.hurtbox)) continue;
      att.hitsDone = slice + 1;
      pending.push({ att: idx, dir: att.facing, move: m, point:contactPoint(hb,def.hurtbox) });
    }

    // Techniques marked as reflector or neutralizer interact with projectiles
    // using their active hitbox. Reflected shots cannot hit again in this step.
    const reflected:Projectile[]=[];
    const reflect=(p:Projectile,owner:0|1,x:number)=>{
      p.alive=false;
      const shot=new Projectile(p.move,owner,x,-p.dir as 1|-1);
      shot.height=p.height; reflected.push(shot);
      const f=this.fighters[owner];
      this.popups.push({x:f.x,y:f.y-150,t:0,text:"¡REFLEJO!",color:f.char.palette.glow});
      this.effects.push({x:p.x,y:GROUND_Y-p.height,t:0,kind:"block"});
    };
    for(const p of this.projectiles){
      if(!p.alive) continue;
      const idx=(1-p.owner) as 0|1, f=this.fighters[idx], m=f.move, hb=f.hitRect();
      if(!m||!hb||!overlaps(hb,p.box)||projectileLevel(m)<projectileLevel(p.move)) continue;
      if(m.reflectProjectiles) reflect(p,idx,p.x);
      else if(m.neutralizeProjectiles){p.alive=false;this.effects.push({x:p.x,y:GROUND_Y-p.height,t:0,kind:"block"});}
    }

    // Projectiles from opposite sides collide: the stronger one survives, equals cancel out.
    for (let i = 0; i < this.projectiles.length; i++) {
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (!a.alive || !b.alive || a.owner === b.owner || !overlaps(a.box, b.box)) continue;
        if (projectileLevel(a.move)>projectileLevel(b.move)) b.alive=false;
        else if (projectileLevel(a.move)<projectileLevel(b.move)) a.alive=false;
        else {
          a.alive = false;
          b.alive = false;
        }
        this.effects.push({ x: (a.x + b.x) / 2, y: GROUND_Y - a.height, t: 0, kind: "block" });
      }
    }

    for (const p of this.projectiles) {
      // quien está rodando, caído o invulnerable deja pasar el proyectil
      const target = this.fighters[1 - p.owner];
      if (target.invuln > 0 || target.downTimer > 0) continue;
      if (!p.alive) continue;
      const def = this.fighters[1 - p.owner];
      if (overlaps(p.box, def.hurtbox)) {
        if(def.defense?.reflect && def.facing===-p.dir && projectileLevel(p.move)<=2){
          reflect(p,(1-p.owner) as 0|1,p.x); def.defense=null;def.defTime=0;def.gainPower(10);continue;
        }
        p.alive = false;
        pending.push({ att: p.owner, dir: p.dir, move: p.move, point:contactPoint(p.box,def.hurtbox) });
      }
    }

    // Si ambos conectan en el mismo paso, se respeta el intercambio: no
    // atrapar a un rival mientras un golpe simultáneo interrumpe a Brom.
    for (const h of pending) {
      const traded = pending.some(other => other.att !== h.att);
      if(this.aldricSequence)break;
      this.applyHit(h.att, h.dir, h.move, !traded,h.point);
    }
    this.projectiles = [...this.projectiles.filter(p=>p.alive),...reflected];
  }

  private practiceFeedback(side:0|1, move:MoveDef, result:PracticeFeedback["result"]) {
    if(this.config.training)this.trainingFeedback={side,move:move.name,result};
  }

  private applyHit(attIdx: 0 | 1, dir: 1 | -1, move: MoveDef, allowCapture = true, point?:ContactPoint) {
    if (this.phase !== "fight") return;
    const att = this.fighters[attIdx];
    const def = this.fighters[1 - attIdx];
    if (def.ko || def.downTimer > 0 || def.invuln > 0) return;
    // Límite en el aire: 3 ataques extra tras un lanzamiento. El súper no se limita.
    const juggled = def.downPending && !def.grounded;
    const juggleKey = `${attIdx}:${move.id}:${att.moveSerial}`;
    if (!juggled) { def.juggleCount = 0; def.juggleKey = ""; }
    else if (move.button !== "super" && juggleKey !== def.juggleKey) {
      if (def.juggleCount >= 3) return;
      def.juggleCount++;
      def.juggleKey = juggleKey;
    }

    // Defensas especiales activas.
    const dd = def.defense;
    const isProj = move.kind === "projectile";
    if (dd && def.facing === -dir && !move.grab && !move.unblockable) {
      if (dd.type === "counter") {
        this.counterHit(attIdx, move, dd, point);
        return;
      }
      if (dd.type === "shield") {
        this.guardHit(attIdx, dir, move, dd, isProj, point);
        return;
      }
    }
    const buffMult = def.buff ? 1 - (def.buff.reduction ?? 0) : 1;

    // Highs/lows: lows must be blocked crouching, overheads standing. Throws ignore blocking.
    const wrongGuard =
      (move.level === "low" && !def.crouching) || (move.level === "overhead" && def.crouching);
    const facingAttack = def.facing === -dir;
    const missedGuard = wrongGuard && def.blocking && facingAttack && !move.unblockable;
    const perfectParry = def.parryWindow > 0 && facingAttack && !move.unblockable && !wrongGuard;
    const blocked = (def.blocking && facingAttack && !move.unblockable && !wrongGuard) || perfectParry;
    const fx = def.x - dir * 30;
    const fy = def.y - 90;
    const counter = !blocked && def.move !== null && def.moveTime < def.move.startup;
    const armored = !blocked && def.armor>0 && def.move!==null && !move.grab && move.button!=="super";
    const fresh = def.stun <= 0 && def.blockStun <= 0;

    att.confirmContact(move);

    if (blocked) {
      if (perfectParry) {
        this.onSound?.("parry", def.char.id);
        this.practiceFeedback(attIdx,move,"parry");
        def.parryWindow = 0;
        def.blockStun = 0;
        def.gainPower(22);
        att.stun = Math.max(att.stun, 0.34);
        att.blockStun = 0;
        att.move = null;
        att.vx = -dir * 95;
        this.popups.push({ x: def.x, y: def.y - 155, t: 0, text: "¡DEFENSA PERFECTA!", color: "#67e8f9" });
        this.effects.push({ x: fx, y: fy, t: 0, kind: "max", contact:markContact(point,"parry",def.char.id,def.facing,move) });
      } else {
        const chip = hitDamage(move, def.maxHp) * (move.id === BROM_MOVES.abyss ? .27 : .1) * buffMult;
        def.hp = Math.max(0, def.hp - chip);
        def.blockStun = move.blockstun;
        def.guard = Math.max(0,def.guard-guardCost(move)); def.guardDelay=1.25;
        const guardBroken=def.guard<=0;
        this.onSound?.(guardBroken?"guardBreak":"block",guardBroken?def.char.id:att.char.id);
        this.practiceFeedback(attIdx,move,guardBroken?"break":"guard");
        if(guardBroken){
          def.guard=35;def.guardDelay=1.8;def.blocking=false;def.blockStun=0;def.stun=.85;
          this.popups.push({x:def.x,y:def.y-150,t:0,text:"¡GUARDIA ROTA!",color:"#ff976d"});
        }
        def.vx = dir * move.knockback * 0.35;
        def.gainPower(4);
        att.gainPower(Math.round(move.energy / 2) + 2);
        this.effects.push({ x: fx, y: fy, t: 0, kind: "block", contact:markContact(point,guardBroken?"break":"guard",def.char.id,def.facing,move) });
        this.hitstop = 0.04;
      }
    } else {
      // Combo bookkeeping: damage shrinks with every hit so long combos cannot kill from full health.
      if (fresh) {
        this.comboHits[attIdx] = 0;
        this.comboDamage[attIdx] = 0;
        this.comboMoves[attIdx] = [];
        this.comboMoveKey[attIdx] = "";
      }
      const n = this.comboHits[attIdx];
      const comboScale = move.cost > 0 ? Math.max(0.6, 1 - 0.05 * n) : Math.max(0.35, 1 - 0.1 * n);
      const isPower = !isNormal(move);
      const previousPower = this.lastPowerHit[attIdx];
      const fused = isPower && previousPower !== null && previousPower.id !== move.id && this.clock - previousPower.time <= 1.8;
      // El súper quita siempre como máximo un 20 %; el resto se reduce dentro de un combo.
      const startsBrom = allowCapture && att.char.id === BROM_ID && move.id === BROM_MOVES.ultimate &&
        att.move === move && att.grounded && def.grounded && !att.ko && !armored;
      const isBromOpener = att.char.id === BROM_ID && move.id === BROM_MOVES.ultimate;
      let dmg = (isBromOpener ? bromSequenceDamage(def.maxHp, 0, totalDamage(move)) : hitDamage(move, def.maxHp) * (move.button === "super" ? 1 : comboScale)) * buffMult * (armored?.7:1) * (counter&&move.criticalOnCounter?1.25:1);
      // Tope final: ni el contraataque sube un poder por encima del límite.
      if(isPower) dmg=Math.min(dmg, def.maxHp*MAX_POWER_DAMAGE/(isBromOpener?1:(move.hits??1)));
      const aldricPower=att.char.id===ALDRIC_ID && isAldricPower(move.id);
      const startsAldric=allowCapture && aldricPower && att.grounded && !att.ko && att.hp>0 && att.stun<=0 && !armored && !this.bromDesperation && !this.aldricSequence;
      const fullAldricDamage=dmg;
      const hpBefore=def.hp;
      // Una apertura interrumpida no cobra el daño de los golpes que no llegaron.
      if(aldricPower)dmg*=aldricHitWeight(aldricKind(move.id),0);
      if(startsAldric)dmg=Math.min(dmg,Math.max(0,def.hp-Math.min(1,def.hp)));
      // No matar en la ráfaga física confirmada; el rayo ejecuta el remate.
      if (startsBrom) dmg = Math.min(dmg, Math.max(0, def.hp - Math.min(1,def.hp)));
      if (isPower) this.lastPowerHit[attIdx] = { id: move.id, time: this.clock };
      def.hp = Math.max(0, def.hp - dmg);
      if (fused) {
        this.lastPowerHit[attIdx] = null;
        this.popups.push({ x: att.x, y: att.y - 198, t: 0, text: "¡FUSIÓN DE DOS PODERES!", color: "#f0abfc" });
        this.effects.push({ x: (att.x + def.x) / 2, y: def.y - 92, t: 0, kind: "max" });
        this.shake = Math.max(this.shake, 12);
      }
      if (this.config.training && def.hp < 1) def.hp = 1;
      this.comboHits[attIdx] = n + 1;
      this.comboDamage[attIdx] += dmg;
      // Un ataque de varios impactos cuenta como un solo paso.
      const stepKey = `${move.id}:${att.moveSerial}`;
      let signatureFinish=false;
      if (stepKey !== this.comboMoveKey[attIdx]) {
        this.comboMoveKey[attIdx] = stepKey;
        this.comboMoves[attIdx].push(move.id);
        // Remate: patada fuerte o especial propio tras al menos dos golpes.
        const steps = this.comboMoves[attIdx].length;
        const sig=att.char.signature;
        const sequence=sig?(sig.finisher?[...sig.ids,sig.finisher.id]:sig.ids):[];
        const followsOwn=sequence.length>0&&steps<=sequence.length&&this.comboMoves[attIdx].every((id,i)=>id===sequence[i]);
        signatureFinish=followsOwn&&steps===sequence.length;
        // A heavy kick inside the verified route is not yet its conclusion.
        const closes=signatureFinish||(!followsOwn&&(move.id==="heavyKick"||move.id==="airHeavyKick"||move.id===sig?.finisher?.id));
        if (closes && steps >= 3) {
          this.shake = Math.max(this.shake, 16);
          this.flashTime = Math.max(this.flashTime, 0.3);
          this.flashColor = att.char.palette.glow;
          this.popups.push({ x: def.x, y: def.y - 200, t: 0, text: signatureFinish?"¡COMBO PROPIO!":"¡REMATE!", color: "#fbbf24" });
        }
      }
      this.comboShow[attIdx] = 1.6;
      // Celebrate combo milestones without interrupting combat.
      const comboCount = this.comboHits[attIdx];
      if (comboCount === 3 || comboCount === 5 || comboCount === 10 || comboCount === 15) {
        const text = comboCount >= 15 ? "¡COMBO LEGENDARIO!" : comboCount >= 10 ? "¡COMBO BRUTAL!" : comboCount >= 5 ? "¡BUEN COMBO!" : "¡COMBO!";
        const color = comboCount >= 10 ? "#fbbf24" : comboCount >= 5 ? "#67e8f9" : "#ffffff";
        this.popups.push({ x: att.x, y: att.y - 170, t: 0, text, color });
      }

      if(armored){
        this.onSound?.("armor",def.char.id);
        def.armor--;this.popups.push({x:def.x,y:def.y-150,t:0,text:"¡ARMADURA!",color:"#ffd994"});
      }
      if(!armored){
      def.interruptJump();
      def.armor=0;
      def.stun = move.hitstun;
      // El definitivo de Reina del Hielo aplica una prisión glacial breve al conectar.
      // No altera daño ni reglas de bloqueo: solo inmoviliza al objetivo tras el impacto.
      if (move.paralysis || (att.char.id==="f13" && move.id===att.char.desperation.id)) {
        def.iceLock = Math.max(def.iceLock,move.paralysis??.82);
        def.vx = 0;
        def.vy = 0;
        def.downPending = false;
      }
      if (move.grab) def.grabEscapeWindow = 0.65;
      def.blockStun = 0;
      def.blocking = false;
      def.move = null;
      def.roll = 0;
      def.dash = 0;
      def.vx = def.buff ? 0 : dir * move.knockback;
      if (def.buff && def.buff.thorns && !isProj) this.thorn(att, def, def.buff.thorns);
      def.wirePending=!!move.wallBounce || (!!move.counterWire && counter);
      if (move.launch !== undefined) {
        def.vy = move.launch;
        def.downPending = true;
      } else if (move.knockdown || def.wirePending) {
        def.vy = -260;
        def.downPending = true;
      }
      }
      if(counter&&move.criticalOnCounter) this.popups.push({x:def.x,y:def.y-185,t:0,text:"¡CRÍTICO!",color:"#ffcd60"});
      def.flash = 0.12;
      def.gainTrans(9);
      att.gainTrans(8 + Math.min(8, this.comboShow[0] > 0 || this.comboShow[1] > 0 ? 4 : 0) + (counter ? 4 : 0));
      def.gainPower(5);
      att.gainPower(move.energy + (counter ? 6 : 0));
      // Fuerza del golpe: 0 ligero, 1 fuerte, 2 especial con barra.
      const strength = move.cost > 0 || move.button==="super" ? 2 : move.knockdown || move.grab || counter || move.damage >= 13 ? 1 : 0;
      this.shake = Math.max(this.shake, [8, 13, 18][strength]);
      // Los ataques de varios impactos usan una pausa corta para no trabarse.
      this.hitstop = (move.hits ?? 1) > 1 ? 0.05 : [0.07, 0.12, 0.17][strength] + (move.cost >= 200 ? 0.05 : 0);
      if(aldricPower)this.onSound?.(move.id===ALDRIC_MOVES.swords?"aldricBlade":"aldricTick",att.char.id,2);
      else if(move.id!==BROM_MOVES.eclipse&&!armored)this.onSound?.(move.cost > 0 || move.button==="super" ? "super" : "hit", att.char.id, strength, move.button==="kick"?"kick":"punch");
      this.practiceFeedback(attIdx,move,armored?"armor":counter?"counter":missedGuard?(move.level==="low"?"low":"overhead"):move.grab?"grab":"hit");
      this.effects.push({ x: fx, y: fy, t: 0, kind: "hit", contact:markContact(point,armored?"armor":"strike",armored?def.char.id:att.char.id,armored?def.facing:dir,move), contactAccent:signatureFinish?"signature":counter?"counter":undefined, moveId:move.id, hitDir:dir, size: [1, 1.35, 1.8][strength], who: att.char.name, color: att.char.palette.glow, ult: move.cost >= 200 || move.tier==="max" || move.tier==="hidden" || move.id === BROM_MOVES.ultimate });
      if (move.grab) this.popups.push({ x: def.x, y: def.y - 150, t: 0, text: "¡AGARRE!", color: "#fda4af" });
      else if (counter) this.popups.push({ x: def.x, y: def.y - 150, t: 0, text: "¡CONTRAGOLPE!", color: "#fde047" });
      else if (missedGuard)
        this.popups.push({
          x: def.x,
          y: def.y - 150,
          t: 0,
          text: move.level === "low" ? "¡GOLPE BAJO!" : "¡GOLPE ALTO!",
          color: "#93c5fd",
        });
      if(startsAldric){
        this.startAldricSequence(attIdx,dir,move,fullAldricDamage,hpBefore-def.hp);
        return;
      }
      if (startsBrom && att.hp > 0) {
        this.startBromDesperation(attIdx, dir, move, buffMult, dmg);
        return;
      }
    }

    if (def.hp <= 0) {
      const isSuperFinish = move.cost > 0 || move.button==="super";
      if (isSuperFinish) {
        // A super that closes the round receives a distinct finisher presentation.
        this.popups.push({
          x: (att.x + def.x) / 2,
          y: Math.min(att.y, def.y) - 205,
          t: 0,
          text: "¡REMATE SUPREMO!",
          color: att.char.palette.glow,
        });
        this.effects.push({ x: def.x, y: def.y - 90, t: 0, kind: "super", who: att.char.name, color: att.char.palette.glow });
        this.finisher = { name: move.name, color: att.char.palette.glow, time: 0 };
        this.flashTime = Math.max(this.flashTime, 0.32);
        this.flashColor = "#ffffff"; // destello claro del remate
      }
      this.beginRoundEnd(attIdx, "¡K.O.!", isSuperFinish ? `REMATE: ${move.name}` : "");
    }
  }

  private startAldricSequence(attacker:0|1,dir:1|-1,move:MoveDef,fullDamage:number,firstDamage:number){
    const att=this.fighters[attacker],def=this.fighters[1-attacker],kind=aldricKind(move.id);
    const seq=makeAldricSequence(kind,attacker,dir,move,def.x,def.y,att.x,fullDamage,firstDamage);
    if(kind==="dragon")this.aldricDragon=seq;else this.aldricSwords=seq;
    this.comboHits[attacker]=1;this.comboDamage[attacker]=firstDamage;this.comboShow[attacker]=1.6;
    att.move=move;att.moveTime=move.startup;att.vx=att.vy=0;att.facing=dir;att.dash=att.roll=0;
    def.aldricCaught=true;def.aldricRecoil=-1;def.move=null;def.vx=def.vy=0;def.blocking=false;def.crouching=false;def.downPending=false;def.downTimer=0;def.iceLock=0;def.wirePending=false;def.armor=0;def.defense=null;def.defTime=0;def.stun=1;def.dash=def.roll=0;
    this.aldricContact(seq,def,0);
    if(kind==="dragon")this.onSound?.("aldricRoar",att.char.id);
    this.hitstop=.055;
  }

  private aldricContact(seq:AldricSequence,def:Fighter,index:number){
    const sword=seq.kind==="swords";
    const height=sword?swordRay(index,seq.dir).height:[88,105,67,96,78][index%5];
    const polarity=index%2?1:-1;
    def.flash=.105;def.aldricRecoil=polarity;
    this.shake=Math.max(this.shake,9); // cada impacto se siente
    this.effects.push({x:def.x+seq.dir*polarity*13,y:def.y-height,t:0,kind:"aldricContact",hitIndex:index,hitDir:seq.dir,moveId:seq.move.id,color:index%5===4?"#ffd878":"#64d6ff",size:index%5===4?1.2:.8});
  }

  private advanceAldricSequence(dt:number){
    const seq=this.aldricSequence;if(!seq)return;
    const att=this.fighters[seq.attacker],def=this.fighters[1-seq.attacker];
    const end=sequenceEnd(seq.kind),times=hitTimes(seq.kind);
    const t=seq.time=Math.min(end,seq.time+dt);
    const p=seq.kind==="dragon"?dragonTarget(seq,t):swordsTarget(seq,t);
    def.x=p.x;def.y=p.y;
    def.vx=0;def.vy=0;def.stun=.35;def.flash=Math.max(0,def.flash-dt);
    const wave=t%SWORDS.gap;
    // Aldric dirige los cambios de trayectoria con su espada, sin transformarse.
    const casting=seq.kind==="swords"?(t<SWORDS.last&&wave<.15)||Math.abs(t-SWORDS.last)<.09:t<.20||Math.abs(t-DRAGON.dive)<.14;
    const preparing=seq.kind==="swords"?t<SWORDS.last&&wave>SWORDS.gap-.13:t>=DRAGON.rise&&t<DRAGON.dive-.14;
    att.moveTime=preparing?seq.move.startup*.65:casting?seq.move.startup+.055:seq.move.startup+seq.move.active+seq.move.recovery;
    // Las colisiones de 20/25 contactos tienen su propio instante, reacción, sonido,
    // contacto visual y pérdida de vida. No se suma un contador ficticio.
    while(seq.hits<times.length&&t+1e-8>=times[seq.hits]){
      const index=seq.hits++,last=index===times.length-1;
      const hp=def.hp, floor=last&&!this.config.training?0:Math.min(1,hp);
      const scheduled=last?seq.remainingDamage:seq.fullDamage*aldricHitWeight(seq.kind,index);
      def.hp=Math.max(floor,hp-Math.min(seq.remainingDamage,scheduled));
      const applied=hp-def.hp;
      seq.remainingDamage=Math.max(0,seq.remainingDamage-applied);
      this.comboHits[seq.attacker]=seq.hits;this.comboDamage[seq.attacker]+=applied;this.comboShow[seq.attacker]=1.6;
      this.aldricContact(seq,def,index);
      if(last){
        seq.slammed=true;def.y=GROUND_Y;def.aldricCaught=false;def.downTimer=seq.kind==="dragon"?2.05:.95; // sigue en el suelo durante el rayo
        def.flash=.16;def.aldricRecoil=0;
        this.effects.push({x:def.x,y:seq.kind==="dragon"?GROUND_Y-15:GROUND_Y-82,t:0,kind:seq.kind==="dragon"?"aldricSlam":"aldricSwordsHit",who:att.char.name,color:"#32baff",ult:true});
        this.shake=Math.max(this.shake,seq.kind==="dragon"?26:18);this.flashTime=.16;this.flashColor="#b9eaff";this.hitstop=.13;
        this.onSound?.(seq.kind==="dragon"?"aldricSlam":"aldricSwords",att.char.id,2);
      }else{
        this.shake=Math.max(this.shake,index%5===4?5.8:2.3);
        this.hitstop=index%5===4?.034:.015;
        this.onSound?.(seq.kind==="dragon"?"aldricTick":"aldricBlade",att.char.id,index%5===4?1:0);
      }
      const capturedMeter=aldricCapturedMeter(seq.kind);
      def.gainPower(capturedMeter);def.gainTrans(capturedMeter);
    }
    att.animTime+=dt;def.animTime+=dt;
    att.pose=lerpPose(att.pose,targetPose(att),Math.min(1,dt*24));
    def.pose=lerpPose(def.pose,targetPose(def),Math.min(1,dt*24));
    this.comboShow[seq.attacker]=Math.max(this.comboShow[seq.attacker],.40);
    if(t>=end){
      att.move=null;att.moveTime=0;att.connected=false;def.aldricCaught=false;def.aldricRecoil=0;def.stun=0;def.y=GROUND_Y;def.vx=def.vy=0;def.downTimer=Math.max(def.downTimer,.75);
      this.aldricDragon=null;this.aldricSwords=null;
      if(def.hp<=0){this.finisher={name:seq.move.name,color:att.char.palette.glow,time:0};this.beginRoundEnd(seq.attacker,"¡K.O.!","REMATE: "+seq.move.name);}
      this.checkRoundEnd();
    }
  }

  private startBromDesperation(attacker: 0 | 1, dir: 1 | -1, move: MoveDef, reduction: number, firstDamage: number) {
    const att = this.fighters[attacker], def = this.fighters[1 - attacker];
    const targetX = clampX(def.x);
    const startX = clampX(targetX - dir * 72);
    const landingX = clampX(targetX + dir * 112);
    const firingX = clampX(landingX - dir * 288);
    this.bromDesperation = {attacker, dir, move, time:0, hits:1, startX, targetX, landingX, firingX, reduction};
    this.comboHits[attacker] = 1;
    this.comboDamage[attacker] = firstDamage;
    this.comboShow[attacker] = 1.6;
    att.x = startX; att.y = GROUND_Y; att.facing = dir;
    def.x = targetX; def.y = GROUND_Y; def.facing = -dir as 1|-1;
    att.vx = att.vy = def.vx = def.vy = 0;
    att.bromCinematicPose = "punch";
    att.moveTime = move.startup;
    def.move = null; def.blocking = false; def.crouching = false; def.bromCaught=true;
    def.downPending = false; def.downTimer = 0; def.iceLock = 0; def.wirePending=false; def.armor=0;
    def.defense = null; def.defTime = 0; def.stun = 1;
    def.roll = def.dash = 0;
    this.hitstop = .055;
  }

  private advanceBromDesperation(dt: number) {
    const seq = this.bromDesperation;
    if (!seq) return;
    const att = this.fighters[seq.attacker], def = this.fighters[1 - seq.attacker];
    const prev = seq.time;
    const t = seq.time = Math.min(BROM_SEQUENCE.end, seq.time + dt);
    const k = (x: number) => Math.max(0, Math.min(1, x));
    const lerp = (a: number, b: number, x: number) => a + (b - a) * k(x);
    const {launch,lastStrike,land,beamHit,end} = BROM_SEQUENCE;
    const air = k((t-launch)/(land-launch));
    const retreat = k((t-lastStrike-.10)/(land-lastStrike-.10));
    const drift = k((t-launch)/(lastStrike-launch));
    const knock = k((t-beamHit)/(end-beamHit));
    const knockTravel = 1-Math.pow(1-knock,2.6);
    const strike = BROM_STRIKES[bromStrikeIndex(t)];
    const targetNear = clampX(seq.targetX + seq.dir*32*k(t/launch));
    const nextTarget = lerp(targetNear,seq.landingX,drift);
    // Golpes terrestres, elevación y cuatro contactos aéreos. Antes del
    // rayo, el rival vuelve exactamente al suelo y permanece DE PIE.
    def.x = t < launch ? targetNear : t < land ? nextTarget
      : t < beamHit ? seq.landingX : clampX(seq.landingX + seq.dir*226*knockTravel);
    def.y = t < launch ? GROUND_Y : t < land ? GROUND_Y - 126*4*air*(1-air)
      : t < beamHit ? GROUND_Y : GROUND_Y - 112*Math.sin(Math.PI*knock);
    const local=t-BROM_SEQUENCE.hits[bromStrikeIndex(t)];
    const recoil=t<=lastStrike+.12?Math.max(0,Math.min(1,local/.115))*9:0;
    const closeX=clampX(def.x-seq.dir*(bromStrikeGap(strike)+recoil));
    const lastX=clampX(seq.landingX-seq.dir*bromStrikeGap(BROM_STRIKES[BROM_STRIKES.length-1]));
    att.x=t<lastStrike+.10?closeX:lerp(lastX,seq.firingX,retreat);
    att.y=t>=launch&&t<land?Math.min(GROUND_Y,def.y+18+retreat*120):GROUND_Y;
    att.facing = seq.dir; def.facing = -seq.dir as 1|-1;
    att.bromCinematicPose = bromSequencePose(t);
    att.vx = att.vy = def.vx = def.vy = 0;
    att.flash = Math.max(0,att.flash-dt); def.flash = Math.max(0,def.flash-dt);
    att.animTime += dt; def.animTime += dt;
    // Mantener de pie y aturdido al aterrizar; luego se derriba con el rayo.
    def.stun = 1; def.downPending = false;
    def.bromDizzy = t >= BROM_SEQUENCE.land && t < BROM_SEQUENCE.beamHit;
    def.downTimer = t >= BROM_SEQUENCE.beamHit && knock>.86 ? .9 : 0;
    if (prev < BROM_SEQUENCE.land && t >= BROM_SEQUENCE.land) {
      this.popups.push({x:def.x,y:def.y-166,t:0,text:"¡MAREADO!",color:"#ffe395"});
      this.shake = Math.max(this.shake,7);
    }
    if (prev < BROM_SEQUENCE.beamStart && t >= BROM_SEQUENCE.beamStart) {
      this.onMagic?.("power"); this.onSound?.("super",att.char.id,2);
      this.popups.push({x:att.x,y:att.y-170,t:0,text:"¡RAYO DEL ABISMO!",color:"#ffbee8"});
    }
    while (seq.hits < BROM_SEQUENCE.hits.length && t >= BROM_SEQUENCE.hits[seq.hits]) {
      const hit = seq.hits++;
      const last = hit === BROM_SEQUENCE.hits.length - 1;
      const lowerBound = last && !this.config.training ? 0 : Math.min(1,def.hp);
      const hp = def.hp;
      def.hp = Math.max(lowerBound,def.hp - bromSequenceDamage(def.maxHp,hit,totalDamage(seq.move))*seq.reduction);
      this.comboHits[seq.attacker] = seq.hits;
      this.comboDamage[seq.attacker] += hp-def.hp;
      this.comboShow[seq.attacker] = 1.6;
      def.flash = .12;
      this.shake = Math.max(this.shake,last?32:3.5);
      this.hitstop = last?.16:.038;
      this.onSound?.(last?"bromBlast":"hit",att.char.id,last?2:1);
      const attack = BROM_STRIKES[hit];
      const contactHeight=last?84:attack==="knee"?62:attack==="kick"?96:attack==="uppercut"?105:attack==="hook"?103:87;
      this.effects.push({x:def.x-seq.dir*17,y:def.y-contactHeight,t:0,kind:"hit",size:last?1.8:.70,who:att.char.name,color:att.char.palette.glow,ult:last});
      if(last){
        // Segunda capa exclusivamente visual: una detonación fija, no
        // otro golpe. El contador y el daño conservan 26 contactos.
        this.effects.push({x:seq.landingX,y:GROUND_Y-84,t:0,kind:"bromBlast",who:att.char.name,color:"#ff3159",ult:true});
        this.flashTime=Math.max(this.flashTime,.24);this.flashColor="#ffb09a";
      }
      def.gainPower(.6);
      def.gainTrans(.6);
    }
    if(t>=beamHit && t<BROM_SEQUENCE.beamEnd-.28) this.shake=Math.max(this.shake,9*(1-k((t-beamHit)/(BROM_SEQUENCE.beamEnd-beamHit))));
    att.pose = lerpPose(att.pose,targetPose(att),Math.min(1,dt*24));
    def.pose = lerpPose(def.pose,targetPose(def),Math.min(1,dt*24));
    this.comboShow[seq.attacker] = Math.max(this.comboShow[seq.attacker], .25);
    if (t >= BROM_SEQUENCE.end) {
      const ko = def.hp <= 0;
      att.move = null; att.moveTime = 0; att.connected = false; att.bromCinematicPose = null;
      def.bromDizzy = false; def.bromCaught=false; def.stun = 0; def.y = GROUND_Y;
      def.downTimer = .75; def.downPending = false; def.vx = def.vy = 0;
      this.bromDesperation = null;
      if (ko) {
        this.finisher = {name:seq.move.name,color:att.char.palette.glow,time:0};
        this.flashTime = .18; this.flashColor = att.char.palette.glow;
        this.beginRoundEnd(seq.attacker,"¡K.O.!","REMATE: "+seq.move.name);
      }
      this.checkRoundEnd();
    }
  }

  /** Daño de rebote para quien golpea a través de un aura con espinas. */
  private thorn(att: Fighter, def: Fighter, dmg: number) {
    att.hp = Math.max(this.config.training ? 1 : 0, att.hp - dmg);
    att.flash = 0.1;
    this.effects.push({ x: att.x, y: att.y - 80, t: 0, kind: "block" });
    void def;
  }

  /** Barrera activa: el golpe casi no hace daño ni empuja y el proyectil se absorbe. */
  private guardHit(attIdx: 0 | 1, dir: 1 | -1, move: MoveDef, d: DefSpec, isProj: boolean, point?:ContactPoint) {
    const att = this.fighters[attIdx];
    const def = this.fighters[1 - attIdx];
    const dmg = hitDamage(move, def.maxHp) * (1 - (d.reduction ?? 0.7));
    def.hp = Math.max(this.config.training ? 1 : 0, def.hp - dmg);
    def.vx = dir * move.knockback * 0.15;
    def.gainPower((isProj ? 10 : 4));
    if (def.char.id === BROM_ID) def.gainTrans(8);
    att.gainPower(Math.round(move.energy / 2) + 2);
    att.confirmContact(move);
    this.onSound?.("shield", def.char.id);
    this.practiceFeedback(attIdx,move,"shield");
    this.effects.push({ x: def.x - dir * 30, y: def.y - 90, t: 0, kind: "block", contact:markContact(point,"shield",def.char.id,def.facing,move) });
    this.popups.push({ x: def.x, y: def.y - 150, t: 0, text: isProj ? "¡ABSORBIDO!" : "¡BARRERA!", color: d.color });
    if (def.hp <= 0) this.beginRoundEnd(attIdx, "¡K.O.!", "");
  }

  /** Parada: anula el golpe y contraataca. */
  private counterHit(attIdx: 0 | 1, move: MoveDef, d: DefSpec, point?:ContactPoint) {
    const att = this.fighters[attIdx];
    const def = this.fighters[1 - attIdx];
    const defIdx = (1 - attIdx) as 0 | 1;
    def.defense = null;
    def.defTime = 0;
    if (def.char.id === BROM_ID) def.bromCounterTime = .30;
    def.invuln = Math.max(def.invuln, 0.25);
    def.gainPower(15);
    if (def.char.id === BROM_ID) def.gainTrans(12);
    this.shake = Math.max(this.shake, 8);
    this.onSound?.("riposte", def.char.id);
    this.practiceFeedback(attIdx,move,"riposte");
    this.effects.push({ x: def.x + def.facing * 30, y: def.y - 90, t: 0, kind: "max", contact:markContact(point,"counter",def.char.id,def.facing,move) });
    if (move.kind === "projectile") {
      this.popups.push({ x: def.x, y: def.y - 150, t: 0, text: "¡PARADA!", color: d.color });
      return;
    }
    const dmg = att.maxHp * 0.07;
    att.hp = Math.max(this.config.training ? 1 : 0, att.hp - dmg);
    att.stun = 0.4;
    att.blockStun = 0;
    att.move = null;
    att.vx = (att.x < def.x ? -1 : 1) * 240;
    att.flash = 0.12;
    this.effects.push({ x: att.x, y: att.y - 90, t: 0, kind: "hit" });
    this.popups.push({ x: def.x, y: def.y - 150, t: 0, text: "¡CONTRAATAQUE!", color: d.color });
    if (att.hp <= 0) this.beginRoundEnd(defIdx, "¡K.O.!", "");
  }

  /** Ráfaga repulsora: aleja y aturde al rival cercano. */
  private repel(owner: Fighter, d: DefSpec) {
    const foe = this.fighters[owner === this.fighters[0] ? 1 : 0];
    this.effects.push({ x: owner.x, y: owner.y - 70, t: 0, kind: "super" });
    if (foe.ko || foe.invuln > 0 || foe.downTimer > 0 || Math.abs(foe.x - owner.x) > (d.range ?? 120)) return;
    const dir: 1 | -1 = foe.x >= owner.x ? 1 : -1;
    foe.vx = dir * (d.force ?? 400);
    foe.stun = Math.max(foe.stun, d.stun ?? 0.3);
    foe.blockStun = 0;
    foe.move = null;
    foe.dash = 0;
    foe.flash = 0.1;
    foe.hp = Math.max(this.config.training ? 1 : 0, foe.hp - (d.dmg ?? 3));
    this.effects.push({ x: foe.x, y: foe.y - 90, t: 0, kind: "hit" });
    if (foe.hp <= 0) this.beginRoundEnd(owner === this.fighters[0] ? 0 : 1, "¡K.O.!", "");
  }

  /** Ciclos de peligro por escenario: aviso claro, impacto localizado y ventana para esquivar. */
  private updateStageHazard(dt: number) {
    if (this.config.training) return;
    // Los jefes lanzan una onda de área con aviso visual y ventana para esquivar.
    const bossIndex = this.fighters.findIndex((f) => f.char.boss);
    if (bossIndex >= 0) {
      this.bossAreaClock += dt;
      const boss = this.fighters[bossIndex as 0 | 1];
      const target = this.fighters[(1 - bossIndex) as 0 | 1];
      if (this.bossAreaClock >= 7.5 && !this.bossAreaWarned) {
        this.bossAreaWarned = true;
        this.popups.push({ x: boss.x, y: boss.y - 210, t: 0, text: "¡EL JEFE CARGA UNA ONDA DE ÁREA!", color: boss.char.palette.glow });
        this.effects.push({ x: boss.x, y: boss.y - 90, t: 0, kind: "max" });
      }
      if (this.bossAreaClock >= 8.35) {
        this.bossAreaClock = 0;
        this.bossAreaWarned = false;
        if (Math.abs(target.x - boss.x) < 235 && target.invuln <= 0 && target.downTimer <= 0) {
          const damage = target.maxHp * 0.12;
          target.hp = Math.max(0, target.hp - damage);
          target.stun = Math.max(target.stun, 0.28);
          target.vx = (target.x >= boss.x ? 1 : -1) * 210;
          target.flash = 0.18;
          this.popups.push({ x: target.x, y: target.y - 175, t: 0, text: "¡ONDA DE ÁREA!", color: boss.char.palette.glow });
          this.effects.push({ x: target.x, y: target.y - 85, t: 0, kind: "super" });
          this.shake = Math.max(this.shake, 13);
          this.onSound?.("super", boss.char.id);
        } else {
          this.popups.push({ x: boss.x, y: boss.y - 170, t: 0, text: "¡ONDA ESQUIVADA!", color: "#86efac" });
        }
      }
    } else {
      this.bossAreaClock = 0;
      this.bossAreaWarned = false;
    }
    const stage = this.config.stage.id;
    const profiles: Record<string, { warning: string; impact: string; x: number; radius: number; damage: number; color: string }> = {
      volcan: { warning: "¡EL CRÁTER VA A ERUPCIONAR!", impact: "eruption", x: 480, radius: 92, damage: 8, color: "#fb923c" },
      bosque: { warning: "¡RAÍCES SALVAJES! ¡SALTA!", impact: "roots", x: 480, radius: 105, damage: 6, color: "#86efac" },
      puerto: { warning: "¡RÁFAGA DEL PUERTO! ¡AGÁCHATE!", impact: "gust", x: 480, radius: 150, damage: 5, color: "#7dd3fc" },
      mazmorra: { warning: "¡ROCAS SOBRE LA ARENA!", impact: "rocks", x: 300, radius: 80, damage: 7, color: "#c4b5fd" },
    };
    const profile = profiles[stage];
    if (!profile) return;
    this.stageHazardTime = (this.stageHazardTime + dt) % 11;
    const warning = this.stageHazardTime >= 7.2 && this.stageHazardTime < 8;
    if (warning && !this.stageHazardWarning) {
      this.stageHazardWarning = true;
      this.popups.push({ x: profile.x, y: GROUND_Y - 190, t: 0, text: profile.warning, color: profile.color });
    }
    if (this.stageHazardTime >= 8 && this.stageHazardTime < 8.45 && this.stageHazardTime - dt < 8) {
      this.onSound?.("hazard");
      this.effects.push({ x: profile.x, y: GROUND_Y - 80, t: 0, kind: "max" });
      this.shake = Math.max(this.shake, 10);
      for (const f of this.fighters) {
        const inZone = Math.abs(f.x - profile.x) < profile.radius;
        const vulnerable = stage === "puerto" ? f.grounded : f.grounded && f.y >= GROUND_Y - 8;
        if (inZone && vulnerable && f.invuln <= 0 && f.downTimer <= 0) {
          // Saltar/esquivar antes del impacto evita el daño: los peligros nunca son inevitables.
          if (f.roll > 0 || f.vy < -120 || f.blocking && stage === "puerto") continue;
          f.hp = Math.max(1, f.hp - profile.damage);
          f.stun = Math.max(f.stun, 0.16);
          f.vy = stage === "bosque" ? -220 : -160;
          f.downPending = true;
          f.flash = 0.12;
        }
      }
    }
    if (this.stageHazardTime < 7.2) this.stageHazardWarning = false;
  }

  private processEvents() {
    for (const f of this.fighters) {
      for (const ev of f.events) {
        if (ev === "bromUltimate") {
          this.shake = Math.max(this.shake, 5);
          if (f.move?.cost === 0) { this.onMagic?.("power"); this.onSound?.("super",f.char.id); }
          this.effects.push({x:f.x,y:f.y-80,t:0,kind:"super",who:f.char.name,color:f.char.palette.glow});
          this.popups.push({x:f.x,y:f.y-170,t:0,text:"¡"+(f.move?.name??"Juicio del Emperador").toUpperCase()+"!",color:"#ffb4d9"});
          continue;
        }
        if (ev === "transform" || ev === "nova") {
          const nova = ev === "nova";
          this.flashTime = f.char.id === BROM_ID ? .18 : .5;
          this.flashColor = f.char.palette.glow;
          this.shake = 10;
          this.hitstop = 0.15;
          this.onMagic?.("transform",nova?undefined:{id:f.char.id,side:f.side});
          const target = this.fighters[f === this.fighters[0] ? 1 : 0];
          this.effects.push({ x: f.x, y: f.y - 80, t: 0, kind: "super", who: f.char.name, color: f.char.palette.glow, to: nova ? { x: target.x, y: target.y - 85 } : undefined });
          this.popups.push({ x: f.x, y: f.y - 170, t: 0, text: nova ? "¡ATAQUE DEFINITIVO!" : f.char.id === BROM_ID ? BROM_TRANSFORMATION.toUpperCase() : "¡TRANSFORMACIÓN!", color: "#fde047" });
          const o = this.fighters[f === this.fighters[0] ? 1 : 0];
          if (nova && Math.abs(o.x - f.x) < 380 && o.invuln <= 0) {
            const dmg = o.maxHp * (o.blocking ? 0.05 : MAX_POWER_DAMAGE);
            o.hp = Math.max(1, o.hp - dmg);
            if (!o.blocking) {
              o.move = null;
              o.stun = 0.6;
              o.vx = f.facing * 300;
              o.vy = -320;
              o.downPending = true;
            }
          }
          continue;
        }
        if(["quickRecovery","guardEscape","guardBlowback","quickMax","wire"].includes(ev)){
          const labels:Record<string,string>={quickRecovery:"¡RECUPERACIÓN!",guardEscape:"¡EVASIÓN!",guardBlowback:"¡GUARD CANCEL!",quickMax:"¡QUICK MAX!",wire:"¡REBOTE!"};
          this.popups.push({x:f.x,y:f.y-160,t:0,text:labels[ev],color:"#ffd994"});
        }
        if (ev === "super" || ev === "max" || ev === "quickMax" || ev === "buff") this.onMagic?.("transform");
        if (ev === "super") {
          this.flashTime = f.char.id === BROM_ID ? .12 : .4;
          this.flashColor = f.char.palette.glow;
          this.onSound?.("super", f.char.id);
          // Solo supertécnicas: los especiales que gastan barra no congelan.
          if (f.move?.button === "super") {
            this.superFlash = { side: f === this.fighters[0] ? 0 : 1, time: 0, duration: superFlashDuration(f.move.tier) };
            this.onSound?.("superflash", f.char.id);
          }
          if(f.move?.tier==="max"||f.move?.tier==="hidden") this.popups.push({x:f.x,y:f.y-192,t:0,text:f.move.tier==="hidden"?"¡MAX2!":"¡MAX SDM!",color:"#ffd994"});
          this.effects.push({ x: f.x, y: f.y - 80, t: 0, kind: "super", who: f.char.name, color: f.char.palette.glow });
        } else if (ev === "max" || ev === "quickMax") {
          this.flashTime = 0.25;
          this.flashColor = f.char.palette.glow;
          this.effects.push({ x: f.x, y: f.y - 70, t: 0, kind: "max" });
        } else if (ev === "def" && f.defense) {
          this.effects.push({ x: f.x, y: f.y - 70, t: 0, kind: "block" });
        } else if (ev === "buff" && f.buff) {
          this.effects.push({ x: f.x, y: f.y - 70, t: 0, kind: "max" });
          this.popups.push({ x: f.x, y: f.y - 155, t: 0, text: f.buff.name.toUpperCase(), color: f.buff.color });
        } else if (ev === "repel" && f.defense) {
          this.repel(f, f.defense);
        } else if (ev === "throwEscape") {
          this.popups.push({ x: f.x, y: f.y - 155, t: 0, text: "¡ESCAPE DE AGARRE!", color: "#86efac" });
          this.effects.push({ x: f.x, y: f.y - 75, t: 0, kind: "block" });
        }
      }
      f.events.length = 0;
    }
  }

  /** Asistencia ofensiva normal o rescate defensivo si el activo está aturdido. */
  private handleAssist(idx: 0 | 1, dt: number, command: Command) {
    this.assistCooldown[idx] = Math.max(0, this.assistCooldown[idx] - dt);
    if (!command.assist || this.assistCooldown[idx] > 0) return;
    const active = this.fighters[idx];
    const partner = this.teams[idx].find((f) => f !== active && !f.eliminated);
    if (!partner || active.power < 25) return;
    const rescue = active.stun > 0 || active.blockStun > 0 || active.downTimer > 0 || active.downPending;
    if (rescue) {
      // El compañero corta la presión y entra de inmediato; el luchador rescatado conserva su vida.
      active.stun = 0;
      active.blockStun = 0;
      active.downTimer = 0;
      active.downPending = false;
      active.vx = 0;
      active.vy = 0;
      active.move = null;
      active.invuln = Math.max(active.invuln, 0.7);
      const x = active.x;
      const facing = active.facing;
      partner.enter(x, facing);
      partner.invuln = 0.55;
      this.fighters[idx] = partner;
      active.power -= 25;
      this.assistCooldown[idx] = 8;
      this.effects.push({ x, y: GROUND_Y - 95, t: 0, kind: "max" });
      this.popups.push({ x, y: GROUND_Y - 205, t: 0, text: `¡RESCATE ${partner.char.name.toUpperCase()}!`, color: partner.char.palette.glow });
      this.message = "¡RELEVO DE EMERGENCIA!";
      this.messageSub = `${active.char.name} fue rescatado por ${partner.char.name}`;
      this.onSound?.("assist", partner.char.id);
      return;
    }
    if (active.move !== null || active.stun > 0 || active.blockStun > 0 || active.downTimer > 0) return;
    active.power -= 25;
    this.assistCooldown[idx] = 6;
    const dir = active.facing;
    const glow = partner.char.palette.glow;
    const assistMove: MoveDef = {
      id: `assist-${partner.char.id}`, name: `Asistencia ${partner.char.name}`, kind: "projectile", button: "punch", stance: "stand", motion: null,
      cost: 0, startup: 0, active: 0.1, recovery: 0.1, damage: 9 + partner.char.power * 2, hitstun: 0.22, blockstun: 0.12,
      knockback: 105, energy: 0, knockdown: false,
      projectile: { speed: 520 + partner.char.speed * 25, y: 88, w: 58, h: 38, core: "#ffffff", glow, shape: "orb", life: 1.15 },
      pose: {},
    };
    const x = active.x + dir * 52;
    this.projectiles.push(new Projectile(assistMove, idx, x, dir));
    this.effects.push({ x, y: GROUND_Y - 88, t: 0, kind: "super" });
    this.popups.push({ x: active.x, y: active.y - 205, t: 0, text: `¡ASISTENCIA ${partner.char.name.toUpperCase()}!`, color: glow });
    this.onSound?.("assist", partner.char.id);
  }

  /** Ataque doble: el activo y su compañero lanzan poderes sincronizados. */
  private handleTeamAttack(idx: 0 | 1, dt: number, command: Command) {
    this.teamAttackCooldown[idx] = Math.max(0, this.teamAttackCooldown[idx] - dt);
    if (!command.team || this.teamAttackCooldown[idx] > 0) return;
    const active = this.fighters[idx];
    const partner = this.teams[idx].find((f) => f !== active && !f.eliminated);
    if (!partner || active.power < 55 || active.move !== null || active.stun > 0 || active.blockStun > 0 || active.downTimer > 0) return;
    active.power -= 55;
    this.teamAttackCooldown[idx] = 10;
    const dir = active.facing;
    const launch = (owner: 0 | 1, fighter: Fighter, offset: number, scale: number) => {
      const glow = fighter.char.palette.glow;
      const move: MoveDef = {
        id: `duo-${fighter.char.id}-${this.clock.toFixed(2)}`, name: `Ataque combinado ${fighter.char.name}`, kind: "projectile", button: "punch", stance: "stand", motion: null,
        cost: 0, startup: 0, active: 0.1, recovery: 0.1, damage: Math.round((10 + fighter.char.power * 2) * scale), hitstun: 0.28, blockstun: 0.14,
        knockback: 125, energy: 0, knockdown: false,
        projectile: { speed: 500 + fighter.char.speed * 22, y: 88 + offset, w: 62, h: 42, core: "#ffffff", glow, shape: "orb", life: 1.2 }, pose: {},
      };
      this.projectiles.push(new Projectile(move, owner, active.x + dir * (48 + offset * 0.2), dir));
    };
    launch(idx, active, -13, 1);
    launch(idx, partner, 13, 1.2);
    this.effects.push({ x: active.x + dir * 55, y: GROUND_Y - 100, t: 0, kind: "max" });
    this.popups.push({ x: active.x, y: active.y - 220, t: 0, text: `¡ATAQUE DOBLE ${partner.char.name.toUpperCase()}!`, color: partner.char.palette.glow });
    this.onSound?.("assist", partner.char.id);
  }

  /** Down+C+D (pressed together) swaps the active fighter for the next one in the team, keeping its HP. */
  private handleSwap(idx: 0 | 1, dt: number, c: Command) {
    this.swapCooldown[idx] = Math.max(0, this.swapCooldown[idx] - dt);
    if(!c.down){this.tapC[idx]=this.tapD[idx]=-10;return;}
    if (c.c) this.tapC[idx] = this.clock;
    if (c.d) this.tapD[idx] = this.clock;
    const now = this.clock;
    const pair =
      Math.abs(this.tapC[idx] - this.tapD[idx]) < 0.07 && now - Math.max(this.tapC[idx], this.tapD[idx]) < 0.07;
    if (!(c.c || c.d) || !pair || this.swapCooldown[idx] > 0) return;

    const cur = this.fighters[idx];
    const comboTag = this.comboHits[idx] >= 2 && cur.move !== null && cur.connected;
    if ((!comboTag && (cur.stun > 0 || cur.blockStun > 0 || cur.downTimer > 0 || cur.roll > 0 || cur.move !== null)) || !cur.grounded) {
      return;
    }
    const next = this.teams[idx].find((f) => f !== cur && !f.eliminated);
    if (!next) return;

    cur.move = null;
    cur.blocking = false;
    cur.crouching = false;
    cur.vx = 0;
    cur.vy = 0;
    const tagX = cur.x;
    const tagFacing = cur.facing;
    cur.invuln = Math.max(cur.invuln, 0.25);
    next.enter(tagX, tagFacing);
    next.invuln = 0.28;
    this.fighters[idx] = next;
    this.swapCooldown[idx] = comboTag ? 1.4 : 0.6;
    this.effects.push({ x: next.x, y: next.y - 80, t: 0, kind: "shot" });
    this.popups.push({ x: next.x, y: next.y - 185, t: 0, text: comboTag ? "¡CAMBIO EN COMBO!" : `¡ENTRA ${next.char.name.toUpperCase()}!`, color: next.char.palette.glow });
    this.message = `¡ENTRA ${next.char.name.toUpperCase()}!`;
    this.messageSub = `${cur.char.name} sale del combate`;
    c.c = false;
    c.d = false;
  }

  private separate() {
    const [a, b] = this.fighters;
    // Con el zoom fijo, ambos deben caber siempre en pantalla.
    const maxSep = WIDTH / CAM_ZOOM - 150;
    const gap = Math.abs(b.x - a.x);
    if (gap > maxSep) {
      const pull = (gap - maxSep) / 2;
      const s = b.x >= a.x ? 1 : -1;
      a.x = clampX(a.x + s * pull);
      b.x = clampX(b.x - s * pull);
    }
    if (!a.grounded || !b.grounded) return;
    const minDist = 46;
    const d = b.x - a.x;
    const ad = Math.abs(d);
    if (ad >= minDist) return;
    const push = (minDist - ad) / 2;
    const dir = d >= 0 ? 1 : -1;
    a.x = clampX(a.x - dir * push);
    b.x = clampX(b.x + dir * push);
  }

  private checkRoundEnd() {
    const [a, b] = this.fighters;
    if (a.hp <= 0 && b.hp <= 0) {
      this.beginRoundEnd(null, "¡DOBLE K.O.!", "");
    } else if (a.hp <= 0) {
      this.beginRoundEnd(1, "¡K.O.!", "");
    } else if (b.hp <= 0) {
      this.beginRoundEnd(0, "¡K.O.!", "");
    } else if (this.timeLeft <= 0) {
      if (a.hp === b.hp) this.beginRoundEnd(null, "¡EMPATE!", "");
      else this.beginRoundEnd(a.hp > b.hp ? 0 : 1, "¡TIEMPO!", "");
    }
  }

  /** Frase que se muestra ahora mismo (presentación o victoria). */
  speech(): { side: 0 | 1; name: string; id: string; text: string; age: number; win: boolean } | null {
    let side: 0 | 1;
    let age: number;
    let win = false;
    if (this.phase === "intro" && this.phaseTime < INTRO_TURN * 2) {
      side = this.phaseTime < INTRO_TURN ? 0 : 1;
      age = this.phaseTime - side * INTRO_TURN;
    } else if (this.phase === "ko" && this.roundWinner !== null && this.phaseTime >= 0.9) {
      side = this.roundWinner;
      age = this.phaseTime - 0.9;
      win = true;
    } else return null;
    const { id, name } = this.fighters[side].char;
    return { side, id, name, text: win ? winLine(id) : introLine(id), age, win };
  }

  private presentFighters(dt: number) {
    const before = this.phaseTime - dt;
    for (const i of [0, 1] as const) {
      const start = i * INTRO_TURN;
      if ((before < start || (i === 0 && before <= 0)) && this.phaseTime >= start) {
        this.fighters[i].tauntTime = 1.15;
        this.fighters[i].presenting = true;
      }
    }
  }

  private beginRoundEnd(winner: 0 | 1 | null, message: string, sub: string) {
    if (this.phase !== "fight") return;
    this.bromDesperation = null;
    this.aldricDragon = null;
    this.aldricSwords = null;
    for (const f of this.fighters) { f.bromCinematicPose = null; f.bromDizzy = false; f.bromCaught=false; f.aldricCaught=false; f.aldricRecoil=0; }
    this.phase = "ko";
    this.phaseTime = 0;
    this.roundWinner = winner;
    this.message = message;
    this.messageSub = winner === null
      ? (sub || `${this.fighters[0].char.name} y ${this.fighters[1].char.name}: combate igualado.`)
      : `${sub ? `${sub} · ` : ""}${this.fighters[winner].char.name} gana · ${this.fighters[1 - winner].char.name} ha caído.`;
    this.shake = 22;
    this.hitstop = 0.3;
    this.superFlash = null;
    this.projectiles = [];
    for (const f of this.fighters) {
      f.blocking = false;
      f.won = false;
    }
    if (winner !== null) this.fighters[winner].won = true;
  }

  /** Eliminates the loser of the battle, then starts the next battle or ends the match. */
  private finishBattle() {
    const [a, b] = this.fighters;
    if (this.roundWinner === null) {
      a.hp = 0;
      b.hp = 0;
    } else {
      this.fighters[1 - this.roundWinner].hp = 0;
    }
    a.eliminated = a.hp <= 0;
    b.eliminated = b.hp <= 0;

    const alive0 = this.teams[0].some((f) => !f.eliminated);
    const alive1 = this.teams[1].some((f) => !f.eliminated);

    if (this.config.survival) {
      if (!alive0) {
        this.matchWinner = 1;
        this.phase = "end";
        this.message = "DERROTA";
        this.messageSub = `Racha: ${this.wins}`;
        if (this.config.player2 === "cpu" && !this.replayCommands) recordCpuMatch(this.fighters[1].char.id, true);
        this.onEvent?.({ type: "matchEnd", winner: 1, wins: this.wins });
        return;
      }
      if (!alive1) {
        this.nextSurvivalOpponent();
        this.startBattle();
        return;
      }
    }

    if (!alive0 && !alive1) {
      for (const team of this.teams) {
        for (const f of team) {
          f.hp = f.maxHp;
          f.power = 0;
          f.eliminated = false;
        }
      }
      this.startBattle();
      this.messageSub = "EMPATE: revancha";
      return;
    }

    if (!alive0 || !alive1) {
      const winner: 0 | 1 = alive0 ? 0 : 1;
      this.matchWinner = winner;
      this.phase = "end";
      this.message = winner === 0 ? "¡VICTORIA!" : "DERROTA";
      const victor = winner === 0 ? this.teams[0].find((f) => !f.eliminated) : this.teams[1].find((f) => !f.eliminated);
      this.messageSub = victor ? `${victor.char.name}: ${winLine(victor.char.id)}` : "El combate ha terminado.";
      if (this.config.player2 === "cpu" && !this.replayCommands) {
        recordCpuMatch(this.fighters[1].char.id, winner === 1);
      }
      this.onEvent?.({ type: "matchEnd", winner, wins: this.wins });
      return;
    }

    this.startBattle();
  }

  /** Survival: heals the winner a little and brings in a tougher random rival (a boss every 5th win). */
  private nextSurvivalOpponent() {
    this.wins += 1;
    const winner = this.fighters[0];
    winner.hp = Math.min(winner.maxHp, winner.hp + 30);
    winner.gainPower(50);

    const prev = this.fighters[1].char;
    const pool = CHARACTERS.filter((c) => c !== prev);
    const char = this.wins % 5 === 0 ? BOSS : pool[Math.floor(Math.random() * pool.length)];
    const rival = new Fighter(char, 1, RIGHT_WALL - 180, -1);
    rival.damageScale = Math.min(2, this.baseDifficulty.damageScale * (1 + 0.06 * this.wins)) * (char.boss ? 1.1 : 1);
    this.difficulty.aggression = Math.min(0.95, this.baseDifficulty.aggression + 0.03 * this.wins);
    this.difficulty.reaction = Math.min(0.95, this.baseDifficulty.reaction + 0.03 * this.wins);
    this.teams[1].length = 0;
    this.teams[1].push(rival);
    this.fighters[1] = rival;
  }
}
