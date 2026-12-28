import { defensesOf } from "./defenses";
import { BROM_ID, BROM_MOVES, BROM_RUPTURE_RANGE } from "./brom/config";
import type { DefSpec } from "./defenses";
import { DOUBLE_FORWARD, DOUBLE_BACK, matchesMotion } from "./motion";
import type { BromCinematicPose } from "./brom/desperation";
import {
  GRAVITY,
  GROUND_Y,
  JUMP_VELOCITY,
  LEFT_WALL,
  RIGHT_WALL,
  DESPERATION_HP,
  MAX_HP,
  MAX_MODE_TIME,
  POWER_STOCK,
  WIDTH,
} from "./types";
import type { Command } from "./types";
import { NORMALS } from "./characters";
import type { CharacterDef, Dir, MoveDef } from "./characters";
import { IDLE, lerpPose, targetPose } from "./pose";
import type { Pose } from "./pose";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function approach(value: number, target: number, step: number): number {
  if (value < target) return Math.min(value + step, target);
  if (value > target) return Math.max(value - step, target);
  return value;
}

const clampX = (x: number) => Math.max(LEFT_WALL + 30, Math.min(RIGHT_WALL - 30, x));
const BASE_SPEED = 290;
const NORMAL_IDS = new Set<string>(Object.values(NORMALS).map((m) => m.id));
const FRICTION_STUN = 1400;
const FRICTION_MOVE = 1800;
const ROLL_TIME = 0.4;
const WEAPON_REACH = { sword: 18, staff: 24, hammer: 14, kunai: 8, none: 0 };

/** Direction code relative to the fighter's facing. */
export function dirOf(cmd: Command, facing: 1 | -1): Dir {
  const fwd = cmd.moveX === facing;
  const back = cmd.moveX === -facing;
  if (cmd.down) return fwd ? "DF" : back ? "DB" : "D";
  return fwd ? "F" : back ? "B" : "N";
}

export class Fighter {
  readonly char: CharacterDef;
  readonly side: 0 | 1;
  x: number;
  y = GROUND_Y;
  vx = 0;
  vy = 0;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  power = 0;
  /** Energía de transformación (0-100) y segundos restantes transformado. */
  trans = 0;
  transTime = 0;
  /** Tiempo restante de la animación de burla. */
  tauntTime = 0;
  /** Posando en la presentación (sin el globo de burla). */
  presenting = false;
  novaReady = false;
  /** Brom: punto de ruptura fijado al iniciar el movimiento y pose de represalia. */
  bromRuptureX: number | null = null;
  bromCounterTime = 0;
  bromCinematicPose: BromCinematicPose | null = null;
  bromDizzy = false;

  gainTrans(v: number) {
    if (this.transTime <= 0) this.trans = Math.min(100, this.trans + v);
  }
  damageScale = 1;
  eliminated = false;
  move: MoveDef | null = null;
  moveTime = 0;
  hitsDone = 0;
  shotFired = false;
  warped = false;
  /** True once the current move has hit or been blocked (opens cancels). */
  connected = false;
  stun = 0;
  blockStun = 0;
  /** Bloqueo glacial temporal aplicado por el súper de Reina del Hielo. */
  iceLock = 0;
  blocking = false;
  /** Defensa especial activa, aura temporal y enfriamientos (ver defenses.ts). */
  defense: DefSpec | null = null;
  defTime = 0;
  buff: DefSpec | null = null;
  buffTime = 0;
  defCd: number[] = [0, 0, 0, 0];
  /** Brief timing window for a precise defensive parry. */
  parryWindow = 0;
  /** Short throw-tech window opened only after being hit by a grab. */
  grabEscapeWindow = 0;
  crouching = false;
  downTimer = 0;
  downPending = false;
  invuln = 0;
  roll = 0;
  rollVx = 0;
  dash = 0;
  dashVx = 0;
  maxTime = 0;
  flash = 0;
  animTime = 0;
  won = false;
  wantShot: MoveDef | null = null;
  events: string[] = [];
  pose: Pose = IDLE;
  backHeld = 0;
  private backT = -10;
  private time = 0;
  private prevMoveX: -1 | 0 | 1 = 0;
  private lastFwd = -10;
  private lastBack = -10;
  private tapT = { a: -10, b: -10, c: -10 };
  private hist: Array<{ d: Dir; t: number }> = [];
  private wantGrab = false;
  private pressCmd: Command | null = null;
  private pressT = -10;
  private bromSuperUntil = -10;

