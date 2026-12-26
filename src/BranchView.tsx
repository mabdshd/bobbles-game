import { useEffect, type KeyboardEvent, type ReactElement } from 'react';
import { WORLDS } from './engine/engine';
import { specialOf } from './engine/specials';
import { Character } from './Character';
import { heaviest } from './Home';
import type { LevelRecord, Save } from './progress';
import { paletteOf } from './scenes';

type Pt = { x: number; y: number };

const W = 360;
const STEP = 84;
const LEAF = 'M0 0 Q5 -3.6 11 0 Q5 3.6 0 0Z';

export function worldStart(wi: number): number {
  let s = 1;
  for (let i = 0; i < wi; i++) s += WORLDS[i].length;
  return s;
}

/** A smooth curve through all points (Catmull-Rom). */
function smooth(p: Pt[]): string {
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** Which side of its level a label sits on (a decoration goes on the other side). */
function sideOf(p: Pt, k: number): number {
  return Math.abs(p.x - W / 2) < 24 ? (k % 2 ? 1 : -1) : p.x > W / 2 ? 1 : -1;
}

/** 3D plants along the sides of the path, different in each grove. */
const DECOR: string[][] = [
  ['tulip_3d.png', 'blossom_3d.png', 'herb_3d.png', 'seedling_3d.png'],
  ['four_leaf_clover_3d.png', 'herb_3d.png', 'bird_3d.png', 'seedling_3d.png'],
  ['mushroom_3d.png', 'rock_3d.png', 'evergreen_tree_color.svg', 'herb_3d.png'],
  ['balloon_3d.png', 'sunflower_3d.png', 'kite_3d.png', 'cloud_3d.png'],
  ['maple_leaf_3d.png', 'package_3d.png', 'fallen_leaf_3d.png', 'mushroom_3d.png'],
  ['cherry_blossom_3d.png', 'hibiscus_3d.png', 'butterfly_3d.png', 'rose_3d.png'],
];

/** Plants in a calm rhythm: beside every other level, at the screen edge away from its label, all the same size. */
function Decorations({ world, pts }: { world: number; pts: Pt[] }) {
  const set = DECOR[Math.max(0, Math.min(DECOR.length - 1, world))];
  const items: ReactElement[] = [];
  pts.forEach((p, k) => {
    if (k % 2 === 0) return;
    const x = sideOf(p, k) > 0 ? 34 : W - 34;
    const size = 28;
    items.push(
      <image key={'d' + k} href={'/art/fluent/' + set[(k >> 1) % set.length]} x={x - size / 2} y={p.y - size / 2} width={size} height={size} opacity={0.9} />,
    );
  });
  return <g aria-hidden="true">{items}</g>;
}

interface Props {
  world: number;
  save: Save;
  onOpen: (n: number) => void;
}

export function BranchView({ world, save, onOpen }: Props) {
  const start = worldStart(world);
  const len = WORLDS[world].length;
  const pal = paletteOf(world);
  const H = 180 + len * STEP;
  const pts: Pt[] = Array.from({ length: len }, (_, k) => ({
    x: W / 2 + 80 * Math.sin((k * Math.PI) / 2.6),
    y: H - 130 - k * STEP,
  }));
  const vine = smooth([{ x: W / 2, y: H + 10 }, ...pts, { x: pts[len - 1].x, y: 10 }]);

  useEffect(() => {
    const el = document.getElementById('branch-current');
    if (el) el.scrollIntoView({ block: 'center' });
    else {
      const box = document.querySelector('.branch-scroll');
      if (box) box.scrollTop = box.scrollHeight;
    }
  }, [world]);

  const keys = (n: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(n);
    }
  };

  return (
    <div className="branch-scroll" style={{ background: 'linear-gradient(' + pal.sky + ', ' + pal.bottom + ' 80%, #FFFFFF)' }}>
      <svg className="branch-art" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Levels ${start} to ${start + len - 1}`}>
        <defs>
          <linearGradient id="path-sky" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={H}>
            <stop offset="0" stopColor={pal.sky} />
            <stop offset="1" stopColor={pal.bottom} />
          </linearGradient>
          <linearGradient id="path-fog" gradientUnits="userSpaceOnUse" x1={0} y1={H - 60} x2={0} y2={H}>
            <stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity={1} />
          </linearGradient>
        </defs>
        <Decorations world={world} pts={pts} />
        <path d={vine} fill="none" stroke="rgba(40,60,40,0.16)" strokeWidth={14} strokeLinecap="round" transform="translate(0 3)" />
        <path d={vine} fill="none" stroke="#4F7A52" strokeWidth={12} strokeLinecap="round" />
        <path d={vine} fill="none" stroke="#6FA46F" strokeWidth={7} strokeLinecap="round" />
        <path d={vine} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={2.2} strokeLinecap="round" transform="translate(-2 -1)" />
        {pts.slice(0, -1).flatMap((p, k) => {
          const q = pts[k + 1];
          return [0.33, 0.66].map((t, j) => {
            const m = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
            const left = (k + j) % 2 === 0;
            return (
              <path
                key={`v${k}-${j}`}
                d={LEAF}
                transform={`translate(${m.x + (left ? -5 : 5)} ${m.y}) rotate(${left ? 205 : -25}) scale(1.6)`}
                fill={(k + j) % 3 === 0 ? '#A9CFA0' : '#8DBE8A'}
              />
            );
          });
        })}
        <g aria-hidden="true">
          {[-40, 60, 160, 260, 360].map((x, k) => (
            <image key={'c' + k} href="/art/fluent/cloud_3d.png" x={x - 75} y={H - 150 + (k % 2) * 18} width={150} height={150} />
          ))}
          <rect x={0} y={H - 60} width={W} height={60} fill="url(#path-fog)" />
        </g>
        {pts.map((p, k) => {
          const n = start + k;
          const rec = save.levels[n] as LevelRecord | undefined;
          const current = n === save.reached;
          const unlocked = n <= save.reached;
          const side = Math.abs(p.x - W / 2) < 24 ? (k % 2 ? 1 : -1) : p.x > W / 2 ? 1 : -1;
          const name = `Level ${n}${rec ? `, ${Math.min(rec.leaves, 2)} leaves${rec.leaves >= 3 ? ' and a blossom' : ''}` : current ? ', play next' : ', locked'}`;
          const sp = specialOf(n);
          const marked = !!sp && sp.kind !== 'first';
          const label = marked && sp ? name + ', ' + sp.name : name;
          const tagX = side > 0 ? p.x + 28 : p.x - 28 - 70;
          return (
            <g
              key={n}
              id={current ? 'branch-current' : undefined}
              className="vine-level"
              role={unlocked ? 'button' : undefined}
              tabIndex={unlocked ? 0 : undefined}
              aria-label={label}
              onClick={unlocked ? () => onOpen(n) : undefined}
              onKeyDown={unlocked ? keys(n) : undefined}
            >
              {marked && sp && (
                <circle className={sp.kind === 'finale' ? 'special-ring finale' : 'special-ring'} cx={p.x} cy={p.y} r={rec ? 26 : current ? 35 : 18} />
              )}
              <circle className="hit" cx={p.x} cy={p.y} r={30} fill="transparent" />
              {rec ? (
                <>
                  <Character x={p.x} y={p.y} r={20} weight={heaviest(n)} kind="plain" mood={rec.leaves === 3 ? 'joy' : 'calm'} badge={false} />
                  <rect className="level-tag" x={tagX} y={p.y - 14} width={70} height={28} rx={14} />
                  <text className="level-tag-num" x={tagX + 16} y={p.y} textAnchor="middle" dominantBaseline="central">
                    {n}
                  </text>
                  {[0, 1].map((j) => (
                    <path
                      key={j}
                      d={LEAF}
                      transform={`translate(${tagX + 30 + j * 12} ${p.y + 2}) rotate(-30) scale(0.85)`}
                      fill={j < rec.leaves ? '#7FB07F' : '#D8CDBD'}
                    />
                  ))}
                  <image
                    href="/art/fluent/cherry_blossom_3d.png"
                    x={tagX + 50}
                    y={p.y - 8}
                    width={16}
                    height={16}
                    opacity={rec.leaves >= 3 ? 1 : 0.3}
                    style={rec.leaves >= 3 ? undefined : { filter: 'grayscale(1)' }}
                  />
                </>
              ) : current ? (
                <>
                  <circle className="pulse" cx={p.x} cy={p.y} r={30} />
                  <circle cx={p.x} cy={p.y} r={23} fill="#FFFDF8" stroke="#D9822B" strokeWidth={3} />
                  <text className="vine-num current" x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central">
                    {n}
                  </text>
                  <rect className="play-tag" x={side > 0 ? p.x + 32 : p.x - 88} y={p.y - 14} width={56} height={28} rx={14} />
                  <text className="play-tag-text" x={side > 0 ? p.x + 60 : p.x - 60} y={p.y} textAnchor="middle" dominantBaseline="central">
                    Play
                  </text>
                </>
              ) : (
                <>
                  <circle className="locked-dot" cx={p.x} cy={p.y} r={14} />
                  <text className="vine-num faint" x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central">
                    {n}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
