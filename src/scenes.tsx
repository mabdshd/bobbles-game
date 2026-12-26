import type { View } from './layout';

/** The branch every mobile hangs from sits this far below the top of the view. */
const BRANCH_Y = 30;
const ART = '/art/fluent/';

interface Palette {
  sky: string;
  bottom: string;
  far: string;
  near: string;
  leaf: string;
  leaf2: string;
  sun: 'high' | 'low' | 'none';
  night: boolean;
}

/** One palette per grove, following one day from dawn to night. */
const PALETTES: Palette[] = [
  { sky: '#F8D9C6', bottom: '#EAF3F5', far: '#C8DFC0', near: '#A9CFA0', leaf: '#5F9E62', leaf2: '#A6D49A', sun: 'high', night: false },
  { sky: '#C9E4F6', bottom: '#F0F8EF', far: '#CFE2C6', near: '#B7D6AD', leaf: '#5F9E62', leaf2: '#9CCB98', sun: 'high', night: false },
  { sky: '#D9E2EE', bottom: '#F2EEF6', far: '#C9C3DC', near: '#B3ADCF', leaf: '#6F8F7A', leaf2: '#A3C0AC', sun: 'none', night: false },
  { sky: '#B9DDF7', bottom: '#EAF6FD', far: '#FFFFFF', near: '#F2F8FC', leaf: '#5F9E62', leaf2: '#A6D49A', sun: 'high', night: false },
  { sky: '#F6D28F', bottom: '#FBEEDC', far: '#EBD3A8', near: '#DDBE88', leaf: '#8FAE5A', leaf2: '#CBD487', sun: 'high', night: false },
  { sky: '#F3B9C4', bottom: '#E6DCF2', far: '#DCE9CF', near: '#C6DDB5', leaf: '#E98FAE', leaf2: '#F7C6D5', sun: 'low', night: false },
  { sky: '#1E2848', bottom: '#46557F', far: '#3A4670', near: '#2F3A60', leaf: '#5E8A72', leaf2: '#86B096', sun: 'none', night: true },
];

function branchPoint(v: View, t: number): { x: number; y: number } {
  const x0 = v.x - 40;
  const x1 = 48;
  const y = v.y + BRANCH_Y;
  const y0 = y + 8;
  const ym = y - 6;
  return { x: x0 + t * (x1 - x0), y: (1 - t) ** 2 * y0 + 2 * (1 - t) * t * ym + t * t * y };
}

/** Where the top string meets the branch. */
export function branchYAt(v: View, x: number): number {
  const x0 = v.x - 40;
  const x1 = 48;
  const t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
  return branchPoint(v, t).y + 3;
}

function Owl({ at }: { at: { x: number; y: number } }) {
  return <image href={`${ART}owl_3d.png`} x={at.x - 16} y={at.y - 34} width={32} height={32} />;
}

function Nest({ at }: { at: { x: number; y: number } }) {
  return <image href={`${ART}nest_with_eggs_3d.png`} x={at.x - 16} y={at.y - 28} width={32} height={32} />;
}

