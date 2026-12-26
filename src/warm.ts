/*
 * Prepares the slow things while the opening title stands still (10G): every picture is decoded ahead of time, a few
 * at a time, then the sound engine is built. It starts only once nothing on screen is moving, because decoding
 * pictures uses the same processor the phone needs for drawing: during an animation it would make it stutter.
 */
import { warm as warmSound } from './sound';
import { perfMark } from './perf';

/** The pictures the game shows, most urgent first: the level's clouds and the celebration come first. */
const FILES = [
  'cloud_3d.png', 'cherry_blossom_3d.png', 'leaf_fluttering_in_wind_3d.png', 'deciduous_tree_color.svg',
  'seedling_3d.png', 'rock_3d.png', 'droplet_3d.png', 'herb_3d.png', 'tulip_3d.png', 'blossom_3d.png', 'honeybee_3d.png',
  'four_leaf_clover_3d.png', 'bird_3d.png', 'mushroom_3d.png', 'owl_3d.png', 'evergreen_tree_color.svg',
  'balloon_3d.png', 'sunflower_3d.png', 'kite_3d.png', 'rainbow_3d.png', 'maple_leaf_3d.png', 'package_3d.png',
  'fallen_leaf_3d.png', 'nest_with_eggs_3d.png', 'hatching_chick_3d.png', 'hibiscus_3d.png', 'rose_3d.png',
  'butterfly_3d.png', 'glowing_star_3d.png',
];

/** Kept so the browser keeps the decoded pictures ready. */
const kept: HTMLImageElement[] = [];
let started: Promise<void> | null = null;

/** Starts the warm-up (once) and resolves when every picture is decoded and the sound engine is built. */
export function warmUp(sound: boolean): Promise<void> {
  if (started) return started;
  started = new Promise<void>((resolve) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    perfMark('warm-up: start');
    const jobs: Promise<unknown>[] = [];
    let i = 0;
    const batch = () => {
      for (const f of FILES.slice(i, i + 4)) {
        const img = new Image();
        img.src = '/art/fluent/' + f;
        kept.push(img);
        jobs.push(img.decode().catch(() => undefined));
      }
      i += 4;
      if (i < FILES.length) {
        window.setTimeout(batch, 60);
        return;
      }
      if (sound) warmSound();
      void Promise.all(jobs).then(() => {
        perfMark('warm-up: done');
        resolve();
      });
    };
    window.setTimeout(batch, 0);
  });
  return started;
}
