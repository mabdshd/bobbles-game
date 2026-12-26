/*
 * Tester tool: a stutter meter. While tester tools are on, it notes every moment the screen froze for
 * 50 ms or more (about three missed frames) and what the player was doing, so stutters can be found
 * and fixed on real phones. It never runs without tester tools, and nothing is ever sent by itself.
 */
interface Stutter {
  at: string;
  ms: number;
  where: string;
  kind: 'task' | 'frame';
}

const KEY = 'bobbles.perf';
const KEEP = 300;
let where = 'start';
let started = false;
let saveTimer = 0;
let list: Stutter[] = load();

function load(): Stutter[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? (v as Stutter[]).slice(-KEEP) : [];
  } catch {
    return [];
  }
}

function save(): void {
  if (saveTimer) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = 0;
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(-KEEP)));
    } catch {
      // Storage full: the meter keeps working in memory.
    }
  }, 5000);
}

function note(ms: number, kind: Stutter['kind']): void {
  list.push({ at: new Date().toISOString().slice(11, 19), ms: Math.round(ms), where, kind });
  if (list.length > KEEP) list = list.slice(-KEEP);
  save();
}

/** What the player is doing now: home, branch, play, drag or result. */
export function perfWhere(w: string): void {
  where = w;
}

export function startPerf(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    // Long tasks: work that blocked the screen for 50 ms or more.
    const po = new PerformanceObserver((l) => {
      for (const e of l.getEntries()) note(e.duration, 'task');
    });
    po.observe({ type: 'longtask' });
  } catch {
    // Not reported on this phone: the frame check below still works.
  }
  // Frames: a gap of 50 ms or more between two screen frames while the game is on screen.
  let last = performance.now();
  const loop = (now: number) => {
    const gap = now - last;
    last = now;
    if (gap >= 50 && gap < 2000 && document.visibilityState === 'visible') note(gap, 'frame');
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** The log as text: a short summary first, then every stutter, newest last. */
export function perfText(): string {
  const frames = list.filter((s) => s.kind === 'frame');
  const by = new Map<string, number>();
  for (const s of frames) by.set(s.where, (by.get(s.where) ?? 0) + 1);
  const summary = [...by.entries()].map(([w, c]) => `${w} ${c}`).join(', ') || 'none';
  return ['Stutters by screen: ' + summary, 'time,ms,where,kind', ...list.map((s) => [s.at, s.ms, s.where, s.kind].join(','))].join('\n');
}

/** Starts a fresh measurement. */
export function perfClear(): void {
  list = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
