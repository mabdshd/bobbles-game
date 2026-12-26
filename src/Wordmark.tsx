import { Character } from './Character';

/** The gently bouncing line the letters sit on, as if they hang too (in em). */
const BOUNCE = [-0.04, 0.03, -0.03, 0.02, -0.02];

/** The Bobbles title: soft DynaPuff letters, and the first "o" is Maple, a real Bobble, hanging on her thread. */
export function Wordmark({ size = 38 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size }} role="img" aria-label="Bobbles">
      <span className="wm-letter" aria-hidden="true">
        B
      </span>
      <svg className="wm-bobble" viewBox="0 0 30 48" aria-hidden="true">
        <line x1={15} y1={-6} x2={15} y2={21} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" opacity={0.75} />
        <Character x={15} y={34} r={13} weight={5} kind="plain" mood="calm" badge={false} />
      </svg>
      {'bbles'.split('').map((ch, k) => (
        <span key={k} className="wm-letter" aria-hidden="true" style={{ transform: `translateY(${BOUNCE[k]}em)` }}>
          {ch}
        </span>
      ))}
    </span>
  );
}
