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
