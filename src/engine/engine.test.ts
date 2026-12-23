import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN, INTRO, WAYS_CAP, WORLDS, buildCampaign, buildLevel, emptyArrangement, forces, freeHooks,
  hint, hookKey, isSolved, levelInfo, lift, makeLevel, place, signature, solutions, validArrangement,
  type Arrangement, type Hook, type Puzzle,
} from './engine';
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

const campaign = buildCampaign();

describe('rules', () => {
  it('a balloon pulls up (the sketch from our chat)', () => {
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

  it('levels map to the right worlds', () => {
    expect(CAMPAIGN).toBe(160);
    expect(levelInfo(1)).toEqual({ world: 0, index: 0 });
    expect(levelInfo(21)).toEqual({ world: 1, index: 0 });
    expect(levelInfo(160)).toEqual({ world: 5, index: 29 });
    expect(levelInfo(161)).toEqual({ world: 6, index: 0 });
  });
});

describe('solver', () => {
  it('hand-made first levels have exactly the expected answers', () => {
    for (const p of Object.values(INTRO)) {
      expect(solutions(p).length).toBe(p.ways);
      expect(brute(p)).toBe(p.ways);
    }
  });

  it('the fast solver agrees with trying every possibility, in every world', () => {
    let checked = 0;
    for (const s of [1, 21, 46, 71, 101, 131]) {
      for (const n of [s + 2, s + 6, s + 11]) {
        const p = campaign[n - 1];
        if (space(p) > 300_000) continue;
        expect(solutions(p, 1e6).length).toBe(brute(p));
        checked++;
      }
    }
    console.log(`cross-checked ${checked} levels`);
    expect(checked).toBeGreaterThanOrEqual(8);
  }, 300_000);
});

describe('levels', () => {
  it('the saved level list is up to date (run "npm run levels" if this fails)', () => {
    expect(LEVELS).toEqual(campaign);
  });

  it('all 160 levels: solvable, fair and never repeated (prints the difficulty curve)', () => {
    const sigs = new Set(campaign.map(signature));
    expect(sigs.size).toBe(CAMPAIGN);
    const rows: string[] = [];
    campaign.forEach((p, k) => {
      expect(p.score).toBeGreaterThanOrEqual(0);
      expect(p.ways).toBeGreaterThan(0);
      expect(p.ways).toBeLessThan(WAYS_CAP);
      const s = solutions(p);
      expect(s.length).toBe(p.ways);
      s.forEach((a) => expect(isSolved(p, a)).toBe(true));
      const weights = [
        ...p.pieces.filter((x) => x.kind !== 'balloon').map((x) => x.weight),
        ...p.sleepers.map((x) => x.weight),
      ];
      const { world, index } = levelInfo(k + 1);
      // Hand-made teaching levels may repeat a weight on purpose (level 1 has two of the same Bobble).
      if (index >= WORLDS[world].intro.length) expect(new Set(weights).size).toBe(weights.length);
      if (index === 0) rows.push(`${WORLDS[world].id}:`);
      rows[rows.length - 1] += ` ${p.score}`;
    });
    console.log(rows.join('\n'));
  }, 300_000);

  it('the same level number always gives the same level', () => {
    expect(buildLevel(77)).toEqual(buildLevel(77));
    expect(makeLevel(200)).toBe(makeLevel(200));
  });

  it('Endless Sky keeps going after level 160', () => {
    for (let n = 161; n <= 175; n++) {
      const p = buildLevel(n);
      expect(p.score).toBeGreaterThanOrEqual(0);
      expect(solutions(p).length).toBe(p.ways);
    }
  }, 300_000);

  it('following hints always reaches a solved mobile', () => {
    for (const p of [campaign[2], campaign[29], campaign[59], campaign[84], campaign[114], campaign[144], buildLevel(170)]) {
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
