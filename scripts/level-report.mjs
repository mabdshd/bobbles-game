// Level report: measures every campaign level and changes nothing.
// Run with: npm run report  → prints a summary and writes ~/Downloads/bobbles-level-report.csv
// 11A: adds the careful player (plays more like a person) and checks a proposed new Dewdrop Meadow.
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { WORLDS, levelInfo, roleOf, scoreOf, solutions, targetScore } from '../src/engine/engine';
import { feelOf, patternOf, piecesOf, shapeOf } from '../src/engine/measure';
import { TRIES, capOf, expectedFeel, gates, leastPieces } from '../src/engine/plan';
import { specialOf } from '../src/engine/specials';
import { LEVELS } from '../src/levels';

const pct = (x) => Math.round(x * 100);
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
/**
 * 11C.6: two measures. The builder's own measure (the same tries and random numbers as the builder and the tests), and
 * an independent check with other random numbers and many more tries. The builder tries many candidates and keeps one
 * that passes on its own random numbers, so it can keep a lucky one; the independent check shows the true picture.
 */
const CHECK_SEED = 50000;
const CHECK_TRIES = 400;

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
console.log(`Measuring every level (independent check: ${CHECK_TRIES} tries each; plus the builder's own measure)…`);
const rows = LEVELS.map((p, i) => {
  const n = i + 1;
  const { world, index } = levelInfo(n);
  const role = roleOf(n);
  const f = feelOf(p, CHECK_TRIES, n + CHECK_SEED);
  // The builder's own measure: the same tries and random numbers as the builder and the tests.
  const b = role === 'teach' ? f : feelOf(p, TRIES, n);
  const verdict = role === 'teach' ? 'teaching level' : f.feel >= 0.85 ? 'no catch' : f.feel <= 0.35 ? 'needs insight' : 'some thinking';
  return { n, world: WORLDS[world].id, index: index + 1, role, shape: shapeOf(p), pieces: piecesOf(p), count: p.pieces.length, pattern: patternOf(p), ways: p.ways, score: p.score, target: Math.round(targetScore(n) * 10) / 10, ...f, bFeel: b.feel, bCareful: b.careful, verdict };
});

const head = 'level,world,n_in_world,role,shape,bobbles,pattern,ways,score,target,feel_pct,guide_pct,careful_pct,careful_effort,clean_pct,avg_moves,verdict,builder_feel_pct,builder_careful_pct';
const lines = rows.map((r) => [r.n, r.world, r.index, r.role, r.shape, r.pieces, r.pattern, r.ways, r.score, r.target, pct(r.feel), pct(r.guide), pct(r.careful), r.effort, pct(r.clean), r.moves, r.verdict, pct(r.bFeel), pct(r.bCareful)].join(','));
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
  console.log(`${w.id} (${rs.length} levels): score ${Math.min(...scores)} to ${Math.max(...scores)} · by feel: ${tally('no catch')} no catch, ${tally('some thinking')} some thinking, ${tally('needs insight')} needs insight · avg by feel ${pct(avg(play.map((r) => r.feel)))}% · avg careful ${pct(avg(play.map((r) => r.careful)))}%`);
  console.log(`   ${counts.size} different patterns · most used: "${topPattern}" (${topCount} levels)`);
  console.log(`   Bobbles to place: ${[...bob.entries()].sort((a, b) => a[0] - b[0]).map(([k, c]) => `${k} x${c}`).join(', ')}`);
}

console.log('\nBy role (average score · solved by feel · solved by the careful player):');
for (const role of ['practice', 'normal', 'big', 'breather', 'twist', 'finale']) {
  const rs = rows.filter((r) => r.role === role);
  console.log(`  ${role}: ${rs.length} levels · score ${avg(rs.map((r) => r.score)).toFixed(1)} · feel ${pct(avg(rs.map((r) => r.feel)))}% · careful ${pct(avg(rs.map((r) => r.careful)))}%`);
}

const play = rows.filter((r) => r.role !== 'teach');
const overCap = play.filter((r) => r.ways > capOf(r.n)).map((r) => `${r.n}(${r.ways})`);
console.log(`\nLevels over their answer limit: ${overCap.length}${overCap.length ? ' → ' + overCap.join(' ') : ''}`);
let repeats = 0;
for (let i = 1; i < rows.length; i++) if (rows[i].pattern === rows[i - 1].pattern && !(rows[i].role === 'teach' && rows[i - 1].role === 'teach')) repeats++;
console.log(`Same pattern as the level before: ${repeats} times`);
const below = (beginner, thinker, n) => beginner < gates(n).beginner || thinker < gates(n).thinker;
const byBuilder = play.filter((r) => below(r.bCareful, r.bFeel, r.n)).map((r) => r.n);
console.log(`Below their floors by the builder's measure (what the tests see): ${byBuilder.length}${byBuilder.length ? ' → ' + byBuilder.join(' ') : ''}`);
const byCheck = play
  .filter((r) => below(r.careful, r.feel, r.n))
  .map((r) => `${r.n} ${r.role}: beginner ${pct(r.careful)}% (floor ${pct(gates(r.n).beginner)}%), thinker ${pct(r.feel)}% (floor ${pct(gates(r.n).thinker)}%)`);
