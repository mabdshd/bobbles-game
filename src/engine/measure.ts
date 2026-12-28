/*
 * Level measures for designing the campaign. Used by scripts/level-report.mjs and the level builder, not by the game.
 *
 * Simulated players:
 * - The "feel player" watches the branches but never plans ahead: it hangs the Bobbles one by one wherever things
 *   look most level, then keeps making whichever single move looks best. It checks every possible move before each
 *   one, which no person can do, so it finds some puzzles far easier than people do (level 5 of the 0.30 campaign).
 *   It gets 3 x Bobbles + 4 moves in all. "feel" sees only how far each branch tips (the game without Guide);
 *   "guide" sees the exact numbers (the game with Guide on).
 * - The "careful player" (11B) plays the way a person can: it never previews a move (a branch only tilts after a
 *   Bobble is let go), so every try costs a move, and it counts as solved only before Old Moss would offer help
 *   (2 x Bobbles + 4 moves, as in guide.ts).
 * A low score from any player means people will find the level hard. A high score from the feel player alone does
 * not mean people will find it easy: the careful player is the better check for that.
 */
import { forces, freeHooks, isSolved, sameHook, seeded, type Arrangement, type Hook, type Puzzle } from './engine';

export type Sight = 'feel' | 'guide';

// The same tilt as the game (tiltOf in Play.tsx). Keep these in step.
const MAX_ANGLE = 0.28;
const MIN_ANGLE = 0.03;
const SOFT = 12;

/** An unopened parcel looks and sounds like a 5 (PARCEL_LOOK in Play.tsx). */
const PARCEL_LOOK = 5;

function tilt(t: number): number {
  if (t === 0) return 0;
  return Math.max(MIN_ANGLE, MAX_ANGLE * Math.tanh(Math.abs(t) / SOFT));
}

/** How wrong a mobile looks: 0 when everything hangs still. */
export function looks(p: Puzzle, arr: Arrangement, sight: Sight): number {
  const f = forces(p, arr);
  const full = arr.every((h) => !!h);
  let bad = 0;
  for (let b = 0; b < f.torque.length; b++) {
    const t = f.torque[b];
    bad += sight === 'guide' ? Math.abs(t) : Math.round(tilt(t) / MIN_ANGLE);
    if (f.load[b] < 0 || (full && f.load[b] <= 0)) bad += 20;
  }
  p.pieces.forEach((piece, i) => {
    if (piece.twin === undefined || piece.twin < i) return;
    const a = arr[i];
    const c = arr[piece.twin];
    if (a && c && a.beam !== c.beam) bad += 6;
  });
  return bad;
}

/** Hang a Bobble on a hook; a Bobble already there swaps places with it (as in the game). */
function moveTo(arr: Arrangement, item: number, h: Hook): Arrangement {
  const next = arr.slice();
  const other = next.findIndex((x, j) => j !== item && !!x && sameHook(x, h));
  if (other >= 0) next[other] = next[item];
  next[item] = h;
  return next;
}

export interface Try {
  solved: boolean;
  moves: number;
}

/** One try by the feel player. */
export function playOnce(p: Puzzle, sight: Sight, rand: () => number): Try {
  const free = freeHooks(p);
  const n = p.pieces.length;
  let arr: Arrangement = p.pieces.map(() => null);
  let moves = 0;
  const order = p.pieces.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const item of order) {
    let best: Arrangement | null = null;
    let bestV = Infinity;
    for (const h of free) {
      if (arr.some((x) => !!x && sameHook(x, h))) continue;
      const next = moveTo(arr, item, h);
      const v = looks(p, next, sight) + rand() * 0.01;
      if (v < bestV) {
        bestV = v;
        best = next;
      }
    }
    if (!best) return { solved: false, moves };
    arr = best;
    moves++;
  }
  const budget = n + 2 * n + 4;
  while (!isSolved(p, arr) && moves < budget) {
    const now = looks(p, arr, sight);
    let best: Arrangement | null = null;
    let bestV = now;
    for (let item = 0; item < n; item++) {
      for (const h of free) {
        if (sameHook(arr[item], h)) continue;
        const next = moveTo(arr, item, h);
        const v = looks(p, next, sight) + rand() * 0.01;
        if (v < bestV) {
          bestV = v;
          best = next;
        }
      }
    }
    if (!best) {
      // Nothing looks better: try something.
      const item = Math.floor(rand() * n);
      const options = free.filter((h) => !sameHook(arr[item], h));
      best = moveTo(arr, item, options[Math.floor(rand() * options.length)]);
    }
    arr = best;
    moves++;
  }
  return { solved: isSolved(p, arr), moves };
}

