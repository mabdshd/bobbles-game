import { useEffect, useRef, useState } from 'react';
import { CAMPAIGN, STARLIT, WORLDS, levelInfo } from './engine/engine';
import { specialOf } from './engine/specials';
import { hasPuzzle, puzzleFor } from './campaign';
import { Home, Island, Plants, WORLD_TITLES, growthText, plantsFor, stageOf, timeOfDay, untilGrowth } from './Home';
import { paletteOf } from './scenes';
import { BranchView, worldStart } from './BranchView';
import { IntroArt, introFor, introsUpTo } from './intros';
import { Character } from './Character';
import { Wordmark } from './Wordmark';
import { Opening } from './Opening';
import { LOOKS } from './characters';
import { Story } from './Story';
import { Play, type Sign, type Solve, type TryEnd } from './Play';
import {
  addLog, finishedAll, goldenMoves, leavesFor, loadDeclines, loadSave, loadSettings, loadUnfinished, logText, nextTitle, resetAll, storeDeclines, storeSave,
  FINAL_TITLE, settleOpenTry, storeOpenTry, storeSettings, storeUnfinished, titleFor, totalLeaves, type LevelRecord, type Save, type Settings, type Unfinished,
} from './progress';
import { reward, setAmbience, setMuted } from './sound';
import { TESTING, barsFor, mirror, shareText } from './native';
import { perfClear, perfText, perfWhere, startPerf } from './perf';
import { warmUp } from './warm';

const WORLD_NAMES = [...WORLD_TITLES, 'Starlit Sky'];

type Screen = 'home' | 'branch' | 'play';

