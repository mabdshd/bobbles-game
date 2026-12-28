import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactElement } from 'react';
import {
  emptyArrangement, forces, freeHooks, hint, hookKey, isSolved, lift, place, sameHook, validArrangement,
  type Arrangement, type Hook, type Puzzle,
} from './engine/engine';
import { Character, type Mood } from './Character';
import { TRAY_H, fitView, frame, pieceAt, pushes, radius, trayAt, viewFor, type Pt, type View } from './layout';
import type { Settings, Unfinished } from './progress';
import * as sound from './sound';
import { tap } from './native';
import { mayOffer, offerWait, type OfferResult } from './guide';
import { Scene, branchYAt } from './scenes';
import { perfWhere } from './perf';

/** Bobbles redraw only when something about them changes, not on every finger movement. */
const Bobble = memo(Character);

export interface Solve {
  moves: number;
  hints: number;
  helped: boolean;
  seconds: number;
  arr: Arrangement;
  /** The Balance guide was on at some point during this solve. */
  guide: boolean;
  /** What happened to Old Moss's Guide offer on this level ('' if it never came). */
  offer: OfferResult;
  /** Free hints: Old Moss pointed at a Bobble (11D). */
  points: number;
}

/** A try that ended without a solve, for the tester log (11D). "open": the app was put away mid-try. */
export interface TryEnd {
  level: number;
  event: 'restart' | 'left' | 'open';
  /** Seconds with the game on screen (time away does not count). */
  seconds: number;
  moves: number;
  hints: number;
  points: number;
  guide: boolean;
  offer: OfferResult;
}

/** One Undo step. A Restart also remembers the moves and hints, so undoing it puts everything back. */
interface Snap {
  arr: Arrangement;
  moves?: number;
  hints?: number;
}

/** The level sign that drops in as a level opens (10C). */
export interface Sign {
  kicker?: string;
  title: string;
  sub?: string;
  /** A special level or finale: a gold edge. */
  gold?: boolean;
  /** The grove's levels: solved, this one, still to come. */
  dots?: ('done' | 'now' | 'todo')[];
}

interface Props {
  puzzle: Puzzle;
  level: number;
  world: number;
  settings: Settings;
  onSolved: (s: Solve) => void;
  /** Called when the celebration is over and the results card may appear. */
  onSettled: () => void;
  /** Turns the Balance guide on or off (remembered between levels). */
  onToggleGuide: () => void;
  /** Where the player left this level last time, if anywhere. */
  resume?: Unfinished | null;
  /** Called after every change, so an unfinished level can be continued later. */
  onProgress: (p: Omit<Unfinished, 'level'>) => void;
  /** How many times the player has said "Not now" to Old Moss's Guide offer (he stops asking after 3). */
  declines: number;
  /** The player answered the Guide offer: true = turn Guide on, false = not now. */
  onGuideOffer: (accepted: boolean) => void;
  /** This level is a world's finale: a bigger celebration. */
  finale?: boolean;
  /** The level sign, or null when it should not show (Play again, or while a grove's intro is open). */
  sign?: Sign | null;
  /** Tester log (11D): a try ended without a solve. */
  onTry?: (t: TryEnd) => void;
}

const MAX_ANGLE = 0.28;
const MIN_ANGLE = 0.03;
const SOFT = 12;
/** Unopened parcels all look and sound like a weight-5 Bobble, so nothing gives their secret away. */
const PARCEL_LOOK = 5;
const STIFF = 60;
const DAMP = 9;
const SNAP = 64;

/** Petals and leaves that burst from the top branch when a mobile is solved: [dx, dy, spin, delay]. */
const BURST: [number, number, number, number][] = [
  [-150, -40, -200, 0], [-110, -120, 160, 40], [-60, -170, -120, 80], [0, -190, 220, 20],
  [60, -165, -180, 60], [115, -115, 140, 30], [150, -35, -160, 90], [-130, 60, 200, 120],
  [-50, 90, -140, 150], [50, 95, 180, 110], [130, 55, -220, 140], [0, -110, 120, 170],
];

/** A finale's bigger burst: the usual one, then a wider second wave. */
const FINALE_BURST: [number, number, number, number][] = [
  ...BURST,
  ...BURST.map(([dx, dy, rot, delay]): [number, number, number, number] => [dx * 1.5, dy * 1.5, -rot, delay + 350]),
];

/** Each grove's own art for its finale burst. */
const FINALE_ART: string[][] = [
  ['honeybee_3d.png', 'blossom_3d.png', 'tulip_3d.png'],
  ['four_leaf_clover_3d.png', 'herb_3d.png', 'bird_3d.png'],
  ['mushroom_3d.png', 'owl_3d.png', 'herb_3d.png'],
  ['balloon_3d.png', 'sunflower_3d.png', 'kite_3d.png'],
  ['maple_leaf_3d.png', 'package_3d.png', 'fallen_leaf_3d.png'],
  ['cherry_blossom_3d.png', 'butterfly_3d.png', 'hibiscus_3d.png'],
];