/** A shaded leaf: its stem sits at (x, y). */
function Leaf({ x, y, deg }: { x: number; y: number; deg: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${deg})`}>
      <path d="M0 0 Q9 -6.5 20 0 Q9 6.5 0 0Z" fill="url(#scene-leaf)" />
      <path d="M2 0 L16 0" stroke="rgba(255,255,255,0.45)" strokeWidth={1} />
    </g>
  );
}

function Branch({ v, world }: { v: View; world: number }) {
  const p0 = branchPoint(v, 0);
  const p1 = branchPoint(v, 1);
  const c = { x: (v.x - 40 + 48) / 2, y: v.y + BRANCH_Y - 6 };
  const d = `M${p0.x} ${p0.y} Q${c.x} ${c.y} ${p1.x} ${p1.y}`;
  const tw = branchPoint(v, 0.55);
  const twig = `M${tw.x} ${tw.y} q14 -10 30 -14`;
  const spots = [0.08, 0.2, 0.32, 0.46, 0.6, 0.72, 0.86].map((t) => branchPoint(v, t));
  return (
    <g>
      <path d={d} className="wood-shadow" transform="translate(0 3)" />
      <path d={d} className="branch" />
      <path d={twig} className="branch twig" />
      <path d={d} className="wood-hi" transform="translate(0 -2.6)" />
      {spots.map(({ x, y }, k) => {
        const up = k % 2 === 0;
        if (world === 5) {
          return <image key={k} href={`${ART}cherry_blossom_3d.png`} x={x - 8} y={y + (up ? -20 : 2)} width={16} height={16} />;
        }
        const base = up ? -40 : 32;
        return <Leaf key={k} x={x} y={y + (up ? -3 : 3)} deg={k % 4 === 3 ? 180 - base : base} />;
      })}
      {world === 2 && <Owl at={branchPoint(v, 0.3)} />}
      {world === 4 && <Nest at={branchPoint(v, 0.42)} />}
    </g>
  );
}

/** A soft sea of clouds below the hanging garden. Waiting Bobbles rest on it. */
function CloudSea({ v, night }: { v: View; night: boolean }) {
  const base = v.trayTop;
  const w = v.w * 0.46;
  const fog = night ? '#3A4670' : '#FFFFFF';
  return (
    <g opacity={night ? 0.5 : 1}>
      <defs>
        <linearGradient id="scene-fog" gradientUnits="userSpaceOnUse" x1={0} y1={base - w * 0.05} x2={0} y2={base + w * 0.35}>
          <stop offset="0" stopColor={fog} stopOpacity={0} />
          <stop offset="1" stopColor={fog} stopOpacity={1} />
        </linearGradient>
      </defs>
      <g className="drift slow">
        {[-0.1, 0.2, 0.5, 0.8, 1.1].map((fx, k) => (
          <image key={`a${k}`} href={`${ART}cloud_3d.png`} x={v.x + v.w * fx - w / 2} y={base - w * 0.5} width={w} height={w} />
        ))}
      </g>
      <rect x={v.x - 1000} y={base - w * 0.05} width={v.w + 2000} height={v.h + 2000} fill="url(#scene-fog)" />
      <g className="drift">
        {[0.05, 0.37, 0.69, 1.0].map((fx, k) => (
          <image key={`b${k}`} href={`${ART}cloud_3d.png`} x={v.x + v.w * fx - w * 0.6} y={base - w * 0.22} width={w * 1.2} height={w * 1.2} opacity={0.9} />
        ))}
      </g>
      {/* The cloud sea fades softly into the mist below, so it never ends in a hard line above the buttons. */}
      <defs>
        <linearGradient id="scene-edge" gradientUnits="userSpaceOnUse" x1={0} y1={v.y + v.h - 48} x2={0} y2={v.y + v.h}>
          <stop offset="0" stopColor={fog} stopOpacity={0} />
          <stop offset="1" stopColor={fog} stopOpacity={1} />
        </linearGradient>
      </defs>
      <rect x={v.x - 1000} y={v.y + v.h - 48} width={v.w + 2000} height={2048} fill="url(#scene-edge)" />
    </g>
  );
}

/** Faraway parts of the garden, pale with distance. */
function DistantIslands({ v, night }: { v: View; night: boolean }) {
  // Low on the horizon, peeking over the cloud sea, so they never sit right behind a hanging Bobble (10G).
  const y = v.trayTop - v.h * 0.06;
  const isl = [
    { x: v.x + v.w * 0.12, y, w: v.w * 0.2, tree: true },
    { x: v.x + v.w * 0.88, y: y - v.h * 0.035, w: v.w * 0.15, tree: false },
  ];
  const grass = night ? '#5E7A8A' : '#B9D9B0';
  const earth = night ? '#4A5577' : '#D6C1A8';
  return (
    <g opacity={night ? 0.5 : 0.55} className="drift slow">
      {isl.map((s, k) => (
        <g key={k}>
          {s.tree && (
            <image href={`${ART}deciduous_tree_color.svg`} x={s.x - s.w * 0.28} y={s.y - s.w * 0.52} width={s.w * 0.56} height={s.w * 0.56} opacity={0.8} />
          )}
          <path d={`M${s.x - s.w / 2} ${s.y} Q${s.x} ${s.y + s.w * 0.55} ${s.x + s.w / 2} ${s.y} Z`} fill={earth} />
          <ellipse cx={s.x} cy={s.y} rx={s.w / 2} ry={s.w * 0.09} fill={grass} />
        </g>
      ))}
    </g>
  );
}

/** Our own sun (9E): a warm disc that lights the sky around it, with a slow breathing glow. The low one is the setting sun. */
export function Sun({ x, y, r, low = false }: { x: number; y: number; r: number; low?: boolean }) {
  const id = low ? 'sun-low' : 'sun-high';
  return (
    <g aria-hidden="true">
      <defs>
        <radialGradient id={id + '-halo'}>
          <stop offset="0" stopColor={low ? '#FFE2B8' : '#FFF4D2'} stopOpacity={0.95} />
          <stop offset="0.45" stopColor={low ? '#FFD39C' : '#FFEBB0'} stopOpacity={0.45} />
          <stop offset="1" stopColor={low ? '#FFC98A' : '#FFE7A0'} stopOpacity={0} />
        </radialGradient>
        <radialGradient id={id + '-disc'} cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" stopColor={low ? '#FFE3A3' : '#FFF1B8'} />
          <stop offset="0.55" stopColor={low ? '#FFB861' : '#FFCD52'} />
          <stop offset="1" stopColor={low ? '#F3894B' : '#F7AE3A'} />
        </radialGradient>
      </defs>
      <circle className="sun-glow" cx={x} cy={y} r={r * 2.6} fill={`url(#${id}-halo)`} />
      <circle cx={x} cy={y} r={r} fill={`url(#${id}-disc)`} />
      <circle cx={x - r * 0.32} cy={y - r * 0.34} r={r * 0.22} fill="#FFFFFF" opacity={0.35} />
    </g>
  );
}

