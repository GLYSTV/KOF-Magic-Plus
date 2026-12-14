import { CpuBrain } from "./ai";
import { BOSS, CHARACTERS } from "./characters";
import { Fighter, Projectile, overlaps } from "./fighter";
import type { InputManager } from "./input";
import { GROUND_Y, LEFT_WALL, POWER_MAX, RIGHT_WALL, ROUND_TIME, noCommand } from "./types";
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
}

export type Phase = "intro" | "fight" | "ko" | "end";

export interface Effect {
  x: number;
  y: number;
  t: number;
  kind: "hit" | "block" | "shot" | "super" | "max";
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

/** A 3 vs 3 match: each battle is a 1 vs 1 fight; losers are eliminated, winners keep their damage. */
export class FightEngine {
  readonly config: MatchConfig;
  readonly teams: [Fighter[], Fighter[]];
  fighters: [Fighter, Fighter];
  projectiles: Projectile[] = [];
  effects: Effect[] = [];
  popups: Popup[] = [];
  /** Hits and damage of the combo each side is currently landing. */
  comboHits: [number, number] = [0, 0];
  comboDamage: [number, number] = [0, 0];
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
  flashTime = 0;
  flashColor = "#ffffff";
  matchWinner: 0 | 1 | null = null;
  onEvent: ((e: EngineEvent) => void) | null = null;
  private brain: CpuBrain | null;
  private difficulty: Difficulty;
  private baseDifficulty: Difficulty;
  private input: InputManager;
  private roundWinner: 0 | 1 | null = null;
  private clock = 0;
  private tapC: [number, number] = [-10, -10];
  private tapD: [number, number] = [-10, -10];
  private swapCooldown: [number, number] = [0, 0];

