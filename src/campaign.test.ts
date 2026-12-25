import { describe, expect, it } from 'vitest';
import { puzzleFor } from './campaign';
import { STARLIT, signature } from './engine/engine';

describe('Starlit Sky', () => {
  it('never repeats a recent puzzle', () => {
    const sigs: string[] = [];
    for (let k = 1; k <= 20; k++) sigs.push(signature(puzzleFor(STARLIT + k)));
    expect(new Set(sigs).size).toBe(sigs.length);
  }, 180000);

  it('gives the same puzzle when a level is played again', () => {
    expect(puzzleFor(STARLIT + 3)).toBe(puzzleFor(STARLIT + 3));
  });
});
