import { useState } from 'react';

/** The gently bouncing line the letters sit on, as if they hang too (in em). */
const BOUNCE = [-0.04, 0.03, -0.03, 0.02, -0.02];
let made = 0;

/**
 * Maple, drawn exactly as on the app icon, Android's launch screen and the loading picture (10G). Her thread fades
 * upward, unless `solid` (when a longer thread continues above her, as in the story).
 */
export function Maple({ className, solid = false }: { className?: string; solid?: boolean }) {
  // Each Maple has its own gradient names, so two on screen never borrow each other's.
  const [id] = useState(() => 'maple' + made++);
  return (
    <svg className={className} viewBox="30 2 48 84" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-thread'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity={solid ? 1 : 0} />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
        <radialGradient id={id + '-body'} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#F9D3AD" />
          <stop offset="0.45" stopColor="#F2A65A" />
          <stop offset="0.86" stopColor="#BD8146" />
          <stop offset="1" stopColor="#DA9551" />
        </radialGradient>
      </defs>
      <rect x="53.35" y="2" width="1.3" height="40.5" fill={`url(#${id}-thread)`} />
      <circle cx="54" cy="62" r="20" fill={`url(#${id}-body)`} />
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
  );
}

/** The Bobbles title: soft DynaPuff letters, and the first "o" is Maple hanging on her thread. */
export function Wordmark({ size = 38 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size }} role="img" aria-label="Bobbles">
      <span className="wm-letter" aria-hidden="true">
        B
      </span>
      <Maple className="wm-bobble" />
      {'bbles'.split('').map((ch, k) => (
        <span key={k} className="wm-letter" aria-hidden="true" style={{ transform: `translateY(${BOUNCE[k]}em)` }}>
          {ch}
        </span>
      ))}
    </span>
  );
}
