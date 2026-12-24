import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, loadSave, loadSettings, loadUnfinished, resetAll, storeSave } from './progress';

vi.mock('./native', () => ({ mirror: () => undefined }));

// A tiny stand-in for the phone's storage, so these tests run anywhere.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
const put = (k: string, v: unknown) => store.set(k, JSON.stringify(v));

describe('saving', () => {
  it('an unfinished level with impossible counts is rejected and cleared', () => {
    put('bobbles.unfinished', { level: 1, arr: [null, null], moves: -5, hints: -1 });
    expect(loadUnfinished()).toBeNull();
    expect(store.has('bobbles.unfinished')).toBe(false);
    put('bobbles.unfinished', { level: 1.5, arr: [null], moves: 0, hints: 0 });
    expect(loadUnfinished()).toBeNull();
  });

  it('a good unfinished level is kept', () => {
    const u = { level: 3, arr: [null, { beam: 0, side: -1, dist: 2 }, null], moves: 2, hints: 0 };
    put('bobbles.unfinished', u);
    expect(loadUnfinished()).toEqual(u);
  });

  it('a damaged save keeps the good records, with clean level numbers', () => {
    put('bobbles.save', {
      reached: 2,
      seen: ['story3', 7],
      levels: { '01': { leaves: 3, bestMoves: 2 }, 2: { leaves: 2, bestMoves: -4 }, x: { leaves: 1 }, 9: { leaves: 7 } },
    });
    const s = loadSave();
    expect(s.levels['1']).toEqual({ leaves: 3, bestMoves: 2 });
    expect(s.levels['2']).toEqual({ leaves: 2, bestMoves: null });
    expect(Object.keys(s.levels)).toEqual(['1', '2']);
    expect(s.reached).toBe(3);
    expect(s.seen).toEqual(['story3']);
  });

  it('if the save becomes unreadable, the last good copy comes back', () => {
    storeSave({ reached: 5, levels: { 4: { leaves: 2, bestMoves: 3 } }, seen: [] });
    storeSave({ reached: 6, levels: { 4: { leaves: 2, bestMoves: 3 }, 5: { leaves: 3, bestMoves: 4 } }, seen: [] });
    store.set('bobbles.save', '{broken');
    expect(loadSave().reached).toBe(5);
  });

  it('Reset really starts again, without bringing the backup back', () => {
    storeSave({ reached: 3, levels: { 1: { leaves: 3, bestMoves: 2 } }, seen: [] });
    storeSave({ reached: 4, levels: { 1: { leaves: 3, bestMoves: 2 }, 2: { leaves: 3, bestMoves: 2 } }, seen: [] });
    resetAll();
    expect(loadSave()).toEqual({ reached: 1, levels: {}, seen: [] });
  });

  it('settings that are not clear on/off values fall back to the defaults', () => {
    put('bobbles.settings', { sound: 'false', vibration: false, guide: 1 });
    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, vibration: false });
  });
});
