import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN, INTRO, STARLIT, WAYS_CAP, WORLDS, buildLevel, emptyArrangement, forces, freeHooks,
  hint, hookKey, isSolved, levelInfo, lift, makeLevel, place, roleOf, signature, solutions, validArrangement,
  type Arrangement, type BeamSpec, type Hook, type Puzzle,
} from './engine';
import { buildCampaign } from './plan';
import { LEVELS } from '../levels';

const hook = (beam: number, side: -1 | 1, dist: number): Hook => ({ beam, side, dist });

/** Slow but obviously correct: try every possible arrangement. */
function brute(p: Puzzle): number {
  const free = freeHooks(p);
  const arr: Arrangement = emptyArrangement(p);
  const used = new Set<string>();
  let count = 0;
  const go = (i: number) => {
    if (i === p.pieces.length) {
      if (isSolved(p, arr)) count++;
      return;
    }
    for (const h of free) {
      const k = hookKey(h);
      if (used.has(k)) continue;
      used.add(k);
      arr[i] = h;
      go(i + 1);
      used.delete(k);
      arr[i] = null;
    }
  };
  go(0);
  return count;
}

function space(p: Puzzle): number {
  const h = freeHooks(p).length;
  let s = 1;
  for (let k = 0; k < p.pieces.length; k++) s *= h - k;
  return s;
}

describe('rules', () => {
  it('a balloon pulls up', () => {
    const p: Puzzle = {
      beams: [{ reach: 3 }, { reach: 2, hang: hook(0, 1, 3) }],
      pieces: [
        { kind: 'plain', weight: 3 },
        { kind: 'balloon', weight: 3 },
        { kind: 'plain', weight: 1 },
        { kind: 'plain', weight: 2 },
      ],
      sleepers: [],
      ways: 0,
      score: 0,
    };
    const arr: Arrangement = [hook(0, -1, 2), hook(0, 1, 1), hook(1, -1, 2), hook(1, 1, 1)];
    expect(forces(p, arr)).toEqual({ load: [3, 3], torque: [0, 0] });
    expect(isSolved(p, arr)).toBe(true);
  });

  it('a mobile that would float away does not count', () => {
    const floats: Puzzle = {
      beams: [{ reach: 2 }],
      pieces: [{ kind: 'plain', weight: 1 }, { kind: 'balloon', weight: 2 }],
      sleepers: [],
      ways: 0,
      score: 0,
    };
    expect(isSolved(floats, [hook(0, -1, 2), hook(0, -1, 1)])).toBe(false);
    expect(solutions(floats).length).toBe(brute(floats));
    const hangs: Puzzle = { ...floats, pieces: [{ kind: 'plain', weight: 2 }, { kind: 'balloon', weight: 1 }] };
    expect(isSolved(hangs, [hook(0, -1, 1), hook(0, -1, 2)])).toBe(true);
    expect(solutions(hangs).length).toBe(brute(hangs));
  });

  it('twins must hang on the same beam', () => {
    const together: Puzzle = {
      ...INTRO.branch,
      pieces: [{ kind: 'plain', weight: 1, twin: 1 }, { kind: 'plain', weight: 2, twin: 0 }, { kind: 'plain', weight: 3 }],
    };
    const apart: Puzzle = {
      ...INTRO.branch,
      pieces: [{ kind: 'plain', weight: 1, twin: 2 }, { kind: 'plain', weight: 2 }, { kind: 'plain', weight: 3, twin: 0 }],
    };
    expect(solutions(together).length).toBe(2);
    expect(brute(together)).toBe(2);
    expect(solutions(apart).length).toBe(0);
    expect(brute(apart)).toBe(0);
  });

  it('chains and wide little branches follow the same rules (checked by trying everything)', () => {
    const pieces = [1, 2, 3, 6].map((weight) => ({ kind: 'plain' as const, weight }));
    const chain: Puzzle = {
      beams: [{ reach: 3 }, { reach: 2, hang: hook(0, 1, 1) }, { reach: 2, hang: hook(1, -1, 2) }],
      pieces,
      sleepers: [],
      ways: 0,
      score: 0,
    };
    const wide: Puzzle = { ...chain, beams: [{ reach: 3 }, { reach: 3, hang: hook(0, -1, 2) }] as BeamSpec[] };
    expect(brute(chain)).toBeGreaterThan(0);
    for (const p of [chain, wide]) expect(solutions(p, 1e6).length).toBe(brute(p));
  });

  it('hanging on a used hook swaps; taken hooks are ignored', () => {
    const p = INTRO.branch;
    let arr = emptyArrangement(p);
    arr = place(p, arr, 0, hook(0, -1, 1));
    arr = place(p, arr, 1, hook(0, -1, 1));
    expect(arr[0]).toBeNull();
    expect(arr[1]).toEqual(hook(0, -1, 1));
    arr = place(p, arr, 0, hook(0, 1, 2));
    arr = place(p, arr, 0, hook(0, -1, 1));
    expect(arr[0]).toEqual(hook(0, -1, 1));
    expect(arr[1]).toEqual(hook(0, 1, 2));
    expect(place(p, arr, 2, hook(0, 1, 1))).toBe(arr);
    expect(lift(arr, 0)[0]).toBeNull();
  });

  it('a mirror image counts as the same puzzle', () => {
    const left: Puzzle = { ...INTRO.branch, beams: [{ reach: 2 }, { reach: 2, hang: hook(0, -1, 1) }] };
    expect(signature(left)).toBe(signature(INTRO.branch));
  });

  it('a saved arrangement is checked before it is used again', () => {
    const p = INTRO.branch;
    expect(validArrangement(p, [hook(0, -1, 1), null, hook(1, 1, 2)])).toBe(true);
    expect(validArrangement(p, [hook(0, -1, 1), hook(0, -1, 1), null])).toBe(false);
    expect(validArrangement(p, [hook(0, 1, 1), null, null])).toBe(false);
    expect(validArrangement(p, [null, null])).toBe(false);
    expect(validArrangement(p, 'broken')).toBe(false);
  });

  it('levels map to the right worlds, and Starlit Sky has its own numbers', () => {
    expect(CAMPAIGN).toBe(100);
    expect(levelInfo(1)).toEqual({ world: 0, index: 0 });
    expect(levelInfo(13)).toEqual({ world: 1, index: 0 });
    expect(levelInfo(100)).toEqual({ world: 5, index: 19 });
    expect(levelInfo(STARLIT + 1)).toEqual({ world: 6, index: 0 });
    expect(levelInfo(STARLIT + 5)).toEqual({ world: 6, index: 4 });
  });

  it('each world: teach, develop, a twist, then the finale; a breather after every big level and twist', () => {
    expect(roleOf(1)).toBe('teach');
    expect(roleOf(3)).toBe('teach');
    expect(roleOf(8)).toBe('twist');
    expect(roleOf(12)).toBe('finale');
    expect(roleOf(13)).toBe('teach');
    expect(roleOf(100)).toBe('finale');
    for (let n = 2; n <= CAMPAIGN; n++) {
      const before = roleOf(n - 1);
      if (before === 'big' || before === 'twist') expect(roleOf(n), `level ${n}`).toMatch(/breather|finale/);
    }
  });
});

