import type { View } from './layout';

/** The branch every mobile hangs from sits this far below the top of the view. */
const BRANCH_Y = 30;

interface Palette {
  sky: string;
  far: string;
  near: string;
  leaf: string;
  leaf2: string;
}

/** One palette per world: Meadow, Branches, Sleepers, Balloons, Parcels, Twins, Endless Sky. */
const PALETTES: Palette[] = [
  { sky: '#EAF3F6', far: '#C8DFC0', near: '#A9CFA0', leaf: '#7FB07F', leaf2: '#9CC9A2' },
  { sky: '#E7F0E1', far: '#CFE2C6', near: '#B7D6AD', leaf: '#6FA46F', leaf2: '#93C293' },
  { sky: '#DEDBEC', far: '#BDB7D4', near: '#A8A2C6', leaf: '#6F8F7A', leaf2: '#88A894' },
  { sky: '#DCEEFA', far: '#FFFFFF', near: '#F2F8FC', leaf: '#7FB07F', leaf2: '#9CC9A2' },
  { sky: '#F8EBD6', far: '#EBD3A8', near: '#DDBE88', leaf: '#8FAE6A', leaf2: '#B5C784' },
  { sky: '#F9E9EF', far: '#DCE9CF', near: '#C6DDB5', leaf: '#F2A9C0', leaf2: '#F7C6D5' },
  { sky: '#E6E0F2', far: '#F3D9C9', near: '#E9C6B6', leaf: '#E2B33C', leaf2: '#EED38A' },
];