  constructor(char: CharacterDef, side: 0 | 1, x: number, facing: 1 | -1) {
    this.char = char;
    this.maxHp = char.maxHp ?? MAX_HP;
    this.hp = this.maxHp;
    this.side = side;
    this.x = x;
    this.facing = facing;
  }

  /** Puts the fighter on the stage for a new battle. Keeps HP and power. */
  enter(x: number, facing: 1 | -1) {
    this.transTime = 0;
    if (this.char.id === BROM_ID) this.novaReady = false;
    this.bromRuptureX = null;
    this.bromCounterTime = 0;
    this.bromCinematicPose = null;
    this.bromDizzy = false;
    this.tauntTime = 0;
    this.presenting = false;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.move = null;
    this.moveTime = 0;
    this.hitsDone = 0;
    this.shotFired = false;
    this.warped = false;
    this.connected = false;
    this.stun = 0;
    this.blockStun = 0;
    this.blocking = false;
    this.defense = null;
    this.defTime = 0;
    this.buff = null;
    this.buffTime = 0;
    this.defCd = [0, 0, 0, 0];
    this.parryWindow = 0;
    this.grabEscapeWindow = 0;
    this.crouching = false;
    this.downTimer = 0;
    this.downPending = false;
    this.invuln = 0;
    this.roll = 0;
    this.dash = 0;
    this.maxTime = 0;
    this.flash = 0;
    this.won = false;
    this.wantShot = null;
    this.events = [];
    this.backHeld = 0;
    this.backT = -10;
    this.prevMoveX = 0;
    this.hist = [];
    this.bromSuperUntil = -10;
    this.pressCmd = null;
    this.pose = IDLE;
  }

  get grounded(): boolean {
    return this.y >= GROUND_Y;
  }

  get ko(): boolean {
    return this.hp <= 0;
  }

  get maxMode(): boolean {
    return this.maxTime > 0;
  }

  /** Visual boss transformation tier, driven by remaining health. */
  get bossPhase(): 0 | 1 | 2 | 3 {
    if (!this.char.boss) return 0;
    const ratio = this.hp / Math.max(1, this.maxHp);
    return ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
  }

  get hurtbox(): Rect {
    return { x: this.x - 24, y: this.y - 122, w: 48, h: 122 };
  }

  /** Active hit slice of a multi-hit move, or -1 when no hitbox is active. */
  activeSlice(): number {
    const m = this.move;
    if (!m || m.kind === "projectile" || !m.box) return -1;
    const t = this.moveTime - m.startup;
    if (t < 0 || t >= m.active) return -1;
    // El primer impacto del definitivo de Brom es la única caja normal.
    // Los cinco siguientes pertenecen a la secuencia confirmada del motor.
    const n = m.id === BROM_MOVES.ultimate ? 1 : m.hits ?? 1;
    return Math.min(n - 1, Math.floor(t / (m.active / n)));
  }

  hitRect(): Rect | null {
    const m = this.move;
    if (!m || !m.box || this.activeSlice() < 0) return null;
    const b = m.box;
    // El arma alarga los golpes normales.
    const w = b.w + (NORMAL_IDS.has(m.id) && !m.grab ? WEAPON_REACH[this.char.weapon] : 0);
    const x = this.facing === 1 ? this.x + b.xo : this.x - b.xo - w;
    return { x, y: this.y - b.yt, w, h: b.h };
  }

