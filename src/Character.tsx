import { useId, type ReactNode } from 'react';
import { BALLOON, PARCEL, lookOf, type Feature, type Top } from './characters';

export type Mood = 'calm' | 'worried' | 'curious' | 'hopeful' | 'joy' | 'held' | 'asleep';
export type Body = 'plain' | 'balloon' | 'wrapped' | 'sleeper';

interface Props {
  x: number;
  y: number;
  r: number;
  weight: number;
  kind: Body;
  mood: Mood;
  revealed?: boolean;
  ring?: 'selected' | 'hint' | 'swap' | null;
  twin?: boolean | number;
  badge?: boolean;
  /** The smallest number badge allowed, so numbers stay readable on crowded levels. */
  badgeMin?: number;
}

/** Mix a colour towards white (t > 0) or black (t < 0). */
function shade(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = t >= 0 ? 255 : 0;
  const k = Math.min(1, Math.abs(t));
  return (
    '#' +
    [16, 8, 0]
      .map((s) => {
        const v = (n >> s) & 255;
        return Math.round(v + (target - v) * k).toString(16).padStart(2, '0');
      })
      .join('')
  );
}

export function Character({ x, y, r, weight, kind, mood, revealed = false, ring = null, twin = false, badge = true, badgeMin = 0 }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const fill = `bb-${uid}`;
  const gloss = `bg-${uid}`;
  const look = lookOf(weight);
  const parcel = kind === 'wrapped' && !revealed;
  // Unopened parcels breathe and blink like a weight-5 Bobble, so even their animation keeps the secret.
  const motion = parcel ? 5 : weight;
  const body = kind === 'balloon' ? BALLOON.body : parcel ? PARCEL.body : look.body;
  const ink = kind === 'balloon' ? BALLOON.ink : parcel ? PARCEL.ink : look.ink;
  const feature = kind === 'balloon' || parcel ? null : look.feature;
  const top: Top | undefined = kind === 'balloon' || parcel ? undefined : look.top;
  // Each Bobble's little personality animation. Sleepers stay still; Bramble bristles only when worried,
  // and Pebble's pebbles wobble only while its branch tips.
  const quirk =
    feature === null || mood === 'asleep'
      ? ''
      : look.quirk === 'q-bristle'
        ? mood === 'worried' ? 'q-bristle' : ''
        : look.quirk === 'q-wobble'
          ? mood === 'worried' || mood === 'curious' || mood === 'hopeful' ? 'q-wobble' : ''
          : look.quirk;
  const quirkDelay = { animationDelay: `${-motion * 0.9}s` };
  const br = Math.max(11, r * 0.42, badgeMin);
  // The number hangs at the bottom like a little tag, so it never covers the smile, even on small Bobbles.
  const by = r + br * 0.35;
  const label = parcel ? '?' : kind === 'balloon' ? `↑${weight}` : String(weight);
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <defs>
        <radialGradient id={fill} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={shade(body, 0.5)} />
          <stop offset="0.45" stopColor={body} />
          <stop offset="0.86" stopColor={shade(body, -0.22)} />
          <stop offset="1" stopColor={shade(body, -0.1)} />
        </radialGradient>
        <radialGradient id={gloss}>
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.9} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
      </defs>
      <g className="breathe" style={{ animationDelay: (-motion * 0.45) + 's' }}>
      <g className={mood === 'joy' ? 'cheer' : undefined} style={{ animationDelay: `${motion * 70}ms` }}>
        {ring && <circle r={r + 6} className={ring === 'hint' ? 'ring-hint' : ring === 'swap' ? 'ring-swap' : 'ring-selected'} />}
        {feature === 'ears' && (
          <g className={quirk || undefined} style={quirkDelay}>
            <circle cx={-r * 0.75} cy={-r * 0.7} r={r * 0.3} fill={`url(#${fill})`} />
            <circle cx={r * 0.75} cy={-r * 0.7} r={r * 0.3} fill={`url(#${fill})`} />
          </g>
        )}
        <circle r={r} fill={`url(#${fill})`} stroke={parcel ? PARCEL.edge : 'none'} strokeWidth={1} />
        {parcel && (
          <g stroke={PARCEL.ribbon} strokeWidth={r * 0.16}>
            <line x1={0} y1={-r} x2={0} y2={r} />
            <line x1={-r} y1={r * 0.08} x2={r} y2={r * 0.08} />
          </g>
        )}
        <ellipse
          cx={-r * 0.36}
          cy={-r * 0.52}
          rx={r * 0.36}
          ry={r * 0.2}
          fill={`url(#${gloss})`}
          transform={`rotate(-30 ${-r * 0.36} ${-r * 0.52})`}
        />
        {top && (
          <g className={quirk || undefined} style={quirkDelay}>
            <TopPiece top={top} r={r} />
          </g>
        )}
        {feature && (
          <g className={feature === 'sprout' || feature === 'antenna' ? quirk || undefined : undefined} style={quirkDelay}>
            <Extras feature={feature} r={r} ink={ink} />
          </g>
        )}
        {feature === 'bow' && quirk && mood !== 'worried' && (
          <g className="q-sing" style={quirkDelay}>
            <Note x={r * 0.95} y={-r * 0.95} s={r * 0.32} ink={ink} />
          </g>
        )}
        <Face mood={mood} r={r} ink={ink} delay={motion * 0.7} />
        {twin === 1 ? (
          <Flower cx={r * 0.72} cy={-r * 0.82} s={r * 0.22} />
        ) : twin !== false && twin !== undefined ? (
          <path d={heart(r * 0.72, -r * 0.82, r * 0.22)} fill="#E86A92" />
        ) : null}
        <g className={badge ? 'badge' : 'badge hidden'}>
          <rect
            x={-br * (label.length > 1 ? 1.35 : 1)}
            y={by - br}
            width={2 * br * (label.length > 1 ? 1.35 : 1)}
            height={2 * br}
            rx={br}
            fill="#FFFDF8"
            stroke={ink}
            strokeWidth={1.3}
          />
          <text y={r * 0.92} className="tummy" fill={ink} fontSize={br * 1.3} textAnchor="middle" dominantBaseline="central">
            {label}
          </text>
        </g>
      </g>
      </g>
    </g>
  );
}

