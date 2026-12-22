import { forces, pull, type Arrangement, type Puzzle } from './engine/engine';

export interface BeamSide {
  terms: string[];
  total: number;
}

export interface BeamWhy {
  name: string;
  left: BeamSide;
  right: BeamSide;
}

/** "Why it balances": weight × distance on each side of every beam. */
export function explain(p: Puzzle, arr: Arrangement): BeamWhy[] {
  const { load } = forces(p, arr);
  const many = p.beams.length > 2;
  const out: BeamWhy[] = p.beams.map((_, b) => ({
    name: p.beams.length === 1 ? 'Beam' : b === 0 ? 'Top beam' : many ? `Small beam ${b}` : 'Small beam',
    left: { terms: [], total: 0 },
    right: { terms: [], total: 0 },
  }));
  const add = (beam: number, side: number, dist: number, w: number, label: string) => {
    const s = side < 0 ? out[beam].left : out[beam].right;
    s.terms.push(`${label} × ${dist}`);
    s.total += w * dist;
  };
  p.sleepers.forEach((s) => add(s.hook.beam, s.hook.side, s.hook.dist, s.weight, String(s.weight)));
  arr.forEach((h, i) => {
    if (!h) return;
    const piece = p.pieces[i];
    add(h.beam, h.side, h.dist, pull(piece), piece.kind === 'balloon' ? `↑${piece.weight}` : String(piece.weight));
  });
  p.beams.forEach((beam, b) => {
    if (b > 0 && beam.hang) add(beam.hang.beam, beam.hang.side, beam.hang.dist, load[b], `(${load[b]})`);
  });
  return out;
}
