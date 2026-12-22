import { makeLevel, type Puzzle } from './engine/engine';
import { LEVELS } from './levels';

/** Levels 1–160 come from the saved list; after that, Endless Sky is made live. */
export function puzzleFor(n: number): Puzzle {
  return n >= 1 && n <= LEVELS.length ? LEVELS[n - 1] : makeLevel(n);
}
