/*
 * Volume 1 (levels 1-100): how each campaign level is chosen (11C).
 * Run "npm run levels" to rebuild src/levels.ts; the tests check that file is up to date.
 *
 * The aim: forgiving to finish, with mastery optional (the blossom). Rules, from the research, the independent review,
 * the developer's own play and the two simulated players in measure.ts:
 * - Every level is for something, as written in its world's roles: teach, practice, normal, breather, big, twist, finale.
 * - Two players must both get on with it: the thinker (feel player, who reads the mobile well) and the beginner
 *   (careful player, who only nudges and watches the tilt, before Old Moss would offer help). Each role has a floor.
 * - No cliffs: the beginner's success may not fall more than 25 points from one level to the next (except into a big
 *   level, twist or finale), and the score may not jump more than 1.5 bits (2.5 into a peak).
 * - One new thing at a time: at most one more Bobble than the level before (a big level may add two), never more than
 *   5, and each level's shapes come from a written list for its place in the grove.
 * - More answers are allowed: many answers do not make a level dull.
 * - Twists keep their idea, but are no longer chosen for being as hard as possible.
 */
import {
  CAMPAIGN, ONE, SMALL, T, TWOS, WAYS_CAP, WIDE, WORLDS, collect, generate, levelInfo, roleOf, search, seeded, signature, targetScore,
  type Puzzle, type Role, type Template,
} from './engine';
import { feelOf, patternOf, type Feel } from './measure';
import { specialOf } from './specials';

/** Most answers a level may have, by role. Teaching levels are hand-made. */
export const CAPS: Record<Role, number> = { teach: WAYS_CAP, practice: 30, normal: 24, breather: 40, big: 16, twist: 8, finale: 12 };

/** Tries per player when the builder and the tests measure a level (11C.3: 120, so a share is right to about ±6 points, not ±9). */
export const TRIES = 120;

/** The answer limit for one level. A named level sets its own. */
export function capOf(n: number): number {
  return specialOf(n)?.limit ?? CAPS[roleOf(n)];
}

/** The fewest Bobbles a level asks you to place (balloons and parcels count; sleepers do not). */
export function leastPieces(n: number): number {
  const { world, index } = levelInfo(n);
  const role = roleOf(n);
  if (role === 'teach') return 0;
  if (world === 0 && index === 5) return 4;
  if (world === 0 && index === 9) return 5;
  return role === 'practice' || role === 'breather' ? 2 : 3;
}

/**
 * Groves whose new idea is read from the mobile's shape (little branches, twins). The beginner only nudges and never
 * treats a little branch as one weight, which is exactly what these groves teach, so there it is expected to lean on
 * Old Moss and the Guide more; the thinker's floor stays the same everywhere.
 */
const SHAPE_IDEA = new Set([1, 5]);

/** The lowest share of tries each player must solve, by role. */
export function gates(n: number): { beginner: number; thinker: number } {
  const { world } = levelInfo(n);
  const role = roleOf(n);
  const shape = SHAPE_IDEA.has(world);
  if (role === 'teach') return { beginner: 0, thinker: 0 };
  if (role === 'practice' || role === 'breather') return { beginner: shape ? 0.15 : 0.4, thinker: 0.85 };
  if (role === 'normal') return { beginner: shape ? 0.08 : world === 0 ? 0.2 : 0.15, thinker: world <= 1 ? 0.65 : 0.55 };
  return { beginner: shape ? 0.03 : 0.1, thinker: 0.5 };
}

/** Kept for the report: the thinker's lowest share, up to 100%. */
export function feelWindow(n: number): [number, number] {
  return [gates(n).thinker, 1];
}

/** Roughly how often the feel player solves a level of this size (fitted to the 6A report). */
export function expectedFeel(score: number): number {
  return Math.max(0, Math.min(1, 1.5 - 0.11 * score));
}

const MECHANIC: Partial<Template>[] = [{}, {}, { sleepers: 1 }, { balloons: 1 }, { wrapped: 1 }, { twins: 1 }];

/**
 * The shapes allowed at each place in each grove (11C.3). One new thing at a time, practised where it is easy, then a
 * climb with rests (Linehan et al. 2014):
 * - Willow Boughs and Blossom Bridge: practice levels and rests on the short branch with a little branch (the shape of
 *   their teaching levels); everyday levels climb to the long branch with a little branch, then the wide little branch.
 * - Hush Hollow, Breezy Heights and Postbird Perch: one long branch up to and including the big level (which adds one
 *   Bobble, never a new shape too); then a little branch may come back for review, and after the twist one earlier
 *   idea may join in.
 */
