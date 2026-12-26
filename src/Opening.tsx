import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Wordmark } from './Wordmark';
import { perfMark } from './perf';

type Phase = 'wait' | 'fly' | 'hold' | 'out';

/** Maple's flight into the title, and the title's glide into the garden (ms). */
const FLY_MS = 900;
const GLIDE_MS = 750;
/** The title stands still at least HOLD_MIN and at most HOLD_CAP while the garden is prepared behind it. */
const HOLD_MIN = 1400;
const HOLD_CAP = 3200;
/** Heavy work starts this long after Maple lands, when the letters have finished appearing and nothing moves. */
const QUIET_AFTER = 450;

/** The loading picture from index.html. It lives outside the app, so React never redraws it: this very Maple flies. */
function bootEl(): HTMLElement | null {
  return document.getElementById('boot');
}

/** The box around an element's text (a paragraph's own box is as wide as the screen). */
function textBox(el: Element): DOMRect {
  const r = document.createRange();
  r.selectNodeContents(el);
  return r.getBoundingClientRect();
}

/** The opening's Maple and the garden title's Maple swing in step, so nothing jumps when one takes over. */
function syncSwing(from: Element, to: Element): void {
  const find = (el: Element) => el.getAnimations().find((x) => (x as CSSAnimation).animationName === 'wm-swing');
  const a = from.querySelector('.wm-bobble');
  const b = to.querySelector('.wm-bobble');
  const sa = a ? find(a) : undefined;
  const sb = b ? find(b) : undefined;
  // The opening's swing starts 1.25 s into its cycle (Maple upright); the garden's starts at 0.
  if (sa && sb && sa.currentTime !== null) sb.currentTime = Number(sa.currentTime) + 1250;
}

/**
 * The opening (10G): one continuous scene with no cuts. Android's launch screen shows Maple; the loading picture is the
 * same Maple in the same place; she flies into her place as the "o" of Bobbles while the letters appear. The title then
 * stands still while the garden is drawn and the pictures and sounds are prepared behind it (heavy work only while
 * nothing moves), and finally glides up into its place at the top of the garden as the sky clears. A tap skips it.
 */