interface Result {
  leaves: number;
  moves: number;
  friends: number;
  helped: boolean;
  golden: number;
  best: number | null;
  newBest: boolean;
  /** The level already had a blossom before this solve. */
  hadBlossom: boolean;
  /** The first solve without help: there is no best yet to compare with. */
  first: boolean;
  grewTo: number | null;
  /** New leaves this solve added to the garden (shown as "+n" on the leaf counter). */
  gain: number;
  /** False during the celebration; the card appears once it is over. */
  shown: boolean;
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

/** Two leaves and a blossom. On the results card they pop in one by one (pop). */
function Leaves({ count, size = 36, pop = false }: { count: number; size?: number; pop?: boolean }) {
  return (
    <span className={pop ? 'leaves pop' : 'leaves'} role="img" aria-label={`${Math.min(count, 2)} of 2 leaves${count >= 3 ? ' and a blossom' : ''}`}>
      {[1, 2].map((k) => (
        <span key={k} className="leaf-slot" style={pop ? { animationDelay: 0.15 + k * 0.18 + 's' } : undefined}>
          <Leaf size={size} state={k > count ? 'empty' : 'green'} />
        </span>
      ))}
      <span className="leaf-slot" style={pop ? { animationDelay: '0.69s' } : undefined}>
        <img
          src="/art/fluent/cherry_blossom_3d.png"
          alt=""
          width={size}
          height={size}
          style={count >= 3 ? undefined : { filter: 'grayscale(1)', opacity: 0.35 }}
        />
      </span>
    </span>
  );
}

const PRIVACY_URL = 'https://bobbles.pages.dev/privacy';

type IconName = 'sound' | 'wind' | 'vibrate' | 'calm' | 'count' | 'help' | 'story' | 'feedback' | 'reset' | 'privacy' | 'credits' | 'tool' | 'hand' | 'undo' | 'hint' | 'guide';
const ICONS: Record<IconName, string> = {
  sound: 'M4 9v6h4l5 4V5L8 9H4z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12',
  wind: 'M3 8h10a3 3 0 1 0-3-3 M3 12h15a3 3 0 1 1-3 3 M3 16h7',
  vibrate: 'M8 4h8v16H8z M4 8v8 M20 8v8',
  calm: 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14z M5 19l8-8',
  count: 'M9 4L7 20 M17 4l-2 16 M4 9h16 M3 15h16',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14 M12 17.5v.01',
  story: 'M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z',
  feedback: 'M4 5h16v11H9l-5 4z',
  reset: 'M4 12a8 8 0 1 0 2.3-5.6 M4 4v4h4',
  privacy: 'M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z',
  credits: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  tool: 'M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z',
  hand: 'M12 2v6 M12 8a5.5 5.5 0 1 1 0 11a5.5 5.5 0 1 1 0-11z',
  undo: 'M9 14L4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  hint: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  guide: 'M12 4v16 M8 20h8 M5 8h14 M5 8l-3 6a3 3 0 0 0 6 0z M19 8l-3 6a3 3 0 0 0 6 0z',
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg className={'set-icon i-' + name} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** A settings switch: an icon, a short label, an optional one-line explanation, and the familiar sliding switch. */
function Switch({ label, hint, icon, on, onClick }: { label: string; hint?: string; icon?: IconName; on: boolean; onClick: () => void }) {
  return (
    <button role="switch" aria-checked={on} className="switch" onClick={onClick}>
      {icon && <Icon name={icon} />}
      <span className="row-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <span className={on ? 'knob on' : 'knob'} aria-hidden="true" />
    </button>
  );
}

/** A settings row that opens something: a page, an action, or a web page (href). */
function Row({ label, hint, icon, onClick, href, danger = false }: { label: string; hint?: string; icon?: IconName; onClick?: () => void; href?: string; danger?: boolean }) {
  const inner = (
    <>
      {icon && <Icon name={icon} />}
      <span className="row-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      {href ? <ExternalIcon /> : <ChevronIcon />}
    </>
  );
  return href ? (
    <a className={danger ? 'row danger' : 'row'} href={href} target="_blank" rel="noreferrer">
      {inner}
    </a>
  ) : (
    <button className={danger ? 'row danger' : 'row'} onClick={onClick}>
      {inner}
    </button>
  );
}

function ExternalIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 4h6v6 M20 4l-9 9 M18 14v5H5V6h5" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

/** A small Bobble swinging on its thread, for the moments the game needs to think. */
function Swinging() {
  return (
    <svg className="swinging" viewBox="-30 -60 60 96" width="72" height="115" aria-hidden="true">
      <line x1={0} y1={-60} x2={0} y2={-14} stroke="currentColor" strokeWidth={1.6} opacity={0.7} />
      <Character x={0} y={6} r={20} weight={5} kind="plain" mood="calm" badge={false} />
    </svg>
  );
}

/** How to play: the rule as a picture (10H). A 2 two steps out balances a 4 one step in: both sides push 4. */
function RuleArt() {
  return (
    <svg className="rule-art" viewBox="-130 -44 260 132" aria-hidden="true">
      <line x1={0} y1={-44} x2={0} y2={0} className="string" />
      <line x1={-118} y1={0} x2={118} y2={0} className="beam" />
      <circle cx={0} cy={0} r={7} className="pivot" />
      <circle className="hook" cx={-48} cy={6} r={5} />
      <circle className="hook" cx={96} cy={6} r={5} />
      <text className="push" x={-48} y={-12} textAnchor="middle">
        4
      </text>
      <text className="push" x={48} y={-12} textAnchor="middle">
        4
      </text>
      <g className="steady" transform="translate(0 -24)">
        <circle r={10} />
        <path d="M-4.5 0.5 L-1.2 3.8 L4.8 -3.2" />
      </g>
      <line x1={-96} y1={0} x2={-96} y2={24} className="string" />
      <Character x={-96} y={40} r={16} weight={2} kind="plain" mood="joy" />
      <line x1={48} y1={0} x2={48} y2={22} className="string" />
      <Character x={48} y={43} r={21} weight={4} kind="plain" mood="joy" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [declines, setDeclines] = useState<number>(loadDeclines);
  const [screen, setScreen] = useState<Screen>('home');
  const [branch, setBranch] = useState(0);
  const [level, setLevel] = useState<number>(() => loadSave().reached);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [cheer, setCheer] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [howto, setHowto] = useState(false);
  const [credits, setCredits] = useState(false);
  /** Reset progress is waiting for the player to confirm. */
  const [confirmReset, setConfirmReset] = useState(false);
  const [garden, setGarden] = useState(false);
  /** A new Starlit Sky level is being made. */
  const [building, setBuilding] = useState(false);
  /** The opening title is showing (once, when the app starts fresh). */
  const [opening, setOpening] = useState(true);
  const [copied, setCopied] = useState(false);
  const [perfCopied, setPerfCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tester, setTester] = useState<boolean>(() => {
    if (!TESTING) return false;
    try {
      return localStorage.getItem('bobbles.tester') === '1';
    } catch {
      return false;
    }
  });
  const [taps, setTaps] = useState(0);
  /** How many overlay steps are open in the phone's history (Settings can open How to play on top). */
  const overlay = useRef(0);
  /** The unfinished level waiting to be saved (see keepProgress). */
  const pendingSave = useRef<(() => void) | null>(null);
  const saveTimer = useRef(0);
  const flushSave = () => {
    window.clearTimeout(saveTimer.current);
    const job = pendingSave.current;
    pendingSave.current = null;
    job?.();
  };
  // Putting the app away saves at once.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) flushSave();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flushSave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flushSave);
    };
  }, []);

