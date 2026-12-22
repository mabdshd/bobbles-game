import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import {
  emptyArrangement, forces, freeHooks, hint, hookKey, isSolved, lift, place, sameHook,
  type Arrangement, type Hook, type Puzzle,
} from './engine/engine';
import { Character, type Mood } from './Character';
import { TRAY_H, fitView, frame, pieceAt, pushes, radius, trayAt, viewFor, type Pt, type View } from './layout';
import type { Settings } from './progress';
import * as sound from './sound';
import { Scene, branchYAt } from './scenes';

export interface Solve {
  moves: number;
  hints: number;
  helped: boolean;
  seconds: number;
  arr: Arrangement;
}

interface Props {
  puzzle: Puzzle;
  level: number;
  world: number;
  settings: Settings;
  onSolved: (s: Solve) => void;
}

const MAX_ANGLE = 0.25;
const PER_UNIT = 0.035;
const STIFF = 60;
const DAMP = 9;
const SNAP = 64;

function prefersStill(setting: boolean): boolean {
  if (setting) return true;
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function Play({ puzzle, level, world, settings, onSolved }: Props) {
  const [arr, setArr] = useState<Arrangement>(() => emptyArrangement(puzzle));
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ item: number; at: Pt } | null>(null);
  const [nudge, setNudge] = useState(false);
  const [moves, setMoves] = useState(0);
  const [hints, setHints] = useState(0);
  const [hinted, setHinted] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const [angles, setAngles] = useState<number[]>(() => puzzle.beams.map(() => 0));
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const ang = useRef<number[]>(puzzle.beams.map(() => 0));
  const vel = useRef<number[]>(puzzle.beams.map(() => 0));
  const wasLevel = useRef<boolean[]>(puzzle.beams.map(() => false));
  const reported = useRef(false);
  const started = useRef(performance.now());
  const timer = useRef<number | undefined>(undefined);
  const press = useRef<{ item: number | null; start: Pt; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const still = prefersStill(settings.reduceMotion);

  const buzz = (pattern: number | number[]) => {
    if (settings.vibration) navigator.vibrate?.(pattern);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setBox({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The view glides to the top half once the celebration is over.
  const goal = useMemo(() => fitView(viewFor(puzzle), box, settled), [puzzle, box, settled]);
  const [view, setView] = useState<View>(goal);
  const viewRef = useRef<View>(goal);
  const wasSettled = useRef(settled);
  useEffect(() => {
    const animate = wasSettled.current !== settled && !still;
    wasSettled.current = settled;
    if (!animate) {
      viewRef.current = goal;
      setView(goal);
      return;
    }
    const from = viewRef.current;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 550);
      const e = 1 - Math.pow(1 - k, 3);
      const v: View = {
        x: lerp(from.x, goal.x, e),
        y: lerp(from.y, goal.y, e),
        w: lerp(from.w, goal.w, e),
        h: lerp(from.h, goal.h, e),
        trayTop: lerp(from.trayTop, goal.trayTop, e),
      };
      viewRef.current = v;
      setView(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [goal, settled, still]);

  const free = useMemo(() => freeHooks(puzzle), [puzzle]);
  const f = useMemo(() => forces(puzzle, arr), [puzzle, arr]);
  const solved = useMemo(() => isSolved(puzzle, arr), [puzzle, arr]);
  const targets = useMemo(
    () => f.torque.map((t) => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, t * PER_UNIT))),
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
    const newly = nowLevel.some((l, b) => l && !wasLevel.current[b]);
    wasLevel.current = nowLevel;
    if (solved) {
      if (!reported.current) {
        reported.current = true;
        sound.tune(puzzle.pieces.map((p) => p.weight));
        buzz([20, 60, 30]);
        const payload: Solve = {
          moves,
          hints,
          helped: hints > 0,
          seconds: Math.round((performance.now() - started.current) / 1000),
          arr,
        };
        timer.current = window.setTimeout(() => {
          setSettled(true);
          onSolved(payload);
        }, still ? 300 : 1400);
      }
    } else if (newly) {
      sound.level();
      buzz(10);
    }
  });

  const fr = frame(puzzle, angles);
  const trayItems = arr.flatMap((h, i) => (h ? [] : [i]));
  const occupied = new Set(arr.flatMap((h) => (h ? [hookKey(h)] : [])));
  const push = pushes(puzzle, arr);

  const placeOf = (i: number): { at: Pt; scale: number } => {
    if (drag?.item === i) return { at: drag.at, scale: 1 };
    const h = arr[i];
    if (h) return { at: pieceAt(fr, h, radius(puzzle.pieces[i].weight), puzzle.pieces[i].kind === 'balloon'), scale: 1 };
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

  const pieceUnder = (pt: Pt): number | null => {
    for (let i = puzzle.pieces.length - 1; i >= 0; i--) {
      const { at, scale } = placeOf(i);
      if (Math.hypot(pt.x - at.x, pt.y - at.y) <= radius(puzzle.pieces[i].weight) * scale + 10) return i;
    }
    return null;
  };

  const nearestHook = (pt: Pt, item: number): Hook | null => {
    const piece = puzzle.pieces[item];
    const r = radius(piece.weight);
    let best: Hook | null = null;
    let bestD = SNAP;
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
    if (target === 'tray') {
      if (arr[item]) {
        setArr(lift(arr, item));
        sound.pickUp();
      }
      return;
    }
    if (sameHook(arr[item], target)) return; // dropped back where it was: not a move
    const next = place(puzzle, arr, item, target);
    if (next !== arr) {
      setArr(next);
      setMoves((m) => m + 1);
      sound.tock(puzzle.pieces[item].weight);
    }
  };

  const dropAt = (pt: Pt, item: number) => {
    const h = nearestHook(pt, item);
    commit(item, h ?? (pt.y > view.trayTop ? 'tray' : null));
  };

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (solved) return;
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
    if (!pr.moved) sound.pickUp();
    pr.moved = true;
    setSelected(null);
    setDrag({ item: pr.item, at: pt });
  };

  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    const pr = press.current;
    press.current = null;
    if (!pr) return;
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

  const showMe = () => {
    const h = hint(puzzle, arr);
    if (!h) return;
    setHints((n) => n + 1);
    setMoves((m) => m + 1);
    setSelected(null);
    setHinted(h.item);
    setArr(place(puzzle, arr, h.item, h.hook));
    sound.tock(puzzle.pieces[h.item].weight);
  };

  const startOver = () => {
    setArr(emptyArrangement(puzzle));
    setSelected(null);
    setHinted(null);
  };

  let status = '';
  if (solved) status = 'Level! Everyone is happy.';
  else if (level <= 3 && arr.every((h) => !h)) status = 'Drag a friend onto a hook, or tap them and then a hook.';
  else if (trayItems.length) status = trayItems.length === 1 ? '1 friend left to hang' : `${trayItems.length} friends left to hang`;
  else if (f.load.some((l) => l <= 0)) status = 'Something is floating away: it needs more weight than lift.';
  else {
    const b = f.torque.findIndex((t) => t !== 0);
    if (b < 0) status = 'Twins want to hang on the same beam.';
    else if (!nudge) status = 'Not level yet.';
    else {
      const t = f.torque[b];
      status = `${b === 0 ? 'Top beam' : 'Small beam'}: ${t > 0 ? 'right' : 'left'} side pushes ${Math.abs(t)} more.`;
    }
  }
  if (settings.showMoves && !solved) status += ` · ${moves} ${moves === 1 ? 'move' : 'moves'}`;

  const active = drag?.item ?? selected;
  const dropTarget = drag ? nearestHook(drag.at, drag.item) : null;
  const order = puzzle.pieces.map((_, i) => i).sort((a, b) => (a === drag?.item ? 1 : 0) - (b === drag?.item ? 1 : 0));

  return (
    <div className="play">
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
          setDrag(null);
        }}
        role="img"
        aria-label={`Level ${level}. ${status}`}
      >
        <Scene v={view} world={world} />
        {!settled && <rect className="tray" x={view.x} y={view.trayTop} width={view.w} height={TRAY_H} rx={20} />}
        {puzzle.beams.map((beam, b) => {
          const pv = fr.pivots[b];
          const L = fr.hookAt({ beam: b, side: -1, dist: beam.reach + 0.35 });
          const R = fr.hookAt({ beam: b, side: 1, dist: beam.reach + 0.35 });
          const top = b === 0 || !beam.hang ? { x: pv.x, y: branchYAt(view, pv.x) } : fr.hookAt(beam.hang);
          return (
            <g key={`b${b}`}>
              <line className="string" x1={top.x} y1={top.y} x2={pv.x} y2={pv.y} />
              <line className={b === 0 ? 'beam' : 'beam small'} x1={L.x} y1={L.y} x2={R.x} y2={R.y} />
              <circle className="pivot" cx={pv.x} cy={pv.y} r={b === 0 ? 6 : 4.5} />
              {nudge && !solved && (
                <text className="push" x={pv.x} y={pv.y - 14} textAnchor="middle">
                  {`${push[b].left} · ${push[b].right}`}
                </text>
              )}
            </g>
          );
        })}
        {!solved &&
          free
            .filter((h) => !occupied.has(hookKey(h)))
            .map((h) => {
              const p = fr.hookAt(h);
              return <circle key={`h${hookKey(h)}`} className="hook" cx={p.x} cy={p.y + 5} r={4.5} />;
            })}
        {active !== null &&
          !solved &&
          free
            .filter((h) => !occupied.has(hookKey(h)))
            .map((h) => {
              const piece = puzzle.pieces[active];
              const r = radius(piece.weight);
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
        {puzzle.sleepers.map((s, k) => {
          const r = radius(s.weight);
          const c = pieceAt(fr, s.hook, r, false);
          const hp = fr.hookAt(s.hook);
          return (
            <g key={`s${k}`}>
              <line className="string" x1={hp.x} y1={hp.y} x2={c.x} y2={c.y - r} />
              <Character x={c.x} y={c.y} r={r} weight={s.weight} kind="sleeper" mood={solved ? 'joy' : 'asleep'} />
            </g>
          );
        })}
        {order.map((i) => {
          const piece = puzzle.pieces[i];
          const { at, scale } = placeOf(i);
          const r = radius(piece.weight) * scale;
          const h = arr[i];
          const floats = piece.kind === 'balloon';
          const hp = h && drag?.item !== i ? fr.hookAt(h) : null;
          return (
            <g key={`p${i}`}>
              {hp && <line className="string" x1={hp.x} y1={hp.y} x2={at.x} y2={floats ? at.y + r : at.y - r} />}
              {!hp && floats && <path className="string" fill="none" d={`M${at.x} ${at.y + r} q4 8 0 16 q-4 6 0 12`} />}
              <Character
                x={at.x}
                y={at.y}
                r={r}
                weight={piece.weight}
                kind={piece.kind}
                mood={moodOf(i)}
                revealed={solved}
                ring={hinted === i ? 'hint' : selected === i ? 'selected' : null}
                twin={piece.twin !== undefined}
              />
            </g>
          );
        })}
      </svg>
      {!settled && (
        <p className="status" aria-live="polite">
          {status}
        </p>
      )}
      <div className="controls" hidden={solved}>
        <button onClick={() => setNudge(!nudge)} aria-pressed={nudge}>
          Nudge
        </button>
        <button onClick={showMe}>Show me</button>
        <button onClick={startOver}>Start over</button>
      </div>
    </div>
  );
}
