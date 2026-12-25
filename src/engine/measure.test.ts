import { describe, expect, it } from 'vitest';
import { INTRO, solutions } from './engine';
import { feelOf, looks, patternOf, shapeOf } from './measure';

describe('level measures (for designing levels)', () => {
  it('a solved mobile looks perfectly still, by feel and with Guide', () => {
    for (const p of [INTRO.three, INTRO.branch2, INTRO.hush2, INTRO.breezy2, INTRO.twins2]) {
      const s = solutions(p)[0];
      expect(looks(p, s, 'feel')).toBe(0);
      expect(looks(p, s, 'guide')).toBe(0);
    }
  });

  it('the feel player always solves level 1', () => {
    expect(feelOf(INTRO.same, 30, 1).feel).toBe(1);
  });

  it('gives the same result every time for the same seed', () => {
    expect(feelOf(INTRO.twins2, 20, 5)).toEqual(feelOf(INTRO.twins2, 20, 5));
  });

  it('describes shapes and patterns', () => {
    expect(shapeOf(INTRO.three)).toBe('3');
    expect(shapeOf(INTRO.branch)).toBe('2+2@R1');
    expect(patternOf(INTRO.branch2)).toBe('2+2@2 | 3 Bobbles');
  });
});