  constructor(config: MatchConfig, input: InputManager) {
    this.config = config;
    this.input = input;
    const t0 = config.teams[0].map((c) => new Fighter(c, 0, LEFT_WALL + 180, 1));
    const t1 = config.teams[1].map((c) => new Fighter(c, 1, RIGHT_WALL - 180, -1));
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

  private startBattle() {
    const a = !this.fighters[0].eliminated
      ? this.fighters[0]
      : (this.teams[0].find((f) => !f.eliminated) ?? this.teams[0][0]);
    const b = !this.fighters[1].eliminated
      ? this.fighters[1]
      : (this.teams[1].find((f) => !f.eliminated) ?? this.teams[1][0]);
    this.fighters = [a, b];
    a.enter(LEFT_WALL + 180, 1);
    b.enter(RIGHT_WALL - 180, -1);
    this.projectiles = [];
    this.effects = [];
    this.timeLeft = ROUND_TIME;
    this.phase = "intro";
    this.phaseTime = 0;
    this.roundWinner = null;
    this.shake = 0;
    this.battle += 1;
    this.comboHits = [0, 0];
    this.comboDamage = [0, 0];
    this.comboShow = [0, 0];
    this.popups = [];
    this.message = this.battleLabel();
    this.messageSub = `${a.char.name} vs ${b.char.name}`;
    this.brain?.reset();
  }

  battleLabel(): string {
    if (this.config.training) return "ENTRENAMIENTO";
    if (this.fighters[1].char.boss) return "¡JEFE FINAL!";
    if (this.config.survival) return `RACHA ${this.wins}`;
    return `COMBATE ${this.battle}`;
  }

  step(dt: number) {
    if (this.paused || this.phase === "end") {
      this.input.consumePresses();
      return;
    }

    this.phaseTime += dt;
    this.flashTime = Math.max(0, this.flashTime - dt);
    for (const e of this.effects) e.t += dt;
    this.effects = this.effects.filter((e) => e.t < 0.5);
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < 0.9);
    for (const i of [0, 1] as const) this.comboShow[i] = Math.max(0, this.comboShow[i] - dt);
    this.shake = Math.max(0, this.shake - dt * 30);

    if (this.phase === "intro") {
      this.message = this.phaseTime < 1.2 ? this.battleLabel() : "¡PELEA!";
      this.updateFighters(dt, noCommand(), noCommand());
      if (this.phaseTime >= 1.9) {
        this.phase = "fight";
        this.phaseTime = 0;
        this.message = "";
      }
    } else if (this.phase === "ko") {
      this.updateFighters(dt, noCommand(), noCommand());
      this.updateProjectiles(dt);
      if (this.phaseTime >= 2.2) this.finishBattle();
    } else {
      if (this.config.training) this.refillTraining(dt);
      else this.timeLeft = Math.max(0, this.timeLeft - dt);
      const [c1, c2] = this.readCommands(dt);
      this.clock += dt;
      this.handleSwap(0, dt, c1);
      if (this.config.player2 === "human") this.handleSwap(1, dt, c2);
      this.updateFighters(dt, c1, c2);
      this.spawnShots();
      this.updateProjectiles(dt);
      this.resolveHits();
      this.separate();
      this.checkRoundEnd();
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
    return {
      moveX,
      down: i.isHeld(p, "down"),
      jump: i.wasPressed(p, "up"),
      a: i.wasPressed(p, "a"),
      b: i.wasPressed(p, "b"),
      c: i.wasPressed(p, "c"),
      d: i.wasPressed(p, "d"),
      special: s1 ? 0 : s2 ? 1 : s3 ? 2 : -1,
      super: i.wasPressed(p, "sup"),
      grab: i.wasPressed(p, "grab"),
    };
  }

  private readCommands(dt: number): [Command, Command] {
    const c1 = this.humanCommand(0);
    const c2 = this.brain
      ? this.brain.decide(dt, this.fighters[1], this.fighters[0])
      : this.config.player2 === "dummy"
        ? noCommand()
        : this.humanCommand(1);
    return [c1, c2];
  }

  private updateFighters(dt: number, c1: Command, c2: Command) {
    this.fighters[0].update(dt, c1, this.fighters[1]);
    this.fighters[1].update(dt, c2, this.fighters[0]);
  }

  /** Training: the player never runs out of health or power, the dummy heals once the combo ends. */
  private refillTraining(dt: number) {
    this.timeLeft = ROUND_TIME;
    const [a, b] = this.fighters;
    a.hp = a.maxHp;
    a.power = POWER_MAX;
    if (b.stun <= 0 && b.downTimer <= 0 && b.blockStun <= 0 && !b.downPending) {
      b.hp = Math.min(b.maxHp, b.hp + 120 * dt);
      if (b.hp > b.maxHp - 1) b.hp = b.maxHp;
    }
    for (const i of [0, 1] as const) {
      const f = this.fighters[i];
      if (f.power < POWER_MAX) f.power = Math.min(POWER_MAX, f.power + 40 * dt);
    }
  }

  private spawnShots() {
    for (const idx of [0, 1] as const) {
      const f = this.fighters[idx];
      const m = f.wantShot;
      if (!m) continue;
      const x = f.x + f.facing * 46;
      this.projectiles.push(new Projectile(m, idx, x, f.facing));
      this.effects.push({ x, y: f.y - 80, t: 0, kind: "shot" });
      f.wantShot = null;
    }
  }

  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) p.update(dt);
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private resolveHits() {
    // Collect every hit first so simultaneous attacks both land (fair trades).
    const pending: Array<{ att: 0 | 1; dir: 1 | -1; move: MoveDef }> = [];

    for (const idx of [0, 1] as const) {
      const att = this.fighters[idx];
      const def = this.fighters[1 - idx];
      const m = att.move;
      if (!m || m.kind === "projectile") continue;
      const slice = att.activeSlice();
      if (slice < 0 || slice < att.hitsDone) continue;
      if (m.grab && (!def.grounded || def.downTimer > 0)) continue;
      const hb = att.hitRect();
      if (!hb || !overlaps(hb, def.hurtbox)) continue;
      att.hitsDone = slice + 1;
      pending.push({ att: idx, dir: att.facing, move: m });
    }

    // Projectiles from opposite sides collide: the stronger one survives, equals cancel out.
    for (let i = 0; i < this.projectiles.length; i++) {
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (!a.alive || !b.alive || a.owner === b.owner || !overlaps(a.box, b.box)) continue;
        if (a.move.cost > b.move.cost) b.alive = false;
        else if (a.move.cost < b.move.cost) a.alive = false;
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
        p.alive = false;
        pending.push({ att: p.owner, dir: p.dir, move: p.move });
      }
    }