export function Opening({ still, ready, onStill, onDone }: { still: boolean; ready: boolean; onStill: () => void; onDone: () => void }) {
  const calm = still || (typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [phase, setPhase] = useState<Phase>('wait');
  const [skipped, setSkipped] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [held, setHeld] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const cb = useRef({ onStill, onDone });
  useEffect(() => {
    cb.current = { onStill, onDone };
  });

  useEffect(() => {
    perfMark('opening: ' + phase);
  }, [phase]);

  // Whatever happens, the opening never stands in the way for long.
  useEffect(() => {
    const t = window.setTimeout(() => {
      bootEl()?.remove();
      cb.current.onStill();
      cb.current.onDone();
    }, 8000);
    return () => window.clearTimeout(t);
  }, []);

  // Once Maple is the title's own Maple, the loading picture goes, before the next paint, so she is never missing.
  useLayoutEffect(() => {
    if (phase === 'hold' || phase === 'out') bootEl()?.remove();
  }, [phase]);

  /** Where the loading picture must go (as a transform) for Maple to sit exactly in her place in the title. */
  const slotPose = (): string | null => {
    const boot = bootEl();
    const fly = boot?.querySelector('svg');
    const slot = title.current?.querySelector('.wm-bobble');
    if (!boot || !fly || !slot) return null;
    const b = boot.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    const w = fly.clientWidth || 96;
    const h = fly.clientHeight || 168;
    const left = b.left + (b.width - w) / 2;
    const top = b.top + (b.height - h) / 2;
    const k = s.width / w;
    return `translate(${(s.left + s.width / 2 - left - w / 2).toFixed(1)}px, ${(s.top - top).toFixed(1)}px) scale(${k.toFixed(4)})`;
  };

  // Wait for the title font (a moment at most), then Maple flies into her place in the word (GPU only).
  useEffect(() => {
    let cancelled = false;
    const land = () => {
      if (!cancelled) setPhase((p) => (p === 'out' ? p : 'hold'));
    };
    const font = document.fonts ? document.fonts.load('600 62px DynaPuff').catch(() => undefined) : Promise.resolve(undefined);
    void Promise.race([font, new Promise((r) => window.setTimeout(r, 1200))]).then(() => {
      if (cancelled) return;
      const fly = bootEl()?.querySelector('svg');
      const target = slotPose();
      if (calm || !fly || !target) {
        land();
        return;
      }
      setPhase((p) => (p === 'out' ? p : 'fly'));
      const from = getComputedStyle(fly).transform;
      const a = fly.animate([{ transform: from === 'none' ? 'none' : from }, { transform: target }], {
        duration: FLY_MS,
        easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
        fill: 'forwards',
      });
      a.onfinish = () => {
        // If the title moved while she flew (a late font), she glides the last few pixels before landing.
        const again = slotPose();
        if (cancelled || !again || again === target) {
          land();
          return;
        }
        const fix = fly.animate([{ transform: target }, { transform: again }], { duration: 160, easing: 'ease-out', fill: 'forwards' });
        fix.onfinish = land;
      };
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The title stands still: first the letters finish, then the garden is drawn and the pictures and sounds prepared.
  // It moves on when all is ready (at least HOLD_MIN, at most HOLD_CAP).
  useEffect(() => {
    if (phase !== 'hold') return;
    const q = window.setTimeout(() => setQuiet(true), calm ? 0 : QUIET_AFTER);
    const min = window.setTimeout(() => setHeld(true), HOLD_MIN);
    const cap = window.setTimeout(() => setPhase('out'), HOLD_CAP);
    return () => {
      window.clearTimeout(q);
      window.clearTimeout(min);
      window.clearTimeout(cap);
    };
  }, [phase]);
  useEffect(() => {
    if (quiet) cb.current.onStill();
  }, [quiet]);
  useEffect(() => {
    if (phase === 'hold' && held && ready) setPhase('out');
  }, [phase, held, ready]);

  // The title glides into its place at the top of the garden while the sky clears. Only one title is ever visible:
  // the garden's own title appears at the exact moment this one lands on it.
  useEffect(() => {
    if (phase !== 'out') return;
    cb.current.onStill();
    let t = 0;
    let r2 = 0;
    const done = () => cb.current.onDone();
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        const wm = title.current?.querySelector<HTMLElement>('.wordmark');
        const sub = title.current?.querySelector<HTMLElement>('.op-sub');
        const toWm = document.querySelector<HTMLElement>('.brand .wordmark');
        const toSub = document.querySelector<HTMLElement>('.brand .brand-sub');
        if (calm || !wm || !sub || !toWm || !toSub || !sky.current) {
          root.current?.classList.add('fade');
          t = window.setTimeout(done, 420);
          return;
        }
        syncSwing(wm, toWm);
        const move = (el: HTMLElement, a: DOMRect, b: DOMRect, origin: string, color: string) => {
          el.style.transformOrigin = origin;
          return el.animate(
            [
              { transform: 'none', color: getComputedStyle(el).color },
              { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / Math.max(1, a.width)})`, color },
            ],
            { duration: GLIDE_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
          );
        };
        const glide = move(wm, wm.getBoundingClientRect(), toWm.getBoundingClientRect(), '0 0', getComputedStyle(toWm).color);
        const box = sub.getBoundingClientRect();
        const st = textBox(sub);
        move(sub, st, textBox(toSub), `${st.left - box.left}px ${st.top - box.top}px`, getComputedStyle(toSub).color);
        sky.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GLIDE_MS, easing: 'ease-in-out', fill: 'forwards' });
        glide.onfinish = done;
        t = window.setTimeout(done, GLIDE_MS + 400);
      });
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      window.clearTimeout(t);
    };
  }, [phase]);

  /** A tap skips straight to the glide. */
  const skip = () => {
    if (phase === 'out') return;
    setSkipped(true);
    cb.current.onStill();
    setPhase('out');
  };

  return (
    <div ref={root} className={'opening ' + phase + (skipped ? ' skip' : '')} onClick={skip} role="presentation">
      <div className="op-sky" ref={sky} />
      <div className="op-title" ref={title}>
        <Wordmark size={62} />
        <p className="op-sub">The Hanging Garden</p>
      </div>
    </div>
  );
}
