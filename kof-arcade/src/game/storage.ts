const PREFIX = "kof_";
function get<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch { return fallback; }
}
function set(key: string, value: unknown) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch {}
}

export const storage = {
  bestStreak: {
    get: () => get<number>("best_streak", 0),
    set: (v: number) => { if (v > get<number>("best_streak", 0)) set("best_streak", v); },
  },
  tournamentWins: {
    get: () => get<number>("tournament_wins", 0),
    add: () => set("tournament_wins", get<number>("tournament_wins", 0) + 1),
  },
  muted: { get: () => get<boolean>("muted", false), set: (v: boolean) => set("muted", v) },
  volume: { get: () => get<number>("volume", 0.5), set: (v: number) => set("volume", v) },
  vibration: { get: () => get<boolean>("vibration", true), set: (v: boolean) => set("vibration", v) },
};
