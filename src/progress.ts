/** Saving progress, settings, leaves, titles and the tester log locally; Android backup follows device settings. */
import { STARLIT, type Arrangement } from './engine/engine';
import { mirror } from './native';

export interface LevelRecord {
  leaves: number;
  bestMoves: number | null;
}

export interface Save {
  reached: number;
  levels: Record<string, LevelRecord>;
  seen: string[];
  /** Starlit Sky: the next Starlit level to play (1 = the first). Its levels are saved as STARLIT + n. */
  starlit: number;
}

export interface Settings {
  sound: boolean;
  vibration: boolean;
  reduceMotion: boolean;
  showMoves: boolean;
  ambience: boolean;
  /** The Balance guide (numbers on each branch). */
  guide: boolean;
}

const SAVE_KEY = 'bobbles.save';
const SETTINGS_KEY = 'bobbles.settings';
const LOG_KEY = 'bobbles.log';
const UNFINISHED_KEY = 'bobbles.unfinished';
const DECLINES_KEY = 'bobbles.guide.declined';
const TRY_KEY = 'bobbles.try';

export const DEFAULT_SETTINGS: Settings = { sound: true, vibration: true, reduceMotion: false, showMoves: false, ambience: true, guide: false };

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    const text = JSON.stringify(value);
    localStorage.setItem(key, text);
    mirror(key, text);
  } catch {
    // storage full or unavailable: keep playing
  }
}

/** 3: the 11C levels (0.31). A save from an older version starts fresh, because those levels no longer exist. */
const SAVE_VERSION = 3;
const BACKUP_KEY = 'bobbles.save.backup';

/** A whole number of 0 or more. */
function count(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0;
}

/** Turns stored data into a valid save, keeping only records that make sense. Null if it is unusable. */
export function cleanSave(v: unknown): Save | null {
  if (!v || typeof v !== 'object') return null;
  const raw = v as { reached?: unknown; levels?: unknown; seen?: unknown; starlit?: unknown };
  if (!raw.levels || typeof raw.levels !== 'object') return null;
  const levels: Record<string, LevelRecord> = {};
  let top = 0;
  let topStar = 0;
  for (const [k, r] of Object.entries(raw.levels as Record<string, unknown>)) {
    const n = Number(k);
    const rec = r as Partial<LevelRecord> | null;
    if (!Number.isInteger(n) || n < 1 || !rec || !count(rec.leaves) || rec.leaves < 1 || rec.leaves > 3) continue;
    levels[String(n)] = { leaves: rec.leaves, bestMoves: count(rec.bestMoves) && rec.bestMoves > 0 ? rec.bestMoves : null };
    if (n > STARLIT) topStar = Math.max(topStar, n - STARLIT);
    else top = Math.max(top, n);
  }
  const reached = Math.max(count(raw.reached) && raw.reached >= 1 ? raw.reached : 1, top + 1);
  const starlit = Math.max(count(raw.starlit) && raw.starlit >= 1 ? raw.starlit : 1, topStar + 1);
  const seen = Array.isArray(raw.seen) ? raw.seen.filter((x): x is string => typeof x === 'string') : [];
  return { reached, levels, seen, starlit };
}

/** Loads progress. If the save is damaged, the last good copy comes back, so the garden is never lost silently. */
const fresh = (): Save => ({ reached: 1, levels: {}, seen: [], starlit: 1 });

/** True for a save from an older version of the levels. */
function outdated(v: unknown): boolean {
  return !!v && typeof v === 'object' && (v as { version?: unknown }).version !== SAVE_VERSION;
}

export function loadSave(): Save {
  const main = readJson(SAVE_KEY);
  const backup = readJson(BACKUP_KEY);
  // The levels changed in 0.10: an older garden starts fresh (settings are kept).
  if (outdated(main) || (!main && outdated(backup))) {
    resetAll();
    return fresh();
  }
  return cleanSave(main) ?? cleanSave(backup) ?? fresh();
}

/** Saves progress, keeping the previous good save as a backup. */
export function storeSave(s: Save): void {
  const previous = cleanSave(readJson(SAVE_KEY));
  if (previous && Object.keys(previous.levels).length > 0) writeJson(BACKUP_KEY, { ...previous, version: SAVE_VERSION });
  writeJson(SAVE_KEY, { ...s, version: SAVE_VERSION });
}

/** Loads settings. Anything that is not a clear on/off value falls back to the default. */
export function loadSettings(): Settings {
  const v = readJson(SETTINGS_KEY);
  const out: Settings = { ...DEFAULT_SETTINGS };
  if (v && typeof v === 'object') {
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      const x = (v as Record<string, unknown>)[key];
      if (typeof x === 'boolean') out[key] = x;
    }
  }
  return out;
}

export function storeSettings(s: Settings): void {
  writeJson(SETTINGS_KEY, s);
}

/** How many times the player said "Not now" to Old Moss's Guide offer. */
export function loadDeclines(): number {
  const v = readJson(DECLINES_KEY);
  return count(v) ? v : 0;
}

export function storeDeclines(n: number): void {
  writeJson(DECLINES_KEY, n);
}

/** The latest level the player left unfinished. Only one is kept, so storage never fills up. */
export interface Unfinished {
  level: number;
  arr: Arrangement;
  moves: number;
  hints: number;
}

