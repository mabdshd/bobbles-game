import { useEffect, useState } from 'react';
import { WORLDS, levelInfo } from './engine/engine';
import { puzzleFor } from './campaign';
import { explain, type BeamWhy } from './explain';
import { Home } from './Home';
import { CHEER, IntroArt, STORY, introFor } from './intros';
import { Play, type Solve } from './Play';
import {
  addLog, goldenMoves, leavesFor, loadSave, loadSettings, logText, nextTitle, resetAll, storeSave,
  storeSettings, titleFor, totalLeaves, type LevelRecord, type Save, type Settings,
} from './progress';
import { setMuted } from './sound';

const WORLD_NAMES = ['Meadow', 'Branches', 'Sleepers', 'Balloons', 'Parcels', 'Twins', 'Endless Sky'];

interface Result {
  leaves: number;
  moves: number;
  friends: number;
  helped: boolean;
  golden: number;
  best: number | null;
  newBest: boolean;
  why: BeamWhy[];
}

function Leaf({ state, size = 36 }: { state: 'green' | 'gold' | 'empty'; size?: number }) {
  const fill = state === 'gold' ? '#E2B33C' : state === 'green' ? '#7FB07F' : 'none';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15z"
        fill={fill}
        stroke="#5A4630"
        strokeWidth="1.2"
        strokeDasharray={state === 'empty' ? '2 2' : undefined}
      />
      <path d="M5 19L14 10" stroke="#5A4630" strokeWidth="1.2" />
    </svg>
  );
}

function Leaves({ count, size }: { count: number; size?: number }) {
  return (
    <span className="leaves" role="img" aria-label={`${count} of 3 leaves`}>
      {[1, 2, 3].map((k) => (
        <Leaf key={k} size={size} state={k > count ? 'empty' : k === 3 ? 'gold' : 'green'} />
      ))}
    </span>
  );
}

function Switch({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button role="switch" aria-checked={on} className="switch" onClick={onClick}>
      <span>{label}</span>
      <span className={on ? 'knob on' : 'knob'} aria-hidden="true">
        {on ? 'On' : 'Off'}
      </span>
    </button>
  );
}

function HomeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 11l9-7 9 7" />
      <path d="M5 10v10h14V10" />
    </svg>
  );
}

