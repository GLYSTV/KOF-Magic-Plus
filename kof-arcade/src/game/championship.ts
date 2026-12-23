import { CHARACTERS } from "./characters";

export interface FighterRecord { id: string; name: string; wins: number; losses: number; points: number; }
export interface ChampionRecord { date: string; team: string[]; title: string; }
export interface ChampionshipStats {
  played: number; wins: number; losses: number; titles: number; points: number; currentStreak: number; bestStreak: number;
  fighters: Record<string, FighterRecord>; champions: ChampionRecord[];
}
export const EMPTY_CHAMPIONSHIP_STATS: ChampionshipStats = {
  played: 0, wins: 0, losses: 0, titles: 0, points: 0, currentStreak: 0, bestStreak: 0, fighters: {}, champions: [],
};
const STORAGE_KEY = "kof_arcade_championship_stats_v2";
const LEGACY_KEY = "kof_arcade_championship_stats_v1";
export function loadChampionshipStats(): ChampionshipStats {
  try {
    if (typeof localStorage === "undefined") return EMPTY_CHAMPIONSHIP_STATS;
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return EMPTY_CHAMPIONSHIP_STATS;
    const d = JSON.parse(raw) as Partial<ChampionshipStats>;
    return { ...EMPTY_CHAMPIONSHIP_STATS, ...d,
      played: Math.max(0, Number(d.played)||0), wins: Math.max(0, Number(d.wins)||0),
      losses: Math.max(0, Number(d.losses)||0), titles: Math.max(0, Number(d.titles)||0),
      points: Math.max(0, Number(d.points)||0), currentStreak: Math.max(0, Number(d.currentStreak)||0),
      bestStreak: Math.max(0, Number(d.bestStreak)||0), fighters: d.fighters && typeof d.fighters === "object" ? d.fighters : {},
      champions: Array.isArray(d.champions) ? d.champions : [],
    };
  } catch { return EMPTY_CHAMPIONSHIP_STATS; }
}
export function saveChampionshipStats(stats: ChampionshipStats): void {
  try { if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); } catch { /* Storage unavailable must not interrupt play. */ }
}
export function recordChampionshipMatch(previous: ChampionshipStats, playerWon: boolean, isFinalBoss: boolean, playerTeam: Array<{id:string;name:string}>, rivalTeam: Array<{id:string;name:string}>): ChampionshipStats {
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
    champions: playerWon&&isFinalBoss ? [{date:new Date().toISOString(), team:playerTeam.map(c=>c.name), title:"Campeón del Torneo Arcade"}, ...previous.champions].slice(0,50) : previous.champions,
  };
  saveChampionshipStats(next); return next;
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