  update(dt: number, cmd: Command, opp: Fighter) {
    if (this.transTime > 0) {
      this.transTime = Math.max(0, this.transTime - dt);
      if (this.move) this.moveTime += dt * 0.2;
    }
    // Brom usa la misma entrada de combate para F y los comandos de media luna.
    // Los demás conservan su nova de transformación.
    if (this.char.id !== BROM_ID && cmd.super && this.transTime > 0 && this.novaReady && this.hp > 0 && this.stun <= 0 && this.blockStun <= 0 && this.downTimer <= 0) {
      this.novaReady = false;
      this.events.push("nova");
      cmd = { ...cmd, super: false };
    }
    if (cmd.trans && this.hp > 0 && this.stun <= 0 && this.blockStun <= 0 && this.downTimer <= 0) {
      if (this.transTime <= 0 && this.trans >= 100 && (this.char.id !== BROM_ID || (this.grounded && this.move === null && !this.defense && this.dash <= 0 && this.roll <= 0 && this.iceLock <= 0))) {
        this.trans = 0;
        this.transTime = 12;
        this.novaReady = true;
        this.invuln = Math.max(this.invuln, 0.8);
        this.events.push("transform");
      }
    }
    this.time += dt;
    this.animTime += dt;
    this.tauntTime = Math.max(0, this.tauntTime - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.bromCounterTime = Math.max(0, this.bromCounterTime - dt);
    this.wantShot = null;
    this.stun = Math.max(0, this.stun - dt);
    this.blockStun = Math.max(0, this.blockStun - dt);
    this.iceLock = Math.max(0, this.iceLock - dt);
    this.parryWindow = Math.max(0, this.parryWindow - dt);
    this.grabEscapeWindow = Math.max(0, this.grabEscapeWindow - dt);
    // Reina del Hielo: durante la prisión glacial el rival queda inmovilizado.
    // Se mantienen los temporizadores y la física se reanuda al terminar el efecto.
    if (this.iceLock > 0 && !this.ko) {
      this.vx = 0;
      this.vy = 0;
      this.move = null;
      this.dash = 0;
      this.roll = 0;
      this.blocking = false;
      this.pose = lerpPose(this.pose, targetPose(this), Math.min(1, dt * 18));
      return;
    }

    // Throw tech: tap GRAB during the short window after an enemy throw connects.
    // It breaks the throw, cancels the knockdown and creates a brief separation.
    if (this.grabEscapeWindow > 0 && cmd.grab && !this.ko) {
      this.grabEscapeWindow = 0;
      this.stun = 0;
      this.blockStun = 0;
      this.downTimer = 0;
      this.downPending = false;
      this.move = null;
      this.vx = -this.facing * 260;
      this.invuln = Math.max(this.invuln, 0.22);
      this.events.push("throwEscape");
    }
    this.downTimer = Math.max(0, this.downTimer - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.roll = Math.max(0, this.roll - dt);
    this.dash = Math.max(0, this.dash - dt);
    this.maxTime = Math.max(0, this.maxTime - dt);
    for (let i = 0; i < this.defCd.length; i++) this.defCd[i] = Math.max(0, this.defCd[i] - dt);
    if (this.defense) {
      this.defTime -= dt;
      if (this.defTime <= 0 || this.stun > 0) {
        this.defense = null;
        this.defTime = 0;
      }
    }
    if (this.buff) {
      this.buffTime -= dt;
      if (this.buffTime <= 0) {
        this.buff = null;
        this.buffTime = 0;
      }
    }

    if (this.ko) {
      this.vx = approach(this.vx, 0, FRICTION_STUN * dt);
      this.integrate(dt);
      this.pose = lerpPose(this.pose, targetPose(this), Math.min(1, dt * 14));
      return;
    }

    // Advance the current move.
    const cur = this.move;
    if (cur) {
      // Los golpes normales son más rápidos en luchadores ligeros y más lentos en pesados.
      this.moveTime += NORMAL_IDS.has(cur.id) ? dt * (1 + (1 - this.char.build) * 0.7) : dt;
      if (cur.kind === "projectile" && !this.shotFired && this.moveTime >= cur.startup) {
        this.shotFired = true;
        this.wantShot = cur;
      }
      if (cur.kind === "warp" && !this.warped && this.moveTime >= cur.startup) {
        this.warped = true;
        this.x = clampX(opp.x - opp.facing * 66);
        this.facing = opp.x > this.x ? 1 : -1;
        this.events.push("warp");
      }
      if (this.moveTime >= cur.startup + cur.active + cur.recovery) this.move = null;
    }

    // Motion history, charge and double-tap dash.
    const dir = dirOf(cmd, this.facing);
    this.recordDir(dir);
    if (dir === "B" || dir === "DB") {
      this.backHeld += dt;
      this.backT = this.time;
    } else if (this.time - this.backT > 0.5) {
      this.backHeld = 0;
    }
    if (cmd.moveX !== this.prevMoveX) {
      if (cmd.moveX === this.facing) {
        if (this.time - this.lastFwd < 0.25 && this.grounded && this.canMove()) this.startDash(this.facing);
        this.lastFwd = this.time;
      } else if (cmd.moveX === -this.facing) {
        const back: 1 | -1 = this.facing === 1 ? -1 : 1;
        if (this.time - this.lastBack < 0.25 && this.grounded && this.canMove()) this.startDash(back, true);
        this.lastBack = this.time;
      }
    }
    this.prevMoveX = cmd.moveX;

    // Button pairs: A+B = roll / escape, B+C = MAX mode.
    if (cmd.a) this.tapT.a = this.time;
    if (cmd.b) this.tapT.b = this.time;
    if (cmd.c) this.tapT.c = this.time;
    const now = this.time;
    const near = (p: number, q: number) => Math.abs(p - q) < 0.07 && now - Math.max(p, q) < 0.07;
    const rollPair = (cmd.a || cmd.b) && near(this.tapT.a, this.tapT.b);
    const maxPair = (cmd.b || cmd.c) && near(this.tapT.b, this.tapT.c);
    const canCancel = this.move === null || (this.move.cost === 0 && this.moveTime < 0.12);

    let busy = this.stun > 0 || this.blockStun > 0 || this.downTimer > 0 || this.roll > 0 || this.tauntTime > 0;
    // La burla es una acción visual: no golpea, no consume energía y deja al luchador quieto.
    if (cmd.taunt && !busy && this.grounded && this.move === null && this.dash === 0 && this.defense === null) {
      this.tauntTime = 1.15;
      this.vx = 0;
      this.blocking = false;
      busy = true;
    }
    if (cmd.parry && !busy && this.grounded && this.move === null && this.dash === 0 && this.roll === 0) {
      this.parryWindow = 0.17;
      this.events.push("parry");
    }
    if (this.stun > 0 && rollPair && this.power >= POWER_STOCK) {
      this.power -= POWER_STOCK;
      this.stun = 0;
      this.blockStun = 0;
      this.vx = -this.facing * 240;
      this.invuln = 0.3;
      this.events.push("escape");
      busy = this.downTimer > 0 || this.roll > 0;
    }
    // Botón dedicado de esquiva para pantallas táctiles: permite rodar sin
    // tener que pulsar dos ataques simultáneamente. Si no hay dirección,
    // realiza una evasión hacia atrás respecto al rival.
    if (!busy && cmd.evade && this.grounded && this.dash === 0 && canCancel) {
      const evadeDir: -1 | 1 = cmd.moveX !== 0 ? cmd.moveX : (this.facing === 1 ? -1 : 1);
      this.startRoll(evadeDir);
      busy = true;
    }
    if (!busy && this.grounded && this.dash === 0 && canCancel && rollPair && cmd.moveX !== 0) {
      this.startRoll(cmd.moveX);
      busy = true;
    }
    if (!busy && maxPair && this.maxTime === 0 && this.power >= POWER_STOCK && canCancel) {
      this.power -= POWER_STOCK;
      this.maxTime = MAX_MODE_TIME;
      this.events.push("max");
    }

    if (cmd.defense >= 0 && !busy && this.move === null && this.defense === null && this.roll === 0) this.tryDefense(cmd.defense, cmd.moveX);

    const closeToOpp = Math.abs(opp.x - this.x) < 85;
    this.wantGrab = cmd.grab || (rollPair && cmd.moveX === 0 && closeToOpp);
    // No perder F si se pulsa justo al terminar un golpe, paso o transformación.
    if (this.char.id === BROM_ID) {
      if (cmd.super && !busy && (this.canDesperation() || this.power >= POWER_STOCK || (this.transTime > 0 && this.novaReady))) {
        this.bromSuperUntil = this.time + .40;
      }
      cmd = { ...cmd, super: this.time <= this.bromSuperUntil && this.grounded };
      if (busy) this.bromSuperUntil = -10;
    }
    const attacking = cmd.grab || cmd.a || cmd.b || cmd.c || cmd.d || cmd.special >= 0 || cmd.super;
    this.crouching = this.grounded && cmd.down && this.roll === 0;
    this.blocking =
      !busy && this.defense === null && this.grounded && this.move === null && this.dash === 0 && !attacking && (cmd.down || cmd.moveX === -this.facing);

    // Input buffer: a button pressed up to 0.15s before a cancel window opens still counts.
    if (attacking) {
      this.pressCmd = { ...cmd };
      this.pressT = this.time;
    }
    // Una cancelación solo se abre después de conectar un golpe normal.
    // La ventana corta evita que el jugador encadene ataques fuera de tiempo.
    const cancelling =
      this.connected &&
      this.move !== null &&
      this.move.cost === 0 &&
      NORMAL_IDS.has(this.move.id) &&
      this.moveTime <= this.move.startup + this.move.active + this.move.recovery;
    let useCmd = cmd;
    if (cancelling && !attacking && this.pressCmd && this.time - this.pressT < 0.22) {
      useCmd = { ...this.pressCmd, moveX: cmd.moveX, down: cmd.down, jump: false };
      this.wantGrab = useCmd.grab;
    }
    const canStart =
      !busy &&
      this.defense === null &&
      !this.blocking &&
      (this.move === null ||
        cancelling ||
        (this.maxTime > 0 && this.moveTime >= this.move.startup + this.move.active));
    if (canStart) {
      if (this.grounded) this.tryGroundMove(useCmd, cancelling);
      else if (this.move === null) this.tryAirMove(cmd);
    }

    if (this.char.id === BROM_ID && this.move?.id === BROM_MOVES.rupture && this.bromRuptureX === null) {
      const delta = Math.max(-BROM_RUPTURE_RANGE, Math.min(BROM_RUPTURE_RANGE, opp.x - this.x));
      this.bromRuptureX = clampX(this.x + delta);
    }

    if (cmd.jump && this.grounded && !busy && this.defense === null && !this.blocking && this.move === null && this.dash === 0) {
      this.vy = JUMP_VELOCITY;
    }

    if (!busy && this.move === null && this.dash === 0 && this.roll === 0 && opp.x !== this.x) {
      this.facing = opp.x > this.x ? 1 : -1;
    }

    // Horizontal movement.
    const speed = BASE_SPEED * this.char.speed * (this.maxMode ? 1.1 : 1) * (this.transTime > 0 ? 1.3 : 1);
    const mv = this.move;
    if (this.roll > 0) this.vx = this.rollVx;
    else if (this.dash > 0) this.vx = this.dashVx;
    else if (busy) this.vx = approach(this.vx, 0, FRICTION_STUN * dt);
    else if (mv && mv.lunge !== undefined && this.activeSlice() >= 0) this.vx = this.facing * mv.lunge;
    else if (mv) this.vx = approach(this.vx, 0, FRICTION_MOVE * dt);
    else if (this.defense) this.vx = approach(this.vx, 0, FRICTION_MOVE * dt);
    else if (this.blocking) this.vx = cmd.moveX === -this.facing ? -this.facing * speed * 0.45 : 0;
    else if (this.crouching) this.vx = approach(this.vx, 0, FRICTION_MOVE * dt);
    else this.vx = cmd.moveX * speed * (this.grounded ? 1 : 0.9);

    // Facing changes only while free.
    this.integrate(dt);
    this.pose = lerpPose(this.pose, targetPose(this), Math.min(1, dt * 16));
  }

  private canMove(): boolean {
    return this.stun <= 0 && this.blockStun <= 0 && this.downTimer <= 0 && this.roll <= 0 && this.tauntTime <= 0 && this.move === null;
  }

  private integrate(dt: number) {
    if (!this.grounded || this.vy < 0) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        const landing = this.vy > 0;
        this.vy = 0;
        if (landing && this.downPending) {
          this.downPending = false;
          this.downTimer = 0.9;
          this.stun = 0;
          this.move = null;
          this.roll = 0;
          this.dash = 0;
          this.vx = 0;
        }
      }
    }
    this.x = clampX(this.x + this.vx * dt);
  }