export function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [screen, setScreen] = useState<'home' | 'play'>('home');
  const [level, setLevel] = useState<number>(() => loadSave().reached);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [cheer, setCheer] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMuted(!settings.sound);
    storeSettings(settings);
  }, [settings]);

  // The phone's Back button returns Home from a level.
  useEffect(() => {
    const onPop = () => {
      setScreen('home');
      setResult(null);
      setCheer(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const puzzle = puzzleFor(level);
  const info = levelInfo(level);
  const world = WORLDS[info.world];
  const record = save.levels[level] as LevelRecord | undefined;
  const leaves = totalLeaves(save);
  const title = titleFor(leaves);
  const upcoming = nextTitle(leaves);
  const intro = introFor(level);
  const showIntro = screen === 'play' && !!intro && !save.seen.includes(intro.id) && result === null;

  const update = (next: Save) => {
    storeSave(next);
    setSave(next);
  };

  const open = (n: number) => {
    setResult(null);
    setCheer(null);
    setRound(0);
    setLevel(Math.max(1, Math.min(n, save.reached)));
    if (screen !== 'play') {
      window.history.pushState({ bobbles: 'play' }, '');
      setScreen('play');
    }
  };

  const goHome = () => {
    const state = window.history.state as { bobbles?: string } | null;
    if (state?.bobbles === 'play') window.history.back();
    else {
      setScreen('home');
      setResult(null);
      setCheer(null);
    }
  };

  const solvedNow = (r: Solve) => {
    const friends = puzzle.pieces.length;
    const earned = leavesFor(r.helped, r.moves, friends);
    const prev = save.levels[level] as LevelRecord | undefined;
    const prevBest = prev?.bestMoves ?? null;
    const best = r.helped ? prevBest : prevBest === null ? r.moves : Math.min(prevBest, r.moves);
    const next: Save = {
      ...save,
      reached: Math.max(save.reached, level + 1),
      levels: { ...save.levels, [level]: { leaves: Math.max(prev?.leaves ?? 0, earned), bestMoves: best } },
    };
    const before = titleFor(totalLeaves(save)).name;
    const after = titleFor(totalLeaves(next)).name;
    update(next);
    addLog({ level, seconds: r.seconds, moves: r.moves, hints: r.hints, leaves: earned, at: new Date().toISOString() });
    if (after !== before) setCheer(after);
    setResult({
      leaves: earned,
      moves: r.moves,
      friends,
      helped: r.helped,
      golden: goldenMoves(friends),
      best,
      newBest: !r.helped && prevBest !== null && r.moves < prevBest,
      why: explain(puzzle, r.arr),
    });
  };

  const toggle = (key: keyof Settings) => setSettings((s) => ({ ...s, [key]: !s[key] }));

  const copyLog = () => {
    const text = logText();
    const fallback = () => window.prompt('Copy the tester log:', text);
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => setCopied(true), fallback);
    else fallback();
  };

  const reset = () => {
    if (!window.confirm('Erase all progress, leaves and titles?')) return;
    resetAll();
    setSave(loadSave());
    setResult(null);
    setCheer(null);
    setRound(0);
    setLevel(1);
    setMenu(false);
    setScreen('home');
  };

  const pct = upcoming ? Math.round(((leaves - title.at) / (upcoming.at - title.at)) * 100) : 100;

  const pill = (
    <button className="pill" onClick={() => setMenu(true)} aria-label={`${title.name}, ${leaves} leaves. Open menu`}>
      <Leaf state="green" size={20} />
      {leaves}
    </button>
  );

  const headline = result
    ? result.leaves === 3
      ? 'Golden leaf!'
      : result.leaves === 2
        ? 'Solved on your own!'
        : 'Solved!'
    : '';
  const message = result
    ? result.leaves === 3
      ? result.moves === result.friends
        ? 'Every friend hung just once. Perfect!'
        : `Golden! Only ${result.moves} moves.`
      : result.leaves === 2
        ? `Can you hang each friend just once? Do it in ${result.golden} moves for the golden leaf.`
        : 'Try it without “Show me” to earn more leaves.'
    : '';

  return (
    <main className={settings.reduceMotion ? 'app still' : 'app'}>
      {screen === 'home' ? (
        <>
          <header className="bar">
            <div className="brand">
              <h1>Bobbles</h1>
              <p>
                {title.name} · {leaves} leaves back on the tree
              </p>
            </div>
            {pill}
          </header>
          <Home save={save} onOpen={open} />
          <button className="primary wide play-next" onClick={() => open(save.reached)}>
            {save.reached === 1 ? 'Start playing' : `Play level ${save.reached}`}
          </button>
        </>
      ) : (
        <>
          <header className="bar">
            <button className="icon" onClick={goHome} aria-label="Home">
              <HomeIcon />
            </button>
            <div className="title">
              <h1>
                Level {level}
                {record && <Leaves count={record.leaves} size={16} />}
              </h1>
              <p>
                {WORLD_NAMES[info.world]} · {world ? `${info.index + 1}/${world.length}` : info.index + 1}
              </p>
            </div>
            {pill}
          </header>
          <Play key={`${level}-${round}`} puzzle={puzzle} level={level} world={info.world} settings={settings} onSolved={solvedNow} />
        </>
      )}

      {screen === 'play' && result && !cheer && (
        <section className="sheet result" aria-live="polite">
          <Leaves count={result.leaves} size={40} />
          <h2>{headline}</h2>
          <p>{message}</p>
          {!result.helped && (
            <p className="small">
              This time: {result.moves} moves
              {result.best !== null ? ` · Your best: ${result.best}` : ''}
              {result.newBest ? ' · new best!' : ''}
            </p>
          )}
          <details className="why" open={level <= 3}>
            <summary>Why it balances</summary>
            {result.why.map((b, k) => (
              <p key={k}>
                <strong>{b.name}:</strong> left {b.left.terms.join(' + ') || '0'} = {b.left.total} · right{' '}
                {b.right.terms.join(' + ') || '0'} = {b.right.total}
              </p>
            ))}
            <p className="small">
              Each friend pushes weight × distance from the middle. Equal on both sides means level!
              {result.why.length > 1 ? ' A number in brackets is a whole small beam.' : ''}
            </p>
          </details>
          <div className="controls">
            <button
              onClick={() => {
                setResult(null);
                setRound((n) => n + 1);
              }}
            >
              Play again
            </button>
            <button className="primary" onClick={() => open(level + 1)}>
              Next level
            </button>
          </div>
        </section>
      )}

      {screen === 'play' && cheer && (
        <div className="scrim">
          <section className="sheet title-card" role="dialog" aria-modal="true" aria-labelledby="cheer-title">
            <IntroArt intro={CHEER} />
            <p className="eyebrow">New title</p>
            <h2 id="cheer-title">You’re now a {cheer}!</h2>
            <p>{leaves} leaves collected. Your friends are proud of you.</p>
            <button className="primary wide" onClick={() => setCheer(null)}>
              Yay!
            </button>
          </section>
        </div>
      )}

      {showIntro && intro && (
        <div className="scrim">
          <section className="sheet intro" role="dialog" aria-modal="true" aria-labelledby="intro-title">
            <IntroArt intro={intro} />
            <h2 id="intro-title">{intro.title}</h2>
            <p>{intro.text}</p>
            <button className="primary wide" onClick={() => update({ ...save, seen: [...save.seen, intro.id] })}>
              Let’s go
            </button>
          </section>
        </div>
      )}

      {screen === 'home' && !save.seen.includes('story') && (
        <div className="scrim">
          <section className="sheet intro" role="dialog" aria-modal="true" aria-labelledby="story-title">
            <IntroArt intro={STORY} />
            <h2 id="story-title">The Great Tree needs you!</h2>
            <p>The Great Tree has lost its leaves. Every mobile you balance brings leaves back. Can you make it green again?</p>
            <button className="primary wide" onClick={() => update({ ...save, seen: [...save.seen, 'story'] })}>
              Let’s help!
            </button>
          </section>
        </div>
      )}

      {menu && (
        <div className="scrim" onClick={() => setMenu(false)}>
          <section
            className="sheet menu"
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-title"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="eyebrow">You are a</p>
            <h2 id="menu-title">{title.name}</h2>
            <p>
              {leaves} leaves
              {upcoming ? ` · ${upcoming.at - leaves} more to ${upcoming.name}` : ' · the highest title!'}
            </p>
            <div className="track" aria-hidden="true">
              <div className="fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="switches">
              <Switch label="Sound" on={settings.sound} onClick={() => toggle('sound')} />
              <Switch label="Vibration" on={settings.vibration} onClick={() => toggle('vibration')} />
              <Switch label="Reduce motion" on={settings.reduceMotion} onClick={() => toggle('reduceMotion')} />
              <Switch label="Show moves while playing" on={settings.showMoves} onClick={() => toggle('showMoves')} />
            </div>
            <div className="controls">
              <button onClick={copyLog}>{copied ? 'Copied!' : 'Copy tester log'}</button>
              <button onClick={reset}>Reset progress</button>
            </div>
            <button className="primary wide" onClick={() => setMenu(false)}>
              Close
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
