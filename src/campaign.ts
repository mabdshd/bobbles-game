import { makeLevel, signature, type Puzzle } from './engine/engine';
import { LEVELS } from './levels';

/** Where built Starlit Sky levels are kept, so a level stays the same when it is played again. */
const STORE = 'bobbles.starlit.puzzles';
/** How many recent Starlit levels are kept on the phone. */
const KEEP = 60;
/** A new Starlit level never repeats any of this many levels before it. */
const RECENT = 30;

let campaignSigs: Set<string> | null = null;
const memo = new Map<number, Puzzle>();

function looksLikePuzzle(p: unknown): p is Puzzle {
  const q = p as Partial<Puzzle> | null;
  return !!q && Array.isArray(q.beams) && Array.isArray(q.pieces) && Array.isArray(q.sleepers) && q.pieces.length > 0;
}

function loadStore(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(STORE);
    const v: unknown = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function keep(n: number, p: Puzzle): void {
  try {
    const store = loadStore();
    store[n] = p;
    const recent = Object.keys(store)
      .map(Number)
      .filter((k) => k > 0)
      .sort((a, b) => b - a)
      .slice(0, KEEP);
    const out: Record<string, unknown> = {};
    for (const k of recent) out[k] = store[k];
    localStorage.setItem(STORE, JSON.stringify(out));
  } catch {
    // Storage full or unavailable: the level still plays, it just is not remembered.
  }
}

/** Levels 1–100 come from the saved list. After that, Starlit Sky is made live: it never repeats a campaign puzzle or a recent Starlit one. */
export function puzzleFor(n: number): Puzzle {
  if (n >= 1 && n <= LEVELS.length) return LEVELS[n - 1];
  const known = memo.get(n);
  if (known) return known;
  const store = loadStore();
  const saved = store[n];
  if (looksLikePuzzle(saved)) {
    memo.set(n, saved);
    return saved;
  }
  if (!campaignSigs) campaignSigs = new Set(LEVELS.map((p) => signature(p)));
  const avoid = new Set(campaignSigs);
  for (let k = n - RECENT; k < n; k++) {
    const before = memo.get(k) ?? store[k];
    if (looksLikePuzzle(before)) avoid.add(signature(before));
  }
  const p = makeLevel(n, avoid);
  memo.set(n, p);
  keep(n, p);
  return p;
}

/** True when a level can be shown at once (a campaign level, or a Starlit level already made). */
export function hasPuzzle(n: number): boolean {
  if (n >= 1 && n <= LEVELS.length) return true;
  return memo.has(n) || looksLikePuzzle(loadStore()[n]);
}
