import { useEffect, useRef, type KeyboardEvent } from 'react';
import { CAMPAIGN, STARLIT, WORLDS } from './engine/engine';
import { LEVELS } from './levels';
import type { LevelRecord, Save } from './progress';
import { Sun } from './scenes';

/** The six groves of the Hanging Garden, from the bottom (dawn) to the top (sunset). */
export const WORLD_TITLES = ['Dewdrop Meadow', 'Willow Boughs', 'Hush Hollow', 'Breezy Heights', 'Postbird Perch', 'Blossom Bridge'];

export type TimeOfDay = 'morning' | 'day' | 'evening' | 'night';

/** The sky follows the phone's clock. */
export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'evening';
  return 'night';
}

/** The heaviest Bobble of a level decides which character represents it. */
export function heaviest(n: number): number {
  const p = LEVELS[n - 1];
  const ws = p ? p.pieces.filter((x) => x.kind !== 'balloon').map((x) => x.weight) : [];
  return ws.length ? Math.max(...ws) : 5;
}

const SKIES: Record<TimeOfDay, [string, string]> = {
  morning: ['#F8DFC8', '#EEF5EC'],
  day: ['#BFE0F5', '#EEF7EE'],
  evening: ['#F2C3A0', '#F7E5D3'],
  night: ['#26304F', '#4C5880'],
};

const ART = '/art/fluent/';
const A = {
  rock: 'rock_3d.png',
  seed: 'seedling_3d.png',
  herb: 'herb_3d.png',
  tulip: 'tulip_3d.png',
  flower: 'blossom_3d.png',
  pink: 'cherry_blossom_3d.png',
  tree: 'deciduous_tree_color.svg',
  bee: 'honeybee_3d.png',
  leaf: 'leaf_fluttering_in_wind_3d.png',
  drop: 'droplet_3d.png',
  cloud: 'cloud_3d.png',
  sun: 'sun_3d.png',
};

const STARS = [[8, 12], [22, 30], [40, 8], [62, 22], [80, 10], [90, 34], [14, 50], [70, 46], [34, 62], [86, 70]];

/**
 * The sky's own clouds (9E): they live on a layer behind the islands, drift slowly and scroll at
 * 30% of the garden's speed (parallax), so the sky feels deep instead of glued to the islands.
 * top: px from the top of the sky; off: px past the screen edge; w: width; o: opacity; s: drift seconds.
 */
const SKY_CLOUDS: { top: number; side: 'l' | 'r'; off: number; w: number; o: number; s: number }[] = [
  { top: 150, side: 'l', off: -26, w: 96, o: 0.95, s: 38 },
  { top: 340, side: 'r', off: -34, w: 124, o: 0.9, s: 46 },
  { top: 570, side: 'l', off: -44, w: 112, o: 0.85, s: 52 },
  { top: 790, side: 'r', off: -18, w: 82, o: 0.75, s: 34 },
  { top: 1010, side: 'l', off: -16, w: 90, o: 0.9, s: 42 },
  { top: 1230, side: 'r', off: -38, w: 118, o: 0.9, s: 50 },
  { top: 1470, side: 'l', off: -30, w: 104, o: 0.85, s: 44 },
  { top: 1700, side: 'r', off: -22, w: 92, o: 0.8, s: 40 },
  { top: 1940, side: 'l', off: -20, w: 84, o: 0.8, s: 36 },
  { top: 2170, side: 'r', off: -30, w: 106, o: 0.9, s: 48 },
];
const PARALLAX = 0.3;

/** x = centre in % of the grove, y = height above the grass in px, w = width in px. */
export interface Item {
  src: string;
  x: number;
  w: number;
  y?: number;
  z?: number;
  cls?: string;
  delay?: number;
}

/** 0 bare, 1 sprouts, 2 young plants, 3 a tree, 4 full bloom with its resident. */
function untilGrowth(solved: number, len: number): number {
  const steps = [1, Math.ceil(len * 0.3), Math.ceil(len * 0.6), len];
  const next = steps.find((s) => s > solved);
  return next === undefined ? 0 : next - solved;
}

/** The one goal players see: how many more levels until this grove grows. */
export function growthText(solved: number, len: number): string {
  const left = untilGrowth(solved, len);
  if (left === 0) return 'In full bloom';
  return left === 1 ? 'Grows after 1 more level' : 'Grows after ' + left + ' more levels';
}

export function stageOf(solved: number, len: number): number {
  if (solved >= len) return 4;
  const f = solved / len;
  if (f >= 0.6) return 3;
  if (f >= 0.3) return 2;
  return solved > 0 ? 1 : 0;
}

