/*
 * Bobbles engine: rules, solver, hints, difficulty and the level list.
 * Pure TypeScript with no screens, so it can be tested on its own.
 *
 * A mobile is a tree of beams. Each beam has hooks at distances 1..reach on
 * the left (side -1) and right (side 1). Every beam except the top one hangs
 * from a hook on an earlier beam. Beams weigh nothing.
 * Push = pull x distance. A beam is level when both sides push the same.
 * A beam must also hang: its total pull must be downwards (above 0).
 */

export type Side = -1 | 1;

export interface Hook {
  beam: number;
  side: Side;
  dist: number;
}

export interface BeamSpec {
  reach: number;
  hang?: Hook;
}

/** plain: normal character. balloon: pulls UP by its weight. wrapped: weight hidden on screen. */
export type Kind = 'plain' | 'balloon' | 'wrapped';

export interface Piece {
  kind: Kind;
  weight: number;
  /** Index of its twin. Twins must hang on the same beam. */
  twin?: number;
}

/** A sleeping character: already hanging, cannot be moved. */
export interface Sleeper {
  hook: Hook;
  weight: number;
}

export interface Puzzle {
  beams: BeamSpec[];
  pieces: Piece[];
  sleepers: Sleeper[];
  ways: number;
  /** Difficulty in bits. -1 means fallback (should never happen). */
  score: number;
}

/** For each piece: the hook it hangs on, or null if still in the tray. */
export type Arrangement = (Hook | null)[];

export interface Forces {
  load: number[];
  torque: number[];
}

export interface Hint {
  item: number;
  hook: Hook;
}

export interface Template {
  /** Possible mobile shapes; one is picked for each candidate. */
  beams: BeamSpec[][];
  plain: number;
  maxWeight: number;
  sleepers: number;
  balloons: number;
  wrapped: number;
  twins: number;
}

export interface World {
  id: string;
  length: number;
  intro: Puzzle[];
  templates: Template[];
}

export const WAYS_CAP = 500;
const MAX_ATTEMPTS = 600;
const ENOUGH = 12;

export function pull(piece: Piece): number {
  return piece.kind === 'balloon' ? -piece.weight : piece.weight;
}

export function hookKey(h: Hook): string {
  return `${h.beam}:${h.side}:${h.dist}`;
}

export function sameHook(a: Hook | null, b: Hook | null): boolean {
  return !!a && !!b && a.beam === b.beam && a.side === b.side && a.dist === b.dist;
}

export function allHooks(p: Pick<Puzzle, 'beams'>): Hook[] {
  const out: Hook[] = [];
  p.beams.forEach((beam, b) => {
    for (const side of [-1, 1] as Side[]) {
      for (let dist = 1; dist <= beam.reach; dist++) out.push({ beam: b, side, dist });
    }
  });
  return out;
}

/** Hooks a player may use: not holding a small beam and not holding a sleeper. */
export function freeHooks(p: Pick<Puzzle, 'beams' | 'sleepers'>): Hook[] {
  const taken = new Set<string>();
  p.beams.forEach((beam) => {
    if (beam.hang) taken.add(hookKey(beam.hang));
  });
  p.sleepers.forEach((s) => taken.add(hookKey(s.hook)));
  return allHooks(p).filter((h) => !taken.has(hookKey(h)));
}

export function emptyArrangement(p: Pick<Puzzle, 'pieces'>): Arrangement {
  return p.pieces.map(() => null);
}

export function forces(p: Puzzle, arr: Arrangement): Forces {
  const load = p.beams.map(() => 0);
  const torque = p.beams.map(() => 0);
  const add = (h: Hook, w: number) => {
    load[h.beam] += w;
    torque[h.beam] += h.side * h.dist * w;
  };
  for (const s of p.sleepers) add(s.hook, s.weight);
  arr.forEach((h, i) => {
    if (h) add(h, pull(p.pieces[i]));
  });
  for (let b = p.beams.length - 1; b > 0; b--) {
    const hang = p.beams[b].hang;
    if (hang) add(hang, load[b]);
  }
  return { load, torque };
}

export function twinsTogether(p: Puzzle, arr: Arrangement): boolean {
  return p.pieces.every((piece, i) => {
    if (piece.twin === undefined) return true;
    const a = arr[i];
    const b = arr[piece.twin];
    return !!a && !!b && a.beam === b.beam;
  });
}

