import { makeLevel, signature, type Puzzle } from './engine/engine';
import { LEVELS } from './levels';

let campaignSigs: Set<string> | null = null;

/** Levels 1–160 come from the saved list. After that, Starlit Sky is made live and never repeats a campaign puzzle. */
export function puzzleFor(n: number): Puzzle {
  if (n >= 1 && n <= LEVELS.length) return LEVELS[n - 1];
  if (!campaignSigs) campaignSigs = new Set(LEVELS.map((p) => signature(p)));
  return makeLevel(n, campaignSigs);
}
