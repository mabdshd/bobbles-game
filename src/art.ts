/** Paper-cut backgrounds for the level screen, one per grove. Groves without one keep the drawn scene. */
export interface Backdrop {
  src: string;
  /** The picture's size in pixels. */
  w: number;
  h: number;
  /** Where the middle of the paper branch crosses the centre, as a share of the picture's height. */
  branch: number;
}

const BACKDROPS: (Backdrop | undefined)[] = [
];

export function backdropFor(world: number): Backdrop | undefined {
  return BACKDROPS[world];
}

/** The picture covers the screen from the top, so this is how far down the branch sits, in screen pixels. */
export function branchScreenY(d: Backdrop, box: { width: number; height: number }): number {
  const scale = Math.max(box.width / d.w, box.height / d.h);
  return d.branch * d.h * scale;
}
