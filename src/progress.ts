/** Saving progress, settings, leaves, titles and the tester log (all on this phone only). */

export interface LevelRecord {
  leaves: number;
  bestMoves: number | null;
}

export interface Save {
  reached: number;
  levels: Record<string, LevelRecord>;
  seen: string[];
}

export interface Settings {
  sound: boolean;
  vibration: boolean;
  reduceMotion: boolean;
  showMoves: boolean;
}

const SAVE_KEY = 'bobbles.save';
const SETTINGS_KEY = 'bobbles.settings';
const LOG_KEY = 'bobbles.log';

export const DEFAULT_SETTINGS: Settings = { sound: true, vibration: true, reduceMotion: false, showMoves: false };

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable: keep playing
  }
}

export function loadSave(): Save {
  const v = readJson(SAVE_KEY) as Save | null;
  if (v && typeof v.reached === 'number' && v.levels && typeof v.levels === 'object' && Array.isArray(v.seen)) return v;
  return { reached: 1, levels: {}, seen: [] };
}

export function storeSave(s: Save): void {
  writeJson(SAVE_KEY, s);
}

export function loadSettings(): Settings {
  const v = readJson(SETTINGS_KEY);
  return v && typeof v === 'object' ? { ...DEFAULT_SETTINGS, ...(v as Partial<Settings>) } : { ...DEFAULT_SETTINGS };
}

export function storeSettings(s: Settings): void {
  writeJson(SETTINGS_KEY, s);
}

/** Moves allowed for a golden leaf: one per friend, plus a little room on big levels. */
export function goldenMoves(friends: number): number {
  return friends + (friends >= 7 ? 2 : friends >= 5 ? 1 : 0);
}

/** 1 leaf: solved. 2: no "Show me". 3 (golden): no help and no wasted moves. */
export function leavesFor(helped: boolean, moves: number, friends: number): number {
  if (helped) return 1;
  return moves <= goldenMoves(friends) ? 3 : 2;
}

export function totalLeaves(s: Save): number {
  return Object.values(s.levels).reduce((sum, r) => sum + r.leaves, 0);
}

export interface Title {
  name: string;
  at: number;
}

export const TITLES: Title[] = [
  { name: 'New Friend', at: 0 },
  { name: 'Little Swinger', at: 10 },
  { name: 'Happy Hanger', at: 30 },
  { name: 'Smart Balancer', at: 60 },
  { name: 'Cloud Hopper', at: 100 },
  { name: 'Star Swinger', at: 150 },
  { name: 'Sky Builder', at: 210 },
  { name: 'Balance Hero', at: 280 },
  { name: 'Bobble Champion', at: 360 },
  { name: 'Bobble Legend', at: 450 },
];

export function titleFor(leaves: number): Title {
  let t = TITLES[0];
  for (const x of TITLES) if (leaves >= x.at) t = x;
  return t;
}

export function nextTitle(leaves: number): Title | null {
  return TITLES.find((x) => x.at > leaves) ?? null;
}

export interface LogEntry {
  level: number;
  seconds: number;
  moves: number;
  hints: number;
  leaves: number;
  at: string;
}

export function addLog(e: LogEntry): void {
  const list = readJson(LOG_KEY);
  const entries = Array.isArray(list) ? (list as LogEntry[]) : [];
  entries.push(e);
  writeJson(LOG_KEY, entries.slice(-1000));
}

/** The tester log as simple comma-separated text. */
export function logText(): string {
  const list = readJson(LOG_KEY);
  const entries = Array.isArray(list) ? (list as LogEntry[]) : [];
  const rows = entries.map((e) => [e.level, e.seconds, e.moves, e.hints, e.leaves, e.at].join(','));
  return ['level,seconds,moves,hints,leaves,at', ...rows].join('\n');
}

export function resetAll(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LOG_KEY);
  } catch {
    // ignore
  }
}
