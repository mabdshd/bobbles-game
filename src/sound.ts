/**
 * Every sound is made live in the browser: nothing to download and nothing to license.
 * Chimes use the real overtones of a hanging tube (1, 2.756, 5.404 and 8.933 times the note).
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let send: GainNode | null = null;
let white: AudioBuffer | null = null;
let brown: AudioBuffer | null = null;
let muted = false;
let want = { on: false, world: 0 };
let amb: { key: string; stop: () => void } | null = null;
let unlockArmed = false;

export function setMuted(m: boolean): void {
  muted = m;
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
  if (m) stopAmbience();
  else setAmbience(want.on, want.world);
}

export function isMuted(): boolean {
  return muted;
}

/** The phone app went to the background (true) or came back (false). */
export function setPaused(paused: boolean): void {
  if (!ctx) return;
  if (paused) void ctx.suspend();
  else if (!muted) void ctx.resume();
}

/** A soft room echo, made from fading noise. */
function impulse(a: AudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(a.sampleRate * seconds);
  const buf = a.createBuffer(2, len, a.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function makeNoise(a: AudioContext): void {
  const len = a.sampleRate * 4;
  white = a.createBuffer(1, len, a.sampleRate);
  brown = a.createBuffer(1, len, a.sampleRate);
  const w = white.getChannelData(0);
  const b = brown.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const r = Math.random() * 2 - 1;
    w[i] = r;
    last = (last + 0.02 * r) / 1.02;
    b[i] = last * 3.5;
  }
  // Blend the end into the start so the wind loops without a click.
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    b[len - n + i] = b[len - n + i] * (1 - t) + b[i] * t;
  }
}

function audio(): AudioContext | null {
  if (muted || typeof window === 'undefined' || !window.AudioContext) return null;
  if (!ctx) {
    const a = new AudioContext();
    ctx = a;
    master = a.createGain();
    const comp = a.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(a.destination);
    const verb = a.createConvolver();
    verb.buffer = impulse(a, 2.6, 3);
    send = a.createGain();
    send.connect(verb);
    verb.connect(master);
    makeNoise(a);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void a.suspend();
      else if (!muted) void a.resume();
    });
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  return ctx;
}

/** Send a sound to the speakers, with some of it into the echo. */
function route(node: AudioNode, wet: number): void {
  if (!ctx || !master || !send) return;
  node.connect(master);
  if (wet > 0) {
    const g = ctx.createGain();
    g.gain.value = wet;
    node.connect(g);
    g.connect(send);
  }
}

const OVERTONES = [1, 2.756, 5.404, 8.933];
const OVERTONE_LEVEL = [1, 0.42, 0.2, 0.08];

/** One struck chime tube. */
function bell(freq: number, at: number, volume: number, length = 2.4, wet = 0.5): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  OVERTONES.forEach((ratio, k) => {
    const f = freq * ratio;
    if (f > 12000) return;
    const osc = a.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const g = a.createGain();
    const len = length / (1 + k * 0.9);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * OVERTONE_LEVEL[k]), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g);
    route(g, wet);
    osc.start(t);
    osc.stop(t + len + 0.05);
  });
}

/** A soft wooden knock. */
function knock(freq: number, at: number, volume: number): void {
  const a = audio();
  if (!a || !white) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.5, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(g);
  route(g, 0.08);
  osc.start(t);
  osc.stop(t + 0.15);
  const n = a.createBufferSource();
  n.buffer = white;
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq * 4;
  bp.Q.value = 2;
  const ng = a.createGain();
  ng.gain.setValueAtTime(volume * 0.5, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  n.connect(bp);
  bp.connect(ng);
  route(ng, 0.05);
  n.start(t);
  n.stop(t + 0.05);
}

/** A five-note scale: any mix of Bobbles sounds pleasant. 1 is highest, 9 is lowest. */
const NOTES = [880, 784, 659.3, 587.3, 523.3, 440, 392, 329.6, 293.7];

function noteOf(weight: number): number {
  return NOTES[Math.min(9, Math.max(1, Math.round(weight))) - 1];
}

/** Hung on a hook: a wooden knock plus a tiny chime of the Bobble's own note. */
export function tock(weight: number): void {
  knock(560 - weight * 32, 0, 0.32);
  bell(noteOf(weight), 0.015, 0.02, 1.2, 0.3);
}

/** Picked up: a soft rising blip. */
export function pickUp(): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(420, t);
  osc.frequency.exponentialRampToValueAtTime(660, t + 0.08);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(g);
  route(g, 0.1);
  osc.start(t);
  osc.stop(t + 0.15);
}

