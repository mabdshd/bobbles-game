import { allHooks, forces, pull, type Arrangement, type Hook, type Puzzle } from './engine/engine';

export interface Pt {
  x: number;
  y: number;
}

/** Bigger characters are heavier. */
export function radius(weight: number): number {
  return 16 + 1.6 * weight;
}

const MAX_R = radius(9);
const UNIT_TOP = 64;
const UNIT_SMALL = 44;
const TOP_STRING = 30;
const SHORT = 18;
const LONG = 66;
const SUB_DROP = 150;
const BADGE = 18;
export const TRAY_H = 100;

function unit(beam: number): number {
  return beam === 0 ? UNIT_TOP : UNIT_SMALL;
}

/**
 * Everyone on the top beam hangs at the same height, so height never looks
 * like weight. Small beams alternate short and long strings so neighbours never bump.
 */
function stringLen(h: Hook): number {
  if (h.beam === 0) return TOP_STRING;
  return h.dist % 2 === 0 ? LONG : SHORT;
}

export interface Frame {
  pivots: Pt[];
  hookAt: (h: Hook) => Pt;
}

export function frame(p: Puzzle, angles: number[]): Frame {
  const pivots: Pt[] = [];
  const hookAt = (h: Hook): Pt => {
    const c = pivots[h.beam];
    const a = angles[h.beam] ?? 0;
    const dx = h.side * h.dist * unit(h.beam);
    return { x: c.x + dx * Math.cos(a), y: c.y + dx * Math.sin(a) };
  };
  p.beams.forEach((beam, b) => {
    if (b === 0 || !beam.hang) {
      pivots.push({ x: 0, y: 0 });
      return;
    }
    const hp = hookAt(beam.hang);
    pivots.push({ x: hp.x, y: hp.y + SUB_DROP });
  });
  return { pivots, hookAt };
}

/** Centre of a character on a hook. Balloons float above their hook. */
export function pieceAt(f: Frame, h: Hook, r: number, floats: boolean): Pt {
  const hp = f.hookAt(h);
  const len = stringLen(h) + r;
  return { x: hp.x, y: floats ? hp.y - len : hp.y + len };
}

export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
  trayTop: number;
}

/** The drawing area: fits this level's mobile tightly, with the tray below. */
export function viewFor(p: Puzzle): View {
  const f = frame(p, p.beams.map(() => 0));
  const floats = p.pieces.some((x) => x.kind === 'balloon');
  let minX = -60;
  let maxX = 60;
  let minY = 0;
  let maxY = 0;
  for (const h of allHooks(p)) {
    const hp = f.hookAt(h);
    minX = Math.min(minX, hp.x - MAX_R);
    maxX = Math.max(maxX, hp.x + MAX_R);
    maxY = Math.max(maxY, hp.y + stringLen(h) + 2 * MAX_R + BADGE);
    if (floats) minY = Math.min(minY, hp.y - stringLen(h) - 2 * MAX_R);
  }
  const pad = 8;
  const top = minY - 80;
  const trayTop = maxY + 36;
  return { x: minX - pad, y: top, w: maxX - minX + 2 * pad, h: trayTop + TRAY_H - top, trayTop };
}

/**
 * Stretches the view to the screen. While playing, the mobile hangs near the
 * top and the tray sits at the bottom. Once solved, the mobile fills the top
 * half so the results card can sit below it.
 */
export function fitView(v: View, box: { w: number; h: number } | null, solved = false): View {
  if (!box || box.w <= 0 || box.h <= 0) return v;
  const aspect = box.h / box.w;
  if (!solved) {
    const H = Math.max(v.h, v.w * aspect);
    const e = H - v.h;
    // Spare height goes mostly above the branch, so the mobile hangs closer to the tray: shorter drags (Fitts' law).
    return { x: v.x, y: v.y - e * 0.65, w: v.w, h: H, trayTop: v.trayTop + e * 0.35 };
  }
  const mobile = v.trayTop - 24 - v.y;
  const H = Math.max(mobile / 0.45, v.w * aspect);
  const spare = H * 0.45 - mobile;
  return { x: v.x, y: v.y - spare * 0.5, w: v.w, h: H, trayTop: v.y + H + 200 };
}

/** Where tray characters sit, and how much they shrink to fit. */
export function trayAt(k: number, m: number, v: View): { at: Pt; scale: number } {
  const gap = Math.min(2 * MAX_R + 14, (v.w - 24) / Math.max(1, m));
  return {
    at: { x: v.x + v.w / 2 + (k - (m - 1) / 2) * gap, y: v.trayTop + TRAY_H / 2 - 4 },
    scale: Math.min(1, gap / (2 * MAX_R + 10)),
  };
}

/** Push on the left and right of every beam (for Nudge). */
export function pushes(p: Puzzle, arr: Arrangement): { left: number; right: number }[] {
  const { load } = forces(p, arr);
  const out = p.beams.map(() => ({ left: 0, right: 0 }));
  const add = (h: Hook, w: number) => {
    const v = h.dist * w;
    if (h.side < 0) out[h.beam].left += v;
    else out[h.beam].right += v;
  };
  p.sleepers.forEach((s) => add(s.hook, s.weight));
  arr.forEach((h, i) => {
    if (h) add(h, pull(p.pieces[i]));
  });
  p.beams.forEach((beam, b) => {
    if (b > 0 && beam.hang) add(beam.hang, load[b]);
  });
  return out;
}
