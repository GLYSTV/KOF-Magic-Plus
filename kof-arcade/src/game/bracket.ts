import type { CharacterDef } from "./characters";

/** Offline elimination tree. Only the player's match is played in FightEngine;
 * all other pairings are explicitly simulated. This is never a LAN protocol. */
export type BracketTeam = { id:string; fighters:CharacterDef[] };
export type BracketMatch = { a:BracketTeam; b:BracketTeam; winner:string|null; simulated:boolean };
export type BracketRun = { size:8|16; rounds:BracketMatch[][]; status:"active"|"won"|"lost" };
const PLAYER="player";
function pair(teams:BracketTeam[]):BracketMatch[]{
  const matches: BracketMatch[]=[];
  for(let i=0;i<teams.length;i+=2)matches.push({a:teams[i],b:teams[i+1],winner:null,simulated:teams[i].id!==PLAYER&&teams[i+1].id!==PLAYER});
  return matches;
}
export function createBracket(player:CharacterDef[],rivals:CharacterDef[][]):BracketRun {
  const size=rivals.length+1;
  if(size!==8&&size!==16)throw new Error("El cuadro debe tener 8 o 16 equipos.");
  return {size,rounds:[pair([{id:PLAYER,fighters:player},...rivals.map((fighters,i)=>({id:"cpu-"+(i+1),fighters}))])],status:"active"};
}
export function bracketOpponent(run:BracketRun,index:number):BracketTeam|undefined{
  const match=run.rounds[index]?.find(m=>!m.simulated);
  return match ? match.a.id===PLAYER?match.b:match.a : undefined;
}
export function bracketRoundName(size:8|16,index:number):string{
  return ["Octavos","Cuartos","Semifinal","Final"][index+(size===8?1:0)]??"";
}
export function resolveBracket(run:BracketRun,index:number,won:boolean,random:()=>number=Math.random):BracketRun{
  if(run.status!=="active"||index!==run.rounds.length-1)return run;
  const round=run.rounds[index];
  if(!round||round.some(m=>m.winner!==null)||!bracketOpponent(run,index))return run;
  const resolved=round.map(m=>({...m,winner:m.simulated?(random()<.5?m.a.id:m.b.id):won?PLAYER:m.a.id===PLAYER?m.b.id:m.a.id}));
  const rounds=[...run.rounds.slice(0,index),resolved];
  if(!won)return {...run,rounds,status:"lost"};
  if(resolved.length===1)return {...run,rounds,status:"won"};
  const winners=resolved.map(m=>m.winner===m.a.id?m.a:m.b);
  return {...run,rounds:[...rounds,pair(winners)]};
}