/** The world behind a level: sky, sun or moon, the cloud sea and the branch the mobile hangs from. */
export function Scene({ v, world }: { v: View; world: number }) {
  const w = Math.max(0, Math.min(world, PALETTES.length - 1));
  const pal = PALETTES[w];
  const at = (fx: number, fy: number) => ({ x: v.x + v.w * fx, y: v.y + v.h * fy });
  const s = v.w * 0.13;
  const stars = pal.night
    ? [[0.1, 0.18], [0.25, 0.1], [0.4, 0.22], [0.62, 0.08], [0.9, 0.3], [0.15, 0.4], [0.75, 0.45], [0.5, 0.35]]
    : [];
  const moon = at(0.84, 0.08);
  return (
    <g className="scene" aria-hidden="true">
      <defs>
        <linearGradient id="scene-sky" gradientUnits="userSpaceOnUse" x1={0} y1={v.y} x2={0} y2={v.y + v.h}>
          <stop offset="0" stopColor={pal.sky} />
          <stop offset="1" stopColor={pal.bottom} />
        </linearGradient>
        <radialGradient id="tray-glow" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} />
          <stop offset="0.7" stopColor="#FFFFFF" stopOpacity={0.5} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="scene-leaf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.leaf2} />
          <stop offset="1" stopColor={pal.leaf} />
        </linearGradient>
      </defs>
      <rect x={v.x - 1000} y={v.y - 1000} width={v.w + 2000} height={v.h + 2000} fill="url(#scene-sky)" />
      {stars.map(([fx, fy], k) => {
        const p = at(fx, fy);
        return <circle key={k} className="twinkle" style={{ animationDelay: `${k * 0.5}s` }} cx={p.x} cy={p.y} r={1.8} fill="#FFFFFF" />;
      })}
      {pal.night && (
        <g>
          <circle cx={moon.x} cy={moon.y} r={s * 0.4} fill="#FFF6D6" />
          <circle cx={moon.x + s * 0.16} cy={moon.y - s * 0.1} r={s * 0.34} fill={pal.sky} />
        </g>
      )}
      {pal.sun === 'high' && <Sun x={v.x + v.w * 0.86} y={v.y + s * 0.62} r={s * 0.4} />}
      {pal.sun === 'low' && (
        // The setting sun sinks into the cloud sea on the right, clear of the far islands (they are see-through).
        <Sun x={v.x + v.w * 0.66} y={v.trayTop - v.w * 0.14} r={s * 0.62} low />
      )}
      <DistantIslands v={v} night={pal.night} />
      <CloudSea v={v} night={pal.night} />
      {w === 5 &&
        [0.12, 0.3, 0.48, 0.66, 0.84].map((fx, k) => {
          const p = at(fx, 0.05);
          return (
            <ellipse key={k} className="fall" style={{ animationDelay: `${k * 1.7}s` }} cx={p.x} cy={p.y} rx={4} ry={2.4} fill="#F4B6C8" />
          );
        })}
      <Branch v={v} world={w} />
    </g>
  );
}

/** Colours of a grove (used by the level path). */
export function paletteOf(world: number) {
  return PALETTES[Math.max(0, Math.min(world, PALETTES.length - 1))];
}