  private startMove(base: MoveDef) {
    const m = this.char.normals?.[base.id] ? { ...base, ...this.char.normals[base.id] } : base;
    this.move = m;
    if (m.motion) this.hist = [];
    if (m.button === "super") {
      this.dash = 0;
      if (this.char.id === BROM_ID) this.bromSuperUntil = -10;
    }
    if (m.id === BROM_MOVES.ultimate) {
      this.events.push("bromUltimate");
      if (m.cost === 0) this.novaReady = false;
    }
    this.bromRuptureX = null;
    this.moveTime = 0;
    this.hitsDone = 0;
    this.shotFired = false;
    this.warped = false;
    this.connected = false;
    this.pressCmd = null;
    if (m.cost > 0) {
      this.power -= m.cost;
      this.events.push("super");
    }
    if (m.charge) this.backHeld = 0;
    if (m.invuln) this.invuln = Math.max(this.invuln, m.startup);
    if (m.rise !== undefined && this.grounded) this.vy = m.rise;
    if (m.lunge === undefined) this.vx = 0;
  }

  /** Usa la defensa especial `i` del luchador si está lista. */
  private tryDefense(i: number, moveX: number) {
    const d = defensesOf(this.char)[i];
    if (!d || this.defCd[i] > 0) return;
    this.defCd[i] = d.cooldown;
    if (d.type === "buff") {
      this.buff = d;
      this.buffTime = d.duration;
      this.events.push("buff");
      return;
    }
    this.defense = d;
    this.defTime = d.duration;
    this.events.push("def");
    if (d.type === "dodge") {
      const dir: 1 | -1 = moveX !== 0 ? (moveX as 1 | -1) : (-this.facing as 1 | -1);
      this.startDash(dir, dir === -this.facing);
      this.invuln = Math.max(this.invuln, d.invuln ?? 0.3);
    } else if (d.type === "repel") {
      this.events.push("repel");
    }
  }

