import { useState } from 'react';
import { Character, type Mood } from './Character';
import { radius } from './layout';

/** The story in three short beats, at the player's own pace. The last one starts Level 1. */
const BEATS: { text: string; tilt: number; mood: Mood }[] = [
  { text: 'High above the clouds, a garden hangs from the Old Tree.', tilt: 0, mood: 'joy' },
  { text: 'Last night the Great Gust blew through and tangled everything.', tilt: 0.24, mood: 'worried' },
  { text: 'Hang the Bobbles so every branch is still, and the garden will grow again.', tilt: 0, mood: 'joy' },
];
const HOOKS = [-96, 32];
const WEIGHTS = [2, 6];

export function Story({ still, onFinish }: { still: boolean; onFinish: (play: boolean) => void }) {
  const [k, setK] = useState(0);
  const beat = BEATS[k];
  const last = k === BEATS.length - 1;
  const a = beat.tilt;
  const motion = still ? undefined : 'transform 0.9s cubic-bezier(0.3, 1.4, 0.5, 1)';
  return (
    <div className="scrim story-scrim">
      <section className="sheet intro story" role="dialog" aria-modal="true" aria-labelledby="story-title" aria-describedby="story-text">
        <svg className="story-mobile" viewBox="-150 -46 300 150" aria-hidden="true">
          {k === 1 && !still && (
            <g className="gust">
              <path d="M-140 -30 q25 -8 50 0 t50 0" />
              <path d="M-120 -16 q25 -8 50 0 t50 0" />
              <path d="M-150 -2 q25 -8 50 0 t50 0" />
            </g>
          )}
          <line x1={-138} y1={-36} x2={138} y2={-40} className="wood-shadow" />
          <line x1={-138} y1={-38} x2={138} y2={-42} className="branch" />
          <line x1={0} y1={-40} x2={0} y2={0} className="string" />
          <g style={{ transform: `rotate(${a}rad)`, transition: motion }}>
            <line x1={-112} y1={0} x2={112} y2={0} className="beam" />
          </g>
          <circle cx={0} cy={0} r={6} className="pivot" />
          {HOOKS.map((x, i) => {
            const r = radius(WEIGHTS[i]);
            return (
              <g key={i} style={{ transform: `translate(${x * Math.cos(a) - x}px, ${x * Math.sin(a)}px)`, transition: motion }}>
                <line x1={x} y1={0} x2={x} y2={30} className="string" />
                <Character x={x} y={30 + r} r={r} weight={WEIGHTS[i]} kind="plain" mood={beat.mood} />
              </g>
            );
          })}
        </svg>
        <h2 id="story-title">The Hanging Garden</h2>
        <p id="story-text" className="story-text" key={k}>
          {beat.text}
        </p>
        <div className="story-dots" aria-hidden="true">
          {BEATS.map((_, i) => (
            <i key={i} className={i === k ? 'on' : undefined} />
          ))}
        </div>
        {last ? (
          <button className="primary wide" onClick={() => onFinish(true)}>
            Let’s begin
          </button>
        ) : (
          <div className="controls story-controls">
            <button onClick={() => onFinish(false)}>Skip</button>
            <button className="primary" onClick={() => setK(k + 1)}>
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