export function loadUnfinished(): Unfinished | null {
  const v = readJson(UNFINISHED_KEY) as Partial<Unfinished> | null;
  if (v && count(v.level) && v.level >= 1 && Array.isArray(v.arr) && count(v.moves) && count(v.hints)) {
    return v as Unfinished;
  }
  // Anything else is damaged: forget it, so it can never be restored by mistake.
  if (v !== null) storeUnfinished(null);
  return null;
}

export function storeUnfinished(u: Unfinished | null): void {
  if (u) {
    writeJson(UNFINISHED_KEY, u);
    return;
  }
  try {
    localStorage.removeItem(UNFINISHED_KEY);
    mirror(UNFINISHED_KEY, null);
  } catch {
    // ignore
  }
}

/** Moves allowed for a blossom: one per Bobble, plus a little room on big levels. */
export function goldenMoves(friends: number): number {
  return friends + (friends >= 7 ? 2 : friends >= 5 ? 1 : 0);
}

/** 1 leaf: solved. 2 leaves: no hint. 3 (a blossom): no hint, and each Bobble hung about once. */
export function leavesFor(helped: boolean, moves: number, friends: number): number {
  if (helped) return 1;
  return moves <= goldenMoves(friends) ? 3 : 2;
}

export function totalLeaves(s: Save): number {
  return Object.values(s.levels).reduce((sum, r) => sum + r.leaves, 0);
}

/** True when every campaign level has been solved (the story's end). */
export function finishedAll(s: Save, campaign: number): boolean {
  for (let n = 1; n <= campaign; n++) if (!s.levels[n]) return false;
  return true;
}

export interface Title {
  name: string;
  at: number;
}

export const TITLES: Title[] = [
  { name: 'Seedling', at: 0 },
  { name: 'Sprout', at: 8 },
  { name: 'Little Gardener', at: 20 },
  { name: 'Branch Tender', at: 40 },
  { name: 'Chime Listener', at: 70 },
  { name: 'Grove Keeper', at: 110 },
  { name: 'Wind Whisperer', at: 160 },
  { name: 'Bloom Keeper', at: 210 },
  { name: 'Sky Gardener', at: 260 },
];

/** The story's last title: earned by finishing all six groves, not by collecting leaves. */
export const FINAL_TITLE = 'Keeper of the Hanging Garden';

export function titleFor(leaves: number, finished = false): Title {
  if (finished) return { name: FINAL_TITLE, at: leaves };
  let t = TITLES[0];
  for (const x of TITLES) if (leaves >= x.at) t = x;
  return t;
}

/** The next leaf title, or null when only the final title (finish every grove) is left. */
export function nextTitle(leaves: number, finished = false): Title | null {
  if (finished) return null;
  return TITLES.find((x) => x.at > leaves) ?? null;
}

export interface LogEntry {
  level: number;
  seconds: number;
  moves: number;
  hints: number;
  leaves: number;
  /** Guide was on at some point during the solve (missing in older entries). */
  guide?: boolean;
  /** Old Moss's Guide offer on this level: shown, accepted or declined ('' or missing if it never came). */
  offer?: string;
  /** How this try ended (11D): solved, restart, left, open (the app was closed mid-try), or app (the game was opened). Missing = solved. */
  event?: string;
  /** Free hints: Old Moss pointed at a Bobble (11D). */
  points?: number;
  at: string;
}

export function addLog(e: LogEntry): void {
  const list = readJson(LOG_KEY);
  const entries = Array.isArray(list) ? (list as LogEntry[]) : [];
  entries.push(e);
  writeJson(LOG_KEY, entries.slice(-3000));
}

/** The try in progress, kept aside when the app is put away (11D), so a try that ends with the app closed still shows. */
export function storeOpenTry(e: LogEntry | null): void {
  if (e) {
    writeJson(TRY_KEY, e);
    return;
  }
  try {
    localStorage.removeItem(TRY_KEY);
    mirror(TRY_KEY, null);
  } catch {
    // ignore
  }
}

/** At launch: a try left open last time (the app was closed mid-level) goes into the log as "open". */
export function settleOpenTry(): void {
  const v = readJson(TRY_KEY);
  if (v && typeof v === 'object') addLog({ ...(v as LogEntry), event: 'open' });
  storeOpenTry(null);
}

/** The tester log as simple comma-separated text. A try still open right now comes last, as "open". */
export function logText(): string {
  const list = readJson(LOG_KEY);
  const entries = Array.isArray(list) ? (list as LogEntry[]) : [];
  const open = readJson(TRY_KEY);
  const all = open && typeof open === 'object' ? [...entries, { ...(open as LogEntry), event: 'open' }] : entries;
  const rows = all.map((e) =>
    [e.level, e.seconds, e.moves, e.hints, e.leaves, e.guide === undefined ? '' : e.guide ? 1 : 0, e.offer ?? '', e.at, e.event ?? 'solved', e.points ?? ''].join(','),
  );
  return ['level,seconds,moves,hints,leaves,guide,offer,at,event,points', ...rows].join('\n');
}

export function resetAll(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LOG_KEY);
    localStorage.removeItem(BACKUP_KEY);
    mirror(BACKUP_KEY, null);
    mirror(SAVE_KEY, null);
    mirror(LOG_KEY, null);
    localStorage.removeItem(DECLINES_KEY);
    mirror(DECLINES_KEY, null);
    localStorage.removeItem(TRY_KEY);
    mirror(TRY_KEY, null);
    localStorage.removeItem(UNFINISHED_KEY);
    mirror(UNFINISHED_KEY, null);
  } catch {
    // ignore
  }
}