function heart(cx: number, cy: number, s: number): string {
  return `M${cx} ${cy + s * 0.9} C${cx - s * 1.6} ${cy - s * 0.2} ${cx - s * 0.6} ${cy - s * 1.3} ${cx} ${cy - s * 0.4} C${cx + s * 0.6} ${cy - s * 1.3} ${cx + s * 1.6} ${cy - s * 0.2} ${cx} ${cy + s * 0.9}Z`;
}

/** The second pair of twins wears a little flower instead of a heart. */
function Flower({ cx, cy, s }: { cx: number; cy: number; s: number }) {
  return (
    <g>
      {[0, 1, 2, 3, 4].map((k) => {
        const a = (k * 2 * Math.PI) / 5 - Math.PI / 2;
        return <circle key={k} cx={cx + Math.cos(a) * s * 0.7} cy={cy + Math.sin(a) * s * 0.7} r={s * 0.55} fill="#F2B33D" />;
      })}
      <circle cx={cx} cy={cy} r={s * 0.45} fill="#C46A1E" />
    </g>
  );
}

function Extras({ feature, r, ink }: { feature: Feature; r: number; ink: string }) {
  switch (feature) {
    case 'sprout':
      return <ellipse cx={r * 0.55} cy={-r} rx={r * 0.38} ry={r * 0.18} fill="#5E8C61" transform={`rotate(-30 ${r * 0.55} ${-r})`} />;
    case 'freckles':
      return (
        <g fill={ink} opacity={0.35}>
          {[-1, 1].map((s) => (
            <g key={s}>
              <circle cx={s * r * 0.55} cy={r * 0.12} r={r * 0.06} />
              <circle cx={s * r * 0.42} cy={r * 0.24} r={r * 0.06} />
              <circle cx={s * r * 0.66} cy={r * 0.26} r={r * 0.06} />
            </g>
          ))}
        </g>
      );
    case 'blush':
      return (
        <g fill="#E8706A" opacity={0.75}>
          {[-1, 1].map((s) => (
            <ellipse key={s} cx={s * r * 0.5} cy={r * 0.2} rx={r * 0.16} ry={r * 0.09} />
          ))}
        </g>
      );
    case 'brows':
      return (
        <g stroke={ink} strokeWidth={r * 0.07} strokeLinecap="round">
          {[-1, 1].map((s) => (
            <line key={s} x1={s * r * 0.48} y1={-r * 0.4} x2={s * r * 0.18} y2={-r * 0.46} />
          ))}
        </g>
      );
    case 'bow': {
      const cx = r * 0.62;
      const cy = -r * 0.78;
      const w = r * 0.33;
      return (
        <g fill="#E86A92">
          <polygon points={`${cx},${cy} ${cx - w},${cy - w * 0.75} ${cx - w},${cy + w * 0.75}`} />
          <polygon points={`${cx},${cy} ${cx + w},${cy - w * 0.75} ${cx + w},${cy + w * 0.75}`} />
          <circle cx={cx} cy={cy} r={w * 0.3} fill="#C44C74" />
        </g>
      );
    }
    case 'antenna':
      return (
        <g>
          <line x1={-r * 0.45} y1={-r * 0.85} x2={-r * 0.72} y2={-r * 1.32} stroke={ink} strokeWidth={1.6} />
          <circle cx={-r * 0.72} cy={-r * 1.32} r={Math.max(2.5, r * 0.12)} fill="#F2CC8F" />
        </g>
      );
    case 'glasses':
      return (
        <g fill="none" stroke={ink} strokeWidth={1.6}>
          <circle cx={-r * 0.33} cy={-r * 0.15} r={r * 0.23} />
          <circle cx={r * 0.33} cy={-r * 0.15} r={r * 0.23} />
          <line x1={-r * 0.1} y1={-r * 0.15} x2={r * 0.1} y2={-r * 0.15} />
        </g>
      );
    case 'moustache':
      return (
        <path
          d={`M${-r * 0.37} ${r * 0.27} Q${-r * 0.18} ${r * 0.1} 0 ${r * 0.25} Q${r * 0.18} ${r * 0.1} ${r * 0.37} ${r * 0.27} Q${r * 0.18} ${r * 0.4} 0 ${r * 0.33} Q${-r * 0.18} ${r * 0.4} ${-r * 0.37} ${r * 0.27}Z`}
          fill={ink}
        />
      );
    default:
      return null;
  }
}