export function isSolved(p: Puzzle, arr: Arrangement): boolean {
  if (arr.length !== p.pieces.length || arr.some((h) => !h)) return false;
  const f = forces(p, arr);
  return f.torque.every((t) => t === 0) && f.load.every((l) => l > 0) && twinsTogether(p, arr);
}

/** Hang a piece. If another piece is on that hook, the two swap places. */
export function place(p: Puzzle, arr: Arrangement, item: number, hook: Hook): Arrangement {
  if (!freeHooks(p).some((h) => sameHook(h, hook))) return arr;
  const next = arr.slice();
  const other = next.findIndex((h, j) => j !== item && sameHook(h, hook));
  if (other >= 0) next[other] = next[item];
  next[item] = hook;
  return next;
}

/** True if a saved arrangement could really happen: right length, only usable hooks, one Bobble per hook. */
export function validArrangement(p: Puzzle, arr: unknown): arr is Arrangement {
  if (!Array.isArray(arr) || arr.length !== p.pieces.length) return false;
  const free = new Set(freeHooks(p).map((h) => hookKey(h)));
  const used = new Set<string>();
  for (const h of arr as unknown[]) {
    if (h === null) continue;
    if (typeof h !== 'object') return false;
    const { beam, side, dist } = h as Partial<Hook>;
    if (typeof beam !== 'number' || (side !== 1 && side !== -1) || typeof dist !== 'number') return false;
    const k = hookKey({ beam, side, dist });
    if (!free.has(k) || used.has(k)) return false;
    used.add(k);
  }
  return true;
}

/** Take a piece back to the tray. */
export function lift(arr: Arrangement, item: number): Arrangement {
  const next = arr.slice();
  next[item] = null;
  return next;
}

function placeOnBeam(pulls: number[], hooks: Hook[], need: number, cap: number): Hook[][] {
  const out: Hook[][] = [];
  if (pulls.length > hooks.length) return out;
  const pick: Hook[] = [];
  const taken = hooks.map(() => false);
  const go = (i: number, sum: number) => {
    if (out.length >= cap) return;
    if (i === pulls.length) {
      if (sum === need) out.push(pick.slice());
      return;
    }
    for (let k = 0; k < hooks.length; k++) {
      if (taken[k]) continue;
      taken[k] = true;
      pick.push(hooks[k]);
      go(i + 1, sum + hooks[k].side * hooks[k].dist * pulls[i]);
      pick.pop();
      taken[k] = false;
    }
  };
  go(0, 0);
  return out;
}

/** Every solved arrangement, up to `cap`. Chooses a beam for each piece, then solves each beam. */
export function solutions(p: Puzzle, cap = WAYS_CAP): Arrangement[] {
  const n = p.pieces.length;
  const count = p.beams.length;
  const pulls = p.pieces.map(pull);
  const free = freeHooks(p);
  const hooksOn = p.beams.map((_, b) => free.filter((h) => h.beam === b));
  const ownLoad = p.beams.map(() => 0);
  const ownTorque = p.beams.map(() => 0);
  for (const s of p.sleepers) {
    ownLoad[s.hook.beam] += s.weight;
    ownTorque[s.hook.beam] += s.hook.side * s.hook.dist * s.weight;
  }
  const owner: number[] = p.pieces.map(() => 0);
  const used = p.beams.map(() => 0);
  const out: Arrangement[] = [];

  const solveSplit = () => {
    const load = ownLoad.slice();
    const torque = ownTorque.slice();
    owner.forEach((b, i) => {
      load[b] += pulls[i];
    });
    for (let b = count - 1; b > 0; b--) {
      const hang = p.beams[b].hang;
      if (!hang) continue;
      if (load[b] <= 0) return;
      load[hang.beam] += load[b];
      torque[hang.beam] += hang.side * hang.dist * load[b];
    }
    if (load[0] <= 0) return;
    const groups = p.beams.map((_, b) => owner.flatMap((o, i) => (o === b ? [i] : [])));
    const ways: Hook[][][] = [];
    for (let b = 0; b < count; b++) {
      const found = placeOnBeam(groups[b].map((i) => pulls[i]), hooksOn[b], -torque[b], cap - out.length);
      if (!found.length) return;
      ways.push(found);
    }
    const arr = emptyArrangement(p);
    const combine = (b: number) => {
      if (out.length >= cap) return;
      if (b === count) {
        out.push(arr.slice());
        return;
      }
      for (const way of ways[b]) {
        groups[b].forEach((item, k) => {
          arr[item] = way[k];
        });
        combine(b + 1);
      }
    };
    combine(0);
  };

  const split = (i: number) => {
    if (out.length >= cap) return;
    if (i === n) {
      solveSplit();
      return;
    }
    const twin = p.pieces[i].twin;
    for (let b = 0; b < count; b++) {
      if (used[b] >= hooksOn[b].length) continue;
      if (twin !== undefined && twin < i && owner[twin] !== b) continue;
      owner[i] = b;
      used[b]++;
      split(i + 1);
      used[b]--;
    }
  };
  split(0);
  return out;
}

