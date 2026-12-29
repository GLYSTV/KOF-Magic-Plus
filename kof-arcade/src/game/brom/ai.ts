import type { Fighter } from "../fighter";
import type { Command, Difficulty } from "../types";
import { noCommand, DESPERATION_COST, POWER_STOCK } from "../types";
import { BROM_RUPTURE_RANGE, BROM_ECLIPSE_RANGE } from "./config";

/** Brom: presiona a media distancia, espera aperturas y castiga con ataques pesados. */
export class BromBrain {
  private delay = 0;
  private guardTime = 0;
  private lastThreat: unknown = null;
  private threatTime = 0;
  reset() { this.delay = 0; this.guardTime = 0; this.lastThreat = null; this.threatTime = 0; }
  decide(dt:number, self:Fighter, opp:Fighter, difficulty:Difficulty, random:()=>number = Math.random):Command {
    const cmd = noCommand();
    const range = Math.abs(opp.x-self.x), toward:1|-1 = opp.x >= self.x ? 1 : -1;
    const away = -toward as 1|-1;
    this.delay = Math.max(0,this.delay-dt);
    this.guardTime = Math.max(0,this.guardTime-dt);
    if (opp.move !== this.lastThreat || (opp.move && opp.moveTime < this.threatTime)) this.lastThreat = null;
    this.threatTime = opp.moveTime;
    const available = self.grounded && !self.move && !self.ko && self.stun <= 0 &&
      self.blockStun <= 0 && self.downTimer <= 0 && self.roll <= 0 && self.dash <= 0 && !self.defense && self.iceLock <= 0;
    const ready = (slot:number)=>self.defCd[slot] <= 0;
    const affordable = (slot:number)=>!!self.char.specials[slot] && self.power >= self.char.specials[slot].cost;
    const normal = self.move && ["jab","hook","kick","heavyKick","crouchJab","sweep","overhead"].includes(self.move.id);
    const danger = opp.move && opp.moveTime < opp.move.startup + opp.move.active && range < 156;
    const recovering = opp.move && opp.moveTime >= opp.move.startup + opp.move.active;
    const act = (wait=.25)=>{ this.delay = wait + (1-difficulty.reaction)*.15; return cmd; };
    if (self.connected && normal && affordable(2) && this.delay<=0 && range<170 && random()<.25+difficulty.aggression*.3) {
      cmd.special=2; return act(.42);
    }
    if (!available) return cmd;
    if (danger && this.lastThreat !== opp.move && random()<Math.min(.9,difficulty.reaction+.14)) {
      this.lastThreat = opp.move;
      const r=random();
      if (ready(1) && range<120 && r<.47) {cmd.defense=1;return act(.40);}
      if (ready(0) && r<.77) {cmd.defense=0;return act(.64);}
      if (ready(2)) {cmd.defense=2;cmd.moveX=away;return act(.39);}
      this.guardTime=.28;
    }
    if (this.guardTime>0) {cmd.moveX=away;cmd.down=opp.move?.level==="low";return cmd;}
    if (this.delay>0) {if(range>118)cmd.moveX=toward;return cmd;}
    // La IA no transforma automáticamente al comienzo: busca distancia o castigo seguro.
    if(self.trans>=100 && self.transTime<=0 && (range>235 || opp.downTimer>0) && random()<.40+difficulty.aggression*.25){
      cmd.trans=true;return act(.65);
    }
    // Juicio es atrás+F; F sola es Cólera. Si el rival acaba de cruzar,
    // dejar que el motor actualice la orientación antes de atacar.
    if (self.facing!==toward) return cmd;
    if (self.transTime>0 && self.novaReady && range<156 && (recovering || opp.stun>.12 || random()<.34)) {
      cmd.moveX=away;cmd.super=true;return act(.75);
    }
    const juicioCost=self.maxMode?POWER_STOCK:DESPERATION_COST;
    if (self.power>=juicioCost && range<150 && (recovering || opp.stun>.16) && random()<.60) {
      cmd.moveX=away;cmd.super=true;return act(.75);
    }
    if (range>230) {
      if(range>BROM_RUPTURE_RANGE&&range<=BROM_ECLIPSE_RANGE&&self.power>=POWER_STOCK&&
        (recovering||opp.stun>.1||random()<.24)){cmd.down=true;cmd.super=true;return act(.95);}
      if (range<=BROM_RUPTURE_RANGE && affordable(1) && opp.grounded && random()<.48) {cmd.special=1;return act(.70);}
      if (affordable(3) && random()<.32) {cmd.special=3;return act(.68);}
      if (range<340 && affordable(2) && random()<.55) {cmd.special=2;return act(.45);}
      cmd.moveX=toward;return act(.20);
    }
    if (range>125) {
      if (affordable(2) && (recovering || random()<.54)) {cmd.special=2;return act(.48);}
      if (affordable(1) && opp.grounded && random()<.36) {cmd.special=1;return act(.58);}
      cmd.moveX=toward;return act(.18);
    }
    if (opp.blocking && affordable(0) && random()<.72) {cmd.special=0;return act(.43);}
    if (recovering && range<110 && affordable(0) && random()<.65) {cmd.special=0;return act(.39);}
    if (range>85) {cmd.moveX=toward;return act(.14);}
    const r=random();
    if (r<.31) cmd.a=true;
    else if(r<.56) cmd.c=true;
    else if(r<.76) cmd.b=true;
    else if(r<.92) cmd.d=true;
    else cmd.grab=true;
    return act(.20);
  }
}
