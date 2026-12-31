/**
 * Sincronización "lockstep": los dos teléfonos ejecutan el mismo combate y solo se
 * envían los botones. Cada paso avanza cuando están los botones de AMBOS jugadores,
 * así movimientos, golpes, poderes, vida y energía no pueden duplicarse ni separarse.
 */
import type { FightEngine } from "../game/engine";
import type { InputManager, InputSource } from "../game/input";
import type { Action } from "../game/types";
import { MAX_FRAME_AHEAD, MAX_INPUT_MASK, type NetMessage } from "./protocol";

export const ACTIONS: Action[] = ["left", "right", "up", "down", "a", "b", "c", "d", "s1", "s2", "s3", "s4", "s5", "s6", "d1", "d2", "d3", "d4", "sup", "trans", "taunt", "grab", "evade", "parry", "assist", "team"];

const BIT = new Map<Action, number>(ACTIONS.map((a, i) => [a, 1 << i]));
const HASH_EVERY = 60;

interface Frame {
  h: number;
  p: number;
}

/** Controles que ve el motor: los dos jugadores, tomados de los pasos sincronizados. */
class SyncedInput implements InputSource {
  private held: [number, number] = [0, 0];
  private pressed: [number, number] = [0, 0];

  push(player: 0 | 1, frame: Frame) {
    this.held[player] = frame.h;
    this.pressed[player] |= frame.p;
  }
  poll() {}
  isHeld(player: 0 | 1, action: Action) {
    return (this.held[player] & BIT.get(action)!) !== 0;
  }
  wasPressed(player: 0 | 1, action: Action) {
    return (this.pressed[player] & BIT.get(action)!) !== 0;
  }
  consumePresses() {
    this.pressed = [0, 0];
  }
}

export function stateHash(engine: FightEngine): string {
  const fighters = engine.teams.flat().map((f) => [f.x, f.y, f.hp, f.power, f.trans, f.transTime, f.novaReady?1:0, f.vx, f.vy, f.facing, f.stun, f.blockStun, f.blocking?1:0, f.guard, f.guardDelay, f.maxTime, f.armor, f.downTimer, f.downPending?1:0, f.invuln, f.roll, f.dash, f.iceLock, f.parryWindow, f.defTime, ...f.defCd, f.moveTime, f.hitsDone, f.connected?1:0, f.moveSerial, f.running?1:0, f.wirePending?1:0, f.move?.id ?? "", f.move?.tier??"", f.bromEclipseX??"", f.eliminated ? 1 : 0].join(","));
  const shots = engine.projectiles.map((p) => `${p.owner}:${p.x}:${p.move.id}:${p.age}`);
  const b = engine.bromDesperation;
  const a=engine.aldricSequence;
  const cinematic = a ? `aldric:${a.kind}:${a.attacker}:${a.time}:${a.x}:${a.y}:${a.landingX}:${a.swing}:${a.hits}:${a.fullDamage}:${a.remainingDamage}:${a.slammed}:${a.move.tier??""}` : b ? `brom:${b.attacker}:${b.time}:${b.hits}:${b.move.tier??""}` : "";
  return [engine.phase, engine.phaseTime, engine.battle, engine.timeLeft, engine.hitstop, ...engine.comboHits, ...engine.comboDamage, engine.fighters[0].char.id, engine.fighters[1].char.id, cinematic, ...fighters, ...shots].join("|");
}

export class Lockstep {
  readonly input = new SyncedInput();
  frame = 0;
  desync = false;
  private frames: [Map<number, Frame>, Map<number, Frame>] = [new Map(), new Map()];
  private sentUpTo: number;
  private myHashes = new Map<number, string>();
  private peerHashes = new Map<number, string>();

  constructor(
    readonly me: 0 | 1,
    readonly match: number,
    readonly delay: number,
    private send: (msg: NetMessage) => void,
  ) {
    for (let f = 0; f < delay; f++) for (const p of [0, 1] as const) this.frames[p].set(f, { h: 0, p: 0 });
    this.sentUpTo = delay - 1;
  }

  /** Pasos del rival que ya llegaron y aún no se han jugado. */
  get backlog(): number {
    let n = 0;
    while (this.frames[1 - this.me].has(this.frame + n)) n++;
    return n;
  }

  receive(msg: NetMessage) {
    if (msg.t === "in" && msg.m === this.match) {
      if(!Number.isSafeInteger(msg.f)||msg.f<this.frame||msg.f>this.frame+MAX_FRAME_AHEAD||
        ![msg.h,msg.p].every(v=>Number.isInteger(v)&&v>=0&&v<=MAX_INPUT_MASK))return;
      const peer=this.frames[1 - this.me], old=peer.get(msg.f);
      if(old){if(old.h!==msg.h||old.p!==msg.p)this.desync=true;return;}
      peer.set(msg.f,{h:msg.h,p:msg.p});
    } else if (msg.t === "hash" && msg.m === this.match) {
      if(!Number.isSafeInteger(msg.f)||msg.f%HASH_EVERY||msg.f<this.frame-MAX_FRAME_AHEAD||msg.f>this.frame+MAX_FRAME_AHEAD||
        typeof msg.x!=="string"||msg.x.length>16000)return;
      this.peerHashes.set(msg.f, msg.x);
      this.compare(msg.f);
    }
  }

  /** Lee los botones locales y los programa "delay" pasos adelante. */
  private sample(local: InputManager) {
    const target = this.frame + this.delay;
    if (target <= this.sentUpTo) return;
    local.poll();
    let h = 0;
    let p = 0;
    for (const a of ACTIONS) {
      // El teléfono siempre lee los controles como "jugador 1"; la red decide quién es.
      if (local.isHeld(0, a)) h |= BIT.get(a)!;
      if (local.wasPressed(0, a)) p |= BIT.get(a)!;
    }
    local.consumePresses();
    this.sentUpTo = target;
    this.frames[this.me].set(target, { h, p });
    this.send({ t: "in", m: this.match, f: target, h, p });
  }

  /** Avanza un paso. Devuelve false si todavía falta el paso del rival. */
  tick(engine: FightEngine, local: InputManager, dt: number): boolean {
    if(this.desync)return false;
    this.sample(local);
    const a = this.frames[0].get(this.frame);
    const b = this.frames[1].get(this.frame);
    if (!a || !b) return false;
    this.input.push(0, a);
    this.input.push(1, b);
    engine.step(dt);
    this.frames[0].delete(this.frame);
    this.frames[1].delete(this.frame);
    this.frame++;
    if (this.frame % HASH_EVERY === 0) {
      const x = stateHash(engine);
      this.myHashes.set(this.frame, x);
      this.send({ t: "hash", m: this.match, f: this.frame, x });
      this.compare(this.frame);
      for(const f of this.myHashes.keys())if(f<this.frame-MAX_FRAME_AHEAD)this.myHashes.delete(f);
      for(const f of this.peerHashes.keys())if(f<this.frame-MAX_FRAME_AHEAD)this.peerHashes.delete(f);
    }
    return true;
  }

  private compare(f: number) {
    const mine = this.myHashes.get(f);
    const theirs = this.peerHashes.get(f);
    if (mine === undefined || theirs === undefined) return;
    if (mine !== theirs) this.desync = true;
    this.myHashes.delete(f);
    this.peerHashes.delete(f);
  }
}