/** Two dot eyes, each with a little white sparkle. */
function dots(ex: number, ey: number, er: number, ink: string): ReactNode {
  return [-1, 1].map((s) => (
    <g key={s}>
      <circle cx={s * ex} cy={ey} r={er} fill={ink} />
      <circle cx={s * ex - er * 0.35} cy={ey - er * 0.35} r={er * 0.38} fill="#FFFFFF" />
    </g>
  ));
}

function Face({ mood, r, ink, delay = 0 }: { mood: Mood; r: number; ink: string; delay?: number }) {
  const ex = r * 0.33;
  const ey = -r * 0.15;
  const er = Math.max(2, r * 0.115);
  const line = { stroke: ink, strokeWidth: Math.max(1.5, r * 0.07), strokeLinecap: 'round' as const, fill: 'none' };
  let eyes: ReactNode = null;
  let mouth: ReactNode = null;
  let extra: ReactNode = null;
  switch (mood) {
    case 'joy':
      eyes = [-1, 1].map((s) => (
        <path key={s} d={`M${s * ex - r * 0.14} ${ey + r * 0.04} Q${s * ex} ${ey - r * 0.14} ${s * ex + r * 0.14} ${ey + r * 0.04}`} {...line} />
      ));
      mouth = <path d={`M${-r * 0.3} ${r * 0.12} Q0 ${r * 0.5} ${r * 0.3} ${r * 0.12}Z`} fill={ink} />;
      break;
    case 'asleep':
      eyes = [-1, 1].map((s) => (
        <path key={s} d={`M${s * ex - r * 0.13} ${ey} Q${s * ex} ${ey + r * 0.1} ${s * ex + r * 0.13} ${ey}`} {...line} />
      ));
      mouth = <line x1={-r * 0.08} y1={r * 0.26} x2={r * 0.08} y2={r * 0.26} {...line} />;
      extra = <path d={`M${r * 0.75} ${-r * 1.05} h${r * 0.3} l${-r * 0.3} ${r * 0.3} h${r * 0.3}`} {...line} />;
      break;
    case 'worried':
      eyes = dots(ex, ey, er, ink);
      extra = (
        <g>
          {[-1, 1].map((s) => (
            <line key={s} x1={s * r * 0.5} y1={-r * 0.33} x2={s * r * 0.18} y2={-r * 0.48} {...line} />
          ))}
        </g>
      );
      mouth = <path d={`M${-r * 0.24} ${r * 0.3} Q${-r * 0.12} ${r * 0.2} 0 ${r * 0.3} Q${r * 0.12} ${r * 0.4} ${r * 0.24} ${r * 0.3}`} {...line} />;
      break;
    case 'curious':
    case 'held':
      eyes = dots(ex, ey - r * 0.08, mood === 'held' ? er * 1.35 : er, ink);
      mouth = <circle cy={r * 0.27} r={r * 0.1} {...line} />;
      break;
    case 'hopeful':
      eyes = dots(ex, ey, er, ink);
      mouth = <path d={`M${-r * 0.15} ${r * 0.22} Q0 ${r * 0.32} ${r * 0.15} ${r * 0.22}`} {...line} />;
      break;
    default:
      eyes = dots(ex, ey, er, ink);
      mouth = <path d={`M${-r * 0.22} ${r * 0.18} Q0 ${r * 0.36} ${r * 0.22} ${r * 0.18}`} {...line} />;
  }
  return (
    <g>
      <g className={mood === 'joy' || mood === 'asleep' ? undefined : 'eyes'} style={{ animationDelay: delay + 's' }}>
        {eyes}
      </g>
      {mouth}
      {extra}
    </g>
  );
}

