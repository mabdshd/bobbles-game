/*
 * Volume 1 (levels 1-100): how each campaign level is chosen.
 * Run "npm run levels" to rebuild src/levels.ts; the tests check that file is up to date.
 *
 * Rules (from the 6A report, real play, the 9D old-versus-new comparison and the research):
 * - Enough Bobbles: after the teaching levels, at least 4 to place (rest levels 3, level 10 five).
 *   The old levels felt richer mainly because they had more Bobbles, not because they were harder by feel.
 * - No free passes: the feel player (measure.ts) must not solve a level too easily for its role,
 *   a rest level must be a real rest (solved by feel 40% to 95% of the time),
 *   and in the first two groves no level may be a wall that trial-and-adjust never cracks.
 * - Tight, not loose: a cap on answers for every role.
 * - Each level aims at the difficulty its role needs (targetScore in engine.ts).
 * - Variety: never the same pattern twice in a row, no pattern overused, and the number of Bobbles moves.
 * - Twist levels: of the closest candidates, the one with the strongest catch
 *   (much harder to solve by trial-and-adjust than its size suggests).
 */
import {
  CAMPAIGN, ONE, T, WAYS_CAP, WORLDS, collect, generate, levelInfo, roleOf, search, seeded, signature, targetScore, templatesFor,
  type Puzzle, type Role, type Template,
} from './engine';
import { feelOf, patternOf } from './measure';
import { specialOf } from './specials';

/** Most answers a level may have, by role. Teaching levels are hand-made. */
export const CAPS: Record<Role, number> = { teach: WAYS_CAP, normal: 8, breather: 10, big: 6, twist: 6, finale: 4 };

/** The answer limit for one level. A named level may set its own; Dewdrop Meadow's everyday levels get 12 (five Bobbles on one branch need room). */
export function capOf(n: number): number {
  const role = roleOf(n);
  const own = specialOf(n)?.limit;
  if (own) return own;
  if (levelInfo(n).world === 0 && (role === 'normal' || role === 'breather')) return 12;
  return CAPS[role];
}

/** The fewest Bobbles a level asks you to place (balloons and parcels count; sleepers do not). */
export function leastPieces(n: number): number {
  const { world, index } = levelInfo(n);
  const role = roleOf(n);
  if (role === 'teach') return 0;
  if (role === 'breather') return 3;
  // Level 10, Meadow's last everyday level, has 5. Five Bobbles on the long branch almost never have few answers,
  // so levels 11 and 12 bring in the long branch instead, with 4 or 5.
  if (world === 0 && index === 9) return 5;
  return 4;
}

/** How often the feel player may solve a level of this role: [lowest, highest]. */
export function feelWindow(n: number): [number, number] {
  const { world, index } = levelInfo(n);
  const role = roleOf(n);
  const floor = world <= 1 ? 0.05 : 0;
  if (role === 'teach') return [0, 1];
  if (role === 'breather') return [0.4, 0.95];
  if (role === 'big' || role === 'twist' || role === 'finale') return [floor, 0.5];
  if (world === 0) return [0, index <= 4 ? 1 : 0.9];
  return [floor, 0.75];
}

/** Extra shapes for the campaign only (Starlit keeps its own mix): five Bobbles on a short branch, one hook spare. */
const EXTRA: Template[][] = [[T(ONE(3), 5)]];

/** Roughly how often the feel player solves a level of this size (fitted to the 6A report). */
export function expectedFeel(score: number): number {
  return Math.max(0, Math.min(1, 1.5 - 0.11 * score));
}

export interface Campaign {
  levels: Puzzle[];
  /** Anything the builder had to compromise on, for the person running it. */
  notes: string[];
}