/** Moves before Old Moss offers help (offerMoves in guide.ts): the point where a player counts as stuck. */
export function stuckAt(bobbles: number): number {
  return 2 * bobbles + 4;
}

/** Which way a branch leans, as a player sees it: 1 right side down, -1 left side down, 0 level. */
function lean(t: number): number {
  return t === 0 ? 0 : t > 0 ? 1 : -1;
}

/**
 * One try by the careful player (11B): plays the way a person can. In the game a branch only tilts after a Bobble is
 * let go, so it never previews a move. It hangs the heaviest-looking Bobble first, on the side that is up, on a hook it
 * picks without seeing the result. Then it watches the most tilted branch and tries a sensible fix: a Bobble on the low
 * side moves in or across, or one on the high side moves out; sometimes it just tries something. Every try costs a
 * move. A try that looks worse is usually undone (the move still counted). It is solved only before Old Moss would
 * offer help. It never knows a parcel's weight: it only sees how the branch tilts. 11C.5: it knows what levels 45
 * and 46 teach, that a balloon lifts the side it hangs on: it hangs balloons last, on the side that is down, and moves
 * them the right way. With no balloon, it plays exactly as before.
 */
export function playCareful(p: Puzzle, rand: () => number): Try {
  const free = freeHooks(p);
  const n = p.pieces.length;
  const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
  const taken = (a: Arrangement, h: Hook) => a.some((x) => !!x && sameHook(x, h));
  const anyMove = (a: Arrangement): Arrangement => {
    const item = Math.floor(rand() * n);
    const options = free.filter((h) => !sameHook(a[item], h));
    return options.length ? moveTo(a, item, pick(options)) : a;
  };
  let arr: Arrangement = p.pieces.map(() => null);
  let moves = 0;
  const order = p.pieces
    .map((x, i) => ({ i, w: (x.kind === 'balloon' ? -1 : x.kind === 'wrapped' ? PARCEL_LOOK : x.weight) + rand() * 0.5 }))
    .sort((a, b) => b.w - a.w)
    .map((x) => x.i);
  for (const item of order) {
    const open = free.filter((h) => !taken(arr, h));
    if (!open.length) return { solved: false, moves };
    const t = forces(p, arr).torque;
    const b = pick([...new Set(open.map((h) => h.beam))]);
    // A Bobble goes on the side that is up; a balloon lifts the side that is down.
    const up = lean(t[b]) === 0 ? (rand() < 0.5 ? -1 : 1) : -lean(t[b]);
    const side = p.pieces[item].kind === 'balloon' ? -up : up;
    const onSide = open.filter((h) => h.beam === b && h.side === side);
    const onBeam = open.filter((h) => h.beam === b);
    arr = moveTo(arr, item, pick(onSide.length ? onSide : onBeam));
    moves++;
  }
  const budget = stuckAt(n);
  let now = looks(p, arr, 'feel');
  while (!isSolved(p, arr) && moves < budget) {
    const f = forces(p, arr);
    let b = -1;
    let worst = 0;
    f.torque.forEach((t, k) => {
      if (Math.abs(t) > worst) {
        worst = Math.abs(t);
        b = k;
      }
    });
    let next: Arrangement = arr;
    if (b >= 0 && rand() >= 0.25) {
      const s = lean(f.torque[b]);
      // Which way each piece pushes its branch: a Bobble pushes its side down, a balloon pushes its side up.
      const push = (h: Hook, i: number) => h.side * (p.pieces[i].kind === 'balloon' ? -1 : 1);
      const low = arr.flatMap((h, i) => (h && h.beam === b && push(h, i) === s ? [i] : []));
      const high = arr.flatMap((h, i) => (h && h.beam === b && push(h, i) === -s ? [i] : []));
      const onBeam = free.filter((h) => h.beam === b);
      if (low.length && (rand() < 0.7 || !high.length)) {
        // It makes the low side lower: move it in, or across.
        const item = pick(low);
        const { dist: d, side: own } = arr[item] as Hook;
        const options = onBeam.filter((h) => (h.side === own && h.dist < d) || h.side !== own);
        if (options.length) next = moveTo(arr, item, pick(options));
      } else if (high.length) {
        // It already helps: move it further out.
        const item = pick(high);
        const { dist: d, side: own } = arr[item] as Hook;
        const options = onBeam.filter((h) => h.side === own && h.dist > d);
        if (options.length) next = moveTo(arr, item, pick(options));
      }
    }
    if (next === arr) next = anyMove(arr);
    moves++;
    const v = looks(p, next, 'feel');
    if (isSolved(p, next) || v <= now || rand() < 0.2) {
      arr = next;
      now = v;
    }
  }
  return { solved: isSolved(p, arr), moves };
}

