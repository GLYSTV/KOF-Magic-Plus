import { POWER_STOCK, noCommand } from "./types";
import type { Command, Difficulty } from "./types";
import type { Fighter } from "./fighter";

type Intent = "approach" | "retreat" | "attack" | "sweep" | "block" | "jump" | "shoot" | "super" | "grab" | "idle";

/** State-machine brain for the CPU fighter. */
export class CpuBrain {
  private low = false;
  private difficulty: Difficulty;
  private intent: Intent = "idle";
  private timer = 0.6;
  private reacted = false;
  private fired = false;

  constructor(difficulty: Difficulty) {
    this.difficulty = difficulty;
  }

  reset() {
    this.intent = "idle";
    this.timer = 0.6;
    this.reacted = false;
    this.fired = false;
  }

  decide(dt: number, self: Fighter, opp: Fighter): Command {
    const cmd = noCommand();
    const toward: 1 | -1 = opp.x > self.x ? 1 : -1;
    const away: 1 | -1 = toward === 1 ? -1 : 1;
    const dist = Math.abs(opp.x - self.x);
    const diff = this.difficulty;

    // Try to react (block) as soon as the opponent starts a move.
    if (opp.move === null) {
      this.reacted = false;
    } else if (!this.reacted && dist < 190) {
      this.reacted = true;
      if (Math.random() < diff.reaction) this.set("block", 0.4 + Math.random() * 0.3);
    }

    this.timer -= dt;
    if (this.timer <= 0) this.pick(dist, self);

    switch (this.intent) {
      case "approach":
        cmd.moveX = dist > 80 ? toward : 0;
        break;
      case "retreat":
        cmd.moveX = away;
        break;
      case "block":
        cmd.moveX = away;
        cmd.down = this.low;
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
          if (r < 0.35) cmd.a = true;
          else if (r < 0.6) cmd.c = true;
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
          cmd.special = Math.floor(Math.random() * 3);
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
        }
        break;
      default:
        break;
    }
    return cmd;
  }

  private set(intent: Intent, duration: number) {
    this.low = Math.random() < 0.4;
    this.intent = intent;
    this.timer = duration;
    this.fired = false;
  }

  private pick(dist: number, self: Fighter) {
    const r = Math.random();
    const agg = this.difficulty.aggression;
    const canSuper = self.power >= POWER_STOCK;

    if (dist > 220) {
      if (canSuper && r < 0.2 + agg * 0.2) this.set("super", 0.3);
      else if (r < 0.2 + agg * 0.3) this.set("shoot", 0.4);
      else if (r < 0.75) this.set("approach", 0.4 + Math.random() * 0.4);
      else if (r < 0.87) this.set("jump", 0.5);
      else this.set("idle", 0.3);
    } else if (dist > 110) {
      if (canSuper && r < 0.15 + agg * 0.2) this.set("super", 0.3);
      else if (r < 0.15 + agg * 0.25) this.set("shoot", 0.4);
      else if (r < agg) this.set("approach", 0.25 + Math.random() * 0.25);
      else if (r < agg + 0.12) this.set("jump", 0.5);
      else if (r < 0.9) this.set("block", 0.35 + Math.random() * 0.3);
      else this.set("retreat", 0.3);
    } else {
      if (canSuper && r < 0.12 + agg * 0.2) this.set("super", 0.3);
      else if (dist < 80 && r > 0.82) this.set("grab", 0.4);
      else if (r < agg) this.set("attack", 0.45);
      else if (r < agg + 0.1) this.set("sweep", 0.45);
      else if (r < agg + 0.25) this.set("block", 0.4 + Math.random() * 0.3);
      else this.set("retreat", 0.3 + Math.random() * 0.2);
    }
  }
}