type Checked = { p: Puzzle; c: number; f: number };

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
  const least = leastPieces(n);
  const [lo, hi] = feelWindow(n);
  const outside = (f: number) => Math.max(0, lo - f, f - hi);

  // Variety in the number of Bobbles: not three levels in a row with the same count,
  // and no count in more than about 40% of this world's playable levels.
  const counts = done.slice(first - 1 + w.intro.length).map((p) => p.pieces.length);
  const lastTwo = done.slice(-2).map((p) => p.pieces.length);
  const share = Math.ceil(0.4 * (w.length - w.intro.length));
  const variety = (p: Puzzle) => {
    const k = p.pieces.length;
    const run = lastTwo.length === 2 && lastTwo[0] === k && lastTwo[1] === k ? 2 : 0;
    return run + 1.5 * Math.max(0, counts.filter((c) => c === k).length + 1 - share);
  };

  // A named level: search for puzzles that carry its idea in every solution, then pick the best fit.
  const special = specialOf(n);
  if (special?.templates && special.holds) {
    const holds = special.holds;
    const limit = capOf(n);
    const found: Puzzle[] = [];
    for (const t of special.templates) found.push(...search(t, rand, (p, sols) => sols.length <= limit && holds(p, sols), used, 10));
    const roomy = found.filter((p) => p.pieces.length >= least);
    const list = roomy.length ? roomy : found;
    if (list.length) {
      const fit = (p: Puzzle) =>
        Math.abs(p.score - target) + (patterns.includes(patternOf(p)) ? 1.5 : 0) + (patternOf(p) === prev ? 2.5 : 0) + variety(p);
      list.sort((a, b) => fit(a) - fit(b));
      // Of the closest candidates, the one that resists trial-and-adjust most, inside this role's feel window if possible.
      let best = list[0];
      let bestV = Infinity;
      for (const p of list.slice(0, 6)) {
        const f = feelOf(p, 60, n).feel;
        const v = 0.5 * fit(p) + 3 * (f - expectedFeel(p.score)) + 20 * outside(f);
        if (v < bestV) {
          bestV = v;
          best = p;
        }
      }
      return best;
    }
    notes.push(`level ${n} "${special.name}": no puzzle with this idea was found, so an ordinary ${role} level was used`);
  }

  // Candidates: this point's shapes with enough Bobbles; all of the world's shapes when that is too narrow.
  const size = (t: Template) => t.plain + t.balloons;
  const all = [...w.templates, ...(EXTRA[world] ?? [])].filter((t) => size(t) >= least);
  const near = templatesFor(world, index, role === 'breather').filter((t) => size(t) >= least);
  const pool: Puzzle[] = [];
  for (const t of near.length >= 2 ? near : all) pool.push(...collect(t, rand, used));
  let cap = capOf(n);
  const fitting = () => pool.filter((p) => p.ways <= cap && p.pieces.length >= least);
  let fits = fitting();
  // Too few within the limit, or only repeats of the last pattern: look at all of this world's shapes too.
  if (fits.length < 4 || fits.every((p) => patternOf(p) === prev)) {
    for (const t of all) pool.push(...collect(t, rand, used));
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
      0.9 * recent.filter((x) => x === p.score).length +
      variety(p)
    );
  };
  fits.sort((a, b) => cost(a) - cost(b));

  // The feel player tries the closest candidates, best first, until one suits this role.
  const checked: Checked[] = [];
  const check = (p: Puzzle): Checked => {
    const x = { p, c: cost(p), f: feelOf(p, 60, n).feel };
    checked.push(x);
    return x;
  };
  if (role !== 'twist') {
    for (const p of fits.slice(0, 24)) if (outside(check(p).f) === 0) return p;
    // Still nothing: look further, only on the side the window lies (harder if most were too easy, easier if too hard).
    const tooEasy = checked.filter((x) => x.f > hi).length * 2 >= checked.length;
    for (const p of fits.slice(24).filter((q) => (tooEasy ? q.score > target : q.score < target)).slice(0, 16)) {
      if (outside(check(p).f) === 0) return p;
    }
    checked.sort((a, b) => outside(a.f) - outside(b.f) || a.c - b.c);
    notes.push(`level ${n} (${role}): nothing solved by feel ${Math.round(lo * 100)}-${Math.round(hi * 100)}% of the time, used the closest (${Math.round(checked[0].f * 100)}%)`);
    return checked[0].p;
  }
  for (const p of fits.slice(0, 24)) {
    check(p);
    if (checked.filter((x) => outside(x.f) === 0).length >= 8) break;
  }
  const inside = checked.filter((x) => outside(x.f) === 0);
  const options = inside.length ? inside : checked;
  let best = options[0];
  let bestV = Infinity;
  for (const x of options.slice(0, 8)) {
    const v = 0.5 * x.c + 3 * (x.f - expectedFeel(x.p.score));
    if (v < bestV) {
      bestV = v;
      best = x;
    }
  }
  return best.p;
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