/** Something on top that changes the outline (Batch 7): every Bobble stays recognisable as a silhouette. */
function TopPiece({ top, r }: { top: Top; r: number }) {
  switch (top) {
    case 'hat':
      return (
        <g transform={`rotate(-8 0 ${-r * 0.8})`}>
          <path
            d={`M${-r * 0.42} ${-r * 0.8} Q${-r * 0.4} ${-r * 1.22} 0 ${-r * 1.22} Q${r * 0.4} ${-r * 1.22} ${r * 0.42} ${-r * 0.8} Z`}
            fill="#E9C46A"
            stroke="#B8923E"
            strokeWidth={1}
          />
          <path d={`M${-r * 0.41} ${-r * 0.9} Q0 ${-r * 0.97} ${r * 0.41} ${-r * 0.9}`} stroke="#5E9E62" strokeWidth={r * 0.09} fill="none" />
          <ellipse cx={0} cy={-r * 0.8} rx={r * 0.88} ry={r * 0.16} fill="#F0D27E" stroke="#B8923E" strokeWidth={1} />
        </g>
      );
    case 'leaf': {
      const s = r * 0.42;
      const shape = [
        [0, -1], [0.18, -0.6], [0.55, -0.75], [0.42, -0.4], [0.75, -0.25], [0.35, -0.15], [0.12, 0],
        [-0.12, 0], [-0.35, -0.15], [-0.75, -0.25], [-0.42, -0.4], [-0.55, -0.75], [-0.18, -0.6],
      ];
      const pts = shape.map(([x, y]) => `${x * s},${y * s}`).join(' ');
      return (
        <g transform={`translate(${-r * 0.42} ${-r * 0.82}) rotate(-24)`}>
          <line x1={0} y1={0} x2={0} y2={s * 0.35} stroke="#8A3A1C" strokeWidth={1.4} />
          <polygon points={pts} fill="#D9532B" stroke="#A33A1A" strokeWidth={0.8} />
        </g>
      );
    }
    case 'spikes': {
      const p = (a: number, d: number) => `${Math.cos(a) * d * r},${Math.sin(a) * d * r}`;
      return (
        <g fill="#6B4A33">
          {[-112, -90, -68].map((deg) => {
            const a = (deg * Math.PI) / 180;
            return <polygon key={deg} points={`${p(a - 0.12, 0.9)} ${p(a, 1.36)} ${p(a + 0.12, 0.9)}`} />;
          })}
        </g>
      );
    }
    case 'pebbles':
      return (
        <g stroke="#6E685C" strokeWidth={1}>
          <ellipse cx={0} cy={-r * 1.04} rx={r * 0.3} ry={r * 0.14} fill="#9A9487" />
          <ellipse cx={r * 0.04} cy={-r * 1.24} rx={r * 0.19} ry={r * 0.1} fill="#BDB7AA" />
          <ellipse cx={-r * 0.03} cy={-r * 1.28} rx={r * 0.07} ry={r * 0.03} fill="#FFFFFF" stroke="none" opacity={0.6} />
        </g>
      );
    case 'moss':
      return (
        <g>
          {[-125, -90, -55].map((deg) => {
            const a = (deg * Math.PI) / 180;
            const size = r * 0.24;
            const cx = Math.cos(a) * r * 0.86;
            const cy = Math.sin(a) * r * 0.86;
            return (
              <g key={deg} transform={`rotate(${deg + 90} ${cx} ${cy})`}>
                <ellipse cx={cx} cy={cy} rx={size * 1.35} ry={size * 0.7} fill="#6E8F55" />
                <ellipse cx={cx - size * 0.3} cy={cy - size * 0.2} rx={size * 0.6} ry={size * 0.3} fill="#8DB06B" />
              </g>
            );
          })}
        </g>
      );
    default:
      return null;
  }
}

/** Wren's little music note, floating up now and then. */
function Note({ x, y, s, ink }: { x: number; y: number; s: number; ink: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={ink}>
      <ellipse cx={0} cy={0} rx={s * 0.5} ry={s * 0.36} transform="rotate(-20)" />
      <rect x={s * 0.38} y={-s * 1.5} width={s * 0.14} height={s * 1.5} />
      <path d={`M${s * 0.52} ${-s * 1.5} q${s * 0.5} ${s * 0.25} ${s * 0.35} ${s * 0.8}`} stroke={ink} strokeWidth={s * 0.14} fill="none" />
    </g>
  );
}