function slotTemplates(world: number, index: number, role: Role): Template[] {
  if (world === 0) {
    if (role === 'practice' || role === 'breather') return index >= 10 ? [T(ONE(4), 3)] : [T(ONE(3), 3)];
    if (role === 'big') return [T(ONE(3), 5)];
    return [T(ONE(3), 4)];
  }
  if (world === 1) {
    if (role === 'practice') return [T(SMALL, 3)];
    // A rest: the grove's gentle shape, or a familiar single branch when that is the real rest.
    if (role === 'breather') return [T(SMALL, 3), T(ONE(3), 3), T(ONE(4), 3)];
    if (index <= 7) return [T(SMALL, 4), T(TWOS, 3)];
    return [T(TWOS, 3), T(WIDE, 3), T(SMALL, 4)];
  }
  const m = MECHANIC[world] ?? {};
  if (world === 5) {
    if (role === 'practice') return [T(SMALL, 3, m), T(SMALL, 4, m)];
    if (role === 'breather') return [T(SMALL, 3, m), T(ONE(3), 3, m), T(ONE(4), 3, m)];
    if (role === 'big') return [T(WIDE, 4, m), T(TWOS, 4, m), T(SMALL, 4, m)];
    const base = [T(SMALL, 4, m), T(TWOS, 3, m), T(WIDE, 3, m)];
    if (index <= WORLDS[world].twist) return base;
    return [...base, T(WIDE, 4, m), T(WIDE, 4, { twins: 1, balloons: 1 }), T(TWOS, 4, { twins: 1, sleepers: 1 })];
  }
  if (role === 'practice') return index === 2 ? [T(ONE(3), 2, m)] : [T(ONE(3), 2, m), T(ONE(3), 3, m)];
  if (role === 'breather') return [T(ONE(3), 2, m), T(ONE(3), 3, m), T(ONE(4), 3, m)];
  if (role === 'big') return [T(ONE(4), 4, m), T(ONE(3), 4, m)];
  const base = [T(ONE(3), 3, m), T(ONE(4), 3, m)];
  if (index <= 8) return base;
  const review = [...base, T(TWOS, 3, m)];
  if (index <= WORLDS[world].twist) return review;
  const extra: Template[] =
    world === 3
      ? [T(ONE(4), 3, { balloons: 1, sleepers: 1 }), T(TWOS, 3, { balloons: 1, sleepers: 1 })]
      : world === 4
        ? [T(ONE(4), 3, { wrapped: 1, balloons: 1 }), T(TWOS, 3, { wrapped: 1, balloons: 1 })]
        : [T(ONE(4), 4, m)];
  return [...review, ...extra];
}

/** Plenty of never-seen candidates from some shapes (a few rounds each, no repeats). */
function gather(ts: Template[], rand: () => number, used: Set<string>): Puzzle[] {
  const seen = new Map<string, Puzzle>();
  for (const t of ts) for (let round = 0; round < 3; round++) for (const p of collect(t, rand, used)) seen.set(signature(p), p);
  return [...seen.values()];
}

export interface Campaign {
  levels: Puzzle[];
  /** Anything the builder had to compromise on, for the person running it. */
  notes: string[];
}

const pct = (x: number) => Math.round(x * 100);
const prevRoleIsBreather = (n: number) => roleOf(n - 1) === 'breather';

