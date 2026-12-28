import { describe, expect, it } from 'vitest';
import { CAMPAIGN, WORLDS, roleOf } from './engine';
import { feelOf, patternOf } from './measure';
import { TRIES, capOf, gates } from './plan';
import { LEVELS } from '../levels';

/** 11C: forgiving to finish, mastery optional. These tests enforce the level plan. */
const letter = { teach: 't', practice: 'p', normal: '', big: 'B', breather: 'b', twist: 'T', finale: 'F' } as const;
const peak = (n: number) => ['big', 'twist', 'finale'].includes(roleOf(n));
const pc = (x: number) => Math.round(x * 100);
/** How many of the four special ideas a level uses (branches are shapes, not ideas). */
const ideas = (i: number) => {
  const p = LEVELS[i];
  return [p.sleepers.length > 0, p.pieces.some((x) => x.kind === 'balloon'), p.pieces.some((x) => x.kind === 'wrapped'), p.pieces.some((x) => x.twin !== undefined)].filter(Boolean).length;
};
const shape = (i: number) => LEVELS[i].beams.map((b) => b.reach).join('+');

describe('Volume 1 plan (11C)', () => {
  it('100 levels in six worlds, with a written role for every level (prints the curve)', () => {
    expect(WORLDS.map((w) => w.length)).toEqual([12, 16, 16, 18, 18, 20]);
    expect(WORLDS.every((w) => w.roles.length === w.length)).toBe(true);
    expect(CAMPAIGN).toBe(100);
    expect(LEVELS.length).toBe(100);
    let first = 0;
    const lines = WORLDS.map((w) => {
      const line = `${w.id}: ` + LEVELS.slice(first, first + w.length).map((p, k) => `${p.score}${letter[roleOf(first + k + 1)]}`).join(' ');
      first += w.length;
      return line;
    });
    console.log(lines.join('\n') + '\n(t teach, p practice, B big, b breather, T twist, F finale)');
  });

  it('every level is within reach of the beginner and the thinker, with no cliffs (prints the misses)', () => {
    const f = LEVELS.map((p, i) => feelOf(p, TRIES, i + 1));
    const misses: string[] = [];
    const cliffs: string[] = [];
    LEVELS.forEach((_, i) => {
      const n = i + 1;
      if (roleOf(n) === 'teach') return;
      const g = gates(n);
      if (f[i].careful < g.beginner || f[i].feel < g.thinker) misses.push(`${n} (${roleOf(n)}: beginner ${pc(f[i].careful)}%, thinker ${pc(f[i].feel)}%)`);
      if (!peak(n) && f[i].careful < Math.min(f[i - 1].careful - 0.25, 0.5)) cliffs.push(`${n} (${pc(f[i - 1].careful)}% → ${pc(f[i].careful)}%)`);
    });
    console.log(`below their floors: ${misses.length ? misses.join(', ') : 'none'}\ncliffs for the beginner: ${cliffs.length ? cliffs.join(', ') : 'none'}`);
    expect(misses.length).toBeLessThanOrEqual(6);
    expect(cliffs.length).toBeLessThanOrEqual(4);
  }, 300_000);

  it('Bobbles: never more than 5, and at most one more than the level before (a big level may add two)', () => {
    expect(LEVELS.every((p) => p.pieces.length <= 5)).toBe(true);
    const steps = LEVELS.flatMap((p, i) =>
      i > 0 && roleOf(i + 1) !== 'teach' && p.pieces.length > LEVELS[i - 1].pieces.length + (roleOf(i + 1) === 'big' ? 2 : 1) ? [i + 1] : [],
    );
    expect(steps.length, `big steps at ${steps.join(' ')}`).toBeLessThanOrEqual(2);
  });

  it('the meadow eases in: levels 1-5 have at most 3 Bobbles, and no five-Bobble level before level 9', () => {
    expect(LEVELS.slice(0, 5).every((p) => p.pieces.length <= 3)).toBe(true);
    expect(LEVELS.findIndex((p) => p.pieces.length >= 5) + 1).toBeGreaterThanOrEqual(9);
  });

  it('difficulty climbs gently: at most 1.5 bits (2.5 into a peak), measured from before any breather (4 exceptions)', () => {
    const jumps: string[] = [];
    for (let i = 1; i < LEVELS.length; i++) {
      if (roleOf(i + 1) === 'teach') continue;
      const r = roleOf(i) === 'breather' && i > 1 ? i - 2 : i - 1;
      const rise = LEVELS[i].score - LEVELS[r].score;
      if (rise > (peak(i + 1) ? 2.5 : 1.5)) jumps.push(`${i + 1} (+${rise.toFixed(1)})`);
    }
    console.log(`jumps: ${jumps.length ? jumps.join(', ') : 'none'}`);
    expect(jumps.length).toBeLessThanOrEqual(4);
  });

  it('answers stay within each level’s limit (2 exceptions)', () => {
    const over = LEVELS.flatMap((p, i) => (roleOf(i + 1) !== 'teach' && p.ways > capOf(i + 1) ? [i + 1] : []));
    expect(over.length, `over the limit: ${over.join(' ')}`).toBeLessThanOrEqual(2);
  });

  it('one idea at a time: at most two of sleepers, balloons, parcels and twins in a level (three in a finale)', () => {
    const busy = LEVELS.flatMap((_, i) => (ideas(i) > (roleOf(i + 1) === 'finale' ? 3 : 2) ? [i + 1] : []));
    expect(busy, `too many ideas: ${busy.join(' ')}`).toEqual([]);
  });

  it('a finale only uses branch shapes met earlier in the campaign (1 exception)', () => {
    let first = 0;
    let novel = 0;
    for (const w of WORLDS) {
      const f = first + w.length - 1;
      if (!LEVELS.slice(0, f).some((_, i) => shape(i) === shape(f))) novel++;
      first += w.length;
    }
    expect(novel).toBeLessThanOrEqual(1);
  });

  it('breathers are no harder than the level before them (3 exceptions); a new world starts gentler than the finale before it', () => {
    const hard = LEVELS.flatMap((p, i) => (roleOf(i + 1) === 'breather' && p.score > LEVELS[i - 1].score ? [i + 1] : []));
    expect(hard.length, `breathers not easier: ${hard.join(' ')}`).toBeLessThanOrEqual(3);
    let first = WORLDS[0].length;
    for (let w = 1; w < WORLDS.length; w++) {
      expect(LEVELS[first].score, `${WORLDS[w].id} should start gently`).toBeLessThan(LEVELS[first - 1].score);
      first += WORLDS[w].length;
    }
  });

  it('variety: the same pattern twice in a row only rarely (practice levels may repeat on purpose)', () => {
    let repeats = 0;
    for (let n = 2; n <= LEVELS.length; n++) {
      const r = roleOf(n);
      const q = roleOf(n - 1);
      if ((r === 'teach' && q === 'teach') || (r === 'practice' && (q === 'practice' || q === 'teach'))) continue;
      if (patternOf(LEVELS[n - 1]) === patternOf(LEVELS[n - 2])) repeats++;
    }
    expect(repeats).toBeLessThanOrEqual(8);
  });
});
