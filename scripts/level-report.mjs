// Level report: measures every campaign level and changes nothing.
// Run with: npm run report  → prints a summary and writes ~/Downloads/bobbles-level-report.csv
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { WORLDS, levelInfo, roleOf, targetScore } from '../src/engine/engine';
import { feelOf, patternOf, piecesOf, shapeOf } from '../src/engine/measure';
import { capOf, expectedFeel, feelWindow, leastPieces } from '../src/engine/plan';
import { specialOf } from '../src/engine/specials';
import { LEVELS } from '../src/levels';

const pct = (x) => Math.round(x * 100);
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function ranks(xs) {
  const idx = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(xs.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}
function spearman(a, b) {
  const ra = ranks(a);
  const rb = ranks(b);
  const ma = avg(ra);
  const mb = avg(rb);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < ra.length; i++) {
    num += (ra[i] - ma) * (rb[i] - mb);
    da += (ra[i] - ma) ** 2;
    db += (rb[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

const started = Date.now();
console.log('Measuring every level (the feel player plays each one 80 times by feel and 80 times with Guide)…');
const rows = LEVELS.map((p, i) => {
  const n = i + 1;
  const { world, index } = levelInfo(n);
  const role = roleOf(n);
  const f = feelOf(p, 80, n);
  // The builder judges with 60 tries; the same measure decides whether a level sits inside its window.
  const f60 = role === 'teach' ? f.feel : feelOf(p, 60, n).feel;
  const verdict = role === 'teach' ? 'teaching level' : f.feel >= 0.85 ? 'no catch' : f.feel <= 0.35 ? 'needs insight' : 'some thinking';
  return { n, world: WORLDS[world].id, index: index + 1, role, shape: shapeOf(p), pieces: piecesOf(p), count: p.pieces.length, pattern: patternOf(p), ways: p.ways, score: p.score, target: Math.round(targetScore(n) * 10) / 10, ...f, f60, verdict };
});

const head = 'level,world,n_in_world,role,shape,bobbles,pattern,ways,score,target,feel_pct,guide_pct,clean_pct,avg_moves,verdict';
const lines = rows.map((r) => [r.n, r.world, r.index, r.role, r.shape, r.pieces, r.pattern, r.ways, r.score, r.target, pct(r.feel), pct(r.guide), pct(r.clean), r.moves, r.verdict].join(','));
const out = join(homedir(), 'Downloads', 'bobbles-level-report.csv');
writeFileSync(out, [head, ...lines].join('\n') + '\n');

console.log('\nBOBBLES LEVEL REPORT: nothing in the game was changed\n');
for (const w of WORLDS) {
  const rs = rows.filter((r) => r.world === w.id);
  const play = rs.filter((r) => r.role !== 'teach');
  const tally = (v) => play.filter((r) => r.verdict === v).length;
  const counts = new Map();
  for (const r of rs) counts.set(r.pattern, (counts.get(r.pattern) ?? 0) + 1);
  const [topPattern, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const bob = new Map();
  for (const r of play) bob.set(r.count, (bob.get(r.count) ?? 0) + 1);
  const scores = rs.map((r) => r.score);
  console.log(`${w.id} (${rs.length} levels): score ${Math.min(...scores)} to ${Math.max(...scores)} · by feel: ${tally('no catch')} no catch, ${tally('some thinking')} some thinking, ${tally('needs insight')} needs insight · avg by feel ${pct(avg(play.map((r) => r.feel)))}%`);
  console.log(`   ${counts.size} different patterns · most used: "${topPattern}" (${topCount} levels)`);
  console.log(`   Bobbles to place: ${[...bob.entries()].sort((a, b) => a[0] - b[0]).map(([k, c]) => `${k} x${c}`).join(', ')}`);
}

console.log('\nBy role (average score · average solved by feel):');
for (const role of ['normal', 'big', 'breather', 'twist', 'finale']) {
  const rs = rows.filter((r) => r.role === role);
  console.log(`  ${role}: ${rs.length} levels · score ${avg(rs.map((r) => r.score)).toFixed(1)} · by feel ${pct(avg(rs.map((r) => r.feel)))}%`);
}

const play = rows.filter((r) => r.role !== 'teach');
const overCap = play.filter((r) => r.ways > capOf(r.n)).map((r) => `${r.n}(${r.ways})`);
console.log(`\nLevels over their answer limit: ${overCap.length}${overCap.length ? ' → ' + overCap.join(' ') : ''}`);
let repeats = 0;
for (let i = 1; i < rows.length; i++) if (rows[i].pattern === rows[i - 1].pattern && !(rows[i].role === 'teach' && rows[i - 1].role === 'teach')) repeats++;
console.log(`Same pattern as the level before: ${repeats} times`);
const outside = play.filter((r) => {
  const [lo, hi] = feelWindow(r.n);
  return r.f60 < lo || r.f60 > hi;
}).map((r) => `${r.n}(${pct(r.f60)}%)`);
console.log(`Levels outside their feel window: ${outside.length}${outside.length ? ' → ' + outside.join(' ') : ''}`);
const few = play.filter((r) => r.count < leastPieces(r.n)).map((r) => r.n);
console.log(`Levels with too few Bobbles: ${few.length}${few.length ? ' → ' + few.join(' ') : ''}`);
console.log('Twist levels (how much harder by feel than their size suggests):');
for (const r of rows.filter((x) => x.role === 'twist')) {
  console.log(`  level ${r.n}: solved by feel ${pct(r.feel)}%, about ${pct(expectedFeel(r.score))}% expected for its size → catch ${pct(expectedFeel(r.score) - r.feel)} points`);
}
console.log('\nNamed levels:');
for (const r of rows) {
  const s = specialOf(r.n);
  if (s) console.log(`  ${r.n} "${s.name}" (${s.kind}): ${r.count} Bobbles, ${r.ways} answers, score ${r.score}, solved by feel ${pct(r.feel)}%`);
}
console.log(`\nDoes the score predict the feel player? ${spearman(play.map((r) => r.score), play.map((r) => r.feel)).toFixed(2)}  (-1 = perfectly)`);
const stuck = rows.filter((r) => r.guide < 0.2).map((r) => r.n);
console.log(`Levels even the Guide player rarely solves (under 20%): ${stuck.length}${stuck.length ? ' → ' + stuck.join(' ') : ''}`);
console.log('\nThe first 30 levels (level · role · Bobbles · answers · score · solved by feel):');
for (const r of rows.slice(0, 30)) console.log(`  ${r.n} · ${r.role} · ${r.count} · ${r.ways} · ${r.score} · ${pct(r.feel)}%`);
console.log(`\nFull table saved: ${out}`);
console.log(`Took ${Math.round((Date.now() - started) / 1000)} seconds`);