function choose(n: number, done: Puzzle[], beginner: number[], used: Set<string>, notes: string[]): { p: Puzzle; b: number } {
  const { world, index } = levelInfo(n);
  const role = roleOf(n);
  const rand = seeded(n * 7919 + 101);
  const target = targetScore(n);
  const prev = done[done.length - 1];
  // A breather is a dip: the climb is measured from the level before it.
  const ref = prevRoleIsBreather(n) && done.length > 1 ? done[done.length - 2] : prev;
  const prevRole = roleOf(n - 1);
  const prevPattern = patternOf(prev);
  const patterns = done.slice(n - index - 1).map(patternOf);
  const g = gates(n);
  const peak = role === 'big' || role === 'twist' || role === 'finale';
  const need = peak ? g.beginner : Math.max(g.beginner, Math.min(beginner[beginner.length - 1] - 0.25, 0.5));
  const cap = capOf(n);
  const most = Math.min(5, prev.pieces.length + (role === 'big' ? 2 : 1));

  let pool: Puzzle[] = [];
  const special = specialOf(n);
  if (special?.templates && special.holds) {
    const holds = special.holds;
    for (const t of special.templates) pool.push(...search(t, rand, (p, sols) => sols.length <= cap && holds(p, sols), used, 10));
    if (!pool.length) notes.push(`level ${n} "${special.name}": no puzzle with this idea was found, so an ordinary ${role} level was used`);
  }
  if (!pool.length) pool = gather(slotTemplates(world, index, role), rand, used);
  let fits = pool.filter((p) => p.ways <= cap && p.pieces.length <= most);
  if (!fits.length) {
    fits = pool.filter((p) => p.pieces.length <= 5);
    notes.push(`level ${n} (${role}): nothing within its answer limit and Bobble step, so those were relaxed`);
  }
  if (!fits.length) fits = pool;
  if (!fits.length) {
    notes.push(`level ${n} (${role}): no candidates at all, used a fallback`);
    for (const t of WORLDS[world].templates) {
      const p = generate(t, rand, 0.2, used);
      if (p) return { p, b: feelOf(p, TRIES, n).careful };
    }
    const p = WORLDS[world].intro[WORLDS[world].intro.length - 1];
    return { p, b: feelOf(p, TRIES, n).careful };
  }

  const cost = (p: Puzzle) => {
    const rise = p.score - ref.score;
    const repeat = patternOf(p) === prevPattern && !(role === 'practice' && (prevRole === 'practice' || prevRole === 'teach'));
    return (
      Math.abs(p.score - target) +
      (repeat ? 4 : 0) +
      1.2 * Math.max(0, patterns.filter((x) => x === patternOf(p)).length - 2) +
      6 * Math.max(0, rise - (peak ? 2.5 : 1.5)) +
      // A rest is a rest: gentler candidates are tried first, but the two players decide (the score can mislead).
      (role === 'breather' && p.score > prev.score ? 3 : 0) +
      // On a branch grove, a rest keeps the grove's own shape when it can.
      (role === 'breather' && SHAPE_IDEA.has(world) && p.beams.length === 1 ? 1 : 0)
    );
  };
  fits.sort((a, b) => cost(a) - cost(b));

  // Both players try the closest candidates, best first, until one suits this place.
  const miss = (f: Feel) => 2 * Math.max(0, need - f.careful) + Math.max(0, g.thinker - f.feel);
  const checked: { p: Puzzle; f: Feel; m: number }[] = [];
  const tryOne = (p: Puzzle): boolean => {
    const f = feelOf(p, TRIES, n);
    const m = miss(f);
    checked.push({ p, f, m });
    return m === 0;
  };
  for (const p of fits.slice(0, 30)) if (tryOne(p)) return { p, b: checked[checked.length - 1].f.careful };
  // Still nothing: try the gentlest of the rest.
  for (const p of fits.slice(30).sort((a, b) => a.score - b.score).slice(0, 20)) if (tryOne(p)) return { p, b: checked[checked.length - 1].f.careful };
  checked.sort((a, b) => a.m - b.m || cost(a.p) - cost(b.p));
  const best = checked[0];
  notes.push(
    `level ${n} (${role}): nothing reached beginner ${pct(need)}% and thinker ${pct(g.thinker)}%, used the closest (beginner ${pct(best.f.careful)}%, thinker ${pct(best.f.feel)}%)`,
  );
  return { p: best.p, b: best.f.careful };
}

/** All Volume 1 levels, in order, never repeating a puzzle. */
export function buildCampaign(): Campaign {
  const used = new Set<string>();
  const levels: Puzzle[] = [];
  const beginner: number[] = [];
  const notes: string[] = [];
  for (let n = 1; n <= CAMPAIGN; n++) {
    const { world, index } = levelInfo(n);
    let p: Puzzle;
    let b: number;
    if (roleOf(n) === 'teach') {
      p = WORLDS[world].intro[index];
      b = feelOf(p, TRIES, n).careful;
    } else {
      ({ p, b } = choose(n, levels, beginner, used, notes));
    }
    used.add(signature(p));
    levels.push(p);
    beginner.push(b);
  }
  return { levels, notes };
}