describe('solver', () => {
  it('hand-made teaching levels have exactly the expected answers', () => {
    for (const p of Object.values(INTRO)) {
      expect(solutions(p).length).toBe(p.ways);
      expect(brute(p)).toBe(p.ways);
    }
  });

  it('the fast solver agrees with trying every possibility, in every world', () => {
    let checked = 0;
    let s = 1;
    for (const w of WORLDS) {
      for (const n of [s + 2, s + 5, s + 9]) {
        const p = LEVELS[n - 1];
        if (space(p) > 300_000) continue;
        expect(solutions(p, 1e6).length).toBe(brute(p));
        checked++;
      }
      s += w.length;
    }
    console.log(`cross-checked ${checked} levels`);
    expect(checked).toBeGreaterThanOrEqual(8);
  }, 300_000);
});

describe('levels', () => {
  it('the saved level list is up to date (run "npm run levels" if this fails)', () => {
    expect(LEVELS).toEqual(buildCampaign().levels);
  }, 600_000);

  it('all 100 levels: solvable, fair and never repeated', () => {
    expect(new Set(LEVELS.map(signature)).size).toBe(CAMPAIGN);
    LEVELS.forEach((p, k) => {
      expect(p.score).toBeGreaterThanOrEqual(0);
      expect(p.ways).toBeGreaterThan(0);
      expect(p.ways).toBeLessThan(WAYS_CAP);
      const s = solutions(p);
      expect(s.length).toBe(p.ways);
      s.forEach((a) => expect(isSolved(p, a)).toBe(true));
      const weights = [...p.pieces.filter((x) => x.kind !== 'balloon').map((x) => x.weight), ...p.sleepers.map((x) => x.weight)];
      // Hand-made teaching levels may repeat a weight on purpose (level 1 has two of the same Bobble).
      if (roleOf(k + 1) !== 'teach') expect(new Set(weights).size).toBe(weights.length);
    });
  }, 300_000);

  it('Starlit Sky is its own mode: the same number always gives the same puzzle, and it keeps going', () => {
    expect(buildLevel(STARLIT + 7)).toEqual(buildLevel(STARLIT + 7));
    expect(makeLevel(STARLIT + 20)).toBe(makeLevel(STARLIT + 20));
    for (let k = 1; k <= 12; k++) {
      const p = buildLevel(STARLIT + k);
      expect(p.ways).toBeGreaterThan(0);
      expect(solutions(p).length).toBe(p.ways);
    }
  }, 300_000);

  it('following hints always reaches a solved mobile', () => {
    for (const p of [LEVELS[2], LEVELS[20], LEVELS[35], LEVELS[50], LEVELS[70], LEVELS[90], buildLevel(STARLIT + 10)]) {
      const free = freeHooks(p);
      let arr: Arrangement = p.pieces.map((_, i) => free[i]);
      let steps = 0;
      while (!isSolved(p, arr) && steps <= p.pieces.length) {
        const h = hint(p, arr);
        expect(h).not.toBeNull();
        arr = place(p, arr, h!.item, h!.hook);
        steps++;
      }
      expect(isSolved(p, arr)).toBe(true);
      expect(hint(p, arr)).toBeNull();
    }
  }, 300_000);
});
