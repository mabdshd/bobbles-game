let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

function audio(): AudioContext | null {
  if (muted || typeof window === 'undefined' || !window.AudioContext) return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** A five-note scale: any mix of characters sounds pleasant. 1 is highest, 9 is lowest. */
const NOTES = [880, 784, 659.3, 587.3, 523.3, 440, 392, 329.6, 293.7];

function noteOf(weight: number): number {
  return NOTES[Math.min(9, Math.max(1, Math.round(weight))) - 1];
}

function tone(freq: number, at: number, length: number, type: OscillatorType, volume: number): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain);
  gain.connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

/** Wooden tock when hung: heavier characters sound lower. */
export function tock(weight: number): void {
  tone(220 - weight * 12, 0, 0.09, 'triangle', 0.25);
  tone(noteOf(weight), 0.02, 0.25, 'sine', 0.06);
}

export function pickUp(): void {
  tone(500, 0, 0.08, 'sine', 0.08);
}

export function level(): void {
  tone(1046.5, 0, 0.3, 'sine', 0.05);
}

/** The solved tune: each character's note, low to high, then all together. */
export function tune(weights: number[]): void {
  const order = [...weights].sort((a, b) => b - a);
  order.forEach((w, i) => tone(noteOf(w), i * 0.12, 0.5, 'triangle', 0.12));
  const end = order.length * 0.12;
  order.forEach((w) => tone(noteOf(w), end, 1.2, 'sine', 0.05));
}
