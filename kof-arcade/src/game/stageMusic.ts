import { stageArt, type AmbientKind } from "./stagePresentation";
export type ArenaScore = { bpm: number; bass: readonly number[]; lead: readonly number[]; rhythm: readonly number[]; voice: OscillatorType };
const themes: Record<AmbientKind, ArenaScore> = {
  wind:{bpm:112,bass:[45,0,52,0,48,0,55,0,43,0,50,0,40,0,47,0],lead:[76,0,79,81,0,76,74,0,72,0,74,0,71,0,69,0],rhythm:[0,6,8,14],voice:"triangle"},
  surf:{bpm:100,bass:[43,0,50,0,47,0,55,0,45,0,52,0,41,0,48,0],lead:[67,0,74,0,76,0,71,0,69,72,0,76,0,72,67,0],rhythm:[0,8,12],voice:"sine"},
  crowd:{bpm:128,bass:[40,0,40,0,43,0,47,0,38,0,45,0,43,0,35,0],lead:[64,0,67,0,71,69,0,67,62,0,65,0,67,0,71,0],rhythm:[0,3,8,11,14],voice:"triangle"},
  falls:{bpm:106,bass:[50,0,57,0,46,0,53,0,48,0,55,0,45,0,52,0],lead:[74,77,0,81,0,77,74,0,72,0,76,0,79,76,0,69],rhythm:[0,7,8],voice:"sine"},
  fire:{bpm:136,bass:[40,0,47,0,41,0,48,0,38,0,45,0,35,0,42,0],lead:[64,0,65,0,71,0,70,0,62,65,0,69,0,65,59,0],rhythm:[0,4,7,8,10,14],voice:"sawtooth"},
  frost:{bpm:96,bass:[47,0,54,0,43,0,50,0,45,0,52,0,42,0,49,0],lead:[83,0,78,0,74,0,79,0,76,0,72,0,73,0,78,0],rhythm:[0,8],voice:"sine"},
  portal:{bpm:119,bass:[45,0,52,0,44,0,51,0,41,0,48,0,40,0,47,0],lead:[69,0,76,0,80,0,71,0,77,0,72,0,68,0,71,0],rhythm:[0,4,6,11,12],voice:"triangle"},
};
export const arenaScore = (stageId: string): ArenaScore => themes[stageArt(stageId).audio];