  useEffect(() => {
    setMuted(!settings.sound);
    storeSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Tester log (11D): a try left open when the app was closed is written down, then a row for this opening of the game,
  // so the log shows who comes back on later days.
  useEffect(() => {
    if (!TESTING) return;
    settleOpenTry();
    addLog({ level: save.reached, seconds: 0, moves: 0, hints: 0, leaves: 0, event: 'app', at: new Date().toISOString() });
  }, []);

  // Tester tool: the stutter meter runs only while tester tools are on, and notes what the player was doing.
  useEffect(() => {
    if (tester) startPerf();
  }, [tester]);

  // The garden is drawn, and the pictures and sounds prepared, while the opening title stands still (10G):
  // heavy work happens only when nothing on screen is moving.
  const [homeOn, setHomeOn] = useState(false);
  const [warmed, setWarmed] = useState(false);
  useEffect(() => {
    if (!homeOn) return;
    const t = window.setTimeout(() => {
      void warmUp(settings.sound).then(() => setWarmed(true));
    }, 80);
    return () => window.clearTimeout(t);
  }, [homeOn]);
  useEffect(() => {
    // The level screen labels its own moments (open, drag, celebrate); the app adds the others.
    if (screen !== 'play') perfWhere(screen);
    else if (result?.shown) perfWhere('result');
  }, [screen, result?.shown]);

  // Each leaf on the results card rings a rising chime as it pops in (timed with the pop animation).
  useEffect(() => {
    if (screen !== 'play' || !result || !result.shown) return;
    const timers = [330, 510, 690].slice(0, result.leaves).map((ms, k) => window.setTimeout(() => reward(k), ms));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [screen, result?.shown]);

  const ambienceWorld = screen === 'play' ? levelInfo(level).world : screen === 'branch' ? branch : levelInfo(save.reached).world;
  useEffect(() => {
    setAmbience(settings.sound && settings.ambience, ambienceWorld);
  }, [settings.sound, settings.ambience, ambienceWorld]);

  // Back (on screen or on the phone) goes one step: Level → Branch → Tree.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      flushSave();
      // Back closes an open menu first, and stays on the same screen.
      if (overlay.current > 0) {
        overlay.current -= 1;
        if (overlay.current > 0) {
          setHowto(false);
          setCredits(false);
        } else {
          setMenu(false);
          setHowto(false);
          setCredits(false);
          setGarden(false);
          setConfirmReset(false);
        }
        return;
      }
      const s = e.state as { bobbles?: string; world?: number } | null;
      setResult(null);
      setCheer(null);
      if (s?.bobbles === 'play') setScreen('play');
      else if (s?.bobbles === 'branch') {
        setBranch(s.world ?? 0);
        setScreen('branch');
      } else setScreen('home');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const puzzle = puzzleFor(level);
  const info = levelInfo(level);

  // Keep the recent Starlit Sky puzzle history in native storage too, so Android
  // can restore its no-repeat history if the WebView's local storage is cleared.
  useEffect(() => {
    if (level <= STARLIT) return;
    try {
      const value = localStorage.getItem('bobbles.starlit.puzzles');
      if (value !== null) mirror('bobbles.starlit.puzzles', value);
    } catch {
      // The game remains playable if browser storage is unavailable.
    }
  }, [level]);
  const world = WORLDS[info.world];
  const record = save.levels[level] as LevelRecord | undefined;
  const unfinished = loadUnfinished();
  const leaves = totalLeaves(save);
  const finished = finishedAll(save, CAMPAIGN);
  const title = titleFor(leaves, finished);
  const upcoming = nextTitle(leaves, finished);
  // After the last campaign level, play continues in Starlit Sky (its own mode, with its own count).
  const playNext = save.reached > CAMPAIGN ? STARLIT + save.starlit : save.reached;
  const nextOf = (n: number) => (n === CAMPAIGN ? STARLIT + save.starlit : n + 1);
  // The Home card: which grove the next level is in, and how close that grove is to growing.
  const nextWorldIndex = levelInfo(Math.min(playNext, CAMPAIGN)).world;
  const nextWorld = WORLDS[nextWorldIndex];
  const nextStart = worldStart(nextWorldIndex);
  let nextSolved = 0;
  for (let n = nextStart; n < nextStart + nextWorld.length; n++) if (save.levels[n]) nextSolved++;
  const nextStarlit = playNext > STARLIT;
  // The Home card's one goal (10H): how many more levels until this grove grows.
  const growLeft = nextStarlit ? 0 : untilGrowth(nextSolved, nextWorld.length);
  const groveWord = 'the ' + (WORLD_TITLES[nextWorldIndex].split(' ').pop() ?? 'grove').toLowerCase();
  const untilText = growLeft === 0 ? WORLD_TITLES[nextWorldIndex] + ' is in full bloom' : growLeft + ' more until ' + groveWord + ' grows';
  const playLabel =
    unfinished && unfinished.level === playNext
      ? nextStarlit
        ? 'Continue Starlit Sky'
        : `Continue level ${playNext}`
      : save.reached === 1
        ? 'Start playing'
        : nextStarlit
          ? 'Play Starlit Sky'
          : `Play level ${playNext}`;
  const intro = introFor(level);
  const showIntro = screen === 'play' && level !== 1 && !!intro && !save.seen.includes(intro.id) && result === null;
  // The level sign (10C): it drops from the branch as a level opens, then steps aside. Special levels show their name,
  // 10G: only special levels get a sign (with the grove's dots); the header already names every level.
  const special = level <= CAMPAIGN ? specialOf(level) : null;
  let dots: Sign['dots'];
  if (world) {
    const st = worldStart(info.world);
    dots = Array.from({ length: world.length }, (_, k) => (st + k === level ? 'now' : save.levels[st + k] ? 'done' : 'todo'));
  }
  // The header already names the grove, so the sign stays small: the level, its dots, and a name for special levels.
  const sign: Sign = !world
    ? { title: 'Starlit ' + (level - STARLIT), sub: 'Starlit Sky' }
    : special
      ? {
          kicker: special.kind === 'first' ? 'Level 1' : 'Level ' + level + ' · ' + (special.kind === 'finale' ? 'Finale' : 'Special'),
          title: special.name,
          gold: special.kind !== 'first',
          dots,
        }
      : { title: 'Level ' + level, dots };

  const update = (next: Save) => {
    storeSave(next);
    setSave(next);
  };

  const openBranch = (w: number) => {
    setBranch(w);
    window.history.pushState({ bobbles: 'branch', world: w }, '');
    setScreen('branch');
  };

  const show = (target: number) => {
    setResult(null);
    setCheer(null);
    setRound(0);
    setLevel(target);
    if (screen !== 'play') {
      window.history.pushState({ bobbles: 'play' }, '');
      setScreen('play');
    }
  };
  const open = (n: number) => {
    const target = n > STARLIT ? Math.max(STARLIT + 1, Math.min(n, STARLIT + save.starlit)) : Math.max(1, Math.min(n, save.reached, CAMPAIGN));
    // A new Starlit Sky level is made on the spot: a swinging Bobble shows while it is built (only if it takes a moment).
    if (target > STARLIT && !hasPuzzle(target)) {
      setBuilding(true);
      window.setTimeout(() => {
        puzzleFor(target);
        setBuilding(false);
        show(target);
      }, 50);
      return;
    }
    show(target);
  };

  const back = () => {
    flushSave();
    const s = window.history.state as { bobbles?: string } | null;
    if (s?.bobbles) window.history.back();
    else {
      setScreen('home');
      setResult(null);
      setCheer(null);
    }
  };

  // The menu and How to play are their own step in the phone's history, so Back closes them first.
  const openOverlay = (which: 'menu' | 'howto' | 'garden') => {
    if (overlay.current === 0) {
      window.history.pushState({ ...(window.history.state ?? {}), overlay: true }, '');
      overlay.current = 1;
    }
    setMenu(which === 'menu');
    setHowto(which === 'howto');
    setGarden(which === 'garden');
  };
  /** Settings opens How to play as a second page on top, so Back returns to Settings. */
  const openHowto = () => {
    window.history.pushState({ ...(window.history.state ?? {}), overlay: true }, '');
    overlay.current += 1;
    setHowto(true);
  };
  /** Credits and licences: a page on top of Settings, like How to play. */
  const openCredits = () => {
    window.history.pushState({ ...(window.history.state ?? {}), overlay: true }, '');
    overlay.current += 1;
    setCredits(true);
  };
  /** Replay the story: it shows again on the garden. */
  const replayStory = () => {
    update({ ...save, seen: save.seen.filter((x) => x !== 'story3') });
    closeOverlay();
  };
  const closeOverlay = () => {
    if (overlay.current > 0) window.history.back();
    else {
      setMenu(false);
      setHowto(false);
      setCredits(false);
      setGarden(false);
      setConfirmReset(false);
    }
  };

  // Only the latest unfinished level is kept. Emptying a level (or Restart) forgets it.
  // Saved half a second after the last move (not on every move), at once when leaving the level or the app.
  const keepProgress = (p: Omit<Unfinished, 'level'>) => {
    const lv = level;
    pendingSave.current = () => {
      if (p.arr.some((h) => !!h) || p.moves > 0 || p.hints > 0) storeUnfinished({ level: lv, ...p });
      else if (loadUnfinished()?.level === lv) storeUnfinished(null);
    };
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flushSave, 500);
  };

  const solvedNow = (r: Solve) => {
    const friends = puzzle.pieces.length;
    const earned = leavesFor(r.helped, r.moves, friends);
    const prev = save.levels[level] as LevelRecord | undefined;
    const prevBest = prev?.bestMoves ?? null;
    const best = r.helped ? prevBest : prevBest === null ? r.moves : Math.min(prevBest, r.moves);
    const starlit = level > STARLIT;
    const next: Save = {
      ...save,
      reached: starlit ? save.reached : Math.max(save.reached, level + 1),
      starlit: starlit ? Math.max(save.starlit, level - STARLIT + 1) : save.starlit,
      levels: { ...save.levels, [level]: { leaves: Math.max(prev?.leaves ?? 0, earned), bestMoves: best } },
    };
    let grewTo: number | null = null;
    if (world) {
      const start = worldStart(info.world);
      const count = (s: Save) => {
        let c = 0;
        for (let n = start; n < start + world.length; n++) if (s.levels[n]) c++;
        return c;
      };
      const a = stageOf(count(save), world.length);
      const b = stageOf(count(next), world.length);
      if (b > a) grewTo = b;
    }
    const before = titleFor(totalLeaves(save), finishedAll(save, CAMPAIGN)).name;
    const after = titleFor(totalLeaves(next), finishedAll(next, CAMPAIGN)).name;
    update(next);
    pendingSave.current = null;
    window.clearTimeout(saveTimer.current);
    storeUnfinished(null);
    if (TESTING) {
      storeOpenTry(null);
      addLog({ level, seconds: r.seconds, moves: r.moves, hints: r.hints, points: r.points, leaves: earned, guide: r.guide, offer: r.offer, event: 'solved', at: new Date().toISOString() });
    }
    if (after !== before) setCheer(after);
    setResult({
      leaves: earned,
      moves: r.moves,
      friends,
      helped: r.helped,
      golden: goldenMoves(friends),
      best,
      newBest: !r.helped && prevBest !== null && r.moves < prevBest,
      hadBlossom: (prev?.leaves ?? 0) >= 3,
      first: prevBest === null,
      grewTo,
      gain: Math.max(0, earned - (prev?.leaves ?? 0)),
      shown: false,
    });
  };

  // Tester log (11D), tester builds only: one row per try, however it ends.
  const tryEnded = (t: TryEnd) => {
    if (!TESTING) return;
    const { event, ...rest } = t;
    const e = { ...rest, leaves: 0, event, at: new Date().toISOString() };
    if (event === 'open') storeOpenTry(e);
    else {
      storeOpenTry(null);
      addLog(e);
    }
  };

  const toggle = (key: keyof Settings) => setSettings((s) => ({ ...s, [key]: !s[key] }));

  // Old Moss's Guide offer: yes turns Guide on for good (it can be switched off any time); "Not now" is counted.
  const guideOffer = (accepted: boolean) => {
    if (accepted) {
      setSettings((s) => ({ ...s, guide: true }));
      return;
    }
    const n = declines + 1;
    setDeclines(n);
    storeDeclines(n);
  };

  const copyLog = () => {
    const text = logText();
    const fallback = () => window.prompt('Copy the tester log:', text);
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => setCopied(true), fallback);
    else fallback();
  };

  const copyPerf = () => {
    const text = perfText();
    const fallback = () => window.prompt('Copy the stutter log:', text);
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => setPerfCopied(true), fallback);
    else fallback();
  };