  private startDash(dir: 1 | -1, back = false) {
    this.dash = back ? 0.22 : 0.25;
    this.dashVx = dir * (back ? 380 : 540) * this.char.speed;
    if (back) this.invuln = Math.max(this.invuln, 0.22);
  }

  private startRoll(dir: 1 | -1) {
    this.roll = ROLL_TIME;
    this.rollVx = dir * 380 * this.char.speed;
    this.invuln = Math.max(this.invuln, ROLL_TIME);
    this.move = null;
    this.blocking = false;
    this.events.push("roll");
  }

  private recordDir(d: Dir) {
    const last = this.hist[this.hist.length - 1];
    if (!last || last.d !== d) {
      this.hist.push({ d, t: this.time });
      if (this.hist.length > 16) this.hist.shift();
    }
  }

  private motionOk(m: MoveDef): boolean {
    const seq = m.motion ?? [];
    if (m.charge) {
      // La última dirección sostenida hacia atrás puede durar más que el gesto.
      const last = this.hist[this.hist.length - 1];
      return !!last && last.d === seq[seq.length - 1] && this.time - last.t < .4;
    }
    return matchesMotion(this.hist, seq, this.time, Math.max(m.window ?? 0, seq.length > 3 ? 1.70 : .78));
  }

  private buttonPressed(m: MoveDef, cmd: Command): boolean {
    if (m.button === "punch") return cmd.a || cmd.c;
    if (m.button === "kick") return cmd.b || cmd.d;
    return cmd.c || cmd.d;
  }

