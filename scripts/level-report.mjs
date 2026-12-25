// Level report (Batch 6A): measures every campaign level and changes nothing.
// Run with: npm run report  → prints a summary and writes ~/Downloads/bobbles-level-report.csv
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { WORLDS, levelInfo, targetScore } from '../src/engine/engine';
import { feelOf, patternOf, piecesOf, shapeOf } from '../src/engine/measure';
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
const rows = [];
LEVELS.forEach((p, i) => {
  const n = i + 1;
  const { world, index } = levelInfo(n);
  const w = WORLDS[world];
  const role =
    index < w.intro.length ? 'teach' : index === w.length - 1 ? 'finale' : (index + 1) % 5 === 0 ? 'big' : index > 0 && index % 5 === 0 ? 'breather' : 'normal';
  const f = feelOf(p, 80, n);
  const verdict = role === 'teach' ? 'teaching level' : f.feel >= 0.85 ? 'no catch' : f.feel <= 0.35 ? 'needs insight' : 'some thinking';
  rows.push({ n, world: w.id, index: index + 1, role, shape: shapeOf(p), pieces: piecesOf(p), pattern: patternOf(p), ways: p.ways, score: p.score, target: Math.round(targetScore(n) * 10) / 10, ...f, verdict });
  if (n % 20 === 0) console.log(`  measured ${n}/${LEVELS.length}`);
});

const head = 'level,world,n_in_world,role,shape,bobbles,ways,score,target,feel_pct,guide_pct,clean_pct,avg_moves,verdict';
const lines = rows.map((r) => [r.n, r.world, r.index, r.role, r.shape, r.pieces, r.ways, r.score, r.target, pct(r.feel), pct(r.guide), pct(r.clean), r.moves, r.verdict].join(','));
const out = join(homedir(), 'Downloads', 'bobbles-level-report.csv');
writeFileSync(out, [head, ...lines].join('\n') + '\n');

console.log('\nBOBBLES LEVEL REPORT (6A): nothing in the game was changed\n');
for (const w of WORLDS) {
  const rs = rows.filter((r) => r.world === w.id);
  const play = rs.filter((r) => r.role !== 'teach');
  const tally = (v) => play.filter((r) => r.verdict === v).length;
  let sameAsBefore = 0;
  for (let k = 1; k < rs.length; k++) if (rs[k].pattern === rs[k - 1].pattern) sameAsBefore++;
  const counts = new Map();
  for (const r of rs) counts.set(r.pattern, (counts.get(r.pattern) ?? 0) + 1);
  const [topPattern, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const scores = rs.map((r) => r.score);
  console.log(`${w.id} (${rs.length} levels): score ${Math.min(...scores)} to ${Math.max(...scores)} · by feel: ${tally('no catch')} no catch, ${tally('some thinking')} some thinking, ${tally('needs insight')} needs insight · avg solved by feel ${pct(avg(play.map((r) => r.feel)))}%, with Guide ${pct(avg(play.map((r) => r.guide)))}%`);
  console.log(`   ${counts.size} different patterns · same pattern as the level before: ${sameAsBefore} times · most used: "${topPattern}" (${topCount} levels)`);
}

const play = rows.filter((r) => r.role !== 'teach');
console.log('\nDoes the sawtooth really feel like a sawtooth? (average solved by feel)');
for (const role of ['normal', 'big', 'breather', 'finale']) {
  const rs = rows.filter((r) => r.role === role);
  console.log(`  ${role}: ${rs.length} levels, ${pct(avg(rs.map((r) => r.feel)))}%`);
}
console.log(`\nDoes our current score predict what the feel player finds hard? ${spearman(play.map((r) => r.score), play.map((r) => r.feel)).toFixed(2)}  (-1 = perfectly, 0 = not at all)`);
console.log(`Does the number of answers predict it? ${spearman(play.map((r) => r.ways), play.map((r) => r.feel)).toFixed(2)}  (+1 = more answers is always easier)`);
const many = rows.filter((r) => r.ways >= 50).map((r) => `${r.n}(${r.ways})`);
console.log(`Levels with 50+ answers: ${many.length}${many.length ? ' → ' + many.join(' ') : ''}`);
const helped = rows.filter((r) => r.guide - r.feel >= 0.4).map((r) => r.n);
console.log(`Levels where Guide helps a lot (40+ points): ${helped.length}${helped.length ? ' → ' + helped.join(' ') : ''}`);
const stuck = rows.filter((r) => r.guide < 0.2).map((r) => r.n);
console.log(`Levels even the Guide player rarely solves (under 20%): ${stuck.length}${stuck.length ? ' → ' + stuck.join(' ') : ''}`);

console.log("\nChecking ChatGPT's claims:");
for (const n of [2, 3, 14, 17]) {
  const r = rows[n - 1];
  console.log(`  level ${n}: score ${r.score}, ${r.ways} answers, solved by feel ${pct(r.feel)}%, with Guide ${pct(r.guide)}% (${r.verdict})`);
}
console.log(`  first 20 levels all single branches: ${rows.slice(0, 20).every((r) => !r.shape.includes('+')) ? 'yes' : 'no'}`);
console.log(`\nFull table saved: ${out}`);
console.log(`Took ${Math.round((Date.now() - started) / 1000)} seconds`);