  // Testers send their play notes by WhatsApp, email or any app they choose. Nothing is ever sent automatically.
  const sendNotes = async () => {
    const text =
      'Bobbles 0.32.0 play notes\n' +
      'Write what you enjoyed, or anything confusing, here:\n\n\n' +
      'Reached level ' + save.reached + ' · ' + leaves + ' leaves · Guide ' + (settings.guide ? 'on' : 'off') + ' · screen ' + window.innerWidth + 'x' + window.innerHeight + '\n\n' +
      logText() +
      (tester ? '\n\n' + perfText() : '');
    if (!(await shareText('Bobbles play notes', text))) copyLog();
  };

  // Tapping the version line 5 times shows the tester tools (for playtests).
  const tapVersion = () => {
    if (!TESTING) return;
    const n = taps + 1;
    setTaps(n);
    if (n >= 5 && !tester) {
      setTester(true);
      try {
        localStorage.setItem('bobbles.tester', '1');
        mirror('bobbles.tester', '1');
      } catch {
        // ignore
      }
      setToast('Tester tools are on.');
    }
  };

  const reset = () => {
    setConfirmReset(false);
    setCredits(false);
    pendingSave.current = null;
    window.clearTimeout(saveTimer.current);
    resetAll();
    setSave(loadSave());
    setDeclines(0);
    setResult(null);
    setCheer(null);
    setRound(0);
    setLevel(1);
    setMenu(false);
    setHowto(false);
    overlay.current = 0;
    setScreen('home');
  };