/** Points to one piece and its hook, using the answer closest to the player's. Heaviest first. */
export function hint(p: Puzzle, arr: Arrangement): Hint | null {
  if (isSolved(p, arr)) return null;
  let best: Arrangement | null = null;
  let bestScore = -1;
  for (const s of solutions(p)) {
    const score = s.reduce((sum, h, i) => sum + (sameHook(h, arr[i]) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  if (!best) return null;
  let item = -1;
  for (let i = 0; i < best.length; i++) {
    if (!sameHook(best[i], arr[i]) && (item < 0 || p.pieces[i].weight > p.pieces[item].weight)) item = i;
  }
  return item < 0 ? null : { item, hook: best[item] as Hook };
}

/** Difficulty in bits: log2(possible arrangements / correct ones). */
export function scoreOf(p: Pick<Puzzle, 'beams' | 'sleepers' | 'pieces'>, ways: number): number {
  const hooks = freeHooks(p).length;
  let space = 1;
  for (let k = 0; k < p.pieces.length; k++) space *= hooks - k;
  return Math.round(Math.log2(space / Math.max(1, ways)) * 10) / 10;
}

function flip(h: Hook): Hook {
  return { ...h, side: h.side === 1 ? -1 : 1 };
}

type Shape = Pick<Puzzle, 'beams' | 'pieces' | 'sleepers'>;

function rawSignature(p: Shape): string {
  return JSON.stringify([
    p.beams.map((b) => [b.reach, b.hang ? hookKey(b.hang) : '']),
    p.pieces.map((x) => [x.kind, x.weight, x.twin ?? -1]),
    p.sleepers.map((s) => `${hookKey(s.hook)}=${s.weight}`).sort(),
  ]);
}

/** Identifies a puzzle; a mirror image counts as the same puzzle. */
export function signature(p: Shape): string {
  const mirrored: Shape = {
    beams: p.beams.map((b) => (b.hang ? { ...b, hang: flip(b.hang) } : b)),
    pieces: p.pieces,
    sleepers: p.sleepers.map((s) => ({ ...s, hook: flip(s.hook) })),
  };
  const a = rawSignature(p);
  const b = rawSignature(mirrored);
  return a < b ? a : b;
}

/** mulberry32: a small seeded random generator, so a level is the same on every phone. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: T[], rand: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i + 1);
}

/** One Bobble for a hand-made level. */
function bob(weight: number, extra: Partial<Piece> = {}): Piece {
  return { kind: 'plain', weight, ...extra };
}

/** A hand-made teaching level. The solver counts its answers; the tests check that count by brute force. */
function made(beams: BeamSpec[], pieces: Piece[], sleepers: Sleeper[] = []): Puzzle {
  const p: Puzzle = { beams, pieces, sleepers, ways: 0, score: 0 };
  const ways = solutions(p).length;
  return { ...p, ways, score: scoreOf(p, ways) };
}

function fixed(beams: BeamSpec[], weights: number[], ways: number): Puzzle {
  const p: Puzzle = {
    beams,
    pieces: weights.map((weight) => ({ kind: 'plain', weight })),
    sleepers: [],
    ways,
    score: 0,
  };
  return { ...p, score: scoreOf(p, ways) };
}

/** Hand-made teaching levels, with their exact number of answers (mirror images count). */
export const INTRO = {
  /** Level 1: two of the same Bobble. Same weight, same distance. */
  same: fixed([{ reach: 2 }], [3, 3], 4),
  /** Level 2: a light one further out balances a heavy one. */
  distance: fixed([{ reach: 2 }], [2, 4], 2),
  three: fixed([{ reach: 3 }], [1, 2, 3], 2),
  branch: fixed([{ reach: 2 }, { reach: 2, hang: { beam: 0, side: 1, dist: 1 } }], [1, 2, 3], 2),
  /** Willow Boughs 2: the little branch hangs on the other side, further out. */
  branch2: made([{ reach: 2 }, { reach: 2, hang: { beam: 0, side: -1, dist: 2 } }], [bob(1), bob(2), bob(3)]),
  /** Hush Hollow 1: a sleepy 4 far out on the left. The 6 has one right hook. */
  hush1: made([{ reach: 3 }], [bob(6)], [{ hook: { beam: 0, side: -1, dist: 3 }, weight: 4 }]),
  /** Hush Hollow 2: a sleepy 6, balanced by a 3 and a 2. */
  hush2: made([{ reach: 3 }], [bob(3), bob(2)], [{ hook: { beam: 0, side: -1, dist: 2 }, weight: 6 }]),
  /** Breezy Heights 1: the balloon cancels the 4 from the same side. */
  breezy1: made([{ reach: 3 }], [bob(4), bob(2, { kind: 'balloon' })]),
  /** Breezy Heights 2: two Bobbles and a small balloon. */
  breezy2: made([{ reach: 3 }], [bob(5), bob(3), bob(1, { kind: 'balloon' })]),
  /** Postbird Perch 1: a 2 and a parcel (a 6). Watch the tilt. */
  post1: made([{ reach: 3 }], [bob(2), bob(6, { kind: 'wrapped' })]),
  /** Postbird Perch 2: a parcel (a 3) among a 4 and a 1. */
  post2: made([{ reach: 3 }], [bob(4), bob(1), bob(3, { kind: 'wrapped' })]),
  /** Blossom Bridge 1: twins 1 and 2 fit together only on the little branch. */
  twins1: made([{ reach: 2 }, { reach: 2, hang: { beam: 0, side: 1, dist: 1 } }], [bob(1, { twin: 1 }), bob(2, { twin: 0 }), bob(3)]),
  /** Blossom Bridge 2: this time the twins share the top branch, while a 3 and a 6 balance the little one. */
  twins2: made([{ reach: 2 }, { reach: 2, hang: { beam: 0, side: 1, dist: 1 } }], [bob(5, { twin: 1 }), bob(2, { twin: 0 }), bob(3), bob(6)]),
};

const FALLBACK: Puzzle = { ...INTRO.three, score: -1 };

function candidate(t: Template, rand: () => number): Puzzle | null {
  const beams = t.beams[Math.floor(rand() * t.beams.length)];
  const pool = shuffle(range(t.maxWeight), rand);
  const plain = pool.slice(0, t.plain).sort((a, b) => a - b);
  const spare = pool.slice(t.plain);
  const lifts = shuffle(range(4), rand).slice(0, t.balloons).sort((a, b) => a - b);
  const pieces: Piece[] = [
    ...plain.map((weight): Piece => ({ kind: 'plain', weight })),
    ...lifts.map((weight): Piece => ({ kind: 'balloon', weight })),
  ];
  const pairs = shuffle(plain.map((_, i) => i), rand);
  for (let k = 0; k < t.twins; k++) {
    const a = pairs[2 * k];
    const b = pairs[2 * k + 1];
    pieces[a].twin = b;
    pieces[b].twin = a;
  }
  for (const i of shuffle(plain.map((_, i) => i), rand).slice(0, t.wrapped)) pieces[i].kind = 'wrapped';
  const sleepers: Sleeper[] = [];
  for (let k = 0; k < t.sleepers; k++) {
    const free = freeHooks({ beams, sleepers });
    sleepers.push({ hook: free[Math.floor(rand() * free.length)], weight: spare[k] });
  }
  if (freeHooks({ beams, sleepers }).length < pieces.length) return null;
  return { beams, pieces, sleepers, ways: 0, score: 0 };
}

/** Up to ENOUGH solvable, never-seen candidates from one template, each with its difficulty. */
export function collect(t: Template, rand: () => number, avoid?: Set<string>): Puzzle[] {
  const found: Puzzle[] = [];
  const seen = new Set<string>();
  for (let attempt = 0; attempt < MAX_ATTEMPTS && found.length < ENOUGH; attempt++) {
    const c = candidate(t, rand);
    if (!c) continue;
    const sig = signature(c);
    if (seen.has(sig) || avoid?.has(sig)) continue;
    seen.add(sig);
    const sols = solutions(c, WAYS_CAP);
    if (!sols.length || sols.length >= WAYS_CAP) continue;
    found.push({ ...c, ways: sols.length, score: scoreOf(c, sols.length) });
  }
  return found;
}

/** Picks one candidate by difficulty: percentile 0 = easiest found, 1 = hardest found. Null if none. */
export function generate(t: Template, rand: () => number, percentile: number, avoid?: Set<string>): Puzzle | null {
  const found = collect(t, rand, avoid);
  if (!found.length) return null;
  found.sort((a, b) => a.score - b.score);
  return found[Math.round(Math.max(0, Math.min(1, percentile)) * (found.length - 1))];
}

const ONE = (reach: number): BeamSpec[][] => [[{ reach }]];

function two(side: Side, dist: number): BeamSpec[] {
  return [{ reach: 3 }, { reach: 2, hang: { beam: 0, side, dist } }];
}

/** A small beam hanging from any top hook, on either side. */
const TWOS: BeamSpec[][] = [two(1, 1), two(1, 2), two(1, 3), two(-1, 1), two(-1, 2), two(-1, 3)];

/** Two small beams. Only layouts where the small beams never touch. */
const THREES: BeamSpec[][] = [
  [{ reach: 3 }, { reach: 2, hang: { beam: 0, side: -1, dist: 2 } }, { reach: 2, hang: { beam: 0, side: 1, dist: 3 } }],
  [{ reach: 3 }, { reach: 2, hang: { beam: 0, side: -1, dist: 3 } }, { reach: 2, hang: { beam: 0, side: 1, dist: 2 } }],
];

function T(beams: BeamSpec[][], plain: number, extra: Partial<Template> = {}): Template {
  return { beams, plain, maxWeight: 9, sleepers: 0, balloons: 0, wrapped: 0, twins: 0, ...extra };
}

/** The six worlds. Each introduces exactly one new idea. */
export const WORLDS: World[] = [
  {
    id: 'meadow',
    length: 20,
    intro: [INTRO.same, INTRO.distance, INTRO.three],
    templates: [T(ONE(3), 3), T(ONE(3), 4), T(ONE(4), 4), T(ONE(4), 5)],
  },
  {
    id: 'branches',
    length: 25,
    intro: [INTRO.branch, INTRO.branch2],
    templates: [T(TWOS, 3), T(TWOS, 4), T(TWOS, 5), T(THREES, 5), T(THREES, 6)],
  },
  {
    id: 'sleepers',
    length: 25,
    intro: [INTRO.hush1, INTRO.hush2],
    templates: [
      T(ONE(3), 3, { sleepers: 1 }),
      T(ONE(4), 4, { sleepers: 1 }),
      T(TWOS, 4, { sleepers: 1 }),
      T(TWOS, 4, { sleepers: 2 }),
      T(TWOS, 5, { sleepers: 1 }),
      T(THREES, 5, { sleepers: 1 }),
    ],
  },
  {
    id: 'balloons',
    length: 30,
    intro: [INTRO.breezy1, INTRO.breezy2],
    templates: [
      T(ONE(2), 2, { balloons: 1 }),
      T(ONE(3), 3, { balloons: 1 }),
      T(ONE(4), 4, { balloons: 1 }),
      T(TWOS, 4, { balloons: 1 }),
      T(TWOS, 4, { balloons: 2 }),
      T(THREES, 5, { balloons: 1 }),
    ],
  },
  {
    id: 'wrapped',
    length: 30,
    intro: [INTRO.post1, INTRO.post2],
    templates: [
      T(ONE(3), 3, { wrapped: 1 }),
      T(ONE(4), 4, { wrapped: 1 }),
      T(TWOS, 4, { wrapped: 1 }),
      T(TWOS, 4, { wrapped: 1, balloons: 1 }),
      T(THREES, 5, { wrapped: 1, sleepers: 1 }),
      T(THREES, 6, { wrapped: 1 }),
    ],
  },
  {
    id: 'twins',
    length: 30,
    intro: [INTRO.twins1, INTRO.twins2],
    templates: [
      T(TWOS, 3, { twins: 1 }),
      T(TWOS, 4, { twins: 1 }),
      T(TWOS, 5, { twins: 1 }),
      T(THREES, 5, { twins: 1 }),
      T(THREES, 5, { twins: 1, balloons: 1 }),
      T(THREES, 6, { twins: 2 }),
    ],
  },
];

/** Number of planned levels (160). Everything after is Starlit Sky. */
export const CAMPAIGN = WORLDS.reduce((sum, w) => sum + w.length, 0);

/** Which world a level belongs to. world === WORLDS.length means Starlit Sky. */
export function levelInfo(n: number): { world: number; index: number } {
  let k = n - 1;
  for (let w = 0; w < WORLDS.length; w++) {
    if (k < WORLDS[w].length) return { world: w, index: k };
    k -= WORLDS[w].length;
  }
  return { world: WORLDS.length, index: k };
}

/**
 * The planned difficulty of each world, in bits: where it starts and where it
 * ends before the finale. Each new idea starts below the previous world's end.
 */
const PLAN: { lo: number; hi: number }[] = [
  { lo: 4, hi: 6.5 },
  { lo: 7, hi: 13 },
  { lo: 7, hi: 13.5 },
  { lo: 6, hi: 14 },
  { lo: 7, hi: 14.5 },
  { lo: 8, hi: 15.5 },
];
const ENDLESS = { lo: 11, hi: 16 };

/**
 * The target difficulty of level n: a rising sawtooth. Every 5th level is a
 * big one, the level after it is a breather, and each world ends with a finale.
 */
export function targetScore(n: number): number {
  const { world, index } = levelInfo(n);
  if (world >= WORLDS.length) {
    const wave = [0, 0.8, 1.6, 2.4, 3.6][index % 5];
    const drift = Math.min(1, index / 100) * (ENDLESS.hi - ENDLESS.lo - 3.6);
    return ENDLESS.lo + drift + wave;
  }
  const w = WORLDS[world];
  const { lo, hi } = PLAN[world];
  const q = Math.max(0, index - w.intro.length) / Math.max(1, w.length - w.intro.length - 1);
  const base = lo + (hi - lo) * q;
  if (index === w.length - 1) return hi + 1.5;
  if ((index + 1) % 5 === 0) return base + 1.5;
  if (index > 0 && index % 5 === 0) return base - 1.5;
  return base;
}

/**
 * Builds level n: makes candidates from the shapes that suit this point in the
 * world, then keeps the one closest to the target difficulty.
 * `avoid` holds signatures that must not be repeated.
 */
export function buildLevel(n: number, avoid?: Set<string>, recent: number[] = []): Puzzle {
  const { world, index } = levelInfo(n);
  const rand = seeded(n * 7919 + 101);
  const target = targetScore(n);
  let templates: Template[];
  if (world < WORLDS.length) {
    const w = WORLDS[world];
    if (index < w.intro.length) return w.intro[index];
    const last = w.templates.length - 1;
    const q = (index - w.intro.length) / Math.max(1, w.length - w.intro.length - 1);
    const top = index === w.length - 1 ? last : Math.min(last, Math.round(q * last) + 1);
    templates = w.templates.slice(Math.max(0, top - 3), top + 1);
  } else {
    const pool = WORLDS.flatMap((w) => w.templates.slice(-2));
    const s = Math.floor(rand() * pool.length);
    templates = [pool[s], pool[(s + 3) % pool.length]];
  }
  // Closest to the target, preferring a difficulty different from the last few levels.
  const cost = (p: Puzzle) => Math.abs(p.score - target) + 0.9 * recent.filter((x) => x === p.score).length;
  let best: Puzzle | null = null;
  for (const t of templates) {
    for (const p of collect(t, rand, avoid)) {
      if (!best || cost(p) < cost(best)) best = p;
    }
  }
  if (best) return best;
  for (const t of world < WORLDS.length ? WORLDS[world].templates : templates) {
    const p = generate(t, rand, 0.5, avoid);
    if (p) return p;
  }
  return FALLBACK;
}

/** All 160 planned levels, in order, with no puzzle ever repeated. */
export function buildCampaign(): Puzzle[] {
  const used = new Set<string>();
  const out: Puzzle[] = [];
  const recent: number[] = [];
  for (let n = 1; n <= CAMPAIGN; n++) {
    const p = buildLevel(n, used, recent);
    used.add(signature(p));
    out.push(p);
    recent.push(p.score);
    if (recent.length > 3) recent.shift();
  }
  return out;
}

const levelCache = new Map<number, Puzzle>();

/** Builds (and remembers) any level. The app uses the saved list for 1–160. */
export function makeLevel(n: number, avoid?: Set<string>): Puzzle {
  let p = levelCache.get(n);
  if (!p) {
    p = buildLevel(n, avoid);
    levelCache.set(n, p);
  }
  return p;
}
