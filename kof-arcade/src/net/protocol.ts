/** A protocol change must be installed on BOTH devices. */
export const PROTOCOL = 13;
export const MAX_INPUT_MASK = (1 << 26) - 1;
export const MAX_FRAME_AHEAD = 240;
export const MIN_DELAY = 4;
export const MAX_DELAY = 12;
export type NetMessage =
  | { t: "hello"; v: number }
  | { t: "pick"; team: string[] }
  | { t: "start"; match: number; teams: [string[], string[]]; stage: string; delay: number }
  | { t: "in"; m: number; f: number; h: number; p: number }
  | { t: "hash"; m: number; f: number; x: string }
  | { t: "ping"; at: number }
  | { t: "pong"; at: number }
  | { t: "rematch" }
  | { t: "lobby" }
  | { t: "bye" };
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const frame=(v:unknown)=>integer(v,0,2_000_000_000);
const match=(v:unknown)=>integer(v,1,2_000_000_000);
const mask=(v:unknown)=>integer(v,0,MAX_INPUT_MASK);
const identifier=(v:unknown):v is string=>typeof v==="string"&&/^[a-z0-9_]{1,64}$/.test(v);
function team(v:unknown,empty=false):v is string[]{
  return Array.isArray(v)&&(v.length===3||(empty&&v.length===0))&&v.every(identifier)&&new Set(v).size===v.length;
}
/** Comprehensive input validation before any network message enters game state. */
export function parseNetMessage(raw:string):NetMessage|null{
  if(typeof raw!=="string"||raw.length>24_576)return null;
  try{
    const x=JSON.parse(raw);
    if(!x||typeof x!=="object"||Array.isArray(x))return null;
    switch(x.t){
      case "hello":return integer(x.v,0,100000)?x:null;
      case "pick":return team(x.team,true)?x:null;
      case "start":return match(x.match)&&Array.isArray(x.teams)&&x.teams.length===2&&x.teams.every((t:unknown)=>team(t))&&identifier(x.stage)&&integer(x.delay,MIN_DELAY,MAX_DELAY)?x:null;
      case "in":return match(x.m)&&frame(x.f)&&mask(x.h)&&mask(x.p)?x:null;
      case "hash":return match(x.m)&&frame(x.f)&&x.f%60===0&&typeof x.x==="string"&&x.x.length<=16000?x:null;
      case "ping":case "pong":return integer(x.at,0,Number.MAX_SAFE_INTEGER)?x:null;
      case "rematch":case "lobby":case "bye":return {t:x.t};
      default:return null;
    }
  }catch{return null;}
}