interface Kit {
  small: string;
  mid: [string, string];
  tree: string;
  tint?: string;
  flower: string;
  crown?: string;
  ground: string;
  residents: Item[];
}

/** Each grove's own plants, and who moves in when it reaches 100%. */
const KITS: Kit[] = [
  {
    small: A.seed, mid: [A.herb, A.tulip], tree: A.tree, flower: A.flower, crown: A.pink, ground: A.pink,
    residents: [{ src: A.bee, x: 78, w: 30, y: 84, z: 4, cls: 'buzz' }],
  },
  {
    small: A.seed, mid: ['four_leaf_clover_3d.png', A.herb], tree: A.tree, flower: A.herb, ground: 'four_leaf_clover_3d.png',
    residents: [
      { src: 'bird_3d.png', x: 64, w: 30, y: 112, z: 4, cls: 'hop' },
      { src: 'bird_3d.png', x: 22, w: 22, y: 30, z: 4, cls: 'hop' },
    ],
  },
  {
    small: 'mushroom_3d.png', mid: ['mushroom_3d.png', A.herb], tree: 'evergreen_tree_color.svg', flower: 'mushroom_3d.png', ground: 'mushroom_3d.png',
    residents: [{ src: 'owl_3d.png', x: 52, w: 34, y: 64, z: 4, cls: 'doze' }],
  },
  {
    small: A.seed, mid: ['sunflower_3d.png', A.tulip], tree: A.tree, flower: 'sunflower_3d.png', ground: 'sunflower_3d.png',
    residents: [
      { src: 'rainbow_3d.png', x: 30, w: 100, y: 4, z: 0 },
      { src: 'balloon_3d.png', x: 84, w: 26, y: 96, z: 4, cls: 'float' },
      { src: 'kite_3d.png', x: 16, w: 28, y: 120, z: 4, cls: 'float' },
    ],
  },
  {
    small: A.seed, mid: ['maple_leaf_3d.png', 'mushroom_3d.png'], tree: A.tree, tint: 'tint-autumn', flower: 'fallen_leaf_3d.png',
    crown: 'maple_leaf_3d.png', ground: 'fallen_leaf_3d.png',
    residents: [
      { src: 'nest_with_eggs_3d.png', x: 58, w: 34, y: 84, z: 4 },
      { src: 'hatching_chick_3d.png', x: 84, w: 26, y: 2, z: 4, cls: 'hop' },
    ],
  },
  {
    small: A.seed, mid: ['hibiscus_3d.png', 'rose_3d.png'], tree: A.tree, tint: 'tint-pink', flower: 'hibiscus_3d.png', crown: A.pink, ground: A.pink,
    residents: [
      { src: 'butterfly_3d.png', x: 76, w: 28, y: 96, z: 4, cls: 'flutter' },
      { src: 'butterfly_3d.png', x: 24, w: 22, y: 70, z: 4, cls: 'flutter' },
    ],
  },
];

export function plantsFor(stage: number, blooms: number, world = 0): Item[] {
  const k = KITS[Math.max(0, Math.min(KITS.length - 1, world))];
  if (stage < 0) return [{ src: A.rock, x: 50, w: 30 }];
  let items: Item[];
  if (stage === 0) {
    items = [
      { src: A.rock, x: 24, w: 28 },
      { src: k.small, x: 46, w: 32 },
      { src: k.small, x: 66, w: 24 },
    ];
  } else if (stage === 1) {
    items = [
      { src: A.rock, x: 20, w: 28 },
      { src: k.small, x: 42, w: 36 },
      { src: k.small, x: 63, w: 28 },
      { src: A.drop, x: 78, w: 16, y: 46, cls: 'float' },
    ];
  } else if (stage === 2) {
    items = [
      { src: A.rock, x: 13, w: 26 },
      { src: k.mid[0], x: 30, w: 44, cls: 'sway' },
      { src: k.mid[1], x: 50, w: 36, cls: 'sway' },
      { src: k.small, x: 67, w: 30 },
      { src: k.mid[1], x: 83, w: 30, cls: 'sway' },
    ];
  } else {
    items = [
      { src: k.tree, x: 50, w: 120, z: 1, delay: 0, cls: 'sway slow' + (k.tint ? ' ' + k.tint : '') },
      ...(k.tint ? [{ src: k.tree, x: 50, w: 120, z: 1, delay: 0, cls: 'sway slow trunk' }] : []),
      { src: k.mid[0], x: 17, w: 38, z: 2, cls: 'sway' },
      { src: k.mid[1], x: 30, w: 30, z: 2, cls: 'sway' },
      { src: k.mid[1], x: 75, w: 32, z: 2, cls: 'sway' },
      { src: k.flower, x: 87, w: 26, z: 2 },
      { src: A.leaf, x: 72, w: 22, y: 100, z: 3, cls: 'drift' },
    ];
  }
  if (stage === 4) {
    if (k.crown) {
      items.push(
        { src: k.crown, x: 40, w: 22, y: 72, z: 2 },
        { src: k.crown, x: 60, w: 20, y: 92, z: 2 },
        { src: k.crown, x: 50, w: 18, y: 108, z: 2 },
        { src: k.crown, x: 63, w: 18, y: 62, z: 2 },
      );
    }
    items.push(...k.residents);
  }
  const spots = [9, 24, 62, 92, 40];
  for (let i = 0; i < blooms; i++) items.push({ src: k.ground, x: spots[i], w: 16, y: 2, z: 3 });
  return items;
}