function prefersStill(setting: boolean): boolean {
  if (setting) return true;
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Where the drawing sits on screen for a view (the SVG's "meet" fit): screen = point × s + o. */
function screenOf(v: View, box: { w: number; h: number }): { s: number; ox: number; oy: number } {
  const s = Math.min(box.w / v.w, box.h / v.h);
  return { s, ox: (box.w - v.w * s) / 2 - v.x * s, oy: (box.h - v.h * s) / 2 - v.y * s };
}

/** How far a branch tips. Small pushes still show, and bigger ones keep tipping further instead of hitting a wall. */
function tiltOf(t: number): number {
  if (t === 0) return 0;
  return Math.sign(t) * Math.max(MIN_ANGLE, MAX_ANGLE * Math.tanh(Math.abs(t) / SOFT));
}

export function Play({ puzzle, level, world, settings, onSolved, onSettled, onToggleGuide, resume, onProgress, declines, onGuideOffer, finale = false, sign = null, onTry }: Props) {
  // Continue where the player left off, but only if the saved arrangement really fits this level.
  const resumed = resume && validArrangement(puzzle, resume.arr) && !isSolved(puzzle, resume.arr) ? resume : null;
  const [arr, setArr] = useState<Arrangement>(() => (resumed ? resumed.arr : emptyArrangement(puzzle)));
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ item: number; at: Pt } | null>(null);
  const nudge = settings.guide;
  /** Hint step 1: Old Moss points at a Bobble (free). Step 2 shows its hook. */
  const [pointed, setPointed] = useState<number | null>(null);
  const [moves, setMoves] = useState(resumed ? resumed.moves : 0);
  const [hints, setHints] = useState(resumed ? resumed.hints : 0);
  const [hinted, setHinted] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const [angles, setAngles] = useState<number[]>(() => puzzle.beams.map(() => 0));
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [ticks, setTicks] = useState<number[]>(() => puzzle.pieces.map(() => 0));
  const [chime, setChime] = useState<{ beam: number; n: number }>({ beam: 0, n: 0 });
  const [past, setPast] = useState<Snap[]>([]);
  /** First tap on Restart: waiting 3 seconds for the second tap. */
  const [sure, setSure] = useState(false);
  /** Old Moss's Guide offer: waiting to see if the player gets stuck, showing, or done for this level. */
  const [offer, setOffer] = useState<'waiting' | 'showing' | 'done'>('waiting');
  const offerResult = useRef<OfferResult>('');
  const usedGuide = useRef(settings.guide);
  const ang = useRef<number[]>(puzzle.beams.map(() => 0));
  const vel = useRef<number[]>(puzzle.beams.map(() => 0));
  const wasLevel = useRef<boolean[]>(puzzle.beams.map(() => false));
  const reported = useRef(false);
  const started = useRef(performance.now());
  // Tester log (11D): time with the game on screen, free hints, and the latest numbers for a try that ends early.
  const activeMs = useRef(0);
  const since = useRef<number | null>(typeof document !== 'undefined' && document.hidden ? null : performance.now());
  const points = useRef(0);
  const live = useRef({ moves, hints });
  live.current = { moves, hints };
  const onTryRef = useRef(onTry);
  onTryRef.current = onTry;
  const activeSeconds = () => Math.round((activeMs.current + (since.current === null ? 0 : performance.now() - since.current)) / 1000);
  const tell = (event: TryEnd['event']) =>
    onTryRef.current?.({ level, event, seconds: activeSeconds(), moves: live.current.moves, hints: live.current.hints, points: points.current, guide: usedGuide.current, offer: offerResult.current });
  const timer = useRef<number | undefined>(undefined);
  const press = useRef<{ item: number | null; start: Pt; moved: boolean } | null>(null);
  /** The newest finger position while dragging, drawn on the next screen frame. */
  const latest = useRef<{ item: number; at: Pt } | null>(null);
  const frameAsked = useRef(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const still = prefersStill(settings.reduceMotion);
  // The level sign drops in as the level opens and steps aside after a moment, or as soon as play begins.
  const [signShown, setSignShown] = useState<'in' | 'leaving' | 'gone'>(resumed && resumed.moves > 0 ? 'gone' : 'in');
  const startMoves = useRef(moves);
  const hasSign = !!sign;
  useEffect(() => {
    if (!hasSign) return;
    const t = window.setTimeout(() => setSignShown((s) => (s === 'in' ? 'leaving' : s)), sign?.gold ? 3400 : 2600);
    return () => window.clearTimeout(t);
  }, [hasSign]);
  useEffect(() => {
    if (moves > startMoves.current || drag) setSignShown((s) => (s === 'in' ? 'leaving' : s));
  }, [moves, drag]);
  useEffect(() => {
    if (signShown !== 'leaving') return;
    const t = window.setTimeout(() => setSignShown('gone'), 420);
    return () => window.clearTimeout(t);
  }, [signShown]);

  const buzz = (strong: boolean) => {
    if (settings.vibration) tap(strong);
  };

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      cancelAnimationFrame(frameAsked.current);
    },
    [],
  );

  // Tester log (11D): the clock pauses while the app is away; putting the app away keeps the try aside as "open";
  // leaving the level without solving it ends the try as "left" (a glance under 2 seconds is not a try).
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        if (since.current !== null) activeMs.current += performance.now() - since.current;
        since.current = null;
        if (!reported.current) tell('open');
      } else if (since.current === null) since.current = performance.now();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (!reported.current && activeSeconds() >= 2) tell('left');
    };
  }, []);

  // Stutter meter: the first second of a level is labelled "open".
  useEffect(() => {
    perfWhere('open');
    const t = window.setTimeout(() => perfWhere('play'), 1000);
    return () => window.clearTimeout(t);
  }, []);

  // Remember if Guide was on at any moment of this try (runs before the solve check below).
  useEffect(() => {
    if (nudge) usedGuide.current = true;
  }, [nudge]);

  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 3000);
    return () => window.clearTimeout(t);
  }, [sure]);

  // Measure the stage before the first paint, so a level is drawn once at the right size (not twice).
  useLayoutEffect(() => {
    const r = svgRef.current?.getBoundingClientRect();
    if (r && r.width > 0) setBox({ w: r.width, h: r.height });
  }, []);
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setBox((b) => (b && b.w === r.width && b.h === r.height ? b : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Once the celebration is over, the mobile moves to the top half for the results card. The new view is drawn
  // once and the GPU glides the finished picture into place (FLIP), instead of redrawing the whole scene 33 times.
  const goal = useMemo(() => fitView(viewFor(puzzle), box, settled), [puzzle, box, settled]);
  const view = goal;
  const shown = useRef<{ view: View; settled: boolean }>({ view: goal, settled });
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = { view: goal, settled };
    const el = svgRef.current;
    if (!el || !box || still || from.settled === settled) return;
    const a = screenOf(from.view, box);
    const b = screenOf(goal, box);
    const k = a.s / b.s;
    el.classList.add('gliding');
    el.style.transition = 'none';
    el.style.transformOrigin = '0 0';
    el.style.transform = `translate(${a.ox - b.ox * k}px, ${a.oy - b.oy * k}px) scale(${k})`;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        el.style.transition = 'transform 0.55s cubic-bezier(0.33, 1, 0.68, 1)';
        el.style.transform = '';
      });
    });
    const done = () => {
      el.classList.remove('gliding');
      el.style.transition = '';
      el.style.transformOrigin = '';
      el.style.transform = '';
    };
    const t = window.setTimeout(done, 700);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      window.clearTimeout(t);
      done();
    };
  }, [goal, settled, box, still]);

  const free = useMemo(() => freeHooks(puzzle), [puzzle]);
  // The scene (sky, clouds, sun, branch) changes only with the view, never while a Bobble is dragged.
  const scene = useMemo(() => <Scene v={view} world={world} />, [view, world]);
  const f = useMemo(() => forces(puzzle, arr), [puzzle, arr]);
  const solved = useMemo(() => isSolved(puzzle, arr), [puzzle, arr]);
  const targets = useMemo(
    () => f.torque.map(tiltOf),
    [f],
  );

  // Springy swing towards the angle the forces want.
  useEffect(() => {
    if (still) {
      ang.current = targets.slice();
      vel.current = targets.map(() => 0);
      setAngles(targets.slice());
      return;
    }
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
      last = now;
      let moving = false;
      ang.current = ang.current.map((a, b) => {
        const v = vel.current[b] + (-STIFF * (a - targets[b]) - DAMP * vel.current[b]) * dt;
        vel.current[b] = v;
        const next = a + v * dt;
        if (Math.abs(next - targets[b]) > 1e-4 || Math.abs(v) > 1e-4) moving = true;
        return next;
      });
      setAngles(ang.current.slice());
      if (moving) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [targets, still]);

  // Sound and vibration only for meaningful moments. Celebrate first, then report.
  useEffect(() => {
    const nowLevel = f.torque.map((t, b) => t === 0 && f.load[b] > 0 && arr.some((h) => !!h && h.beam === b));
    const newBeam = nowLevel.findIndex((l, b) => l && !wasLevel.current[b]);
    const newly = newBeam >= 0;
    wasLevel.current = nowLevel;
    if (newly) setChime((c) => ({ beam: newBeam, n: c.n + 1 }));
    if (solved) {
      if (!reported.current) {
        reported.current = true;
        perfWhere('celebrate');
        if (finale) sound.finale(puzzle.pieces.map((p) => p.weight), world);
        else sound.tune(puzzle.pieces.map((p) => p.weight));
        buzz(true);
        const payload: Solve = {
          moves,
          hints,
          helped: hints > 0,
          seconds: activeSeconds(),
          arr,
          guide: usedGuide.current || nudge,
          offer: offerResult.current,
          points: points.current,
        };
        // Save straight away, so leaving during the celebration never loses the solve.
        onSolved(payload);
        timer.current = window.setTimeout(() => {
          setSettled(true);
          onSettled();
        }, still ? 300 : finale ? 3000 : 1400);
      }
    } else if (newly) {
      sound.level();
      buzz(false);
    }
  });

  // Remember an unfinished level after every change (only the latest level is kept).
  useEffect(() => {
    if (!solved) onProgress({ arr, moves, hints });
  }, [arr, moves, hints, solved]);

  // Stuck for a while? Old Moss offers the Balance guide, once per level, and stops asking after 3 "Not now"s.
  const canOffer = offer === 'waiting' && mayOffer({ level, bobbles: puzzle.pieces.length, moves, guideOn: nudge, declines, solved });
  useEffect(() => {
    if (!canOffer) return;
    const t = window.setTimeout(() => {
      offerResult.current = 'shown';
      setOffer('showing');
    }, offerWait(performance.now() - started.current));
    return () => window.clearTimeout(t);
  }, [canOffer]);
  const showOffer = offer === 'showing' && !nudge && !solved;
  const acceptGuide = () => {
    offerResult.current = 'accepted';
    setOffer('done');
    onGuideOffer(true);
  };
  const declineGuide = () => {
    offerResult.current = 'declined';
    setOffer('done');
    onGuideOffer(false);
  };

  const fr = frame(puzzle, angles);
  const trayItems = arr.flatMap((h, i) => (h ? [] : [i]));
  const occupied = new Set(arr.flatMap((h) => (h ? [hookKey(h)] : [])));
  const push = useMemo(() => pushes(puzzle, arr), [puzzle, arr]);

  /** Size on screen. Unopened parcels all look the same, so size never gives the answer away. */
  const rOf = (i: number): number => {
    const p = puzzle.pieces[i];
    return radius(p.kind === 'wrapped' && !solved ? PARCEL_LOOK : p.weight);
  };
  /** The note a Bobble plays when it is hung. Parcels keep their secret here too. */
  const noteOf = (i: number): number => (puzzle.pieces[i].kind === 'wrapped' ? PARCEL_LOOK : puzzle.pieces[i].weight);
  /** Landing shows weight: light Bobbles bounce quickly, heavy ones squash deep and slow. Parcels land like a 5. */
  const landOf = (i: number): string => {
    const w = noteOf(i);
    return puzzle.pieces[i].kind === 'balloon' || w <= 3 ? 'land light' : w >= 7 ? 'land heavy' : 'land';
  };
  /** Twin pairs: the first wears a heart, the second a flower, so two pairs never get mixed up. */
  const pairOf = (i: number): number | undefined => {
    const t = puzzle.pieces[i].twin;
    if (t === undefined) return undefined;
    const lo = Math.min(i, t);
    return puzzle.pieces.filter((q, k) => q.twin !== undefined && k < q.twin && k < lo).length;
  };

  /** Screen pixels per drawing unit, so numbers and touch areas never get too small on crowded levels. */
  const px = box ? Math.min(box.w / view.w, box.h / view.h) : 1;
  const badgeMin = 10.8 / px;
  const touch = 24 / px;
  const tick = Math.max(1, 0.9 / px);
  /** Branches that hang still right now get a small green tick, so players can see what is already right. */
  const steady = f.torque.map(
    (t, b) =>
      t === 0 &&
      f.load[b] > 0 &&
      (arr.some((h) => !!h && h.beam === b) || puzzle.beams.some((bb, c) => c > 0 && bb.hang?.beam === b && f.load[c] > 0)),
  );

  const placeOf = (i: number): { at: Pt; scale: number } => {
    if (drag?.item === i) return { at: drag.at, scale: 1 };
    const h = arr[i];
    if (h) return { at: pieceAt(fr, h, rOf(i), puzzle.pieces[i].kind === 'balloon'), scale: 1 };
    return trayAt(trayItems.indexOf(i), trayItems.length, view);
  };

  const moodOf = (i: number): Mood => {
    if (solved) return 'joy';
    if (drag?.item === i || selected === i) return 'held';
    const h = arr[i];
    if (!h) return 'calm';
    const t = f.torque[h.beam];
    if (t === 0) return 'calm';
    if (Math.abs(t) <= 2) return 'hopeful';
    return t * h.side > 0 ? 'worried' : 'curious';
  };

  const toSvg = (e: RPointerEvent<SVGSVGElement>): Pt => {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: pt.x, y: pt.y };
  };

  /** The Bobble under a finger: generous touch areas, and the nearest one wins when they overlap. */
  const pieceUnder = (pt: Pt): number | null => {
    let best: number | null = null;
    let bestD = Infinity;
    for (let i = 0; i < puzzle.pieces.length; i++) {
      const { at, scale } = placeOf(i);
      const r = rOf(i) * scale;
      const d = Math.hypot(pt.x - at.x, pt.y - at.y);
      if (d <= Math.max(r + 10, touch) && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  const nearestHook = (pt: Pt, item: number): Hook | null => {
    const piece = puzzle.pieces[item];
    const r = rOf(item);
    let best: Hook | null = null;
    let bestD = Math.max(SNAP, 40 / px);
    for (const h of free) {
      const a = fr.hookAt(h);
      const c = pieceAt(fr, h, r, piece.kind === 'balloon');
      const d = Math.min(Math.hypot(pt.x - a.x, pt.y - a.y), Math.hypot(pt.x - c.x, pt.y - c.y));
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  };

  const commit = (item: number, target: Hook | 'tray' | null) => {
    if (solved || !target) return;
    setHinted(null);
    setPointed(null);
    if (target === 'tray') {
      if (arr[item]) {
        setPast((p) => [...p, { arr }]);
        setArr(lift(arr, item));
        sound.pickUp(noteOf(item));
      }
      return;
    }
    if (sameHook(arr[item], target)) return; // dropped back where it was: not a move
    const next = place(puzzle, arr, item, target);
    if (next !== arr) {
      setPast((p) => [...p, { arr }]);
      setArr(next);
      setMoves((m) => m + 1);
      sound.tock(noteOf(item));
      setTicks((t) => t.map((v, k) => (k === item ? v + 1 : v)));
    }
  };

  const dropAt = (pt: Pt, item: number) => {
    // Inside the tray, the tray always wins, even if a tipped branch has swung a hook close by.
    if (pt.y > view.trayTop) {
      commit(item, 'tray');
      return;
    }
    commit(item, nearestHook(pt, item));
  };

  /** A tap during the celebration skips straight to the results. */
  const skip = () => {
    if (!reported.current || settled) return;
    window.clearTimeout(timer.current);
    setSettled(true);
    onSettled();
  };

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (solved) {
      skip();
      return;
    }
    const pt = toSvg(e);
    const item = pieceUnder(pt);
    press.current = { item, start: pt, moved: false };
    if (item !== null) e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const pr = press.current;
    if (!pr || pr.item === null) return;
    const pt = toSvg(e);
    if (!pr.moved && Math.hypot(pt.x - pr.start.x, pt.y - pr.start.y) < 8) return;
    if (!pr.moved) {
      sound.pickUp(noteOf(pr.item));
      setSelected(null);
      perfWhere('drag');
    }
    pr.moved = true;
    // A finger reports its position up to 120 times a second: redraw at most once per screen frame.
    latest.current = { item: pr.item, at: pt };
    if (!frameAsked.current) {
      frameAsked.current = requestAnimationFrame(() => {
        frameAsked.current = 0;
        if (press.current && latest.current) setDrag(latest.current);
      });
    }
  };

  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    const pr = press.current;
    press.current = null;
    cancelAnimationFrame(frameAsked.current);
    frameAsked.current = 0;
    if (!pr) return;
    if (pr.moved) perfWhere('play');
    const pt = toSvg(e);
    if (pr.item !== null && pr.moved) {
      setDrag(null);
      dropAt(pt, pr.item);
      return;
    }
    if (pr.item !== null) {
      const onHook = arr[pr.item];
      if (selected !== null && selected !== pr.item && onHook) {
        commit(selected, onHook);
        setSelected(null);
      } else {
        setSelected(selected === pr.item ? null : pr.item);
      }
      return;
    }
    if (selected !== null) {
      dropAt(pt, selected);
      setSelected(null);
    }
  };

  /** Hint, step 1: point at a Bobble that is in the wrong place. Free: no leaf is lost. */
  const point = () => {
    const h = hint(puzzle, arr);
    if (!h) return;
    setSelected(null);
    setHinted(null);
    setPointed(h.item);
    points.current += 1;
  };

  /** Hint, step 2: show its hook and hang it there. This one counts as a hint. */
  const showMe = () => {
    const h = hint(puzzle, arr);
    if (!h) return;
    setPointed(null);
    setHints((n) => n + 1);
    setMoves((m) => m + 1);
    setSelected(null);
    setHinted(h.item);
    setPast((p) => [...p, { arr }]);
    setArr(place(puzzle, arr, h.item, h.hook));
    sound.tock(noteOf(h.item));
    setTicks((t) => t.map((v, k) => (k === h.item ? v + 1 : v)));
  };

  const undo = () => {
    if (!past.length || solved) return;
    const s = past[past.length - 1];
    setArr(s.arr);
    if (s.moves !== undefined) setMoves(s.moves);
    if (s.hints !== undefined) setHints(s.hints);
    setPast(past.slice(0, -1));
    setSelected(null);
    setHinted(null);
    setPointed(null);
  };

  /** Restart needs two taps, so a stray tap never wipes a puzzle. With nothing to lose, one tap is enough. */
  const askRestart = () => {
    if (sure || (!arr.some((h) => h) && moves === 0)) {
      setSure(false);
      startOver();
      return;
    }
    setSure(true);
  };

  /** Restart is a completely fresh try: moves and hints start again from zero. Undo can bring it all back. */
  const startOver = () => {
    if (arr.some((h) => h) || moves > 0 || hints > 0) {
      setPast((p) => [...p, { arr, moves, hints }]);
      tell('restart');
    }
    setArr(emptyArrangement(puzzle));
    setMoves(0);
    setHints(0);
    setSelected(null);
    setHinted(null);
    setPointed(null);
    started.current = performance.now();
    usedGuide.current = nudge;
    activeMs.current = 0;
    since.current = document.hidden ? null : performance.now();
    points.current = 0;
  };

  // The celebration's petals fly on the GPU above the stage, from where the top branch was at the moment of solving.
  const burstAt = useRef<{ x: number; y: number; s: number } | null>(null);
  if (solved && !still && box && !burstAt.current) {
    const sc = screenOf(view, box);
    burstAt.current = { x: sc.ox, y: sc.oy, s: sc.s };
  }
  const burst = solved && !still ? burstAt.current : null;

  // The sign hangs from the top branch, beside the mobile's own string (left of it when there is room).
  let signNode: ReactElement | null = null;
  if (sign && signShown !== 'gone' && box) {
    const sc = screenOf(view, box);
    const branchY = (view.y + 33) * sc.s + sc.oy;
    // Always on the left under the branch, and never past the mobile's own string.
    const half = 76;
    const cx = Math.max(half + 6, Math.min(box.w * 0.25, sc.ox - half - 8));
    signNode = (
      <div
        className={'level-sign' + (sign.gold ? ' gold' : '') + (signShown === 'leaving' ? ' leaving' : '')}
        style={{ left: cx, top: branchY + 20 }}
        role="status"
      >
        <span className="ls-thread l" aria-hidden="true" />
        <span className="ls-thread r" aria-hidden="true" />
        {sign.kicker && <span className="ls-kicker">{sign.kicker}</span>}
        <b className="ls-title">{sign.title}</b>
        {sign.sub && <span className="ls-sub">{sign.sub}</span>}
        {sign.dots && (
          <span className="ls-dots" aria-hidden="true">
            {sign.dots.map((d, k) => (
              <i key={k} className={d} />
            ))}
          </span>
        )}
      </div>
    );
  }

  let status = '';
  if (solved) status = finale ? 'Balanced. The whole grove is singing.' : 'Balanced. Listen to it chime.';
  else if (sure) status = 'Tap again to start this level fresh.';
  else if (showOffer) status = 'Old Moss: “Want to see how hard each side pulls?”';
  else if (hinted !== null) status = 'Old Moss whispers: “Try this one there.”';
  else if (pointed !== null) status = arr[pointed] ? 'Old Moss points: this Bobble wants a new place.' : 'Old Moss points: try this Bobble next.';
  else if (level <= 3 && arr.every((h) => !h)) status = 'Drag a Bobble onto a hook, or tap it and then a hook.';
  else if (level === 1 && trayItems.length) status = 'Now hang the other one so the branch hangs still.';
  else if (trayItems.length) status = trayItems.length === 1 ? '1 Bobble left to hang' : `${trayItems.length} Bobbles left to hang`;
  else if (f.load.some((l) => l <= 0)) status = 'Something is floating away: it needs more weight than lift.';
  else {
    const b = f.torque.findIndex((t) => t !== 0);
    if (b < 0) status = 'Twins want to share a branch.';
    else if (!nudge) status = level <= 5 ? (f.torque[b] > 0 ? 'The right side pulls down. Move a Bobble closer to the middle, or one on the left further out.' : 'The left side pulls down. Move a Bobble closer to the middle, or one on the right further out.') : 'Not still yet.';
    else {
      const t = f.torque[b];
      status = `${b === 0 ? 'Top branch' : 'Little branch'}: ${t > 0 ? 'right' : 'left'} side pushes ${Math.abs(t)} more.`;
    }
  }
  if (settings.showMoves && !solved) status += ` · ${moves} ${moves === 1 ? 'move' : 'moves'}`;

  const active = drag?.item ?? selected;
  const tutor: number | null = level === 1 && !solved && arr.every((h) => !h) && selected === null && !drag ? 0 : null;
  const dropTarget = drag && drag.at.y <= view.trayTop ? nearestHook(drag.at, drag.item) : null;
  /** Dropping on a taken hook swaps the two Bobbles: show that before the finger lets go. */
  const swapWith = drag && dropTarget ? arr.findIndex((h, j) => j !== drag.item && sameHook(h, dropTarget)) : -1;
  if (swapWith >= 0) status = drag && arr[drag.item] ? 'Let go to swap these two Bobbles.' : 'Let go: the other Bobble goes back to the tray.';
  const order = puzzle.pieces.map((_, i) => i).sort((a, b) => (a === drag?.item ? 1 : 0) - (b === drag?.item ? 1 : 0));

  return (
    <div className={drag ? 'play dragging' : 'play'}>
      <div className="stage-box">
      <svg
        ref={svgRef}
        className="stage"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          press.current = null;
          cancelAnimationFrame(frameAsked.current);
          frameAsked.current = 0;
          perfWhere('play');
          setDrag(null);
        }}
        role="img"
        aria-label={`Level ${level}. ${status}`}
      >
        {scene}
        {!settled && <rect className="tray" x={view.x} y={view.trayTop} width={view.w} height={TRAY_H} rx={20} />}
        {puzzle.beams.map((beam, b) => {
          const pv = fr.pivots[b];
          const L = fr.hookAt({ beam: b, side: -1, dist: beam.reach + 0.35 });
          const R = fr.hookAt({ beam: b, side: 1, dist: beam.reach + 0.35 });
          const top = b === 0 || !beam.hang ? { x: pv.x, y: branchYAt(view, pv.x) } : fr.hookAt(beam.hang);
          return (
            <g key={`b${b}`}>
              <line className="string" x1={top.x} y1={top.y} x2={pv.x} y2={pv.y} />
              <line className={b === 0 ? 'beam-shadow' : 'beam-shadow small'} x1={L.x} y1={L.y + 3} x2={R.x} y2={R.y + 3} />
              <line className={b === 0 ? 'beam' : 'beam small'} x1={L.x} y1={L.y} x2={R.x} y2={R.y} />
              <line className={b === 0 ? 'beam-hi' : 'beam-hi small'} x1={L.x} y1={L.y - 2} x2={R.x} y2={R.y - 2} />
              <circle className="pivot" cx={pv.x} cy={pv.y} r={b === 0 ? 7 : 5} />
              <circle className="pivot-hi" cx={pv.x - 1.8} cy={pv.y - 1.8} r={b === 0 ? 2.2 : 1.6} />
              {steady[b] && (
                <g
                  className="steady"
                  transform={'translate(' + pv.x + ' ' + (pv.y - (b === 0 ? 26 : 22) * tick) + ') scale(' + tick + ')'}
                  aria-hidden="true"
                >
                  <circle r={b === 0 ? 10 : 8} />
                  <path d={b === 0 ? 'M-4.5 0.5 L-1.2 3.8 L4.8 -3.2' : 'M-3.6 0.4 L-1 3 L3.8 -2.6'} />
                </g>
              )}
              {nudge && !solved && (() => {
                // Each side's push sits on its own half of the branch; the side that pushes harder is bold.
                const lp = fr.hookAt({ beam: b, side: -1, dist: 0.5 });
                const rp = fr.hookAt({ beam: b, side: 1, dist: 0.5 });
                const size = { fontSize: Math.max(15, 13 / px) };
                // Above the branch, where no Bobble hangs, so the numbers never sit on a Bobble.
                const lift = Math.max(12, 10 / px);
                const { left, right } = push[b];
                return (
                  <>
                    <text className={left > right ? 'push heavy' : 'push'} x={lp.x} y={lp.y - lift} textAnchor="middle" style={size}>
                      {left}
                    </text>
                    <text className={right > left ? 'push heavy' : 'push'} x={rp.x} y={rp.y - lift} textAnchor="middle" style={size}>
                      {right}
                    </text>
                  </>
                );
              })()}
            </g>
          );
        })}
        {chime.n > 0 && fr.pivots[chime.beam] && (
          <g key={'chime' + chime.n} transform={'translate(' + fr.pivots[chime.beam].x + ' ' + fr.pivots[chime.beam].y + ')'} aria-hidden="true">
            <circle className="chime-ring" r={12} />
            <circle className="chime-ring late" r={12} />
          </g>
        )}
        {!solved &&
          free
            .filter((h) => !occupied.has(hookKey(h)))
            .map((h) => {
              const p = fr.hookAt(h);
              return <circle key={`h${hookKey(h)}`} className="hook" cx={p.x} cy={p.y + 6} r={Math.max(6, 5 / px)} />;
            })}
        {tutor !== null &&
          free.map((h) => {
            const p = fr.hookAt(h);
            return <circle key={'t' + hookKey(h)} className="tutor-hook" cx={p.x} cy={p.y + 6} r={11} />;
          })}
        {active !== null &&
          !solved &&
          free
            .filter((h) => !occupied.has(hookKey(h)))
            .map((h) => {
              const piece = puzzle.pieces[active];
              const r = rOf(active);
              const floats = piece.kind === 'balloon';
              const c = pieceAt(fr, h, r, floats);
              const hp = fr.hookAt(h);
              const on = !!dropTarget && hookKey(dropTarget) === hookKey(h);
              return (
                <g key={`g${hookKey(h)}`}>
                  <line className="string ghost-string" x1={hp.x} y1={hp.y} x2={c.x} y2={floats ? c.y + r : c.y - r} />
                  <circle className={on ? 'ghost on' : 'ghost'} cx={c.x} cy={c.y} r={r} />
                </g>
              );
            })}
        {swapWith >= 0 && drag && dropTarget && (
          <circle
            className="ghost on swap"
            cx={pieceAt(fr, dropTarget, rOf(drag.item), puzzle.pieces[drag.item].kind === 'balloon').x}
            cy={pieceAt(fr, dropTarget, rOf(drag.item), puzzle.pieces[drag.item].kind === 'balloon').y}
            r={rOf(drag.item)}
          />
        )}
        {puzzle.sleepers.map((s, k) => {
          const r = radius(s.weight);
          const c = pieceAt(fr, s.hook, r, false);
          const hp = fr.hookAt(s.hook);
          return (
            <g key={`s${k}`}>
              <line className="string" x1={hp.x} y1={hp.y} x2={c.x} y2={c.y - r} />
              <Character x={c.x} y={c.y} r={r} weight={s.weight} kind="sleeper" mood={solved ? 'joy' : 'asleep'} badgeMin={badgeMin} />
            </g>
          );
        })}
        {order.map((i) => {
          const piece = puzzle.pieces[i];
          const { at, scale } = placeOf(i);
          const r = rOf(i) * scale;
          const h = arr[i];
          const floats = piece.kind === 'balloon';
          const hp = h && drag?.item !== i ? fr.hookAt(h) : null;
          return (
            <g key={`p${i}`}>
              {hp && <line className="string" x1={hp.x} y1={hp.y} x2={at.x} y2={floats ? at.y + r : at.y - r} />}
              {!hp && floats && <path className="string" fill="none" d={`M${at.x} ${at.y + r} q4 8 0 16 q-4 6 0 12`} />}
              <g
                key={'l' + ticks[i]}
                className={ticks[i] ? landOf(i) : undefined}
                style={ticks[i] ? { animationDuration: 0.34 + noteOf(i) * 0.04 + 's' } : undefined}
              >
                <g className={solved && !still ? 'cheer-wobble' : undefined} style={solved && !still ? { animationDelay: 0.12 + i * 0.07 + 's' } : undefined}>
                  <Bobble
                    x={at.x}
                    y={at.y}
                    r={r}
                    weight={piece.weight}
                    kind={piece.kind}
                    mood={moodOf(i)}
                    revealed={solved}
                    ring={!solved && (hinted === i || tutor === i || pointed === i) ? 'hint' : swapWith === i ? 'swap' : selected === i ? 'selected' : null}
                    twin={pairOf(i)}
                    badgeMin={badgeMin}
                  />
                </g>
              </g>
            </g>
          );
        })}
      </svg>
      {burst && (
        <div className="burst" style={{ left: burst.x, top: burst.y }} aria-hidden="true">
          {(finale ? FINALE_BURST : BURST).map(([dx, dy, rot, delay], k) => {
            const size = (finale ? 32 : 26) * burst.s;
            return (
              <img
                key={k}
                className="burst-p"
                src={
                  finale
                    ? '/art/fluent/' + FINALE_ART[Math.min(world, FINALE_ART.length - 1)][k % 3]
                    : k % 3 === 0
                      ? '/art/fluent/leaf_fluttering_in_wind_3d.png'
                      : '/art/fluent/cherry_blossom_3d.png'
                }
                alt=""
                width={size}
                height={size}
                style={
                  {
                    marginLeft: -size / 2,
                    marginTop: -size / 2,
                    '--dx': dx * burst.s + 'px',
                    '--dy': dy * burst.s + 'px',
                    '--rot': rot + 'deg',
                    animationDelay: delay + 'ms',
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      )}
      {signNode}
      </div>
      {!settled && (
        <p className="status" aria-live="polite">
          {status}
        </p>
      )}
      {showOffer && (
        <div className="offer">
          <button className="primary" onClick={acceptGuide}>
            Turn on Guide
          </button>
          <button onClick={declineGuide}>Not now</button>
        </div>
      )}
      <div className="controls" hidden={solved}>
        <button onClick={undo} disabled={!past.length}>
          Undo
        </button>
        <button onClick={pointed === null ? point : showMe}>{pointed === null ? 'Hint' : 'Show me'}</button>
        <button onClick={showOffer ? acceptGuide : onToggleGuide} aria-pressed={nudge} aria-label="Balance guide" className={showOffer ? 'glow' : undefined}>
          Guide
        </button>
        <button onClick={askRestart} className={sure ? 'confirm' : undefined} aria-label={sure ? 'Tap again to restart' : 'Restart'}>
          {sure ? 'Tap again' : 'Restart'}
        </button>
      </div>
    </div>
  );
}