    for (const h of pending) this.applyHit(h.att, h.dir, h.move);
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private applyHit(attIdx: 0 | 1, dir: 1 | -1, move: MoveDef) {
    if (this.phase !== "fight") return;
    const att = this.fighters[attIdx];
    const def = this.fighters[1 - attIdx];
    if (def.ko || def.downTimer > 0 || def.invuln > 0) return;

    // Highs/lows: lows must be blocked crouching, overheads standing. Throws ignore blocking.
    const wrongGuard =
      (move.level === "low" && !def.crouching) || (move.level === "overhead" && def.crouching);
    const blocked = def.blocking && def.facing === -dir && !move.unblockable && !wrongGuard;
    const fx = def.x - dir * 30;
    const fy = def.y - 90;
    const counter = !blocked && def.move !== null && def.moveTime < def.move.startup;
    const fresh = def.stun <= 0 && def.blockStun <= 0;
    const mult = (att.maxMode ? 1.25 : 1) * att.char.power * att.damageScale * (counter ? 1.25 : 1);

    if (att.move === move) att.connected = true;

    if (blocked) {
      const chip = Math.max(1, Math.round(move.damage * 0.15 * mult));
      def.hp = Math.max(0, def.hp - chip);
      def.blockStun = move.blockstun;
      def.vx = dir * move.knockback * 0.35;
      def.power = Math.min(POWER_MAX, def.power + 4);
      att.power = Math.min(POWER_MAX, att.power + Math.round(move.energy / 2) + 2);
      this.effects.push({ x: fx, y: fy, t: 0, kind: "block" });
    } else {
      // Combo bookkeeping: damage shrinks with every hit so long combos cannot kill from full health.
      if (fresh) {
        this.comboHits[attIdx] = 0;
        this.comboDamage[attIdx] = 0;
      }
      const n = this.comboHits[attIdx];
      const comboScale = move.cost > 0 ? Math.max(0.6, 1 - 0.05 * n) : Math.max(0.35, 1 - 0.1 * n);
      const dmg = Math.max(1, Math.round(move.damage * mult * comboScale));
      def.hp = Math.max(0, def.hp - dmg);
      if (this.config.training && def.hp < 1) def.hp = 1;
      this.comboHits[attIdx] = n + 1;
      this.comboDamage[attIdx] += dmg;
      this.comboShow[attIdx] = 1.6;

      def.stun = move.hitstun;
      def.blockStun = 0;
      def.blocking = false;
      def.move = null;
      def.roll = 0;
      def.dash = 0;
      def.vx = dir * move.knockback;
      if (move.launch !== undefined) {
        def.vy = move.launch;
        def.downPending = true;
      } else if (move.knockdown) {
        def.vy = -260;
        def.downPending = true;
      }
      def.flash = 0.12;
      def.power = Math.min(POWER_MAX, def.power + 5);
      att.power = Math.min(POWER_MAX, att.power + move.energy + (counter ? 6 : 0));
      this.shake = Math.max(this.shake, move.grab ? 14 : 10);
      this.effects.push({ x: fx, y: fy, t: 0, kind: "hit" });
      if (move.grab) this.popups.push({ x: def.x, y: def.y - 150, t: 0, text: "¡AGARRE!", color: "#fda4af" });
      else if (counter) this.popups.push({ x: def.x, y: def.y - 150, t: 0, text: "¡CONTRAGOLPE!", color: "#fde047" });
      else if (wrongGuard && def.blocking)
        this.popups.push({
          x: def.x,
          y: def.y - 150,
          t: 0,
          text: move.level === "low" ? "¡GOLPE BAJO!" : "¡GOLPE ALTO!",
          color: "#93c5fd",
        });
    }

    if (def.hp <= 0) this.beginRoundEnd(attIdx, "¡K.O.!", "");
  }

  private processEvents() {
    for (const f of this.fighters) {
      for (const ev of f.events) {
        if (ev === "super") {
          this.flashTime = 0.4;
          this.flashColor = f.char.palette.glow;
          this.effects.push({ x: f.x, y: f.y - 80, t: 0, kind: "super" });
        } else if (ev === "max") {
          this.flashTime = 0.25;
          this.flashColor = f.char.palette.glow;
          this.effects.push({ x: f.x, y: f.y - 70, t: 0, kind: "max" });
        }
      }
      f.events.length = 0;
    }
  }

  /** C+D (pressed together) swaps the active fighter for the next one in the team, keeping its HP. */
  private handleSwap(idx: 0 | 1, dt: number, c: Command) {
    this.swapCooldown[idx] = Math.max(0, this.swapCooldown[idx] - dt);
    if (c.c) this.tapC[idx] = this.clock;
    if (c.d) this.tapD[idx] = this.clock;
    const now = this.clock;
    const pair =
      Math.abs(this.tapC[idx] - this.tapD[idx]) < 0.07 && now - Math.max(this.tapC[idx], this.tapD[idx]) < 0.07;
    if (!(c.c || c.d) || !pair || this.swapCooldown[idx] > 0) return;

    const cur = this.fighters[idx];
    if (cur.stun > 0 || cur.blockStun > 0 || cur.downTimer > 0 || cur.roll > 0 || cur.move !== null || !cur.grounded) {
      return;
    }
    const next = this.teams[idx].find((f) => f !== cur && !f.eliminated);
    if (!next) return;

    cur.move = null;
    cur.blocking = false;
    cur.crouching = false;
    cur.vx = 0;
    cur.vy = 0;
    next.enter(cur.x, cur.facing);
    this.fighters[idx] = next;
    this.swapCooldown[idx] = 0.6;
    this.effects.push({ x: next.x, y: next.y - 80, t: 0, kind: "shot" });
    c.c = false;
    c.d = false;
  }

  private separate() {
    const [a, b] = this.fighters;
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

  private beginRoundEnd(winner: 0 | 1 | null, message: string, sub: string) {
    if (this.phase !== "fight") return;
    this.phase = "ko";
    this.phaseTime = 0;
    this.roundWinner = winner;
    this.message = message;
    this.messageSub = sub;
    this.shake = 22;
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
      this.messageSub = "";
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
    winner.power = Math.min(POWER_MAX, winner.power + 50);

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