  /** Desperation moves need 2 bars and low health (or MAX mode). */
  canDesperation(): boolean {
    const d = this.char.desperation;
    // El jefe conserva la condición de vida baja; los demás solo necesitan la barra completa.
    return this.power >= d.cost && (!this.char.boss || this.hp <= this.maxHp * DESPERATION_HP || this.maxMode);
  }

  private chooseSpecial(cmd: Command): MoveDef | null {
    const desp = this.char.desperation;
    const freeBrom = this.char.id === BROM_ID && this.transTime > 0 && this.novaReady;
    const canSuper = this.char.id !== "f30" || this.transTime > 0;
    // Prioridad: doble media luna + puño (A/C) antes de cualquier técnica simple.
    const punch = cmd.a || cmd.c;
    const doubleBack = punch && matchesMotion(this.hist, DOUBLE_BACK, this.time, 1.7);
    const doubleForward = punch && matchesMotion(this.hist, DOUBLE_FORWARD, this.time, 1.7);
    if (freeBrom && (cmd.super || doubleBack)) return {...desp, cost:0};
    if (this.canDesperation() && ((cmd.super && canSuper) || doubleBack)) return desp;
    if (canSuper && this.power >= this.char.super.cost && doubleForward) return this.char.super;
    if (cmd.super && canSuper && this.power >= POWER_STOCK) return this.char.super;

    const list: MoveDef[] = [...(this.canDesperation() ? [desp] : []), ...this.char.specials, ...(canSuper ? [this.char.super] : [])];
    for (const m of list) {
      if (m.cost > this.power || !this.buttonPressed(m, cmd)) continue;
      if (m.charge) {
        const charged = this.backHeld >= 0.45 && this.time - this.backT < 0.4;
        if (!charged || !this.motionOk(m)) continue;
      } else if (!this.motionOk(m)) {
        continue;
      }
      return m;
    }
    if (cmd.special >= 0) {
      const q = this.char.specials[cmd.special];
      if (q && q.cost <= this.power) return q;
    }
    return null;
  }

