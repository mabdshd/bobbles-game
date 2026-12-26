/*
 * Tester tool: a stutter meter (10G). While tester tools are on, it notes every moment the screen froze for 50 ms or
 * more, what the player was doing, and, on phones that report it, why:
 *  - "loaf" lines come from the browser's Long Animation Frames report: how much of the frame was our code (and which
 *    part), and how much was style, layout and painting.
 *  - "frame" lines are gaps between two screen frames. If the main thread was free at that moment, the time went to
 *    drawing or decoding pictures instead.
 *  - "mark" lines show what happened when (screens, the opening's steps, the warm-up).
 * It never runs without tester tools, and nothing is ever sent by itself.
 */
type Kind = 'task' | 'frame' | 'loaf' | 'mark';

interface Stutter {
  at: string;
  /** performance.now() when it ended (this session only). */
  t?: number;
  ms: number;
  where: string;
  kind: Kind;
  what?: string;
}

interface LoafScript {
  duration: number;
  invoker?: string;
  sourceFunctionName?: string;
}

interface Loaf extends PerformanceEntry {
  styleAndLayoutStart?: number;
  scripts?: LoafScript[];
}

const KEY = 'bobbles.perf';
const KEEP = 400;
let where = 'start';
let started = false;
/** The phone reports Long Animation Frames, so causes can be shown. */
let detail = false;
let saveTimer = 0;
let list: Stutter[] = load();
/** This session's long main-thread frames: [start, end]. */
const busy: [number, number][] = [];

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

function clock(t: number): string {
  return new Date(performance.timeOrigin + t).toISOString().slice(11, 23);
}

/** Keeps the log one line per entry, with no commas inside a field. */
function clean(s: string): string {
  return s.replace(/[,\n\r]/g, ' ').replace(/https?:\/\/\S*\//g, '').slice(0, 70);
}

function note(ms: number, kind: Kind, what = '', t = performance.now()): void {
  list.push({ at: clock(t), t, ms: Math.round(ms), where, kind, what: what || undefined });
  if (list.length > KEEP) list = list.slice(-KEEP);
  save();
}

/** What the player is doing now: home, branch, open, play, drag, celebrate or result. Each change is marked. */
export function perfWhere(w: string): void {
  if (w === where) return;
  where = w;
  if (started) note(0, 'mark', 'now ' + w);
}

/** Marks a moment in the log (the opening's steps, the warm-up). */
export function perfMark(what: string): void {
  if (started) note(0, 'mark', clean(what));
}

export function startPerf(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  note(0, 'mark', 'meter on; now ' + where);
  const types: readonly string[] = (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes) || [];
  if (types.includes('long-animation-frame')) {
    try {
      const lo = new PerformanceObserver((l) => {
        for (const e of l.getEntries() as Loaf[]) {
          const end = e.startTime + e.duration;
          busy.push([e.startTime, end]);
          if (busy.length > 300) busy.shift();
          const scripts = [...(e.scripts ?? [])].sort((a, b) => b.duration - a.duration);
          const js = scripts.reduce((s, x) => s + x.duration, 0);
          const render = e.styleAndLayoutStart ? end - e.styleAndLayoutStart : 0;
          const top = scripts[0];
          const who = top ? clean(top.sourceFunctionName || top.invoker || '') : '';
          note(e.duration, 'loaf', `code ${Math.round(js)}${who ? ' (' + who + ')' : ''}; style+layout+paint ${Math.round(render)}`, end);
        }
      });
      lo.observe({ type: 'long-animation-frame', buffered: true });
      detail = true;
    } catch {
      detail = false;
    }
  }
  if (!detail && types.includes('longtask')) {
    try {
      const po = new PerformanceObserver((l) => {
        for (const e of l.getEntries()) note(e.duration, 'task', '', e.startTime + e.duration);
      });
      po.observe({ type: 'longtask' });
    } catch {
      // Not reported on this phone: the frame check below still works.
    }
  }
  // Frames: a gap of 50 ms or more between two screen frames while the game is on screen.
  let last = performance.now();
  const loop = (now: number) => {
    const gap = now - last;
    last = now;
    if (gap >= 50 && gap < 2000 && document.visibilityState === 'visible') note(gap, 'frame', '', now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** The log as text: a short summary first, then every entry, newest last. */
export function perfText(): string {
  const frames = list.filter((s) => s.kind === 'frame');
  const by = new Map<string, number>();
  for (const s of frames) by.set(s.where, (by.get(s.where) ?? 0) + 1);
  const summary = [...by.entries()].map(([w, c]) => `${w} ${c}`).join(', ') || 'none';
  const why = (s: Stutter): string => {
    if (s.kind !== 'frame' || !detail || s.t === undefined) return s.what ?? '';
    const a = s.t - s.ms;
    const b = s.t;
    return busy.some(([x, y]) => x < b && y > a) ? 'main thread busy' : 'main thread free: drawing or decoding';
  };
  const free = frames.filter((s) => why(s).startsWith('main thread free')).length;
  return [
    'Stutters by screen: ' + summary,
    detail ? `Causes: on. Frames with the main thread free (drawing or decoding): ${free} of ${frames.length}` : 'Causes: not reported on this phone',
    'time,ms,where,kind,detail',
    ...list.map((s) => [s.at, s.ms, s.where, s.kind, why(s)].join(',')),
  ].join('\n');
}

/** Starts a fresh measurement. */
export function perfClear(): void {
  list = [];
  busy.length = 0;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
