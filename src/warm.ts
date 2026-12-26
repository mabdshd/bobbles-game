/*
 * Prepares the slow things while nobody is touching the screen, so they never cost a frame during play:
 * every picture is decoded ahead of time (a few at a time), and the sound engine is built.
 */
import { warm as warmSound } from './sound';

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
let started = false;

function later(fn: () => void, wait: number): void {
  window.setTimeout(() => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 1500 });
    else fn();
  }, wait);
}

export function warmUp(sound: boolean): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  for (let i = 0; i < FILES.length; i += 4) {
    later(() => {
      for (const f of FILES.slice(i, i + 4)) {
        const img = new Image();
        img.src = '/art/fluent/' + f;
        kept.push(img);
        img.decode().catch(() => undefined);
      }
    }, 400 + i * 40);
  }
  if (sound) later(warmSound, 1200);
}