  private tryGroundMove(cmd: Command, cancelling: boolean) {
    const special = this.chooseSpecial(cmd);
    if (special) {
      this.startMove(special);
      return;
    }

    let next: MoveDef | null = null;
    if (this.wantGrab && !this.crouching) next = NORMALS.grab;
    else if (this.crouching) {
      if (cmd.a || cmd.c) next = NORMALS.crouchJab;
      else if (cmd.b || cmd.d) next = NORMALS.sweep;
    } else if (cmd.c && cmd.moveX === this.facing) next = NORMALS.overhead;
    else if (cmd.a) next = NORMALS.jab;
    else if (cmd.c) next = NORMALS.hook;
    else if (cmd.d) next = NORMALS.heavyKick;
    else if (cmd.b) next = NORMALS.kick;
    if (!next) return;

    // Rutas de combo: ligeros -> medios/pesados; medios -> remates.
    // Los especiales pueden cancelar cualquier normal confirmado (chooseSpecial arriba).
    if (cancelling) {
      const cur = this.move;
      if (!cur || next.id === cur.id) return;
      const route = this.char.comboRoute ?? ["jab", "hook", "heavyKick"];
      const curIndex = route.indexOf(cur.id);
      const nextIndex = route.indexOf(next.id);
      const signatureLink = curIndex >= 0 && nextIndex === curIndex + 1;
      const lightStarter = cur.id === "jab" || cur.id === "crouchJab";
      const mediumStarter = cur.id === "hook" || cur.id === "kick";
      const universalLink = (lightStarter && ["hook", "kick", "heavyKick", "overhead", "sweep"].includes(next.id)) ||
        (mediumStarter && ["heavyKick", "sweep", "overhead"].includes(next.id));
      if (!signatureLink && !universalLink) return;
    }
    this.startMove(next);
  }

  private tryAirMove(cmd: Command) {
    if (cmd.a || cmd.c) this.startMove(NORMALS.airPunch);
    else if (cmd.b || cmd.d) this.startMove(NORMALS.airKick);
  }
}

export class Projectile {
  readonly move: MoveDef;
  readonly owner: 0 | 1;
  readonly dir: 1 | -1;
  x: number;
  height: number;
  alive = true;
  age = 0;

  constructor(move: MoveDef, owner: 0 | 1, x: number, dir: 1 | -1) {
    this.move = move;
    this.owner = owner;
    this.dir = dir;
    this.x = x;
    this.height = move.projectile ? move.projectile.y : 60;
  }

  update(dt: number) {
    const p = this.move.projectile;
    this.x += this.dir * (p ? p.speed : 0) * dt;
    this.age += dt;
    const life = p ? p.life : 1;
    if (this.age > life || this.x < -100 || this.x > WIDTH + 100) this.alive = false;
  }

  get box(): Rect {
    const p = this.move.projectile;
    const w = p ? p.w : 20;
    const h = p ? p.h : 20;
    return { x: this.x - w / 2, y: GROUND_Y - this.height - h / 2, w, h };
  }
}

export { GROUND_Y };