  // Tester tool: play any level straight away (solving it unlocks the levels before it).
  const jump = () => {
    const typed = Math.floor(Number(window.prompt('Play which level? (Starlit Sky: ' + (STARLIT + 1) + ' and up)', String(level))));
    if (!typed || typed < 1) return;
    const n = typed > CAMPAIGN && typed <= STARLIT ? STARLIT + 1 : typed;
    setMenu(false);
    setHowto(false);
    overlay.current = 0;
    setResult(null);
    setCheer(null);
    setRound((k) => k + 1);
    setLevel(n);
    if (screen !== 'play') {
      window.history.pushState({ bobbles: 'play' }, '');
      setScreen('play');
    }
  };

  const tod = timeOfDay();
  const scenePal = paletteOf(info.world);
  const playNight = info.world >= 6;
  const playBg = 'linear-gradient(' + scenePal.sky + ' 0, ' + scenePal.sky + ' 100px, ' + (playNight ? '#3A4670' : '#FFFFFF') + ' 160px)';
  const branchPal = paletteOf(branch);
  const branchBg = 'linear-gradient(' + branchPal.sky + ' 0, ' + branchPal.sky + ' 100px, #FFFFFF 160px)';
  // Dark status-bar icons on our light screens, light icons on the night ones.
  useEffect(() => {
    barsFor(screen === 'play' ? playNight : screen === 'home' && tod === 'night');
  }, [screen, playNight, tod]);
  const pct = upcoming ? Math.round(((leaves - title.at) / (upcoming.at - title.at)) * 100) : 100;

  // Just solved: the leaf counter bumps and shows what this solve grew.
  const gained = screen === 'play' && result?.shown && result.gain > 0 ? result.gain : 0;
  const pill = (
    <button className={gained ? 'pill bump' : 'pill'} onClick={() => openOverlay('garden')} aria-label={`${title.name}, ${leaves} leaves. Open your garden`}>
      <Leaf state="green" size={20} />
      {leaves}
      {gained > 0 && (
        <span className="pill-plus" aria-hidden="true">
          +{gained}
        </span>
      )}
    </button>
  );

  const branchStart = worldStart(branch);
  let branchSolved = 0;
  for (let n = branchStart; n < branchStart + WORLDS[branch].length; n++) {
    if (save.levels[n]) branchSolved++;
  }

