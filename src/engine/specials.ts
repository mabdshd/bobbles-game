/*
 * The named levels of Volume 1: level 1, each world's twist and each world's finale.
 * A twist or finale is written as an idea the computer can check, and the tests prove the idea holds in every one of
 * its solutions. 11C: a twist is kept for its idea, not made as hard as possible (the builder no longer looks for the
 * strongest catch), finales celebrate familiar ideas, and no named level asks for more than 5 Bobbles.
 */
import { ONE, SMALL, T, TWOS, WIDE, sameHook, type Arrangement, type Puzzle, type Template } from './engine';

export type SpecialKind = 'first' | 'twist' | 'finale';

export interface Special {
  name: string;
  kind: SpecialKind;
  /** The idea in plain words (shown by the tests and the report). */
  idea: string;
  /** Most answers allowed. */
  limit?: number;
  /** Shapes to search. Teaching levels have none: they are hand-made. */
  templates?: Template[];
  /** True when this puzzle carries the idea in every one of its solutions. */
  holds?: (p: Puzzle, sols: Arrangement[]) => boolean;
}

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
    limit: 6,
    templates: [T(ONE(3), 3)],
    holds: (p, sols) => {
      const l = pick(p, false);
      const h = pick(p, true);
      return p.pieces[l].weight <= 3 && always(sols, (a) => a[l]!.dist === p.beams[0].reach && a[l]!.side !== a[h]!.side);
    },
  },
  12: {
    name: 'The First Bloom',
    kind: 'finale',
    idea: "the meadow's celebration: four Bobbles on the long branch",
    limit: 24,
    templates: [T(ONE(4), 4)],
    holds: (p) => p.beams.length === 1 && p.beams[0].reach === 4,
  },
  23: {
    name: 'Little Branch, Big Load',
    kind: 'twist',
    idea: 'the heaviest Bobble must hang on the little branch',
    limit: 8,
    templates: [T(SMALL, 3), T(TWOS, 3), T(WIDE, 3)],
    holds: (p, sols) => {
      const h = pick(p, true);
      return always(sols, (a) => a[h]!.beam > 0);
    },
  },
  28: {
    name: 'The Willow Sings',
    kind: 'finale',
    idea: 'at least two Bobbles share the little branch in every answer, to celebrate the grove',
    limit: 12,
    templates: [T(WIDE, 4), T(TWOS, 4), T(SMALL, 4)],
    holds: (p, sols) => always(sols, (a) => a.filter((h) => !!h && h.beam > 0).length >= 2),
  },
  39: {
    name: 'Don’t Wake Bumble',
    kind: 'twist',
    idea: 'sleepy Bumble (8) dozes far out, and one Bobble has the same place in every solution',
    limit: 8,
    templates: [T(ONE(4), 3, { sleepers: 1 }), T(ONE(3), 3, { sleepers: 1 }), T(TWOS, 3, { sleepers: 1 })],
    holds: (p, sols) =>
      p.sleepers.some((s) => s.weight === 8 && s.hook.dist >= 2) &&
      sols.length >= 2 &&
      p.pieces.some((_, i) => sols.every((a) => sameHook(a[i], sols[0][i]))),
  },
  44: {
    name: 'Lullaby',
    kind: 'finale',
    idea: 'two sleepers to build around',
    limit: 12,
    templates: [T(ONE(4), 3, { sleepers: 2 }), T(TWOS, 3, { sleepers: 2 }), T(TWOS, 4, { sleepers: 2 })],
    holds: (p) => p.sleepers.length === 2,
  },
  57: {
    name: 'Lighter Than Air',
    kind: 'twist',
    idea: 'the balloon must hang on the same side as the heaviest Bobble',
    limit: 8,
    templates: [T(ONE(3), 2, { balloons: 1 }), T(ONE(4), 3, { balloons: 1 }), T(TWOS, 3, { balloons: 1 })],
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
    idea: 'a balloon and a sleeper together, on one long branch',
    limit: 12,
    templates: [T(ONE(4), 3, { balloons: 1, sleepers: 1 }), T(ONE(3), 3, { balloons: 1, sleepers: 1 })],
    holds: (p) => count(p, 'balloon') >= 1 && p.sleepers.length === 1,
  },
  75: {
    name: 'A Letter from the Sky',
    kind: 'twist',
    idea: 'the parcel is secretly the lightest or the heaviest of all',
    limit: 8,
    templates: [T(ONE(3), 3, { wrapped: 1 }), T(ONE(4), 3, { wrapped: 1 }), T(TWOS, 3, { wrapped: 1 })],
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
    idea: 'a parcel, a balloon and a sleeper together',
    limit: 12,
    templates: [T(ONE(4), 3, { wrapped: 1, balloons: 1, sleepers: 1 }), T(TWOS, 3, { wrapped: 1, balloons: 1, sleepers: 1 })],
    holds: (p) => count(p, 'wrapped') >= 1 && count(p, 'balloon') >= 1 && p.sleepers.length >= 1,
  },
  94: {
    name: 'Better Together',
    kind: 'twist',
    idea: 'the twins must share a little branch with nobody else',
    limit: 8,
    templates: [T(SMALL, 3, { twins: 1 }), T(SMALL, 4, { twins: 1 }), T(TWOS, 3, { twins: 1 }), T(TWOS, 4, { twins: 1 })],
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
    idea: 'twins together with two earlier ideas',
    limit: 12,
    templates: [
      T(SMALL, 3, { twins: 1, balloons: 1, sleepers: 1 }),
      T(TWOS, 3, { twins: 1, balloons: 1, sleepers: 1 }),
      T(WIDE, 3, { twins: 1, wrapped: 1, balloons: 1 }),
      T(TWOS, 4, { twins: 1, balloons: 1, sleepers: 1 }),
    ],
    holds: (p) => hasTwins(p) && (count(p, 'balloon') > 0 ? 1 : 0) + (count(p, 'wrapped') > 0 ? 1 : 0) + (p.sleepers.length > 0 ? 1 : 0) >= 2,
  },
};

/** The named level at this number, if any. */
export function specialOf(n: number): Special | null {
  return SPECIALS[n] ?? null;
}
