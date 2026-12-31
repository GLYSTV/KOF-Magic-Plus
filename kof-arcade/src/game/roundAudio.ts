import type { ArcadeSound } from "./sound";
import { getEnhancedSfxEnabled } from "./combatCues";
type Speech={id:string;side:0|1;win:boolean};
/** One line per speaker and round. No inference from HP/message or delayed KO guess. */
export function createRoundDialogue(sound:Pick<ArcadeSound,"shout"|"cue">){
  let previousBattle=-1,previousPhase="";
  const spoken=new Set<string>();
  return (battle:number,phase:string,speech:Speech|null)=>{
    if(battle!==previousBattle||(phase==="intro"&&previousPhase!=="intro"))spoken.clear();
    previousBattle=battle;previousPhase=phase;
    if(!speech||!(phase==="intro"&&!speech.win||phase==="ko"&&speech.win))return;
    const key=`${speech.win?"win":"intro"}:${speech.side}:${speech.id}`;
    if(spoken.has(key))return;spoken.add(key);
    if(speech.win&&getEnhancedSfxEnabled())sound.cue("resolve",speech.id,speech.side,.6);
    sound.shout(speech.id,speech.win?"win":"intro");
  };
}

// Local, non-musical cue for actual boss health tiers; never changes the simulation.
// One cue for each newly reached tier per fighter/battle (skipped tiers coalesce).
export function createBossPhaseAudio(sound:Pick<ArcadeSound,"cue">){
  type BossSample={char:{id:string;boss?:boolean};bossPhase:0|1|2|3;side:0|1;hp:number};
  let lastBattle=-1;
  let reached=new WeakMap<BossSample,number>();
  return (battle:number,phase:string,fighters:readonly BossSample[],audible:boolean)=>{
    if(lastBattle!==battle){lastBattle=battle;reached=new WeakMap();}
    // A surviving boss carries HP into the next round: establish its existing tier at intro.
    if(phase==="intro"){for(const f of fighters)if(f.char.boss)reached.set(f,f.bossPhase);return;}
    if(phase!=="fight")return;
    for(const f of fighters){
      if(!f.char.boss)continue;
      const tier=f.bossPhase,previous=reached.get(f)??1;
      reached.set(f,Math.max(tier,previous));
      if(tier>previous&&f.hp>0&&audible&&getEnhancedSfxEnabled())
        sound.cue("awakening",f.char.id,f.side,tier===3?.76:.46);
    }
  };
}