  const headline = result
    ? result.leaves === 3
      ? 'In full bloom'
      : result.leaves === 2
        ? 'Lovely and steady'
        : 'Balanced'
    : '';
  // A few lines for each result, chosen by level number so a replay shows the same words.
  const pick = (lines: string[]) => lines[level % lines.length];
  const message = result
    ? result.leaves === 3
      ? result.moves === result.friends
        ? pick(['Every Bobble found its place first time.', 'Not a single wasted move.', 'Straight to the answer.', 'Clean as a chime.'])
        : pick(['Beautifully balanced.', 'Steady and sweet.', 'A perfect hang.'])
      : result.leaves === 2
        ? pick(['You found your own way.', 'Balanced your way.', 'Nicely worked out.'])
        : pick(['The garden is a little brighter.', 'Every balance helps the garden grow.'])
    : '';
  // A gentle idea for next time. Never shown after a hint, so asking for help never feels like failing.
  const blossomTip =
    result && result.leaves === 2 && !result.hadBlossom
      ? result.golden === result.friends
        ? 'For a blossom: hang each Bobble just once.'
        : 'For a blossom: solve it in ' + result.golden + ' moves or fewer.'
      : '';
  // The lesson of the first two levels, said after the player has discovered it.
  const lesson = result ? (level === 1 ? 'Same weight, same distance: perfectly still.' : level === 2 ? 'The little one balanced the big one by sitting further out.' : '') : '';
  const movesText = result
    ? result.moves + ' moves' + (result.first ? '.' : result.newBest ? ', a new best.' : result.best === result.moves ? ', matching your best.' : `. Your best is ${result.best}.`)
    : '';
  // A missed blossom turns "Play again" into a reason to replay.
  const tryBlossom = !!blossomTip;

  return (
    <main className={(settings.reduceMotion ? 'app still' : 'app') + (screen === 'play' && playNight ? ' play-night' : '') + ' grove-' + Math.min(6, ambienceWorld)} style={screen === 'play' ? { background: playBg } : screen === 'branch' ? { background: branchBg } : undefined}>
      {/* Home stays loaded in the background, so coming back to the garden is instant. */}
      <div className={screen === 'home' ? 'world-bg' : 'world-bg away'} aria-hidden={screen !== 'home' ? true : undefined}>
        {(homeOn || !opening) && (
          <Home tod={tod} save={save} onBranch={openBranch} onLocked={(n) => setToast(`Reach level ${n} to wake this grove.`)} onOpen={open} active={screen === 'home'} focusTop={!save.seen.includes('story3')} />
        )}
      </div>
      {screen === 'home' && (
        <>
          <header className={'bar on-sky tod-' + tod + (tod === 'night' ? ' night' : '')}>
            <div className="brand" style={opening ? { visibility: 'hidden' } : undefined}>
              <h1>
                <Wordmark size={38} />
              </h1>
              <p className="brand-sub">The Hanging Garden</p>
            </div>
            {pill}
            <button className="icon menu-btn" onClick={() => openOverlay('menu')} aria-label="Settings">
              <MenuIcon />
            </button>
          </header>
          <div className="spacer" />
          <div className="next-card" hidden={!save.seen.includes('story3')}>
            <div className="next-info">
              <b>{nextStarlit ? 'Starlit ' + (playNext - STARLIT) : 'Level ' + playNext}</b>
              <span>{nextStarlit ? 'Puzzles that never end' : untilText}</span>
              {!nextStarlit && (
                <div className="next-steps" aria-hidden="true">
                  {Array.from({ length: nextWorld.length }, (_, k) => (
                    <i key={k} className={save.levels[nextStart + k] ? 'done' : nextStart + k === playNext ? 'now' : undefined} />
                  ))}
                </div>
              )}
            </div>
            <button className="primary play-next" onClick={() => open(playNext)} aria-label={playLabel}>
              {unfinished && unfinished.level === playNext ? 'Continue' : 'Play'}
            </button>
          </div>
        </>
      )}

      {screen === 'branch' && (
        <>
          <header className="bar">
            <button className="icon" onClick={back} aria-label="Back to the garden">
              <BackIcon />
            </button>
            <div className="title">
              <h1>{WORLD_TITLES[branch]}</h1>
              <p>{growthText(branchSolved, WORLDS[branch].length)}</p>
            </div>
            {pill}
          </header>
          <BranchView world={branch} save={save} onOpen={open} />
          <button className="primary wide play-next" onClick={() => open(playNext)}>
            {playNext > STARLIT
              ? 'Play Starlit Sky'
              : save.reached >= branchStart && save.reached < branchStart + WORLDS[branch].length
                ? `Play level ${save.reached}`
                : `Go to level ${save.reached}`}
          </button>
        </>
      )}

      {screen === 'play' && (
        <>
          <header className="bar">
            <button className="icon" onClick={back} aria-label="Back">
              <BackIcon />
            </button>
            <div className="title">
              <h1>
                {level > STARLIT ? 'Starlit ' + (level - STARLIT) : 'Level ' + level}
                {record && <Leaves count={record.leaves} size={16} />}
              </h1>
              <p>
                {world ? `${WORLD_NAMES[info.world]}, ${info.index + 1} of ${world.length}` : 'Starlit Sky'}
              </p>
            </div>
            {pill}
          </header>
          <Play key={`${level}-${round}`} puzzle={puzzle} level={level} world={info.world} settings={settings} onSolved={solvedNow} onSettled={() => setResult((r) => (r ? { ...r, shown: true } : r))} onToggleGuide={() => toggle('guide')} resume={unfinished && unfinished.level === level ? unfinished : null} onProgress={keepProgress} declines={declines} onGuideOffer={guideOffer} onTry={tryEnded} finale={special?.kind === 'finale'} sign={round === 0 && !showIntro && special ? sign : null} />
        </>
      )}

      {building && (
        <div className="loading" role="status" aria-label="Growing a new puzzle">
          <Swinging />
          <p>Growing a new puzzle…</p>
        </div>
      )}

      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}