/** A branch hangs still: a little wind chime. */
export function level(): void {
  [523.3, 659.3, 784].forEach((f, i) => bell(f, i * 0.09, 0.07, 2.2, 0.6));
  bell(1046.5, 0.27, 0.035, 2.6, 0.7);
}

/** Solved: every Bobble's note, heaviest to lightest, then all together. */
export function tune(weights: number[]): void {
  const order = [...weights].sort((a, b) => b - a);
  order.forEach((w, i) => bell(noteOf(w), i * 0.14, 0.08, 2.6, 0.55));
  const end = order.length * 0.14 + 0.1;
  order.forEach((w) => bell(noteOf(w), end, 0.035, 3.2, 0.7));
}

/** Each grove's distant chimes: dawn, morning, hollow, breezy, golden hour, sunset, night. */
const SCALES: number[][] = [
  [523.3, 587.3, 659.3, 784, 880, 1046.5],
  [523.3, 587.3, 659.3, 784, 880, 1046.5],
  [392, 440, 523.3, 587.3, 659.3, 784],
  [587.3, 659.3, 784, 880, 987.8, 1174.7],
  [440, 493.9, 554.4, 659.3, 740, 880],
  [349.2, 392, 440, 523.3, 587.3, 698.5],
  [293.7, 329.6, 392, 440, 523.3, 587.3],
];
const WIND = [0.022, 0.02, 0.014, 0.03, 0.018, 0.016, 0.012];

/** Soft wind and distant chimes. Starts after the first tap (phones require it). */
export function setAmbience(on: boolean, world: number): void {
  want = { on, world };
  if (!on || muted) {
    stopAmbience();
    return;
  }
  if (!ctx) {
    armUnlock();
    return;
  }
  startAmbience(world);
}

function armUnlock(): void {
  if (unlockArmed || typeof window === 'undefined') return;
  unlockArmed = true;
  const go = () => {
    window.removeEventListener('pointerdown', go);
    unlockArmed = false;
    if (want.on && !muted && audio()) startAmbience(want.world);
  };
  window.addEventListener('pointerdown', go);
}

function startAmbience(world: number): void {
  const a = audio();
  if (!a || !brown) return;
  const w = Math.max(0, Math.min(SCALES.length - 1, world));
  const key = String(w);
  if (amb && amb.key === key) return;
  stopAmbience();
  const src = a.createBufferSource();
  src.buffer = brown;
  src.loop = true;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 120;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 500;
  const g = a.createGain();
  g.gain.value = 0;
  g.gain.setTargetAtTime(WIND[w], a.currentTime, 2);
  const gust = a.createOscillator();
  gust.frequency.value = 0.06;
  const gustDepth = a.createGain();
  gustDepth.gain.value = WIND[w] * 0.6;
  gust.connect(gustDepth);
  gustDepth.connect(g.gain);
  const sweep = a.createOscillator();
  sweep.frequency.value = 0.045;
  const sweepDepth = a.createGain();
  sweepDepth.gain.value = 220;
  sweep.connect(sweepDepth);
  sweepDepth.connect(lp.frequency);
  src.connect(hp);
  hp.connect(lp);
  lp.connect(g);
  route(g, 0.2);
  src.start();
  gust.start();
  sweep.start();

  const scale = SCALES[w];
  let timer = 0;
  const next = () => {
    timer = window.setTimeout(() => {
      if (!document.hidden) {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          bell(scale[Math.floor(Math.random() * scale.length)], i * (0.12 + Math.random() * 0.25), 0.012 + Math.random() * 0.012, 3, 0.7);
        }
      }
      next();
    }, 3500 + Math.random() * 6500);
  };
  next();

  amb = {
    key,
    stop: () => {
      window.clearTimeout(timer);
      const t = a.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, 0.6);
      window.setTimeout(() => {
        try {
          src.stop();
          gust.stop();
          sweep.stop();
        } catch {
          // already stopped
        }
      }, 2500);
    },
  };
}

export function stopAmbience(): void {
  if (amb) {
    amb.stop();
    amb = null;
  }
}