export function Plants({ items, className = '', scale = 1.4 }: { items: Item[]; className?: string; scale?: number }) {
  return (
    <div className={`plants ${className}`}>
      {items.map((it, k) => (
        <img
          key={k}
          className={`plant ${it.cls ?? ''}`}
          src={ART + it.src}
          alt=""
          draggable={false}
          style={{
            left: `${it.x}%`,
            bottom: (it.y ?? 0) * scale,
            width: it.w * scale,
            marginLeft: (-it.w * scale) / 2,
            zIndex: it.z ?? 1,
            animationDelay: (it.delay ?? (k * 0.37) % 2) + 's',
          }}
        />
      ))}
    </div>
  );
}

export function Island() {
  return (
    <div className="island">
      <div className="island-top" />
      <div className="island-earth" />
    </div>
  );
}

interface Props {
  tod: TimeOfDay;
  save: Save;
  onBranch: (world: number) => void;
  onLocked: (start: number) => void;
  onOpen: (n: number) => void;
  /** Reduce motion: the sky stays still. */
  still?: boolean;
}

/** Add ?preview to the address to see every growth stage at once. */
const PREVIEW = [4, 3, 2, 1, 0, -1];

export function Home({ tod, save, onBranch, onLocked, onOpen, still = false }: Props) {
  const [top, bottom] = SKIES[tod];
  const night = tod === 'night';
  const preview = new URLSearchParams(window.location.search).has('preview');
  const bloomAll = new URLSearchParams(window.location.search).get('preview') === 'bloom';

  let first = 1;
  const groves = WORLDS.map((w, wi) => {
    const start = first;
    first += w.length;
    let solved = 0;
    let golden = 0;
    for (let n = start; n < start + w.length; n++) {
      const rec = save.levels[n] as LevelRecord | undefined;
      if (rec) {
        solved++;
        if (rec.leaves >= 3) golden++;
      }
    }
    let open = start <= save.reached;
    let current = save.reached >= start && save.reached < start + w.length;
    let stage = open ? stageOf(solved, w.length) : -1;
    if (preview) {
      stage = bloomAll ? 4 : PREVIEW[wi];
      open = stage >= 0;
      current = wi === 3;
      solved = stage < 0 ? 0 : Math.round(w.length * [0, 0.2, 0.45, 0.75, 1][stage]);
      golden = stage === 4 ? Math.round(w.length * 0.6) : 0;
    }
    const blooms = golden > 0 ? Math.max(1, Math.min(5, Math.round((golden / w.length) * 5))) : 0;
    return { wi, start, len: w.length, solved, golden, open, current, stage, blooms };
  });
  const allBloom = groves.every((g) => g.stage === 4);
  const endlessOpen = save.reached > CAMPAIGN;

  useEffect(() => {
    const el = document.getElementById('grove-current');
    if (el) el.scrollIntoView({ block: 'center' });
    else {
      const box = document.querySelector('.garden-scroll');
      if (box) box.scrollTop = box.scrollHeight;
    }
  }, []);

  // Parallax: the sky layer follows the garden at 30% speed, at most once per screen frame.
  const sky = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = document.querySelector<HTMLElement>('.garden-scroll');
    const layer = sky.current;
    const calm = still || (!!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!box || !layer) return;
    if (calm) {
      layer.style.transform = '';
      return;
    }
    let raf = 0;
    const draw = () => {
      raf = 0;
      layer.style.transform = `translate3d(0, ${-box.scrollTop * PARALLAX}px, 0)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    box.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      box.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [still]);

  const keys = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  const summitItems: Item[] = [{ src: A.tree, x: 50, w: 170, z: 1, cls: 'sway slow' }];
  if (allBloom) {
    summitItems.push(
      { src: A.pink, x: 38, w: 22, y: 110, z: 2 },
      { src: A.pink, x: 60, w: 22, y: 140, z: 2 },
      { src: A.pink, x: 50, w: 20, y: 160, z: 2 },
      { src: A.pink, x: 66, w: 20, y: 100, z: 2 },
      { src: A.pink, x: 44, w: 18, y: 138, z: 2 },
      { src: A.bee, x: 82, w: 30, y: 120, z: 4, cls: 'buzz' },
      { src: A.tulip, x: 18, w: 32, z: 2, cls: 'sway' },
      { src: A.flower, x: 84, w: 26, z: 2 },
      { src: 'glowing_star_3d.png', x: 14, w: 22, y: 150, z: 3, cls: 'float' },
      { src: 'glowing_star_3d.png', x: 88, w: 18, y: 175, z: 3, cls: 'float' },
    );
  }
  const playEndless = () => onOpen(STARLIT + save.starlit);

  return (
    <div className={`garden tod-${tod}`} style={{ background: `linear-gradient(${top}, ${bottom})` }}>
      {!night && (
        <svg className="garden-sun" viewBox="0 0 120 120" aria-hidden="true">
          <Sun x={60} y={60} r={20} low={tod === 'evening'} />
        </svg>
      )}
      {night &&
        STARS.map(([x, y], k) => (
          <span key={k} className="garden-star" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${k * 0.4}s` }} />
        ))}
      <div className="garden-sky" ref={sky} aria-hidden="true">
        {SKY_CLOUDS.map((c, k) => (
          <img
            key={k}
            className="sky-cloud"
            src={ART + A.cloud}
            alt=""
            draggable={false}
            style={{
              top: c.top,
              left: c.side === 'l' ? c.off : undefined,
              right: c.side === 'r' ? c.off : undefined,
              width: c.w,
              opacity: c.o,
              animationDuration: c.s + 's',
              animationDelay: -k * 7 + 's',
            }}
          />
        ))}
      </div>
      <div className="garden-scroll">
        <div className="garden-col">
          <div
            className="grove summit"
            style={{ zIndex: 10 }}
            role={endlessOpen ? 'button' : undefined}
            tabIndex={endlessOpen ? 0 : undefined}
            aria-label={endlessOpen ? 'The Old Tree. Starlit Sky, play' : 'The Old Tree, asleep until every grove blooms'}
            onClick={endlessOpen ? playEndless : undefined}
            onKeyDown={endlessOpen ? keys(playEndless) : undefined}
          >
            <div className="grove-swing">
              <span className="vine left" />
              <span className="vine right" />
              <Plants items={summitItems} className={allBloom ? 'tall' : 'tall sleepy'} scale={1.25} />
              <Island />
              <div className="grove-label">
                <b>The Old Tree</b>
                <small>{allBloom ? (endlessOpen ? 'Starlit Sky. Tap to play' : 'In full bloom') : 'Asleep until every grove blooms'}</small>
              </div>
            </div>
          </div>

          {[...groves].reverse().map((g, k) => {
            const act = () => (g.open ? onBranch(g.wi) : onLocked(g.start));
            const name = WORLD_TITLES[g.wi];
            return (
              <div
                key={g.wi}
                id={g.current ? 'grove-current' : undefined}
                className={`grove ${g.wi % 2 ? 'l' : 'r'}${g.open ? '' : ' locked'}${g.current ? ' current' : ''}`}
                // Upper groves sit in front, so the vines hanging from an island tuck behind it and its sign.
                style={{ zIndex: 9 - k }}
                role="button"
                tabIndex={0}
                aria-label={g.open ? `${name}, ${g.solved} of ${g.len} solved` : `${name}, wakes at level ${g.start}`}
                onClick={act}
                onKeyDown={keys(act)}
              >
                <div className="grove-swing" style={{ animationDelay: `${-g.wi * 1.3}s` }}>
                  <span className="vine left" />
                  <span className="vine right" />
                  <Plants items={plantsFor(g.stage, g.blooms, g.wi)} className={g.stage <= 2 ? 'short' : ''} />
                  <Island />
                  <div className="grove-label">
                    <b>{name}</b>
                    {g.open ? (
                      <small>{growthText(g.solved, g.len)}</small>
                    ) : (
                      <small>Wakes at level {g.start}</small>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
