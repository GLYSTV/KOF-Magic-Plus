import { ALDRIC_ID, ALDRIC_MOVES, isAldricPower } from "./aldric/config";
import { defensesOf } from "./defenses";
import { BROM_ID, BROM_MOVES, BROM_RUPTURE_RANGE, BROM_ECLIPSE_RANGE } from "./brom/config";
import type { DefSpec } from "./defenses";
import { DOUBLE_FORWARD, DOUBLE_BACK, matchesMotion, matchesRotation, rotationCount } from "./motion";
import { capacityForSlot, CHARGE_SECONDS, COMMAND_PAIR_WINDOW, GUARD_MAX, hiddenReady, MAX_DAMAGE_FACTOR, tierMove } from "./combatRules";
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
  if (cmd.upHeld ?? cmd.jump) return fwd ? "UF" : back ? "UB" : "U";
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
  readonly powerCapacity: number;
  guard = GUARD_MAX;
  guardDelay = 0;
  armor = 0;
  wirePending = false;
  running = false;
  private ownJump = false;
  private jumpAt = -10;
  private jumpPending = -10;
  private chargeWasBack = false;
  private pendingHidden: {button:"c"|"d";at:number} | null=null;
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
  bromEclipseX: number | null = null;
  bromCounterTime = 0;
  bromCinematicPose: BromCinematicPose | null = null;
  bromDizzy = false;
  bromCaught = false;
  aldricCaught = false;
  aldricRecoil=0;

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
  /** Número de ataque: distingue dos usos seguidos de la misma técnica. */
  moveSerial = 0;
  /** Normales ya usados en la cadena actual (evita bucles B → C → B). */
  private chain: string[] = [];
  /** Golpes recibidos en el aire desde el último lanzamiento. */
  juggleCount = 0;
  juggleKey = "";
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
  /** Presentation-only snapshot of a physical floor crossing. Never read by combat. */
  lastLanding: { at: number; x: number; speed: number } | null = null;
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
  private tapT = { a: -10, b: -10, c: -10, d: -10 };
  private hist: Array<{ d: Dir; t: number }> = [];
  private wantGrab = false;
  private pressCmd: Command | null = null;
  private pressT = -10;
  private bromSuperUntil = -10;
  private bromSuperAlt = false;
  private bromSuperBack = false;

  constructor(char: CharacterDef, side: 0 | 1, x: number, facing: 1 | -1, teamSlot = 0) {
    this.char = char;
    this.powerCapacity = capacityForSlot(teamSlot);
    this.maxHp = char.maxHp ?? MAX_HP;
    this.hp = this.maxHp;
    this.side = side;
    this.x = x;
    this.facing = facing;
  }

  /** Puts the fighter on the stage for a new battle. Keeps HP and power. */
  enter(x: number, facing: 1 | -1) {
    this.transTime = 0;
    if (this.char.id === BROM_ID || this.char.id === ALDRIC_ID) this.novaReady = false;
    this.bromRuptureX = null;
    this.bromEclipseX = null;
    this.bromCounterTime = 0;
    this.bromCinematicPose = null;
    this.bromDizzy = false;
    this.bromCaught = false;
    this.aldricCaught = false;
    this.aldricRecoil=0;
    this.tauntTime = 0;
    this.presenting = false;
    this.x = x;
    this.y = GROUND_Y;
    this.lastLanding = null;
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
    this.guard = GUARD_MAX; this.guardDelay = 0; this.armor = 0; this.wirePending = false;
    this.running = false; this.ownJump = false; this.jumpAt = -10; this.jumpPending = -10;
    this.pendingHidden=null; this.chargeWasBack = false; this.tapT = { a:-10,b:-10,c:-10,d:-10 }; this.lastFwd = this.lastBack = -10;
    this.backHeld = 0;
    this.backT = -10;
    this.prevMoveX = 0;
    this.hist = [];
    this.bromSuperUntil = -10;
    this.bromSuperAlt = false;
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

  get canHidden(): boolean { return hiddenReady(this.hp,this.maxHp,this.maxMode,this.power); }
  interruptJump(){ this.ownJump=false; this.jumpPending=-10; }
  /** A confirmed strike consumes its initiating button tap. Adjacent new
   * buttons still form deliberate chords before a hit or on the same step. */
  confirmContact(move:MoveDef) {
    if(this.move!==move||this.connected)return;
    this.connected=true;
    if(NORMAL_IDS.has(move.id))this.tapT={a:-10,b:-10,c:-10,d:-10};
  }

  gainPower(v:number) { this.power = Math.max(0,Math.min(this.powerCapacity,this.power+v)); }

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
    // Los veinticinco siguientes pertenecen a la secuencia confirmada del motor.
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
    if (this.char.id !== BROM_ID && this.char.id !== ALDRIC_ID && cmd.super && !this.maxMode && this.transTime > 0 && this.novaReady && this.hp > 0 && this.stun <= 0 && this.blockStun <= 0 && this.downTimer <= 0) {
      this.novaReady = false;
      this.events.push("nova");
      cmd = { ...cmd, super: false };
    }
    if (cmd.trans && this.hp > 0 && this.stun <= 0 && this.blockStun <= 0 && this.downTimer <= 0) {
      if (this.transTime <= 0 && this.trans >= 100 && ((this.char.id !== BROM_ID && this.char.id!==ALDRIC_ID) || (this.grounded && this.move === null && !this.defense && this.dash <= 0 && this.roll <= 0 && this.iceLock <= 0))) {
        this.trans = 0;
        this.transTime = 12;
        this.novaReady = true;
        this.invuln = Math.max(this.invuln, 0.8);
        this.events.push("transform");
      }
    }
    this.time += dt;
    this.guardDelay = Math.max(0,this.guardDelay-dt);
    if(this.guardDelay === 0) this.guard = Math.min(GUARD_MAX,this.guard+25*dt);
    if(this.ownJump && cmd.upHeld===false && this.time-this.jumpAt < .12 && this.vy < -390) this.vy = -390;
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
    if (this.grabEscapeWindow > 0 && (cmd.grab || (cmd.moveX !== 0 && (cmd.a || cmd.b || cmd.c || cmd.d))) && !this.ko) {
      this.grabEscapeWindow = 0;
      this.stun = 0;
      this.blockStun = 0;
      this.downTimer = 0;
      this.downPending = false;
      this.move = null;
      this.y=GROUND_Y; this.vy=0; this.wirePending=false;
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
        const nextFacing=opp.x > this.x ? 1 : -1;
      if(nextFacing!==this.facing){this.hist=[];this.backHeld=0;this.chargeWasBack=false;this.running=false;}
      this.facing=nextFacing;
        this.events.push("warp");
      }
      if (this.moveTime >= cur.startup + cur.active + cur.recovery) {this.move = null; this.armor=0;}
    }

    // Motion history, charge and double-tap dash.
    const dir = dirOf(cmd, this.facing);
    this.recordDir(dir);
    const isBack = dir === "B" || dir === "DB";
    if (isBack) {
      if (!this.chargeWasBack) this.backHeld = 0;
      this.backHeld += dt;
      this.backT = this.time;
    } else if (this.time - this.backT > .45) this.backHeld = 0;
    this.chargeWasBack = isBack;

    if (cmd.moveX !== this.prevMoveX) {
      if (dir === "F") {
        if (this.time - this.lastFwd < .25 && this.grounded && this.canMove()) this.running = true;
        this.lastFwd = this.time;
      } else if (dir === "B") {
        if (this.time - this.lastBack < .25 && this.grounded && this.canMove()) this.startDash(-this.facing as 1|-1,true);
        this.lastBack = this.time;
      }
    }
    this.prevMoveX = cmd.moveX;
    if(cmd.moveX!==this.facing || cmd.down || !this.canMove()) this.running=false;

    // Chords work across adjacent simulation frames. Consume each matched pair
    // once; a later third button cannot reuse the first tap.
    for(const k of ["a","b","c","d"] as const) if(cmd[k]) this.tapT[k]=this.time;
    const pair=(a:"a"|"b"|"c"|"d",b:"a"|"b"|"c"|"d") =>
      (cmd[a]||cmd[b]) && Math.abs(this.tapT[a]-this.tapT[b]) <= COMMAND_PAIR_WINDOW &&
      this.time-Math.max(this.tapT[a],this.tapT[b]) <= COMMAND_PAIR_WINDOW;
    const rollPair=pair("a","b");
    const maxPair=!rollPair && pair("b","c");
    const heavyPair=!rollPair && !maxPair && pair("c","d");
    const parryPair=!rollPair && !maxPair && !heavyPair && pair("a","c");
    if(rollPair) this.tapT.a=this.tapT.b=-10;
    if(maxPair) this.tapT.b=this.tapT.c=-10;
    if(heavyPair) this.tapT.c=this.tapT.d=-10;
    if(parryPair) this.tapT.a=this.tapT.c=-10;
    const normalMove = !!this.move && NORMAL_IDS.has(this.move.id);
    const confirmedNormal = normalMove && this.connected;
    const earlyNormal = normalMove && this.moveTime < Math.max(.12,this.move!.startup);
    const canCancel = this.move === null || earlyNormal || confirmedNormal;
    const specialBack=matchesMotion(this.hist,DOUBLE_BACK,this.time,1.7);
    const hiddenInput=heavyPair && specialBack;
    if(heavyPair){this.pendingHidden=null;cmd={...cmd,c:true,d:true};}
    else if(!rollPair&&!maxPair&&!parryPair){
      // Only the final HP/HK with the double-back command needs a short
      // grace period. Ordinary single attacks stay immediate.
      if(this.pendingHidden && this.time-this.pendingHidden.at>COMMAND_PAIR_WINDOW){
        const button=this.pendingHidden.button;this.pendingHidden=null;
        cmd={...cmd,[button]:true};
      }else if(specialBack && (cmd.c!==cmd.d) && !this.pendingHidden){
        this.pendingHidden={button:cmd.c?"c":"d",at:this.time};
        cmd={...cmd,c:false,d:false};
      }
    }

    let busy = this.stun > 0 || this.blockStun > 0 || this.downTimer > 0 || this.roll > 0 || this.tauntTime > 0;
    const rollRequested = rollPair || cmd.evade;
    const evadeDir = (cmd.moveX!==0?cmd.moveX:rollPair?this.facing:-this.facing) as 1|-1;
    // Landing recovery, defensive cancel and on-hit/blocked-normal cancel.
    if (rollRequested && this.downTimer>0 && this.grounded) {
      this.downTimer=0; this.downPending=false; this.wirePending=false; this.stun=0;
      this.startRoll(evadeDir); this.events.push("quickRecovery"); busy=true;
    } else if (rollRequested && (this.blockStun>0 || this.stun>0 || (confirmedNormal && !busy)) && this.power>=POWER_STOCK && this.grounded && !this.downPending) {
      this.power-=POWER_STOCK; this.stun=this.blockStun=0;
      this.startRoll(evadeDir); this.events.push("guardEscape"); busy=true;
    } else if (rollRequested && !busy && this.grounded && this.dash===0 &&
      (this.move===null || earlyNormal) && this.defense===null) {
      this.startRoll(evadeDir); busy=true;
    }
    if(rollPair) cmd={...cmd,a:false,b:false};
    // Defensive blowback takes precedence over normal attacks, but not MAX2.
    if(heavyPair && !hiddenInput && this.blockStun>0 && this.grounded && this.power>=POWER_STOCK && !this.downPending) {
      this.blockStun=0; this.stun=0; this.blocking=false;
      this.startMove({...NORMALS.blowback,name:"Contraataque de guardia",cost:POWER_STOCK,invuln:true,startup:.10});
      this.events.push("guardBlowback"); cmd={...cmd,c:false,d:false}; busy=false;
    }
    if(!busy && this.grounded && this.maxTime===0 && this.power>=POWER_STOCK && maxPair && canCancel && this.defense===null){
      this.power-=POWER_STOCK; this.maxTime=MAX_MODE_TIME;
      if(earlyNormal || confirmedNormal) { this.move=null; this.pressCmd=null; this.events.push("quickMax"); }
      else this.events.push("max");
      cmd={...cmd,b:false,c:false}; this.running=false;
    } else if(maxPair) cmd={...cmd,b:false,c:false};
    if(cmd.taunt && !busy && this.grounded && this.move===null && this.dash===0 && this.defense===null){
      this.tauntTime=1.15; this.vx=0; this.blocking=false; busy=true;
    }
    if(this.tauntTime>0 && (cmd.moveX!==0||cmd.jump||cmd.a||cmd.b||cmd.c||cmd.d||cmd.super||cmd.evade)){
      this.tauntTime=0; busy=this.stun>0||this.blockStun>0||this.downTimer>0||this.roll>0;
    }
    const closeToOpp = Math.abs(opp.x-this.x)<85;
    const throwChord = parryPair && cmd.moveX===this.facing && closeToOpp;
    if(parryPair && !throwChord) cmd={...cmd,a:false,c:false,parry:true};
    if(cmd.parry && !busy && this.grounded && (this.move===null||earlyNormal) && this.dash===0 && this.roll===0){
      if(earlyNormal) this.move=null;
      this.parryWindow=.17; this.events.push("parry");
    }
    this.wantGrab=cmd.grab||throwChord;
    if(throwChord) cmd={...cmd,grab:true,a:false,c:false};

    if (cmd.defense >= 0 && !busy && this.move === null && this.defense === null && this.roll === 0) this.tryDefense(cmd.defense, cmd.moveX);

    // No perder F si se pulsa justo al terminar un golpe, paso o transformación.
    if (this.char.id === BROM_ID || this.char.id===ALDRIC_ID) {
      if(cmd.super && !busy){
        // Guardar qué versión de F se pulsó; soltar abajo durante la cola
        // no convierte Eclipse en Juicio (ni activa uno sin recursos).
        this.bromSuperAlt=cmd.down;
        this.bromSuperBack=!cmd.down && cmd.moveX===-this.facing;
        const free=this.transTime>0&&this.novaReady;
        // Brom: cada variante exige sus propios recursos. Atrás+F sin
        // Juicio disponible nunca se convierte en Cólera.
        const affordable=this.char.id===BROM_ID
          ? this.bromSuperBack ? (free||(this.maxMode?this.power>=POWER_STOCK:this.canDesperation()))
            : (this.power>=POWER_STOCK||this.maxMode)
          : cmd.down ? (this.power>=POWER_STOCK||this.maxMode)
            : (this.canDesperation()||this.power>=POWER_STOCK||this.maxMode||free);
        this.bromSuperUntil=affordable?this.time+.40:-10;
      }
      cmd = { ...cmd, super: this.time <= this.bromSuperUntil && this.grounded };
      if(busy){this.bromSuperUntil=-10;this.bromSuperAlt=false;}
    }
    if(!this.move) this.armor=0;
    const attacking = cmd.grab || cmd.a || cmd.b || cmd.c || cmd.d || cmd.special >= 0 || cmd.super;
    // Abajo solo se agacha. Atrás guarda de pie; abajo+atrás guarda bajo.
    // Durante el impacto bloqueado conserva la postura hasta que termina.
    const retainingGuard = this.blockStun > 0 && this.blocking && this.grounded && this.stun <= 0 && this.downTimer <= 0;
    if (!retainingGuard) this.crouching = this.grounded && (this.move ? this.move.stance==="crouch" : cmd.down) && this.roll === 0 && this.downTimer <= 0 && this.stun <= 0;
    this.blocking = retainingGuard ||
      (!busy && this.defense === null && this.grounded && this.move === null && this.dash === 0 && !attacking && cmd.moveX === -this.facing);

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
      useCmd = { ...this.pressCmd, jump: false };
      this.wantGrab = useCmd.grab;
    }
    const canStart =
      !busy &&
      this.defense === null &&
      !this.blocking &&
      (this.move === null || cancelling || (heavyPair && earlyNormal) ||
        (throwChord && earlyNormal) ||
        (this.connected && this.move.superCancelable===true && this.moveTime>=this.move.startup && (useCmd.super || useCmd.a || useCmd.c || ((this.char.id===BROM_ID||this.char.id===ALDRIC_ID)&&(useCmd.b||useCmd.d)&&matchesMotion(this.hist,DOUBLE_FORWARD,this.time,1.7)))) ||
        (this.maxMode && this.connected && this.move.button!=="super" && this.moveTime>=this.move.startup));
    if (canStart) {
      if (this.grounded) this.tryGroundMove(useCmd, cancelling);
      else if (this.move === null || (heavyPair && earlyNormal)) this.tryAirMove(cmd);
      else if (cancelling) this.tryAirChain(useCmd);
    }

    if (this.char.id === BROM_ID && this.move?.id === BROM_MOVES.rupture && this.bromRuptureX === null) {
      const delta = Math.max(-BROM_RUPTURE_RANGE, Math.min(BROM_RUPTURE_RANGE, opp.x - this.x));
      this.bromRuptureX = clampX(this.x + delta);
    }
    if(this.char.id===BROM_ID && this.move?.id===BROM_MOVES.eclipse && this.bromEclipseX===null){
      const delta=Math.max(-BROM_ECLIPSE_RANGE,Math.min(BROM_ECLIPSE_RANGE,opp.x-this.x));
      this.bromEclipseX=clampX(this.x+delta);
    }

    // Up during a rotating gesture is not an immediate jump. Holding that
    // sector briefly still jumps; continuing the circle cancels the pending jump.
    const spinning = rotationCount(this.hist,this.time,.65)>=3;
    const up = cmd.upHeld ?? cmd.jump;
    if(cmd.jump && spinning && this.char.advanced?.some(m=>m.rotation)) this.jumpPending=this.time+.17;
    if(!up || this.move) this.jumpPending=-10;
    const jumpNow = (cmd.jump && this.jumpPending<0) || (up && this.jumpPending>0 && this.time>=this.jumpPending);
    if(jumpNow && this.grounded && !busy && this.defense===null && !this.blocking && this.move===null && this.dash===0){
      const big=this.running || this.hist.some(h=>(h.d==="D"||h.d==="DF"||h.d==="DB") && this.time-h.t<.23);
      this.vy=JUMP_VELOCITY*(big?1.18:1); this.ownJump=true; this.jumpAt=this.time; this.jumpPending=-10;
    }

    if (!busy && this.move === null && this.dash === 0 && this.roll === 0 && opp.x !== this.x) {
      const nextFacing=opp.x > this.x ? 1 : -1;
      if(nextFacing!==this.facing){this.hist=[];this.backHeld=0;this.chargeWasBack=false;this.running=false;}
      this.facing=nextFacing;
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
    else if (this.blocking) this.vx = !this.crouching && cmd.moveX === -this.facing ? -this.facing * speed * 0.45 : approach(this.vx, 0, FRICTION_MOVE * dt);
    else if (this.crouching) this.vx = approach(this.vx, 0, FRICTION_MOVE * dt);
    else this.vx = cmd.moveX * speed * (this.grounded ? (this.running ? 1.8 : 1) : 0.9);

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
        this.y = GROUND_Y; this.ownJump=false;
        const landing = this.vy > 0;
        if (landing && !this.bromCaught && !this.aldricCaught && !this.bromCinematicPose && !this.ko) {
          this.lastLanding = { at: this.animTime, x: this.x, speed: this.vy };
        }
        this.vy = 0;
        if (landing && this.downPending) {
          this.downPending = false; this.wirePending=false;
          this.downTimer = 0.9;
          this.stun = 0;
          this.move = null;
          this.roll = 0;
          this.dash = 0;
          this.vx = 0;
        }
      }
    }
    const nextX=this.x+this.vx*dt;
    if(this.wirePending && !this.grounded && (nextX<LEFT_WALL+30 || nextX>RIGHT_WALL-30)){
      this.vx=-Math.sign(this.vx)*340; this.vy=-360; this.wirePending=false;
      this.events.push("wire");
    }
    this.x = clampX(nextX);
  }

  private startMove(base: MoveDef) {
    let m = this.char.normals?.[base.id] ? { ...base, ...this.char.normals[base.id] } : base;
    if(this.maxMode && m.tier!=="max" && m.tier!=="hidden") m={...m,damageMultiplier:MAX_DAMAGE_FACTOR};
    if(m.tier==="max" || m.tier==="hidden") this.maxTime=0;
    this.running=false; this.armor=m.armorHits??0; this.jumpPending=-10; this.pendingHidden=null;
    this.move = m;
    if(NORMAL_IDS.has(m.id))this.crouching=this.grounded&&m.stance==="crouch";
    this.moveSerial++;
    if(m.id===BROM_MOVES.eclipse||isAldricPower(m.id))this.crouching=false;
    if (m.motion || m.rotation || m.tier) this.hist = [];
    if (m.button === "super") {
      this.dash = 0;
      if (this.char.id === BROM_ID || this.char.id===ALDRIC_ID) {this.bromSuperUntil=-10;this.bromSuperAlt=false;}
    }
    if (m.id === BROM_MOVES.ultimate) {
      this.events.push("bromUltimate");
      if (m.cost === 0 && !m.tier) this.novaReady = false;
    }
    if(m.id===ALDRIC_MOVES.dragon && m.cost===0 && !m.tier)this.novaReady=false;
    this.bromRuptureX = null;
    this.bromEclipseX = null;
    this.moveTime = 0;
    this.hitsDone = 0;
    this.shotFired = false;
    this.warped = false;
    this.connected = false;
    this.pressCmd = null;
    if (m.cost > 0 || (m.button==="super" && m.id!==BROM_MOVES.ultimate)) {
      this.power = Math.max(0,this.power-m.cost);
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
    this.running=false; this.dash=0; this.armor=0; this.pendingHidden=null; this.pressCmd=null;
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
      if (this.hist.length > 32) this.hist.shift();
    }
  }

  private motionOk(m: MoveDef): boolean {
    if(m.rotation) return matchesRotation(this.hist,this.time,m.rotation);
    const seq = m.motion ?? [];
    if (m.charge) {
      // La última dirección sostenida hacia atrás puede durar más que el gesto.
      const last = this.hist[this.hist.length - 1];
      return !!last && last.d === seq[seq.length - 1] && this.time - last.t < .4;
    }
    return matchesMotion(this.hist, seq, this.time, Math.max(m.window ?? 0, seq.length > 3 ? 1.70 : .78));
  }

  private buttonPressed(m: MoveDef, cmd: Command): boolean {
    if (m.heavyOnly) return m.button==="kick"?cmd.d:cmd.c;
    if (m.button === "punch") return cmd.a || cmd.c;
    if (m.button === "kick") return cmd.b || cmd.d;
    return cmd.super || cmd.c || cmd.d;
  }

  /** Desperation moves need 2 bars and low health (or MAX mode). */
  canDesperation(): boolean {
    const d = this.char.desperation;
    // El jefe conserva la condición de vida baja; los demás solo necesitan la barra completa.
    return this.power >= d.cost && (!this.char.boss || this.hp <= this.maxHp * DESPERATION_HP || this.maxMode);
  }

  private chooseSpecial(cmd: Command, air=false): MoveDef | null {
    const desp=this.char.desperation;
    const freeBrom=(this.char.id===BROM_ID||this.char.id===ALDRIC_ID) && this.transTime>0 && this.novaReady;
    const canSuper=this.char.id!=="f30" || this.transTime>0 || this.maxMode;
    const punch=cmd.a||cmd.c;
    const doubleBack=punch && matchesMotion(this.hist,DOUBLE_BACK,this.time,1.7);
    const doubleForward=punch && matchesMotion(this.hist,DOUBLE_FORWARD,this.time,1.7);
    const superCancel=!!this.move && this.connected && !NORMAL_IDS.has(this.move.id) && this.move.button!=="super";
    const hiddenCommand=(doubleBack&&cmd.c&&cmd.d)||(this.char.id===BROM_ID&&cmd.c&&matchesRotation(this.hist,this.time,720));
    // Selección explícita: doble cuarto hacia delante + patada o abajo+F.
    // No se confunde con el proyectil horizontal ni con el Juicio de 26 impactos.
    const eclipseInput=this.char.id===BROM_ID&&
      ((cmd.super&&this.bromSuperAlt)||(!punch&&(cmd.b||cmd.d)&&matchesMotion(this.hist,DOUBLE_FORWARD,this.time,1.7)));
    const swordsInput=this.char.id===ALDRIC_ID && ((cmd.super&&this.bromSuperAlt)||doubleForward||((cmd.b||cmd.d)&&matchesMotion(this.hist,DOUBLE_FORWARD,this.time,1.7)));
    if(!air&&swordsInput){
      if(superCancel&&!this.maxMode&&!this.move?.superCancelable)return null;
      const cost=superCancel?(this.maxMode?POWER_STOCK:2*POWER_STOCK):this.maxMode?0:POWER_STOCK;
      return this.power>=cost?tierMove(this.char.super,"sdm",cost,superCancel):null;
    }
    if(!air&&eclipseInput){
      const m=this.char.advanced?.find(m=>m.id===BROM_MOVES.eclipse);
      if(!m)return null;
      if(superCancel&&!this.maxMode&&!this.move?.superCancelable)return null;
      const cost=superCancel?(this.maxMode?POWER_STOCK:2*POWER_STOCK):this.maxMode?0:POWER_STOCK;
      return this.power>=cost?tierMove(m,"sdm",cost,superCancel):null;
    }
    // F sola = súper normal. Desesperado: abajo + F (Brom: atrás + F, porque abajo + F es Eclipse).
    const despF=cmd.super && (this.char.id===BROM_ID ? this.bromSuperBack : this.char.id===ALDRIC_ID ? !this.bromSuperAlt : cmd.down);
    if(superCancel && !this.maxMode){
      // Fuera de MAX solo se permite SC hacia SDM: una petición explícita
      // de Juicio no debe gastar dos barras lanzando Cólera en su lugar.
      if(this.char.id===BROM_ID && despF) return null;
      if(!air && canSuper && this.move?.superCancelable && (doubleForward || cmd.super) && this.power>=2*POWER_STOCK)
        return tierMove(this.char.super,"sdm",2*POWER_STOCK,true);
      return null;
    }
    if(!air && canSuper){
      if(hiddenCommand) return this.canHidden ? tierMove(desp,"hidden",POWER_STOCK,superCancel) : null;
      if(this.maxMode && (doubleBack || despF)){
        const cost=POWER_STOCK*(superCancel?2:1);
        if(this.power>=cost) return tierMove(desp,"max",cost,superCancel);
      }
      if(freeBrom && (despF||doubleBack) && !(this.char.id===BROM_ID && superCancel)) return {...desp,cost:0};
      if(!this.maxMode && this.canDesperation() && (despF||doubleBack)) return desp;
      // Si el Juicio explícito no está disponible, no ejecutar Cólera.
      if(this.char.id===BROM_ID && despF) return null;
      if(doubleForward||cmd.super){
        const cost=this.maxMode&&!superCancel?0:POWER_STOCK;
        if(this.power>=cost) return tierMove(this.char.super,"sdm",cost,superCancel);
      }
    }
    if(cmd.c&&cmd.d) return null;
    // Advanced techniques have priority, but they do not replace the six
    // existing slots or the character's own command table.
    const list=[...(this.char.advanced??[]),...this.char.specials];
    for(const m of list){
      if(m.id===BROM_MOVES.eclipse) continue;
      if((m.stance==="air")!==air || m.cost>this.power || !this.buttonPressed(m,cmd)) continue;
      if(m.charge && !(this.backHeld>=CHARGE_SECONDS && this.time-this.backT<.45)) continue;
      if(!this.motionOk(m)) continue;
      return m;
    }
    if(cmd.special>=0){
      const q=this.char.specials[cmd.special];
      if(q && (q.stance==="air")===air && q.cost<=this.power) return q;
    }
    return null;
  }

  private tryGroundMove(cmd: Command, cancelling: boolean) {
    const special = this.chooseSpecial(cmd);
    if (special) {
      if(this.move?.id===special.id) return;
      this.startMove(special);
      return;
    }

    let next: MoveDef | null = null;
    if (cmd.c && cmd.d) next = NORMALS.blowback;
    else if (this.wantGrab && !cmd.down) next = NORMALS.grab;
    else if (cmd.down) {
      if (cmd.c) next = NORMALS.crouchHeavyPunch;
      else if(cmd.d) next=NORMALS.sweep;
      else if(cmd.a) next=NORMALS.crouchJab;
      else if(cmd.b) next=NORMALS.crouchLightKick;
    } else if (cmd.c && cmd.moveX === this.facing) next = NORMALS.overhead;
    else if (cmd.a) next = NORMALS.jab;
    else if (cmd.c) next = NORMALS.hook;
    else if (cmd.d) next = NORMALS.heavyKick;
    else if (cmd.b) next = NORMALS.kick;
    if (!next || (this.move && !NORMAL_IDS.has(this.move.id))) return;

    // Rutas de combo: ligeros -> medios/pesados; medios -> remates.
    // Los especiales pueden cancelar cualquier normal confirmado (chooseSpecial arriba).
    if (cancelling && next.id!=="blowback") {
      const cur = this.move;
      if (!cur) return;
      // El combo propio permite enlaces y repeticiones que las reglas comunes no dan.
      const own = this.char.signature?.ids;
      const ownStep = !!own && own[this.chain.length] === next.id && this.chain.every((id, i) => own[i] === id);
      if (!ownStep && next.id === cur.id) return;
      const route = this.char.comboRoute ?? ["jab", "hook", "heavyKick"];
      const curIndex = route.indexOf(cur.id);
      const nextIndex = route.indexOf(next.id);
      const signatureLink = curIndex >= 0 && nextIndex === curIndex + 1;
      const lightStarter = ["jab","crouchJab","crouchLightKick"].includes(cur.id);
      const mediumStarter = ["hook","kick","crouchHeavyPunch"].includes(cur.id);
      const universalLink = (lightStarter && ["hook", "kick", "heavyKick", "overhead", "sweep","crouchHeavyPunch"].includes(next.id)) ||
        (mediumStarter && ["heavyKick", "sweep", "overhead"].includes(next.id)) ||
        (cur.id === "kick" && next.id === "hook"); // cadena A → B → C → D
      if (!ownStep && ((!signatureLink && !universalLink) || this.chain.includes(next.id))) return;
    } else this.chain = [];
    this.chain.push(next.id);
    this.startMove(next);
    this.pressCmd = null; // una pulsación no puede dar dos golpes
  }

  /** Combo aéreo: A → B → D (también A → D), solo si el golpe anterior conectó. */
  private tryAirChain(cmd: Command) {
    const id=this.move?.id;
    if(cmd.c) return;
    if(cmd.d && (id==="airPunch"||id==="airKick")) this.startMove(NORMALS.airHeavyKick);
    else if(cmd.b && id==="airPunch") this.startMove(NORMALS.airKick);
  }

  private tryAirMove(cmd: Command) {
    const special=this.chooseSpecial(cmd,true);
    if(special) {this.startMove(special);return;}
    if(cmd.c&&cmd.d) this.startMove(NORMALS.airBlowback);
    else if(cmd.c) this.startMove(NORMALS.airHeavyPunch);
    else if(cmd.d) this.startMove(NORMALS.airHeavyKick);
    else if(cmd.a) this.startMove(NORMALS.airPunch);
    else if(cmd.b) this.startMove(NORMALS.airKick);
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
