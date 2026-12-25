import { describe, expect, it } from 'vitest';
import { CAMPAIGN, WORLDS, roleOf, targetScore } from './engine';
import { patternOf } from './measure';
import { CAPS } from './plan';
import { LEVELS } from '../levels';

const letter = { teach: 't', normal: '', big: 'B', breather: 'b', twist: 'T', finale: 'F' } as const;

describe('Volume 1 plan', () => {
  it('100 levels in six worlds of 12, 16, 16, 18, 18 and 20 (prints the curve)', () => {
    expect(WORLDS.map((w) => w.length)).toEqual([12, 16, 16, 18, 18, 20]);
    expect(CAMPAIGN).toBe(100);
    expect(LEVELS.length).toBe(100);
    let first = 0;
    const lines = WORLDS.map((w) => {
      const line = `${w.id}: ` + LEVELS.slice(first, first + w.length).map((p, k) => `${p.score}${letter[roleOf(first + k + 1)]}`).join(' ');
      first += w.length;
      return line;
    });
    console.log(lines.join('\n') + '\n(t teach, B big, b breather, T twist, F finale)');
  });

  it('every level is tight: at most 12 answers, and the big moments at most 6 (3 exceptions allowed)', () => {
    let over = 0;
    LEVELS.forEach((p, i) => {
      const role = roleOf(i + 1);
      if (role === 'teach') return;
      expect(p.ways, `level ${i + 1} has ${p.ways} answers`).toBeLessThanOrEqual(12);
      if (p.ways > CAPS[role]) over++;
    });
    expect(over).toBeLessThanOrEqual(3);
  });

  it('the same pattern twice in a row only rarely, and no pattern overused in a world', () => {
    // A repeat is allowed only when the alternative would be a big jump in difficulty.
    let repeats = 0;
    for (let n = 2; n <= LEVELS.length; n++) {
      if (roleOf(n - 1) === 'teach' && roleOf(n) === 'teach') continue;
      if (patternOf(LEVELS[n - 1]) === patternOf(LEVELS[n - 2])) repeats++;
    }
    expect(repeats).toBeLessThanOrEqual(3);
    let first = 0;
    for (const w of WORLDS) {
      const counts = new Map<string, number>();
      for (const p of LEVELS.slice(first, first + w.length)) counts.set(patternOf(p), (counts.get(patternOf(p)) ?? 0) + 1);
      expect(Math.max(...counts.values()), `${w.id} overuses a pattern`).toBeLessThanOrEqual(4);
      first += w.length;
    }
  });

  it('breathers are easier than the level before them (2 exceptions allowed); finales are among the hardest of their world', () => {
    let exceptions = 0;
    LEVELS.forEach((p, i) => {
      if (roleOf(i + 1) === 'breather' && p.score >= LEVELS[i - 1].score) exceptions++;
    });
    expect(exceptions).toBeLessThanOrEqual(2);
    let first = 0;
    for (const w of WORLDS) {
      const scores = LEVELS.slice(first, first + w.length).map((p) => p.score).sort((a, b) => b - a);
      const average = scores.reduce((a, b) => a + b, 0) / scores.length;
      expect(LEVELS[first + w.length - 1].score, `${w.id} finale`).toBeGreaterThan(average);
      first += w.length;
    }
  });

  it('a new world starts gentler than the finale before it', () => {
    let first = WORLDS[0].length;
    for (let w = 1; w < WORLDS.length; w++) {
      expect(LEVELS[first].score, `${WORLDS[w].id} should start gently`).toBeLessThan(LEVELS[first - 1].score);
      first += WORLDS[w].length;
    }
  });

  it('stays close to the planned difficulty', () => {
    const misses = LEVELS.flatMap((p, i) =>
      ['normal', 'big', 'breather', 'finale'].includes(roleOf(i + 1)) ? [Math.abs(p.score - targetScore(i + 1))] : [],
    );
    const average = misses.reduce((a, b) => a + b, 0) / misses.length;
    console.log(`average distance from plan: ${average.toFixed(2)} bits`);
    expect(average).toBeLessThan(2);
  });
});
