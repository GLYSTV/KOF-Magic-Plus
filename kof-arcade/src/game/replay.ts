import { noCommand, type Command } from "./types";
import type { FightEngine, MatchConfig } from "./engine";
import type { InputSource } from "./input";
import { stateHash } from "../net/lockstep";

const FLAGS = ["trans","taunt","down","jump","upHeld","a","b","c","d","super","grab","evade","parry","assist","team"] as const;
/** Pack resolved per-step commands, including CPU decisions; no video or sound recording. */
export function packCommand(command:Command){
  let bits=(command.moveX+1)|((command.special+1)<<2)|((command.defense+1)<<5);
  FLAGS.forEach((flag,i)=>{if(command[flag])bits|=1<<(8+i);});
  if(command.upHeld!==undefined)bits|=1<<24;
  return bits>>>0;
}
export function unpackCommand(bits:number):Command{
  const c=noCommand();
  c.moveX=((bits&3)-1) as Command["moveX"];c.special=((bits>>>2)&7)-1;c.defense=((bits>>>5)&7)-1;
  FLAGS.forEach((flag,i)=>{c[flag]=(bits&(1<<(8+i)))!==0;});
  if(!(bits&(1<<24)))delete c.upHeld;
  return c;
}
export const REPLAY_LIMIT=48000;
export interface ReplayData { config:MatchConfig; commands:Uint32Array; winner:0|1; hash:string; }
export class ReplayRecorder {
  private data=new Uint32Array(REPLAY_LIMIT*2);
  private used=0;
  private overflow=false;
  record(commands:[Command,Command]){
    if(this.used>=this.data.length){this.overflow=true;return;}
    this.data[this.used++]=packCommand(commands[0]);this.data[this.used++]=packCommand(commands[1]);
  }
  finish(engine:FightEngine,winner:0|1):ReplayData|null{
    if(this.overflow||!this.used)return null;
    return {config:engine.config, commands:this.data.slice(0,this.used),winner,hash:stateHash(engine)};
  }
}
export class ReplayReader {
  private index=0;
  constructor(readonly replay:ReplayData){}
  get progress(){return this.index/this.replay.commands.length;}
  next():[Command,Command]{
    if(this.index>=this.replay.commands.length)throw new Error("La grabación terminó antes del combate.");
    return [unpackCommand(this.replay.commands[this.index++]),unpackCommand(this.replay.commands[this.index++])];
  }
  verify(engine:FightEngine){return this.index===this.replay.commands.length&&engine.matchWinner===this.replay.winner&&stateHash(engine)===this.replay.hash;}
}
export const replayInput:InputSource={poll(){},isHeld(){return false;},wasPressed(){return false;},consumePresses(){}};