export interface Feel {
  /** Share of tries solved by watching the tilt only (0..1). */
  feel: number;
  /** Share of tries solved with the exact numbers, like Guide (0..1). */
  guide: number;
  /** Share of feel tries with no corrections at all: every Bobble straight to its place. */
  clean: number;
  /** Average moves in the solved feel tries (0 if none). */
  moves: number;
  /** Share of tries the careful player solves before Old Moss would offer help (0..1). */
  careful: number;
  /** The careful player's average moves over every try, unsolved tries counting in full. */
  effort: number;
}

export function feelOf(p: Puzzle, tries = 80, seed = 1): Feel {
  const rand = seeded(seed);
  // The careful player has its own random numbers, so the feel and guide results stay exactly as before.
  const rand2 = seeded(seed * 31 + 7777777);
  const n = p.pieces.length;
  let feel = 0;
  let guide = 0;
  let clean = 0;
  let moves = 0;
  let careful = 0;
  let effort = 0;
  for (let k = 0; k < tries; k++) {
    const a = playOnce(p, 'feel', rand);
    if (a.solved) {
      feel++;
      moves += a.moves;
      if (a.moves === n) clean++;
    }
    if (playOnce(p, 'guide', rand).solved) guide++;
    const c = playCareful(p, rand2);
    if (c.solved) careful++;
    effort += c.moves;
  }
  return {
    feel: feel / tries,
    guide: guide / tries,
    clean: clean / tries,
    moves: feel ? Math.round((moves / feel) * 10) / 10 : 0,
    careful: careful / tries,
    effort: Math.round((effort / tries) * 10) / 10,
  };
}

const hookName = (h: Hook): string => (h.side < 0 ? 'L' : 'R') + h.dist;

/** The mobile's shape, e.g. "3" (one branch, 3 hooks each side) or "3+2@R1" (a little branch hanging right, 1 out). */
export function shapeOf(p: Puzzle): string {
  return p.beams.map((b) => (b.hang ? `${b.reach}@${hookName(b.hang)}` : String(b.reach))).join('+');
}

/** The Bobbles, e.g. "2 5 b3 p4 6t 1t z7@L2": b = balloon, p = parcel, t = twin, z = sleeper and its hook. */
export function piecesOf(p: Puzzle): string {
  const pieces = p.pieces.map((x) => `${x.kind === 'balloon' ? 'b' : x.kind === 'wrapped' ? 'p' : ''}${x.weight}${x.twin !== undefined ? 't' : ''}`);
  const sleepers = p.sleepers.map((s) => `z${s.weight}@${s.hook.beam > 0 ? 'b' + s.hook.beam : ''}${hookName(s.hook)}`);
  return [...pieces, ...sleepers].join(' ');
}

/** The level's pattern without the weights (mirror images count as the same): levels with one pattern feel alike. */
export function patternOf(p: Puzzle): string {
  const subs = p.beams.slice(1).map((b) => `${b.reach}@${b.hang ? b.hang.dist : 0}`).sort();
  const shape = [String(p.beams[0].reach), ...subs].join('+');
  const balloons = p.pieces.filter((x) => x.kind === 'balloon').length;
  const parcels = p.pieces.filter((x) => x.kind === 'wrapped').length;
  const twins = p.pieces.filter((x) => x.twin !== undefined).length / 2;
  const parts = [`${p.pieces.length - balloons} Bobbles`];
  if (balloons) parts.push(`${balloons} balloon`);
  if (parcels) parts.push(`${parcels} parcel`);
  if (twins) parts.push(`${twins} twin pair`);
  if (p.sleepers.length) parts.push(`${p.sleepers.length} sleeper`);
  return `${shape} | ${parts.join(' ')}`;
}
