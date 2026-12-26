/*
 * The named levels of Volume 1: level 1, each world's twist and each world's finale.
 * A twist or finale is written as an idea the computer can check. The level builder
 * (plan.ts) searches for the version with the fewest answers and the strongest catch,
 * and the tests prove the idea holds in every one of its solutions.
 */
import {
  CHAINS, ONE, T, THREES, TWOS, WIDE, freeHooks, sameHook,
  type Arrangement, type BeamSpec, type Puzzle, type Side, type Template,
} from './engine';

export type SpecialKind = 'first' | 'twist' | 'finale';

export interface Special {
  name: string;
  kind: SpecialKind;
  /** The idea in plain words (shown by the tests and the report). */
  idea: string;
  /** Most answers allowed (default: 4 for a finale, 6 for a twist). */
  limit?: number;
  /** Shapes to search. Teaching levels have none: they are hand-made. */
  templates?: Template[];
  /** True when this puzzle carries the idea in every one of its solutions. */
  holds?: (p: Puzzle, sols: Arrangement[]) => boolean;
}

/** A short top branch with a little branch under it: 7 Bobbles fill every hook. */
const SNUG: BeamSpec[][] = [1, 2].flatMap((dist) =>
  ([-1, 1] as Side[]).map((side): BeamSpec[] => [{ reach: 2 }, { reach: 2, hang: { beam: 0, side, dist } }]),
);
/** The same with a wide little branch: all nine Bobbles fill every hook. */
const SNUG_WIDE: BeamSpec[][] = ([-1, 1] as Side[]).map((side): BeamSpec[] => [{ reach: 2 }, { reach: 3, hang: { beam: 0, side, dist: 1 } }]);

/** Index of the lightest or heaviest Bobble (balloons do not count). */
function pick(p: Puzzle, heaviest: boolean): number {
  let best = -1;
  p.pieces.forEach((x, i) => {
    if (x.kind === 'balloon') return;
    if (best < 0 || (heaviest ? x.weight > p.pieces[best].weight : x.weight < p.pieces[best].weight)) best = i;
  });
  return best;
}

const always = (sols: Arrangement[], test: (a: Arrangement) => boolean): boolean => sols.length > 0 && sols.every(test);
const count = (p: Puzzle, kind: 'balloon' | 'wrapped'): number => p.pieces.filter((x) => x.kind === kind).length;
const hasTwins = (p: Puzzle): boolean => p.pieces.some((x) => x.twin !== undefined);

