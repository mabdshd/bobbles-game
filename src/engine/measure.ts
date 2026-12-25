/*
 * Level measures for designing the campaign. Used by scripts/level-report.mjs, not by the game.
 *
 * The "feel player" plays like a person who watches the branches but never plans ahead:
 * it hangs the Bobbles one by one wherever things look most level, then keeps making
 * whichever single move looks best. When nothing looks better, it tries something at random.
 * It gets (2 x Bobbles) + 4 corrections: the point where Old Moss would offer help.
 *
 * "feel" sees only how far each branch tips (the game without Guide).
 * "guide" sees the exact numbers (the game with Guide on).
 */
import { forces, freeHooks, isSolved, sameHook, seeded, type Arrangement, type Hook, type Puzzle } from './engine';

export type Sight = 'feel' | 'guide';

// The same tilt as the game (tiltOf in Play.tsx). Keep these in step.
const MAX_ANGLE = 0.28;
const MIN_ANGLE = 0.03;
const SOFT = 12;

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

export interface Feel {
  /** Share of tries solved by watching the tilt only (0..1). */
  feel: number;
  /** Share of tries solved with the exact numbers, like Guide (0..1). */
  guide: number;
  /** Share of feel tries with no corrections at all: every Bobble straight to its place. */
  clean: number;
  /** Average moves in the solved feel tries (0 if none). */
  moves: number;
}

export function feelOf(p: Puzzle, tries = 80, seed = 1): Feel {
  const rand = seeded(seed);
  const n = p.pieces.length;
  let feel = 0;
  let guide = 0;
  let clean = 0;
  let moves = 0;
  for (let k = 0; k < tries; k++) {
    const a = playOnce(p, 'feel', rand);
    if (a.solved) {
      feel++;
      moves += a.moves;
      if (a.moves === n) clean++;
    }
    if (playOnce(p, 'guide', rand).solved) guide++;
  }
  return { feel: feel / tries, guide: guide / tries, clean: clean / tries, moves: feel ? Math.round((moves / feel) * 10) / 10 : 0 };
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
