import { CHARACTERS, BOSS, SECRET_BOSSES } from "./characters";

export interface FighterRecord { id: string; name: string; wins: number; losses: number; points: number; }
export interface ChampionRecord { date: string; team: string[]; title: string; }
export interface ChampionshipStats {
  played: number; wins: number; losses: number; titles: number; bracketTitles:number; points: number; currentStreak: number; bestStreak: number;
  fighters: Record<string, FighterRecord>; champions: ChampionRecord[];
}
export const EMPTY_CHAMPIONSHIP_STATS: ChampionshipStats = {
  played: 0, wins: 0, losses: 0, titles: 0, bracketTitles:0, points: 0, currentStreak: 0, bestStreak: 0, fighters: {}, champions: [],
};
const STORAGE_KEY = "kof_arcade_championship_stats_v2";
const LEGACY_KEY = "kof_arcade_championship_stats_v1";
const int=(v:unknown):number=>{
  const n=typeof v==="number"?v:typeof v==="string"&&v.trim()?Number(v):0;
  return Number.isFinite(n)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(n))):0;
};
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
/** Accept v1/v2 saves without removing valid legacy statistics or entries. */
export function normalizeChampionshipStats(value:unknown):ChampionshipStats{
  const d=obj(value),fighters:ChampionshipStats["fighters"]={},raw=obj(d.fighters);
  for(const c of [...CHARACTERS,BOSS,...SECRET_BOSSES]){
    if(!Object.prototype.hasOwnProperty.call(raw,c.id))continue;
    const r=obj(raw[c.id]);if(!Object.keys(r).length)continue;
    fighters[c.id]={id:c.id,name:c.name,wins:int(r.wins),losses:int(r.losses),points:int(r.points)};
  }
  const champions:ChampionRecord[]=[];
  if(Array.isArray(d.champions))for(const source of d.champions){
    const c=obj(source);
    if(typeof c.date!=="string"||!Number.isFinite(Date.parse(c.date))||typeof c.title!=="string"||!Array.isArray(c.team))continue;
    const team=c.team.filter((name):name is string=>typeof name==="string"&&name.trim().length>0).slice(0,3);
    if(team.length)champions.push({date:c.date,title:c.title,team});
    if(champions.length===50)break;
  }
  return {played:int(d.played),wins:int(d.wins),losses:int(d.losses),titles:int(d.titles),bracketTitles:int(d.bracketTitles),
    points:int(d.points),currentStreak:int(d.currentStreak),bestStreak:int(d.bestStreak),fighters,champions};
}
export function loadChampionshipStats(): ChampionshipStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    return normalizeChampionshipStats(JSON.parse(raw??"null"));
  } catch { return normalizeChampionshipStats(null); }
}
export function saveChampionshipStats(stats: ChampionshipStats): void {
  try { if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); } catch { /* Storage unavailable must not interrupt play. */ }
}
export function recordChampionshipMatch(previous: ChampionshipStats, playerWon: boolean, isFinalBoss: boolean, playerTeam: Array<{id:string;name:string}>, rivalTeam: Array<{id:string;name:string}>, bracketChampion=false): ChampionshipStats {
  const fighters = { ...previous.fighters };
  const update = (team: Array<{id:string;name:string}>, won: boolean) => team.forEach(c => {
    const old = fighters[c.id] ?? { id:c.id, name:c.name, wins:0, losses:0, points:0 };
    fighters[c.id] = { ...old, name:c.name, wins:old.wins+(won?1:0), losses:old.losses+(won?0:1), points:old.points+(won?3:0) };
  });
  update(playerTeam, playerWon); update(rivalTeam, !playerWon);
  const next: ChampionshipStats = { ...previous, fighters,
    played:previous.played+1, wins:previous.wins+(playerWon?1:0), losses:previous.losses+(playerWon?0:1),
    points:previous.points+(playerWon?(isFinalBoss?5:3):0), currentStreak:playerWon?previous.currentStreak+1:0,
    bestStreak:Math.max(previous.bestStreak, playerWon?previous.currentStreak+1:0),
    titles:previous.titles+(playerWon&&isFinalBoss?1:0),
    bracketTitles:previous.bracketTitles+(playerWon&&bracketChampion?1:0),
    champions: playerWon&&(isFinalBoss||bracketChampion) ? [{date:new Date().toISOString(), team:playerTeam.map(c=>c.name), title:bracketChampion?"Campeón de las Eliminatorias":"Campeón del Torneo Arcade"}, ...previous.champions].slice(0,50) : previous.champions,
  };
  return next;
}
export function getFighterStandings(stats: ChampionshipStats): FighterRecord[] {
  return CHARACTERS.map(c => stats.fighters[c.id] ?? {id:c.id,name:c.name,wins:0,losses:0,points:0})
    .sort((a,b)=>b.points-a.points || b.wins-a.wins || a.losses-b.losses || a.name.localeCompare(b.name));
}
export function getUnlockedSecretBosses(stats: ChampionshipStats): string[] {
  const unlocked: string[] = [];
  if (stats.wins >= 10) unlocked.push("Abaddón Ascendido");
  if (stats.titles >= 3) unlocked.push("Señor del Abismo Eterno");
  return unlocked;
}
