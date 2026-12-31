import { defensesOf } from "./defenses";
import { BromBrain } from "./brom/ai";
import { BROM_ID } from "./brom/config";
import { LEFT_WALL, RIGHT_WALL, POWER_STOCK, noCommand } from "./types";
import type { Command, Difficulty } from "./types";
import type { Fighter } from "./fighter";
import type { MoveDef } from "./characters";
import { isNormal } from "./damage";

type Intent = "approach" | "retreat" | "attack" | "sweep" | "block" | "jump" | "shoot" | "super" | "grab" | "idle" | "evade" | "parry";

/** Quick actions are selected only if their cost, stance and range permit them. */
export function tacticalSpecials(self:Fighter, opp:Fighter, distance=Math.abs(opp.x-self.x), cancel=false){
  return self.char.specials.map((move,index)=>({move,index})).filter(({move:m})=>{
    if(m.cost>self.power || (m.grab && !opp.grounded) || (!self.grounded && m.stance!=="air") || (self.grounded&&m.stance==="air"))return false;
    if(m.charge||m.rotation)return false; // directional charge commands are not simulated by the quick AI
    if(m.kind==="projectile")return distance>=(m.grab?0:62);
    const reach=(m.box?.xo??12)+(m.box?.w??65)+Math.max(0,m.lunge??0)*Math.min(.25,m.startup+m.active)+40;
    return m.kind==="warp" ? distance<285 : distance<=reach+(cancel?15:0);
  });
}
export function cpuReactionDelay(reaction:number){return .055+(1-Math.min(1,Math.max(0,reaction)))*.14;}
function activeThreat(m:MoveDef|null, time:number){return !!m && time<m.startup+m.active;}


type Style = "rushdown" | "zoner" | "grappler" | "counter" | "agile" | "balanced" | "boss";
interface CombatProfile {
  style: Style;
  preferredRange: number;
  aggression: number;
  defense: number;
  projectile: number;
  grab: number;
  mobility: number;
  adaptation: number;
}

type CpuRecord = { wins: number; losses: number; playerPatterns: Record<string, number> };
const RECORD_PREFIX = "kof_arcade_cpu_record_v1_";

function readRecord(characterId: string): CpuRecord {
  const empty: CpuRecord = { wins: 0, losses: 0, playerPatterns: {} };
  try {
    if (typeof localStorage === "undefined") return empty;
    const raw = localStorage.getItem(RECORD_PREFIX + characterId);
    if (!raw) return empty;
    const value = JSON.parse(raw) as Partial<CpuRecord>;
    return {
      wins: Math.max(0, Number(value.wins) || 0),
      losses: Math.max(0, Number(value.losses) || 0),
      playerPatterns: value.playerPatterns && typeof value.playerPatterns === "object" ? value.playerPatterns : {},
    };
  } catch { return empty; }
}

/** Persists the CPU's result per fighter so rematches can adjust its tactics. */
export function recordCpuMatch(characterId: string, cpuWon: boolean) {
  try {
    if (typeof localStorage === "undefined") return;
    const record = readRecord(characterId);
    if (cpuWon) record.wins += 1; else record.losses += 1;
    localStorage.setItem(RECORD_PREFIX + characterId, JSON.stringify(record));
  } catch { /* Private browsing or storage limits must never stop a match. */ }
}

