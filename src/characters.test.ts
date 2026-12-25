import { describe, expect, it } from 'vitest';
import { LOOKS } from './characters';

describe('the Bobbles', () => {
  it('every Bobble has something that changes its outline, so it is recognisable as a silhouette', () => {
    const outline = ['sprout', 'antenna', 'bow', 'ears'];
    for (const l of LOOKS) expect(outline.includes(l.feature) || !!l.top, l.name).toBe(true);
  });

  it('names are unique, and the thinker is Pebble', () => {
    expect(new Set(LOOKS.map((l) => l.name)).size).toBe(9);
    expect(LOOKS[6].name).toBe('Pebble');
  });
});
