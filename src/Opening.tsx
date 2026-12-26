import { useEffect, useRef, useState } from 'react';
import { Wordmark } from './Wordmark';

type Phase = 'wait' | 'fly' | 'hold' | 'out';

/**
 * The opening (10C). The boot picture in index.html (Maple swinging on her thread) is redrawn here at exactly the
 * same size and place, so the hand-over is invisible. Then Maple flies into her place as the "o" of Bobbles, the
 * letters appear around her, and after a moment the title fades into the garden. A tap skips it.
 */
export function Opening({ still, ready, onDone }: { still: boolean; ready: boolean; onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>('wait');
  const flyer = useRef<SVGSVGElement>(null);
  const word = useRef<HTMLDivElement>(null);
  // Continue the boot picture's swing where it is, rather than restarting it.
  const [swing] = useState(() => `-${Math.round(performance.now() % 2200)}ms`);

  // Wait for the title font (a moment at most), then Maple flies into her place in the word (GPU only).
  useEffect(() => {
    let cancelled = false;
    let anim: Animation | null = null;
    const font = document.fonts.load('600 62px DynaPuff').catch(() => undefined);
    const ready = Promise.race([font, new Promise((r) => window.setTimeout(r, 700))]);
    void ready.then(() => {
      if (cancelled) return;
      const fly = flyer.current;
      const slot = word.current?.querySelector('.wm-bobble');
      if (still || !fly || !slot) {
        setPhase('hold');
        return;
      }
      const r = slot.getBoundingClientRect();
      const u = Math.min(r.width / 30, r.height / 48);
      const cx = r.left + (r.width - 30 * u) / 2 + 15 * u;
      const cy = r.top + (r.height - 48 * u) / 2 + 34 * u;
      const k = (13 * u) / 40;
      const left = (window.innerWidth - 96) / 2;
      const top = (window.innerHeight - 168) / 2;
      const from = getComputedStyle(fly).transform;
      setPhase('fly');
      anim = fly.animate(
        [{ transform: from === 'none' ? 'none' : from }, { transform: `translate(${cx - left - 48}px, ${cy - top - 120 * k}px) scale(${k})` }],
        { duration: 900, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' },
      );
      anim.onfinish = () => {
        if (!cancelled) setPhase('hold');
      };
    });
    return () => {
      cancelled = true;
      anim?.cancel();
    };
  }, [still]);

  // Hold the title while the game gets ready behind it: at least 1.5 s, until the pictures and sounds are ready,
  // and never longer than 2.2 s. Then fade into the garden. A tap skips at any moment.
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (phase !== 'hold') return;
    const min = window.setTimeout(() => setHeld(true), 1500);
    const cap = window.setTimeout(() => setPhase('out'), 2200);
    return () => {
      window.clearTimeout(min);
      window.clearTimeout(cap);
    };
  }, [phase]);
  useEffect(() => {
    if (phase === 'hold' && held && ready) setPhase('out');
  }, [phase, held, ready]);
  useEffect(() => {
    if (phase !== 'out') return;
    const t = window.setTimeout(onDone, 600);
    return () => window.clearTimeout(t);
  }, [phase]);

  return (
    <div className={'opening ' + phase} onClick={() => setPhase((p) => (p === 'out' ? p : 'out'))} role="presentation">
      <div className="op-title" ref={word}>
        <Wordmark size={62} />
        <p className="op-sub">The Hanging Garden</p>
      </div>
      <svg ref={flyer} className="op-maple" viewBox="30 2 48 84" style={{ animationDelay: swing }} aria-hidden="true">
        <defs>
          <linearGradient id="op-thread" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#43294A" stopOpacity="0" />
            <stop offset="1" stopColor="#43294A" />
          </linearGradient>
          <radialGradient id="op-body" cx="0.36" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#F9D3AD" />
            <stop offset="0.45" stopColor="#F2A65A" />
            <stop offset="0.86" stopColor="#BD8146" />
            <stop offset="1" stopColor="#DA9551" />
          </radialGradient>
        </defs>
        <rect x="53.35" y="2" width="1.3" height="40.5" fill="url(#op-thread)" />
        <circle cx="54" cy="62" r="20" fill="url(#op-body)" />
        <ellipse cx="46.8" cy="51.6" rx="7.2" ry="4" fill="#FFFFFF" opacity="0.35" transform="rotate(-30 46.8 51.6)" />
        <polygon
          transform="translate(45.6 45.6) rotate(-24)"
          points="0,-8.4 1.5,-5 4.6,-6.3 3.5,-3.4 6.3,-2.1 2.9,-1.3 1,0 -1,0 -2.9,-1.3 -6.3,-2.1 -3.5,-3.4 -4.6,-6.3 -1.5,-5"
          fill="#D9532B"
        />
        <path d="M44.6 59.8 Q47.4 56.2 50.2 59.8 M57.8 59.8 Q60.6 56.2 63.4 59.8" fill="none" stroke="#4A2A10" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M48 64.4 Q54 72 60 64.4Z" fill="#4A2A10" />
        <ellipse cx="44" cy="66" rx="3.2" ry="1.8" fill="#E8706A" opacity="0.75" />
        <ellipse cx="64" cy="66" rx="3.2" ry="1.8" fill="#E8706A" opacity="0.75" />
      </svg>
    </div>
  );
}
