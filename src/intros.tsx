import { Character, type Body, type Mood } from './Character';
import { radius } from './layout';
import { STARLIT } from './engine/engine';

export interface Intro {
  id: string;
  title: string;
  text: string;
  cast: { weight: number; kind: Body; mood: Mood; twin?: boolean }[];
}

/** Shown once, at the first level of each grove. */
const INTROS: Record<number, Intro> = {
  1: {
    id: 'welcome',
    title: 'Dewdrop Meadow',
    text: 'Hang every Bobble and make the branch hang still. Bobbles further from the middle push harder.',
    cast: [
      { weight: 2, kind: 'plain', mood: 'joy' },
      { weight: 5, kind: 'plain', mood: 'calm' },
      { weight: 8, kind: 'plain', mood: 'joy' },
    ],
  },
  13: {
    id: 'branches',
    title: 'Willow Boughs',
    text: 'Now mobiles hang from mobiles. A little branch pushes like one Bobble as heavy as everyone on it. Make every branch hang still. Old Moss’s tip: tap Guide to see how hard each side pushes.',
    cast: [
      { weight: 1, kind: 'plain', mood: 'joy' },
      { weight: 3, kind: 'plain', mood: 'calm' },
      { weight: 4, kind: 'plain', mood: 'joy' },
    ],
  },
  29: {
    id: 'sleepers',
    title: 'Hush Hollow',
    text: 'Shh… Sleepyheads are fast asleep and can’t be moved. Build your balance around them.',
    cast: [
      { weight: 4, kind: 'sleeper', mood: 'asleep' },
      { weight: 7, kind: 'sleeper', mood: 'asleep' },
    ],
  },
  45: {
    id: 'balloons',
    title: 'Breezy Heights',
    text: 'Balloons pull UP instead of down. A balloon cancels some of the pull of the Bobbles on its own side.',
    cast: [
      { weight: 2, kind: 'balloon', mood: 'joy' },
      { weight: 3, kind: 'balloon', mood: 'calm' },
    ],
  },
  63: {
    id: 'wrapped',
    title: 'Postbird Perch',
    text: 'Surprise parcels! You can’t see what a parcel weighs. Hang it and watch the branch tilt to work it out.',
    cast: [
      { weight: 5, kind: 'wrapped', mood: 'curious' },
      { weight: 3, kind: 'wrapped', mood: 'calm' },
    ],
  },
  81: {
    id: 'twins',
    title: 'Blossom Bridge',
    text: 'Twins always hold hands, so they must share a branch. Look for the matching heart or flower.',
    cast: [
      { weight: 3, kind: 'plain', mood: 'joy', twin: true },
      { weight: 3, kind: 'plain', mood: 'joy', twin: true },
    ],
  },
  [STARLIT + 1]: {
    id: 'endless',
    title: 'Starlit Sky',
    text: 'Every grove is singing! From here the puzzles mix everything and never end. Play as long as you like.',
    cast: [
      { weight: 1, kind: 'plain', mood: 'joy' },
      { weight: 2, kind: 'balloon', mood: 'joy' },
      { weight: 9, kind: 'plain', mood: 'joy' },
    ],
  },
};

export function introFor(level: number): Intro | null {
  return INTROS[level] ?? null;
}

/** Every grove card the player has reached so far, in order (for How to play). */
export function introsUpTo(level: number): Intro[] {
  return Object.keys(INTROS)
    .map(Number)
    .filter((n) => n <= level)
    .sort((a, b) => a - b)
    .map((n) => INTROS[n]);
}

export function IntroArt({ intro }: { intro: Intro }) {
  const n = intro.cast.length;
  return (
    <svg className="intro-art" viewBox="-130 -50 260 100" aria-hidden="true">
      {intro.cast.map((c, k) => (
        <Character
          key={k}
          x={(k - (n - 1) / 2) * 70}
          y={c.kind === 'balloon' ? -4 : 4}
          r={radius(c.weight)}
          weight={c.weight}
          kind={c.kind}
          mood={c.mood}
          twin={c.twin}
        />
      ))}
    </svg>
  );
}

/** The Bobbles who cheer when you earn a new title. */
export const CHEER: Intro = {
  id: 'cheer',
  title: '',
  text: '',
  cast: [
    { weight: 4, kind: 'plain', mood: 'joy' },
    { weight: 1, kind: 'plain', mood: 'joy' },
    { weight: 7, kind: 'plain', mood: 'joy' },
  ],
};

/** Bobbles shown on the story card. */
export const STORY: Intro = {
  id: 'story',
  title: '',
  text: '',
  cast: [
    { weight: 2, kind: 'plain', mood: 'joy' },
    { weight: 6, kind: 'plain', mood: 'hopeful' },
    { weight: 3, kind: 'plain', mood: 'joy' },
  ],
};
