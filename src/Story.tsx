import { useEffect, useRef, useState } from 'react';
import { Maple } from './Wordmark';

/**
 * The story, told with the real garden (10I). The camera rises past every grove to the sleeping Old Tree; the Great
 * Gust blows through the groves as the camera sinks back down to the player's grove; then Maple drops in on her thread
 * to ask for help. Tap anywhere to continue. All movement is GPU only: the camera moves the garden as one picture.
 */
const BEATS = [
  'High above the clouds, a garden hangs from the Old Tree.',
  'Last night the Great Gust blew through and tangled everything.',
  'Hang the Bobbles so every branch is still, and the garden will grow again.',
];

/** Wind streaks for the Great Gust: [top in % of the screen, width in px, delay in s]. */
const STREAKS: [number, number, number][] = [
  [16, 140, 0], [28, 90, 0.5], [41, 170, 0.2], [53, 110, 0.8], [64, 150, 0.35], [35, 80, 1.1],
];
/** Leaves torn loose by the gust: [top in % of the screen, delay in s]. */
const LEAVES: [number, number][] = [
  [24, 0.1], [47, 0.7], [58, 1.2], [33, 1.6],
];
const LEAF = '/art/fluent/leaf_fluttering_in_wind_3d.png';

export function Story({ still, onFinish }: { still: boolean; onFinish: (play: boolean) => void }) {
  const calm = still || (typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [k, setK] = useState(0);
  const last = k === BEATS.length - 1;
  const pan = useRef<Animation | null>(null);

  /**
   * Moves the camera so `selector` sits in the open sky between the title and the story card. The garden is scrolled
   * there at once, then shown sliding from where the camera was (a GPU transform), so nothing is redrawn each frame.
   */
  const look = (selector: string, ms: number) => {
    const scroller = document.querySelector<HTMLElement>('.garden-scroll');
    const col = scroller?.querySelector<HTMLElement>('.garden-col');
    const el = document.querySelector<HTMLElement>(selector);
    if (!scroller || !col || !el) return;
    const t = getComputedStyle(col).transform;
    const ty = t && t !== 'none' ? new DOMMatrixReadOnly(t).m42 : 0;
    const v = scroller.scrollTop - ty;
    const r = el.getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    const h = scroller.clientHeight;
    const centre = 120 + (h - 420) / 2;
    const max = Math.max(0, scroller.scrollHeight - h);
    const to = Math.max(0, Math.min(max, Math.round(v + r.top - s.top + r.height / 2 - centre)));
    pan.current?.cancel();
    pan.current = null;
    scroller.scrollTop = to;
    if (calm || ms <= 0 || Math.abs(to - v) < 2) return;
    pan.current = col.animate([{ transform: `translateY(${to - v}px)` }, { transform: 'none' }], {
      duration: ms,
      easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
    });
  };

  // The camera: up to the Old Tree, then down through the gust to the player's grove, then settle there.
  useEffect(() => {
    const target = k === 0 ? '.grove.summit' : '#grove-current';
    const ms = k === 0 ? 2600 : k === 1 ? 3200 : 700;
    const t = window.setTimeout(() => look(target, ms), k === 0 ? 350 : 0);
    return () => window.clearTimeout(t);
  }, [k]);

  // The Great Gust: every island swings hard and the plants bend while it blows.
  useEffect(() => {
    if (k !== 1 || calm) return;
    const g = document.querySelector('.garden');
    g?.classList.add('gusty');
    return () => g?.classList.remove('gusty');
  }, [k]);

  useEffect(() => () => pan.current?.cancel(), []);

  const next = () => {
    if (!last) setK(k + 1);
  };

  return (
    <div className="story-stage" role="dialog" aria-modal="true" aria-label="The story of the Hanging Garden" onClick={next}>
      {k === 1 && !calm && (
        <div className="gust-layer" aria-hidden="true">
          {STREAKS.map(([top, w, d], i) => (
            <i key={i} className="streak" style={{ top: top + '%', width: w, animationDelay: d + 's' }} />
          ))}
          {LEAVES.map(([top, d], i) => (
            <img key={'l' + i} className="gust-leaf" src={LEAF} alt="" style={{ top: top + '%', animationDelay: d + 's' }} />
          ))}
        </div>
      )}
      <section className={'story-band' + (last ? ' last' : '')} onClick={(e) => e.stopPropagation()}>
        {last && (
          <div className="story-maple" aria-hidden="true">
            <Maple className="story-maple-art" solid />
          </div>
        )}
        <p className="story-line" key={k} aria-live="polite">
          {BEATS[k]}
        </p>
        {last ? (
          <button className="primary wide" onClick={() => onFinish(true)}>
            Let’s begin
          </button>
        ) : (
          <div className="story-row">
            <button className="story-skip" onClick={() => onFinish(false)}>
              Skip
            </button>
            <span className="story-dots" aria-hidden="true">
              {BEATS.map((_, i) => (
                <i key={i} className={i === k ? 'on' : undefined} />
              ))}
            </span>
            <button className="primary story-next" onClick={next}>
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