function wave(v: View, base: number, amp: number, phase: number): string {
  const left = v.x - 1000;
  const right = v.x + v.w + 1000;
  const step = v.w / 12;
  let d = `M${left} ${base}`;
  for (let x = v.x - step; x <= v.x + v.w + step; x += step) {
    const y = base + Math.sin(((x - v.x) / v.w) * Math.PI * 2 + phase) * amp;
    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d} L${right} ${base} L${right} ${v.y + v.h + 1000} L${left} ${v.y + v.h + 1000} Z`;
}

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

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g fill="#FFFFFF">
      <ellipse cx={x} cy={y} rx={s * 1.6} ry={s * 0.6} />
      <ellipse cx={x - s * 0.5} cy={y - s * 0.35} rx={s * 0.6} ry={s * 0.5} />
      <ellipse cx={x + s * 0.4} cy={y - s * 0.45} rx={s * 0.75} ry={s * 0.6} />
    </g>
  );
}

function Owl({ at }: { at: { x: number; y: number } }) {
  const x = at.x;
  const y = at.y - 15;
  return (
    <g>
      <polygon points={`${x - 9},${y - 10} ${x - 5},${y - 17} ${x - 2},${y - 11}`} fill="#8C7A6B" />
      <polygon points={`${x + 9},${y - 10} ${x + 5},${y - 17} ${x + 2},${y - 11}`} fill="#8C7A6B" />
      <ellipse cx={x} cy={y} rx={11} ry={14} fill="#8C7A6B" />
      <ellipse cx={x} cy={y + 4} rx={7} ry={8} fill="#B9A897" />
      <g fill="none" stroke="#3A2E26" strokeWidth={1.4} strokeLinecap="round">
        <path d={`M${x - 7} ${y - 4} Q${x - 4} ${y - 2} ${x - 1} ${y - 4}`} />
        <path d={`M${x + 1} ${y - 4} Q${x + 4} ${y - 2} ${x + 7} ${y - 4}`} />
      </g>
      <polygon points={`${x - 2},${y - 1} ${x + 2},${y - 1} ${x},${y + 2}`} fill="#E0A040" />
    </g>
  );
}

function Nest({ at }: { at: { x: number; y: number } }) {
  return (
    <g>
      <ellipse cx={at.x - 4} cy={at.y - 9} rx={5} ry={6} fill="#F4EEE3" />
      <ellipse cx={at.x + 5} cy={at.y - 9} rx={5} ry={6} fill="#EFE3CF" />
      <ellipse cx={at.x} cy={at.y - 4} rx={16} ry={7} fill="#A67C52" />
      <g stroke="#7A5634" strokeWidth={1.2}>
        <line x1={at.x - 14} y1={at.y - 5} x2={at.x + 10} y2={at.y - 2} />
        <line x1={at.x - 10} y1={at.y - 2} x2={at.x + 14} y2={at.y - 6} />
      </g>
    </g>
  );
}

function Branch({ v, world, pal }: { v: View; world: number; pal: Palette }) {
  const p0 = branchPoint(v, 0);
  const p1 = branchPoint(v, 1);
  const control = { x: (v.x - 40 + 48) / 2, y: v.y + BRANCH_Y - 6 };
  const twigFrom = branchPoint(v, 0.55);
  const spots = [0.08, 0.2, 0.32, 0.46, 0.6, 0.72, 0.86].map((t) => branchPoint(v, t));
  return (
    <g>
      <path className="branch" d={`M${p0.x} ${p0.y} Q${control.x} ${control.y} ${p1.x} ${p1.y}`} />
      <path className="branch twig" d={`M${twigFrom.x} ${twigFrom.y} q14 -10 30 -14`} />
      {spots.map(({ x, y }, k) => {
        const up = k % 2 === 0;
        const cy = y + (up ? -8 : 7);
        if (world === 5) {
          return (
            <g key={k}>
              <circle cx={x} cy={cy} r={7} fill={k % 3 === 0 ? pal.leaf2 : pal.leaf} />
              <circle cx={x} cy={cy} r={2.2} fill="#FFF3C4" />
            </g>
          );
        }
        return (
          <ellipse
            key={k}
            cx={x}
            cy={cy}
            rx={10}
            ry={5}
            fill={k % 3 === 0 ? pal.leaf2 : pal.leaf}
            transform={`rotate(${up ? -25 : 20} ${x} ${cy})`}
          />
        );
      })}
      {world === 2 && <Owl at={branchPoint(v, 0.3)} />}
      {world === 4 && <Nest at={branchPoint(v, 0.42)} />}
    </g>
  );
}

/** The world behind a level: sky, hills, little details and the branch the mobile hangs from. */
export function Scene({ v, world }: { v: View; world: number }) {
  const w = Math.max(0, Math.min(world, PALETTES.length - 1));
  const pal = PALETTES[w];
  const at = (fx: number, fy: number) => ({ x: v.x + v.w * fx, y: v.y + v.h * fy });
  const s = v.w * 0.07;
  const night = w === 2 || w === 6;
  const stars: number[][] = night
    ? [[0.1, 0.18], [0.25, 0.1], [0.4, 0.22], [0.62, 0.08], [0.9, 0.3], [0.15, 0.4], [0.75, 0.45], [0.5, 0.35]]
    : [];
  const moon = at(0.84, 0.14);
  return (
    <g className="scene" aria-hidden="true">
      <rect x={v.x - 1000} y={v.y - 1000} width={v.w + 2000} height={v.h + 2000} fill={pal.sky} />
      {stars.map(([fx, fy], k) => {
        const p = at(fx, fy);
        return <circle key={k} cx={p.x} cy={p.y} r={1.8} fill="#FFFFFF" />;
      })}
      {w === 2 && <circle cx={moon.x} cy={moon.y} r={s * 0.8} fill="#FFF6D6" />}
      {!night && (
        <g className="drift">
          <Cloud {...at(0.22, 0.16)} s={s} />
          <Cloud {...at(0.78, 0.1)} s={s * 1.2} />
        </g>
      )}
      {w === 3 && (
        <>
          <g className="drift slow">
            <Cloud {...at(0.12, 0.62)} s={s * 1.4} />
            <Cloud {...at(0.55, 0.66)} s={s * 1.7} />
            <Cloud {...at(0.92, 0.6)} s={s * 1.3} />
          </g>
          <g fill="none" stroke="#6B7C8C" strokeWidth={1.4} strokeLinecap="round">
            <path d={`M${at(0.3, 0.3).x} ${at(0.3, 0.3).y} q4 -4 8 0 q4 -4 8 0`} />
            <path d={`M${at(0.38, 0.26).x} ${at(0.38, 0.26).y} q3 -3 6 0 q3 -3 6 0`} />
          </g>
        </>
      )}
      <path d={wave(v, v.y + v.h * 0.74, v.h * 0.02, 0.6)} fill={pal.far} />
      <path d={wave(v, v.y + v.h * 0.84, v.h * 0.018, 2.2)} fill={pal.near} />
      {w === 1 && (
        <g fill={pal.leaf} opacity={0.45}>
          <circle {...{ cx: at(0, 0.45).x, cy: at(0, 0.45).y }} r={s * 1.4} />
          <circle {...{ cx: at(0.03, 0.56).x, cy: at(0.03, 0.56).y }} r={s} />
          <circle {...{ cx: at(1, 0.36).x, cy: at(1, 0.36).y }} r={s * 1.4} />
          <circle {...{ cx: at(0.97, 0.5).x, cy: at(0.97, 0.5).y }} r={s} />
        </g>
      )}
      {w === 5 &&
        [0.12, 0.3, 0.48, 0.66, 0.84].map((fx, k) => {
          const p = at(fx, 0.05);
          return (
            <ellipse
              key={k}
              className="fall"
              style={{ animationDelay: `${k * 1.7}s` }}
              cx={p.x}
              cy={p.y}
              rx={4}
              ry={2.4}
              fill="#F4B6C8"
            />
          );
        })}
      <Branch v={v} world={w} pal={pal} />
    </g>
  );
}
