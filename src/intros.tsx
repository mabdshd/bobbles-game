import { Character, type Body, type Mood } from './Character';
import { radius } from './layout';

export interface Intro {
  id: string;
  title: string;
  text: string;
  cast: { weight: number; kind: Body; mood: Mood; twin?: boolean }[];
}

/** Shown once, at the first level of each world. */
const INTROS: Record<number, Intro> = {
  1: {
    id: 'welcome',
    title: 'Welcome to Bobbles!',
    text: 'Hang every friend on a hook and make the beam level. Friends further from the middle push harder.',
    cast: [
      { weight: 2, kind: 'plain', mood: 'joy' },
      { weight: 5, kind: 'plain', mood: 'calm' },
      { weight: 8, kind: 'plain', mood: 'joy' },
    ],
  },
  21: {
    id: 'branches',
    title: 'Little beams!',
    text: 'A small beam hangs from the big one. It pushes like one friend as heavy as everyone on it. Make every beam level.',
    cast: [
      { weight: 1, kind: 'plain', mood: 'joy' },
      { weight: 3, kind: 'plain', mood: 'calm' },
      { weight: 4, kind: 'plain', mood: 'joy' },
    ],
  },
  46: {
    id: 'sleepers',
    title: 'Shh… Sleepers!',
    text: 'Sleepers are already hanging and won’t move. Build your balance around them.',
    cast: [
      { weight: 4, kind: 'sleeper', mood: 'asleep' },
      { weight: 7, kind: 'sleeper', mood: 'asleep' },
    ],
  },
  71: {
    id: 'balloons',
    title: 'Meet the Floaties!',
    text: 'Floaties pull UP instead of down. A Floaty marked ↑2 cancels a friend weighing 2 at the same distance.',
    cast: [
      { weight: 2, kind: 'balloon', mood: 'joy' },
      { weight: 3, kind: 'balloon', mood: 'calm' },
    ],
  },
  101: {
    id: 'wrapped',
    title: 'Mystery parcels!',
    text: 'You can’t see what a parcel weighs. Hang it and watch the beam tilt to work it out.',
    cast: [
      { weight: 5, kind: 'wrapped', mood: 'curious' },
      { weight: 3, kind: 'wrapped', mood: 'calm' },
    ],
  },
  131: {
    id: 'twins',
    title: 'Twins!',
    text: 'Twins hold hands (look for the heart), so they must hang on the same beam.',
    cast: [
      { weight: 3, kind: 'plain', mood: 'joy', twin: true },
      { weight: 3, kind: 'plain', mood: 'joy', twin: true },
    ],
  },
  161: {
    id: 'endless',
    title: 'Endless Sky',
    text: 'You’ve met everyone! From here, the puzzles mix everything and never end.',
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

/** The friends who cheer when you earn a new title. */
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

/** Friends shown on the story card. */
export const STORY: Intro = {
  id: 'story',
  title: '',
  text: '',
  cast: [
    { weight: 2, kind: 'plain', mood: 'hopeful' },
    { weight: 6, kind: 'plain', mood: 'curious' },
    { weight: 3, kind: 'plain', mood: 'hopeful' },
  ],
};
