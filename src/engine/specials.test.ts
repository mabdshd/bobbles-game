import { describe, expect, it } from 'vitest';
import { roleOf, solutions } from './engine';
import { SPECIALS } from './specials';
import { LEVELS } from '../levels';

describe('named levels', () => {
  it('sit on every world’s twist and finale, plus level 1', () => {
    for (const [k, s] of Object.entries(SPECIALS)) expect(roleOf(Number(k)), s.name).toBe(s.kind === 'first' ? 'teach' : s.kind);
    expect(Object.values(SPECIALS).filter((s) => s.kind === 'twist').length).toBe(6);
    expect(Object.values(SPECIALS).filter((s) => s.kind === 'finale').length).toBe(6);
  });

  it('each one carries its idea in every one of its solutions', () => {
    for (const [k, s] of Object.entries(SPECIALS)) {
      if (!s.holds) continue;
      const p = LEVELS[Number(k) - 1];
      const sols = solutions(p);
      expect(s.holds(p, sols), `level ${k} "${s.name}" should have: ${s.idea}`).toBe(true);
      expect(sols.length, `level ${k} "${s.name}" has ${sols.length} answers`).toBeLessThanOrEqual(s.limit ?? (s.kind === 'finale' ? 4 : 6));
    }
  });
});
