import { useEffect, type KeyboardEvent } from 'react';
import { CAMPAIGN, WORLDS } from './engine/engine';
import { lookOf } from './characters';
import { LEVELS } from './levels';
import type { LevelRecord, Save } from './progress';

const NAMES = ['Meadow', 'Branches', 'Sleepers', 'Balloons', 'Parcels', 'Twins'];
const W = 360;
const CX = W / 2;
const GAP = 30;
const TIER = 64;
const R = 12.5;
const REACH = 168;
const GROUND = 100;
const CROWN = 170;
const SPACE = 24;

/** Branches curve gently upwards towards their tips. */
function limbDy(x: number): number {
  const t = Math.min(1, Math.abs(x - CX) / REACH);
  return -16 * t * t;
}

function limbPath(reach: number): string {
  const pts: string[] = [];
  for (let x = CX - reach; x <= CX + reach + 0.1; x += 8) pts.push(`${x.toFixed(1)} ${limbDy(x).toFixed(1)}`);
  return `M${pts.join(' L')}`;
}

/** Strand positions, leaving room for the trunk in the middle. */
function strandXs(s: number): number[] {
  const left = Math.ceil(s / 2);
  const right = s - left;
  const xs: number[] = [];
  for (let k = left - 1; k >= 0; k--) xs.push(CX - 28 - k * GAP);
  for (let k = 0; k < right; k++) xs.push(CX + 28 + k * GAP);
  return xs;
}

/** Each solved level takes the colour of its heaviest friend. */
function lookForLevel(n: number) {
  const p = LEVELS[n - 1];
  const weights = p ? p.pieces.filter((x) => x.kind !== 'balloon').map((x) => x.weight) : [];
  return lookOf(weights.length ? Math.max(...weights) : 5);
}

interface Part {
  wi: number;
  start: number;
  len: number;
  open: boolean;
  rows: number;
  above: number;
  below: number;
  limbY: number;
}

interface Props {
  save: Save;
  onOpen: (n: number) => void;
}