/** Stable per-character personality: archetype plus a small deterministic signature. */
function profileFor(f: Fighter): CombatProfile {
  const c = f.char;
  const identity = `${c.id} ${c.name} ${c.title} ${c.blurb}`.toLowerCase();
  let style: Style = "balanced";
  if (c.boss) style = "boss";
  else if (/ninja|sombra|asesino|kun|viento|rápido|veloz|cyra/.test(identity)) style = "agile";
  else if (/titán|martillo|gigante|coloso|agarre|fuerza/.test(identity)) style = "grappler";
  else if (/arquero|psíqu|astral|hechic|mago|rayo|orbe|disparo/.test(identity)) style = "zoner";
  else if (/samurai|maestr|comandante|caballero|guardia|paladín/.test(identity)) style = "counter";
  else if (c.speed >= 1.04) style = "rushdown";

  // Hash creates character-specific variation without random personality changes mid-round.
  let hash = 0;
  for (const ch of c.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const variation = ((hash % 9) / 8) - 0.5;
  const base: Record<Style, Omit<CombatProfile, "style">> = {
    rushdown: { preferredRange: 86, aggression: 0.20, defense: -0.08, projectile: -0.12, grab: 0.08, mobility: 0.10, adaptation: 0.55 },
    zoner: { preferredRange: 245, aggression: -0.02, defense: 0.08, projectile: 0.34, grab: -0.12, mobility: -0.02, adaptation: 0.72 },
    grappler: { preferredRange: 72, aggression: 0.12, defense: 0.02, projectile: -0.18, grab: 0.34, mobility: -0.08, adaptation: 0.58 },
    counter: { preferredRange: 125, aggression: -0.08, defense: 0.25, projectile: 0.02, grab: -0.06, mobility: 0.02, adaptation: 0.92 },
    agile: { preferredRange: 105, aggression: 0.08, defense: 0.05, projectile: -0.04, grab: 0.02, mobility: 0.30, adaptation: 0.76 },
    balanced: { preferredRange: 145, aggression: 0, defense: 0, projectile: 0, grab: 0, mobility: 0, adaptation: 0.68 },
    boss: { preferredRange: 118, aggression: 0.30, defense: 0.14, projectile: 0.18, grab: 0.18, mobility: 0.08, adaptation: 1 },
  };
  const b = base[style];
  const hpRatio = f.hp / Math.max(1, f.maxHp);
  // Bosses change their risk profile at two health thresholds instead of
  // simply receiving a flat damage bonus.
  const bossStage = c.boss ? (hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1) : 0;
  return {
    style,
    preferredRange: b.preferredRange + variation * 34 + (bossStage === 2 ? -12 : bossStage === 3 ? -28 : 0),
    aggression: b.aggression + variation * 0.08 + (bossStage === 2 ? 0.12 : bossStage === 3 ? 0.25 : 0),
    defense: b.defense - variation * 0.05 + (bossStage === 2 ? 0.05 : bossStage === 3 ? -0.04 : 0),
    projectile: b.projectile + variation * 0.06 + (bossStage === 3 ? 0.12 : 0),
    grab: b.grab + variation * 0.06 + (bossStage === 3 ? 0.1 : 0),
    mobility: b.mobility + variation * 0.06 + (bossStage === 3 ? 0.08 : 0),
    adaptation: b.adaptation,
  };
}

/**
 * CPU state machine with readable reaction windows, defensive choices and
 * punish opportunities. Difficulty controls reaction chance and aggression.
 */
export class CpuBrain {
  private brom = new BromBrain();
  private low = false;
  private difficulty: Difficulty;
  private intent: Intent = "idle";
  private timer = 0.45;
  private reacted = false;
  private fired = false;
  private lastOpponentMove: string | null = null;
  private lastPatternMove: string | null = null;
  private defensiveCooldown = 0;
  private punishCooldown = 0;
  private opponentMoveRepeats = 0;
  private opponentProjectileCount = 0;
  private opponentCloseCount = 0;
  private opponentLowCount = 0;
  private opponentOverheadCount = 0;
  private adaptationCooldown = 0;
  private loadedCharacter = "";
  private historicalWins = 0;
  private historicalLosses = 0;
  private lastBossStage = 0;
  private observedSerial = -1;
  private reactionWait = 0;
  private threatPending = false;
  private cancelSerial = -1;

  constructor(difficulty: Difficulty) {
    this.difficulty = difficulty;
  }

  reset() {
    this.brom.reset();
    this.intent = "idle";
    this.timer = 0.45;
    this.reacted = false;
    this.fired = false;
    this.lastOpponentMove = null;
    this.lastPatternMove = null;
    this.defensiveCooldown = 0;
    this.punishCooldown = 0;
    this.opponentMoveRepeats = 0;
    this.opponentProjectileCount = 0;
    this.opponentCloseCount = 0;
    this.opponentLowCount = 0;
    this.opponentOverheadCount = 0;
    this.adaptationCooldown = 0;
    this.loadedCharacter = "";
    this.historicalWins = 0;
    this.historicalLosses = 0;
    this.lastBossStage = 0;
    this.observedSerial=-1;this.reactionWait=0;this.threatPending=false;this.cancelSerial=-1;
  }

  decide(dt: number, self: Fighter, opp: Fighter): Command {
    if (self.char.id === BROM_ID) return this.brom.decide(dt,self,opp,this.difficulty);
    const cmd = noCommand();
    const toward: 1 | -1 = opp.x > self.x ? 1 : -1;
    const away: 1 | -1 = toward === 1 ? -1 : 1;
    const dist = Math.abs(opp.x - self.x);
    const diff = this.difficulty;
    const profile = profileFor(self);
    if (this.loadedCharacter !== self.char.id) {
      const record = readRecord(self.char.id);
      this.loadedCharacter = self.char.id;
      this.lastBossStage=0;this.observedSerial=-1;this.threatPending=false;this.cancelSerial=-1;
      this.historicalWins = record.wins;
      this.historicalLosses = record.losses;
    }
    const hpRatio = self.hp / Math.max(1, self.maxHp);
    const bossStage = self.char.boss ? (hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1) : 0;
    if (bossStage > this.lastBossStage && bossStage > 1) {
      this.lastBossStage = bossStage;
      this.set(bossStage === 3 ? "super" : "attack", bossStage === 3 ? 0.18 : 0.24);
    }

    // Learn a punish route: after a clean normal hit, sometimes cancel directly
    // into a character-specific special. This uses the engine's real cancel window.
    if (self.connected && self.move && isNormal(self.move) && self.moveSerial !== this.cancelSerial && self.char.specials.length > 0 && self.power >= 20) {
      this.cancelSerial=self.moveSerial;
      const affordable = tacticalSpecials(self,opp,dist,true);
      if (affordable.length && Math.random() < 0.22 + profile.adaptation * 0.18) {
        const preferred = affordable.filter((entry) => dist > 150 ? entry.move.kind === "projectile" : entry.move.kind !== "projectile");
        const choices = preferred.length ? preferred : affordable;
        cmd.special = choices[Math.floor(Math.random() * choices.length)].index;
        return cmd;
      }
    }

    this.defensiveCooldown = Math.max(0, this.defensiveCooldown - dt);
    this.punishCooldown = Math.max(0, this.punishCooldown - dt);
    this.adaptationCooldown = Math.max(0, this.adaptationCooldown - dt);
    this.timer -= dt;

    const opponentMove = opp.move?.id ?? null;
    const opponentStartedMove = opponentMove !== null && (opponentMove !== this.lastOpponentMove || opp.moveSerial!==this.observedSerial);
    if(opponentStartedMove){this.observedSerial=opp.moveSerial;this.reacted=false;this.threatPending=true;this.reactionWait=cpuReactionDelay(diff.reaction);}
    else this.reactionWait=Math.max(0,this.reactionWait-dt);
    if (opponentMove === null) {
      this.reacted = false;
      this.lastOpponentMove = null;
      this.threatPending=false;
    } else if (opponentStartedMove) {
      this.opponentMoveRepeats = this.lastPatternMove === opponentMove
        ? this.opponentMoveRepeats + 1
        : 1;
      this.lastPatternMove = opponentMove;
      this.lastOpponentMove = opponentMove;
      // Remember broad habits as well as exact repeated move names.
      if (opp.move?.projectile) this.opponentProjectileCount = Math.min(8, this.opponentProjectileCount + 1);
      else this.opponentCloseCount = Math.min(8, this.opponentCloseCount + 1);
      if (opp.move?.level === "low") this.opponentLowCount = Math.min(8, this.opponentLowCount + 1);
      if (opp.move?.level === "overhead") this.opponentOverheadCount = Math.min(8, this.opponentOverheadCount + 1);
    }

    // React to close attacks. Harder CPUs react more often, but never perfectly.
    if (this.threatPending && this.reactionWait<=0) {
      this.threatPending=false;
      const danger = activeThreat(opp.move,opp.moveTime);
      if(dist<205 && this.defensiveCooldown<=0 && danger){
      // Repeated opponent habits become easier to read, but the CPU still makes mistakes.
      const patternBonus = Math.min(0.18, Math.max(0, this.opponentMoveRepeats - 1) * 0.06);
      const habitBonus = this.adaptationCooldown <= 0
        ? Math.min(0.14, (this.opponentProjectileCount + this.opponentLowCount + this.opponentOverheadCount) * 0.018 * profile.adaptation)
        : 0;
      const reactionChance = Math.min(0.94, diff.reaction * (danger ? 1 : 0.55) + patternBonus + habitBonus);
      if (!this.reacted && Math.random() < reactionChance) {
        this.reacted = true;
        this.defensiveCooldown = 0.55;
        if (habitBonus > 0) this.adaptationCooldown = 1.8;
        const canReadParry = danger && dist < 155 && diff.reaction >= 0.5;
        if (canReadParry && Math.random() < 0.16 + diff.reaction * 0.2) this.set("parry", 0.22);
        else if (dist < 105 && Math.random() < 0.48) this.set("evade", 0.32);
        else {
          this.set("block", 0.38 + Math.random() * 0.18);
          if(opp.move?.level==="low")this.low=Math.random()<diff.reaction;
          else if(opp.move?.level==="overhead")this.low=Math.random()>diff.reaction;
          else if (this.opponentLowCount > this.opponentOverheadCount + 1) this.low = true;
          else if (this.opponentOverheadCount > this.opponentLowCount + 1) this.low = false;
        }
      }
    }

    }

    // Punish recovery: an opponent who has just finished an attack is vulnerable.
    const opponentRecovering = opp.move !== null &&
      opp.moveTime >= opp.move.startup + opp.move.active &&
      opp.moveTime < opp.move.startup + opp.move.active + opp.move.recovery;
    if (opponentRecovering && dist < 145 && this.punishCooldown <= 0 &&
        Math.random() < 0.35 + diff.aggression * 0.45) {
      this.punishCooldown = 0.7;
      this.set(dist < 82 && Math.random() < 0.25 ? "grab" : "attack", 0.32);
    }

    // A badly hurt CPU protects itself more often instead of blindly attacking.
    if (this.timer <= 0) this.pick(dist, self, opp, profile);

    switch (this.intent) {
      case "approach":
        cmd.moveX = dist > 76 ? toward : 0;
        break;
      case "retreat":
        cmd.moveX = (self.x<LEFT_WALL+80&&away===-1)||(self.x>RIGHT_WALL-80&&away===1)?toward:away;
        break;
      case "block":
        cmd.moveX = away;
        cmd.down = this.low;
        break;
      case "evade":
        cmd.moveX = Math.random() < 0.5 ? away : toward;
        if (!this.fired) {
          this.fired = true;
          const ready = defensesOf(self.char).map((_, i) => i).filter((i) => self.defCd[i] <= 0);
          if (ready.length > 0 && Math.random() < 0.55) cmd.defense = ready[Math.floor(Math.random() * ready.length)];
          else cmd.evade = true;
        }
        break;
      case "parry":
        // One-frame input: the fighter owns the actual 0.17s parry window.
        if (!this.fired) {
          this.fired = true;
          cmd.parry = true;
        }
        break;
      case "jump":
        cmd.moveX = toward;
        if (!this.fired) {
          this.fired = true;
          cmd.jump = true;
        }
        break;
      case "attack":
        if (!this.fired) {
          this.fired = true;
          const r = Math.random();
          if (r < 0.32) cmd.a = true;
          else if (r < 0.58) cmd.c = true;
          else if (r < 0.8) cmd.b = true;
          else cmd.d = true;
        }
        break;
      case "sweep":
        cmd.down = true;
        if (!this.fired) {
          this.fired = true;
          if (Math.random() < 0.5) cmd.a = true;
          else cmd.b = true;
        }
        break;
      case "shoot":
        if (!this.fired) {
          this.fired = true;
          const choices=tacticalSpecials(self,opp,dist);
          if(choices.length){
            const ranged=choices.filter(c=>c.move.kind==="projectile");
            const pool=dist>155&&ranged.length?ranged:choices;
            cmd.special=pool[Math.floor(Math.random()*pool.length)].index;
          }else cmd.moveX=toward;
        }
        break;
      case "grab":
        if (!this.fired) {
          this.fired = true;
          cmd.grab = true;
        }
        break;
      case "super":
        if (!this.fired && self.power >= POWER_STOCK) {
          this.fired = true;
          cmd.super = true;
          if(self.char.id==="f1" && self.power<2*POWER_STOCK && !(self.transTime>0&&self.novaReady))cmd.down=true;
          // Comando del Desesperado cuando puede usarlo.
          if (self.char.id !== "f1" && (self.canDesperation() || self.maxMode)) {
            if (self.char.id === "f2") cmd.moveX = -self.facing as 1 | -1;
            else cmd.down = true;
          }
        }
        break;
      default:
        break;
    }
    return cmd;
  }

  private set(intent: Intent, duration: number) {
    this.low = Math.random() < 0.42;
    this.intent = intent;
    this.timer = duration;
    this.fired = false;
  }

  private pick(dist: number, self: Fighter, opp: Fighter, profile: CombatProfile) {
    const r = Math.random();
    const careerGames = this.historicalWins + this.historicalLosses;
    const learnedConfidence = careerGames >= 2 ? Math.min(0.12, this.historicalWins * 0.025) : 0;
    const learnedCaution = careerGames >= 2 ? Math.min(0.1, this.historicalLosses * 0.02) : 0;
    const agg = Math.max(0.08, Math.min(0.98, this.difficulty.aggression + profile.aggression + learnedConfidence - learnedCaution * 0.35));
    const defense = Math.max(-0.05, profile.defense);
    const projectileBias = profile.projectile + (this.opponentProjectileCount >= 3 ? -0.12 : 0);
    const learnedClose = this.opponentCloseCount >= 3 ? 0.06 * profile.adaptation : 0;
    const canSuper = self.power >= POWER_STOCK;
    const healthRatio = self.hp / Math.max(1, self.maxHp);
    const defensiveBias = (healthRatio < 0.28 ? 0.22 : healthRatio < 0.5 ? 0.1 : 0) + defense;
    const opponentRatio = opp.hp / Math.max(1, opp.maxHp);
    const opponentLow = opponentRatio < 0.25;
    const finishPressure = opponentRatio < 0.18 ? 0.18 : opponentRatio < 0.38 ? 0.09 : 0;

    if (dist > 220) {
      if (canSuper && r < 0.12 + agg * 0.12 + (self.char.boss ? 0.08 : 0)) this.set("super", 0.3);
      else if (r < Math.max(0.08, 0.2 + agg * 0.22 + projectileBias)) this.set("shoot", 0.38);
      else if (r < (profile.preferredRange > 190 ? 0.62 : 0.78)) this.set("approach", 0.35 + Math.random() * 0.35);
      else if (r < 0.9 + profile.mobility * 0.1) this.set("jump", 0.45);
      else this.set("idle", 0.25);
    } else if (dist > 112) {
      if (canSuper && r < 0.1 + agg * 0.16 + (self.char.boss ? 0.08 : 0)) this.set("super", 0.3);
      else if (r < 0.12 + agg * 0.2 + projectileBias) this.set("shoot", 0.36);
      else if (dist > profile.preferredRange && r < Math.max(0.25, agg - defensiveBias + 0.12)) this.set("approach", 0.24);
      else if (r < 0.62 && defensiveBias > 0) this.set("block", 0.4);
      else if (r < 0.78) this.set("jump", 0.42);
      else this.set("retreat", 0.28);
    } else {
      if (canSuper && r < 0.1 + agg * 0.16 + finishPressure) this.set("super", 0.28);
      else if (dist < 88 && r > 0.82 - defensiveBias - profile.grab) this.set("grab", 0.34);
      else if (r < agg - defensiveBias + learnedClose + finishPressure) this.set("attack", 0.32);
      else if (r < agg + 0.08 + (this.opponentLowCount >= 3 ? 0.05 : 0)) this.set("sweep", 0.34);
      else if (r < agg + 0.24 + defensiveBias) this.set(Math.random() < 0.45 + profile.mobility ? "evade" : "block", 0.34);
      else this.set(opponentLow ? "attack" : "retreat", 0.28);
    }
  }
}