console.log(`Below their floors by the independent check (${CHECK_TRIES} tries): ${byCheck.length}${byCheck.length ? '\n  ' + byCheck.join('\n  ') : ''}`);
const lift = (a, b) => (avg(play.map((r) => r[a] - r[b])) * 100).toFixed(1);
console.log(`How much kinder the builder's measure is on average (luck in the choosing): thinker ${lift('bFeel', 'feel')} points, beginner ${lift('bCareful', 'careful')} points`);
const few = play.filter((r) => r.count < leastPieces(r.n)).map((r) => r.n);
console.log(`Levels with too few Bobbles: ${few.length}${few.length ? ' → ' + few.join(' ') : ''}`);
console.log('Twist levels (how much harder by feel than their size suggests):');
for (const r of rows.filter((x) => x.role === 'twist')) {
  console.log(`  level ${r.n}: solved by feel ${pct(r.feel)}%, about ${pct(expectedFeel(r.score))}% expected for its size → catch ${pct(expectedFeel(r.score) - r.feel)} points · careful ${pct(r.careful)}%`);
}
console.log('\nNamed levels:');
for (const r of rows) {
  const s = specialOf(r.n);
  if (s) console.log(`  ${r.n} "${s.name}" (${s.kind}): ${r.count} Bobbles, ${r.ways} answers, score ${r.score}, feel ${pct(r.feel)}%, careful ${pct(r.careful)}%`);
}
console.log(`\nDoes the score predict the feel player? ${spearman(play.map((r) => r.score), play.map((r) => r.feel)).toFixed(2)}  (-1 = perfectly)`);
console.log(`Does the score predict the careful player? ${spearman(play.map((r) => r.score), play.map((r) => r.careful)).toFixed(2)}`);
console.log(`Do the feel and careful players agree? ${spearman(play.map((r) => r.feel), play.map((r) => r.careful)).toFixed(2)}  (1 = perfectly)`);
const stuck = rows.filter((r) => r.guide < 0.2).map((r) => r.n);
console.log(`Levels even the Guide player rarely solves (under 20%): ${stuck.length}${stuck.length ? ' → ' + stuck.join(' ') : ''}`);
const hardCareful = play.filter((r) => r.careful < 0.35).map((r) => r.n);
console.log(`Levels the careful player rarely solves before Old Moss's offer (under 35%): ${hardCareful.length}${hardCareful.length ? ' → ' + hardCareful.join(' ') : ''}`);
const hidden = play.filter((r) => r.feel >= 0.8 && r.careful < 0.5).map((r) => `${r.n}(feel ${pct(r.feel)}%, careful ${pct(r.careful)}%)`);
console.log(`Easy for the computer but maybe not for people (feel 80%+, careful under 50%): ${hidden.length}${hidden.length ? ' → ' + hidden.join(' ') : ''}`);

console.log('\nThe first 30 levels (level · role · Bobbles · answers · score · feel · careful · careful moves):');
for (const r of rows.slice(0, 30)) console.log(`  ${r.n} · ${r.role} · ${r.count} · ${r.ways} · ${r.score} · ${pct(r.feel)}% · ${pct(r.careful)}% · ${r.effort}`);

// Calibration: the developer's own play of the current levels 1-6 (Guide off, except level 6).
const MINE = [[1, 2], [2, 2], [3, 3], [4, 4], [5, 40], [6, 4]];
console.log('\nYour own play beside the careful player (does the model find the same levels easy and hard?):');
for (const [n, moves] of MINE) {
  const r = rows[n - 1];
  console.log(`  level ${n}: you ${moves} moves${n === 6 ? ' (Guide on)' : ''} · careful player solves ${pct(r.careful)}% before Old Moss's offer, ${r.effort} moves on average`);
}

// A proposed new Dewdrop Meadow (from the independent review), measured the same way, beside the current level.
const PROPOSED = [
  [2, [3, 3]], [2, [2, 4]], [2, [1, 2, 4]], [3, [1, 2, 4]], [3, [1, 3, 4]], [3, [1, 2, 3, 4]],
  [3, [1, 2, 4, 6]], [3, [2, 3, 9]], [3, [1, 3, 6]], [3, [1, 2, 4, 6, 7]], [4, [1, 2, 4]], [4, [1, 4, 8, 9]],
];
console.log('\nProposed Dewdrop Meadow (level · weights · hooks · answers · score · feel · careful · careful moves | current level careful):');
PROPOSED.forEach(([reach, ws], k) => {
  const base = { beams: [{ reach }], pieces: ws.map((weight) => ({ kind: 'plain', weight })), sleepers: [], ways: 0, score: 0 };
  const ways = solutions(base).length;
  const p = { ...base, ways, score: scoreOf(base, ways) };
  const f = feelOf(p, 200, k + 1 + CHECK_SEED);
  const now = rows[k];
  console.log(`  ${k + 1} · ${ws.join(' ')} · ${reach * 2} · ${ways} · ${p.score} · ${pct(f.feel)}% · ${pct(f.careful)}% · ${f.effort} | now ${pct(now.careful)}%`);
});

console.log(`\nFull table saved: ${out}`);
console.log(`Took ${Math.round((Date.now() - started) / 1000)} seconds`);
