/*
 * Volume 1 (levels 1-100): how each campaign level is chosen.
 * Run "npm run levels" to rebuild src/levels.ts; the tests check that file is up to date.
 *
 * Rules (from the 6A report, real play and the research):
 * - Tight, not loose: a cap on answers for every role, so no level is fiddly.
 * - Each level aims at the difficulty its role needs (targetScore in engine.ts).
 * - Never the same pattern twice in a row, and patterns are not overused within a world.
 * - Twist levels: of the closest candidates, the one with the strongest catch
 *   (much harder to solve by trial-and-adjust than its size suggests).
 */
import {
  CAMPAIGN, WAYS_CAP, WORLDS, collect, generate, levelInfo, roleOf, search, seeded, signature, targetScore, templatesFor,
  type Puzzle, type Role,
} from './engine';
import { feelOf, patternOf } from './measure';
import { specialOf } from './specials';

/** Most answers a level may have, by role. Teaching levels are hand-made. */
export const CAPS: Record<Role, number> = { teach: WAYS_CAP, normal: 12, breather: 12, big: 6, twist: 6, finale: 6 };

/** Roughly how often the feel player solves a level of this size (fitted to the 6A report). */
export function expectedFeel(score: number): number {
  return Math.max(0, Math.min(1, 1.5 - 0.11 * score));
}

export interface Campaign {
  levels: Puzzle[];
  /** Anything the builder had to compromise on, for the person running it. */
  notes: string[];
}

function choose(n: number, done: Puzzle[], used: Set<string>, notes: string[]): Puzzle {
  const { world, index } = levelInfo(n);
  const w = WORLDS[world];
  const role = roleOf(n);
  const rand = seeded(n * 7919 + 101);
  const target = targetScore(n);
  const first = n - index;
  const patterns = done.slice(first - 1).map(patternOf);
  const prev = done.length ? patternOf(done[done.length - 1]) : '';
  const recent = done.slice(-3).map((p) => p.score);

  // A named level: search for puzzles that carry its idea in every solution, then pick the best fit.
  const special = specialOf(n);
  if (special?.templates && special.holds) {
    const holds = special.holds;
    const limit = special.limit ?? (role === 'finale' ? 4 : CAPS[role]);
    const found: Puzzle[] = [];
    for (const t of special.templates) found.push(...search(t, rand, (p, sols) => sols.length <= limit && holds(p, sols), used, 10));
    if (found.length) {
      const fit = (p: Puzzle) =>
        Math.abs(p.score - target) + (patterns.includes(patternOf(p)) ? 1.5 : 0) + (patternOf(p) === prev ? 2.5 : 0);
      found.sort((a, b) => fit(a) - fit(b));
      // Twists and finales alike: of the closest candidates, the one that resists trial-and-adjust most.
      let best = found[0];
      let bestV = Infinity;
      for (const p of found.slice(0, 6)) {
        const v = 0.5 * fit(p) + 3 * (feelOf(p, 60, n).feel - expectedFeel(p.score));
        if (v < bestV) {
          bestV = v;
          best = p;
        }
      }
      return best;
    }
    notes.push(`level ${n} "${special.name}": no puzzle with this idea was found, so an ordinary ${role} level was used`);
  }

  const pool: Puzzle[] = [];
  for (const t of templatesFor(world, index, role === 'breather')) pool.push(...collect(t, rand, used));
  let cap = CAPS[role];
  const fitting = () => pool.filter((p) => p.ways <= cap);
  let fits = fitting();
  // Nothing within the limit, or only repeats of the last pattern: look at all of this world's shapes too.
  if (!fits.length || fits.every((p) => patternOf(p) === prev)) {
    for (const t of w.templates) pool.push(...collect(t, rand, used));
    fits = fitting();
  }
  while (!fits.length && cap < WAYS_CAP - 1) {
    cap = Math.min(WAYS_CAP - 1, cap * 2);
    fits = fitting();
    notes.push(`level ${n} (${role}): no candidate within the answer limit, allowed up to ${cap}`);
  }
  if (!fits.length) {
    notes.push(`level ${n} (${role}): no candidates at all, used a fallback`);
    for (const t of w.templates) {
      const p = generate(t, rand, 0.5, used);
      if (p) return p;
    }
    return w.intro[w.intro.length - 1];
  }

  const cost = (p: Puzzle) => {
    const same = patterns.filter((x) => x === patternOf(p)).length;
    return (
      Math.abs(p.score - target) +
      // A repeat of the last pattern is allowed only when the alternative is a big jump in difficulty.
      (patternOf(p) === prev ? 2.5 : 0) +
      1.5 * Math.max(0, same - 2) +
      (role === 'finale' ? 0.8 * same : 0) +
      0.9 * recent.filter((x) => x === p.score).length
    );
  };
  fits.sort((a, b) => cost(a) - cost(b));
  if (role !== 'twist') return fits[0];

  let best = fits[0];
  let bestV = Infinity;
  for (const p of fits.slice(0, 8)) {
    const v = 0.5 * cost(p) + 3 * (feelOf(p, 60, n).feel - expectedFeel(p.score));
    if (v < bestV) {
      bestV = v;
      best = p;
    }
  }
  return best;
}

/** All Volume 1 levels, in order, never repeating a puzzle. */
export function buildCampaign(): Campaign {
  const used = new Set<string>();
  const levels: Puzzle[] = [];
  const notes: string[] = [];
  for (let n = 1; n <= CAMPAIGN; n++) {
    const { world, index } = levelInfo(n);
    const p = roleOf(n) === 'teach' ? WORLDS[world].intro[index] : choose(n, levels, used, notes);
    used.add(signature(p));
    levels.push(p);
  }
  return { levels, notes };
}