      {screen === 'play' && result && result.shown && (
        <section className="sheet result" aria-live="polite">
          <Leaves count={result.leaves} size={44} pop={!settings.reduceMotion} />
          {blossomTip && <p className="small tip">{blossomTip}</p>}
          {special && <p className="eyebrow">{special.name}</p>}
          <h2>{headline}</h2>
          <p>
            {message}
            {!result.helped && <span className="moves"> {movesText}</span>}
          </p>
          {lesson && <p className="lesson">{lesson}</p>}
          {cheer && <p className="title-up">New title: {cheer}</p>}
          {result.grewTo !== null && (
            <div className={result.grewTo === 4 ? 'grew bloom' : 'grew'}>
              <div className="grew-grove">
                <Plants items={plantsFor(result.grewTo, 0, info.world)} scale={0.5} />
                <Island />
              </div>
              <p className="grew-text">{WORLD_TITLES[info.world]}{result.grewTo === 4 ? ' is in full bloom.' : ' is growing.'}</p>
            </div>
          )}
          <div className="controls">
            <button
              onClick={() => {
                setResult(null);
                setRound((n) => n + 1);
              }}
            >
              {tryBlossom ? 'Try for the blossom' : 'Play again'}
            </button>
            <button className="primary" onClick={() => open(nextOf(level))}>
              Next level
            </button>
          </div>

        </section>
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

      {screen === 'home' && !opening && !save.seen.includes('story3') && (
        <Story
          still={settings.reduceMotion}
          onFinish={(play) => {
            update({ ...save, seen: [...save.seen, 'story3'] });
            if (play) open(playNext);
          }}
        />
      )}

      {garden && (
        <div className="scrim" onClick={closeOverlay}>
          <section className="sheet garden-card" role="dialog" aria-modal="true" aria-labelledby="garden-title" onClick={(e) => e.stopPropagation()}>
            <Leaf state="green" size={36} />
            <p className="eyebrow">Your title</p>
            <h2 id="garden-title">{title.name}</h2>
            <p>
              {leaves} {leaves === 1 ? 'leaf' : 'leaves'} grown in the garden.
              {upcoming ? ` ${upcoming.at - leaves} more to become ${upcoming.name}.` : finished ? ' This is the highest title.' : ` Finish every grove to become ${FINAL_TITLE}.`}
            </p>
            <div className="track" aria-hidden="true">
              <div className="fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="controls">
              <button className="primary wide" onClick={closeOverlay}>
                Close
              </button>
            </div>
          </section>
        </div>
      )}

      {menu && (
        <section className="page" role="dialog" aria-modal="true" aria-labelledby="settings-title">
          <header className="bar page-bar">
            <button className="icon" onClick={closeOverlay} aria-label="Back">
              <BackIcon />
            </button>
            <div className="title">
              <h1 id="settings-title">Settings</h1>
            </div>
            <span className="bar-gap" aria-hidden="true" />
          </header>
          <div className="page-body">
            <h2 className="group-title">Sound</h2>
            <div className="group">
              <Switch icon="sound" label="Sound" on={settings.sound} onClick={() => toggle('sound')} />
              <Switch icon="wind" label="Background sounds" hint="Wind and distant chimes" on={settings.ambience} onClick={() => toggle('ambience')} />
              <Switch icon="vibrate" label="Vibration" on={settings.vibration} onClick={() => toggle('vibration')} />
            </div>
            <h2 className="group-title">Comfort</h2>
            <div className="group">
              <Switch icon="calm" label="Reduce motion" on={settings.reduceMotion} onClick={() => toggle('reduceMotion')} />
              <Switch icon="count" label="Show move count" on={settings.showMoves} onClick={() => toggle('showMoves')} />
            </div>
            <h2 className="group-title">Help and about</h2>
            <div className="group">
              <Row icon="help" label="How to play" onClick={openHowto} />
              <Row icon="story" label="Replay the story" onClick={replayStory} />
              {TESTING && <Row icon="feedback" label="Send feedback to the maker" onClick={sendNotes} />}
              <Row icon="privacy" label="Privacy policy" href={PRIVACY_URL} />
              <Row icon="credits" label="Credits and licences" onClick={openCredits} />
            </div>
            {tester && (
              <>
                <h2 className="group-title">Tester tools</h2>
                <div className="group">
                  <Row icon="tool" label={copied ? 'Copied' : 'Copy tester log'} onClick={copyLog} />
                  <Row icon="tool" label={perfCopied ? 'Copied' : 'Copy stutter log'} onClick={copyPerf} />
                  <Row
                    icon="tool"
                    label="Clear stutter log"
                    onClick={() => {
                      perfClear();
                      setPerfCopied(false);
                      setToast('Stutter log cleared.');
                    }}
                  />
                  <Row icon="tool" label="Jump to level" onClick={jump} />
                </div>
              </>
            )}
            {/* Erasing everything sits on its own, last, away from the everyday settings. */}
            <div className="group danger-group">
              <Row icon="reset" label="Reset progress" danger onClick={() => setConfirmReset(true)} />
            </div>
            <div className="about-foot">
              <Wordmark size={26} />
              <p className="version" onClick={tapVersion}>
                Version 0.32.0 · Made by Abdullah Shahid
              </p>
            </div>
          </div>
        </section>
      )}

      {credits && (
        <section className="page sub" role="dialog" aria-modal="true" aria-labelledby="credits-title">
          <header className="bar page-bar">
            <button className="icon" onClick={closeOverlay} aria-label="Back">
              <BackIcon />
            </button>
            <div className="title">
              <h1 id="credits-title">Credits</h1>
            </div>
            <span className="bar-gap" aria-hidden="true" />
          </header>
          <div className="page-body credits-page">
            <div className="credit-hero">
              <Wordmark size={40} />
              <p>The Hanging Garden</p>
            </div>
            <h3>Made by</h3>
            <p>Abdullah Shahid</p>
            <h3>Art</h3>
            <p>
              The 3D pictures are Microsoft Fluent Emoji, used under the{' '}
              <a href="/art/fluent/LICENSE-fluent-emoji.txt" target="_blank" rel="noreferrer">
                MIT licence
              </a>
              . The Bobbles, the sun and the garden islands are drawn for this game.
            </p>
            <h3>Type</h3>
            <p>Nunito and DynaPuff, used under the SIL Open Font Licence.</p>
            <h3>Sound</h3>
            <p>Every chime and breeze is made live on your phone. There are no recordings.</p>
            <h3>Thank you</h3>
            <p>To everyone who tested the garden and shared what they felt.</p>
          </div>
        </section>
      )}

      {menu && confirmReset && (
        <div className="scrim top" onClick={() => setConfirmReset(false)}>
          <section className="sheet confirm" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-text" onClick={(e) => e.stopPropagation()}>
            <h2 id="reset-title">Start the garden again?</h2>
            <p id="reset-text">This erases every level, leaf and title on this phone. It can’t be undone.</p>
            <div className="controls">
              <button onClick={() => setConfirmReset(false)}>Keep my garden</button>
              <button className="danger" onClick={reset}>
                Erase everything
              </button>
            </div>
          </section>
        </div>
      )}

      {howto && (
        <section className="page howto" role="dialog" aria-modal="true" aria-labelledby="howto-title">
          <header className="bar page-bar">
            <button className="icon" onClick={closeOverlay} aria-label="Back">
              <BackIcon />
            </button>
            <div className="title">
              <h1 id="howto-title">How to play</h1>
            </div>
            <span className="bar-gap" aria-hidden="true" />
          </header>
          <div className="page-body">
            <div className="rule-card">
              <RuleArt />
              <p className="rule-text">A Bobble further out pushes harder. When both sides push the same, the branch hangs still.</p>
            </div>
            <h3 className="howto-h">Your tools</h3>
            <div className="tools">
              <div className="tool">
                <Icon name="hand" />
                <span className="row-text">
                  <span>Hang a Bobble</span>
                  <small>Drag it onto a hook, or tap it and then a hook</small>
                </span>
              </div>
              <div className="tool">
                <Icon name="undo" />
                <span className="row-text">
                  <span>Undo</span>
                  <small>Takes back your last move</small>
                </span>
              </div>
              <div className="tool">
                <Icon name="hint" />
                <span className="row-text">
                  <span>Hint</span>
                  <small>Points at a Bobble, then shows where it goes</small>
                </span>
              </div>
              <div className="tool">
                <Icon name="guide" />
                <span className="row-text">
                  <span>Guide</span>
                  <small>Shows how hard each side pushes</small>
                </span>
              </div>
            </div>
            {introsUpTo(save.reached).some((it) => it.id !== 'welcome') && <h3 className="howto-h">Discovered so far</h3>}
            {introsUpTo(save.reached)
              .filter((it) => it.id !== 'welcome')
              .map((it) => (
                <div key={it.id} className="howto-card">
                  <IntroArt intro={it} />
                  <h3>{it.title}</h3>
                  <p>{it.text}</p>
                </div>
              ))}
            <h3 className="meet-title">Meet the Bobbles</h3>
            <div className="meet">
              {LOOKS.map((look, k) => (
                <div key={look.name} className="meet-card">
                  <svg viewBox="-30 -42 60 84" width="60" height="84" aria-hidden="true">
                    <Character x={0} y={0} r={15 + k} weight={k + 1} kind="plain" mood="calm" />
                  </svg>
                  <b>{look.name}</b>
                  <span>{look.trait}</span>
                </div>
              ))}
            </div>
            {save.reached <= CAMPAIGN && <p className="small more">More to discover as the garden grows.</p>}
          </div>
        </section>
      )}
      {opening && <Opening still={settings.reduceMotion} ready={warmed} onStill={() => setHomeOn(true)} onDone={() => { setHomeOn(true); setOpening(false); }} />}
    </main>
  );
}
