import { describe, expect, it } from 'vitest';
import { mayOffer, offerMoves, offerWait } from './guide';

const stuck = { level: 10, bobbles: 3, moves: 10, guideOn: false, declines: 0, solved: false };

describe('Old Moss offers the Balance guide', () => {
  it('waits for (2 x Bobbles) + 4 moves', () => {
    expect(offerMoves(3)).toBe(10);
    expect(offerMoves(5)).toBe(14);
    expect(mayOffer(stuck)).toBe(true);
    expect(mayOffer({ ...stuck, moves: 9 })).toBe(false);
  });

  it('never offers on levels 1 and 2, with Guide already on, or after solving', () => {
    expect(mayOffer({ ...stuck, level: 2 })).toBe(false);
    expect(mayOffer({ ...stuck, level: 3 })).toBe(true);
    expect(mayOffer({ ...stuck, guideOn: true })).toBe(false);
    expect(mayOffer({ ...stuck, solved: true })).toBe(false);
  });

  it('stops asking after three "Not now" answers', () => {
    expect(mayOffer({ ...stuck, declines: 2 })).toBe(true);
    expect(mayOffer({ ...stuck, declines: 3 })).toBe(false);
  });

  it('never comes in the first 40 seconds', () => {
    expect(offerWait(15000)).toBe(25000);
    expect(offerWait(40000)).toBe(0);
    expect(offerWait(90000)).toBe(0);
  });
});
