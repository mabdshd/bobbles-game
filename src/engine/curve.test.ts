import { describe, expect, it } from 'vitest';
import { WORLDS, targetScore } from './engine';
import { LEVELS } from '../levels';

describe('difficulty curve', () => {
  it('rises like a sawtooth: gentle starts, no flat stretches, no long runs at the top', () => {
    let first = 0;
    const lines: string[] = [];
    WORLDS.forEach((w, wi) => {
      const scores = LEVELS.slice(first, first + w.length).map((p) => p.score);
      const shown = `${w.id}: ${scores.join(' ')}`;
      lines.push(shown);

      // Never more than 2 levels in a row at the world's hardest.
      const top = Math.max(...scores);
      let run = 0;
      let longest = 0;
      for (const s of scores) {
        run = s === top ? run + 1 : 0;
        longest = Math.max(longest, run);
      }
      expect(longest, `sits at its hardest too long. ${shown}`).toBeLessThanOrEqual(2);

      // No flat stretch: in any 5 levels in a row, no difficulty appears 4 or more times.
      // The first 5 practice levels of a new idea are allowed to stay gentle.
      for (let i = w.intro.length + 5; i + 5 <= scores.length; i++) {
        const window = scores.slice(i, i + 5);
        const most = Math.max(...window.map((v) => window.filter((x) => x === v).length));
        expect(most, `flat stretch at levels ${first + i + 1}-${first + i + 5}. ${shown}`).toBeLessThan(4);
      }

      // A new idea starts gently: the world's first level is easier than the end of the world before.
      if (wi > 0) {
        expect(scores[0], `should start gently. ${shown}`).toBeLessThan(LEVELS[first - 1].score);
      }
      first += w.length;
    });
    console.log(lines.join('\n'));
  });

  it('stays close to the planned difficulty', () => {
    const misses = LEVELS.map((p, i) => Math.abs(p.score - targetScore(i + 1)));
    const average = misses.reduce((a, b) => a + b, 0) / misses.length;
    console.log(`average distance from plan: ${average.toFixed(2)} bits`);
    expect(average).toBeLessThan(1.5);
  });
});