export function Home({ save, onOpen }: Props) {
  useEffect(() => {
    document.getElementById('bobble-current')?.scrollIntoView({ block: 'center' });
  }, []);

  const keys = (n: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(n);
    }
  };

  // Lay the worlds out from the ground upwards.
  const parts: Part[] = [];
  let start = 1;
  WORLDS.forEach((w, wi) => {
    const open = start <= save.reached;
    const rows = Math.ceil(w.length / 10);
    const below = open ? 22 + R + (rows - 1) * TIER + 10 + R + 28 : 26;
    parts.push({ wi, start, len: w.length, open, rows, above: open ? 70 : 50, below, limbY: 0 });
    start += w.length;
  });
  const height = GROUND + CROWN + parts.reduce((sum, p) => sum + p.above + p.below + SPACE, 0);
  let cursor = height - GROUND;
  for (const p of parts) {
    p.limbY = cursor - p.below;
    cursor = p.limbY - p.above - SPACE;
  }
  const crownY = cursor - 50;
  const groundY = height - GROUND + 14;
  const endlessOpen = save.reached > CAMPAIGN;
  let shownLockHint = false;

  return (
    <div className="home">
      <svg className="giant" viewBox={`0 0 ${W} ${height}`} role="group" aria-label="The Great Tree">
        <rect x={0} y={0} width={W} height={height} fill="#EEF4EC" />
        <g fill="#FFFFFF" opacity={0.9}>
          <ellipse cx={70} cy={40} rx={40} ry={12} />
          <ellipse cx={290} cy={70} rx={46} ry={13} />
        </g>
        <path className="trunk" d={`M${CX - 16} ${groundY + 10} L${CX - 7} ${crownY} L${CX + 7} ${crownY} L${CX + 16} ${groundY + 10} Z`} />
        <path
          d={`M0 ${groundY} Q${W * 0.25} ${groundY - 16} ${W / 2} ${groundY} T${W} ${groundY} L${W} ${height} L0 ${height} Z`}
          fill="#9CC9A2"
        />
        <g className="root">
          <path d={`M${CX - 14} ${groundY + 6} q-20 10 -40 8`} />
          <path d={`M${CX + 14} ${groundY + 6} q20 10 40 8`} />
        </g>

        {parts.map((p) => {
          let earned = 0;
          let golden = 0;
          for (let n = p.start; n < p.start + p.len; n++) {
            const rec = save.levels[n] as LevelRecord | undefined;
            earned += rec?.leaves ?? 0;
            if (rec?.leaves === 3) golden++;
          }
          const label = p.open
            ? `${NAMES[p.wi]} · ${earned}/${p.len * 3} leaves`
            : !shownLockHint
              ? `A new friend is waiting… (after level ${p.start - 1})`
              : 'A new friend is waiting…';
          if (!p.open) shownLockHint = true;

          if (!p.open) {
            return (
              <g key={p.wi} transform={`translate(0 ${p.limbY})`}>
                <path className="limb locked" d={limbPath(120)} />
                <text className="world-name locked" x={CX} y={-24} textAnchor="middle">
                  {label}
                </text>
              </g>
            );
          }

          const clusters = Math.min(12, Math.max(p.wi === 0 ? 2 : 0, Math.ceil((earned / (p.len * 3)) * 12)));
          const strands = Math.ceil(p.len / p.rows);
          const xs = strandXs(strands);
          const items = Array.from({ length: p.len }, (_, k) => {
            const col = Math.floor(k / p.rows);
            const row = k % p.rows;
            return { n: p.start + k, col, x: xs[col], cy: 22 + R + row * TIER + (col % 2) * 10 };
          });
          const ends = new Map<number, { x: number; y: number }>();
          for (const it of items) ends.set(it.col, { x: it.x, y: it.cy - R });

          return (
            <g key={p.wi} transform={`translate(0 ${p.limbY})`}>
              {[...ends.values()].map((e, k) => (
                <line key={k} className="string" x1={e.x} y1={limbDy(e.x)} x2={e.x} y2={e.y} />
              ))}
              <path className="limb" d={limbPath(REACH)} />
              {Array.from({ length: clusters }, (_, k) => {
                const side = k % 2 === 0 ? -1 : 1;
                const x = CX + side * (34 + Math.floor(k / 2) * 24);
                const y = limbDy(x) - 7;
                return (
                  <g key={k}>
                    <circle cx={x - 7} cy={y + 2} r={9} fill="#7FB07F" />
                    <circle cx={x + 6} cy={y + 1} r={10} fill="#9CC9A2" />
                    <circle cx={x} cy={y - 6} r={11} fill="#8DBE8A" />
                    {k < golden && (
                      <ellipse cx={x + 4} cy={y - 13} rx={5} ry={2.6} fill="#E2B33C" transform={`rotate(-30 ${x + 4} ${y - 13})`} />
                    )}
                  </g>
                );
              })}
              <text className="world-name" x={CX} y={-50} textAnchor="middle">
                {label}
              </text>
              {items.map(({ n, x, cy }) => {
                const rec = save.levels[n] as LevelRecord | undefined;
                const current = n === save.reached;
                const unlocked = n <= save.reached;
                const look = lookForLevel(n);
                const name = `Level ${n}${rec ? `, ${rec.leaves} of 3 leaves` : current ? ', play next' : ', locked'}`;
                return (
                  <g
                    key={n}
                    id={current ? 'bobble-current' : undefined}
                    className={`bobble${current ? ' current' : ''}`}
                    role={unlocked ? 'button' : undefined}
                    tabIndex={unlocked ? 0 : undefined}
                    aria-label={name}
                    onClick={unlocked ? () => onOpen(n) : undefined}
                    onKeyDown={unlocked ? keys(n) : undefined}
                  >
                    <circle className="hit" cx={x} cy={cy} r={R + 4} />
                    {current && <circle className="pulse" cx={x} cy={cy} r={R + 6} />}
                    <circle
                      cx={x}
                      cy={cy}
                      r={R}
                      fill={rec ? look.body : current ? '#fffdf8' : '#e4dacb'}
                      stroke={current ? '#d9822b' : 'none'}
                      strokeWidth={2.5}
                    />
                    {rec ? (
                      <>
                        <circle cx={x - 4.5} cy={cy - 2} r={1.7} fill={look.ink} />
                        <circle cx={x + 4.5} cy={cy - 2} r={1.7} fill={look.ink} />
                        <path
                          d={`M${x - 4.5} ${cy + 3} Q${x} ${cy + 7} ${x + 4.5} ${cy + 3}`}
                          fill="none"
                          stroke={look.ink}
                          strokeWidth={1.4}
                          strokeLinecap="round"
                        />
                        <text className="bob-label" x={x} y={cy + R + 11} textAnchor="middle">
                          {n}
                        </text>
                        {[0, 1, 2].map((k) => (
                          <circle
                            key={k}
                            cx={x + (k - 1) * 7}
                            cy={cy + R + 20}
                            r={2.4}
                            fill={k < rec.leaves ? (k === 2 ? '#e2b33c' : '#7fb07f') : '#d8cdbd'}
                          />
                        ))}
                      </>
                    ) : (
                      <text className="bob-num" x={x} y={cy} textAnchor="middle" dominantBaseline="central">
                        {n}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}

        <g transform={`translate(0 ${crownY})`}>
          <path className={endlessOpen ? 'limb' : 'limb locked'} d={limbPath(80)} />
          <text className={endlessOpen ? 'world-name' : 'world-name locked'} x={CX} y={-34} textAnchor="middle">
            {endlessOpen ? `Endless Sky · ${save.reached - CAMPAIGN - 1} solved` : 'Endless Sky'}
          </text>
          {endlessOpen && (
            <g
              id="bobble-current"
              className="bobble current"
              role="button"
              tabIndex={0}
              aria-label={`Level ${save.reached}, play next`}
              onClick={() => onOpen(save.reached)}
              onKeyDown={keys(save.reached)}
            >
              <line className="string" x1={CX + 40} y1={limbDy(CX + 40)} x2={CX + 40} y2={30} />
              <circle className="hit" cx={CX + 40} cy={44} r={R + 4} />
              <circle className="pulse" cx={CX + 40} cy={44} r={R + 6} />
              <circle cx={CX + 40} cy={44} r={R} fill="#fffdf8" stroke="#d9822b" strokeWidth={2.5} />
              <text className="bob-num" x={CX + 40} y={44} textAnchor="middle" dominantBaseline="central">
                ∞
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