export const SPECIALS: Record<number, Special> = {
  1: { name: 'The First Chime', kind: 'first', idea: 'the very first balance' },
  8: {
    name: 'Small but Mighty',
    kind: 'twist',
    idea: 'a small Bobble (3 or less) must hang on the outermost hook, on the other side from the heaviest',
    templates: [T(ONE(3), 3), T(ONE(3), 4), T(ONE(4), 3), T(ONE(4), 4)],
    holds: (p, sols) => {
      const l = pick(p, false);
      const h = pick(p, true);
      return p.pieces[l].weight <= 3 && always(sols, (a) => a[l]!.dist === p.beams[0].reach && a[l]!.side !== a[h]!.side);
    },
  },
  12: {
    name: 'The First Bloom',
    kind: 'finale',
    idea: "the meadow's hardest puzzle: on the long branch, with 8 answers or fewer",
    limit: 8,
    templates: [T(ONE(4), 5), T(ONE(4), 4)],
    holds: (p) => p.beams[0].reach === 4,
  },
  23: {
    name: 'Little Branch, Big Load',
    kind: 'twist',
    idea: 'the heaviest Bobble must hang on the little branch',
    templates: [T(TWOS, 3), T(TWOS, 4), T(WIDE, 3), T(WIDE, 4)],
    holds: (p, sols) => {
      const h = pick(p, true);
      return always(sols, (a) => a[h]!.beam > 0);
    },
  },
  28: {
    name: 'A Place for Everyone',
    kind: 'finale',
    idea: 'every hook is filled: no spare hooks at all',
    templates: [T(SNUG, 7), T(SNUG_WIDE, 9)],
    holds: (p) => p.pieces.length === freeHooks(p).length,
  },
  39: {
    name: 'Don’t Wake Bumble',
    kind: 'twist',
    idea: 'sleepy Bumble (8) dozes far out, and one Bobble has the same place in every solution',
    templates: [T(ONE(4), 4, { sleepers: 1 }), T(WIDE, 4, { sleepers: 1 }), T(TWOS, 4, { sleepers: 1 }), T(TWOS, 5, { sleepers: 1 })],
    holds: (p, sols) =>
      p.sleepers.some((s) => s.weight === 8 && s.hook.dist >= 2) &&
      sols.length >= 2 &&
      p.pieces.some((_, i) => sols.every((a) => sameHook(a[i], sols[0][i]))),
  },
  44: {
    name: 'Lullaby',
    kind: 'finale',
    idea: 'two sleepers, with 4 answers or fewer',
    templates: [T(CHAINS, 4, { sleepers: 2 }), T(THREES, 4, { sleepers: 2 }), T(WIDE, 4, { sleepers: 2 }), T(TWOS, 4, { sleepers: 2 })],
    holds: (p) => p.sleepers.length === 2,
  },
  57: {
    name: 'Lighter Than Air',
    kind: 'twist',
    idea: 'the balloon must hang on the same side as the heaviest Bobble',
    templates: [T(ONE(4), 3, { balloons: 1 }), T(TWOS, 3, { balloons: 1 }), T(TWOS, 4, { balloons: 1 }), T(WIDE, 4, { balloons: 1 })],
    holds: (p, sols) => {
      if (count(p, 'balloon') !== 1) return false;
      const b = p.pieces.findIndex((x) => x.kind === 'balloon');
      const h = pick(p, true);
      return always(sols, (a) => a[b]!.beam === a[h]!.beam && a[b]!.side === a[h]!.side);
    },
  },
  62: {
    name: 'Up and Away',
    kind: 'finale',
    idea: 'two balloons and a sleeper, with 4 answers or fewer',
    templates: [
      T(TWOS, 4, { balloons: 2, sleepers: 1 }),
      T(THREES, 4, { balloons: 2, sleepers: 1 }),
      T(CHAINS, 4, { balloons: 2, sleepers: 1 }),
      T(WIDE, 4, { balloons: 2, sleepers: 1 }),
    ],
    holds: (p) => count(p, 'balloon') === 2 && p.sleepers.length === 1,
  },
  75: {
    name: 'A Letter from the Sky',
    kind: 'twist',
    idea: 'the parcel is secretly the lightest or the heaviest of all',
    templates: [T(ONE(4), 4, { wrapped: 1 }), T(TWOS, 4, { wrapped: 1 }), T(WIDE, 4, { wrapped: 1 }), T(TWOS, 4, { wrapped: 1, balloons: 1 })],
    holds: (p) => {
      const parcel = p.pieces.find((x) => x.kind === 'wrapped');
      if (!parcel) return false;
      const ws = p.pieces.filter((x) => x.kind !== 'balloon').map((x) => x.weight);
      return parcel.weight === Math.min(...ws) || parcel.weight === Math.max(...ws);
    },
  },
  80: {
    name: 'Special Delivery',
    kind: 'finale',
    idea: 'a parcel, a balloon and a sleeper together, with 4 answers or fewer',
    templates: [
      T(TWOS, 4, { wrapped: 1, balloons: 1, sleepers: 1 }),
      T(THREES, 5, { wrapped: 1, balloons: 1, sleepers: 1 }),
      T(CHAINS, 4, { wrapped: 1, balloons: 1, sleepers: 1 }),
      T(WIDE, 4, { wrapped: 1, balloons: 1, sleepers: 1 }),
    ],
    holds: (p) => count(p, 'wrapped') >= 1 && count(p, 'balloon') >= 1 && p.sleepers.length >= 1,
  },
  94: {
    name: 'Better Together',
    kind: 'twist',
    idea: 'the twins must share a little branch with nobody else',
    templates: [T(TWOS, 4, { twins: 1 }), T(TWOS, 5, { twins: 1 }), T(WIDE, 4, { twins: 1 }), T(THREES, 5, { twins: 1 })],
    holds: (p, sols) => {
      const t = p.pieces.findIndex((x) => x.twin !== undefined);
      if (t < 0) return false;
      const u = p.pieces[t].twin as number;
      return always(sols, (a) => {
        const beam = a[t]!.beam;
        return beam > 0 && a.every((h, i) => i === t || i === u || h!.beam !== beam) && p.sleepers.every((s) => s.hook.beam !== beam);
      });
    },
  },
  100: {
    name: 'When the Garden Sings',
    kind: 'finale',
    idea: 'twins together with at least two earlier ideas, with 4 answers or fewer',
    templates: [
      T(THREES, 5, { twins: 1, balloons: 1, sleepers: 1 }),
      T(CHAINS, 5, { twins: 1, wrapped: 1, balloons: 1 }),
      T(THREES, 5, { twins: 1, wrapped: 1, sleepers: 1 }),
      T(TWOS, 5, { twins: 1, balloons: 1, sleepers: 1 }),
    ],
    holds: (p) => hasTwins(p) && (count(p, 'balloon') > 0 ? 1 : 0) + (count(p, 'wrapped') > 0 ? 1 : 0) + (p.sleepers.length > 0 ? 1 : 0) >= 2,
  },
};

/** The named level at this number, if any. */
export function specialOf(n: number): Special | null {
  return SPECIALS[n] ?? null;
}
